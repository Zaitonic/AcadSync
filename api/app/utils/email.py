import os
import json
import logging
import requests
import time
from datetime import datetime

logger = logging.getLogger(__name__)

# File path for storing local email logs (real & simulated) for auditing/testing
LOG_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EMAIL_LOGS_FILE = os.path.join(LOG_DIR, "email_logs.json")
SIMULATED_DOMAINS_FILE = os.path.join(LOG_DIR, "simulated_domains.json")

def get_email_settings():
    """
    Dynamically reads settings from the .env file to ensure changes are reflected 
    without requiring a full backend server restart. Falls back to environment variables.
    """
    # Brevo defaults
    api_key = os.getenv("BREVO_API_KEY", "")
    sender_email = os.getenv("BREVO_SENDER_EMAIL", "noreply@acadsync.edu.ph")
    sender_name = os.getenv("BREVO_SENDER_NAME", "AcadSync Notifications")
    
    # SMTP defaults
    email_provider = os.getenv("EMAIL_PROVIDER", "brevo")  # "brevo" | "smtp" | "sandbox"
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_username = os.getenv("SMTP_USERNAME", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    
    env_path = os.path.join(LOG_DIR, ".env")
    if os.path.exists(env_path):
        try:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#"):
                        continue
                    if "=" in line:
                        k, v = line.split("=", 1)
                        k = k.strip()
                        v = v.strip().strip('"').strip("'")
                        if k == "BREVO_API_KEY":
                            api_key = v
                        elif k == "BREVO_SENDER_EMAIL":
                            sender_email = v
                        elif k == "BREVO_SENDER_NAME":
                            sender_name = v
                        elif k == "EMAIL_PROVIDER":
                            email_provider = v
                        elif k == "SMTP_HOST":
                            smtp_host = v
                        elif k == "SMTP_PORT":
                            smtp_port = int(v)
                        elif k == "SMTP_USERNAME":
                            smtp_username = v
                        elif k == "SMTP_PASSWORD":
                            smtp_password = v
        except Exception as e:
            logger.warning(f"Error reading .env file for email settings: {e}")
            
    # Auto-fallback logic if missing credentials
    if email_provider == "brevo" and is_mock_key(api_key):
        email_provider = "sandbox"
    elif email_provider == "smtp" and not smtp_username:
        email_provider = "sandbox"
        
    return {
        "email_provider": email_provider,
        "api_key": api_key,
        "sender_email": sender_email,
        "sender_name": sender_name,
        "smtp_host": smtp_host,
        "smtp_port": smtp_port,
        "smtp_username": smtp_username,
        "smtp_password": smtp_password
    }

def log_email_transaction(subject, sender, recipients, status, mode, error_details=""):
    """Logs email transactions to a local JSON file for visibility and end-to-end testing verification."""
    try:
        logs = []
        if os.path.exists(EMAIL_LOGS_FILE):
            with open(EMAIL_LOGS_FILE, "r", encoding="utf-8") as f:
                try:
                    logs = json.load(f)
                except Exception:
                    logs = []
        
        log_entry = {
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "subject": subject,
            "sender": sender,
            "recipients": recipients,
            "status": status,
            "mode": mode,
            "error_details": error_details
        }
        
        # Insert at the beginning to act as a stack (most recent first)
        logs.insert(0, log_entry)
        # Limit to last 100 logs
        logs = logs[:100]
        
        with open(EMAIL_LOGS_FILE, "w", encoding="utf-8") as f:
            json.dump(logs, f, indent=2, ensure_ascii=False)
    except Exception as e:
        logger.error(f"Failed to log email transaction: {e}")

def get_email_logs():
    """Returns the list of recently logged email notifications."""
    if not os.path.exists(EMAIL_LOGS_FILE):
        return []
    try:
        with open(EMAIL_LOGS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"Failed to read email logs: {e}")
        return []

def clear_email_logs():
    """Clears the local email logs."""
    try:
        with open(EMAIL_LOGS_FILE, "w", encoding="utf-8") as f:
            json.dump([], f)
        return True
    except Exception:
        return False

def is_mock_key(api_key: str) -> bool:
    """Checks if the configured API key is a sandbox/mock key."""
    k = api_key.strip().lower()
    if not k or k in ("none",):
        return True
    return any(x in k for x in ("sandbox", "mock", "test"))

def get_simulated_domains():
    if not os.path.exists(SIMULATED_DOMAINS_FILE):
        default_domains = [
            {
                "id": 1,
                "domain": "acadsync.edu.ph",
                "verified": True,
                "authenticated": True,
                "dns_records": {
                    "dkim": {
                        "type": "txt",
                        "host": "mail._domainkey.acadsync.edu.ph",
                        "value": "v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC3Y..."
                    },
                    "brevo_code": {
                        "type": "txt",
                        "host": "acadsync.edu.ph",
                        "value": "brevo-code-acadsync-verification-key-12345"
                    }
                }
            }
        ]
        with open(SIMULATED_DOMAINS_FILE, "w", encoding="utf-8") as f:
            json.dump(default_domains, f, indent=2)
        return default_domains
    try:
        with open(SIMULATED_DOMAINS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []

def save_simulated_domains(domains):
    try:
        with open(SIMULATED_DOMAINS_FILE, "w", encoding="utf-8") as f:
            json.dump(domains, f, indent=2)
    except Exception as e:
        logger.error(f"Failed to save simulated domains: {e}")

# Helper for Brevo API communication
def call_brevo_api(method: str, path: str, api_key: str, payload=None, retries=2):
    """Utility to make requests to the Brevo API v3 with basic retry logic for transient errors."""
    url = f"https://api.brevo.com/v3{path}"
    headers = {
        "accept": "application/json",
        "api-key": api_key,
        "content-type": "application/json"
    }
    
    for attempt in range(retries + 1):
        try:
            if method.upper() == "GET":
                response = requests.get(url, headers=headers, timeout=10)
            elif method.upper() == "POST":
                response = requests.post(url, json=payload, headers=headers, timeout=10)
            elif method.upper() == "PUT":
                response = requests.put(url, json=payload, headers=headers, timeout=10)
            elif method.upper() == "DELETE":
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                raise ValueError(f"Unsupported HTTP method: {method}")
                
            if response.status_code == 429 and attempt < retries:
                retry_after = int(response.headers.get("Retry-After", 2))
                time.sleep(retry_after)
                continue
                
            return response
        except requests.exceptions.RequestException as e:
            if attempt < retries:
                time.sleep(1)
                continue
            logger.error(f"Network error calling Brevo API: {e}")
            raise e

def verify_brevo_key(api_key: str) -> dict:
    """Verifies if the Brevo API Key is valid by calling the account details endpoint."""
    if is_mock_key(api_key):
        return {"valid": True, "message": "Sandbox Mode (Mock API Key)", "account": {"email": "sandbox@acadsync.edu.ph", "firstName": "Sandbox", "lastName": "User"}}
        
    try:
        response = call_brevo_api("GET", "/account", api_key)
        if response.status_code == 200:
            return {"valid": True, "message": "API key is valid", "account": response.json()}
        else:
            return {"valid": False, "message": f"Invalid API Key (Brevo returned {response.status_code}): {response.text}"}
    except Exception as e:
        return {"valid": False, "message": f"Connection error: {str(e)}"}

def get_brevo_domains(api_key: str):
    """Fetches sending domains from Brevo (or simulated domains in Sandbox Mode)."""
    if is_mock_key(api_key):
        return {"domains": get_simulated_domains()}
        
    try:
        response = call_brevo_api("GET", "/senders/domains", api_key)
        if response.status_code == 200:
            return response.json()
        else:
            return {"domains": []}
    except Exception as e:
        return {"domains": []}

def create_brevo_domain(api_key: str, domain: str):
    """Registers a new sending domain in Brevo (or updates simulated domains)."""
    domain = domain.strip().lower()
    if is_mock_key(api_key):
        domains = get_simulated_domains()
        for d in domains:
            if d["domain"] == domain:
                return {"success": True, "domain": d}
                
        new_id = max([d["id"] for d in domains], default=0) + 1
        new_domain = {
            "id": new_id,
            "domain": domain,
            "verified": False,
            "authenticated": False,
            "dns_records": {
                "dkim": {
                    "type": "txt",
                    "host": f"mail._domainkey.{domain}",
                    "value": f"v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQD{new_id}..."
                },
                "brevo_code": {
                    "type": "txt",
                    "host": domain,
                    "value": f"brevo-code-{domain}-verification-{new_id * 789}"
                }
            }
        }
        domains.append(new_domain)
        save_simulated_domains(domains)
        return {"success": True, "domain": new_domain}
        
    try:
        response = call_brevo_api("POST", "/senders/domains", api_key, payload={"domain": domain})
        if response.status_code in (200, 201):
            return {"success": True, "domain": response.json()}
        else:
            return {"success": False, "error": response.text}
    except Exception as e:
        return {"success": False, "error": str(e)}

def authenticate_brevo_domain(api_key: str, domain: str):
    """Triggers verification/authentication of a domain in Brevo."""
    domain = domain.strip().lower()
    if is_mock_key(api_key):
        domains = get_simulated_domains()
        for d in domains:
            if d["domain"] == domain:
                d["verified"] = True
                d["authenticated"] = True
                save_simulated_domains(domains)
                return {"success": True, "message": "Domain successfully verified in sandbox."}
        return {"success": False, "error": f"Domain {domain} not found in sandbox."}
        
    try:
        response = call_brevo_api("PUT", f"/senders/domains/{domain}/authenticate", api_key)
        if response.status_code in (200, 204):
            return {"success": True, "message": "Domain authentication triggered successfully."}
        else:
            return {"success": False, "error": response.text}
    except Exception as e:
        return {"success": False, "error": str(e)}

def send_announcement_emails(title: str, body: str, author_name: str, created_at: str, recipient_emails: list[str]):
    """
    Sends an announcement notification email to all recipients.
    This runs inside a FastAPI background task, making it fully session-safe.
    """
    settings = get_email_settings()
    provider = settings["email_provider"]
    emails = [e.strip() for e in recipient_emails if e and "@" in e]
    if not emails:
        logger.info("No valid recipient emails provided. Skipping notification.")
        return
        
    subject = f"New Announcement: {title}"
    
    # Prepare HTML Content
    html_content = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #4f46e5; padding-bottom: 10px;">
            <h1 style="color: #4f46e5; margin: 0;">AcadSync Portal</h1>
            <p style="color: #64748b; font-size: 14px; margin: 5px 0 0 0;">Campus Announcement Notification</p>
        </div>
        <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid #4f46e5;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 18px;">{title}</h2>
            <p style="color: #475569; font-size: 13px; margin: 0; line-height: 1.5;">
                <strong>Published By:</strong> {author_name} <br>
                <strong>Date:</strong> {created_at}
            </p>
        </div>
        <div style="color: #334155; line-height: 1.6; font-size: 15px; background: #ffffff; padding: 10px; border: 1px solid #f1f5f9; border-radius: 6px;">
            {body}
        </div>
        <div style="margin-top: 25px; text-align: center;">
            <a href="http://localhost:5173/#announcements" style="background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 14px; box-shadow: 0 4px 6px -1px rgba(79,70,229,0.2);">
                View Announcement in Portal
            </a>
        </div>
        <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px;">
            This is an automated notification from AcadSync. Please do not reply directly to this email.<br>
            If you wish to change your notification preferences, update them in your <a href="http://localhost:5173/#settings" style="color: #4f46e5; text-decoration: underline;">Settings</a>.
        </div>
    </div>
    """

    # 1. RUN IN DIRECT SMTP MODE (Gmail / Custom SMTP)
    if provider == "smtp":
        import smtplib
        from email.mime.multipart import MIMEMultipart
        from email.mime.text import MIMEText
        
        sender_email = settings["smtp_username"]
        sender_name = settings["sender_name"]
        sender_display = f"{sender_name} <{sender_email}>"
        
        try:
            logger.info(f"[SMTP] Preparing announcement dispatch to {len(emails)} students via {settings['smtp_host']}...")
            
            # SMTP requires TLS/SSL. Direct send BCC to hide recipient details
            msg = MIMEMultipart()
            msg['From'] = sender_display
            msg['To'] = sender_email  # Sent To Self
            msg['Subject'] = subject
            msg.attach(MIMEText(html_content, 'html'))
            
            server = smtplib.SMTP(settings["smtp_host"], settings["smtp_port"])
            server.starttls()
            server.login(settings["smtp_username"], settings["smtp_password"])
            
            # The direct SMTP envelope needs all recipient addresses (To + BCC)
            all_recipients = [sender_email] + emails
            server.sendmail(sender_email, all_recipients, msg.as_string())
            server.quit()
            
            logger.info(f"[SMTP] Successfully dispatched to {len(emails)} students.")
            log_email_transaction(
                subject=subject,
                sender=sender_display,
                recipients=emails,
                status="Success",
                mode="Direct SMTP"
            )
        except Exception as e:
            error_msg = f"SMTP dispatch failed: {str(e)}"
            logger.error(error_msg)
            log_email_transaction(
                subject=subject,
                sender=sender_display,
                recipients=emails,
                status="Failed",
                mode="Direct SMTP",
                error_details=error_msg
            )
        return

    # 2. RUN IN SANDBOX / SIMULATION MODE
    if provider == "sandbox":
        sender_email = settings["sender_email"]
        sender_name = settings["sender_name"]
        sender_display = f"{sender_name} <{sender_email}>"
        logger.info(f"[SIMULATED EMAIL] Dispatching '{title}' to {len(emails)} students in Sandbox.")
        time.sleep(0.5)
        log_email_transaction(
            subject=subject,
            sender=sender_display,
            recipients=emails,
            status="Success (Simulated)",
            mode="Sandbox"
        )
        return
        
    # 3. RUN IN REAL BREVO REST API MODE
    sender_email = settings["sender_email"]
    sender_name = settings["sender_name"]
    sender_display = f"{sender_name} <{sender_email}>"
    payload = {
        "sender": {"name": sender_name, "email": sender_email},
        "to": [{"email": sender_email, "name": sender_name}],
        "bcc": [{"email": email} for email in emails],
        "subject": subject,
        "htmlContent": html_content
    }
    
    try:
        response = call_brevo_api("POST", "/smtp/email", api_key, payload=payload)
        if response.status_code in (200, 201, 202):
            logger.info(f"Successfully sent announcement to {len(emails)} students via Brevo REST API.")
            log_email_transaction(
                subject=subject,
                sender=sender_display,
                recipients=emails,
                status="Success",
                mode="Production (Brevo)"
            )
        else:
            error_msg = f"Brevo returned code {response.status_code}: {response.text}"
            logger.error(error_msg)
            log_email_transaction(
                subject=subject,
                sender=sender_display,
                recipients=emails,
                status="Failed",
                mode="Production (Brevo)",
                error_details=error_msg
            )
    except Exception as e:
        error_msg = f"Brevo API request failed: {str(e)}"
        logger.error(error_msg)
        log_email_transaction(
            subject=subject,
            sender=sender_display,
            recipients=emails,
            status="Failed",
            mode="Production (Brevo)",
            error_details=error_msg
        )

def update_email_settings(api_key: str, sender_email: str, sender_name: str, 
                          email_provider: str = "brevo", smtp_host: str = "smtp.gmail.com",
                          smtp_port: int = 587, smtp_username: str = "", smtp_password: str = ""):
    """Updates Email settings in the local .env file dynamically."""
    paths_to_update = []
    parent_env = os.path.join(LOG_DIR, ".env")
    paths_to_update.append(parent_env)
    
    if LOG_DIR.endswith("backend") or LOG_DIR.endswith("api"):
        paths_to_update.append(os.path.join(os.path.dirname(LOG_DIR), ".env"))
    else:
        paths_to_update.append(os.path.join(LOG_DIR, "backend", ".env"))
        paths_to_update.append(os.path.join(LOG_DIR, "api", ".env"))
        
    updates = {
        "BREVO_API_KEY": api_key,
        "BREVO_SENDER_EMAIL": sender_email,
        "BREVO_SENDER_NAME": sender_name,
        "EMAIL_PROVIDER": email_provider,
        "SMTP_HOST": smtp_host,
        "SMTP_PORT": str(smtp_port),
        "SMTP_USERNAME": smtp_username,
        "SMTP_PASSWORD": smtp_password
    }
        
    for env_path in paths_to_update:
        try:
            lines = []
            if os.path.exists(env_path):
                with open(env_path, "r", encoding="utf-8") as f:
                    lines = f.readlines()
            
            keys_updated = set()
            new_lines = []
            for line in lines:
                stripped = line.strip()
                if stripped and not stripped.startswith("#") and "=" in stripped:
                    k, v = stripped.split("=", 1)
                    k = k.strip()
                    if k in updates:
                        new_lines.append(f"{k}={updates[k]}\n")
                        keys_updated.add(k)
                        continue
                new_lines.append(line)
                
            for k, v in updates.items():
                if k not in keys_updated:
                    new_lines.append(f"{k}={v}\n")
                    
            os.makedirs(os.path.dirname(env_path), exist_ok=True)
            with open(env_path, "w", encoding="utf-8") as f:
                f.writelines(new_lines)
        except Exception as e:
            logger.error(f"Failed to update env settings in {env_path}: {e}")
