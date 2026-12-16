/*
 * Real browser + actual FastAPI; the camera uses a deterministic .y4m stream
 * instead of accessing any real webcam. Optional screencast of the same flow.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const sync=require('node:fs');
const { chromium }=require('playwright');
const pause=n=>new Promise(r=>setTimeout(r,n));
const URL=process.env.HERITAGE_URL||'http://127.0.0.1:8000';
const fixture=process.env.HERITAGE_CAMERA;
const pics=process.env.HERITAGE_SHOTS;
const rec=process.env.HERITAGE_RECORD;
if(!fixture)throw Error('Indicare il file .y4m con HERITAGE_CAMERA.');
(async()=>{
 const options={args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+fixture]};
 if(process.env.CHROMIUM){
  options.executablePath=process.env.CHROMIUM;
  options.args.push('--disable-dev-shm-usage','--no-zygote','--single-process','--use-angle=swiftshader','--enable-unsafe-swiftshader');
 }
 const browser=await chromium.launch(options);
 const page=await browser.newPage({viewport:{width:1440,height:930},locale:'it-IT',permissions:['camera']});
 page.setDefaultTimeout(11000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const button=(name,ctx=page)=>ctx.getByRole('button',{name,exact:true});
 const vis=locator=>locator.waitFor({state:'visible'});
 const nav=(name)=>click(button(name,page.getByRole('navigation')));
 const shot=async n=>{if(pics){await fs.mkdir(pics,{recursive:true});await page.screenshot({path:pics+'/'+n+'.png',animations:'disabled'});}};
 const frames=[],chapters=[];let start=0,cdp,id=0;
 const t=()=>Math.round(performance.now()-start);
 const chapter=label=>{if(rec)chapters.push({from:t(),label});};
 const stay=ms=>rec?pause(ms):Promise.resolve();
 async function click(loc){
   if(rec){await loc.scrollIntoViewIfNeeded();const b=await loc.boundingBox();if(b)await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await pause(130);}
   await loc.click();if(rec)await pause(230);
 }
 async function startVideo(){
   if(!rec)return;
   await fs.mkdir(rec+'/frames',{recursive:true});
   await page.evaluate(()=>{
    const d=document.createElement('span');d.setAttribute('aria-hidden','true');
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
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1440,maxHeight:930,everyNthFrame:1});
 }
 async function stopVideo(){
   if(!rec)return;
   const duration=t();await cdp.send('Page.stopScreencast');
   assert.ok(frames.length>45);
   await fs.writeFile(rec+'/timing.json',JSON.stringify({frames,chapters,duration}));
 }
 try{
  await page.goto(URL);await vis(page.getByRole('heading',{name:'Inquadra un bene.'}));
  await shot('01-visita');
  await startVideo();
  chapter('Inquadra il bene');
  await stay(1200);
  await click(button('Attiva fotocamera'));
  const camera=page.locator('video[aria-label="Anteprima fotocamera"]');
  await vis(camera);
  await camera.evaluate(v=>{window.__testTracks=v.srcObject.getTracks();});
  const snap=button('Scatta e riconosci');
  await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Scatta e riconosci')&&!b.disabled));
  await shot('02-fotocamera');
  await stay(1500);
  chapter('Riconosci e osserva il risultato');
  const sent=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/recognize'));
  await click(snap);
  const match=await(await sent).json();
  assert.equal(match.monument,'monte');
  assert.equal(match.anchor.length,4);
  assert.ok(match.anchor.flatMap(v=>[v.x,v.y]).every(p=>Number.isFinite(p)&&p>=0&&p<=1));
  const side=page.getByRole('complementary',{name:'Guida contestuale'});
  await vis(side.getByRole('heading',{name:'Castel del Monte',exact:true}));
  await vis(page.getByText('Allineamento 2D sullo scatto'));
  await vis(side.getByRole('link',{name:/UNESCO/}));
  await shot('03-contesto');
  await stay(2000);

  chapter('Fai una domanda senza perdere il contesto');
  const profile=page.getByText('Per ragazzi',{exact:true});
  await click(profile);
  const question=page.getByRole('textbox',{name:'Fai una domanda'});
  if(rec){await click(question);await question.pressSequentially('Perché ha una forma ottagonale?',{delay:30})}
  else await question.fill('Perché ha una forma ottagonale?');
  const answered=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/visita/guide')&&r.request().postDataJSON().question?.includes('ottagonale'));
  await click(button('Invia domanda'));
  const answer=await(await answered).json();
  assert.equal(answer.found,true);assert.equal(answer.level,'ragazzi');assert.match(answer.answer,/ottagon|otto lati/i);
  await vis(side.getByText(answer.answer,{exact:true}));
  await shot('04-guida');
  await stay(2550);

  chapter('Prova un processo: intreccia il tuo campione');
  await nav('Laboratorio');
  assert.ok(await page.evaluate(()=>window.__testTracks.every(x=>x.readyState==='ended')),'camera stopped after leaving visitor experience');
  const progress=page.getByRole('progressbar',{name:'Passaggi completati'});
  await vis(progress);
  const before=await progress.getAttribute('value');
  assert.equal(before,'0');
  await click(page.getByTestId('lab-sotto'));
  await vis(page.getByText(/Riprova: al filo 1/));
  assert.equal(await progress.getAttribute('value'),'0');
  await shot('05-laboratorio');
  await stay(1000);
  for(let n=0;n<36;n++){
    const expected=(Math.floor(n/6)+(n%6))%2===0?'sopra':'sotto';
    const b=page.getByTestId('lab-'+expected);
    if(rec&&n<6)await click(b);else await b.click();
  }
  await vis(page.getByText(/Campione completato!/));
  assert.equal(await progress.getAttribute('value'),'36');
  await click(page.getByTestId('lab-compare'));
  await vis(page.getByRole('region',{name:'Confronto dei campioni'}));
  await page.getByRole('heading',{name:'Due intrecci, due geometrie'}).scrollIntoViewIfNeeded();
  await shot('06-intrecci');
  await stay(3300);
  await stopVideo();

  await page.getByTestId('lab-pattern-saia').click();
  assert.equal(await progress.getAttribute('value'),'0');
  assert.equal(await page.getByTestId('lab-pattern-saia').getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:390,height:840});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'lab mobile no document overflow');
  await nav('Visita');
  await vis(page.getByRole('heading',{name:'Inquadra un bene.'}));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'visit mobile no document overflow');
  await shot('07-mobile');

  // Refused permission: force only the device API to reject; the sample still calls the real backend.
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied in test','NotAllowedError'));});
  await page.reload();await click(button('Attiva fotocamera'));
  await vis(page.getByRole('alert').filter({hasText:'Accesso alla fotocamera non concesso'}));
  await click(page.getByRole('button', {name: /Prova Castel del Monte/}));
  await vis(page.getByRole('complementary',{name:'Guida contestuale'}).getByRole('heading',{name:'Castel del Monte',exact:true}));
  await click(button('Apri scheda e modello 3D'));
  await click(button('Apri il modello 3D',page.getByRole('dialog')));
  await page.waitForFunction(()=>document.querySelector('model-viewer')?.loaded===true,null,{timeout:16000});
  assert.deepEqual(errors,[]);
  console.log('PASS Chromium: fotocamera simulata→riconoscimento reale e overlay 2D→guida contestuale; stop camera, tela/saia, mobile, rifiuto permesso e fallback/3D.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
