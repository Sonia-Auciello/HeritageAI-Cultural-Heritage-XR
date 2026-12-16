"""Rilevamento di categorie visive COCO, distinto dall'identificazione del bene."""
from __future__ import annotations

import hashlib
import io
import os
import threading
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from fastapi import APIRouter, HTTPException, Request
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

ENGINE = "YOLOX-Tiny"
INPUT = 416
LIMIT = 8 * 1024 * 1024
PIXELS = 18_000_000
MODEL_BYTES = 20_219_662
MODEL_SHA256 = "427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7"
ROOT = Path(__file__).resolve().parents[1]
MODEL = Path(os.environ.get("HERITAGEAI_YOLO_MODEL", ROOT / ".heritageai" / "yolox_tiny.onnx"))
CLASSES = (
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck",
    "boat", "traffic light", "fire hydrant", "stop sign", "parking meter", "bench",
    "bird", "cat", "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe",
    "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard",
    "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard",
    "tennis racket", "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl",
    "banana", "apple", "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza",
    "donut", "cake", "chair", "couch", "potted plant", "bed", "dining table", "toilet",
    "tv", "laptop", "mouse", "remote", "keyboard", "cell phone", "microwave", "oven",
    "toaster", "sink", "refrigerator", "book", "clock", "vase", "scissors", "teddy bear",
    "hair drier", "toothbrush",
)
THRESHOLD = 0.35
NOTE = ("YOLOX-Tiny rileva categorie generiche COCO, non riconosce monumenti, "
        "opere specifiche o identità di persone. Il punteggio non è una misura di accuratezza.")
INSTALL = "YOLOX-Tiny non è attivo. Esegui Attiva_YOLO_Windows.cmd, poi riavvia l’app."
_LOCK = threading.RLock()
router = APIRouter(tags=["Visione · YOLO"])


class VisionStatus(BaseModel):
    available: bool
    engine: str
    note: str


