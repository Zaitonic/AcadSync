"""Attendance endpoints with pending check-ins, approval, overrides, and history."""

from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User
from app.models.schedule import Schedule
from app.models.attendance import Attendance
from app.schemas.attendance import AttendanceDecision, AttendanceOverride, AttendanceBulkDecision
from app.security import get_current_user, require_role
from app.utils.activity import create_notification, write_audit_log
from app.realtime import queue_event
from app.utils.constants import ROLE_STUDENT, ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR

router = APIRouter()

VALID_STATUSES = {"Pending", "Approved", "Late", "Absent", "Rejected"}


def today_name() -> str:
    return datetime.utcnow().strftime("%A")


def is_time_between(now_hm: str, start: str, end: str) -> bool:
    return start <= now_hm <= end


def attendance_to_dict(record: Attendance, db: Session) -> dict:
    student = db.query(User).filter(User.id == record.student_id).first()
    professor = db.query(User).filter(User.id == record.professor_id).first() if record.professor_id else None
    return {
        "id": record.id,
        "student_id": record.student_id,
        "student_name": student.name if student else "Unknown",
        "professor_id": record.professor_id,
        "professor_name": professor.name if professor else None,
        "schedule_id": record.schedule_id,
        "course_code": record.course_code,
        "course_name": record.course_name,
        "section": record.section,
        "attendance_date": record.attendance_date.isoformat() if record.attendance_date else None,
        "status": record.status,
        "source": record.source,
        "check_in_at": record.check_in_at.isoformat() if record.check_in_at else None,
        "decided_at": record.decided_at.isoformat() if record.decided_at else None,
        "decided_by": record.decided_by,
        "notes": record.notes,
        "created_at": record.created_at.isoformat() if record.created_at else None,
    }


def get_active_schedule(db: Session, student: User, schedule_id: Optional[int] = None) -> Optional[Schedule]:
    query = db.query(Schedule).filter(Schedule.user_id == student.id)
    if schedule_id:
        return query.filter(Schedule.id == schedule_id).first()

    now = datetime.utcnow()
    now_hm = now.strftime("%H:%M")
    active = [
        s for s in query.filter(Schedule.day_of_week == today_name()).all()
        if is_time_between(now_hm, s.start_time, s.end_time)
    ]
    if active:
        return active[0]
    return query.filter(Schedule.day_of_week == today_name()).first()


def infer_professor(db: Session, schedule: Optional[Schedule], student: User) -> Optional[str]:
    if not schedule:
        return None
    if schedule.section_or_instructor.startswith("Prof. "):
        prof_name = schedule.section_or_instructor.replace("Prof. ", "", 1).strip()
        professor = db.query(User).filter(User.role.in_([ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD]), User.name.ilike(f"%{prof_name}%")).first()
        if professor:
            return professor.id
    section = student.section
    if section and section.instructors:
        return section.instructors[0].id
    professor = db.query(User).filter(User.role.in_([ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD])).first()
    return professor.id if professor else None


def notify_attendance_student(db: Session, record: Attendance):
    if record.status in ["Approved", "Late", "Absent", "Rejected"]:
        create_notification(
            db,
            record.student_id,
            "Attendance updated",
            f"{record.course_name or record.course_code or 'Class'} marked {record.status}.",
            "attendance",
            "attendance",
        )
        queue_event([record.student_id], "attendance_updated", attendance_to_dict(record, db))


@router.post("/check-in")
def check_in(
    schedule_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_STUDENT)),
):
    """Create a pending attendance check-in for the student's current class."""
    schedule = get_active_schedule(db, current_user, schedule_id)
    if not schedule:
        raise HTTPException(400, "No class schedule is available for check-in.")

    today = date.today()
    existing = db.query(Attendance).filter(
        Attendance.student_id == current_user.id,
        Attendance.attendance_date == today,
        Attendance.course_code == schedule.course_code,
    ).first()
    if existing:
        raise HTTPException(400, "You have already checked in for this class today.")

    professor_id = infer_professor(db, schedule, current_user)
    record = Attendance(
        student_id=current_user.id,
        professor_id=professor_id,
        schedule_id=schedule.id,
        course_code=schedule.course_code,
        course_name=schedule.course_label,
        section=current_user.department_section,
        attendance_date=today,
        status="Pending",
        source="student_check_in",
        check_in_at=datetime.utcnow(),
    )
    db.add(record)
    db.flush()

    if professor_id:
        create_notification(
            db,
            professor_id,
            "Attendance check-in pending",
            f"{current_user.name} checked in for {schedule.course_label}.",
            "attendance",
            "attendance",
        )
        queue_event([professor_id], "attendance_check_in", attendance_to_dict(record, db))

    db.commit()
    return {"success": True, "message": "Check-in submitted for professor approval.", "data": attendance_to_dict(record, db)}


@router.get("/status")
def get_attendance_status(db: Session = Depends(get_db), current_user: User = Depends(require_role(ROLE_STUDENT))):
    today = date.today()
    records_today = db.query(Attendance).filter(Attendance.student_id == current_user.id, Attendance.attendance_date == today).all()
    total_records = db.query(func.count(Attendance.id)).filter(Attendance.student_id == current_user.id).scalar() or 0
    total_present = db.query(func.count(Attendance.id)).filter(
        Attendance.student_id == current_user.id,
        Attendance.status.in_(["Approved", "Late"]),
    ).scalar() or 0
    percentage = round((total_present / total_records) * 100, 1) if total_records else 0
    active = get_active_schedule(db, current_user)
    return {
        "success": True,
        "data": {
            "checked_in_today": len(records_today) > 0,
            "pending_today": any(r.status == "Pending" for r in records_today),
            "total_present": total_present,
            "total_records": total_records,
            "percentage": percentage,
            "active_class": {
                "id": active.id,
                "course_code": active.course_code,
                "course_name": active.course_label,
                "room": active.room_location,
                "start_time": active.start_time,
                "end_time": active.end_time,
                "professor": active.section_or_instructor,
            } if active else None,
        },
    }


