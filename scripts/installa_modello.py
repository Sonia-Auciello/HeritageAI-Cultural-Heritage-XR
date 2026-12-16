"""Scarica il modello ufficiale e controlla la versione tramite SHA-256 prima di usarlo."""
from pathlib import Path
from urllib.request import Request, urlopen
import hashlib
import shutil
import sys
import tarfile
import tempfile

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/".heritageai"/"landmarks-europe.tflite"
SHA="4a486cab99c1296a5fd73e70bd111046a3541e798555271299999e31002a17f5"
URL="https://www.kaggle.com/api/v1/models/google/landmarks/tfLite/classifier-europe-v1/1/download"
def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()
def main():
    if DEST.is_file() and digest(DEST)==SHA:
        print("Modello Europa già installato.")
        return
    DEST.parent.mkdir(exist_ok=True)
    print("Scarico Google Landmarks Europa (circa 42 MB): nessuna foto viene inviata.")
    with tempfile.TemporaryDirectory(dir=DEST.parent) as temp:
        t=Path(temp); bundle=t/"modello.tar.gz"; target=t/"verified.tflite"
        with urlopen(Request(URL,headers={"User-Agent":"HeritageAI/2.0"}),timeout=120) as fd:
            with bundle.open("wb") as file:
                total=0
                while data:=fd.read(1048576):
                    total+=len(data)
                    if total>57_000_000: raise ValueError("Archivio del modello troppo grande.")
                    file.write(data)
        with tarfile.open(bundle,"r:gz") as archive:
            model=archive.getmember("1.tflite")
            if not model.isfile() or not 1_000_000<model.size<57_000_000:
                raise ValueError("Struttura del modello imprevista.")
            with archive.extractfile(model) as src,target.open("wb") as out:
                shutil.copyfileobj(src,out)
        if digest(target)!=SHA:
            raise ValueError("Il controllo SHA-256 non corrisponde. Non userò il file.")
        target.replace(DEST)
    print("Modello Europa installato. Riavvia HeritageAI se già aperto.")
if __name__=="__main__":
    try: main()
    except (OSError,ValueError,KeyError,tarfile.TarError) as e:
        print(f"Installazione modello non riuscita: {e}",file=sys.stderr)
        sys.exit(1)