class Box(BaseModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    width: float = Field(gt=0, le=1)
    height: float = Field(gt=0, le=1)


class Detection(BaseModel):
    label: str
    confidence: float = Field(ge=0, le=1)
    box: Box


class VisionReply(BaseModel):
    engine: str
    detections: list[Detection]
    note: str


class ModelUnavailable(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _load_verified(path: Path, size: int, modified_ns: int, changed_ns: int):
    if size != MODEL_BYTES:
        raise ModelUnavailable("Il file del modello YOLOX-Tiny non ha le dimensioni previste. Reinstallalo.")
    try:
        # Verifica esattamente i byte passati al parser ONNX, senza eseguirne
        # la lettura per una seconda volta dopo il controllo d'integrità.
        with path.open("rb") as file:
            raw = file.read(MODEL_BYTES + 1)
        if len(raw) != MODEL_BYTES or hashlib.sha256(raw).hexdigest() != MODEL_SHA256:
            raise ModelUnavailable("Il controllo SHA-256 del modello non è riuscito. Reinstallalo.")
        net = cv2.dnn.readNetFromONNX(np.frombuffer(raw, dtype=np.uint8))
        net.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
        net.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)
        return net
    except (OSError, cv2.error) as exc:
        raise ModelUnavailable("Il modello YOLOX-Tiny non si carica. Controlla l’installazione.") from exc


def _net():
    try:
        stat = MODEL.stat()
        if not MODEL.is_file():
            raise ModelUnavailable(INSTALL)
    except OSError as exc:
        raise ModelUnavailable(INSTALL) from exc
    return _load_verified(MODEL, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns)


def _preprocess(raw: bytes) -> tuple[np.ndarray, int, int, float, float]:
    if not raw:
        raise ValueError("Il file è vuoto.")
    try:
        with Image.open(io.BytesIO(raw)) as original:
            if original.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Usa una foto JPG, PNG o WebP.")
            if original.width * original.height > PIXELS or min(original.size) < 70:
                raise ValueError("Carica una foto fra 70 pixel per lato e 18 megapixel.")
            oriented = ImageOps.exif_transpose(original)
            w, h = oriented.size
            scale = min(INPUT / w, INPUT / h)
            out_w = max(1, int(w * scale))
            out_h = max(1, int(h * scale))
            # Ridimensionamento proporzionale + padding in basso/a destra:
            # YOLOX usa BGR, valori 0–255, non RGB normalizzato.
            interpolated = oriented.convert("RGB").resize((out_w, out_h), Image.Resampling.BILINEAR)
            bgr = np.asarray(interpolated, dtype=np.uint8)[:, :, ::-1]
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Non riesco a leggere la foto. Usa un file JPG, PNG o WebP integro.") from exc
    canvas = np.full((INPUT, INPUT, 3), 114, dtype=np.uint8)
    canvas[:out_h, :out_w, :] = bgr
    blob = np.ascontiguousarray(canvas.transpose(2, 0, 1)[None, ...], dtype=np.float32)
    return blob, w, h, out_w/w, out_h/h


def _make_grid():
    grid, stride = [], []
    for step in (8, 16, 32):
        horizontal, vertical = np.meshgrid(np.arange(INPUT // step), np.arange(INPUT // step))
        coords = np.stack((horizontal, vertical), axis=-1).reshape(-1, 2)
        grid.append(coords)
        stride.append(np.full((len(coords), 1), step))
    return np.concatenate(grid), np.concatenate(stride)


_GRID, _STRIDE = _make_grid()


def _decode(raw: np.ndarray, w: int, h: int, sx: float, sy: float) -> list[Detection]:
    if raw.shape != (1, len(_GRID), 5 + len(CLASSES)):
        raise ModelUnavailable("Il modello YOLOX-Tiny ha prodotto un output inatteso.")
    values = raw[0]
    # L'export ufficiale include già sigmoid per objectness e categorie.
    class_ids = np.argmax(values[:, 5:], axis=-1)
    scores = values[:, 4] * values[np.arange(len(values)), 5 + class_ids]
    keep = np.flatnonzero(np.isfinite(scores) & (scores >= THRESHOLD))
    if not len(keep):
        return []
    keep = keep[np.argsort(-scores[keep])[:512]]
    geometry = values[keep, :4]
    stride = _STRIDE[keep]
    center = (geometry[:, :2] + _GRID[keep]) * stride
    half = np.exp(np.clip(geometry[:, 2:], -10, 10)) * stride / 2
    low, high = (center - half) / [sx, sy], (center + half) / [sx, sy]
    low = np.clip(low, [0, 0], [w, h])
    high = np.clip(high, [0, 0], [w, h])
    xywh = np.hstack((low, high - low))
    valid = np.all(np.isfinite(xywh), axis=-1) & np.all(xywh[:, 2:] >= 2, axis=-1)
    xywh, cls, conf = xywh[valid], class_ids[keep][valid], scores[keep][valid]
    results = []
    for category in np.unique(cls):
        positions = np.flatnonzero(cls == category)
        survivors = cv2.dnn.NMSBoxes(
            xywh[positions].tolist(), conf[positions].tolist(), THRESHOLD - 0.001, 0.45
        )
        for j in survivors:
            i = positions[int(j)]
            x, y, width, height = xywh[i]
            results.append(Detection(
                label=CLASSES[int(category)], confidence=float(np.clip(conf[i], 0, 1)),
                box=Box(x=float(x/w), y=float(y/h), width=float(width/w), height=float(height/h)),
            ))
    results.sort(key=lambda hit: hit.confidence, reverse=True)
    return results[:25]


def detect_image(raw: bytes) -> VisionReply:
    blob, w, h, sx, sy = _preprocess(raw)
    with _LOCK:
        net = _net()
        try:
            net.setInput(blob)
            result = net.forward()
        except cv2.error as exc:
            raise ModelUnavailable("L’inferenza YOLOX-Tiny non è riuscita su questo sistema.") from exc
    return VisionReply(engine=ENGINE, detections=_decode(result, w, h, sx, sy), note=NOTE)


@router.get("/api/vision/status", response_model=VisionStatus)
def status():
    try:
        with _LOCK:
            _net()
    except ModelUnavailable as exc:
        return VisionStatus(available=False, engine=ENGINE, note=str(exc))
    return VisionStatus(available=True, engine=ENGINE, note=NOTE)


@router.post("/api/vision/detect", response_model=VisionReply, description=(
    "Rilevamento locale YOLOX-Tiny. Coordinate normalizzate nella fotografia orientata, "
    "con x/y in alto a sinistra. Le classi sono categorie COCO, non identità di beni culturali."
))
async def detect(request: Request):
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() not in {
        "image/jpeg", "image/png", "image/webp", "application/octet-stream",
    }:
        raise HTTPException(415, "Carica una foto JPG, PNG o WebP.")
    buf = bytearray()
    async for piece in request.stream():
        if len(buf) + len(piece) > LIMIT:
            raise HTTPException(413, "La foto supera il limite di 8 MB.")
        buf.extend(piece)
    try:
        return await run_in_threadpool(detect_image, bytes(buf))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except ModelUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