@router.get("/history")
def get_attendance_history(
    student_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target_id = student_id or current_user.id
    if current_user.role == ROLE_STUDENT and target_id != current_user.id:
        raise HTTPException(403, "Students can only view their own attendance.")
    query = db.query(Attendance).filter(Attendance.student_id == target_id)
    if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD]:
        query = query.filter(Attendance.professor_id == current_user.id)
    records = query.order_by(Attendance.attendance_date.desc(), Attendance.check_in_at.desc()).all()
    return {"success": True, "data": [attendance_to_dict(r, db) for r in records]}


@router.get("/live")
def live_check_ins(
    section: Optional[str] = Query(None),
    course_code: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR)),
):
    query = db.query(Attendance).filter(Attendance.attendance_date == date.today())
    if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD]:
        query = query.filter(Attendance.professor_id == current_user.id)
    if section:
        query = query.filter(Attendance.section == section)
    if course_code:
        query = query.filter(Attendance.course_code == course_code)
    records = query.order_by(Attendance.check_in_at.desc()).all()
    return {"success": True, "data": [attendance_to_dict(r, db) for r in records]}


@router.patch("/{record_id}/status")
def update_attendance_status(
    record_id: int,
    req: AttendanceDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR)),
):
    if req.status not in VALID_STATUSES:
        raise HTTPException(400, f"Invalid status. Use one of: {', '.join(sorted(VALID_STATUSES))}.")
    record = db.query(Attendance).filter(Attendance.id == record_id).first()
    if not record:
        raise HTTPException(404, "Attendance record not found.")
    if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD] and record.professor_id != current_user.id:
        raise HTTPException(403, "You can only manage your own class attendance.")
    record.status = req.status
    record.notes = req.notes
    record.decided_at = datetime.utcnow()
    record.decided_by = current_user.id
    write_audit_log(db, current_user.id, "attendance_status_updated", "attendance", record.id, req.notes, {"status": req.status})
    notify_attendance_student(db, record)
    db.commit()
    return {"success": True, "data": attendance_to_dict(record, db)}


@router.patch("/bulk-status")
def bulk_update_attendance(
    req: AttendanceBulkDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR)),
):
    if req.status not in VALID_STATUSES:
        raise HTTPException(400, f"Invalid status. Use one of: {', '.join(sorted(VALID_STATUSES))}.")
    records = db.query(Attendance).filter(Attendance.id.in_(req.record_ids)).all()
    changed = []
    for record in records:
        if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD] and record.professor_id != current_user.id:
            continue
        record.status = req.status
        record.notes = req.notes
        record.decided_at = datetime.utcnow()
        record.decided_by = current_user.id
        write_audit_log(db, current_user.id, "attendance_bulk_status_updated", "attendance", record.id, req.notes, {"status": req.status})
        notify_attendance_student(db, record)
        changed.append(attendance_to_dict(record, db))
    db.commit()
    return {"success": True, "data": changed}


@router.post("/override")
def override_attendance(
    req: AttendanceOverride,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR)),
):
    if req.status not in VALID_STATUSES:
        raise HTTPException(400, f"Invalid status. Use one of: {', '.join(sorted(VALID_STATUSES))}.")
    student = db.query(User).filter(User.id == req.student_id).first()
    if not student:
        raise HTTPException(404, "Student not found.")
    professor_id = req.professor_id or (current_user.id if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD] else None)
    existing = db.query(Attendance).filter(
        Attendance.student_id == req.student_id,
        Attendance.attendance_date == req.attendance_date,
        Attendance.course_code == req.course_code,
    ).first()
    source = "admin_override" if current_user.role in [ROLE_ADMIN, ROLE_REGISTRAR] else "professor_override"
    record = existing or Attendance(student_id=req.student_id, attendance_date=req.attendance_date)
    record.professor_id = professor_id
    record.course_code = req.course_code
    record.course_name = req.course_name
    record.section = req.section or student.department_section
    record.status = req.status
    record.source = source
    record.notes = req.notes
    record.decided_at = datetime.utcnow()
    record.decided_by = current_user.id
    if not existing:
        record.check_in_at = datetime.utcnow()
        db.add(record)
    db.flush()
    write_audit_log(db, current_user.id, "attendance_override", "attendance", record.id, req.reason or req.notes, {"status": req.status})
    notify_attendance_student(db, record)
    db.commit()
    return {"success": True, "data": attendance_to_dict(record, db)}


@router.delete("/student/{student_id}")
def reset_student_attendance(
    student_id: str,
    reason: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD, ROLE_ADMIN, ROLE_REGISTRAR)),
):
    query = db.query(Attendance).filter(Attendance.student_id == student_id)
    if current_user.role in [ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD]:
        query = query.filter(Attendance.professor_id == current_user.id)
    count = query.count()
    query.delete(synchronize_session=False)
    write_audit_log(db, current_user.id, "attendance_reset", "attendance", student_id, reason, {"deleted_records": count})
    create_notification(db, student_id, "Attendance reset", "Your attendance records were reset by an authorized staff member.", "attendance", "attendance")
    db.commit()
    queue_event([student_id], "attendance_reset", {"student_id": student_id})
    return {"success": True, "message": f"Deleted {count} attendance records."}
