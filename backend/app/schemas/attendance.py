from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel


class AttendanceDecision(BaseModel):
    status: str
    notes: Optional[str] = None


class AttendanceOverride(BaseModel):
    student_id: str
    attendance_date: date
    status: str
    course_code: Optional[str] = None
    course_name: Optional[str] = None
    section: Optional[str] = None
    professor_id: Optional[str] = None
    notes: Optional[str] = None
    reason: Optional[str] = None


class AttendanceBulkDecision(BaseModel):
    record_ids: list[int]
    status: str
    notes: Optional[str] = None


class AttendanceResponse(BaseModel):
    id: int
    student_id: str
    student_name: Optional[str] = None
    professor_id: Optional[str] = None
    professor_name: Optional[str] = None
    schedule_id: Optional[int] = None
    course_code: Optional[str] = None
    course_name: Optional[str] = None
    section: Optional[str] = None
    attendance_date: date
    status: str
    source: str
    check_in_at: Optional[datetime] = None
    decided_at: Optional[datetime] = None
    decided_by: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
