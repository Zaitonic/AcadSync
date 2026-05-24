"""Attendance model."""

from datetime import datetime, date

from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Index, UniqueConstraint, Text
from sqlalchemy.orm import relationship

from app.database import Base


class Attendance(Base):
    __tablename__ = "attendance_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(String(20), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    professor_id = Column(String(20), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    schedule_id = Column(Integer, ForeignKey("schedules.id", ondelete="SET NULL"), nullable=True)
    course_code = Column(String(20), nullable=True)
    course_name = Column(String(100), nullable=True)
    section = Column(String(50), nullable=True)
    attendance_date = Column(Date, default=date.today, nullable=False)
    status = Column(String(20), default="Pending", nullable=False)  # Pending, Approved, Late, Absent, Rejected
    source = Column(String(20), default="student_check_in", nullable=False)  # student_check_in, professor_override, admin_override
    check_in_at = Column(DateTime, default=datetime.utcnow)
    decided_at = Column(DateTime, nullable=True)
    decided_by = Column(String(20), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    student = relationship("User", foreign_keys=[student_id], backref="attendance_records")
    professor = relationship("User", foreign_keys=[professor_id])
    approver = relationship("User", foreign_keys=[decided_by])
    schedule = relationship("Schedule")

    __table_args__ = (
        UniqueConstraint("student_id", "attendance_date", "course_code", name="uq_student_date_course"),
        Index("idx_attendance_student_id", "student_id"),
        Index("idx_attendance_professor_id", "professor_id"),
        Index("idx_attendance_status", "status"),
        Index("idx_attendance_date", "attendance_date"),
    )
