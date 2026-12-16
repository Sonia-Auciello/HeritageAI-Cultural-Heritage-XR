"""Verifica della cascata vision: la rete propone, la geometria identifica."""
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest

from backend import percorso
from backend.app import MEDIA, app

api = TestClient(app)
WILLIAM = (MEDIA / "caso42-william.jpg").read_bytes()
PHOTO = (MEDIA / "monte.jpg").read_bytes()


def send(raw, mode="auto"):
    reply = api.post("/api/recognize", content=raw, params={"mode": mode},
                     headers={"content-type":"image/jpeg"})
    assert reply.status_code == 200
    return reply.json()


def test_neural_hint_is_not_an_identity():
    suggestion = {"id":"william","method":"MobileNetV2","similarity":0.93}
    with patch.object(percorso, "suggest_embedding", return_value=suggestion) as compare:
        result = send(WILLIAM)
        assert not result["monument"] and result["candidate"] == suggestion and "anchor" not in result
        assert send(PHOTO)["monument"] == "monte"
        assert not send(WILLIAM, "catalogo").get("candidate")
        assert compare.call_count == 1


def test_no_weights_has_no_phantom_candidate():
    with patch.object(percorso, "MODEL", Path("/not-installed-mobilenet.onnx")):
        result = send(WILLIAM)
        assert result["monument"] is None and "candidate" not in result


@pytest.mark.skipif(not percorso.MODEL.is_file(), reason="MobileNetV2 facoltativo assente.")
def test_real_model_suggests_unindexed_view_and_abstains_outside():
    result = send(WILLIAM)
    assert result["monument"] is None and result["candidate"]["id"] == "william"
    assert result["candidate"]["similarity"] >= 0.88
    rejected = send((MEDIA/"yolo-astronauta.jpg").read_bytes())
    assert rejected["monument"] is None and "candidate" not in rejected
