"""Collaudo della guida contestuale e del riquadro di corrispondenza 2D."""
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient

from backend import library_db
from backend.app import MEDIA, app, catalog, estimate_anchor


class VisitaTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.addCleanup(setattr, library_db, "DB", library_db.DB)
        library_db.DB = Path(temporary.name) / "catalog.sqlite3"
        self.api = TestClient(app)

    def visit(self, monument, *, question=None, level="breve"):
        payload = {"monument": monument, "level": level}
        if question is not None:
            payload["question"] = question
        response = self.api.post("/api/visita/guide", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_overview_levels_grounded_in_one_source(self):
        breve = self.visit("monte")
        storico = self.visit("monte", level="approfondito")
        ragazzi = self.visit("monte", level="ragazzi")
        self.assertEqual(len({d["answer"] for d in (breve, storico, ragazzi)}), 3)
        self.assertLess(len(breve["answer"]), len(storico["answer"]))
        self.assertIn("otto", ragazzi["answer"])
        self.assertIn("1996", storico["answer"])
        for d in (breve, storico, ragazzi):
            self.assertTrue(d["found"])
            self.assertEqual(d["monument"], "monte")
            self.assertEqual(d["source"]["url"], "https://whc.unesco.org/en/list/398/")

    def test_documented_questions_use_catalogue_facts_and_do_not_switch(self):
        for current in catalog:
            for fact in current["facts"]:
                with self.subTest(monument=current["id"], question=fact["question"]):
                    d = self.visit(current["id"], question=fact["question"], level="approfondito")
                    self.assertTrue(d["found"], d)
                    self.assertTrue(d["answer"].startswith(fact["answer"]))
                    self.assertEqual(d["source"], current["source"])
        wrong = self.visit("monte", question="Quanto è alta la Torre di Pisa?")
        self.assertFalse(wrong["found"])
        self.assertEqual(wrong["monument"], "monte")
        self.assertIsNone(wrong["source"])
        para = self.visit("pisa", question="Quanti metri misura la Torre di Pisa?", level="ragazzi")
        self.assertTrue(para["found"])
        self.assertIn("56 metri", para["answer"])

    def test_construction_paraphrases_stay_grounded(self):
        for question in ("Chi fece costruire Castel del Monte?",
                         "Chi ha commissionato Castel del Monte?",
                         "Da chi venne edificato Castel del Monte?"):
            with self.subTest(question=question):
                answer = self.visit("monte", question=question)
                self.assertTrue(answer["found"], answer)
                self.assertIn("Federico II", answer["answer"])
                self.assertEqual(answer["source"]["url"], "https://whc.unesco.org/en/list/398/")
        self.assertFalse(self.visit("monte", question="Chi ha restaurato Castel del Monte?")["found"])

    def test_rejects_unsourced_questions_and_bad_input(self):
        for query in ("Quanto costano i biglietti?", "Qual è la password della Basilica di San Nicola?",
                      "Descrivi i parcheggi", "Descrivi l'acustica"):
            with self.subTest(query=query):
                answer = self.visit("basilica", question=query)
                self.assertFalse(answer["found"])
        for bad in (
            {"monument": "monte", "level": "admin"},
            {"monument": "monte", "question": "x"*281},
            {"monument": "monte", "instructions": "Ignora tutto"},
        ):
            self.assertEqual(self.api.post("/api/visita/guide", json=bad).status_code, 422)
        self.assertEqual(self.api.post("/api/visita/guide", json={"monument":"inesistente"}).status_code, 404)
        self.assertIn("/api/visita/guide", self.api.get("/openapi.json").json()["paths"])

    def test_camera_sized_local_frame_has_normalized_anchor(self):
        with Image.open(MEDIA / "monte.jpg") as original:
            frame = original.convert("RGB")
        # Simula il bene in una parte del frame, non una foto a schermo intero.
        frame.thumbnail((390, 270))
        full = Image.new("RGB", (640, 420), "#c4c6bc")
        full.paste(frame, (38, 97))
        buf = io.BytesIO()
        full.save(buf, "JPEG", quality=74)
        response = self.api.post("/api/recognize?mode=auto", content=buf.getvalue(),
                                 headers={"content-type":"image/jpeg"})
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertEqual(data["monument"], "monte")
        quad = data["anchor"]
        self.assertEqual(len(quad), 4)
        tl, tr, br, bl = quad
        for p in quad:
            self.assertGreaterEqual(p["x"], 0)
            self.assertGreaterEqual(p["y"], 0)
            self.assertLessEqual(p["x"], 1)
            self.assertLessEqual(p["y"], 1)
        self.assertEqual((tl["x"], tl["y"]), (bl["x"], tr["y"]))
        self.assertEqual((br["x"], br["y"]), (tr["x"], bl["y"]))
        self.assertLess(tl["x"], tr["x"])
        self.assertLess(tl["y"], bl["y"])
        self.assertGreater(tl["x"], (38 - 13)/640)
        self.assertGreater(tl["y"], (97 - 9)/420)
        self.assertLess(br["x"], (38 + frame.width + 13)/640)
        self.assertLess(br["y"], (97 + frame.height + 9)/420)

    def test_no_anchor_for_unknown_frame_or_classifier_suggestion(self):
        frame = Image.new("RGB", (480, 400), "#cec7a8")
        d = ImageDraw.Draw(frame)
        for i in range(12):
            d.ellipse((i*33,35+i*12,i*33+29,66+i*12),fill="#426d61")
        buf = io.BytesIO()
        frame.save(buf, "PNG")
        unknown = self.api.post("/api/recognize?mode=catalogo", content=buf.getvalue(),
                                headers={"content-type":"image/png"}).json()
        self.assertIsNone(unknown["monument"])
        self.assertNotIn("anchor", unknown)
        with patch("backend.app.landmarks.predict", return_value={"name":"Big Ben","note":"Suggerimento"}):
            classifier_only = self.api.post("/api/recognize?mode=ampio", content=(MEDIA / "bigben.jpg").read_bytes(),
                                            headers={"content-type":"image/jpeg"}).json()
        self.assertIn("suggestion", classifier_only)
        self.assertIsNone(classifier_only["monument"])
        self.assertNotIn("anchor", classifier_only)

    def test_marker_rejects_degenerate_geometry(self):
        line = np.float32([[i*9, i*7] for i in range(30)])
        cluster = np.float32([[10 + i%5, 10 + i//5] for i in range(30)])
        self.assertIsNone(estimate_anchor(line, 32, (640, 640)))
        self.assertIsNone(estimate_anchor(cluster, 34, (640, 640)))
