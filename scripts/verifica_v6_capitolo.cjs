/* Flusso reale da Capitolo 4, nessuna forzatura di riconoscimento o risposta. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const host=process.env.HERITAGE_URL||'http://127.0.0.1:8000';
if(!['127.0.0.1','localhost','[::1]'].includes(new URL(host).hostname))throw Error('Avvia un server locale di prova.');
const out=process.env.HERITAGE_SHOTS;
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1450,height:940},locale:'it-IT',acceptDownloads:true});page.setDefaultTimeout(45000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const nav=name=>page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
 const b=(name,ctx=page)=>ctx.getByRole('button',{name,exact:typeof name==='string'});
 const pick=async n=>{await page.getByRole('group',{name:'Esperienze del capitolo 4'}).getByRole('button',{name:n}).click()};
 const shot=async(n,l)=>{if(out){await fs.mkdir(out,{recursive:true});await (l||page).screenshot({path:out+'/'+n+'.png',animations:'disabled'})}};
 try{
  await page.goto(host);await nav('Capitolo 4');await page.getByRole('heading',{name:/La tesi.*da provare/}).waitFor();await shot('01-capitolo');
  await pick(/Riconosci e visita/);
  const deep=(await(await page.request.get(host+'/api/percorso/status')).json()).available;
  let resp=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===host+'/api/percorso/recognize');
  await b(deep?'Prova William da un’altra vista':'Prova la foto di Castel del Monte').click();
  const match=await(await resp).json();
  assert.equal(match.monument,deep?'william':'monte');
  if(deep){assert.equal(match.mode,'deep');assert.equal(match.geometric,null);}
  await page.getByRole('heading',{name:deep?/William/:/Castel del Monte/}).waitFor();await shot('02-riconoscimento',page.locator('.cp'));
  await b('Apri l’AR per questo bene').click();
  assert.equal(await page.getByLabel('Bene da esplorare').inputValue(),match.monument);

  await nav('Capitolo 4');await pick(/Leggi un intreccio/);
  await page.getByTestId('tessitura-sample-tela').click();await page.getByTestId('tessitura-analyze').click();
  await page.getByText('Le evidenze concordano: Tela',{exact:true}).waitFor();
  await page.getByTestId('tessitura-under').click();assert.equal(await page.getByTestId('tessitura-progress').textContent(),'0/36');
  await page.getByTestId('tessitura-over').click();assert.equal(await page.getByTestId('tessitura-progress').textContent(),'1/36');
  await shot('03-tessitura',page.getByRole('region',{name:'Caso 4.3: tessitura multimodale'}));

  await pick(/Scomponi un motivo/);
  const pc=page.getByTestId('case-porcellana');await pc.waitFor();
  const exportEvent=page.waitForEvent('download');await b('Esporta SVG',pc).click();
  const download=await exportEvent;
  assert.ok(download.suggestedFilename().endsWith('.svg'));
  const svg=await fs.readFile(await download.path(),'utf8');
  assert.match(svg,/<path[ >]/);
  await b('Prepara la tavola AR',pc).click();
  await pc.getByRole('region',{name:'Modalità AR'}).waitFor();
  await shot('04-porcellana',pc);
  
  await pick(/Dai movimento a una forma/);
  const sug=page.locator('.hz-case');await sug.getByRole('heading',{name:'Una figura di zucchero prende vita'}).waitFor();
  await sug.getByRole('button',{name:/Prova Pesce/i}).click();
  await sug.getByText(/Ipotesi del confronto: Pesce/i).waitFor();
  await sug.getByRole('button',{name:'Nuota',exact:true}).first().click();
  await b('Ferma il movimento',sug).waitFor();assert.equal(await b('Ferma il movimento',sug).getAttribute('aria-pressed'),'true');
  await sug.getByRole('region',{name:'Modalità MR'}).waitFor();
  await shot('05-zucchero',sug);

  await page.reload();await nav('Capitolo 4');await pick(/Domanda al museo/);
  await page.getByRole('heading',{name:'Il museo che risponde.'}).waitFor();
  const voice=(await(await page.request.get(host+'/api/museo/voce/status')).json()).available;
  const yo=(await(await page.request.get(host+'/api/vision/status')).json()).available;
  if(yo){
   const det=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===host+'/api/vision/detect');
   await b('Prova esempio YOLO').click();
   assert.ok((await(await det).json()).detections.some(d=>d.label==='person'));
   await page.getByText(/Persona · 93%/).waitFor();
  }
  await b('Prova Castel del Monte').click();
  await page.getByLabel('Bene identificato con SIFT').getByText('Castel del Monte',{exact:true}).waitFor();
  const q=page.getByRole('textbox',{name:'Domanda al museo',exact:true});
  if(voice&&process.env.HERITAGE_VOICE_WAV){
   await page.getByRole('checkbox',{name:/Consento a inviare l’audio al server locale/i}).check();
   await page.getByLabel('Audio WAV del museo',{exact:true}).setInputFiles(process.env.HERITAGE_VOICE_WAV);
   await page.waitForFunction(()=>document.querySelector('#hm-question')?.value.includes('castel del monte'));
   assert.equal(await q.inputValue(),'chi ha fatto costruire castel del monte');
   await shot('06-museo-voce',page.locator('.hm-guide'));
  }else await q.fill('Chi lo fece costruire?');
  const ready=await(await page.request.get(host+'/api/rag/status')).json();
  const ans=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===host+'/api/rag/ask');
  await b('Chiedi al museo').click();
  const data=await(await ans).json();
  assert.equal(data.state,ready.available?'generated':'extractive',JSON.stringify(data));
  assert.match(data.answer,/Federico II/i);
  await page.getByRole('region',{name:'Fonti della guida museale'}).getByRole('link',{name:/UNESCO/}).waitFor();
  await shot('07-museo-rag',page.locator('.hm-guide'));
  await page.setViewportSize({width:390,height:844});
  for(const name of [/Riconosci e visita/,/Leggi un intreccio/,/Scomponi un motivo/,/Dai movimento a una forma/,/Domanda al museo/]){
   await pick(name);await page.locator('#hc-active').waitFor();
   await page.waitForTimeout(170);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout mobile');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS cinque percorsi, flussi verificabili, voce='+voice+', LLM='+ready.available+', YOLO='+yo+', CNN='+deep+'.');
 }catch(e){if(out){await shot('errore-capitolo').catch(()=>{});console.error(errors);}throw e}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
