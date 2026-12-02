import socket
from typing import Optional
from app.core.config import settings


def get_lan_ip() -> str:
    """Detect LAN IPv4 address so QR code points to an address phones on Wi-Fi can open."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


class QRService:
    """Service generating secure claim URLs and handling QR token lifecycle."""

    @staticmethod
    def build_claim_url(token: str, request_host: Optional[str] = None, request_scheme: str = "https") -> str:
        """
        Build mobile claim URL for QR code pointing to the interactive claim & download page.
        Uses public domain if configured; for local development, automatically resolves LAN IPv4
        so mobile phones on the same Wi-Fi network can scan and open the claim page directly.
        """
        base = settings.MOBILE_CLAIM_BASE_URL or settings.PHOTO_BASE_URL
        if base and "localhost" not in base and "127.0.0.1" not in base:
            return f"{base.rstrip('/')}/claim/{token}"

        if request_host and "emojichallenge.technula.com" in request_host:
            return f"https://{request_host}/claim/{token}"

        if request_host and "localhost" not in request_host and "127.0.0.1" not in request_host and "testserver" not in request_host:
            return f"{request_scheme}://{request_host}/claim/{token}"

        lan_ip = get_lan_ip()
        port = settings.PORT or 3001
        if request_host and ":" in request_host:
            port_part = request_host.split(":")[-1]
            if port_part.isdigit():
                port = int(port_part)
        return f"http://{lan_ip}:{port}/claim/{token}"

    @staticmethod
    def build_preview_url(storage_key: str, request_host: Optional[str] = None, request_scheme: str = "http") -> str:
        if request_host:
            return f"{request_scheme}://{request_host}/uploads/{storage_key}"
        return f"{settings.PHOTO_BASE_URL}/uploads/{storage_key}"

    @staticmethod
    def build_download_url(token: str, recipient_id: str, request_host: Optional[str] = None, request_scheme: str = "http") -> str:
        if request_host:
            return f"{request_scheme}://{request_host}/api/photos/token/{token}/download?recipientId={recipient_id}"
        return f"{settings.PHOTO_BASE_URL}/api/photos/token/{token}/download?recipientId={recipient_id}"


qr_service = QRService()
