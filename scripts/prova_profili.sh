#!/bin/sh
# Avvia due istanze locali su 8089 e 8090, con un database di prova effimero.
set -eu
cd "$(dirname "$0")/.."
py="${HERITAGE_PYTHON:-python}"
scratch="$(mktemp -d)"
export HERITAGEAI_DB="$scratch/fixture.sqlite3"
export HERITAGE_RAG_PORT="${HERITAGE_RAG_PORT:-11443}"
studio='' pilot=''
cleanup(){
 [ -z "$studio" ] || kill "$studio" 2>/dev/null || true
 [ -z "$pilot" ] || kill "$pilot" 2>/dev/null || true
 rm -f "$scratch/fixture.sqlite3" "$scratch/studio.log" "$scratch/pilot.log"
 rmdir "$scratch" 2>/dev/null || true
}
trap cleanup EXIT
HERITAGEAI_PROFILE=studio "$py" -m uvicorn backend.app:app --host 127.0.0.1 --port 8089 > "$scratch/studio.log" 2>&1 &
studio=$!
HERITAGEAI_PROFILE=pilot "$py" -m uvicorn backend.app:app --host 127.0.0.1 --port 8090 --no-access-log > "$scratch/pilot.log" 2>&1 &
pilot=$!
i=0
while ! curl -fsS http://127.0.0.1:8089/api/ready >/dev/null 2>&1 || ! curl -fsS http://127.0.0.1:8090/api/ready >/dev/null 2>&1; do
 i=$((i+1))
 if [ "$i" -ge 20 ]; then cat "$scratch/studio.log" "$scratch/pilot.log"; exit 1; fi
 sleep 1
done
# Crea la scheda effimera nello studio, usando un'immagine già pubblica.
HERITAGE_PRIVATE_ID=$("$py" - <<'PY'
import base64
import json
from pathlib import Path
from urllib.request import ProxyHandler, Request, build_opener

image = base64.b64encode(Path("frontend/public/media/onda.jpg").read_bytes()).decode()
body = json.dumps({
    "name": "Solo nello studio (prova interna)", "city": "Laboratorio QA",
    "kind": "Opera d’arte", "description": "Scheda temporanea di collaudo, esclusa dalla visita.",
    "images": [image],
}).encode()
request = Request("http://127.0.0.1:8089/api/catalog", data=body, headers={"Content-Type": "application/json"})
with build_opener(ProxyHandler({})).open(request, timeout=15) as result:
    print(json.load(result)["id"])
PY
)
export HERITAGE_PRIVATE_ID
node scripts/verifica_pilota.cjs
