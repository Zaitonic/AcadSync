"""Default seed data migrated from the prototype's JavaScript constants."""

from datetime import datetime, timedelta, date

from app.security import hash_password
from app.utils.constants import ROLE_ADMIN, ROLE_INSTRUCTOR, ROLE_STUDENT


def get_default_courses():
    """Return default course records."""
    return [
        {"id": 1, "code": "IT401", "name": "Advanced Web Development", "credit_units": 3},
        {"id": 2, "code": "IT402", "name": "Database Systems", "credit_units": 3},
        {"id": 3, "code": "IT403", "name": "Software Engineering", "credit_units": 3},
        {"id": 4, "code": "IT404", "name": "Capstone Project", "credit_units": 6},
        {"id": 5, "code": "GE101", "name": "Purposive Communication", "credit_units": 3},
    ]


def get_default_section_course_links():
    return {
        1: ["IT401", "IT402", "GE101"],
        2: ["IT403", "IT404"],
        3: ["IT401"],
    }


def get_default_section_instructor_links():
    return {
        1: ["INS-00001", "INS-00002"],
        2: ["INS-00001"],
        3: ["INS-00002"],
    }


def get_default_grade_weight_presets():
    return [
        {
            "name": "Default PH College Breakdown",
            "is_default": True,
            "attendance_weight": 10.0,
            "recitation_weight": 20.0,
            "quizzes_weight": 20.0,
            "activities_weight": 20.0,
            "exams_weight": 30.0,
        }
    ]


def get_default_users():
    """Return default user records with bcrypt-hashed passwords."""
    return [
        {
            "id": "ADM-00001",
            "password_hash": hash_password("admin123"),
            "name": "Admin Sarah",
            "role": ROLE_ADMIN,
            "department_section": "Registrar Office",
            "avatar": "AS",
            "email": "sarah.admin@acadsync.edu.ph",
            "phone": "+63 912 000 0001",
            "bio": "Registrar administrator.",
        },
        {
            "id": "ADM-00002",
            "password_hash": hash_password("admin456"),
            "name": "Admin John Reyes",
            "role": ROLE_ADMIN,
            "department_section": "IT Department",
            "avatar": "JR",
            "email": "john.reyes@acadsync.edu.ph",
            "phone": "+63 912 000 0002",
            "bio": "IT systems administrator.",
        },
        {
            "id": "INS-00001",
            "password_hash": hash_password("teach123"),
            "name": "Prof. Michael Lim",
            "role": ROLE_INSTRUCTOR,
            "department_section": "IT Department",
            "avatar": "ML",
            "email": "michael.lim@acadsync.edu.ph",
            "phone": "+63 912 000 0003",
            "bio": "Web and software development faculty.",
        },
        {
            "id": "INS-00002",
            "password_hash": hash_password("teach456"),
            "name": "Prof. Ana Santos",
            "role": ROLE_INSTRUCTOR,
            "department_section": "IT Department",
            "avatar": "AS",
            "email": "ana.santos@acadsync.edu.ph",
            "phone": "+63 912 000 0004",
            "bio": "Database systems faculty.",
        },
        {
            "id": "STU24-00001",
            "password_hash": hash_password("student123"),
            "name": "Princess Grace Siervo",
            "role": ROLE_STUDENT,
            "department_section": "BSCS 1-A",
            "section_id": 1,
            "enrollment_status": "Regular",
            "avatar": "PS",
            "email": "lozadamarklaurence226@gmail.com",
            "phone": "+63 912 000 0005",
            "bio": "4th year BSIT student, Dean's Lister.",
            "status": "Active",
        },
        {
            "id": "STU23-00002",
            "password_hash": hash_password("student456"),
            "name": "Juan Dela Cruz",
            "role": ROLE_STUDENT,
            "department_section": "BSCS 1-A",
            "section_id": 1,
            "enrollment_status": "Irregular",
            "avatar": "JD",
            "email": "marklaurencelozada6@gmail.com",
            "phone": "+63 912 000 0006",
            "bio": "4th year BSIT student.",
            "status": "Active",
        },
        {
            "id": "STU22-00003",
            "password_hash": hash_password("student789"),
            "name": "Maria Clara",
            "role": ROLE_STUDENT,
            "department_section": "BSIT 2-B",
            "section_id": 2,
            "enrollment_status": "Dropped",
            "avatar": "MC",
            "email": "zyrus.john.magsumbol.edu.ph@gmail.com",
            "phone": "+63 912 000 0007",
            "bio": "2nd year BSIT student.",
            "status": "Active",
        },
    ]


