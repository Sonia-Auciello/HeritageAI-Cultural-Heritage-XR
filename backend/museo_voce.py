"""Riconoscimento audio locale, non archiviato, per la guida museale."""
from __future__ import annotations

import io
import json
import wave
from functools import lru_cache
from importlib.util import find_spec
from pathlib import Path
from threading import BoundedSemaphore

from fastapi import APIRouter, HTTPException, Request
from starlette.concurrency import run_in_threadpool

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / ".heritageai" / "vosk-model-small-it-0.22"
ENGINE = "Vosk italiano 0.22 · locale"
RATE = 16000
MAX_SEC = 25
LIMIT = RATE * 2 * MAX_SEC + 1024
router = APIRouter(prefix="/api/museo/voce", tags=["Voce del museo"])
slots = BoundedSemaphore(2)

@lru_cache(maxsize=1)
def _load():
    import vosk
    vosk.SetLogLevel(-1)
    return vosk.Model(str(MODEL))

def ready() -> bool:
    return find_spec("vosk") is not None and (MODEL / "am" / "final.mdl").is_file() and (MODEL / "conf" / "model.conf").is_file()

@router.get("/status")
def status():
    return {"available": ready(), "engine": ENGINE, "language": "it", "format": "WAV PCM 16 kHz, mono, 16 bit", "maxSeconds": MAX_SEC}

def transcribe(raw: bytes) -> dict:
    try:
        with wave.open(io.BytesIO(raw), "rb") as wav:
            n = wav.getnframes()
            if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()) != (RATE, 1, 2, "NONE"):
                raise ValueError("formato")
            if n < RATE // 5 or n > RATE * MAX_SEC:
                raise ValueError("durata")
            pcm = wav.readframes(n)
            if len(pcm) != n * 2:
                raise ValueError("troncato")
    except (wave.Error, EOFError, ValueError, OverflowError) as e:
        raise HTTPException(422, "Usa un file WAV PCM 16 kHz mono a 16 bit, da 0,2 a 25 secondi.") from e
    if not ready():
        raise HTTPException(503, "Installa il modello vocale locale o scrivi la domanda.")
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "La trascrizione locale è occupata. Attendi e riprova.")
    try:
        from vosk import KaldiRecognizer
        recognizer = KaldiRecognizer(_load(), RATE)
        parts = []
        for i in range(0, len(pcm), 8000):
            if recognizer.AcceptWaveform(pcm[i:i+8000]):
                parts.append(json.loads(recognizer.Result()).get("text", ""))
        parts.append(json.loads(recognizer.FinalResult()).get("text", ""))
        return {"text": " ".join(" ".join(parts).split())[:420], "engine": ENGINE}
    except (OSError, RuntimeError, TypeError, ValueError) as e:
        raise HTTPException(503, "Il modello italiano locale non ha risposto. Verifica l’installazione.") from e
    finally:
        slots.release()

@router.post("/trascrivi")
async def post_audio(request: Request):
    if request.headers.get("content-type","").split(";",1)[0].strip().lower() not in ("audio/wav","audio/x-wav"):
        raise HTTPException(415, "Invia un file audio WAV.")
    audio = bytearray()
    async for b in request.stream():
        if len(audio) + len(b) > LIMIT:
            raise HTTPException(413, "Registrazione troppo lunga (massimo 25 secondi).")
        audio.extend(b)
    return await run_in_threadpool(transcribe,bytes(audio))
