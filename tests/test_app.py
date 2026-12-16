"""Verifiche riproducibili di API, ricerca documentale e riconoscimento su repertorio."""
import io
import base64
import random
import tempfile
from pathlib import Path
import unittest
from PIL import Image, ImageDraw, ImageEnhance
from fastapi.testclient import TestClient
from backend.app import app, catalog, MEDIA, LIMIT
from backend import library_db, landmarks

class HeritageTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.original_db=library_db.DB
        library_db.DB=Path(self.temp.name)/"catalog.sqlite3"
        self.api = TestClient(app)
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(setattr,library_db,"DB",self.original_db)

    def image_for_test(self, seed):
        r=random.Random(seed)
        img=Image.new("RGB",(620,440),"#f3d9ae")
        draw=ImageDraw.Draw(img)
        for _ in range(165):
            x,y=r.randrange(590),r.randrange(410)
            n=r.randrange(6,29)
            color=tuple(r.randrange(20,235) for k in range(3))
            draw.ellipse((x,y,x+n,y+n),fill=color,outline="#281a25",width=2)
            draw.line((x,y,x+n,y+n//2),fill="#f7eedc",width=2)
        out=io.BytesIO();img.save(out,"PNG")
        return out.getvalue()

    def personal_data(self):
        image=self.image_for_test(17)
        image2=self.image_for_test(53)
        return image,image2,{"name":"Reperto Test Sintetico","city":"Laboratorio","kind":"Reperto",
          "description":"Un reperto sintetico di prova creato per controllare il catalogo locale.",
          "source_name":"Catalogo di test","source_url":"https://example.test/scheda",
          "images":[base64.b64encode(x).decode() for x in (image,image2)]}

    def test_add_persist_recognize_and_remove_personal_item(self):
        img,reference2,data=self.personal_data()
        once=self.api.post("/api/recognize?mode=catalogo",content=img,headers={"content-type":"image/png"})
        self.assertIsNone(once.json()["monument"])
        new=self.api.post("/api/catalog",json=data)
        self.assertEqual(new.status_code,201,new.text)
        item=new.json(); pid=item["id"]
        self.assertEqual(item["referencesCount"],2)
        self.assertTrue(library_db.DB.is_file())
        fresh=TestClient(app)
        for reference in (img,reference2):
            match=fresh.post("/api/recognize?mode=catalogo",content=reference,headers={"content-type":"image/png"}).json()
            self.assertEqual(match["monument"],pid)
        self.assertEqual(fresh.get(item["photo"]["src"]).status_code,200)
        found=fresh.post("/api/guide",json={"monument":pid,"question":"Che cosa dice la scheda?"}).json()
        self.assertEqual(found["source"]["url"],"https://example.test/scheda")
        self.assertEqual(fresh.delete("/api/catalog/"+pid).status_code,204)
        self.assertEqual(fresh.get(item["photo"]["src"]).status_code,404)
        self.assertIsNone(fresh.post("/api/recognize?mode=catalogo",content=img,headers={"content-type":"image/png"}).json()["monument"])

    def test_reject_unsafe_source_or_invalid_reference(self):
        _,_,data=self.personal_data()
        data["source_url"]="javascript:alert(1)"
        self.assertEqual(self.api.post("/api/catalog",json=data).status_code,422)
        data["source_url"]="https://example.test"
        data["images"]=["not base 64"]
        self.assertEqual(self.api.post("/api/catalog",json=data).status_code,422)

    def test_extended_model_on_photo_outside_catalog(self):
        state=self.api.get("/api/landmarks").json()
        self.assertEqual(state["classes"],99125)
        if not state["available"]: self.skipTest("Il modello Europa va installato separatamente per il test.")
        photo=(MEDIA/"bigben.jpg").read_bytes()
        reply=self.api.post("/api/recognize?mode=ampio",content=photo,headers={"content-type":"image/jpeg"}).json()
        self.assertIsNone(reply["monument"])
        self.assertEqual(reply["suggestion"]["name"],"Big Ben")
        blank=self.api.post("/api/recognize?mode=ampio",content=self.image_for_test(33),headers={"content-type":"image/png"}).json()
        self.assertNotIn("suggestion",blank)

    def test_catalogue_and_build(self):
        self.assertEqual(self.api.get('/api/health').json(), {'status':'ok'})
        self.assertEqual(len(self.api.get('/api/monuments').json()), 8)
        self.assertEqual(self.api.get('/').status_code, 200)
        self.assertEqual(self.api.get('/media/castel-del-monte.glb').content[:4], b'glTF')

    def test_reference_photos_and_altered_sample(self):
        for p in catalog:
            with self.subTest(p=p['id']):
                original = MEDIA / p['photo']['src'].split('/')[-1]
                answer = self.api.post('/api/recognize',content=original.read_bytes(),headers={'content-type':'image/jpeg'})
                self.assertEqual(answer.status_code,200)
                self.assertEqual(answer.json()['monument'],p['id'])
        img=Image.open(MEDIA/'monte.jpg').convert('RGB')
        w,h=img.size
        img=ImageEnhance.Contrast(img.crop((int(w*.13),int(h*.15),int(w*.88),int(h*.88)))).enhance(1.25)
        img.thumbnail((800,800))
        out=io.BytesIO();img.save(out,'JPEG',quality=71)
        r=self.api.post('/api/recognize',content=out.getvalue(),headers={'content-type':'image/jpeg'})
        self.assertEqual(r.json()['monument'],'monte')

    def test_unknown_and_invalid(self):
        pic=Image.new('RGB',(480,400),'#cec7a8')
        d=ImageDraw.Draw(pic)
        for i in range(12):
            d.ellipse((i*33,35+i*12,i*33+29,66+i*12),fill='#426d61')
        buf=io.BytesIO();pic.save(buf,'PNG')
        r=self.api.post('/api/recognize',content=buf.getvalue(),headers={'content-type':'image/png'})
        self.assertIsNone(r.json()['monument'])
        self.assertEqual(self.api.post('/api/recognize',content=b'dati',headers={'content-type':'image/jpeg'}).status_code,422)
        self.assertEqual(self.api.post('/api/recognize',content=b'x'*(LIMIT+1),headers={'content-type':'image/png'}).status_code,413)
        self.assertEqual(self.api.post('/api/recognize',content=b'x',headers={'content-type':'text/plain'}).status_code,415)

    def test_document_guide_all_seeded_questions(self):
        for p in catalog:
            for d in p['facts']:
                with self.subTest(question=d['question']):
                    r=self.api.post('/api/guide',json={'monument':p['id'],'question':d['question']}).json()
                    self.assertTrue(r['found'])
                    self.assertEqual(r['answer'],d['answer'])
                    self.assertEqual(r['source']['url'],p['source']['url'])

    def test_document_guide_abstains_and_does_not_invent_hours(self):
        for q in ('Che giorno ero nata?','Quanto costano i biglietti?'):
            with self.subTest(question=q):
                r=self.api.post('/api/guide',json={'monument':'monte','question':q}).json()
                self.assertFalse(r['found'])

    def test_route_respects_areas_and_budget(self):
        r=self.api.post('/api/itinerary',json={'minutes':90,'interest':'tutti','area':'bari'}).json()
        self.assertEqual(r['stops'],['basilica','svevo'])
        self.assertEqual(r['minutes'],80)
        r=self.api.post('/api/itinerary',json={'minutes':30,'interest':'arte','area':'tutte'}).json()
        self.assertEqual(r['stops'],[])
        r=self.api.post('/api/itinerary',json={'minutes':180,'interest':'architettura','area':'tutte'}).json()
        self.assertLessEqual(len({p['city'] for p in catalog if p['id'] in r['stops']}),1)

if __name__ == '__main__':
    unittest.main()
