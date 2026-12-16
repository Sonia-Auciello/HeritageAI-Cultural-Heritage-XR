/* Flusso E2E su due istanze reali che condividono un database sintetico. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const sync=require('node:fs');
const path=require('node:path');
const {chromium,request}=require('playwright');
const studio=process.env.HERITAGE_STUDIO_URL||'http://127.0.0.1:8089';
const visit=process.env.HERITAGE_PILOT_URL||'http://127.0.0.1:8090';
const output=process.env.HERITAGE_SHOTS;
const rec=process.env.HERITAGE_RECORD;
const pause=n=>new Promise(r=>setTimeout(r,n));
(async()=>{
 const options={args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']};
 if(process.env.CHROMIUM){options.executablePath=process.env.CHROMIUM;options.args.push('--disable-dev-shm-usage','--no-zygote','--single-process');}
 const browser=await chromium.launch(options);
 const page=await browser.newPage({viewport:{width:1440,height:840},locale:'it-IT',reducedMotion:'reduce'});
 const api=await request.newContext();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const btn=(name,ctx=page)=>ctx.getByRole('button',{name,exact:true});
 const vis=locator=>locator.waitFor({state:'visible',timeout:15000});
 const shot=async n=>{if(output){await fs.mkdir(output,{recursive:true});await page.screenshot({path:path.join(output,n+'.jpg'),type:'jpeg',quality:94,animations:'disabled'});}};
 let cdp,start=0;const frames=[],chapters=[];
 const stamp=()=>Math.round(performance.now()-start);
 function chapter(label){if(rec)chapters.push({from:stamp(),label});}
 const stay=ms=>rec?pause(ms):Promise.resolve();
 async function click(e){if(rec){await e.scrollIntoViewIfNeeded();const b=await e.boundingBox();if(b)await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await pause(170);}await e.click();if(rec)await pause(220);}
 async function begin(){
  if(!rec)return;
  await fs.mkdir(rec+'/frames',{recursive:true});await page.evaluate(()=>{
   const d=document.createElement('span');d.id='pilot-filming-pointer';d.setAttribute('aria-hidden','true');
   Object.assign(d.style,{position:'fixed',width:'17px',height:'17px',pointerEvents:'none',opacity:'0',borderRadius:'99px',zIndex:'2147483647',background:'#a85c2d',border:'2px solid #fff',boxShadow:'0 0 0 2px #a85c2d',transform:'translate(-50%,-50%)'});
   document.body.appendChild(d);addEventListener('pointermove',ev=>Object.assign(d.style,{opacity:'1',left:ev.clientX+'px',top:ev.clientY+'px'}),true);
  });
  cdp=await page.context().newCDPSession(page);
  cdp.on('Page.screencastFrame',({data,sessionId})=>{
   cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
   const file=String(frames.length+1).padStart(6,'0')+'.jpg';sync.writeFileSync(rec+'/frames/'+file,Buffer.from(data,'base64'));
   frames.push({file,ms:stamp()});
  });
  start=performance.now();
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:89,maxWidth:1440,maxHeight:840,everyNthFrame:2});
 }
 async function finish(){
  if(!rec)return;
  const duration=stamp();
  await cdp.send('Page.stopScreencast');
  await fs.writeFile(rec+'/timing.json',JSON.stringify({frames,chapters,duration}));
 }
 try{
  const pub=await(await api.get(visit+'/api/exhibition')).json(),priv=await(await api.get(studio+'/api/exhibition')).json();
  assert.equal(pub.profile,'pilot');assert.equal(pub.canEditCatalog,false);assert.equal(pub.publishedItems,8);
  assert.equal(priv.profile,'studio');assert.equal(priv.canEditCatalog,true);
  assert.equal((await api.get(visit+'/api/ready')).status(),200);
  assert.equal((await api.post(visit+'/api/catalog',{data:{name:'Scheda dimostrativa non salvata'}})).status(),404);
  const old=await(await api.get(studio+'/api/monuments')).json();
  if(process.env.HERITAGE_PRIVATE_ID){
   const item=old.find(p=>p.id===process.env.HERITAGE_PRIVATE_ID);assert.ok(item);
   assert.equal((await api.get(visit+item.photo.src)).status(),404);
   assert.equal((await api.delete(visit+'/api/catalog/'+item.id)).status(),404);
   assert.ok(!(await(await api.get(visit+'/api/monuments')).json()).some(p=>p.id===item.id));
   assert.ok((await(await api.get(studio+'/api/monuments')).json()).some(p=>p.id===item.id));
  }
  await page.goto(studio);await click(btn('Catalogo',page.getByRole('navigation')));
  await vis(btn('Aggiungi un bene'));await shot('02-studio');
  await page.goto(visit);await vis(page.getByRole('heading',{name:/Una foto apre la visita/i}));await page.evaluate(()=>document.fonts.ready);
  await vis(page.getByRole('complementary',{name:'Informazioni sulla visita'}));await shot('01-home');
  await begin();
  chapter('HeritageAI  |  Edizione Pilota');await stay(3300);

  chapter('01  |  Il visitatore può sfogliare il catalogo');
  await click(btn('Catalogo',page.getByRole('navigation')));
  await vis(page.getByRole('heading',{name:'Esplora la collezione.'}));
  assert.equal(await btn('Aggiungi un bene').count(),0);
  assert.equal(await page.getByText('Le mie schede',{exact:true}).count(),0);
  await shot('03-catalogo');await stay(3550);

  chapter('02  |  La visita, dalla foto alla fonte');
  await click(btn('Visita',page.getByRole('navigation')));
  const result=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/recognize'));
  await click(btn('Avvia la demo'));assert.equal((await result).status(),200);
  const guide=page.getByRole('complementary',{name:'Guida contestuale'});await vis(guide.getByRole('heading',{name:'Castel del Monte',exact:true}));
  await vis(guide.getByRole('link',{name:/UNESCO/}));
  await btn('Chi lo fece costruire?',guide).click();await vis(guide.getByText(/Federico II/, {exact:false}).first());
  await guide.scrollIntoViewIfNeeded();await shot('04-guida');await stay(3600);

  chapter('03  |  Termina e prepara la prossima visita');
  await click(btn('Termina visita'));
  await vis(page.getByRole('heading',{name:/Dalla foto alla guida/i}));
  assert.equal(await page.locator('#visit-question').count(),0);
  await stay(3100);await finish();
  await page.setViewportSize({width:390,height:844});await page.reload();
  await vis(btn('Avvia la demo'));await vis(btn('Termina visita'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout mobile senza overflow');
  await shot('05-mobile');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'PASS',edition:pub.edition,visitorCannotEdit:true,privateDataExcluded:!!process.env.HERITAGE_PRIVATE_ID,studioCanEdit:true,ready:true,source:'UNESCO',visitReset:true,mobileWidth:390,browserErrors:errors}));
 }catch(e){if(output)await shot('errore').catch(()=>{});throw e;}finally{await api.dispose();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
