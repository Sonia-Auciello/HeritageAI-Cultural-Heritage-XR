"""Modalità visita: archivio pubblico separato dai dati dello studio."""
from __future__ import annotations

import os
from threading import BoundedSemaphore

from starlette.datastructures import MutableHeaders
from starlette.responses import JSONResponse

RELEASE = "8.2.0"
MODE = os.environ.get("HERITAGEAI_PROFILE", "studio").strip().lower()
if MODE not in {"studio", "pilot"}:
    raise RuntimeError("HERITAGEAI_PROFILE deve essere studio o pilot.")
VISION_POST = frozenset({
    "/api/recognize", "/api/vision/detect", "/api/percorso/recognize",
    "/api/tessitura/analisi", "/api/museo/voce/trascrivi",
})
TEXT_POST = frozenset({"/api/guide", "/api/visita/guide", "/api/rag/ask", "/api/itinerary"})


def is_pilot() -> bool:
    return MODE == "pilot"


class PilotRestrictions:
    """Limite locale di concorrenza per le elaborazioni, non rate limiting Internet."""

    def __init__(self, app):
        self.app = app
        self.media_slots = BoundedSemaphore(2)
        self.rag_slots = BoundedSemaphore(1)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not is_pilot():
            return await self.app(scope, receive, send)
        path = scope["path"].rstrip("/")
        method = scope.get("method")

        async def send_with_policy(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["Referrer-Policy"] = "no-referrer"
                headers["Permissions-Policy"] = "camera=(self), microphone=(self), xr-spatial-tracking=(self)"
                if path.startswith("/api/"):
                    headers["Cache-Control"] = "no-store"
            await send(message)

        async def deny(status, detail, headers=None):
            await JSONResponse({"detail": detail}, status_code=status, headers=headers)(scope, receive, send_with_policy)

        if path == "/api/catalog" or path.startswith("/api/catalog/"):
            return await deny(404, "Il catalogo personale è disponibile solo nello studio locale.")

        if method == "POST" and path in TEXT_POST:
            length = next((value for key, value in scope["headers"] if key == b"content-length"), None)
            digits = length.lstrip(b"0") if length and length.isdigit() else b""
            if len(digits) > 5 or (digits and int(digits) > 16 * 1024):
                return await deny(413, "La domanda supera la dimensione consentita.")

            consumed = 0

            async def bound_receive():
                nonlocal consumed
                event = await receive()
                if event["type"] == "http.request":
                    consumed += len(event.get("body", b""))
                    if consumed > 16 * 1024:
                        # FastAPI preserves the client response instead of reporting a server error.
                        from starlette.exceptions import HTTPException
                        raise HTTPException(413, "La domanda supera la dimensione consentita.")
                return event
        else:
            bound_receive = receive

        slot = (self.media_slots if path in VISION_POST else
                self.rag_slots if path == "/api/rag/ask" else None) if method == "POST" else None
        if slot is not None and not slot.acquire(blocking=False):
            return await deny(503, "Il laboratorio è occupato. Riprova tra qualche secondo.", {"Retry-After": "3"})
        try:
            return await self.app(scope, bound_receive, send_with_policy)
        finally:
            if slot is not None:
                slot.release()
