"""Production stdlib auth helpers: .env loader, PBKDF2 passwords, HS256 JWTs, real Google tokeninfo, hashed OTP & Gmail TLS SMTP."""
from __future__ import annotations

import base64
from email.header import Header
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
import hashlib
import hmac
import html
import json
import logging
import os
from pathlib import Path
import secrets
import smtplib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

logger = logging.getLogger("ckd_backend")

PBKDF2_ITERATIONS = 260_000
DEFAULT_DEV_JWT_SECRET = "ckd_health_local_fallback_secret_2026"
_PLACEHOLDER_SMTP_VALUES = frozenset(
    {
        "",
        "your_gmail@gmail.com",
        "your_16_char_app_password",
        "your-email@gmail.com",
        "changeme",
    }
)


class SmtpNotConfiguredError(RuntimeError):
    """Raised when Gmail SMTP credentials are missing or still set to placeholders."""


class SmtpSendError(RuntimeError):
    """Raised when sending email via SMTP fails at runtime."""


def load_backend_env() -> None:
    """Load key=value pairs from Backend .env without overriding already-set process env vars."""
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if not env_path.is_file():
        return
    try:
        lines = env_path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return
    for raw_line in lines:
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
            val = val[1:-1]
        if key:
            os.environ.setdefault(key, val)


load_backend_env()


def _get_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET_KEY", "").strip()
    return secret if secret else DEFAULT_DEV_JWT_SECRET


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def normalize_identifier(raw: str) -> str:
    """Normalize email login identifier for case-insensitive lookup."""
    return raw.strip().lower()


