"""Attendance endpoints."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User
from app.models.attendance import Attendance
from app.security import get_current_user

router = APIRouter()

@router.post("/check-in")
def check_in(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Allow student to mark attendance for today."""
    today = date.today()
    
    # Check if already checked in
    existing = db.query(Attendance).filter(
        Attendance.student_id == current_user.id,
        Attendance.attendance_date == today
    ).first()
    
    if existing:
        raise HTTPException(400, "You have already marked your attendance for today.")
        
    record = Attendance(student_id=current_user.id, attendance_date=today)
    db.add(record)
    db.commit()
    
    return {"success": True, "message": "Attendance marked for today."}

@router.get("/status")
def get_attendance_status(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Check if student checked in today and get total count."""
    today = date.today()
    checked_in = db.query(Attendance).filter(
        Attendance.student_id == current_user.id,
        Attendance.attendance_date == today
    ).first() is not None
    
    total_present = db.query(func.count(Attendance.id)).filter(
        Attendance.student_id == current_user.id
    ).scalar()
    
    # Simple percentage: total_present / 50 (assuming 50 class days for now) capped at 100
    percentage = min(100, (total_present / 50) * 100) if total_present > 0 else 0
    
    return {
        "success": True,
        "data": {
            "checked_in_today": checked_in,
            "total_present": total_present,
            "percentage": round(percentage, 1)
        }
    }

@router.get("/history")
def get_attendance_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Return all dates student has marked attendance."""
    records = db.query(Attendance).filter(Attendance.student_id == current_user.id).order_by(Attendance.attendance_date.desc()).all()
    return {"success": True, "data": [r.attendance_date.isoformat() for r in records]}
