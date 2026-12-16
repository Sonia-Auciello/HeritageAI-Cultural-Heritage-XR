/* Browser E2E on FastAPI, no network mocking. Options: HERITAGE_NEURAL=1, HERITAGE_LLM=1, HERITAGE_RECORD, HERITAGE_SHOTS. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const sync=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const pause=n=>new Promise(r=>setTimeout(r,n));
const base=process.env.HERITAGE_URL||'http://127.0.0.1:8000';
const output=process.env.HERITAGE_SHOTS;
const rec=process.env.HERITAGE_RECORD;
const example=path.join(__dirname,'..','frontend','public','media');
(async()=>{
 const options={headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']};
 if(process.env.CHROMIUM){
  options.executablePath=process.env.CHROMIUM;
  options.args.push('--disable-dev-shm-usage','--no-zygote','--single-process');
 }
 const browser=await chromium.launch(options);
 const page=await browser.newPage({viewport:{width:1440,height:840},locale:'it-IT',reducedMotion:'reduce'});
 page.setDefaultTimeout(35000);
 const errors=[];const network=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=500)network.push(r.url())});
 const btn=(name,ctx=page)=>ctx.getByRole('button',{name,exact:true});
 const vis=locator=>locator.waitFor({state:'visible'});
 const frames=[],chapters=[];let start=0,cdp,id=0;
 const t=()=>Math.round(performance.now()-start);
 function chapter(label){if(rec)chapters.push({from:t(),label});}
 const stay=ms=>rec?pause(ms):Promise.resolve();
 async function click(loc){
   if(rec){await loc.scrollIntoViewIfNeeded();const b=await loc.boundingBox();if(b)await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:11});await pause(180);}
   await loc.click();if(rec)await pause(230);
 }
 async function scroller(s,pad=85){
   await page.locator(s).evaluate((el,pad)=>{
    const y=el.getBoundingClientRect().top+window.scrollY;
    window.scrollTo({top:Math.max(y-pad,0),behavior:'instant'});
   },pad);
 }
 async function shot(n){
   if(!output)return;
   await fs.mkdir(output,{recursive:true});
   await page.screenshot({path:path.join(output,`tesi-${n}.jpg`),type:'jpeg',quality:94,animations:'disabled'});
 }
 async function startVideo(){
   if(!rec)return;
   await fs.mkdir(rec+'/frames',{recursive:true});
   await page.evaluate(()=>{
    const d=document.createElement('span');d.id='test-filming-pointer';d.setAttribute('aria-hidden','true');
    Object.assign(d.style,{position:'fixed',width:'17px',height:'17px',pointerEvents:'none',opacity:'0',borderRadius:'99px',zIndex:'2147483647',background:'#a85c2d',border:'2px solid #fff',boxShadow:'0 0 0 2px #a85c2d',transform:'translate(-50%,-50%)'});
    document.body.appendChild(d);
    addEventListener('pointermove',ev=>Object.assign(d.style,{opacity:'1',left:ev.clientX+'px',top:ev.clientY+'px'}),true);
   });
   cdp=await page.context().newCDPSession(page);
   cdp.on('Page.screencastFrame',({data,sessionId})=>{
    cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    if(!start)return;
    const file=String(++id).padStart(6,'0')+'.jpg';sync.writeFileSync(rec+'/frames/'+file,Buffer.from(data,'base64'));
    frames.push({file,ms:t()});
   });
   start=performance.now();
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:1440,maxHeight:840,everyNthFrame:2});
 }
 async function stopVideo(){
   if(!rec)return;
   const duration=t();await cdp.send('Page.stopScreencast');
   assert.ok(frames.length>25);
   await fs.writeFile(rec+'/timing.json',JSON.stringify({frames,chapters,duration}));
   await page.locator('#test-filming-pointer').evaluate(d=>d.remove());
 }
 const full=process.env.HERITAGE_LLM==='1';
 const neural=process.env.HERITAGE_NEURAL==='1';
 const memo=page.getByRole('complementary',{name:'Guida contestuale'});
 function recognizeResponse(){return page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/recognize'))}
 async function ask(question,useTyping=false,engine='rag'){
   const field=page.locator('#visit-question');await field.scrollIntoViewIfNeeded();
   if(useTyping){await click(field);await field.fill('');await field.pressSequentially(question,{delay:28})}
   else await field.fill(question);
   const endpoint=engine==='rag'?'/api/rag/ask':'/api/visita/guide';
   const reply=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(endpoint)&&r.request().postDataJSON().question===question,{timeout:65000});
   await click(btn('Invia domanda'));
   const r=await reply;assert.equal(r.status(),200);
   const json=await r.json();await vis(memo.getByText(json.answer,{exact:true}).first());return json;
 }
 try{
   await page.goto(base);await vis(page.getByRole('heading',{name:/Una foto apre la visita/i}));await page.evaluate(()=>document.fonts.ready);
   await shot('00-home');
   await startVideo();
   chapter('HeritageAI | Dalla tesi a una visita interattiva');await stay(2500);

   chapter('01 | Riconoscimento con SIFT e verifica geometrica');
   const sent=recognizeResponse();await click(btn('Avvia la demo'));
   const match=await(await sent).json();assert.equal(match.monument,'monte');
   assert.ok(match.matches>=13);
   await vis(memo.getByRole('heading',{name:'Castel del Monte',exact:true}));
   await vis(memo.getByRole('link',{name:/UNESCO/}));
   await click(page.getByText('Come l’ha riconosciuto?',{exact:false}));
   await vis(page.getByText(/[0-9]+ punti coerenti/));
   await scroller('#visit-view',94);await shot('01-riconoscimento');await stay(4000);

   chapter(full?'02 | Qwen locale: una risposta con evidenze':'02 | RAG: evidenze visibili, anche senza un modello');
   await click(btn('IA con fonti (RAG)'));
   const answer=await ask('Chi fece costruire Castel del Monte?',Boolean(rec));
   assert.equal(answer.state,full?'generated':'extractive');
   if(full)assert.match(answer.model,/qwen/i);
   assert.match(answer.answer,/Federico II/i);
   assert.ok(answer.citations.some(c=>c.id==='P2'&&c.url==='https://whc.unesco.org/en/list/398/'));
   await click(page.getByText(/Apri evidenze e fonti/));await vis(memo.getByRole('link',{name:/UNESCO/}));
   await scroller('#visit-readout',95);await shot('02-fonti');await stay(5500);

   chapter('03 | Il modello 3D resta nella stessa visita');
   await click(btn('Esplora il modello qui'));
   await page.waitForFunction(()=>document.querySelector('#visit-inline-model model-viewer')?.loaded===true,null,{timeout:50000});
   const model=page.locator('#visit-inline-model model-viewer');await model.scrollIntoViewIfNeeded();
   await scroller('#visit-inline-model',96);
   await pause(650);await shot('03-modello');await stay(1700);
   for(const name of ['Portale','Cortile','Insieme']){
     await click(btn(name,page.locator('#visit-inline-model')));
     await pause(800);
     assert.equal(await btn(name,page.locator('#visit-inline-model')).getAttribute('aria-pressed'),'true');
     await shot('03-'+name);await stay(1800);
   }
   if(rec){
     const b=await model.boundingBox();
     if(b){const x=b.x+b.width*.5,y=b.y+b.height*.48;await page.mouse.move(x,y,{steps:10});await page.mouse.down();await page.mouse.move(x+98,y-20,{steps:24});await page.mouse.up();}
   }
   await stay(3500);
   await btn('Chiudi il modello').click();
   chapter('04 | Una domanda senza fonti aggiornate');
   const unsupported=await ask('Quanto costa il biglietto oggi?');
   assert.equal(unsupported.state,'abstain');assert.deepEqual(unsupported.citations,[]);
   await scroller('#visit-readout',95);await shot('04-domanda-non-coperta');await stay(3300);

   chapter('05 | Fuori catalogo: nessuna identificazione forzata');
   const outside=recognizeResponse();await click(btn('Prova una foto fuori catalogo'));
   const rejected=await(await outside).json();assert.equal(rejected.monument,null);assert.ok(!rejected.candidate);
   await vis(memo.getByRole('heading',{name:/Bene non riconosciuto/}));
   await scroller('#visit-readout',95);await shot('05-astensione');await stay(3950);


   if(neural){
     chapter('06 | MobileNetV2 propone una vista di William da confermare');
     const request=recognizeResponse();await page.getByLabel('Foto per la visita').setInputFiles(path.join(example,'caso42-william.jpg'));
     assert.equal((await request).status(),200);
     await vis(memo.getByText(/Ipotesi da confermare · MobileNetV2/));
     assert.equal(await memo.getByLabel('Fai una domanda').count(),0);
     await scroller('#visit-readout',95);await shot('06-ipotesi');await stay(3700);
     await click(btn('Conferma e apri la guida'));await vis(memo.getByText('Bene selezionato manualmente'));
     assert.match((await ask('Da dove proviene la statuetta?',false,'doc')).answer,/Meir/);
     await shot('07-conferma');await stay(2800);
   }

   chapter('07 | Cinque esperienze dal capitolo 4 della tesi');
   await page.getByRole('navigation').getByRole('button',{name:'Capitolo 4',exact:true}).click();
   await vis(page.getByRole('heading',{name:/La tesi.*da provare/i}));
   assert.equal(await page.getByRole('group',{name:'Esperienze del capitolo 4'}).getByRole('button').count(),5);
   await shot('08-capitolo');await stay(3200);await stopVideo();
   await page.setViewportSize({width:390,height:844});await page.reload();
   await vis(btn('Avvia la demo'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'home mobile overflow');
   await shot('09-mobile');await btn('Avvia la demo').click();
   await vis(memo.getByRole('heading',{name:'Castel del Monte',exact:true}));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'result mobile overflow');
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log(JSON.stringify({status:'PASS',recognition:match.monument,guide:answer.state,model:answer.model,source:answer.citations[0].url,neuralChecked:neural,unknownSafelyRejected:true,unsupportedQuestionRejected:true,webgl:true,mobileWidth:390,cases:5,browserErrors:errors}));
 }catch(err){
   if(output)await page.screenshot({path:path.join(output,'debug-failure.jpg'),type:'jpeg',quality:84,fullPage:true}).catch(()=>{});
   throw err;
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
