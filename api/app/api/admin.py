"""Admin endpoints."""

from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.message import Message
from app.models.announcement import Announcement
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.schedule import Schedule
from app.models.user_preference import UserPreference
from app.models.password_reset_token import PasswordResetToken
from app.models.section import Section
from app.models.course import Course
from app.models.attendance import Attendance
from app.models.notification import Notification
from app.models.audit_log import AuditLog
from app.models.grade_weight_preset import GradeWeightPreset
from app.security import require_role
from app.utils.constants import ROLE_ADMIN, ROLE_REGISTRAR, ROLE_STUDENT, ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD
from app.seed.default_data import *

router = APIRouter()


@router.get("/dashboard/stats")
def dashboard_stats(db: Session = Depends(get_db),
                    current_user: User = Depends(require_role(ROLE_ADMIN, ROLE_REGISTRAR))):
    unread = db.query(Message).filter(Message.to_id == current_user.id, Message.is_read == False).count()
    
    # Fetch recent activities
    recent_users = db.query(User).order_by(User.created_at.desc()).limit(4).all()
    recent_announcements = db.query(Announcement).order_by(Announcement.created_at.desc()).limit(4).all()
    
    activities = []
    for u in recent_users:
        activities.append({
            "type": "USER",
            "title": f"New User: {u.name}",
            "description": f"Registered as {u.role.capitalize()}",
            "time": u.created_at.isoformat() if u.created_at else None,
            "icon": "fa-user-plus",
            "color": "#6366f1"
        })
    for a in recent_announcements:
        activities.append({
            "type": "ANNOUNCEMENT",
            "title": a.title,
            "description": f"Posted to {a.target_audience}",
            "time": a.created_at.isoformat() if a.created_at else None,
            "icon": "fa-bullhorn",
            "color": "#10b981"
        })
    
    activities.sort(key=lambda x: x["time"] or "", reverse=True)

    total_students = db.query(User).filter(User.role == ROLE_STUDENT).count()
    total_instructors = db.query(User).filter(User.role.in_([ROLE_INSTRUCTOR, ROLE_PROGRAM_HEAD])).count()
    attendance_total = db.query(Attendance).count()
    attendance_present = db.query(Attendance).filter(Attendance.status.in_(["Approved", "Late"])).count()
    submission_count = db.query(Submission).count()
    graded_count = db.query(Submission).filter(Submission.grade.isnot(None)).count()

    return {"success": True, "data": {
        "unread_messages": unread,
        "total_users": db.query(User).count(),
        "total_announcements": db.query(Announcement).count(),
        "system_status": "online",
        "total_students": total_students,
        "total_instructors": total_instructors,
        "total_admins": db.query(User).filter(User.role == ROLE_ADMIN).count(),
        "total_courses": db.query(Course).count(),
        "total_sections": db.query(Section).count(),
        "submissions": submission_count,
        "graded_submissions": graded_count,
        "attendance_rate": round((attendance_present / attendance_total) * 100, 1) if attendance_total else 0,
        "role_breakdown": [
            {"label": "Students", "value": total_students, "color": "#10b981"},
            {"label": "Faculty", "value": total_instructors, "color": "#6366f1"},
            {"label": "Admins", "value": db.query(User).filter(User.role == ROLE_ADMIN).count(), "color": "#f59e0b"},
        ],
        "usage_breakdown": [
            {"label": "Messages", "value": db.query(Message).count()},
            {"label": "Submissions", "value": submission_count},
            {"label": "Attendance", "value": attendance_total},
            {"label": "Announcements", "value": db.query(Announcement).count()},
        ],
        "recent_activities": activities[:6]
    }}


from app.models.grade import Grade

@router.post("/reset-data")
def reset_data(db: Session = Depends(get_db),
               current_user: User = Depends(require_role(ROLE_ADMIN))):
    """Reset all data to defaults (DEMO only)."""
    # Clear all tables
    db.query(PasswordResetToken).delete()
    db.query(Attendance).delete()
    db.query(Notification).delete()
    db.query(AuditLog).delete()
    db.query(Submission).delete()
    db.query(Assignment).delete()
    db.query(Schedule).delete()
    db.query(Grade).delete()
    db.query(Message).delete()
    db.query(Announcement).delete()
    db.query(UserPreference).delete()
    db.query(User).delete()
    db.query(Section).delete()
    db.query(Course).delete()
    db.query(GradeWeightPreset).delete()
    db.commit()

    # Re-seed
    for s in get_default_sections():
        db.add(Section(**s))
    for c in get_default_courses():
        db.add(Course(**c))
    db.commit()
    for u in get_default_users():
        db.add(User(**u))
    db.commit()
    for section_id, course_codes in get_default_section_course_links().items():
        section = db.query(Section).filter(Section.id == section_id).first()
        if section:
            section.courses = db.query(Course).filter(Course.code.in_(course_codes)).all()
    for section_id, instructor_ids in get_default_section_instructor_links().items():
        section = db.query(Section).filter(Section.id == section_id).first()
        if section:
            section.instructors = db.query(User).filter(User.id.in_(instructor_ids)).all()
    db.commit()
    for a in get_default_announcements():
        db.add(Announcement(**a))
    for m in get_default_messages():
        db.add(Message(**m))
    for a in get_default_assignments():
        db.add(Assignment(**a))
    for w in get_default_grade_weight_presets():
        db.add(GradeWeightPreset(**w))
    db.commit()
    for s in get_default_submissions():
        db.add(Submission(**s))
    for sc in get_default_schedules():
        db.add(Schedule(**sc))
    for p in get_default_preferences():
        db.add(UserPreference(**p))
    for g in get_default_grades():
        db.add(Grade(**g))
    for att in get_default_attendance():
        db.add(Attendance(**att))
    db.commit()

    return {"success": True, "message": "All data reset to defaults"}


