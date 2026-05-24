import sys
import os
from pathlib import Path

# Add backend directory to sys.path so we can import from app
sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal
from app.models.user import User
from app.utils.constants import ROLE_STUDENT
from app.utils.email import (
    get_email_settings,
    verify_brevo_key,
    get_brevo_domains,
    create_brevo_domain,
    authenticate_brevo_domain,
    send_announcement_emails,
    get_email_logs,
    clear_email_logs,
    update_email_settings
)

def test_brevo_utils():
    print("=== Testing Brevo Email Utilities ===")
    
    # 1. Update settings to sandbox mode
    print("\n1. Configuring mock sandbox credentials...")
    update_email_settings(
        api_key="sandbox_testing_key",
        sender_email="noreply@acadsync.edu.ph",
        sender_name="AcadSync Testing"
    )
    
    settings = get_email_settings()
    print(f"Loaded Settings: {settings}")
    assert settings["api_key"] == "sandbox_testing_key"
    assert settings["sender_email"] == "noreply@acadsync.edu.ph"
    assert settings["sender_name"] == "AcadSync Testing"
    print("[OK] Settings saved and read successfully!")

    # 2. Key Check
    print("\n2. Checking key validity...")
    key_check = verify_brevo_key(settings["api_key"])
    print(f"Key Check: {key_check}")
    assert key_check["valid"] is True
    print("[OK] Mock API key recognized correctly!")

    # 3. Domain Registration and Verification
    print("\n3. Testing domain registration & verification...")
    domain = "acadsync.edu.ph"
    reg_res = create_brevo_domain(settings["api_key"], domain)
    print(f"Register Domain Response: {reg_res}")
    assert reg_res["success"] is True
    assert reg_res["domain"]["domain"] == domain
    
    auth_res = authenticate_brevo_domain(settings["api_key"], domain)
    print(f"Authenticate Domain Response: {auth_res}")
    assert auth_res["success"] is True
    
    domains_list = get_brevo_domains(settings["api_key"])
    print(f"Domains List: {domains_list}")
    domain_entry = next((d for d in domains_list["domains"] if d["domain"] == domain), None)
    assert domain_entry is not None
    assert domain_entry["verified"] is True
    assert domain_entry["authenticated"] is True
    print("[OK] Domain authentication flow runs successfully!")

    # 4. Fetching students & preferences
    print("\n4. Testing student recipient query...")
    db = SessionLocal()
    try:
        active_students = db.query(User).filter(User.role == ROLE_STUDENT, User.is_active == True).all()
        print(f"Total active students in database: {len(active_students)}")
        
        student_emails = []
        for s in active_students:
            if s.email:
                prefs = s.preferences
                if prefs is None or prefs.notifications_email:
                    student_emails.append(s.email)
                    
        print(f"Collected recipient emails (respecting preferences): {student_emails}")
        assert len(student_emails) > 0, "No students found to notify!"
        
        # 5. Send announcement email simulation
        print("\n5. Testing announcement notification dispatch...")
        send_announcement_emails(
            title="Important Exam Notice",
            body="<p>Dear students, please note that the final exams begin next Monday. Prepare well!</p>",
            author_name="Admin Sarah",
            created_at="2026-05-25 04:00 UTC",
            recipient_emails=student_emails
        )
        print("[OK] Send email completed!")
        
        # 6. Check logs
        print("\n6. Auditing logs...")
        logs = get_email_logs()
        print(f"Recent logs (Total {len(logs)}):")
        for log in logs[:2]:
            print(f" - {log['timestamp']} | Subject: {log['subject']} | Status: {log['status']} | Recipients: {len(log['recipients'])}")
            
        assert len(logs) > 0, "Logs are empty after sending!"
        assert logs[0]["subject"] == "New Announcement: Important Exam Notice"
        print("[OK] Email dispatch correctly logged!")
        
        # 7. Reset settings
        print("\n7. Resetting settings for production-ready state...")
        update_email_settings(
            api_key="",
            sender_email="noreply@yourverifieddomain.com",
            sender_name="AcadSync Notifications"
        )
        print("[OK] Credentials reset complete.")
        
    finally:
        db.close()

if __name__ == "__main__":
    try:
        test_brevo_utils()
        print("\n====================================")
        print("SUCCESS: ALL EMAIL INTEGRATION TESTS PASSED SUCCESSFULLY!")
        print("====================================")
    except Exception as e:
        print(f"\nERROR: TEST FAILED: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