def hash_password(password: str) -> str:
    """Hash password using PBKDF2-HMAC-SHA256 with a 16-byte random salt."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification against a stored pbkdf2_sha256 hash."""
    try:
        algo, iter_str, salt, expected_hex = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        dk = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt.encode("utf-8"),
            iterations,
        )
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def generate_session_token(
    *,
    user_id: int | None = None,
    email: str | None = None,
    ttl_days: int = 7,
) -> str:
    """Create a genuine HS256-signed JWT session token using Python standard library."""
    now = int(time.time())
    header_b64 = _b64url_encode(
        json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8")
    )
    payload_b64 = _b64url_encode(
        json.dumps(
            {
                "sub": str(user_id if user_id is not None else 0),
                "email": email or "",
                "iat": now,
                "exp": now + ttl_days * 86400,
                "jti": secrets.token_hex(12),
            },
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def verify_session_jwt(token: str) -> dict | None:
    """Verify HS256 signature and expiration of a session JWT."""
    parts = token.strip().split(".")
    if len(parts) != 3:
        return None
    header_b64, payload_b64, sig_b64 = parts
    try:
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            return None
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            _get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(actual_sig, expected_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if not isinstance(payload, dict):
            return None
        exp = payload.get("exp")
        if not isinstance(exp, (int, float)) or exp <= int(time.time()):
            return None
        return payload
    except Exception:
        return None


def hash_token(token: str) -> str:
    """Hash JWT session token with SHA-256 before storing or querying in SQLite."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _fetch_google_tokeninfo(id_token: str) -> dict:
    """Verify Google ID Token directly with Google OAuth2 tokeninfo endpoint."""
    query = urllib.parse.urlencode({"id_token": id_token})
    url = f"https://oauth2.googleapis.com/tokeninfo?{query}"
    try:
        with urllib.request.urlopen(url, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise ValueError("Mã xác thực Google không hợp lệ hoặc đã hết hạn.") from exc
    except Exception as exc:
        raise ValueError("Không thể kết nối máy chủ Google để xác thực lúc này.") from exc
    if not isinstance(data, dict):
        raise ValueError("Phản hồi xác thực Google không hợp lệ.")
    return data


def verify_google_credential(credential: str) -> dict:
    """Strictly verify Google ID Token via Google tokeninfo, checking aud and email_verified."""
    clean = credential.strip()
    if not clean:
        raise ValueError("Thiếu thông tin xác thực Google.")

    configured_client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not configured_client_id:
        raise ValueError("Hệ thống chưa cấu hình Google Client ID.")

    info = _fetch_google_tokeninfo(clean)

    if info.get("aud") != configured_client_id:
        raise ValueError("Tài khoản Google không khớp cấu hình ứng dụng.")
    if info.get("email_verified") not in ("true", True):
        raise ValueError("Email Google chưa được xác minh.")
    iss = str(info.get("iss") or "").strip()
    if iss and iss not in ("accounts.google.com", "https://accounts.google.com"):
        raise ValueError("Nguồn xác thực Google không hợp lệ.")

    sub = str(info.get("sub") or "").strip()
    email = normalize_identifier(str(info.get("email") or ""))
    full_name = str(info.get("name") or "").strip()
    avatar_raw = info.get("picture")
    avatar_url = (
        str(avatar_raw).strip()
        if isinstance(avatar_raw, str) and avatar_raw.strip()
        else None
    )

    if not sub or not email:
        raise ValueError("Tài khoản Google thiếu email hoặc mã định danh.")
    if not full_name:
        full_name = email.split("@", 1)[0]

    return {
        "sub": sub,
        "email": email,
        "full_name": full_name,
        "avatar_url": avatar_url,
    }


def generate_otp_code() -> str:
    """Generate a cryptographically random 6-digit numeric OTP code."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp_code(email: str, otp_code: str) -> str:
    """Compute keyed SHA-256 hash of email + OTP so plaintext OTP is never stored in SQLite."""
    msg = f"{normalize_identifier(email)}:{otp_code.strip()}".encode("utf-8")
    return hmac.new(_get_jwt_secret().encode("utf-8"), msg, hashlib.sha256).hexdigest()


def is_smtp_configured() -> bool:
    """Return True only when real SMTP host, user, and password are configured."""
    smtp_host = os.getenv("SMTP_HOST", "").strip()
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
    if not smtp_host:
        return False
    if smtp_user.lower() in _PLACEHOLDER_SMTP_VALUES:
        return False
    if smtp_password in _PLACEHOLDER_SMTP_VALUES:
        return False
    return True


def log_smtp_config_status() -> None:
    """Log non-secret SMTP configuration status to terminal on startup."""
    smtp_host = os.getenv("SMTP_HOST", "").strip() or "(unset)"
    smtp_port = os.getenv("SMTP_PORT", "587").strip() or "587"
    smtp_user = os.getenv("SMTP_USER", "").strip() or "(unset)"
    if is_smtp_configured():
        logger.info("SMTP Gmail ready: %s:%s (user=%s)", smtp_host, smtp_port, smtp_user)
        print(
            f"[SMTP READY] Host={smtp_host}:{smtp_port} User={smtp_user}",
            file=sys.stderr,
            flush=True,
        )
    else:
        logger.warning(
            "SMTP Gmail is NOT configured yet (host=%s, user=%s). Set SMTP_USER and Gmail App Password in .env.",
            smtp_host,
            smtp_user,
        )
        print(
            f"[SMTP NOT CONFIGURED] Host={smtp_host}:{smtp_port} User={smtp_user} (placeholder or missing SMTP_USER/SMTP_PASSWORD in .env)",
            file=sys.stderr,
            flush=True,
        )


def _build_reset_otp_html(otp_code: str, brand_name: str) -> str:
    safe_brand = html.escape(brand_name)
    safe_otp = html.escape(otp_code)
    return f"""\
<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #d8e9e2;overflow:hidden;">
      <tr>
        <td style="background:#0d9488;padding:20px 24px;color:#ffffff;">
          <p style="margin:0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Hỗ trợ chăm sóc sức khỏe thận</p>
          <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">{safe_brand}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">Mã xác nhận đặt lại mật khẩu</h2>
          <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#475569;">
            Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng nhập mã xác nhận 6 chữ số dưới đây trên màn hình ứng dụng:
          </p>
          <div style="margin:0 0 18px;padding:18px;border-radius:12px;background:#f0fdfa;border:1.5px solid #99f6e4;text-align:center;">
            <span style="font-size:32px;font-weight:700;letter-spacing:0.28em;color:#0f766e;">{safe_otp}</span>
          </div>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#475569;">
            <strong>Thời hạn hiệu lực:</strong> Mã có hiệu lực trong <strong>10 phút</strong> kể từ lúc gửi và chỉ sử dụng được một lần.
          </p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">
            Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và không chia sẻ mã cho bất kỳ ai.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;background:#f1f5f9;font-size:12px;color:#64748b;text-align:center;">
          Email tự động từ {safe_brand}. Vì sức khỏe và sự an tâm của bạn.
        </td>
      </tr>
    </table>
  </body>
</html>"""


def send_reset_otp_email(to_email: str, otp_code: str) -> None:
    """Send 6-digit password reset OTP email over Gmail TLS (port 587)."""
    if not is_smtp_configured():
        smtp_user_cur = os.getenv("SMTP_USER", "").strip() or "(unset)"
        err_msg = (
            f"[SMTP ERROR] Cannot send OTP email because .env SMTP_USER/SMTP_PASSWORD is missing "
            f"or still placeholder (SMTP_USER={smtp_user_cur})."
        )
        logger.error(err_msg)
        print(err_msg, file=sys.stderr, flush=True)
        raise SmtpNotConfiguredError(
            "Không thể gửi email lúc này, vui lòng kiểm tra lại cấu hình máy chủ gửi thư."
        )

    smtp_host = os.getenv("SMTP_HOST", "").strip()
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
    from_name = (
        os.getenv("SMTP_FROM_NAME", "").strip()
        or "Chăm Sóc Thận - Trợ Lý Sức Khỏe"
    )
    try:
        smtp_port = int(os.getenv("SMTP_PORT", "587").strip() or "587")
    except ValueError:
        smtp_port = 587

    msg = MIMEMultipart("alternative")
    msg["Subject"] = str(Header(f"{from_name} - Mã xác nhận đặt lại mật khẩu", "utf-8"))
    msg["From"] = formataddr((str(Header(from_name, "utf-8")), smtp_user))
    msg["To"] = to_email

    plain_body = (
        f"Xin chào,\n\n"
        f"Mã xác nhận đặt lại mật khẩu của bạn là: {otp_code}\n"
        f"Mã có hiệu lực trong 10 phút và chỉ sử dụng một lần.\n\n"
        f"Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.\n\n"
        f"Trân trọng,\n{from_name}"
    )
    html_body = _build_reset_otp_html(otp_code, from_name)

    msg.attach(MIMEText(plain_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=12) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.sendmail(smtp_user, [to_email], msg.as_string())
    except smtplib.SMTPAuthenticationError as exc:
        err_msg = (
            f"[SMTP ERROR] SMTPAuthenticationError ({exc.smtp_code}) while authenticating {smtp_user} "
            f"on {smtp_host}:{smtp_port}. Check Gmail 16-character App Password."
        )
        logger.error(err_msg)
        print(err_msg, file=sys.stderr, flush=True)
        raise SmtpSendError(
            "Không thể gửi email lúc này do thông tin đăng nhập máy chủ gửi thư chưa chính xác. Vui lòng kiểm tra lại cấu hình SMTP."
        ) from exc
    except smtplib.SMTPException as exc:
        err_msg = f"[SMTP ERROR] {type(exc).__name__} on {smtp_host}:{smtp_port}: {exc}"
        logger.error(err_msg)
        print(err_msg, file=sys.stderr, flush=True)
        raise SmtpSendError(
            "Không thể gửi email lúc này, vui lòng kiểm tra lại cấu hình máy chủ gửi thư."
        ) from exc
    except Exception as exc:
        err_msg = f"[SMTP ERROR] Unexpected {type(exc).__name__} sending via {smtp_host}:{smtp_port}: {exc}"
        logger.error(err_msg)
        print(err_msg, file=sys.stderr, flush=True)
        raise SmtpSendError(
            "Không thể gửi email lúc này, vui lòng kiểm tra lại cấu hình máy chủ gửi thư."
        ) from exc
