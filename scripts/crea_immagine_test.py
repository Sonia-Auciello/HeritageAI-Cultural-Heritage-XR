"""Crea un'immagine sintetica, non appartenente al catalogo."""
import random
import sys
from pathlib import Path
from PIL import Image, ImageDraw

def make(path):
    rng=random.Random(631)
    im=Image.new("RGB",(680,450),"#f3d9ae")
    d=ImageDraw.Draw(im)
    for _ in range(165):
        x,y,n=rng.randrange(650),rng.randrange(420),rng.randrange(6,29)
        d.ellipse((x,y,x+n,y+n),fill=tuple(rng.randrange(20,235) for a in range(3)),outline="#281a25",width=2)
        d.line((x,y,x+n,y+n//2),fill="#f7eedc",width=2)
    im.save(Path(path),"PNG")

if __name__=="__main__":
    make(sys.argv[1] if len(sys.argv)>1 else "reperto_test.png")
