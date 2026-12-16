import io
from pathlib import Path
from unittest.mock import patch
import wave
from fastapi import FastAPI
from fastapi.testclient import TestClient
from backend import museo_voce

app=FastAPI()
app.include_router(museo_voce.router)
client=TestClient(app)

def wave_file(rate=16000,sec=1):
    b = io.BytesIO()
    with wave.open(b,"wb") as w:
        w.setparams((1,2,rate,0,"NONE","not compressed"))
        w.writeframes(b"\x00\x00" * rate * sec)
    return b.getvalue()

def test_no_model_reports_fallback():
    with patch.object(museo_voce,"MODEL",Path("no-voice-model")):
        assert client.get("/api/museo/voce/status").json()["available"] is False
        r=client.post("/api/museo/voce/trascrivi",content=wave_file(),headers={"Content-Type":"audio/wav"})
        assert r.status_code==503

def test_voice_formats_and_length_are_bounded():
    for payload,ctype,expected in [(b"xx","text/plain",415),(b"xx","audio/wav",422),(wave_file(8000),"audio/wav",422),(b"x" * (museo_voce.LIMIT+1),"audio/wav",413)]:
        assert client.post("/api/museo/voce/trascrivi",content=payload,headers={"Content-Type":ctype}).status_code==expected

def test_real_model_silence_no_invented_text():
    if not museo_voce.ready():
        import pytest
        pytest.skip("Installare il modello vocale facoltativo.")
    r=client.post("/api/museo/voce/trascrivi",content=wave_file(),headers={"Content-Type":"audio/wav"})
    assert r.status_code==200
    assert r.json()["text"]==""
