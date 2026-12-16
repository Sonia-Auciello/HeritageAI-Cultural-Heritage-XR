"""Contratto FastAPI, fallback senza modello e inferenza YOLOX opzionale."""
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

from backend import detection


class VisionTest(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(detection.router)
        self.api = TestClient(app)

    @staticmethod
    def blank():
        content = io.BytesIO()
        Image.new("RGB", (192, 128), (114, 114, 114)).save(content, "PNG")
        return content.getvalue()

    def test_status_and_fallback_when_not_installed(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(detection, "MODEL", Path(folder) / "missing.onnx"):
            state = self.api.get("/api/vision/status")
            self.assertEqual(state.status_code, 200)
            self.assertFalse(state.json()["available"])
            self.assertEqual(state.json()["engine"], "YOLOX-Tiny")
            answer = self.api.post("/api/vision/detect", content=self.blank(), headers={"content-type":"image/png"})
            self.assertEqual(answer.status_code, 503)
            self.assertIn("Attiva_YOLO_Windows.cmd", answer.json()["detail"])

    def test_nonofficial_asset_is_not_loaded_even_at_expected_size(self):
        with tempfile.TemporaryDirectory() as folder:
            model = Path(folder) / "wrong.onnx"
            with model.open("wb") as file:
                file.truncate(detection.MODEL_BYTES)
            with patch.object(detection, "MODEL", model), patch.object(detection.cv2.dnn, "readNetFromONNX") as loader:
                answer = self.api.get("/api/vision/status")
                self.assertFalse(answer.json()["available"])
                self.assertIn("SHA-256", answer.json()["note"])
                loader.assert_not_called()

    def test_unsafe_or_invalid_request_formats_are_rejected(self):
        url = "/api/vision/detect"
        self.assertEqual(self.api.post(url, content=b"bad", headers={"content-type":"text/plain"}).status_code, 415)
        self.assertEqual(self.api.post(url, content=b"bad", headers={"content-type":"image/jpeg"}).status_code, 422)
        self.assertEqual(self.api.post(url, content=b"x" * (detection.LIMIT + 1),
                                       headers={"content-type":"image/png"}).status_code, 413)

    def test_real_model_on_public_domain_example_and_empty_frame(self):
        if not detection.MODEL.is_file():
            self.skipTest("Installa il modello opzionale: python scripts/installa_yolo.py.")
        state = self.api.get("/api/vision/status").json()
        self.assertTrue(state["available"], state)
        image = detection.ROOT / "frontend/public/media/yolo-astronauta.jpg"
        reply = self.api.post("/api/vision/detect", content=image.read_bytes(),
                              headers={"content-type":"image/jpeg"})
        self.assertEqual(reply.status_code, 200, reply.text)
        data = reply.json()
        self.assertEqual(data["engine"], "YOLOX-Tiny")
        people = [d for d in data["detections"] if d["label"] == "person"]
        self.assertEqual(len(people), 1)
        self.assertGreater(people[0]["confidence"], 0.80)
        for hit in data["detections"]:
            box = hit["box"]
            self.assertGreater(box["width"] * box["height"], 0)
            self.assertGreaterEqual(min(box["x"], box["y"]), 0)
            self.assertLessEqual(max(box["x"] + box["width"], box["y"] + box["height"]), 1.000001)
        empty = self.api.post("/api/vision/detect", content=self.blank(), headers={"content-type":"image/png"})
        self.assertEqual(empty.status_code, 200, empty.text)
        self.assertEqual(empty.json()["detections"], [])
