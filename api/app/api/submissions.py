"""Submission endpoints."""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import os
from urllib.parse import urlparse

from app.database import get_db
from app.models.user import User
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.grade import Grade
from app.schemas.submission import GradeRequest, UrlSubmissionRequest
from app.security import get_current_user, require_role
from app.utils.constants import ROLE_STUDENT, ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN
from app.utils.file_handler import save_upload_file
from app.utils.activity import create_notification, write_audit_log
from app.realtime import queue_event

router = APIRouter()


def submission_to_dict(sub: Submission, db: Session):
    student = db.query(User).filter(User.id == sub.student_id).first()
    return {
        "id": sub.id,
        "assignment_id": sub.assignment_id,
        "student_id": sub.student_id,
        "student_name": student.name if student else "Unknown",
        "file_name": sub.file_original_name,
        "submission_url": sub.submission_url,
        "status": sub.status,
        "is_late": sub.is_late,
        "malware_scan_status": sub.malware_scan_status,
        "grade": sub.grade,
        "feedback": sub.feedback,
        "submitted_at": sub.submitted_at.isoformat() if sub.submitted_at else None,
        "graded_at": sub.graded_at.isoformat() if sub.graded_at else None,
    }


def validate_deadline(assignment: Assignment) -> tuple[bool, str]:
    is_late = datetime.utcnow() > assignment.due_date
    if is_late and not assignment.allow_late:
        raise HTTPException(400, "The deadline has passed and late submissions are not allowed.")
    return is_late, "Late" if is_late else "Submitted"


def validate_file_type(assignment: Assignment, filename: str):
    allowed = [x.strip().lower() for x in (assignment.allowed_file_types or "").split(",") if x.strip()]
    if not allowed:
        return
    ext = os.path.splitext(filename or "")[1].lower()
    if ext not in allowed:
        raise HTTPException(400, f"File type {ext or '(none)'} is not allowed for this assignment.")


@router.post("/{assignment_id}/submit")
async def submit_assignment(assignment_id: int, file: UploadFile = File(...),
                            db: Session = Depends(get_db),
                            current_user: User = Depends(require_role(ROLE_STUDENT))):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a: raise HTTPException(404, "Assignment not found.")
    if a.section and a.section != current_user.department_section:
        raise HTTPException(403, "This assignment is not assigned to your section.")
    existing = db.query(Submission).filter(Submission.assignment_id == assignment_id,
                                           Submission.student_id == current_user.id).first()
    if existing: raise HTTPException(400, "You have already submitted this assignment.")
    validate_file_type(a, file.filename or "")
    is_late, status_label = validate_deadline(a)
    file_path, original_name = await save_upload_file(file, current_user.id, a.course_code)
    sub = Submission(assignment_id=assignment_id, student_id=current_user.id,
                     file_path=file_path, file_original_name=original_name,
                     status=status_label, is_late=is_late, malware_scan_status="stub_clean")
    db.add(sub)
    db.flush()
    create_notification(db, a.instructor_id, "New submission", f"{current_user.name} submitted {a.title}.", "assignment", "assignments")
    write_audit_log(db, current_user.id, "submission_created", "submission", sub.id, metadata={"assignment_id": assignment_id, "late": is_late})
    db.commit(); db.refresh(sub)
    queue_event([a.instructor_id], "submission_created", submission_to_dict(sub, db))
    return {"success": True, "data": submission_to_dict(sub, db)}


