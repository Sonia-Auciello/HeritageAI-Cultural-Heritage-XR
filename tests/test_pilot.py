"""Verifica separazione studio/visitatori e comportamento sotto uso normale concorrente."""
import base64
import io
import random
from concurrent.futures import ThreadPoolExecutor
from threading import Event

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from backend import library_db, profile
from backend.app import app

api = TestClient(app)


@pytest.fixture()
def studio_item(tmp_path, monkeypatch):
    monkeypatch.setattr(library_db, "DB", tmp_path / "catalogo.sqlite3")
    monkeypatch.setattr(profile, "MODE", "studio")
    im = Image.new("RGB", (380, 260), "#f6dd91")
    draw = ImageDraw.Draw(im)
    rng = random.Random(1837)
    for _ in range(360):
        x, y = rng.randrange(365), rng.randrange(250)
        r = rng.randrange(3, 10)
        values = tuple(rng.randrange(30, 200) for _ in range(3))
        draw.rectangle((x, y, x+r, y+r), fill=values, outline="#4c3b19")
    bits = io.BytesIO()
    im.save(bits, "PNG")
    payload = {"name":"Fixture privata", "city":"Luogo sintetico", "kind":"Opera d’arte",
               "description":"Immagine sintetica usata per verificare la separazione dei cataloghi.",
               "images":[base64.b64encode(bits.getvalue()).decode()]}
    r = api.post("/api/catalog", json=payload)
    assert r.status_code == 201
    return r.json()


def test_studio_keeps_its_catalog(studio_item):
    assert api.get("/api/exhibition").json()["canEditCatalog"] is True
    assert any(p["id"] == studio_item["id"] for p in api.get("/api/monuments").json())
    assert api.get(studio_item["photo"]["src"]).status_code == 200


def test_pilot_cannot_read_or_edit_studio_data(studio_item, monkeypatch):
    pid = studio_item["id"]
    previous = library_db.DB.read_bytes()
    monkeypatch.setattr(profile, "MODE", "pilot")
    status = api.get("/api/exhibition")
    assert status.json()["profile"] == "pilot" and status.json()["canEditCatalog"] is False
    assert status.headers["Cache-Control"] == "no-store"
    assert len(api.get("/api/monuments").json()) == status.json()["publishedItems"] == 8
    assert library_db.items() == [] and library_db.refs(pid) == []
    assert api.post("/api/catalog", json={"name":"Altra scheda"}).status_code == 404
    assert api.delete("/api/catalog/"+pid).status_code == 404
    assert api.get(studio_item["photo"]["src"]).status_code == 404
    assert api.post("/api/visita/guide", json={"monument":pid}).status_code == 404
    assert api.post("/api/rag/ask", json={"monument":pid,"question":"Descrivi"}).status_code == 404
    assert library_db.DB.read_bytes() == previous
    monkeypatch.setattr(profile, "MODE", "studio")
    assert api.get(studio_item["photo"]["src"]).status_code == 200


def test_professional_health_and_ready(monkeypatch, tmp_path):
    import importlib
    backend = importlib.import_module("backend.app")
    monkeypatch.setattr(profile, "MODE", "pilot")
    assert api.get("/api/health").json() == {"status":"ok"}
    assert api.get("/api/ready").json()["status"] == "ready"
    assert api.get("/").headers["X-Content-Type-Options"] == "nosniff"
    monkeypatch.setattr(backend, "DIST", tmp_path)
    assert api.get("/api/ready").status_code == 503


def test_pilot_accepts_standard_guide_and_rejects_an_oversized_form(monkeypatch):
    monkeypatch.setattr(profile, "MODE", "pilot")
    data = {"monument":"monte","question":"Chi lo fece costruire?"}
    assert api.post("/api/visita/guide",json=data).status_code == 200
    assert api.post("/api/visita/guide",json={**data,"question":"l"*17000}).status_code == 413


def test_pilot_returns_useful_busy_state_for_two_visitors(monkeypatch):
    monkeypatch.setattr(profile, "MODE", "pilot")
    fake = FastAPI()
    fake.add_middleware(profile.PilotRestrictions)
    entered, finish = Event(), Event()

    @fake.post("/api/rag/ask")
    def normal_question():
        entered.set()
        assert finish.wait(7)
        return {"ok":True}

    with ThreadPoolExecutor(1) as pool:
        future = pool.submit(TestClient(fake).post, "/api/rag/ask", json={"question":"Prima visita"})
        try:
            assert entered.wait(4)
            r = TestClient(fake).post("/api/rag/ask",json={"question":"Seconda visita"})
            assert r.status_code == 503 and r.headers["Retry-After"] == "3"
            assert "Riprova" in r.json()["detail"]
        finally:
            finish.set()
        assert future.result().status_code == 200
