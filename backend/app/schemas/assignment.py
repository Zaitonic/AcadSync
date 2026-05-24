"""Assignment schemas."""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel


class AssignmentCreate(BaseModel):
    course_code: str
    course_name: str
    section: Optional[str] = None
    title: str
    description: str
    due_date: datetime
    max_points: int
    allowed_file_types: Optional[str] = ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.zip"
    allow_late: bool = False


class AssignmentUpdate(BaseModel):
    section: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    max_points: Optional[int] = None
    allowed_file_types: Optional[str] = None
    allow_late: Optional[bool] = None


class AssignmentResponse(BaseModel):
    id: int
    course_code: str
    course_name: str
    section: Optional[str] = None
    title: str
    description: str
    due_date: datetime
    max_points: int
    allowed_file_types: Optional[str] = None
    allow_late: bool = False
    instructor_id: str
    instructor_name: Optional[str] = None
    submission_count: int = 0
    submitted_by_me: Optional[bool] = None
    my_grade: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True
