"""Inferenza LiteRT locale. Output come ipotesi, non conferma di identità."""
import hashlib
import io
import os
import re
import threading
import zipfile
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
MODEL = Path(os.environ.get("HERITAGEAI_MODEL", ROOT/".heritageai"/"landmarks-europe.tflite"))
EUROPE_SHA = "4a486cab99c1296a5fd73e70bd111046a3541e798555271299999e31002a17f5"
LOCK = threading.Lock()
CLASSES = 99125


@lru_cache(maxsize=1)
def _load():
    if not MODEL.is_file():
        return None
    with MODEL.open("rb") as f:
        actual=hashlib.file_digest(f,"sha256").hexdigest()
    if actual != EUROPE_SHA:
        raise ValueError("Modello non corrispondente alla versione verificata.")
    from ai_edge_litert.interpreter import Interpreter
    with zipfile.ZipFile(MODEL) as z:
        labels=z.read("probability-labels-en.txt").decode("utf-8").splitlines()
    model=Interpreter(model_path=str(MODEL),num_threads=2)
    model.allocate_tensors()
    display=model.get_input_details()[0]
    output=model.get_output_details()[0]
    if tuple(display["shape"])!=(1,321,321,3) or len(labels)!=CLASSES or int(output["shape"][-1])!=CLASSES:
        raise ValueError("Formato del modello non riconosciuto.")
    return model,display["index"],output["index"],labels


def status():
    if not MODEL.is_file():
        return {"available":False,"classes":CLASSES,"region":"Europa","reason":"Modello non installato."}
    with LOCK:
        try:
            if _load() is None: return {"available":False,"classes":CLASSES,"region":"Europa","reason":"Modello non installato."}
        except (ImportError,RuntimeError,ValueError,OSError,zipfile.BadZipFile):
            return {"available":False,"classes":CLASSES,"region":"Europa","reason":"Runtime o modello non disponibile. Riavvia dopo l’installazione."}
    return {"available":True,"classes":CLASSES,"region":"Europa","reason":None}


def predict(raw):
    with LOCK:
        try:
            loaded=_load()
            if loaded is None:
                return None
            model,idx,out,labels=loaded
            with Image.open(io.BytesIO(raw)) as original:
                rgb=ImageOps.exif_transpose(original).convert("RGB").resize((321,321),Image.Resampling.BILINEAR)
                array=np.asarray(rgb,dtype=np.uint8)[None]
            model.set_tensor(idx,array)
            model.invoke()
            pred=model.get_tensor(out)[0]
            if not np.all(np.isfinite(pred)):
                return None
            # Multiple model classes can share the same displayed landmark name.
            idxs=np.argsort(pred)[-256:][::-1]
            ranked=[]; seen=set()
            for i in idxs:
                label=labels[int(i)].strip()
                key=re.sub(r"\W+"," ",label.casefold()).strip()
                if key and key not in seen:
                    seen.add(key); ranked.append((label,float(pred[i])))
                if len(ranked)==2:
                    break
            if len(ranked)<2:
                return None
            lead,second=ranked
            # These scores are independent, not calibrated probabilities.
            if lead[1] < .81 or lead[1]-second[1] < .075:
                return None
            name=re.sub(r"\s+"," ",lead[0])[:160]
            return {"name":name,"region":"Europa","method":"Google Landmarks Europa · LiteRT","note":"Ipotesi del modello, da verificare. Non identifica ogni bene e può sbagliare."}
        except (ImportError,RuntimeError,ValueError,OSError,zipfile.BadZipFile):
            return None
