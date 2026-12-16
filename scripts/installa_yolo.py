"""Scarica l'export ONNX ufficiale YOLOX-Tiny, con verifica SHA-256."""
from pathlib import Path
import hashlib
import os
import tempfile
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / ".heritageai" / "yolox_tiny.onnx"
URL = "https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_tiny.onnx"
EXPECTED_SIZE = 20_219_662
EXPECTED_SHA256 = "427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7"
_ALLOWED = {"github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"}


class GithubReleaseRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parsed = urlsplit(newurl)
        if parsed.scheme != "https" or parsed.hostname not in _ALLOWED or parsed.username or parsed.password:
            raise OSError("Reindirizzamento non previsto dal rilascio GitHub.")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def install() -> None:
    if MODEL.is_file() and MODEL.stat().st_size == EXPECTED_SIZE:
        with MODEL.open("rb") as current:
            if hashlib.file_digest(current, "sha256").hexdigest() == EXPECTED_SHA256:
                print("YOLOX-Tiny è già installato e verificato.")
                return

    MODEL.parent.mkdir(parents=True, exist_ok=True)
    opener = build_opener(GithubReleaseRedirect())
    request = Request(URL, headers={"User-Agent": "HeritageAI/5.0 (download model weights)"})
    print("Scarico YOLOX-Tiny, circa 20 MB. Nessuna foto viene inviata.")
    pending = None
    try:
        count = 0
        checksum = hashlib.sha256()
        with opener.open(request, timeout=30) as reply, tempfile.NamedTemporaryFile(
            mode="wb", prefix="yolox-", suffix=".tmp", dir=MODEL.parent, delete=False
        ) as out:
            pending = Path(out.name)
            while chunk := reply.read(64 * 1024):
                count += len(chunk)
                if count > EXPECTED_SIZE:
                    raise OSError("Il file supera le dimensioni previste.")
                checksum.update(chunk)
                out.write(chunk)
            if count != EXPECTED_SIZE or checksum.hexdigest() != EXPECTED_SHA256:
                raise OSError("Verifica di dimensione o SHA-256 non riuscita.")
            out.flush()
            os.fsync(out.fileno())
        pending.replace(MODEL)
        print("YOLOX-Tiny installato e verificato. Riavvia HeritageAI se era aperto.")
    finally:
        if pending is not None:
            pending.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        install()
    except (OSError, ValueError):
        print("Scaricamento non riuscito o file non verificabile. Nessun modello non verificato è stato attivato. Riprova con una connessione attiva.")
        raise SystemExit(1)
