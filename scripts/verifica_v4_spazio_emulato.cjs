const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join,dirname,resolve}=require('node:path');
const {createRequire}=require('node:module');
// Collaudo opzionale, solo su localhost. Prima avvia HeritageAI (porta 8000).
// Poi in una directory temporanea: mkdir heritage-xr-test && cd heritage-xr-test
// npm init -y && npm install playwright@1.62.1 iwer@2.9.2 @iwer/sem@2.9.2 three@0.184.0
// npx playwright install chromium
// Imposta HERITAGE_XR_NODE_MODULES alla cartella node_modules appena creata e lancia
// node scripts/verifica_v4_spazio_emulato.cjs dalla cartella del progetto.
// Facoltativi: HERITAGE_URL, HERITAGE_CHROMIUM e HERITAGE_XR_SHOTS.
const deps=process.env.HERITAGE_XR_NODE_MODULES;
if(!deps)throw Error('Imposta HERITAGE_XR_NODE_MODULES. Vedi le istruzioni nel sorgente.');
const localRequire=createRequire(join(dirname(resolve(deps)),'package.json'));
const {chromium}=localRequire('playwright');
const {Matrix4,Vector3,Quaternion}=localRequire('three');
const appURL=process.env.HERITAGE_URL||'http://127.0.0.1:8000';
if(!['127.0.0.1','localhost','[::1]'].includes(new URL(appURL).hostname))
 throw Error('Collaudo consentito solo su localhost.');
const shotDir=process.env.HERITAGE_XR_SHOTS;
if(shotDir)fs.mkdirSync(shotDir,{recursive:true});

