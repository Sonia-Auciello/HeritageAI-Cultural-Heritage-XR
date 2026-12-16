#!/usr/bin/env python3
"""Installa solo gli asset locali MediaPipe del caso museale 4.6, con verifica SHA256."""
from pathlib import Path
import hashlib
import io
import shutil
import tarfile
import tempfile
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.21.tgz"
PACKAGE_SHA256 = "343736570f433c0100ffc360dbe70f09cc502a5fc573f5cd95954692edc9cfde"
MODEL = "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
MODEL_SHA256 = "97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482"
FILES = (
    "vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm",
    "wasm/vision_wasm_nosimd_internal.js", "wasm/vision_wasm_nosimd_internal.wasm",
)


def download(url: str, expected: str) -> bytes:
    with urlopen(url, timeout=60) as response:
        payload = response.read(64 * 1024 * 1024 + 1)
    if len(payload) > 64 * 1024 * 1024 or hashlib.sha256(payload).hexdigest() != expected:
        raise ValueError(f"Download non integro: {url}")
    return payload


def main():
    print("Scarico runtime Google MediaPipe e modello ufficiale. Nessuna foto viene inviata.")
    packaged = download(PACKAGE, PACKAGE_SHA256)
    model = download(MODEL, MODEL_SHA256)
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp)
        with tarfile.open(fileobj=io.BytesIO(packaged), mode="r:gz") as archive:
            for name in FILES:
                member = archive.extractfile("package/" + name)
                if member is None:
                    raise ValueError(f"Asset mancante: {name}")
                path = stage / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(member.read())
        (stage / "gesture_recognizer.task").write_bytes(model)
        (stage / "status.json").write_text('{"installed":true,"version":"0.10.21"}\n', encoding="utf-8")
        shutil.copytree(stage, ROOT / "frontend/public/museo-hands", dirs_exist_ok=True)
        if (ROOT / "frontend/dist/index.html").exists():
            shutil.copytree(stage, ROOT / "frontend/dist/museo-hands", dirs_exist_ok=True)
    print("Gesti pronti. Ricarica il modulo Museo intelligente nel browser.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        raise SystemExit(f"Installazione dei gesti non completata: {error}") from None
