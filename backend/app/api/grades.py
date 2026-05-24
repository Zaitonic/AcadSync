import json
from typing import List, Tuple, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.grade import Grade
from app.models.user import User
from app.models.attendance import Attendance
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.course import Course
from app.models.grade_weight_preset import GradeWeightPreset
from app.schemas.grade import GradeCreate, GradeResponse, GradeUpdate
from app.security import require_role
from app.utils.activity import create_notification, write_audit_log
from app.realtime import queue_event
from app.utils.constants import ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR, ROLE_STUDENT

router = APIRouter()

def calculate_ph_grade(p: float) -> Tuple[float, str]:
    if p >= 97: return 1.00, "Passed"
    if p >= 94: return 1.25, "Passed"
    if p >= 91: return 1.50, "Passed"
    if p >= 88: return 1.75, "Passed"
    if p >= 85: return 2.00, "Passed"
    if p >= 82: return 2.25, "Passed"
    if p >= 79: return 2.50, "Passed"
    if p >= 76: return 2.75, "Passed"
    if p >= 75: return 3.00, "Passed"
    if p >= 70: return 4.00, "INC"
    return 5.00, "Failed"


def get_default_weights(db: Session) -> GradeWeightPreset:
    preset = db.query(GradeWeightPreset).filter(GradeWeightPreset.is_default == True).first()
    if preset:
        return preset
    preset = GradeWeightPreset(name="Default PH College Breakdown")
    db.add(preset)
    db.flush()
    return preset


def clamp_percent(value: float) -> float:
    return max(0.0, min(100.0, float(value or 0)))


def quiz_percentage(quizzes_data: str) -> float:
    try:
        quizzes = json.loads(quizzes_data or "[]")
        values = [
            (float(q["score"]) / float(q["max"])) * 100
            for q in quizzes
            if float(q.get("max", 0)) > 0
        ]
        return sum(values) / len(values) if values else 0.0
    except Exception:
        return 0.0


def get_credit_units(db: Session, subject: str) -> int:
    course = db.query(Course).filter((Course.name == subject) | (Course.code == subject)).first()
    return course.credit_units if course else 3


def recalculate_grade(db: Session, grade: Grade) -> Grade:
    weights = get_default_weights(db)
    quiz_perc = quiz_percentage(grade.quizzes_data)
    attendance = clamp_percent(grade.attendance_score)
    recitation = clamp_percent(grade.recitation_score)
    activities = clamp_percent(grade.activities_score)
    exams = clamp_percent(grade.exam_score)
    total_weight = (
        weights.attendance_weight + weights.recitation_weight + weights.quizzes_weight
        + weights.activities_weight + weights.exams_weight
    ) or 100.0
    grade.percentage_score = (
        attendance * weights.attendance_weight
        + recitation * weights.recitation_weight
        + quiz_perc * weights.quizzes_weight
        + activities * weights.activities_weight
        + exams * weights.exams_weight
    ) / total_weight
    grade.final_grade, grade.remarks = calculate_ph_grade(grade.percentage_score)
    return grade


def grade_to_dict(db: Session, g: Grade) -> dict:
    res = GradeResponse.model_validate(g).model_dump()
    res["student_name"] = g.student.name if g.student else "Unknown"
    res["professor_name"] = g.professor.name if g.professor else "Unknown"
    res["credit_units"] = get_credit_units(db, g.subject)
    res["quiz_percentage"] = quiz_percentage(g.quizzes_data)
    res["breakdown"] = {
        "attendance": {"raw": g.attendance_score, "percentage": clamp_percent(g.attendance_score)},
        "recitation": {"raw": g.recitation_score, "percentage": clamp_percent(g.recitation_score)},
        "quizzes": {"raw": g.quizzes_data, "percentage": quiz_percentage(g.quizzes_data)},
        "activities": {"raw": g.activities_score, "percentage": clamp_percent(g.activities_score)},
        "exams": {"raw": g.exam_score, "percentage": clamp_percent(g.exam_score)},
    }
    return res

def get_automated_activities_score(db: Session, student_id: str, subject: str) -> Optional[float]:
    """Calculate Activities score (0-100) based on assignment submissions."""
    # Find assignments for this subject
    assignments = db.query(Assignment).filter(
        (Assignment.course_name == subject) | (Assignment.course_code == subject)
    ).all()
    
    if not assignments:
        return None  # No assignments found, allow manual entry
        
    assignment_ids = [a.id for a in assignments]
    submissions = db.query(Submission).filter(
        Submission.assignment_id.in_(assignment_ids),
        Submission.student_id == student_id,
        Submission.grade.isnot(None)
    ).all()
    
    if not submissions:
        return 0.0
        
    total_perc = 0.0
    graded_count = 0
    
    for s in submissions:
        # Find corresponding assignment for max_points
        a = next((x for x in assignments if x.id == s.assignment_id), None)
        if a and a.max_points > 0:
            total_perc += (float(s.grade) / float(a.max_points)) * 100
            graded_count += 1
            
    if graded_count == 0:
        return 0.0
        
    return total_perc / graded_count

def get_automated_attendance_score(db: Session, student_id: str) -> float:
    """Calculate Attendance score (0-100) based on student check-ins."""
    total_present = db.query(func.count(Attendance.id)).filter(
        Attendance.student_id == student_id,
        Attendance.status.in_(["Approved", "Late"])
    ).scalar()
    if not total_present:
        return 0.0
    # Baseline 50 days per semester, capped at 100%
    return min(100.0, (total_present / 50.0) * 100.0)