(async()=>{
 const args=['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl'];
 const executablePath=process.env.HERITAGE_CHROMIUM; 
 const options=executablePath?{executablePath,args:[...args,'--no-zygote','--single-process','--no-sandbox']}:{args};

 const browser=await chromium.launch(options);
 const page=await browser.newPage({viewport:{width:1440,height:940}});page.setDefaultTimeout(7500);
 const jsErrors=[];page.on('pageerror',err=>jsErrors.push(err.message));
 const btn=(name)=>page.getByRole('button',{name,exact:typeof name==='string'});
 const nav=async()=>{await btn('AR · VR · MR').click();await page.getByRole('heading',{name:'Oltre la scheda.'}).waitFor();};
 const desktop=(m)=>page.getByRole('region',{name:'Modalità '+m});
 const screenshot=(name)=>shotDir?page.screenshot({path:join(shotDir,name+'.png'),fullPage:true}):Promise.resolve();
 const path=resolve(deps)+'/';
 await page.goto(appURL);
 await nav();
 await desktop('AR').getByRole('region',{name:'Anteprima tradizionale'}).waitFor();
 await btn('Mostra il 3D').click();await page.locator('model-viewer').waitFor();
 await btn(/Interagisci con il bene/).click();
 const mr=desktop('MR');
 await mr.getByRole('region',{name:'Anteprima tradizionale'}).waitFor();
 assert(await btn('Avvia MR').isDisabled());
 await btn('Solo scheda').click();assert.equal(await mr.locator('.hxs-asset').count(),0);
 await btn('Oggetto + scheda').click();
 await btn('Inclina la foto').click();assert.match(await mr.locator('.hxs-asset figure').getAttribute('style'), /-16/);
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout mobile');
 await screenshot('mr-anteprima-mobile');
 await page.addInitScript({content:fs.readFileSync(path+'iwer/build/iwer.js','utf8')+';\n'+fs.readFileSync(path+'@iwer/sem/build/iwer-sem.js','utf8')});
 const scanData=JSON.parse(fs.readFileSync(path+'@iwer/sem/captures/office_small.json'));
 await page.addInitScript(env=>{
   document.addEventListener('DOMContentLoaded',()=>{
    try{
     const d=new IWER.XRDevice(IWER.metaQuest3);
     d.installRuntime({forceInstall:true});
     d.installSEM(IWER_SEM.SyntheticEnvironmentModule);
     d.sem.loadEnvironment(env);
     d.position.set(0,1.55,.5);
     const pitch=-65*Math.PI/180;d.quaternion.set(Math.sin(pitch/2),0,0,Math.cos(pitch/2));
     window.__xr=d;window.__anchors=0;
     const original=XRFrame.prototype.createAnchor;
     XRFrame.prototype.createAnchor=function(...args){window.__anchors++;return original.apply(this,args).then(anchor=>{window.__anchor=anchor;return anchor;});};
    }catch(e){window.__setupError=e.message;}
   },{once:true});
 },scanData);
 await page.setViewportSize({width:1440,height:940});await page.reload();await nav();
 await page.waitForFunction(()=>window.__xr||window.__setupError);
 if(await page.evaluate(()=>window.__setupError))throw Error(await page.evaluate(()=>window.__setupError));
 const xrStatus=()=>page.locator('.hxs-immersive-controls [role=status]').textContent().catch(()=>null);
 const waitText=(test)=>page.waitForFunction(str=>document.querySelector('.hxs-immersive-controls [role=status]')?.textContent?.includes(str),test,{timeout:10000});
 async function press(){
  await page.evaluate(()=>window.__xr.controllers.right.updateButtonValue('trigger',1));
  await page.waitForTimeout(100);
  await page.evaluate(()=>window.__xr.controllers.right.updateButtonValue('trigger',0));
 }
 for(const m of ['AR','MR']){
   if(m==='MR')await btn(/Interagisci con il bene/).click();
   await btn('Avvia '+m).click();
   try{await waitText('Superficie trovata');}
   catch(e){console.error(m+' failed reach hit',await xrStatus(),await page.locator('.hxs-error').textContent().catch(()=>null),await page.evaluate(()=>({mode:window.__xr.activeSession?.environmentBlendMode,features:window.__xr.activeSession?.enabledFeatures})));throw e;}
   await press();
   await waitText(m==='AR'?'Reperto posizionato':'Reperto ancorato');
   const count=await page.evaluate(()=>window.__anchors);
   assert.equal(count,m==='AR'?0:1);
   console.log(m+': sessione emulata, rilevamento della superficie e posizionamento; ancore create: '+count);
   if(m==='MR'){
     const poses=await page.evaluate(async()=>{
       const d=window.__xr,ctrl=d.controllers.right,session=d.activeSession,space=await session.requestReferenceSpace('local');
       return new Promise(resolve=>session.requestAnimationFrame((time,frame)=>{
         const anchor=frame.getPose(window.__anchor.anchorSpace,space);
         const cam=frame.getViewerPose(space).transform.position;
         const pointer=frame.getPose(ctrl.inputSource.targetRaySpace,space);
         resolve({anchor:Array.from(anchor.transform.matrix),cam:[cam.x,cam.y,cam.z],ctrl:Array.from(pointer.transform.matrix),
           pos:[ctrl.position.x,ctrl.position.y,ctrl.position.z],quat:[ctrl.quaternion.x,ctrl.quaternion.y,ctrl.quaternion.z,ctrl.quaternion.w]});
       }));
     });
     const localAnchor=new Matrix4().fromArray(poses.anchor);
     const anchorCenter=new Vector3().setFromMatrixPosition(localAnchor);
     const dYaw=Math.atan2(poses.cam[0]-anchorCenter.x,poses.cam[2]-anchorCenter.z)-Math.atan2(poses.anchor[8],poses.anchor[10]);
     const rawCtrl=new Matrix4().compose(new Vector3(...poses.pos),new Quaternion(...poses.quat),new Vector3(1,1,1));
     const toEmuWorld=rawCtrl.multiply(new Matrix4().fromArray(poses.ctrl).invert());
     async function target(x){
       const marker=new Vector3(x,.075,.22).applyAxisAngle(new Vector3(0,1,0),dYaw).applyMatrix4(localAnchor).applyMatrix4(toEmuWorld);
       const position=marker.clone().add(new Vector3(0,.35,.45));
       const rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),marker.clone().sub(position).normalize());
       await page.evaluate(({p,q})=>{
         const c=window.__xr.controllers.right;c.position.set(...p);c.quaternion.set(...q);
       },{p:position.toArray(),q:rotation.toArray()});
       await page.waitForTimeout(300);
       await press();
     }
     await target(-.101);
     await waitText('Mostro il reperto: scheda nascosta.');
     await target(.101);
     await waitText('Reperto ruotato di 45 gradi.');
     console.log('MR: il controller emulato ha selezionato i pulsanti 3D ancorati per livelli e rotazione.');
   }

   if(process.env.HERITAGE_XR_IMMERSIVE_SHOTS==='1')await screenshot(m.toLowerCase()+'-sessione-emulata');
   await page.evaluate(()=>window.__xr.activeSession.end());
   await page.getByText('Sessione terminata.',{exact:true}).waitFor();
 }
 assert.deepEqual(jsErrors,[]);
 console.log('Collaudo superato (Chromium e IWER/SEM). Non dimostra il funzionamento su hardware fisico.');
 await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});
