import json
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError

from fastapi.testclient import TestClient
import pytest

from backend.rag import Ask, LocalModel, _parse, _rank, passages, respond

DATA = json.loads((Path(__file__).parents[1] / "data/catalogo.json").read_text(encoding="utf-8"))
MONTE = next(p for p in DATA if p["id"] == "monte")
QUESTION = Ask(monument="monte", question="Perché ha una forma ottagonale?")

class TestModel:
    __test__ = False
    model = "finto-solo-test"
    calls = 0
    payload = None

    def __init__(self,result=None):
        self.result = result or {"answer":"La pianta, il cortile e le otto torri riprendono l’ottagono.", "citations":["P1"]}

    def complete(self,payload):
        self.calls += 1
        self.payload = payload
        if isinstance(self.result,Exception):
            raise self.result
        return json.dumps(self.result)

def test_retrieval_per_domanda_seleziona_sottoinsieme_con_fonti():
    docs = passages(MONTE)
    assert len(docs) >= 5
    assert [p.id for p in _rank(MONTE,QUESTION.question,docs)] == ["P1"]
    assert _rank(MONTE,"Chi costruì Castel del Monte?",docs)[0].id=="P2"
    assert _rank(MONTE,"Quante torri ha?",docs)[0].id=="P1"

def test_generazione_valida_cita_solo_estratti_consegnati():
    model=TestModel()
    result=respond(MONTE,QUESTION,model)
    assert result.state=="generated" and result.model==model.model
    assert model.payload["estratti"]==[{"id":"P1","contenuto":passages(MONTE)[0].text}]
    assert result.citations[0].name=="UNESCO World Heritage Centre"
    assert result.citations[0].url=="https://whc.unesco.org/en/list/398/"
    assert "ottagono" in result.citations[0].excerpt

@pytest.mark.parametrize("out",[
    {"answer":"L’ottagono è ripreso dalla pianta e dal cortile.", "citations":["P404"]},
    {"answer":"La pianta e il cortile hanno 91 torri.", "citations":["P1"]},
    {"answer":"La pianta e il cortile riprendono l’ottagono. https://altro.invalid/", "citations":["P1"]},
    {"answer":"La sala ha dimensioni gigantesche e finestre aperte.", "citations":["P1"]},
    {"answer":"La pianta riprende l’ottagono.", "citations":["P1","P1"]},
    {"answer":"La pianta riprende l’ottagono.","citations":[{"id":"P1"}]},
])
def test_output_non_verificabile_degrada_a_estratto(out):
    result=respond(MONTE,QUESTION,TestModel(out))
    assert result.state=="extractive" and result.reason=="output_non_verificabile"
    assert result.answer==passages(MONTE)[0].text and result.model is None

def test_servizio_non_disponibile_estratto():
    result=respond(MONTE,QUESTION,TestModel(URLError("offline")))
    assert result.state=="extractive" and result.reason=="modello_non_disponibile"
    assert result.answer==passages(MONTE)[0].text

def test_astensione_esplicita_modello_non_inventa():
    result=respond(MONTE,QUESTION,TestModel({"answer":"","citations":[]}))
    assert result.state=="abstain" and result.model is None and not result.citations

@pytest.mark.parametrize("question",["A che ora è aperto il castello?","Caratteristiche del pianeta Marte?","Di quale colore era la porta?", "Quanto costa il biglietto UNESCO?"])
def test_nessuna_evidenza_oppure_dati_correnti_non_chiama_llm(question):
    model=TestModel()
    result=respond(MONTE,Ask(monument="monte",question=question),model)
    assert result.state=="abstain" and model.calls==0 and not result.citations

def test_catalogo_personale_indicizza_solo_con_fonte_https():
    point={"id":"p1","name":"Statua", "story":"La stele in arenaria ha un’iscrizione votiva.",
           "source":{"name":"Museo locale","url":"https://museum.example/stele"}}
    q=Ask(monument="p1",question="Di quale materiale è la stele in arenaria?")
    model=TestModel(URLError("offline"))
    # Se il tipo documento non specifica il materiale, non consente una deduzione.
    assert respond(point,q,model).state=="abstain"
    q=Ask(monument="p1",question="Descrivi")
    assert respond(point,q,model).state=="extractive"
    assert respond({**point,"source":{"name":"X","url":"http://x.test/"}},q,model).state=="abstain"

def test_configurazione_http_diretta_solo_loopback(monkeypatch):
    monkeypatch.setenv("HERITAGE_RAG_PORT","7777")
    monkeypatch.setenv("HTTP_PROXY","http://proxy.test:9999")
    model=LocalModel()
    with patch.object(model.opener,"open",side_effect=URLError("offline")) as open_spy:
        assert not model.available()
        assert open_spy.call_args.args[0].full_url=="http://127.0.0.1:7777/v1/models"

def test_endpoints_integrati():
    from backend.app import app
    api=TestClient(app)
    with patch("backend.rag.LocalModel.available",return_value=False):
        assert api.get("/api/rag/status").json()["mode"]=="extractive"
    with patch("backend.rag.LocalModel.complete",side_effect=URLError("offline")):
        r=api.post("/api/rag/ask",json={"monument":"monte","question":QUESTION.question})
        assert r.status_code==200 and r.json()["state"]=="extractive"
    assert api.post("/api/rag/ask",json={"monument":"inesistente","question":QUESTION.question}).status_code==404
    assert api.post("/api/rag/ask",json={"monument":"monte","question":"x"*421}).status_code==422
    foreign=api.post("/api/rag/ask",json={"monument":"monte","question":"Quando arrivarono le reliquie alla Basilica di San Nicola?"})
    assert foreign.status_code==200 and foreign.json()["reason"]=="fuori_bene"

@pytest.mark.parametrize("point",[p for p in DATA if p.get("facts")],ids=lambda p:p["id"])
def test_suggerimenti_del_catalogo_recuperano_le_fonti(point):
    for fact in point["facts"]:
        candidates=_rank(point,fact["question"],passages(point))
        assert candidates and candidates[0].url==point["source"]["url"]

@pytest.mark.parametrize(("point_id","question","expected"),[
    ("william","Quale materiale è stato usato per William?","faïence"),
    ("onda","Chi ha realizzato questa stampa?","Katsushika Hokusai"),
])
def test_parafrasi_materiale_e_autore(point_id,question,expected):
    point=next(p for p in DATA if p["id"]==point_id)
    fallback=respond(point,Ask(monument=point_id,question=question),TestModel(URLError("offline")))
    assert fallback.state=="extractive" and expected in fallback.answer
    assert fallback.citations[0].url==point["source"]["url"]

@pytest.mark.parametrize(("point_id","question"),[
    ("william","Di quale materiale era il vestito della famiglia?"),
    ("onda","Chi ha realizzato la cornice della stampa?"),
])
def test_parafrasi_non_estende_la_copertura_delle_fonti(point_id,question):
    point=next(p for p in DATA if p["id"]==point_id)
    model=TestModel()
    result=respond(point,Ask(monument=point_id,question=question),model)
    assert result.state=="abstain" and model.calls==0

def test_rag_trascrizione_spontanea_committente():
    docs = _rank(MONTE, "chi ha fatto costruire castel del monte", passages(MONTE))
    assert docs and docs[0].id == "P2"
