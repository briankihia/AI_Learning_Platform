import httpx
import logging
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)

async def send_welcome_invitation_email(
    recipient_email: str,
    temporary_password: str,
    inviter_name: str,
    workspace_name: str,
    role: str = "WorkspaceStudent",
    custom_note: Optional[str] = None
) -> bool:
    """
    Sends a branded welcome email with temporary login credentials via Resend API.
    If RESEND_API_KEY is not configured, logs the credentials to the console for testing.
    """
    subject = f"Welcome to {workspace_name} on SocraticMind — Login Credentials"
    login_url = settings.FRONTEND_URL
    
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }}
        .header {{ background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%); padding: 32px 24px; text-align: center; color: #ffffff; }}
        .header h1 {{ margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.5px; }}
        .header p {{ margin: 6px 0 0; font-size: 13px; opacity: 0.9; }}
        .content {{ padding: 32px 28px; line-height: 1.6; font-size: 14px; color: #334155; }}
        .badge {{ display: inline-block; background: #e0e7ff; color: #4338ca; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px; }}
        .cred-box {{ background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 12px; padding: 18px 20px; margin: 20px 0; }}
        .cred-row {{ margin-bottom: 8px; }}
        .cred-row:last-child {{ margin-bottom: 0; }}
        .cred-label {{ font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }}
        .cred-value {{ font-size: 15px; font-family: monospace; font-weight: 700; color: #0f172a; word-break: break-all; }}
        .btn {{ display: block; background: #4f46e5; color: #ffffff !important; text-decoration: none; text-align: center; font-weight: 600; font-size: 14px; padding: 14px 24px; border-radius: 10px; margin: 24px 0 16px; }}
        .btn:hover {{ background: #4338ca; }}
        .footer {{ padding: 20px 28px; background: #f8fafc; border-top: 1px solid #f1f5f9; text-align: center; font-size: 11px; color: #94a3b8; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>SocraticMind.</h1>
          <p>AI-Powered Mastery Learning & Socratic Tutoring</p>
        </div>
        <div class="content">
          <div class="badge">{role} Account</div>
          <h2 style="font-size: 18px; margin: 0 0 12px; color: #0f172a;">You've been enrolled in {workspace_name}</h2>
          <p>Hello,</p>
          <p><strong>{inviter_name}</strong> has created your account on SocraticMind. You can now access your interactive practice worksheets and receive 24/7 personalized AI coaching.</p>
          
          <div class="cred-box">
            <div class="cred-row">
              <div class="cred-label">Login Email</div>
              <div class="cred-value">{recipient_email}</div>
            </div>
            <div class="cred-row" style="margin-top: 10px;">
              <div class="cred-label">Temporary Password</div>
              <div class="cred-value">{temporary_password}</div>
            </div>
          </div>

          <a href="{login_url}" class="btn">Log In to SocraticMind</a>

          <p style="font-size: 12px; color: #64748b;">
            💡 <em>Tip: You can also sign in instantly using <strong>"Sign in with Google"</strong> using this email address without entering your password!</em>
          </p>
        </div>
        <div class="footer">
          © SocraticMind Learning Platform · Multi-Tenant Educational Workspace
        </div>
      </div>
    </body>
    </html>
    """

    if not settings.RESEND_API_KEY or settings.RESEND_API_KEY.strip() == "":
        logger.info(
            f"\n=========================================\n"
            f"[RESEND EMAIL DISPATCH (DEV MODE)]\n"
            f"To: {recipient_email}\n"
            f"Subject: {subject}\n"
            f"Credentials: {recipient_email} / {temporary_password}\n"
            f"Workspace: {workspace_name} (Invited by {inviter_name})\n"
            f"=========================================\n"
        )
        return True

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "from": settings.RESEND_FROM_EMAIL,
                    "to": [recipient_email],
                    "subject": subject,
                    "html": html_content
                }
            )
            if response.status_code in [200, 201]:
                logger.info(f"[RESEND] Welcome email dispatched successfully to {recipient_email}")
                return True
            else:
                logger.error(f"[RESEND ERROR] Failed to send email to {recipient_email}: {response.status_code} - {response.text}")
                return False
    except Exception as e:
        logger.error(f"[RESEND EXCEPTION] Error delivering email to {recipient_email}: {e}")
        return False
