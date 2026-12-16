"""Caso 4.2: il descrittore profondo non coincide con la verifica geometrica."""
import base64
import io
import random
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from backend import library_db, percorso
from backend.app import MEDIA, app


class PercorsoTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.addCleanup(setattr, library_db, "DB", library_db.DB)
        library_db.DB = Path(temporary.name) / "catalog.sqlite3"
        api = FastAPI()
        api.include_router(percorso.router)
        self.api = TestClient(api)
        self.catalog_api = TestClient(app)

    def upload(self, raw, media="image/jpeg"):
        response = self.api.post("/api/percorso/recognize", content=raw, headers={"content-type": media})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def require_model(self):
        if not percorso.MODEL.is_file():
            self.skipTest("Installa il modello opzionale: python scripts/installa_mobilenet.py.")
        self.assertTrue(self.api.get("/api/percorso/status").json()["available"])

    def test_not_installed_uses_geometry_without_deep_claim(self):
        with patch.object(percorso, "MODEL", Path("/definitely-no-model-mobilenet.onnx")):
            state = self.api.get("/api/percorso/status").json()
            self.assertFalse(state["available"])
            data = self.upload((MEDIA / "monte.jpg").read_bytes())
            self.assertEqual(data["mode"], "geometric")
            self.assertEqual(data["monument"], "monte")
            self.assertFalse(data["embeddingMatch"])
            self.assertIsNone(data["similarity"])
            self.assertEqual(data["geometric"]["monument"], "monte")

    def test_unrelated_or_invalid_input_never_gets_a_guide_identity(self):
        url = "/api/percorso/recognize"
        for raw, media, status in (
            (b"not an image", "image/jpeg", 422),
            (b"not an image", "text/plain", 415),
            (b"x" * (percorso.MAX_BYTES + 1), "image/png", 413),
        ):
            with self.subTest(status=status):
                got = self.api.post(url, content=raw, headers={"content-type":media})
                self.assertEqual(got.status_code, status)
        frame = io.BytesIO()
        Image.new("RGB", (192, 128), (114, 114, 114)).save(frame, "PNG")
        unknown = self.upload(frame.getvalue(), "image/png")
        self.assertIsNone(unknown["monument"])
        self.assertFalse(unknown["embeddingMatch"])

    def test_actual_deep_model_recognizes_unindexed_view_without_geometry(self):
        self.require_model()
        target = MEDIA / "caso42-william.jpg"
        self.assertFalse(any(raw == target.read_bytes() for _, raw in percorso._reference_images()))
        deep = self.upload(target.read_bytes())
        self.assertEqual(deep["mode"], "deep", deep)
        self.assertEqual(deep["monument"], "william")
        self.assertTrue(deep["embeddingMatch"])
        self.assertGreater(deep["similarity"], 0.90)
        self.assertIsNone(deep["geometric"])
        context = self.catalog_api.post("/api/visita/guide", json={
            "monument":deep["monument"], "question":"Da dove proviene la statuetta?", "level":"breve",
        }).json()
        self.assertTrue(context["found"])
        self.assertIn("Meir", context["answer"])
        self.assertIn("/544227", context["source"]["url"])

    def test_actual_model_agrees_with_geometry_and_abstains_outside_collection(self):
        self.require_model()
        with Image.open(MEDIA / "monte.jpg") as original:
            frame = original.convert("RGB")
        w, h = frame.size
        frame = frame.crop((int(w*0.07), int(h*0.10), int(w*0.87), int(h*0.91)))
        frame.thumbnail((560, 560))
        image = io.BytesIO()
        frame.save(image, "JPEG", quality=73)
        match = self.upload(image.getvalue())
        self.assertEqual(match["mode"], "hybrid", match)
        self.assertEqual(match["monument"], "monte")
        self.assertTrue(match["embeddingMatch"])
        self.assertEqual(match["geometric"]["monument"], "monte")
        for sample in ("bigben.jpg", "yolo-astronauta.jpg"):
            with self.subTest(sample=sample):
                outside = self.upload((MEDIA / sample).read_bytes())
                self.assertEqual(outside["mode"], "unknown")
                self.assertIsNone(outside["monument"])
                self.assertFalse(outside["embeddingMatch"])

    def test_personal_catalogue_is_reindexed_and_removal_takes_effect(self):
        self.require_model()
        img = Image.new("RGB", (490, 355), "#f6dd91")
        draw = ImageDraw.Draw(img)
        rng = random.Random(543)
        for _ in range(125):
            x, y = rng.randrange(460), rng.randrange(325)
            r = rng.randrange(4, 25)
            rgb = tuple(rng.randrange(21, 228) for _ in range(3))
            draw.ellipse((x, y, x+r, y+r), fill=rgb, outline="#1c1548", width=2)
            draw.line((x, y, x+r, y+r//2), fill="#f3d9ae", width=1)
        payload = io.BytesIO()
        img.save(payload, "PNG")
        raw = payload.getvalue()
        added = self.catalog_api.post("/api/catalog", json={
            "name":"Manufatto sintetico per test automatico",
            "city":"Laboratorio",
            "kind":"Reperto",
            "description":"Un’immagine sintetica per verificare la ricerca nel catalogo personale.",
            "images":[base64.b64encode(raw).decode()],
        })
        self.assertEqual(added.status_code, 201, added.text)
        pid = added.json()["id"]
        result = self.upload(raw, "image/png")
        self.assertEqual(result["monument"], pid)
        self.assertTrue(result["embeddingMatch"])
        self.assertEqual(self.catalog_api.delete("/api/catalog/" + pid).status_code, 204)
        result = self.upload(raw, "image/png")
        self.assertIsNone(result["monument"])
