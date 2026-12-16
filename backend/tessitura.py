"""Caso 4.3: fusione fra immagine di campione, sequenza di incroci e contesto dichiarato."""
from __future__ import annotations

import base64
import binascii
from functools import lru_cache
from io import BytesIO
from typing import Literal

import cv2
import numpy as np

from .tessitura_neurale import train_cnn, train_rnn
from fastapi import APIRouter, HTTPException, Response
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter(prefix="/api/tessitura", tags=["Caso 4.3 · Tessitura"])
N = 6
SIZE = 216
CLASSES = ("tela", "saia")
MATERIALS = ("lino", "lana")
WARP = np.asarray((81, 162, 107), dtype=float)  # RGB verde
WEFT = np.asarray((209, 137, 74), dtype=float)  # RGB ocra

def protocol(kind: str) -> str:
    return "".join(
        "1" if (r+c)%2==0 else "0" for r in range(N) for c in range(N)
    ) if kind == "tela" else "".join(
        "1" if (c-r)%3!=2 else "0" for r in range(N) for c in range(N)
    )

def synthetic(kind: str, material: str, seed: int) -> np.ndarray:
    """Campione RGB originale: trama ocra, ordito verde; rendering riproducibile."""
    rng=np.random.default_rng(seed)
    color=np.array((34,47,38),dtype=float)+rng.normal(0,2,3)
    img=np.full((SIZE,SIZE,3),0,dtype=np.uint8);img[:]=np.uint8(color)
    contrast=rng.uniform(.85,1.12)
    warp=np.clip(WARP*contrast+rng.normal(0,6,3),0,255).astype(int).tolist()
    weft=np.clip(WEFT*contrast+rng.normal(0,8,3),0,255).astype(int).tolist()
    light=lambda rgb:[min(255,x+21) for x in rgb]
    dark=lambda rgb:[max(0,x-23) for x in rgb]
    base=np.array([33,63,93,123,153,183])
    dx,dy=rng.integers(-3,4,2)
    xs=base+dx;ys=base+dy
    w=(13 if material=="lana" else 9)+int(rng.integers(-1,2))
    dr=rng.integers(-1,2,N)
    for c,x in enumerate(xs):
        pos=(int(x),9)
        cv2.line(img,pos,(int(x),207),dark(warp),w+3,cv2.LINE_AA)
        cv2.line(img,pos,(int(x),207),warp,w,cv2.LINE_AA)
        cv2.line(img,(int(x)-2,10),(int(x)-2,205),light(warp),1,cv2.LINE_AA)
    for r,y in enumerate(ys):
        cv2.line(img,(9,int(y)),(207,int(y)),dark(weft),w+3,cv2.LINE_AA)
        cv2.line(img,(9,int(y)),(207,int(y)),weft,w,cv2.LINE_AA)
        for t in ([-3,0,3] if material=="lana" else [-2,1]):
            cv2.line(img,(10,int(y)+t),(205,int(y)+t),light(weft),1,cv2.LINE_AA)
    for i,above in enumerate(protocol(kind)):
        if above=="1":
            continue
        r,c=divmod(i,N); x,y=int(xs[c]),int(ys[r])
        cv2.line(img,(x,y-w),(x,y+w),dark(warp),w+2,cv2.LINE_AA)
        cv2.line(img,(x,y-w),(x,y+w),warp,w,cv2.LINE_AA)
        cv2.line(img,(x-2,y-w),(x-2,y+w),light(warp),1,cv2.LINE_AA)
    if rng.random()>.45:
        matrix=cv2.getRotationMatrix2D((SIZE/2,SIZE/2),float(rng.uniform(-1.6,1.6)),float(rng.uniform(.975,1.025)))
        img=cv2.warpAffine(img,matrix,(SIZE,SIZE),borderMode=cv2.BORDER_REPLICATE)
    noise=rng.normal(0,2.4 if material=="lino" else 4,img.shape[:2])[...,None]
    return np.clip(img+noise,0,255).astype(np.uint8)

def descriptor(img: np.ndarray) -> tuple[np.ndarray,float]:
    arr=cv2.resize(img,(SIZE,SIZE),interpolation=cv2.INTER_AREA).astype(float)
    obs=[]
    support=[]
    for y in (33,63,93,123,153,183):
        for x in (33,63,93,123,153,183):
            patch=arr[y-4:y+5,x-4:x+5]
            red,green,blue=patch.transpose(2,0,1)
            g=(green-red>23)&(green-blue>19)&(green>95)
            o=(red-green>26)&(green-blue>25)&(red>125)
            evidence=float(g.mean()+o.mean())
            support.append(evidence)
            obs.append(float(o.mean()-g.mean()))
    return np.asarray(obs),float(np.mean(support))

