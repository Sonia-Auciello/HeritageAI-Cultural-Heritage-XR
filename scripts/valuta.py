"""Confronto locale ripetibile. Uso: python scripts/valuta.py [cartella_foto]."""
import sys, os, json, hashlib, io, statistics, time
from pathlib import Path
from collections import Counter
from html import escape
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
os.environ['HERITAGEAI_PROFILE']='pilot'
from backend import app,percorso
from PIL import Image,ImageEnhance

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def samples(folder):
    refs={digest(raw) for _,raw in percorso._reference_images()}
    if folder:
        seen=set()
        for file in sorted(folder.glob('*/*')):
            if file.suffix.lower() not in {'.jpg','.jpeg','.png','.webp'}: continue
            label=file.parent.name
            if label not in {*app.by_id,'altro'}: raise ValueError(f'Classe sconosciuta: {label}')
            if file.stat().st_size>app.LIMIT: raise ValueError(f'File troppo grande: {file.name}')
            raw=file.read_bytes()
            key=digest(raw)
            if key in seen or key in refs: raise ValueError(f'Duplicato o riferimento: {file.name}')
            seen.add(key)
            yield 'Set esterno',label,raw
        if not seen: raise ValueError('Nessuna immagine nelle sottocartelle')
        return
    for p in app.catalog:
        with Image.open(app.MEDIA/Path(p['photo']['src']).name) as im:
            w,h=im.size
            for name,img in [('Ritaglio centrale',im.crop((w//6,h//6,w-w//6,h-h//6))),
                             ('Luce ridotta',ImageEnhance.Brightness(im).enhance(.48)),
                             ('Rotazione 18°',im.rotate(18,resample=Image.Resampling.BICUBIC))]:
                out=io.BytesIO()
                img.convert('RGB').save(out,'JPEG',quality=72)
                yield name,p['id'],out.getvalue()
    for name,label in [('caso42-william','william'),('bigben','altro'),('yolo-astronauta','altro')]:
        raw=(app.MEDIA/(name+'.jpg')).read_bytes()
        assert digest(raw) not in refs
        yield 'Vista esclusa' if label!='altro' else 'Fuori catalogo',label,raw

def run(folder):
    rows=[]
    enabled=percorso.status().available
    for group,label,raw in samples(folder):
        start=time.perf_counter()
        r=app.recognize(raw,'catalogo')
        ms=round(1000*(time.perf_counter()-start))
        deep=percorso.suggest_embedding(raw) if enabled else None
        rows.append(dict(group=group,label=label,sha256=digest(raw),sift=r['monument'] or 'altro',
                         ms=ms,cnn=(deep or {}).get('id','altro') if enabled else None,
                         similarity=(deep or {}).get('similarity')))
    return rows

def report(rows):
    def name(v):
        return escape(app.by_id[v]['name']) if v in app.by_id else ('Astensione' if v else 'Disattivata')
    out=['''<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>HeritageAI · Prove visive</title><style>
body{background:#f6f5ee;color:#153e35;font:16px/1.5 system-ui;margin:5% auto;padding:0 5%;max-width:1070px}
header{background:#133e34;color:#fff9e9;padding:5%;border-radius:16px}h1,h2{font:normal clamp(27px,4vw,47px) Georgia;margin:.4em 0}
h2{font-size:28px;margin-top:1.6em}small{color:#ebc58b;letter-spacing:2px}div{overflow:auto}table{border-collapse:collapse;width:100%;background:white}
td,th{text-align:left;padding:.8em;border-bottom:1px solid #d5ded5}th{background:#dce7dc}td.bad{background:#fae3d2;color:#843c20}
</style><header><small>HERITAGEAI / 8.2</small><h1>Quando la foto cambia</h1>
Il confronto geometrico può identificare un bene. MobileNetV2 propone una scheda da confermare. Qui i due metodi lavorano separatamente sulla stessa foto.</header>
<p>Ritaglio, luce e rotazione derivano dalle foto indicizzate. Misurano la robustezza a modifiche controllate. La vista esclusa di William è una singola prova. I campioni esterni richiedono un controllo manuale della provenienza.</p>
<p>Il conteggio registra le identità corrette per i beni presenti e le astensioni corrette per quelli estranei. Le celle arancioni indicano uno scarto dal risultato atteso. I tempi riguardano il solo confronto geometrico, compreso il primo avvio.</p>''']
    for group in dict.fromkeys(r['group'] for r in rows):
        sub=[r for r in rows if r['group']==group]
        def score(k):
            if sub[0][k] is None: return 'disattivata'
            return f"{sum(r[k]==r['label'] for r in sub)} su {len(sub)}"
        out.append(f'<h2>{group}</h2><p>SIFT e RANSAC · {score("sift")} &nbsp; / &nbsp; MobileNetV2 · {score("cnn")} &nbsp; / &nbsp; Mediana SIFT · {statistics.median(r["ms"] for r in sub):g} ms</p><div><table><tr><th>Atteso</th><th>SIFT</th><th>MobileNetV2</th><th>Similarità</th></tr>')
        for r in sub:
            out.append('<tr><td>'+('Fuori catalogo' if r['label']=='altro' else name(r['label']))+'</td>')
            for k in ['sift','cnn']:
                cls='bad' if r[k] and r[k]!=r['label'] else 'ok'
                out.append(f'<td class="{cls}">{name(r[k])}</td>')
            out.append(f'<td>{r["similarity"] or "—"}</td></tr>')
        out.append('</table></div>')
    return ''.join(out)+'<p>La similarità del coseno non è una probabilità. Non si può stimare l’affidabilità generale da questo campione.</p></html>'

if __name__=='__main__':
    rows=run(Path(sys.argv[1]) if len(sys.argv)>1 else None)
    destination=ROOT/'.heritageai'
    destination.mkdir(exist_ok=True)
    (destination/'prove.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
    (destination/'prove.html').write_text(report(rows),encoding='utf8')
    print(destination/'prove.html')
