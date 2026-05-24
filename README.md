# AcadSync

AcadSync is a role-based academic management platform for Students, Professors/Instructors, and Administrators/Registrars. It includes secure JWT login, dashboards, grades and GWA, attendance approvals, assignments and submissions, announcements, direct messaging, notifications, audit logging, analytics, and realtime dashboard updates.

## Stack

- Frontend: React + TypeScript + Vite, React Router-style hash navigation, responsive CSS
- Backend: FastAPI + SQLAlchemy, JWT auth, RBAC middleware
- Database: SQLite for local demo by default; PostgreSQL-compatible SQLAlchemy models and a schema reference in `backend/migrations/001_acadsync_schema.sql`
- Realtime: authenticated WebSocket endpoint at `/ws`
- Uploads: server-side assignment upload storage with file-size/type checks and malware-scan stubs

## Default Accounts

| Role | User ID | Password |
| --- | --- | --- |
| Admin | `ADM-00001` | `admin123` |
| Professor | `INS-00001` | `teach123` |
| Student | `STU24-00001` | `student123` |

## Run Locally

Install dependencies:

```bash
npm install --prefix frontend
pip install -r backend/requirements.txt
```

Start the backend:

```bash
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Start the frontend:

```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Open:

- App: `http://127.0.0.1:5173`
- API docs: `http://127.0.0.1:8000/docs`

If port `5173` is already occupied, use another Vite port. The backend CORS list includes `5173` through `5176`.

## Environment Variables

Backend settings are read from environment variables through `backend/app/config.py`.

- `DATABASE_URL`: SQLAlchemy database URL. Default is `sqlite:///./acadsync.db`.
- `JWT_SECRET`: JWT signing secret. Change this in production.
- `ACCESS_TOKEN_EXPIRE_MINUTES`: access-token lifetime.
- `REFRESH_TOKEN_EXPIRE_DAYS`: refresh-token lifetime.
- `UPLOAD_DIR`: upload storage path.
- `DEMO_MODE`: includes password reset OTP in demo responses when true.
- `GOOGLE_CLIENT_ID`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`: OAuth placeholders.

Frontend:

- `VITE_API_BASE`: optional API base URL. Default is `/v1`, which uses the Vite proxy to `http://127.0.0.1:8000`.
- `VITE_GOOGLE_CLIENT_ID`: Google OAuth 2.0 Web client ID.
- `VITE_GOOGLE_AUTHORIZED_ORIGINS`: comma-separated list of local origins allowed for Google sign-in. Default: `http://localhost:5173,http://127.0.0.1:5173`.

## Google Login Setup

Google error `400: origin_mismatch` is not a password problem. It means the current AcadSync URL is not registered on the Google OAuth client.

For the included client ID, open AcadSync from:

```text
http://localhost:5173
```

In Google Cloud Console, edit the OAuth 2.0 Web Client ID used in `frontend/.env` and `backend/.env`, then add these under **Authorized JavaScript origins**:

```text
http://localhost:5173
http://127.0.0.1:5173
```

If you run Vite on another port, add that exact origin too, for example `http://localhost:5176`. Restart the frontend after changing `.env`.

## Database

The app creates tables automatically from SQLAlchemy metadata on startup and seeds demo data if the users table is empty. The PostgreSQL schema reference is available at:

```text
backend/migrations/001_acadsync_schema.sql
```

To use PostgreSQL, install dependencies and set `DATABASE_URL`, for example:

```bash
set DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/acadsync
```

## Feature Map

- Student: personal grades, component breakdowns, GWA summary, schedule, active class check-in, attendance calendar/history, assignment upload or URL submission, feedback, messages, announcements, preferences.
- Professor: master grading sheet, configurable grading weights, attendance approval and bulk actions, manual attendance overrides, assignment creation, submission grading and feedback, course announcements, messages.
- Administrator/Registrar: user directory, account generation with default passwords, section/course management, global announcements with pinning and urgency colors, global grade review, attendance oversight, audit logs, analytics charts.
- Realtime: grade, attendance, assignment, message, announcement, and notification events are pushed through `/ws` and reflected in the dashboard without manual refresh.