@router.get("/weights")
def get_grade_weights(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR)),
):
    preset = get_default_weights(db)
    db.commit()
    return {"success": True, "data": {
        "id": preset.id,
        "name": preset.name,
        "attendance_weight": preset.attendance_weight,
        "recitation_weight": preset.recitation_weight,
        "quizzes_weight": preset.quizzes_weight,
        "activities_weight": preset.activities_weight,
        "exams_weight": preset.exams_weight,
    }}


@router.patch("/weights")
def update_grade_weights(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_ADMIN, ROLE_REGISTRAR)),
):
    preset = get_default_weights(db)
    for field in ["attendance_weight", "recitation_weight", "quizzes_weight", "activities_weight", "exams_weight"]:
        if field in payload:
            setattr(preset, field, float(payload[field]))
    write_audit_log(db, current_user.id, "grade_weights_updated", "grade_weight_preset", preset.id, metadata=payload)
    db.commit()
    return {"success": True}


@router.get("/my")
def my_grades(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_STUDENT)),
):
    records = db.query(Grade).filter(Grade.student_id == current_user.id).all()
    items = []
    total_units = 0
    weighted_percent = 0.0
    weighted_numerical = 0.0
    for g in records:
        g.attendance_score = get_automated_attendance_score(db, g.student_id)
        auto_score = get_automated_activities_score(db, g.student_id, g.subject)
        if auto_score is not None:
            g.activities_score = auto_score
        recalculate_grade(db, g)
        units = get_credit_units(db, g.subject)
        total_units += units
        weighted_percent += g.percentage_score * units
        weighted_numerical += g.final_grade * units
        items.append(grade_to_dict(db, g))
    db.commit()

    if total_units:
        weighted_percent = weighted_percent / total_units
        gwa = weighted_numerical / total_units
    else:
        weighted_percent = 0
        gwa = 0
    ph_equivalent, remarks = calculate_ph_grade(weighted_percent)
    return {"success": True, "data": {
        "items": items,
        "gwa": round(gwa, 2),
        "weighted_percentage": round(weighted_percent, 2),
        "ph_equivalent": ph_equivalent,
        "remarks": remarks,
        "total_credit_units": total_units,
    }}

@router.get("")
def list_grades(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR))
):
    """List grades. Admin sees all, professors see their own students."""
    query = db.query(Grade)
    if current_user.role not in [ROLE_ADMIN, ROLE_REGISTRAR]:
        query = query.filter(Grade.professor_id == current_user.id)
    
    records = query.all()
    results = []
    
    for g in records:
        # Auto-update Attendance Score from check-ins
        g.attendance_score = get_automated_attendance_score(db, g.student_id)
        
        # Update activities score from assignments if available
        auto_score = get_automated_activities_score(db, g.student_id, g.subject)
        if auto_score is not None:
            g.activities_score = auto_score
            
        recalculate_grade(db, g)
        
        db.add(g) # Ensure object is in session for tracking

        results.append(grade_to_dict(db, g))
        
    db.commit() # Single commit after loop for performance and cursor stability
    return {"success": True, "data": results}

@router.post("", response_model=None)
def create_or_update_grade(
    req: GradeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD))
):
    """Create or update a student grade."""
    student = db.query(User).filter(User.id == req.student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    for label, value in [
        ("attendance_score", req.attendance_score),
        ("recitation_score", req.recitation_score),
        ("activities_score", req.activities_score),
        ("exam_score", req.exam_score),
    ]:
        if value < 0 or value > 100:
            raise HTTPException(status_code=400, detail=f"{label} must be between 0 and 100.")

    # Auto-calculate Scores
    final_att_score = get_automated_attendance_score(db, req.student_id)
    auto_act_score = get_automated_activities_score(db, req.student_id, req.subject)
    final_act_score = auto_act_score if auto_act_score is not None else req.activities_score

    existing = db.query(Grade).filter(
        Grade.student_id == req.student_id,
        Grade.subject == req.subject,
        Grade.professor_id == current_user.id
    ).first()

    if existing:
        existing.attendance_score = final_att_score
        existing.recitation_score = req.recitation_score
        existing.quizzes_data = req.quizzes_data
        existing.activities_score = final_act_score
        existing.exam_score = req.exam_score
        existing.section = req.section
        recalculate_grade(db, existing)
        write_audit_log(db, current_user.id, "grade_updated", "grade", existing.id, metadata={"student_id": req.student_id, "subject": req.subject})
        db.commit()
        db.refresh(existing)
        grade = existing
    else:
        # Use model_dump for Pydantic v2
        grade_data = req.model_dump(exclude={'final_grade', 'remarks', 'percentage_score', 'activities_score', 'attendance_score'})
        grade = Grade(
            **grade_data,
            attendance_score=final_att_score,
            activities_score=final_act_score,
            professor_id=current_user.id
        )
        recalculate_grade(db, grade)
        db.add(grade)
        db.flush()
        write_audit_log(db, current_user.id, "grade_created", "grade", grade.id, metadata={"student_id": req.student_id, "subject": req.subject})
        db.commit()
        db.refresh(grade)
    
    create_notification(
        db,
        student.id,
        "Grade updated",
        f"{req.subject} now shows {grade.percentage_score:.1f}% / {grade.final_grade:.2f}.",
        "grade",
        "grades",
    )
    db.commit()
    data = grade_to_dict(db, grade)
    queue_event([student.id], "grade_updated", data)
    return {"success": True, "data": data}

@router.delete("/{grade_id}")
def delete_grade(
    grade_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN))
):
    """Delete a grade record."""
    grade = db.query(Grade).filter(Grade.id == grade_id).first()
    if not grade:
        raise HTTPException(status_code=404, detail="Grade record not found.")
    
    # Permission check
    if current_user.role != ROLE_ADMIN and grade.professor_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this record.")
        
    db.delete(grade)
    db.commit()
    return {"success": True}
