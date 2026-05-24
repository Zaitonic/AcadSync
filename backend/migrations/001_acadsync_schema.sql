-- AcadSync PostgreSQL schema reference.
-- The FastAPI app creates the same structure through SQLAlchemy metadata at runtime.

CREATE TABLE IF NOT EXISTS sections (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  year_level VARCHAR(20) NOT NULL,
  status VARCHAR(20) DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  credit_units INTEGER DEFAULT 3 NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(20) PRIMARY KEY,
  password_hash VARCHAR(255),
  auth_provider VARCHAR(20) DEFAULT 'local' NOT NULL,
  oauth_id VARCHAR(255) UNIQUE,
  name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin','registrar','program_head','instructor','student')),
  email VARCHAR(100) UNIQUE,
  phone VARCHAR(20),
  avatar VARCHAR(10),
  bio TEXT,
  department_section VARCHAR(50) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  status VARCHAR(20) DEFAULT 'Active',
  enrollment_status VARCHAR(20) DEFAULT 'Regular',
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP
);

CREATE TABLE IF NOT EXISTS section_courses (
  section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  PRIMARY KEY (section_id, course_id)
);

CREATE TABLE IF NOT EXISTS section_instructors (
  section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  instructor_id VARCHAR(20) REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (section_id, instructor_id)
);

CREATE TABLE IF NOT EXISTS user_preferences (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(20) UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dark_mode BOOLEAN DEFAULT TRUE,
  accent_color VARCHAR(20) DEFAULT 'indigo',
  notifications_email BOOLEAN DEFAULT TRUE,
  notifications_bell BOOLEAN DEFAULT TRUE,
  notifications_messages BOOLEAN DEFAULT TRUE,
  notifications_push BOOLEAN DEFAULT TRUE,
  notifications_sms BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS schedules (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_code VARCHAR(20) NOT NULL,
  course_label VARCHAR(100) NOT NULL,
  day_of_week VARCHAR(20) NOT NULL,
  start_time VARCHAR(8) NOT NULL,
  end_time VARCHAR(8) NOT NULL,
  room_location VARCHAR(50) NOT NULL,
  section_or_instructor VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assignments (
  id SERIAL PRIMARY KEY,
  instructor_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  section VARCHAR(50),
  course_code VARCHAR(20) NOT NULL,
  course_name VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  due_date TIMESTAMP NOT NULL,
  max_points INTEGER NOT NULL,
  allowed_file_types VARCHAR(255),
  allow_late BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL PRIMARY KEY,
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_path VARCHAR(255),
  file_original_name VARCHAR(255),
  submission_url VARCHAR(500),
  status VARCHAR(20) DEFAULT 'Submitted',
  is_late BOOLEAN DEFAULT FALSE,
  malware_scan_status VARCHAR(30) DEFAULT 'stub_clean',
  grade INTEGER,
  feedback TEXT,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  graded_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS grade_weight_presets (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  is_default BOOLEAN DEFAULT TRUE,
  attendance_weight DOUBLE PRECISION DEFAULT 10,
  recitation_weight DOUBLE PRECISION DEFAULT 20,
  quizzes_weight DOUBLE PRECISION DEFAULT 20,
  activities_weight DOUBLE PRECISION DEFAULT 20,
  exams_weight DOUBLE PRECISION DEFAULT 30,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS grades (
  id SERIAL PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  professor_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(100) NOT NULL,
  section VARCHAR(50) NOT NULL,
  attendance_score DOUBLE PRECISION DEFAULT 0,
  recitation_score DOUBLE PRECISION DEFAULT 0,
  quizzes_data TEXT DEFAULT '[]',
  activities_score DOUBLE PRECISION DEFAULT 0,
  exam_score DOUBLE PRECISION DEFAULT 0,
  final_grade DOUBLE PRECISION DEFAULT 5,
  percentage_score DOUBLE PRECISION DEFAULT 0,
  remarks VARCHAR(20) DEFAULT 'Failed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id SERIAL PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  professor_id VARCHAR(20) REFERENCES users(id) ON DELETE SET NULL,
  schedule_id INTEGER REFERENCES schedules(id) ON DELETE SET NULL,
  course_code VARCHAR(20),
  course_name VARCHAR(100),
  section VARCHAR(50),
  attendance_date DATE NOT NULL,
  status VARCHAR(20) DEFAULT 'Pending',
  source VARCHAR(20) DEFAULT 'student_check_in',
  check_in_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  decided_at TIMESTAMP,
  decided_by VARCHAR(20) REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_id, attendance_date, course_code)
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  from_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  is_spam BOOLEAN DEFAULT FALSE,
  is_important BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  author_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  announcement_type VARCHAR(50) NOT NULL,
  color VARCHAR(20) NOT NULL,
  target_audience VARCHAR(20) NOT NULL,
  target_class VARCHAR(50),
  is_pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  category VARCHAR(30) NOT NULL,
  link VARCHAR(120),
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_id VARCHAR(20) REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(50),
  reason TEXT,
  metadata_json TEXT DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