def get_default_announcements():
    """Return default announcement records."""
    base_date = datetime.utcnow() - timedelta(days=7)
    return [
        {
            "author_id": "ADM-00001",
            "title": "Enrollment Period Extended",
            "body": "Late enrollment is now open until May 5, 2026. Visit the registrar for assistance.",
            "announcement_type": "CAMPUS",
            "color": "indigo",
            "target_audience": "ALL",
            "created_at": base_date + timedelta(days=0),
        },
        {
            "author_id": "ADM-00002",
            "title": "System Maintenance Tonight",
            "body": "AcadSync will be offline from 11PM to 2AM for scheduled maintenance.",
            "announcement_type": "URGENT",
            "color": "red",
            "target_audience": "ALL",
            "is_pinned": True,
            "created_at": base_date + timedelta(days=0),
        },
        {
            "author_id": "ADM-00001",
            "title": "Faculty Meeting Reminder",
            "body": "All faculty members are required to attend the monthly meeting on April 28.",
            "announcement_type": "FACULTY",
            "color": "amber",
            "target_audience": "FACULTY",
            "created_at": base_date + timedelta(days=-1),
        },
        {
            "author_id": "ADM-00001",
            "title": "Midterm Grades Released",
            "body": "Check your student portal for updated grades. Contact your instructor for concerns.",
            "announcement_type": "ACADEMIC",
            "color": "emerald",
            "target_audience": "STUDENTS",
            "created_at": base_date + timedelta(days=-2),
        },
    ]


def get_default_messages():
    """Return default message records."""
    base_date = datetime.utcnow() - timedelta(days=7)
    return [
        {
            "from_id": "INS-00001",
            "to_id": "STU24-00001",
            "subject": "Re: Project Extension Request",
            "body": "I've approved your extension request. Please submit by Friday. Make sure to include all required documentation.",
            "is_read": False,
            "created_at": base_date + timedelta(days=0),
        },
        {
            "from_id": "ADM-00001",
            "to_id": "STU24-00001",
            "subject": "Document Ready for Pickup",
            "body": "Your Certificate of Registration is ready. Please visit the registrar office during business hours (8AM–5PM, Mon–Fri).",
            "is_read": True,
            "created_at": base_date + timedelta(days=-1),
        },
        {
            "from_id": "STU24-00001",
            "to_id": "INS-00001",
            "subject": "Project Extension Request",
            "body": "Good day, Prof. Lim. May I request a 3-day extension for the final project?",
            "is_read": True,
            "created_at": base_date + timedelta(days=-1),
        },
        {
            "from_id": "STU24-00001",
            "to_id": "ADM-00001",
            "subject": "Request for Certificate of Enrollment",
            "body": "Good day. I would like to request a Certificate of Enrollment for scholarship purposes.",
            "is_read": True,
            "created_at": base_date + timedelta(days=-2),
        },
    ]


