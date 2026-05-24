import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
            # Database
            DATABASE_URL: str = "sqlite:////tmp/acadsync.db" if os.environ.get("VERCEL") else "sqlite:///./acadsync.db"

    # JWT
            JWT_SECRET: str = "acadsync-super-secret-key-change-in-production"
            JWT_ALGORITHM: str = "HS256"
            ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
            REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS
            CORS_ORIGINS: list[str] = [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "http://localhost:5174",
                "http://127.0.0.1:5174",
                "http://localhost:5175",
                "http://127.0.0.1:5175",
                "http://localhost:5176",
                "http://127.0.0.1:5176",
                "http://localhost:3000",
                "http://127.0.0.1:3000",
                "https://acad-sync-one.vercel.app",
                "http://127.0.0.1:3000",
                "https://acad-sync-one.vercel.app",
                "https://acad-sync-2a5ts36a0-gargolesjohn853-3274s-projects.vercel.app",
            ]

    # File uploads
            UPLOAD_DIR: str = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")

    # Demo mode (shows OTP in response)
            DEMO_MODE: bool = True

    # App
            APP_NAME: str = "AcadSync"
            APP_VERSION: str = "1.0.0"

    # OAuth
            GOOGLE_CLIENT_ID: str = ""
            FACEBOOK_APP_ID: str = ""
            FACEBOOK_APP_SECRET: str = ""

    # Brevo Email Configuration
            BREVO_API_KEY: str = ""
            BREVO_SENDER_EMAIL: str = "noreply@acadsync.edu.ph"
            BREVO_SENDER_NAME: str = "AcadSync Notifications"

settings = Settings()
