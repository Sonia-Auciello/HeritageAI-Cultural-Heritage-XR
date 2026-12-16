"""API locale: catalogo, guida documentale, itinerari e riconoscimento su repertorio."""
from __future__ import annotations

import io
import base64
import binascii
import json
import math
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from . import library_db, landmarks, visita, detection, rag, percorso, tessitura, museo_voce, profile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"
MEDIA = ROOT / "frontend" / "public" / "media"
catalog = json.loads((ROOT / "data" / "catalogo.json").read_text(encoding="utf-8"))
by_id = {p["id"]: p for p in catalog}
app = FastAPI(title="HeritageAI", version=profile.RELEASE, description="Prototipo di fruizione culturale, ispirato alla tesi di Sonia Auciello.")
app.add_middleware(profile.PilotRestrictions)
app.include_router(detection.router)
app.include_router(rag.router)
app.include_router(percorso.router)
app.include_router(tessitura.router)
app.include_router(museo_voce.router)
LIMIT = 8 * 1024 * 1024
PIXELS = 18_000_000


class Question(BaseModel):
    monument: str = Field(min_length=1, max_length=80)
    question: str = Field(min_length=2, max_length=280)


class Route(BaseModel):
    minutes: int = Field(ge=30, le=240)
    interest: Literal["tutti", "architettura", "storia", "arte"]
    area: str = Field(min_length=1, max_length=80)