def get_default_assignments():
    """Return default assignment records."""
    return [
        {
            "instructor_id": "INS-00001",
            "section": "BSCS 1-A",
            "course_code": "IT401",
            "course_name": "Advanced Web Development",
            "title": "Final Project – E-Commerce Website",
            "description": "Build a fully functional e-commerce platform with cart and checkout features.",
            "due_date": datetime.utcnow() + timedelta(days=14),
            "max_points": 100,
            "allowed_file_types": ".pdf,.doc,.docx,.zip,.jpg,.png",
            "allow_late": False,
        },
        {
            "instructor_id": "INS-00002",
            "section": "BSCS 1-A",
            "course_code": "IT402",
            "course_name": "Database Systems",
            "title": "SQL Optimization Lab",
            "description": "Optimize the given queries and document your approach. Include execution plans.",
            "due_date": datetime.utcnow() + timedelta(days=7),
            "max_points": 50,
            "allowed_file_types": ".pdf,.doc,.docx,.sql,.txt",
            "allow_late": True,
        },
    ]


def get_default_submissions():
    """Return default submission records (linked to assignment 2)."""
    return [
        {
            "assignment_id": 2,  # SQL Optimization Lab
            "student_id": "STU24-00001",
            "file_path": "uploads/submissions/STU24-00001_IT402_optimization_lab.pdf",
            "file_original_name": "optimization_lab.pdf",
            "status": "Submitted",
            "is_late": False,
            "malware_scan_status": "stub_clean",
            "grade": None,
            "submitted_at": datetime(2026, 4, 22, 10, 0, 0),
        },
    ]


def get_default_schedules():
    """Return default schedule records."""
    return [
        # Student STU24-00001 schedule
        {"user_id": "STU24-00001", "course_code": "IT401", "course_label": "Advanced Web Dev", "day_of_week": "Monday", "start_time": "08:00", "end_time": "09:30", "room_location": "Room 401", "section_or_instructor": "Prof. Lim"},
        {"user_id": "STU24-00001", "course_code": "IT402", "course_label": "Database Systems", "day_of_week": "Monday", "start_time": "10:00", "end_time": "11:30", "room_location": "Room 302", "section_or_instructor": "Prof. Santos"},
        {"user_id": "STU24-00001", "course_code": "IT403", "course_label": "Software Engineering", "day_of_week": "Tuesday", "start_time": "13:00", "end_time": "14:30", "room_location": "Lab 5", "section_or_instructor": "Prof. Cruz"},
        {"user_id": "STU24-00001", "course_code": "IT401", "course_label": "Advanced Web Dev", "day_of_week": "Wednesday", "start_time": "08:00", "end_time": "09:30", "room_location": "Room 401", "section_or_instructor": "Prof. Lim"},
        {"user_id": "STU24-00001", "course_code": "IT402", "course_label": "Database Systems", "day_of_week": "Thursday", "start_time": "10:00", "end_time": "11:30", "room_location": "Room 302", "section_or_instructor": "Prof. Santos"},
        {"user_id": "STU24-00001", "course_code": "IT404", "course_label": "Capstone Project", "day_of_week": "Friday", "start_time": "08:00", "end_time": "11:00", "room_location": "Lab 3", "section_or_instructor": "Prof. Reyes"},
        # Instructor INS-00001 schedule
        {"user_id": "INS-00001", "course_code": "IT401-A", "course_label": "Advanced Web Dev", "day_of_week": "Monday", "start_time": "08:00", "end_time": "09:30", "room_location": "Room 401", "section_or_instructor": "BSIT 4A"},
        {"user_id": "INS-00001", "course_code": "IT401-B", "course_label": "Advanced Web Dev", "day_of_week": "Monday", "start_time": "10:00", "end_time": "11:30", "room_location": "Room 401", "section_or_instructor": "BSIT 4B"},
        {"user_id": "INS-00001", "course_code": "IT401-A", "course_label": "Advanced Web Dev", "day_of_week": "Wednesday", "start_time": "08:00", "end_time": "09:30", "room_location": "Room 401", "section_or_instructor": "BSIT 4A"},
        {"user_id": "INS-00001", "course_code": "IT305", "course_label": "Web Systems", "day_of_week": "Friday", "start_time": "13:00", "end_time": "14:30", "room_location": "Room 305", "section_or_instructor": "BSIT 3A"},
    ]


