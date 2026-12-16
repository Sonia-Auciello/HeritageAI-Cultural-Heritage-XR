import base64
from io import BytesIO

import numpy as np
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

from backend.tessitura import CLASSES, MATERIALS, descriptor, infer_image, infer_sequence, model, neural_models, protocol, router, synthetic

app=FastAPI()
app.include_router(router)
api=TestClient(app)

def example(pattern,material="lino"):
    r=api.get(f"/api/tessitura/esempi/{pattern}",params={"materiale":material})
    assert r.status_code==200 and r.headers["content-type"]=="image/png"
    return r.content

def prediction(image,sequence,material="lino"):
    r=api.post("/api/tessitura/analisi",json={
        "image_b64":base64.b64encode(image).decode(),"sequence":sequence,"material":material})
    return r

def test_classificatore_addestrato_e_test_sintetici_disgiunti():
    assert model() is model()
    assert set(model())==set(CLASSES)
    for k in CLASSES:
        for m in MATERIALS:
            for seed in range(9000,9025):
                assert infer_image(synthetic(k,m,seed))["label"]==k

def test_percorso_demo_due_intrecci_due_materiali():
    for k in CLASSES:
        for m in MATERIALS:
            t=prediction(example(k,m),protocol(k),m)
            assert t.status_code==200
            p=t.json()
            assert p["state"]=="identified" and p["pattern"]==k
            assert p["image"]["label"]==k and p["sequence"]["label"]==k
            assert p["image"]["cnn"]["label"]==k and p["sequence"]["rnn"]["label"]==k
            assert p["material"]=={"declared":m,"inferred":False}

def test_immagine_ricompressa_sequenza_parziale():
    img=Image.open(BytesIO(example("tela")))
    b=BytesIO();img.resize((192,192)).save(b,"JPEG",quality=75)
    p=prediction(b.getvalue(),protocol("tela")[:6],"non_indicato").json()
    assert p["state"]=="identified"

def test_disaccordo_o_immagine_sconosciuta_o_sequenza_sconosciuta():
    mismatch=prediction(example("tela"),protocol("saia")).json()
    assert mismatch["state"]=="abstain" and mismatch["reason"]=="disaccordo"
    noise=np.random.default_rng(42).integers(0,255,(216,216,3),dtype=np.uint8)
    b=BytesIO();Image.fromarray(noise).save(b,"PNG")
    unknown=prediction(b.getvalue(),protocol("tela")).json()
    assert unknown["state"]=="abstain" and unknown["image"]["label"] is None
    assert infer_sequence("000000")["label"] is None
    both=prediction(example("tela"),"000000").json()
    assert both["state"]=="abstain" and both["sequence"]["label"] is None

def test_requisiti_file_e_altri_parametri():
    assert prediction(b"corrotto-molti-caratteri",protocol("tela")).status_code==422
    assert prediction(example("tela"),"100101x").status_code==422
    img=Image.new("RGB",(215,190));b=BytesIO();img.save(b,"PNG")
    assert prediction(b.getvalue(), protocol("tela")).status_code==422
    assert api.get("/api/tessitura/esempi/casuale").status_code==422


def test_addestramento_e_predizione_neurale():
    cnn,rnn=neural_models()
    assert cnn.loss < .10 and rnn.loss < .50
    for k in CLASSES:
        for m in MATERIALS:
            for seed in range(9000,9025):
                features,_=descriptor(synthetic(k,m,seed))
                assert cnn.predict(features)["label"]==k
        for n in range(6,37):
            assert rnn.predict(protocol(k)[:n])["label"]==k
