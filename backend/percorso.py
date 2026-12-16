"""Caso 4.2: confronto del repertorio con descrittori visivi profondi locali."""
from __future__ import annotations

import hashlib
import io
import os
import threading
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from typing import Literal

import cv2
import numpy as np
from fastapi import APIRouter, HTTPException, Request
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from . import library_db

ENGINE = "MobileNetV2"
GEOMETRY = "SIFT/RANSAC"
MODEL_BYTES = 13_964_571
MODEL_SHA256 = "c0c3f76d93fa3fd6580652a45618618a220fced18babf65774ed169de0432ad5"
ROOT = Path(__file__).resolve().parents[1]
MODEL = Path(os.environ.get("HERITAGEAI_CNN_MODEL", ROOT / ".heritageai" / "mobilenetv2-12.onnx"))
MAX_BYTES = 8 * 1024 * 1024
PIXELS = 18_000_000
POOL_LAYER = "onnx_node!GlobalAveragePool_97"
EMBEDDING_SIZE = 1280
MIN_SIMILARITY = 0.88
MIN_MARGIN = 0.07
_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
_LOCK = threading.RLock()
_REFERENCES: OrderedDict[bytes, np.ndarray] = OrderedDict()
_MAX_REF_CACHE = 340
router = APIRouter(tags=["Caso 4.2 · riconoscimento culturale"])

INSTALL = "Il modello MobileNetV2 non è attivo. Attivalo con Attiva_Riconoscimento_Profondo_Windows.cmd; resta disponibile il confronto geometrico locale."


class Availability(BaseModel):
    available: bool
    engine: str
    note: str


class Recognition(BaseModel):
    monument: str | None
    engine: str
    embeddingMatch: bool = False
    similarity: float | None = Field(default=None, ge=0, le=1)
    mode: Literal["deep", "hybrid", "geometric", "unknown"]
    note: str
    geometric: dict | None = None


class ModelUnavailable(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _load_verified(path: Path, size: int, modified_ns: int, changed_ns: int):
    if size != MODEL_BYTES:
        raise ModelUnavailable("Il file MobileNetV2 non ha la dimensione prevista. Reinstallalo.")
    try:
        # Verifica esattamente i byte consegnati al parser ONNX.
        with path.open("rb") as file:
            body = file.read(MODEL_BYTES + 1)
        if len(body) != MODEL_BYTES or hashlib.sha256(body).hexdigest() != MODEL_SHA256:
            raise ModelUnavailable("SHA-256 del modello MobileNetV2 non valido. Reinstallalo.")
        net = cv2.dnn.readNetFromONNX(np.frombuffer(body, dtype=np.uint8))
        layer = next((name for name in net.getLayerNames()
                      if name == POOL_LAYER or name.endswith("GlobalAveragePool_97")), None)
        if layer is None:
            raise ModelUnavailable("Non trovo il livello dei descrittori MobileNetV2.")
        net.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
        net.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)
        return net, layer
    except (OSError, cv2.error) as exc:
        raise ModelUnavailable("Il modello MobileNetV2 non si carica. Controlla l’installazione.") from exc


def _net():
    try:
        metadata = MODEL.stat()
        if not MODEL.is_file():
            raise ModelUnavailable(INSTALL)
    except OSError as exc:
        raise ModelUnavailable(INSTALL) from exc
    return _load_verified(MODEL, metadata.st_size, metadata.st_mtime_ns, metadata.st_ctime_ns)


def _prepare(raw: bytes) -> tuple[np.ndarray, bool]:
    if not raw:
        raise ValueError("Il file è vuoto.")
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if im.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Usa una foto JPG, PNG o WebP.")
            if im.width * im.height > PIXELS or min(im.size) < 70:
                raise ValueError("Carica una foto fra 70 pixel per lato e 18 megapixel.")
            oriented = ImageOps.exif_transpose(im).convert("RGB")
            # ImageNet RGB normalization; expansion to 256 on shortest side,
            # then a central 224px crop without stretching the image.
            pixels = np.asarray(ImageOps.fit(oriented, (256, 256), method=Image.Resampling.BILINEAR),
                                dtype=np.float32)[16:240, 16:240] / np.float32(255.0)
    except (OSError, UnidentifiedImageError, Image.DecompressionBombError) as exc:
        raise ValueError("Non riesco a leggere la foto. Usa un file JPG, PNG o WebP integro.") from exc
    patterned = float(pixels.mean(axis=2).std()) > 0.025
    return np.ascontiguousarray(((pixels - _MEAN) / _STD).transpose(2, 0, 1)[None, ...]), patterned


def _embed(net, layer, blob):
    with _LOCK:
        try:
            net.setInput(blob)
            vector = net.forward(layer).reshape(-1).copy()
        except cv2.error as exc:
            raise ModelUnavailable("L’inferenza MobileNetV2 non è riuscita su questo sistema.") from exc
    norm = float(np.linalg.norm(vector))
    if vector.size != EMBEDDING_SIZE or not np.isfinite(norm) or norm < 1e-8:
        raise ModelUnavailable("Il modello MobileNetV2 ha prodotto un descrittore inatteso.")
    return vector / norm