@router.get("/audit-logs")
def audit_logs(db: Session = Depends(get_db),
               current_user: User = Depends(require_role(ROLE_ADMIN, ROLE_REGISTRAR))):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()
    return {"success": True, "data": [{
        "id": l.id,
        "actor_id": l.actor_id,
        "actor_name": l.actor.name if l.actor else "System",
        "action": l.action,
        "entity_type": l.entity_type,
        "entity_id": l.entity_id,
        "reason": l.reason,
        "metadata": l.metadata_json,
        "created_at": l.created_at.isoformat() if l.created_at else None,
    } for l in logs]}


from pydantic import BaseModel
from app.utils.email import (
    get_email_settings,
    get_email_logs,
    clear_email_logs,
    verify_brevo_key,
    get_brevo_domains,
    create_brevo_domain,
    authenticate_brevo_domain,
    update_email_settings,
    send_announcement_emails
)

class EmailSettingsUpdate(BaseModel):
    email_provider: str = "smtp"  # "smtp" | "brevo" | "sandbox"
    api_key: str = ""
    sender_email: str = ""
    sender_name: str = "AcadSync Notifications"
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""

class DomainRequest(BaseModel):
    domain: str

class TestEmailRequest(BaseModel):
    test_email: str

@router.get("/email-settings")
def get_admin_email_settings(current_user: User = Depends(require_role(ROLE_ADMIN))):
    settings = get_email_settings()
    
    # Only check Brevo key/domains if provider is brevo
    key_valid = False
    key_message = ""
    domain_data = {"domains": []}
    if settings["email_provider"] == "brevo":
        key_check = verify_brevo_key(settings["api_key"])
        key_valid = key_check["valid"]
        key_message = key_check["message"]
        domain_data = get_brevo_domains(settings["api_key"])
    elif settings["email_provider"] == "smtp":
        key_valid = bool(settings["smtp_username"] and settings["smtp_password"])
        key_message = "Gmail SMTP configured" if key_valid else "Missing SMTP credentials"
    elif settings["email_provider"] == "sandbox":
        key_valid = True
        key_message = "Sandbox Mode (Simulated)"
    
    sender_domain = ""
    if "@" in settings["sender_email"]:
        sender_domain = settings["sender_email"].split("@")[-1]
        
    is_domain_verified = False
    configured_domain_info = None
    for d in domain_data.get("domains", []):
        if d.get("domain") == sender_domain:
            is_domain_verified = d.get("verified", False) and d.get("authenticated", False)
            configured_domain_info = d
            break
            
    return {
        "success": True,
        "data": {
            "email_provider": settings["email_provider"],
            "api_key": settings["api_key"],
            "sender_email": settings["sender_email"],
            "sender_name": settings["sender_name"],
            "smtp_host": settings["smtp_host"],
            "smtp_port": settings["smtp_port"],
            "smtp_username": settings["smtp_username"],
            "smtp_password": settings["smtp_password"],
            "key_valid": key_valid,
            "key_message": key_message,
            "sender_domain": sender_domain,
            "domain_verified": is_domain_verified,
            "domain_info": configured_domain_info,
            "all_domains": domain_data.get("domains", [])
        }
    }

@router.post("/email-settings")
def update_admin_email_settings(req: EmailSettingsUpdate, current_user: User = Depends(require_role(ROLE_ADMIN))):
    update_email_settings(
        api_key=req.api_key,
        sender_email=req.sender_email,
        sender_name=req.sender_name,
        email_provider=req.email_provider,
        smtp_host=req.smtp_host,
        smtp_port=req.smtp_port,
        smtp_username=req.smtp_username,
        smtp_password=req.smtp_password
    )
    return {
        "success": True,
        "message": "Email settings updated successfully."
    }

@router.post("/email-settings/domain")
def add_admin_email_domain(req: DomainRequest, current_user: User = Depends(require_role(ROLE_ADMIN))):
    settings = get_email_settings()
    result = create_brevo_domain(settings["api_key"], req.domain)
    return result

@router.put("/email-settings/domain/authenticate")
def authenticate_admin_email_domain(req: DomainRequest, current_user: User = Depends(require_role(ROLE_ADMIN))):
    settings = get_email_settings()
    result = authenticate_brevo_domain(settings["api_key"], req.domain)
    return result

@router.post("/email-settings/test")
def test_admin_email_sending(req: TestEmailRequest, current_user: User = Depends(require_role(ROLE_ADMIN))):
    settings = get_email_settings()
    try:
        send_announcement_emails(
            title="System Test Announcement",
            body="<p>This is a test notification to verify that the AcadSync Brevo email integration is working correctly.</p><p>If you received this, the setup is successful and delivery is functional!</p>",
            author_name=current_user.name,
            created_at=datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC"),
            recipient_emails=[req.test_email]
        )
        return {"success": True, "message": f"Test email dispatched successfully to {req.test_email}. Please check the logs."}
    except Exception as e:
        return {"success": False, "error": str(e)}

@router.get("/email-settings/logs")
def get_admin_email_logs(current_user: User = Depends(require_role(ROLE_ADMIN))):
    return {"success": True, "data": get_email_logs()}

@router.delete("/email-settings/logs")
def clear_admin_email_logs(current_user: User = Depends(require_role(ROLE_ADMIN))):
    success = clear_email_logs()
    return {"success": success, "message": "Email logs cleared."}
