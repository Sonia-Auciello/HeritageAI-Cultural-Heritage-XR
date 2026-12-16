/* Browser end-to-end: default release, no API key or optional AI model.
 * HERITAGE_RECORD is optional and saves real CDP frames for the published demo.
 */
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
 page.setDefaultTimeout(13000);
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
   await page.screenshot({path:path.join(output,`portfolio-${n}.jpg`),type:'jpeg',quality:94,animations:'disabled'});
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
 const subnet=page.getByRole('complementary',{name:'Guida contestuale'});
 function recognizeResponse(){return page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/recognize'));}
 async function ask(question,useTyping=false){
   const q=page.locator('#visit-question');await q.scrollIntoViewIfNeeded();
   if(useTyping){await click(q);await q.fill('');await q.pressSequentially(question,{delay:30});}
   else await q.fill(question);
   const request=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/visita/guide')&&r.request().postDataJSON().question===question);
   await click(btn('Invia domanda'));
   const r=await request;assert.equal(r.status(),200);return await r.json();
 }
 try{
   await page.goto(base);await vis(page.getByRole('heading',{name:/Una foto apre la visita/i}));await page.evaluate(()=>document.fonts.ready);
   await shot('00-home');
   await startVideo();
   chapter('HeritageAI  |  Una foto apre la visita');await stay(1900);

   chapter('01  |  Riconoscimento con la foto inclusa');
   const sent=recognizeResponse();await click(btn('Avvia la demo'));
   const match=await(await sent).json();assert.equal(match.monument,'monte');
   await vis(subnet.getByRole('heading',{name:'Castel del Monte',exact:true}));
   await vis(subnet.getByRole('link',{name:/UNESCO/}));
   await scroller('#visit-view',88);await shot('01-riconoscimento');await stay(5200);

   chapter('02  |  Una domanda, una risposta con fonte');
   const response=await ask('Perché ha una forma ottagonale?',Boolean(rec));
   assert.equal(response.found,true);assert.match(response.answer,/ottagon/i);
   assert.match(response.source.url,/unesco\.org/);
   await vis(subnet.getByText(response.answer,{exact:true}));await scroller('#visit-readout',88);
   await shot('02-guida');await stay(5000);

   chapter('03  |  Vista 3D del modello didattico');
   await click(btn('Apri scheda e modello 3D'));
   const dlg=page.getByRole('dialog');await vis(dlg);
   await click(btn('Apri il modello 3D',dlg));
   await page.waitForFunction(()=>document.querySelector('model-viewer')?.loaded===true,null,{timeout:24000});
   const model=dlg.locator('model-viewer');await model.scrollIntoViewIfNeeded();
   await shot('03-modello');await stay(1300);
   if(rec){
     const b=await model.boundingBox();
     if(b){const x=b.x+b.width*.5,y=b.y+b.height*.48;await page.mouse.move(x,y,{steps:12});await page.mouse.down();await page.mouse.move(x+92,y-25,{steps:28});await page.mouse.up();}
   }
   await stay(4600);await stopVideo();
   await btn('Chiudi scheda',dlg).click();

   const unsupported=await ask('Quanto costa il biglietto oggi?');
   assert.equal(unsupported.found,false);assert.match(unsupported.answer,/non verifica/i);
   const unknown=recognizeResponse();
   await page.getByLabel('Foto per la visita').setInputFiles(path.join(example,'yolo-astronauta.jpg'));
   assert.equal((await unknown).status(),200);
   await vis(subnet.getByRole('heading',{name:/Bene non riconosciuto/}));
   await scroller('#visit-readout',92);await shot('04-astensione');

   await page.getByRole('navigation').getByRole('button',{name:'Capitolo 4',exact:true}).click();
   await vis(page.getByRole('heading',{name:/La tesi.*da provare/i}));
   assert.equal(await page.getByRole('group',{name:'Esperienze del capitolo 4'}).getByRole('button').count(),5);
   await shot('05-capitolo');
   await page.setViewportSize({width:390,height:844});await page.reload();
   await vis(btn('Avvia la demo'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'home mobile overflow');
   await shot('06-mobile');await btn('Avvia la demo').click();
   await vis(subnet.getByRole('heading',{name:'Castel del Monte',exact:true}));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'result mobile overflow');
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log(JSON.stringify({core:'PASS',recognition:match.monument,guide:response.answer,source:response.source.url,noMatch:true,notCurrent:true,webgl:true,mobileWidth:390,cases:5,browserErrors:errors}));
 }catch(err){
   if(output)await page.screenshot({path:path.join(output,'debug-failure.jpg'),type:'jpeg',quality:84,fullPage:true}).catch(()=>{});
   throw err;
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