def fold(value: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFD", value.casefold()) if not unicodedata.combining(ch))


def words(value: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", fold(value)))


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/exhibition", summary="Profilo della visita")
def exhibition():
    return {"edition": profile.RELEASE, "profile": profile.MODE,
            "canEditCatalog": not profile.is_pilot(), "publishedItems": len(catalog)}


@app.get("/api/ready", summary="Verifica i file necessari alla visita")
def ready():
    files = [DIST / "index.html"]
    files += [MEDIA / Path(item["photo"]["src"]).name for item in catalog]
    files += [MEDIA / Path(item["model"]).name for item in catalog if item.get("model")]
    available = bool(catalog) and all(f.is_file() for f in files)
    return Response(
        content=json.dumps({"status":"ready" if available else "not_ready","edition":profile.RELEASE,
                            "profile":profile.MODE, "catalogueAvailable":available}),
        media_type="application/json", status_code=200 if available else 503,
    )


@app.get("/api/monuments")
def monuments():
    return catalog + library_db.items()


@app.get("/api/landmarks")
def landmarks_status():
    return landmarks.status()


class PersonalItem(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    city: str = Field(min_length=2, max_length=80)
    kind: Literal["Monumento","Opera d’arte","Reperto","Museo","Altro"]
    description: str = Field(min_length=15,max_length=2500)
    source_name: str = Field(default="",max_length=150)
    source_url: str = Field(default="",max_length=600)
    images: list[str] = Field(min_length=1,max_length=3)
    lat: float | None = Field(default=None,ge=-90,le=90)
    lng: float | None = Field(default=None,ge=-180,le=180)


def install_personal(d: PersonalItem):
    name,city,description=(d.name.strip(),d.city.strip(),d.description.strip())
    if not name or not city or len(description)<15:
        raise HTTPException(422,"Nome, luogo e descrizione devono essere compilati.")
    if (d.lat is None)!=(d.lng is None):
        raise HTTPException(422,"Inserisci entrambe le coordinate o lascia entrambi i campi vuoti.")
    source=None
    if d.source_url.strip():
        url=d.source_url.strip()
        v=urlparse(url)
        if v.scheme!="https" or not v.hostname or v.username or v.password:
            raise HTTPException(422,"La fonte deve essere un indirizzo HTTPS valido.")
        source={"name":d.source_name.strip() or "Fonte inserita dall’utente","url":url}
    images=[]
    try:
        for encoded in d.images:
            if len(encoded)>5_600_000: raise ValueError("Massimo 4 MB per foto.")
            raw=base64.b64decode(encoded,validate=True)
            if len(raw)>4194304: raise ValueError("Massimo 4 MB per foto.")
            normalized=library_db.normalize(raw)
            _, desc=features(grayscale(normalized))
            if desc is None or len(desc)<25:
                raise ValueError("Una delle immagini ha pochi dettagli. Prova con una foto nitida e ben illuminata.")
            if normalized not in images:
                images.append(normalized)
        saved=library_db.create({
            "name":name,"city":city,"area":"Catalogo personale","tag":d.kind,"period":"Scheda personale",
            "kind":d.kind,"personal":True,"minutes":30,"lat":d.lat,"lng":d.lng,
            "summary":description[:180].strip(),"story":description,"source":source,
            "photo":{"src":"","author":"Foto di riferimento personale","license":"Non pubblicata","licenseUrl":None,"url":None},
            "interests":["arte"] if d.kind in ("Opera d’arte","Reperto") else ["storia","architettura"],
            "aliases":[name],"facts":[{"keys":["descrizione","storia"],"question":"Che cosa dice la scheda?","answer":description}],
        },images)
        return saved
    except (ValueError,binascii.Error) as ex:
        raise HTTPException(422,str(ex)) from ex


@app.post("/api/catalog",status_code=201)
async def add_personal(request: Request):
    if request.headers.get("content-type","").split(";")[0]!="application/json":
        raise HTTPException(415,"Usa il modulo del catalogo per inserire una scheda.")
    body=bytearray()
    async for piece in request.stream():
        if len(body)+len(piece)>17_100_000:
            raise HTTPException(413,"Il totale delle foto supera il limite consentito.")
        body.extend(piece)
    try: data=PersonalItem.model_validate_json(body)
    except ValueError as ex: raise HTTPException(422,"Controlla i campi e il numero di foto.") from ex
    return await run_in_threadpool(install_personal,data)


@app.get("/api/catalog/photos/{pid}/{number}")
def personal_photo(pid: str,number: int):
    raw=library_db.photo(pid,number)
    if not raw: raise HTTPException(404,"Foto non trovata.")
    return Response(content=raw,media_type="image/jpeg",headers={"X-Content-Type-Options":"nosniff"})


@app.delete("/api/catalog/{pid}",status_code=204)
def delete_personal(pid: str):
    if not pid.startswith("personale-") or not library_db.remove(pid):
        raise HTTPException(404,"Scheda personale non trovata.")
    return Response(status_code=204)


@app.post("/api/guide")
def guide(query: Question):
    available=monuments()
    current=next((x for x in available if x["id"]==query.monument),None)
    if current is None: raise HTTPException(404,"Scheda non trovata.")
    normalized = fold(query.question).strip()
    if not normalized:
        raise HTTPException(422, "Scrivi una domanda prima di continuare.")
    explicitly_named = [
        p for p in available if any(re.search(r"\b" + re.escape(fold(alias)) + r"\b", normalized) for alias in p["aliases"])
    ]
    if len(explicitly_named) > 1:
        return {"found": False, "answer": "Posso approfondire un bene alla volta. Selezionalo e riprova.", "source": None, "monument": current["id"]}
    current = explicitly_named[0] if explicitly_named else current
    tokens = words(normalized)
    if tokens & {"prezzo", "prezzi", "biglietti", "orari", "aperto", "chiuso", "prenotare", "prenotazione"}:
        return {"found": False, "answer": "Non ho dati aggiornati su orari e biglietti. Controlla la pagina ufficiale prima della visita.", "source": current["source"], "monument": current["id"]}
    literal = next((f for f in current["facts"] if words(f["question"]) == tokens), None)
    if literal:
        return {"found": True, "answer": literal["answer"], "source": current["source"], "monument": current["id"]}
    choices = [(len(tokens & {fold(key).strip() for key in f["keys"]}), f) for f in current["facts"]]
    rank, fact = max(choices, key=lambda x: x[0])
    # Domande molto generiche non devono trasformarsi in risposte casuali.
    weak = {"chi", "quando", "dove", "prima", "area", "perche"}
    strong = tokens & ({fold(k) for k in fact["keys"]} - weak)
    if rank and strong:
        return {"found": True, "answer": fact["answer"], "source": current["source"], "monument": current["id"]}
    if tokens & {"racconta", "presenta", "panoramica", "introduzione", "descrivi"} or normalized in {fold(a) for a in current["aliases"]}:
        return {"found": True, "answer": current["story"], "source": current["source"], "monument": current["id"]}
    return {"found": False, "answer": "Non trovo una risposta documentata nel catalogo. Prova con una delle domande suggerite.", "source": None, "monument": current["id"]}


@app.post("/api/visita/guide", response_model=visita.VisitAnswer,
          summary="Guida contestuale al bene, con livello di lettura")
def visit_guide(query: visita.VisitQuestion):
    available = monuments()
    current = next((place for place in available if place["id"] == query.monument), None)
    if current is None:
        raise HTTPException(404, "Scheda della visita non trovata.")
    return visita.guide(query, current, available)


def distance(a, b):
    a1, a2 = (math.radians(p["lat"]) for p in (a, b))
    dl = math.radians(a["lng"] - b["lng"])
    s = math.sin((a2 - a1) / 2) ** 2 + math.cos(a1) * math.cos(a2) * math.sin(dl / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(min(1, s)))


@app.post("/api/itinerary")
def itinerary(form: Route):
    candidates=[p for p in monuments() if p["lat"] is not None and p["lng"] is not None and (form.area=="tutte" or fold(p["city"])==fold(form.area))]
    if form.area=="puglia":
        candidates=[p for p in catalog if p["city"] in ("Bari","Andria")]
    # Use a bounded knapsack (one state per minute) instead of all permutations.
    if not candidates:
        return {"stops":[],"minutes":0,"note":"Aggiungi almeno una scheda con coordinate nella zona scelta."}
    groups=[candidates] if form.area=="puglia" else [[p for p in candidates if p["city"]==city] for city in dict.fromkeys(p["city"] for p in candidates)]
    def weight(order):
        return (sum(form.interest=="tutti" or form.interest in p["interests"] for p in order),len(order))
    options=[]
    for group in groups:
        states={0:()}
        for p in group:
            for spent,order in list(states.items()):
                cost=spent+p["minutes"]
                if cost<=form.minutes and (cost not in states or weight(order+(p,))>weight(states[cost])):
                    states[cost]=order+(p,)
        options.extend(states.values())
    selected=list(max(options,key=weight,default=()))
    ordered=[]
    current=next((p for p in selected if p["id"]=="basilica"),None) or (selected[0] if selected else None)
    while selected:
        next_place=min(selected,key=lambda p:distance(current,p))
        ordered.append(next_place);selected.remove(next_place);current=next_place
    note="Tempo delle sole visite. Trasferimenti, orari e accessibilità vanno verificati."
    return {"stops":[p["id"] for p in ordered],"minutes":sum(p["minutes"] for p in ordered),"note":note}


def grayscale(raw: bytes) -> np.ndarray:
    if not raw:
        raise ValueError("Il file è vuoto.")
    try:
        with Image.open(io.BytesIO(raw)) as original:
            if original.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Usa una foto JPG, PNG o WebP.")
            if original.width * original.height > PIXELS or min(original.size) < 70:
                raise ValueError("Carica una foto fra 70 pixel per lato e 18 megapixel.")
            img = ImageOps.exif_transpose(original).convert("L")
            img.thumbnail((1050, 1050), Image.Resampling.LANCZOS)
            return np.asarray(img)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as ex:
        raise ValueError("Non riesco a leggere la foto. Usa un file JPG, PNG o WebP integro.") from ex


def features(gray):
    return cv2.SIFT_create(nfeatures=1300, contrastThreshold=0.035).detectAndCompute(gray, None)


@lru_cache(maxsize=64)
def reference_features(raw):
    return features(grayscale(raw))


def references():
    for p in catalog:
        for ref in [p["photo"]["src"],*p.get("references",[])]:
            yield p["id"],*reference_features((MEDIA / Path(ref).name).read_bytes())
    for p in library_db.items():
        for _,raw in library_db.refs(p["id"]):
            yield p["id"],*reference_features(raw)


def estimate_anchor(points: np.ndarray, match_count: int, shape: tuple[int, int]):
    """Optional rectangle supported by distributed inliers, not an object detector.

    The reference alignment has already passed RANSAC. This additional check
    suppresses markers with sparse, line-like or very localized evidence.
    Coordinates refer to the displayed, EXIF-oriented query image.
    """
    if len(points) < 20 or len(points) / match_count < 0.56:
        return None
    h, w = shape
    x0, y0 = np.quantile(points, 0.04, axis=0)
    x1, y1 = np.quantile(points, 0.96, axis=0)
    if (x1 - x0) < w * 0.08 or (y1 - y0) < h * 0.08:
        return None
    robust = points[
        (points[:, 0] >= x0) & (points[:, 0] <= x1) &
        (points[:, 1] >= y0) & (points[:, 1] <= y1)
    ]
    if len(robust) < 12:
        return None
    hull_area = cv2.contourArea(cv2.convexHull(robust))
    if hull_area < max(w * h * 0.012, (x1 - x0) * (y1 - y0) * 0.22):
        return None
    # Slight padding stabilizes the visual marker without implying full extent.
    px, py = 0.012 * w, 0.012 * h
    l, r = max(0, (x0 - px) / w), min(1, (x1 + px) / w)
    t, b = max(0, (y0 - py) / h), min(1, (y1 + py) / h)
    return [{"x": round(float(x), 4), "y": round(float(y), 4)}
            for x, y in ((l, t), (r, t), (r, b), (l, b))]


def recognize(raw,mode="auto"):
    gray = grayscale(raw)
    qkp, qdesc = features(gray)
    result = {"monument":None, "matches":0, "method":"SIFT e verifica geometrica", "note":"Nessuna corrispondenza affidabile nel catalogo."}
    if qdesc is None or len(qdesc) < 16:
        return result
    matcher = cv2.BFMatcher(cv2.NORM_L2)
    scores={}
    traces={}
    for pid, rkp, rdesc in (references() if mode!="ampio" else []):
        if rdesc is None or len(rdesc)<2:
            continue
        pairs = matcher.knnMatch(qdesc, rdesc, k=2)
        good = [pair[0] for pair in pairs if len(pair)==2 and pair[0].distance < 0.72 * pair[1].distance]
        if len(good) < 13:
            continue
        x = np.float32([qkp[m.queryIdx].pt for m in good])
        y = np.float32([rkp[m.trainIdx].pt for m in good])
        _, mask = cv2.findHomography(x, y, cv2.RANSAC, 4)
        if mask is None:
            continue
        accepted = mask[:,0] == 1
        points = x[accepted]
        if len(points)<13 or len(points)/len(good)<0.48:
            continue
        if np.prod(np.ptp(points,axis=0)) < 4200:
            continue
        if len(points) > scores.get(pid, (0, None))[0]:
            # A bounded, spatially stratified sample of actual RANSAC inliers.
            h,w = gray.shape
            cells = {}
            for px,py in points:
                nx,ny = float(px)/w,float(py)/h
                cells.setdefault((int(nx*10),int(ny*8)),[round(nx,5),round(ny,5)])
            traces[pid] = {"pairs":len(good),"points":list(cells.values())}
            scores[pid] = (len(points), estimate_anchor(points, len(good), gray.shape))
    ranking = sorted(((value[0], pid) for pid, value in scores.items()), reverse=True)
    if ranking and (len(ranking)==1 or ranking[0][0] >= 1.4*ranking[1][0]):
        count, pid = ranking[0]
        result.update(matches=count, monument=pid, proof=traces[pid], note="Trovata una corrispondenza con una foto di riferimento del catalogo.")
        if (anchor := scores[pid][1]) is not None:
            result["anchor"] = anchor
    elif mode=="auto" and not ranking and (candidate:=percorso.suggest_embedding(raw)):
        result.update(candidate=candidate, note="Ipotesi di catalogo da confermare: il confronto geometrico non basta.")
    elif mode!="catalogo" and (suggestion:=landmarks.predict(raw)):
        result.update(suggestion=suggestion,note=suggestion["note"])
    return result


@app.post("/api/recognize", description=(
    "Analizza una foto o un fotogramma locale. Il campo facoltativo anchor contiene quattro "
    "punti {x,y} normalizzati (alto-sinistra in senso orario) intorno alle corrispondenze "
    "geometriche affidabili. Non è un contorno del bene né un tracciamento 3D. In modalità auto, "
    "candidate è una proposta opzionale di MobileNetV2 e non assegna il campo monument."
))
async def scan(request: Request, mode: Literal["auto","catalogo","ampio"]="auto"):
    if request.headers.get("content-type","").split(";")[0] not in {"image/jpeg","image/png","image/webp","application/octet-stream"}:
        raise HTTPException(415, "Carica una foto JPG, PNG o WebP.")
    buf = bytearray()
    async for piece in request.stream():
        if len(buf)+len(piece)>LIMIT:
            raise HTTPException(413, "La foto supera il limite di 8 MB.")
        buf.extend(piece)
    try:
        return await run_in_threadpool(recognize, bytes(buf),mode)
    except ValueError as ex:
        raise HTTPException(422,str(ex)) from ex


app.mount("/media", StaticFiles(directory=MEDIA), name="media")
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="web")