@router.post("/{assignment_id}/submit-url")
def submit_assignment_url(assignment_id: int, req: UrlSubmissionRequest,
                          db: Session = Depends(get_db),
                          current_user: User = Depends(require_role(ROLE_STUDENT))):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a: raise HTTPException(404, "Assignment not found.")
    if a.section and a.section != current_user.department_section:
        raise HTTPException(403, "This assignment is not assigned to your section.")
    parsed = urlparse(req.url)
    if parsed.scheme not in ["http", "https"] or not parsed.netloc:
        raise HTTPException(400, "Submit a valid http(s) URL.")
    existing = db.query(Submission).filter(Submission.assignment_id == assignment_id,
                                           Submission.student_id == current_user.id).first()
    if existing: raise HTTPException(400, "You have already submitted this assignment.")
    is_late, status_label = validate_deadline(a)
    sub = Submission(assignment_id=assignment_id, student_id=current_user.id,
                     submission_url=req.url, file_original_name="URL submission",
                     status=status_label, is_late=is_late, malware_scan_status="url_stub_checked")
    db.add(sub)
    db.flush()
    create_notification(db, a.instructor_id, "New URL submission", f"{current_user.name} submitted {a.title}.", "assignment", "assignments")
    write_audit_log(db, current_user.id, "url_submission_created", "submission", sub.id, metadata={"assignment_id": assignment_id, "late": is_late})
    db.commit(); db.refresh(sub)
    queue_event([a.instructor_id], "submission_created", submission_to_dict(sub, db))
    return {"success": True, "data": submission_to_dict(sub, db)}


@router.get("/{assignment_id}/my-submission")
def get_my_submission(assignment_id: int, db: Session = Depends(get_db),
                      current_user: User = Depends(require_role(ROLE_STUDENT))):
    sub = db.query(Submission).filter(Submission.assignment_id == assignment_id,
                                      Submission.student_id == current_user.id).first()
    if not sub: raise HTTPException(404, detail="No submission found for this assignment")
    return {"success": True, "data": submission_to_dict(sub, db)}


@router.patch("/{submission_id}/grade")
def grade_submission(submission_id: int, req: GradeRequest, db: Session = Depends(get_db),
                     current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN))):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub: raise HTTPException(404, "Submission not found.")
    a = db.query(Assignment).filter(Assignment.id == sub.assignment_id).first()
    if current_user.role != ROLE_ADMIN and a.instructor_id != current_user.id:
        raise HTTPException(403, "Only the assigned professor can grade this submission.")
    if req.grade < 0 or req.grade > a.max_points:
        raise HTTPException(400, f"Grade must be between 0 and {a.max_points}.")
    sub.grade = req.grade
    sub.feedback = req.feedback
    sub.status = "Graded"
    sub.graded_at = datetime.utcnow()
    student = db.query(User).filter(User.id == sub.student_id).first()
    create_notification(db, sub.student_id, "Submission graded", f"{a.title} was graded {req.grade}/{a.max_points}.", "grade", "assignments")
    write_audit_log(db, current_user.id, "submission_graded", "submission", sub.id, metadata={"grade": req.grade, "assignment_id": a.id})

    from app.api.grades import get_automated_activities_score, recalculate_grade, grade_to_dict

    changed_grades = []
    grade_records = db.query(Grade).filter(
        Grade.student_id == sub.student_id,
        Grade.subject.in_([a.course_name, a.course_code])
    ).all()
    for grade_record in grade_records:
        auto_score = get_automated_activities_score(db, sub.student_id, grade_record.subject)
        if auto_score is not None:
            grade_record.activities_score = auto_score
        recalculate_grade(db, grade_record)
        changed_grades.append(grade_to_dict(db, grade_record))

    db.commit(); db.refresh(sub)
    queue_event([sub.student_id], "submission_graded", submission_to_dict(sub, db))
    for grade_payload in changed_grades:
        queue_event([sub.student_id], "grade_updated", grade_payload)
    return {"success": True, "data": submission_to_dict(sub, db)}


@router.get("/{submission_id}/file")
def download_submission(submission_id: int, db: Session = Depends(get_db),
                        current_user: User = Depends(get_current_user)):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub: raise HTTPException(404, "Submission not found.")
    if sub.submission_url and not sub.file_path:
        raise HTTPException(400, "This submission is a URL and has no stored file.")
    if current_user.role == ROLE_STUDENT and sub.student_id != current_user.id:
        raise HTTPException(403, "Students can only download their own submissions.")
    if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD]:
        assignment = db.query(Assignment).filter(Assignment.id == sub.assignment_id).first()
        if not assignment or assignment.instructor_id != current_user.id:
            raise HTTPException(403, "Only the assigned professor can view this submission.")
    if not os.path.exists(sub.file_path): raise HTTPException(404, "File not found on server.")
    return FileResponse(sub.file_path, filename=sub.file_original_name)
