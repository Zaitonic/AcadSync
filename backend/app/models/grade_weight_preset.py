"""Configurable grade calculation weights."""

from datetime import datetime

from sqlalchemy import Column, Integer, String, Float, DateTime, Index, Boolean

from app.database import Base


class GradeWeightPreset(Base):
    __tablename__ = "grade_weight_presets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(80), unique=True, nullable=False)
    is_default = Column(Boolean, default=True, nullable=False)
    attendance_weight = Column(Float, default=10.0, nullable=False)
    recitation_weight = Column(Float, default=20.0, nullable=False)
    quizzes_weight = Column(Float, default=20.0, nullable=False)
    activities_weight = Column(Float, default=20.0, nullable=False)
    exams_weight = Column(Float, default=30.0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        Index("idx_grade_weight_default", "is_default"),
    )
