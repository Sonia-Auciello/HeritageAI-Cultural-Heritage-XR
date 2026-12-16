"""Scarica l’export MobileNetV2 di ONNX Model Zoo, con verifica SHA-256."""
from pathlib import Path
import hashlib
import os
import tempfile
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / ".heritageai" / "mobilenetv2-12.onnx"
URL = "https://huggingface.co/onnxmodelzoo/mobilenetv2-12/resolve/23a2a25eaaa6fcd61865414c8a1acf13dda66b7a/mobilenetv2-12.onnx"
EXPECTED_SIZE = 13_964_571
EXPECTED_SHA256 = "c0c3f76d93fa3fd6580652a45618618a220fced18babf65774ed169de0432ad5"
_ALLOWED = {"huggingface.co", "us.aws.cdn.hf.co", "eu.aws.cdn.hf.co", "cdn-lfs.huggingface.co", "cdn-lfs-us-1.hf.co", "cas-bridge.xethub.hf.co"}


class ModelZooRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parsed = urlsplit(newurl)
        if parsed.scheme != "https" or parsed.hostname not in _ALLOWED or parsed.username or parsed.password:
            raise OSError("Reindirizzamento non previsto dal deposito del modello.")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def install() -> None:
    if MODEL.is_file() and MODEL.stat().st_size == EXPECTED_SIZE:
        with MODEL.open("rb") as current:
            if hashlib.file_digest(current, "sha256").hexdigest() == EXPECTED_SHA256:
                print("MobileNetV2 è già installato e verificato.")
                return

    MODEL.parent.mkdir(parents=True, exist_ok=True)
    opener = build_opener(ModelZooRedirect())
    request = Request(URL, headers={"User-Agent": "HeritageAI/6.0 (download model weights)"})
    print("Scarico MobileNetV2, circa 14 MB. Nessuna foto viene inviata.")
    pending = None
    try:
        count = 0
        checksum = hashlib.sha256()
        with opener.open(request, timeout=30) as reply, tempfile.NamedTemporaryFile(
            mode="wb", prefix="mobilenet-", suffix=".tmp", dir=MODEL.parent, delete=False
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
        print("MobileNetV2 installato e verificato. Riavvia HeritageAI se era aperto.")
    finally:
        if pending is not None:
            pending.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        install()
    except (OSError, ValueError):
        print("Scaricamento non riuscito o file non verificabile. Nessun modello non verificato è stato attivato. Riprova con una connessione attiva.")
        raise SystemExit(1)
