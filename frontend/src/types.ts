export interface User {
  id: string;
  name: string;
  role: string;
  email?: string;
  phone?: string;
  avatar?: string;
  bio?: string;
  department_section: string;
  enrollment_status: string;
  section_id?: number;
  status: string;
  is_active?: boolean;
  created_at?: string;
  last_login?: string;
}

export interface Course {
  id: number;
  code: string;
  name: string;
  credit_units: number;
}

export interface Section {
  id: number;
  name: string;
  year_level: string;
  status: string;
  courses: Course[];
  instructors: { id: string; name: string; avatar: string }[];
  student_count: number;
  created_at: string;
}

export interface Message {
  id: number;
  from_id: string;
  from_name: string;
  to_id: string;
  to_name: string;
  subject: string;
  body: string;
  is_read: boolean;
  is_spam: boolean;
  is_important: boolean;
  created_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  type: string;
  color: string;
  target_audience: string;
  target_class?: string;
  is_pinned?: boolean;
  author_id: string;
  author_name: string;
  created_at: string;
}

export interface Assignment {
  id: number;
  course_code: string;
  course_name: string;
  section?: string;
  title: string;
  description: string;
  due_date: string;
  max_points: number;
  allowed_file_types?: string;
  allow_late?: boolean;
  instructor_id: string;
  instructor_name: string;
  submission_count: number;
  submitted_by_me?: boolean;
  my_grade?: number | null;
  my_feedback?: string | null;
  my_status?: string | null;
  is_submitted?: boolean;
  created_at: string;
  submissions?: Submission[];
}

export interface Submission {
  id: number;
  assignment_id?: number;
  student_id: string;
  student_name?: string;
  file_name?: string;
  submission_url?: string;
  status?: string;
  is_late?: boolean;
  malware_scan_status?: string;
  grade: number | null;
  feedback?: string;
  submitted_at: string;
  graded_at?: string;
}

export interface Schedule {
  id: number;
  course_code: string;
  course_label: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room_location: string;
  section_or_instructor: string;
  created_at?: string;
}

export interface Preferences {
  dark_mode: boolean;
  accent_color: string;
  notifications_email: boolean;
  notifications_bell: boolean;
  notifications_messages: boolean;
  notifications_push: boolean;
  notifications_sms: boolean;
}

export interface Grade {
  id: any;
  student_id: string;
  student_name: string;
  professor_id: string;
  professor_name: string;
  subject: string;
  section: string;
  attendance_score: number;
  recitation_score: number;
  quiz_score: number;
  activities_score: number;
  exam_score: number;
  final_grade: number;
  percentage_score: number;
  credit_units?: number;
  quiz_percentage?: number;
  quizzes_data?: string;
  breakdown?: Record<string, { raw: number | string; percentage: number }>;
  remarks: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: number;
  student_id: string;
  student_name?: string;
  professor_id?: string;
  professor_name?: string;
  schedule_id?: number;
  course_code?: string;
  course_name?: string;
  section?: string;
  attendance_date: string;
  status: 'Pending' | 'Approved' | 'Late' | 'Absent' | 'Rejected';
  source: string;
  check_in_at?: string;
  decided_at?: string;
  decided_by?: string;
  notes?: string;
  created_at?: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  body: string;
  category: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface PaginatedData<T> {
  items: T[];
  total: number;
  page: number;
  per_page?: number;
  total_pages?: number;
  unread_count?: number;
}
