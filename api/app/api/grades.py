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
from app.schemas.grade import GradeCreate, GradeResponse, GradeUpdate
from app.security import require_role
from app.utils.constants import ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR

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
        Attendance.student_id == student_id
    ).scalar()
    if not total_present:
        return 0.0
    # Baseline 50 days per semester, capped at 100%
    return min(100.0, (total_present / 50.0) * 100.0)

@router.get("")
def list_grades(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR))
):
    """List grades. Admin sees all, professors see their own students."""
    query = db.query(Grade)
    if current_user.role != ROLE_ADMIN:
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
            
        # Recalculate percentage and final grade since scores may have changed automatically
        try:
            quizzes = json.loads(g.quizzes_data)
            quiz_perc = sum((float(q['score']) / float(q['max'])) * 100 for q in quizzes if float(q['max']) > 0) / len(quizzes) if quizzes else 0
        except: quiz_perc = 0
        
        att_perc = (g.attendance_score / 100.0) * 100.0
        rec_perc = (g.recitation_score / 15.0) * 100.0
        act_perc = g.activities_score # already 0-100
        exam_perc = (g.exam_score / 70.0) * 100.0
        
        g.percentage_score = (att_perc * 0.1) + (rec_perc * 0.1) + (quiz_perc * 0.2) + (act_perc * 0.2) + (exam_perc * 0.4)
        g.final_grade, g.remarks = calculate_ph_grade(g.percentage_score)
        
        db.add(g) # Ensure object is in session for tracking

        res = GradeResponse.model_validate(g)
        res.student_name = g.student.name if g.student else "Unknown"
        res.professor_name = g.professor.name if g.professor else "Unknown"
        results.append(res.model_dump())
        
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

    # Calculate Quiz Percentage from JSON
    try:
        quizzes = json.loads(req.quizzes_data)
        if quizzes:
            # Average of percentages
            quiz_perc = sum((float(q['score']) / float(q['max'])) * 100 for q in quizzes if float(q['max']) > 0) / len(quizzes)
        else:
            quiz_perc = 0
    except:
        quiz_perc = 0

    # Auto-calculate Scores
    final_att_score = get_automated_attendance_score(db, req.student_id)
    auto_act_score = get_automated_activities_score(db, req.student_id, req.subject)
    final_act_score = auto_act_score if auto_act_score is not None else req.activities_score

    # Calculate Overall Percentage
    att_perc = (final_att_score / 100.0) * 100.0
    rec_perc = (req.recitation_score / 15.0) * 100.0
    act_perc = (final_act_score / 100.0) * 100.0
    exam_perc = (req.exam_score / 70.0) * 100.0

    percentage = (att_perc * 0.1) + (rec_perc * 0.1) + (quiz_perc * 0.2) + \
                 (act_perc * 0.2) + (exam_perc * 0.4)
    
    num_grade, remarks = calculate_ph_grade(percentage)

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
        existing.percentage_score = percentage
        existing.final_grade = num_grade
        existing.remarks = remarks
        existing.section = req.section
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
            percentage_score=percentage,
            final_grade=num_grade,
            remarks=remarks,
            professor_id=current_user.id
        )
        db.add(grade)
        db.commit()
        db.refresh(grade)
    
    res = GradeResponse.model_validate(grade)
    res.student_name = student.name
    res.professor_name = current_user.name
    return {"success": True, "data": res.model_dump()}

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
