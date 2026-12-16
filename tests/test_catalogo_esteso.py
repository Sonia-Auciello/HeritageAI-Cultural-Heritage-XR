"""Catalogo 4.0: opere e reperti, fonti ufficiali e riferimenti alternativi."""
import io
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from backend import library_db
from backend.app import MEDIA, app


class ExtendedCatalogueTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.addCleanup(setattr, library_db, "DB", library_db.DB)
        library_db.DB = Path(temporary.name) / "catalog.sqlite3"
        self.api = TestClient(app)

    def test_seeded_art_and_artefact_have_official_sources_and_open_images(self):
        items = {p["id"]: p for p in self.api.get("/api/monuments").json()}
        cases = (
            ("onda", "Opera d’arte", "45434", "Dov’è il monte Fuji nella stampa?", "Fuji"),
            ("william", "Reperto", "544227", "Da dove proviene la statuetta?", "Meir"),
        )
        for pid, kind, object_id, query, word in cases:
            with self.subTest(pid=pid):
                item = items[pid]
                self.assertEqual(item["kind"], kind)
                self.assertEqual(item["photo"]["license"], "CC0 1.0")
                self.assertIn(f"/collection/search/{object_id}", item["source"]["url"])
                media = self.api.get(item["photo"]["src"])
                self.assertEqual(media.status_code, 200)
                self.assertEqual(media.headers["content-type"], "image/jpeg")
                guide = self.api.post("/api/visita/guide", json={
                    "monument": pid, "question": query, "level": "ragazzi",
                }).json()
                self.assertTrue(guide["found"], guide)
                self.assertEqual(guide["source"], item["source"])
                self.assertIn(word, guide["answer"])
        route = self.api.post("/api/itinerary", json={"minutes": 90, "interest": "arte", "area":"New York"}).json()
        self.assertEqual(route["stops"], [])

    def test_recompressed_references_and_alternative_artefact_angle(self):
        for name, pid in (("onda", "onda"), ("william-alt", "william")):
            with self.subTest(name=name):
                with Image.open(MEDIA / f"{name}.jpg") as original:
                    frame = original.convert("RGB")
                frame.thumbnail((680, 680))
                content = io.BytesIO()
                frame.save(content, "JPEG", quality=76)
                response = self.api.post("/api/recognize?mode=catalogo",
                    content=content.getvalue(), headers={"content-type":"image/jpeg"})
                self.assertEqual(response.status_code, 200)
                result = response.json()
                self.assertEqual(result["monument"], pid)
                self.assertGreaterEqual(result["matches"], 13)


if __name__ == "__main__":
    unittest.main()