@lru_cache(maxsize=1)
def _training_vectors():
    return {
        kind:np.asarray([descriptor(synthetic(kind,MATERIALS[j%2],1000+i*100+j))[0] for j in range(64)])
        for i,kind in enumerate(CLASSES)
    }

@lru_cache(maxsize=1)
def model():
    """Centroidi addestrati sui descrittori di 128 immagini distinte."""
    return {k:np.mean(vectors,axis=0) for k,vectors in _training_vectors().items()}

@lru_cache(maxsize=1)
def neural_models():
    data=_training_vectors()
    return train_cnn(np.concatenate([data[k] for k in CLASSES]),np.repeat(range(len(CLASSES)),64)), train_rnn([protocol(k) for k in CLASSES])

def infer_image(array: np.ndarray) -> dict:
    vec,support=descriptor(array)
    distances={k:float(np.mean((vec-c)**2)) for k,c in model().items()}
    first,second=sorted(distances,key=distances.get)
    margin=distances[second]-distances[first]
    label=first if support>=.68 and distances[first]<=.29 and margin>=.39 else None
    return {"label":label,"coverage":round(support,3),"distance":round(distances[first],3),
            "margin":round(margin,3),"distances":{k:round(v,3) for k,v in distances.items()}}

def infer_sequence(raw: str) -> dict:
    distances={k:sum(a!=b for a,b in zip(raw,protocol(k))) for k in CLASSES}
    first,second=sorted(distances,key=distances.get)
    # Minimum una riga e differenza di almeno due incroci dall'altra ipotesi.
    label=first if len(raw)>=6 and distances[first] <= len(raw)//9 and distances[second]-distances[first]>=2 else None
    return {"label":label,"length":len(raw),"errors":distances,"start":"riga_1_filo_1"}

class Input(BaseModel):
    model_config=ConfigDict(extra="forbid")
    image_b64: str = Field(min_length=12,max_length=2_800_000)
    sequence: str = Field(min_length=6,max_length=36,pattern="^[01]+$")
    material: Literal["lino","lana","non_indicato"]="non_indicato"

def _decode(value: str) -> np.ndarray:
    try:
        raw=base64.b64decode(value,validate=True)
        if len(raw)>2_000_000:
            raise HTTPException(413,"Immagine troppo grande: massimo 2 MB.")
        with Image.open(BytesIO(raw)) as im:
            if im.format not in {"JPEG","PNG","WEBP"}:
                raise ValueError
            w,h=im.size
            if min(w,h)<90 or max(w,h)>2400:
                raise HTTPException(422,"Il lato dell’immagine deve essere compreso tra 90 e 2400 pixel.")
            if not .90<=w/h<=1.10:
                raise HTTPException(422,"Ritaglia il campione in un quadrato centrato.")
            return np.asarray(im.convert("RGB"))
    except (ValueError,binascii.Error,UnidentifiedImageError,OSError,Image.DecompressionBombError):
        raise HTTPException(422,"Carica un’immagine JPEG, PNG o WebP valida.") from None

@router.get("/esempi/{pattern}")
def sample(pattern: Literal["tela","saia"], materiale: Literal["lino","lana"]="lino"):
    seed=9137 if pattern=="tela" else 9161
    img=synthetic(pattern,materiale,seed+(1 if materiale=="lana" else 0))
    buffer=BytesIO();Image.fromarray(img).save(buffer,format="PNG")
    return Response(buffer.getvalue(),media_type="image/png",headers={"Cache-Control":"public,max-age=3600"})

@router.post("/analisi")
def analyze(req: Input):
    pixels=_decode(req.image_b64)
    image=infer_image(pixels)
    seq=infer_sequence(req.sequence)
    cnn,rnn=neural_models()
    image["cnn"]=cnn.predict(descriptor(pixels)[0]) if image["label"] else {"label":None,"score":None}
    seq["rnn"]=rnn.predict(req.sequence)
    label=image["label"]
    matching=bool(label and label==seq["label"])
    agreed=bool(matching and image["cnn"]["label"]==seq["rnn"]["label"]==label)
    reason=("concordanza" if agreed else "modelli_discordanti" if matching else
            "disaccordo" if label and seq["label"] else "evidenza_insufficiente")
    return {"state":"identified" if agreed else "abstain","pattern":label if agreed else None,"reason":reason,
            "image":image,"sequence":seq,"material":{"declared":req.material,"inferred":False},
            "training":{"name":"CNN sui descrittori 2D degli incroci e RNN di Elman sui prefissi binari",
                        "synthetic_images":128,"synthetic_sequences":310,
                        "classes":list(CLASSES),"no_real_photo_benchmark":True}}
