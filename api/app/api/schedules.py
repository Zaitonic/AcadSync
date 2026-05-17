"""Schedule endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.schedule import Schedule
from app.schemas.schedule import ScheduleCreate
from app.security import get_current_user
from app.models.section import Section
from app.models.course import Course
from app.utils.constants import ROLE_INSTRUCTOR

router = APIRouter()


def sched_to_dict(s):
    return {
        "id": s.id, "course_code": s.course_code, "course_label": s.course_label,
        "day_of_week": s.day_of_week, "start_time": s.start_time, "end_time": s.end_time,
        "room_location": s.room_location, "section_or_instructor": s.section_or_instructor,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


@router.get("")
def get_schedule(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    items = db.query(Schedule).filter(Schedule.user_id == current_user.id).all()
    return {"success": True, "data": [sched_to_dict(s) for s in items]}


@router.get("/pending")
def get_pending_schedules(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """List subjects assigned to instructor that don't have a schedule yet."""
    if current_user.role != ROLE_INSTRUCTOR:
        return {"success": True, "data": []}
        
    # Find sections where this user is an instructor
    sections = db.query(Section).join(Section.instructors).filter(User.id == current_user.id).all()
    
    pending = []
    for sec in sections:
        for course in sec.courses:
            # Check if this course already has a schedule for this instructor in this section
            exists = db.query(Schedule).filter(
                Schedule.user_id == current_user.id,
                Schedule.course_code == course.code,
                Schedule.section_or_instructor == sec.name
            ).first()
            
            if not exists:
                pending.append({
                    "course_code": course.code,
                    "course_name": course.name,
                    "section_name": sec.name,
                    "section_id": sec.id
                })
                
    return {"success": True, "data": pending}


@router.post("")
def add_schedule(req: ScheduleCreate, db: Session = Depends(get_db),
                 current_user: User = Depends(get_current_user)):
    # Create instructor's schedule
    s = Schedule(user_id=current_user.id, course_code=req.course_code, course_label=req.course_label,
                 day_of_week=req.day_of_week, start_time=req.start_time, end_time=req.end_time,
                 room_location=req.room_location, section_or_instructor=req.section_or_instructor)
    db.add(s)
    
    # Also add this schedule to all students in the section
    section = db.query(Section).filter(Section.name == req.section_or_instructor).first()
    if section:
        for student in section.students:
            # Check if student already has this schedule
            exists = db.query(Schedule).filter(
                Schedule.user_id == student.id,
                Schedule.course_code == req.course_code,
                Schedule.day_of_week == req.day_of_week,
                Schedule.start_time == req.start_time
            ).first()
            if not exists:
                student_s = Schedule(
                    user_id=student.id, course_code=req.course_code, course_label=req.course_label,
                    day_of_week=req.day_of_week, start_time=req.start_time, end_time=req.end_time,
                    room_location=req.room_location, section_or_instructor=f"Prof. {current_user.name}"
                )
                db.add(student_s)
                
    db.commit()
    db.refresh(s)
    return {"success": True, "data": sched_to_dict(s)}


@router.delete("/{schedule_id}")
def remove_schedule(schedule_id: int, db: Session = Depends(get_db),
                    current_user: User = Depends(get_current_user)):
    s = db.query(Schedule).filter(Schedule.id == schedule_id, Schedule.user_id == current_user.id).first()
    if not s: 
        raise HTTPException(404, "Schedule not found.")
    
    # If instructor is deleting, also remove for students in that section
    if current_user.role == ROLE_INSTRUCTOR:
        section_name = s.section_or_instructor
        section = db.query(Section).filter(Section.name == section_name).first()
        if section:
            # Delete student schedules matching this class
            db.query(Schedule).filter(
                Schedule.course_code == s.course_code,
                Schedule.day_of_week == s.day_of_week,
                Schedule.start_time == s.start_time,
                Schedule.user_id.in_([student.id for student in section.students])
            ).delete(synchronize_session=False)
            
    db.delete(s)
    db.commit()
    return {"success": True, "message": "Schedule deleted"}
