import pytest
from backend import app,rag

@pytest.mark.parametrize('pid,question,doc',[
 ('monte','Chi commissionò il castello?','P2'),
 ('monte','Quanti lati ha il cortile?','P1'),
 ('basilica','Qual è lo stile architettonico?','P2'),
 ('pisa','Quanto misura in altezza?','P1'),
 ('william','Di cosa è fatto William?','P2'),
 ('monte','Quanto devo pagare per entrare?',None),
 ('monte','Descrivi il peso del castello',None),
])
def test_query(pid,question,doc):
    point=app.by_id[pid]
    docs=rag._rank(point,question,rag.passages(point))
    assert (docs[0].id if docs else None)==doc

@pytest.mark.parametrize('answer',[
 'Il castello è legato a Federico III di Svevia.',
 'Il castello non è legato a Federico II di Svevia.',
])
def test_unsupported_claim(answer):
    import json
    with pytest.raises(ValueError):
        rag._parse(json.dumps(dict(answer=answer,citations=['P2'])),rag.passages(app.by_id['monte']))

def test_proof():
    r=app.recognize((app.MEDIA/'monte.jpg').read_bytes(),'catalogo')
    proof=r['proof']
    assert 0<len(proof['points'])<=min(80,r['matches'])<=proof['pairs']
    assert all(0<=v<=1 for pt in proof['points'] for v in pt)
    assert 'proof' not in app.recognize((app.MEDIA/'bigben.jpg').read_bytes(),'catalogo')
