/* Chromium + FastAPI reali. Con EXPECT_RAG_FALLBACK=1 prova l'app senza LLM. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const host=process.env.HERITAGE_URL||'http://127.0.0.1:8000';
if(!['127.0.0.1','localhost','[::1]'].includes(new URL(host).hostname))throw Error('Usa un server locale di prova.');
const dir=process.env.HERITAGE_SHOTS;
const fallback=process.env.EXPECT_RAG_FALLBACK==='1';
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1480,height:940},locale:'it-IT'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 page.setDefaultTimeout(45000);
 const nav=name=>page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
 const button=(name,ctx=page)=>ctx.getByRole('button',{name,exact:true});
 const vis=page.getByRole('region',{name:'Esito rilevamento YOLO'});
 const id=page.getByRole('region',{name:'Esito identificazione catalogo'});
 async function shot(n,loc){if(dir){await fs.mkdir(dir,{recursive:true});await (loc||page).screenshot({path:dir+'/'+n+'.png',animations:'disabled'});}}
 async function ask(question){
  await page.getByLabel('Domanda per le fonti',{exact:true}).fill(question);
  const wait=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===host+'/api/rag/ask');
  await button('Chiedi alle fonti').click();
  const response=await wait;
  assert.equal(response.status(),200);
  return response.json();
 }
 try{
  await page.goto(host);await nav('Studio IA');
  await page.getByRole('heading',{name:/Leggi le immagini.*Interroga le fonti/}).waitFor();
  await shot('01-studio');
  const sent=page.waitForResponse(r=>r.url()===host+'/api/vision/detect'&&r.request().method()==='POST');
  await button('Prova esempio YOLO').click();
  const detection=await(await sent).json();
  assert.ok(detection.engine.toLowerCase().includes('yolo'));
  const person=detection.detections.find(x=>x.label==='person');
  assert.ok(person?.confidence>.7);
  assert.ok(person.box.x+person.box.width<=1.0001);
  await vis.getByRole('button',{name:/Persona/}).waitFor();
  await id.getByText(/Nessuna corrispondenza affidabile/).waitFor();
  await page.locator('.ais-detection-overlay rect').first().waitFor({state:'attached'});
  await shot('02-yolo');
  await button('Prova Castel del Monte').click();
  await id.getByText('Castel del Monte',{exact:true}).waitFor();
  await button('Usa nella guida',id).click();
  assert.equal(await page.getByLabel('Bene della guida').inputValue(),'monte');
  const answer=await ask('Chi lo fece costruire?');
  assert.equal(answer.state,fallback?'extractive':'generated',JSON.stringify(answer));
  assert.match(answer.answer,/Federico II/i);
  assert.ok(answer.citations.some(x=>x.url.includes('unesco.org')&&x.excerpt));
  await page.getByText(fallback?'Risposta estrattiva':'Risposta generata',{exact:true}).waitFor();
  await page.getByRole('region',{name:'Fonti della risposta'}).getByRole('link',{name:/UNESCO/}).waitFor();
  await shot(fallback?'04-guida-estrattiva':'03-guida-rag',page.locator('.ais-guide'));
  const refused=await ask('Quanto costa il biglietto oggi?');
  assert.equal(refused.state,'abstain');
  assert.deepEqual(refused.citations,[]);
  await page.getByText('Non documentata',{exact:true}).waitFor();
  await shot('05-astensione',page.locator('.ais-guide'));
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout mobile');
  await shot('06-mobile');
  await nav('AR · VR · MR');await page.getByRole('heading',{name:'Oltre la scheda.'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS Studio IA, YOLO reale + riconoscimento culturale distinto, guida '+answer.state+' con fonte, astensione, mobile, navigazione XR.');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
