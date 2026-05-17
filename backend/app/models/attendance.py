"""Attendance model."""

from datetime import datetime, date
from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base


class Attendance(Base):
    __tablename__ = "attendance_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(String(20), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    attendance_date = Column(Date, default=date.today, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    student = relationship("User", backref="attendance_records")

    __table_args__ = (
        UniqueConstraint('student_id', 'attendance_date', name='_student_date_uc'),
        Index("idx_attendance_student_id", "student_id"),
        Index("idx_attendance_date", "attendance_date"),
    )
