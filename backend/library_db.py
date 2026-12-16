"""Catalogo personale: testo, fonti e riferimenti immagine conservati in SQLite."""
import io
import json
import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from PIL import Image, ImageOps, UnidentifiedImageError

from . import profile

ROOT = Path(__file__).resolve().parents[1]
DB = Path(os.environ.get("HERITAGEAI_DB", ROOT/".heritageai"/"catalogo.sqlite3"))
MAX_ITEMS = 100
PIXELS = 18_000_000


@contextmanager
def open_db():
    if profile.is_pilot():
        raise RuntimeError("Database dello studio escluso dal profilo pilota.")
    DB.parent.mkdir(exist_ok=True, parents=True)
    conn = sqlite3.connect(DB, timeout=8)
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, created INTEGER NOT NULL, data TEXT NOT NULL)")
    conn.execute("CREATE TABLE IF NOT EXISTS images (item TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(item,n))")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def items():
    if profile.is_pilot() or not DB.exists():
        return []
    with open_db() as conn:
        return [json.loads(d) for d, in conn.execute("SELECT data FROM items ORDER BY created DESC,id").fetchall()]


def refs(pid):
    if profile.is_pilot():
        return []
    with open_db() as conn:
        return conn.execute("SELECT n,data FROM images WHERE item=? ORDER BY n", (pid,)).fetchall()


def photo(pid, n):
    if profile.is_pilot() or not DB.exists():
        return None
    with open_db() as conn:
        row=conn.execute("SELECT data FROM images WHERE item=? AND n=?", (pid,n)).fetchone()
        return row[0] if row else None


def normalize(raw: bytes) -> bytes:
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if im.format not in {"JPEG","PNG","WEBP"} or min(im.size)<70 or im.width * im.height > PIXELS:
                raise ValueError("Usa JPG, PNG o WebP: almeno 70 pixel per lato, massimo 18 megapixel.")
            image=ImageOps.exif_transpose(im).convert("RGB")
            image.thumbnail((1450,1450),Image.Resampling.LANCZOS)
            clean=io.BytesIO()
            image.save(clean,"JPEG",quality=89,optimize=True)
            return clean.getvalue()
    except (UnidentifiedImageError,OSError,Image.DecompressionBombError) as ex:
        raise ValueError("Una delle immagini non è leggibile.") from ex


def create(payload, images):
    pid = "personale-"+uuid4().hex
    payload["id"] = pid
    payload["photo"]["src"] = f"/api/catalog/photos/{pid}/0"
    payload["referencesCount"] = len(images)
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        if conn.execute("SELECT count(*) FROM items").fetchone()[0] >= MAX_ITEMS:
            raise ValueError("Il catalogo personale è pieno: massimo 100 schede in questa versione.")
        conn.execute("INSERT INTO items VALUES (?,?,?)", (pid,time.time_ns(),json.dumps(payload,ensure_ascii=False)))
        conn.executemany("INSERT INTO images VALUES (?,?,?)", ((pid,n,p) for n,p in enumerate(images)))
    return payload


def remove(pid):
    with open_db() as conn:
        return conn.execute("DELETE FROM items WHERE id=?", (pid,)).rowcount == 1