def get_default_preferences():
    """Return default user preference records."""
    return [
        {"user_id": uid, "dark_mode": True, "accent_color": "indigo"}
        for uid in ["ADM-00001", "ADM-00002", "INS-00001", "INS-00002", "STU24-00001", "STU23-00002", "STU22-00003"]
    ]


def get_default_grades():
    """Return default grade records for demo dashboards."""
    now = datetime.utcnow()
    return [
        {
            "student_id": "STU24-00001",
            "professor_id": "INS-00001",
            "subject": "Advanced Web Development",
            "section": "BSCS 1-A",
            "attendance_score": 96,
            "recitation_score": 92,
            "quizzes_data": '[{"name":"Quiz 1","score":18,"max":20},{"name":"Quiz 2","score":42,"max":50}]',
            "activities_score": 88,
            "exam_score": 91,
            "percentage_score": 91.0,
            "final_grade": 1.50,
            "remarks": "Passed",
            "created_at": now,
            "updated_at": now,
        },
        {
            "student_id": "STU24-00001",
            "professor_id": "INS-00002",
            "subject": "Database Systems",
            "section": "BSCS 1-A",
            "attendance_score": 93,
            "recitation_score": 89,
            "quizzes_data": '[{"name":"Quiz 1","score":45,"max":50}]',
            "activities_score": 84,
            "exam_score": 88,
            "percentage_score": 88.0,
            "final_grade": 1.75,
            "remarks": "Passed",
            "created_at": now,
            "updated_at": now,
        },
        {
            "student_id": "STU23-00002",
            "professor_id": "INS-00001",
            "subject": "Advanced Web Development",
            "section": "BSCS 1-A",
            "attendance_score": 78,
            "recitation_score": 81,
            "quizzes_data": '[{"name":"Quiz 1","score":16,"max":20}]',
            "activities_score": 79,
            "exam_score": 82,
            "percentage_score": 80.5,
            "final_grade": 2.50,
            "remarks": "Passed",
            "created_at": now,
            "updated_at": now,
        },
    ]


def get_default_attendance():
    """Return attendance records with mixed statuses."""
    today = date.today()
    yesterday = today - timedelta(days=1)
    return [
        {
            "student_id": "STU24-00001",
            "professor_id": "INS-00001",
            "course_code": "IT401",
            "course_name": "Advanced Web Development",
            "section": "BSCS 1-A",
            "attendance_date": today,
            "status": "Approved",
            "source": "student_check_in",
            "check_in_at": datetime.utcnow() - timedelta(hours=1),
            "decided_at": datetime.utcnow() - timedelta(minutes=45),
            "decided_by": "INS-00001",
        },
        {
            "student_id": "STU23-00002",
            "professor_id": "INS-00001",
            "course_code": "IT401",
            "course_name": "Advanced Web Development",
            "section": "BSCS 1-A",
            "attendance_date": today,
            "status": "Pending",
            "source": "student_check_in",
            "check_in_at": datetime.utcnow() - timedelta(minutes=20),
        },
        {
            "student_id": "STU24-00001",
            "professor_id": "INS-00002",
            "course_code": "IT402",
            "course_name": "Database Systems",
            "section": "BSCS 1-A",
            "attendance_date": yesterday,
            "status": "Late",
            "source": "professor_override",
            "check_in_at": datetime.utcnow() - timedelta(days=1, hours=2),
            "decided_at": datetime.utcnow() - timedelta(days=1, hours=1),
            "decided_by": "INS-00002",
            "notes": "Arrived after grace period.",
        },
    ]


def get_default_sections():
    """Return default section records."""
    return [
        {
            "id": 1,
            "name": "BSCS 1-A",
            "year_level": "1st Year",
            "status": "Active",
        },
        {
            "id": 2,
            "name": "BSIT 2-B",
            "year_level": "2nd Year",
            "status": "Active",
        },
        {
            "id": 3,
            "name": "BSCS 3-C",
            "year_level": "3rd Year",
            "status": "Inactive",
        }
    ]
