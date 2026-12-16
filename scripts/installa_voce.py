"""Installa il modello Vosk italiano ufficiale dopo verifica SHA-256."""
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import argparse
import hashlib
import shutil
import stat
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = "vosk-model-small-it-0.22"
URL = f"https://alphacephei.com/vosk/models/{NAME}.zip"
SHA = "9ec65e75861d1c6c2e457cccd932705340dcdf233f5b239f00733b4de0bf3267"
SIZE = 49_665_141
DEST = ROOT / ".heritageai" / NAME

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archivio", type=Path, help="Usa una copia scaricata dell’archivio ufficiale.")
    options = parser.parse_args()
    if DEST.exists():
        if (DEST / "am" / "final.mdl").is_file() and (DEST / "conf" / "model.conf").is_file():
            print("Modello già presente.")
            return
        raise SystemExit("Cartella esistente non completa. Spostala prima di riprovare.")
    DEST.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix="voce-",dir=DEST.parent) as tmp:
        base=Path(tmp)
        payload=base/"model.zip"
        h=hashlib.sha256()
        n=0
        source=options.archivio.open("rb") if options.archivio else urlopen(URL,timeout=45)
        with source as online, payload.open("wb") as target:
            for part in iter(lambda: online.read(1024*1024),b""):
                n+=len(part)
                if n>SIZE:raise SystemExit("Archivio più grande del previsto.")
                h.update(part);target.write(part)
        if n!=SIZE or h.hexdigest()!=SHA:
            raise SystemExit("Dimensione o SHA-256 non corrispondenti: modello non installato.")
        with zipfile.ZipFile(payload) as z:
            files=z.infolist()
            if len(files)>100 or sum(f.file_size for f in files)>120_000_000:
                raise SystemExit("Archivio oltre i limiti attesi.")
            for f in files:
                p=PurePosixPath(f.filename)
                if p.parts[0]!=NAME or ".." in p.parts or "\\" in f.filename or stat.S_ISLNK(f.external_attr >> 16):
                    raise SystemExit("Percorso nell’archivio non consentito.")
                dst=base.joinpath(*p.parts)
                if f.is_dir():dst.mkdir(parents=True,exist_ok=True)
                else:
                    dst.parent.mkdir(parents=True,exist_ok=True)
                    with z.open(f) as src,dst.open("xb") as out:shutil.copyfileobj(src,out)
        (base/NAME).rename(DEST)
    print("Modello vocale italiano installato correttamente.")

if __name__=="__main__":
    main()