def _reference_embed(net, layer, raw):
    signature = hashlib.sha256(raw).digest()
    with _LOCK:
        if signature in _REFERENCES:
            _REFERENCES.move_to_end(signature)
            return _REFERENCES[signature]
        blob, _ = _prepare(raw)
        vector = _embed(net, layer, blob)
        _REFERENCES[signature] = vector
        if len(_REFERENCES) > _MAX_REF_CACHE:
            _REFERENCES.popitem(last=False)
        return vector


def _reference_images():
    # Import ritardato: app.py registra il router, ma catalogo e media
    # rimangono la stessa sorgente degli altri flussi dell'app.
    from .app import MEDIA, catalog
    for p in catalog:
        for src in [p["photo"]["src"], *p.get("references", [])]:
            try:
                yield p["id"], (MEDIA / Path(src).name).read_bytes()
            except OSError:
                continue
    for p in library_db.items():
        for _, raw in library_db.refs(p["id"]):
            yield p["id"], raw


def _geometry(raw):
    from .app import recognize
    result = recognize(raw, mode="catalogo")
    if result["monument"] is None:
        return None
    return {key: result[key] for key in ("monument", "matches", "anchor") if key in result}


def _comparison(blob):
    with _LOCK:
        net, layer = _net()
    query = _embed(net, layer, blob)
    best = {}
    for pid, raw in _reference_images():
        try:
            score = float(np.clip(np.dot(query, _reference_embed(net, layer, raw)), 0, 1))
        except ValueError:
            continue
        best[pid] = max(score, best.get(pid, 0))
    ranked = sorted(best.items(), key=lambda p: (-p[1], p[0]))
    if not ranked:
        return None, None
    pid, score = ranked[0]
    margin = score - ranked[1][1] if len(ranked) > 1 else 0
    return pid if score >= MIN_SIMILARITY and margin >= MIN_MARGIN else None, score


def suggest_embedding(raw: bytes) -> dict | None:
    """Seconda opinione locale: non promuovere la sola similarità a identificazione."""
    if not MODEL.is_file():
        return None
    try:
        blob, textured = _prepare(raw)
        if not textured:
            return None
        pid, score = _comparison(blob)
    except ModelUnavailable:
        return None
    if not pid:
        return None
    return {"id": pid, "method": ENGINE, "similarity": round(score, 4)}


def recognize_image(raw: bytes) -> Recognition:
    blob, patterned = _prepare(raw)
    if not patterned:
        return Recognition(monument=None, engine=ENGINE, mode="unknown",
                           note="L’immagine è quasi uniforme. Prova con una foto nitida e ben illuminata.")
    deep_pid, score = None, None
    failure = None
    try:
        deep_pid, score = _comparison(blob)
    except ModelUnavailable as exc:
        failure = str(exc)
    geometric = _geometry(raw)
    if geometric and deep_pid and geometric["monument"] != deep_pid:
        return Recognition(monument=None, engine=f"{ENGINE} + {GEOMETRY}", mode="unknown",
                           similarity=score,
                           note="Confronto profondo e geometrico non concordano. Prova un’altra inquadratura.")
    if deep_pid:
        mode = "hybrid" if geometric else "deep"
        engine = f"{ENGINE} + {GEOMETRY}" if geometric else ENGINE
        note = ("Riscontro nel repertorio: descrittori profondi e confronto geometrico concordano."
                if geometric else "Corrispondenza visiva forte con una foto del repertorio, senza conferma geometrica.")
        return Recognition(monument=deep_pid, engine=engine, mode=mode, embeddingMatch=True,
                           similarity=score, note=note, geometric=geometric)
    if geometric:
        explanation = "MobileNetV2 non dà un riscontro sufficientemente distinto."
        if failure is not None:
            explanation = "Descrittori profondi non disponibili."
        return Recognition(monument=geometric["monument"], engine=GEOMETRY, mode="geometric",
                           similarity=score,
                           note=f"{explanation} Corrispondenza geometrica nel repertorio.",
                           geometric=geometric)
    return Recognition(monument=None, engine=GEOMETRY if failure else ENGINE, mode="unknown",
                       similarity=score,
                       note="Non trovo un riscontro affidabile nel repertorio." + (f" {failure}" if failure else ""))


@router.get("/api/percorso/status", response_model=Availability)
def status():
    try:
        with _LOCK:
            _net()
    except ModelUnavailable as exc:
        return Availability(available=False, engine=ENGINE, note=str(exc))
    return Availability(available=True, engine=ENGINE,
                        note="MobileNetV2 ImageNet: confronto di descrittori visivi nel repertorio, in locale.")


@router.post("/api/percorso/recognize", response_model=Recognition, description=(
    "Confronto dei descrittori profondi con il repertorio locale. "
    "La similarità del coseno non è una probabilità né una misura di accuratezza."
))
async def scan(request: Request):
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() not in {
        "image/jpeg", "image/png", "image/webp", "application/octet-stream",
    }:
        raise HTTPException(415, "Carica una foto JPG, PNG o WebP.")
    buf = bytearray()
    async for piece in request.stream():
        if len(buf) + len(piece) > MAX_BYTES:
            raise HTTPException(413, "La foto supera il limite di 8 MB.")
        buf.extend(piece)
    try:
        return await run_in_threadpool(recognize_image, bytes(buf))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
