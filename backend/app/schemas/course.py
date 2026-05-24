from typing import Optional
from pydantic import BaseModel

class CourseBase(BaseModel):
    code: str
    name: str
    credit_units: int = 3

class CourseCreate(CourseBase):
    pass

class CourseUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    credit_units: Optional[int] = None

class CourseResponse(CourseBase):
    id: int

    class Config:
        from_attributes = True
