import Castle from './Castle';
import React,{useEffect,useRef,useState} from 'react';
import './visita.css';

const glyph={
 camera:'M5 6h3l2-2h4l2 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
 image:'M3 4h18v16H3V4Zm0 12 5-5 4 4 3-3 6 6M16 8h.01',
 arrow:'M4 12h15m-6-6 6 6-6 6',
 external:'M7 17 17 7M7 7h10v10',
 scan:'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3m0-4h18',
 stop:'M6 6h12v12H6z',
 sound:'M3 9v6h4l5 4V5L7 9H3Zm13 0c2 2 2 4 0 6m3-9c4 4 4 8 0 12',
 cube:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10v10m9-15-9 5-9-5',
 shield:'M12 22S20 18 20 11V5l-8-3-8 3v6c0 5 4 9 8 11Zm-3-10 2 2 4-4',
 book:'M12 7c-2-3-7-4-10-3v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-3-1-8 0-10 3Zm0 0v14'
};
function VIcon({n,size=19}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={glyph[n]}/></svg>}
const levels=[['breve','Breve'],['approfondito','Approfondita'],['ragazzi','Per ragazzi']];
const caps={intro:'Anteprima · foto di repertorio',camera:'In diretta · fotocamera',upload:'Foto caricata',sample:'Foto di esempio',snap:'Scatto della fotocamera'};

function sourceHref(url){
 try{const x=new URL(url);return /^https?:$/.test(x.protocol)?x.href:null;}catch{return null;}
}
function Citation({data}){
 const url=sourceHref(data?.url);
 if(!url)return null;
 return <a className="visit-source" href={url} target="_blank" rel="noreferrer"><VIcon n="book" size={16}/> <span>Fonte: {data.name||'scheda documentale'}</span><VIcon n="external" size={15}/></a>;
}
function Credit({photo}){
 const url=sourceHref(photo?.url), license=sourceHref(photo?.licenseUrl);
 if(!photo?.author)return null;
 return <span className="visit-credit">{url?<a href={url} target="_blank" rel="noreferrer">{photo.author}</a>:photo.author}{photo.license&&<> · {license?<a href={license} target="_blank" rel="noreferrer">{photo.license}</a>:photo.license}</>}</span>;
}
async function request(path,init){
 const res=await fetch(path,init);const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:'Non riesco a completare la richiesta. Riprova.');
 return data;
}
function AnswerSources({answer}){
 const citations=answer?.citations||[];
 if(!citations.length)return <Citation data={answer?.source}/>;
 return <details className="visit-evidence"><summary>Apri evidenze e fonti ({citations.length})</summary>
  {citations.map(c=><div key={c.id}><span>{c.id} · Passaggio del catalogo</span><p>{c.excerpt}</p><Citation data={c}/></div>)}
 </details>;
}
const sampleOut={name:'Immagine fuori catalogo',photo:{src:'/media/yolo-astronauta.jpg',author:'NASA · Ritratto di Eileen Collins',url:'https://flic.kr/p/r9qvLn',license:'Pubblico dominio'}};
const answerKinds={generated:'Risposta generata con fonti',extractive:'Estratto del catalogo · senza generazione',abstain:'Nessuna risposta documentata'};
function stop(stream){if(stream)for(const t of stream.getTracks())t.stop();}
function formatMediaError(e){
 if(e.name==='NotAllowedError'||e.name==='SecurityError')return 'Accesso alla fotocamera non concesso. Consenti l’accesso nelle impostazioni del browser oppure usa una foto o un esempio.';
 if(e.name==='NotFoundError'||e.name==='NotReadableError')return 'Non trovo una fotocamera disponibile. Puoi usare una foto o un esempio.';
 return 'Non sono riuscita ad avviare la fotocamera. Puoi usare una foto o un esempio.';
}
function Geometry({result,dimensions,live=false,show=false}){
 if(!dimensions||(!show&&(!Array.isArray(result?.anchor)||result.anchor.length!==4||!result.anchor.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1))) )return null;
 const [w,h]=dimensions, pts=(result.anchor||[]).map(p=>[p.x*w,p.y*h]);
 return <><svg className="visit-geometry" aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet">{show?result.proof?.points.map(([x,y],i)=><circle cx={x*w} cy={y*h} r={Math.max(w,h)/148} key={i}/>):<><polygon points={pts.map(p=>p.join(',')).join(' ')} vectorEffect="non-scaling-stroke"/>{pts.map(([x,y],i)=><circle cx={x} cy={y} r={Math.max(w,h)/125} key={i}/>)}</>}</svg><span className="visit-match-marker"><i/> {show?"Campione dei punti coerenti":live?"Contorno dall’ultimo fotogramma":"Allineamento 2D sullo scatto"}</span></>;
}
export default function Visita({points,open,go,xr,studio,exhibition}){
 const [showPoints,setShowPoints]=useState(false);
 const sample=points.find(p=>p.id==='monte')||points.find(p=>!p.personal);
 const featured=points.filter(p=>!p.personal).slice(0,3);
 const [mode,setMode]=useState('intro'),[pendingCamera,setPendingCamera]=useState(false),[ready,setReady]=useState(false),[photo,setPhoto]=useState(null),[dimensions,setDimensions]=useState(null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [liveAnalysis,setLiveAnalysis]=useState(false),[liveGeometry,setLiveGeometry]=useState(null),[liveError,setLiveError]=useState('');
 const [confirmed,setConfirmed]=useState(null);
 const [engine,setEngine]=useState('documentale'),[ragStatus,setRagStatus]=useState(null),[inline,setInline]=useState(false),[modelError,setModelError]=useState(false);
 const [level,setLevel]=useState('breve'),[question,setQuestion]=useState(''),[asked,setAsked]=useState(''),[answer,setAnswer]=useState(null),[guideBusy,setGuideBusy]=useState(false),[guideError,setGuideError]=useState(''),[speaking,setSpeaking]=useState(false);
 const stream=useRef(null),video=useRef(null),input=useRef(null),imageUrl=useRef(null),scan=useRef(null),guide=useRef(null),cameraGeneration=useRef(0),mounted=useRef(true);
 const candidate=result?.candidate && points.find(p=>p.id===result.candidate.id);
 const match=(result?.monument&&points.find(p=>p.id===result.monument)) || (candidate?.id===confirmed?candidate:null);
 const supportedVoice='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
 const cleanVoice=()=>{if(supportedVoice)window.speechSynthesis.cancel();setSpeaking(false)};
 function tearCamera(){setLiveAnalysis(false);setLiveGeometry(null);setLiveError('');cameraGeneration.current++;stop(stream.current);stream.current=null;setReady(false);setPendingCamera(false);}
 function clearImage(){if(imageUrl.current)URL.revokeObjectURL(imageUrl.current);imageUrl.current=null;setPhoto(null);setDimensions(null);}
 function resetAnswer(){guide.current?.abort();setConfirmed(null);setEngine('documentale');setInline(false);setModelError(false);cleanVoice();setAnswer(null);setQuestion('');setAsked('');setGuideError('');setGuideBusy(false);}
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;cameraGeneration.current++;stop(stream.current);scan.current?.abort();guide.current?.abort();if(imageUrl.current)URL.revokeObjectURL(imageUrl.current);if('speechSynthesis' in window)window.speechSynthesis.cancel();};},[]);
 useEffect(()=>{
  if(mode==='camera'&&video.current&&stream.current){
   const el=video.current;
   el.srcObject=stream.current;el.play().catch(()=>{});
  }
 },[mode,pendingCamera]);
 async function turnOn(){
  if(!navigator.mediaDevices?.getUserMedia){setError('La fotocamera richiede una connessione sicura (HTTPS o localhost). Carica una foto o prova un esempio.');return;}
  scan.current?.abort();setBusy(false);resetAnswer();setShowPoints(false);setResult(null);setError('');tearCamera();
  const id=cameraGeneration.current;setPendingCamera(true);
  try{
   const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
   if(!mounted.current||id!==cameraGeneration.current){stop(next);return;}
   stream.current=next;
   for(const t of next.getVideoTracks())t.addEventListener('ended',()=>{if(mounted.current&&id===cameraGeneration.current){tearCamera();setMode('intro');setError('Trasmissione della fotocamera interrotta. Puoi riattivarla oppure usare una foto.');}},{once:true});
   clearImage();setMode('camera');
  }catch(e){if(mounted.current&&id===cameraGeneration.current)setError(formatMediaError(e));}
  finally{if(mounted.current&&id===cameraGeneration.current)setPendingCamera(false);}
 }
 function resetCamera(){tearCamera();setMode('intro');setShowPoints(false);setResult(null);resetAnswer();clearImage();setError('');}
 async function analyze(blob,label,nextMode,controller=null){
  if(!controller){scan.current?.abort();controller=new AbortController();scan.current=controller;}
  const {signal}=controller;
  if(signal.aborted||!mounted.current)return;
  tearCamera();resetAnswer();setShowPoints(false);setResult(null);setError('');setBusy(true);setDimensions(null);setMode(nextMode);
  if(imageUrl.current)URL.revokeObjectURL(imageUrl.current);
  imageUrl.current=URL.createObjectURL(blob);setPhoto({url:imageUrl.current,label});
  try{
   if(blob.size>8*1024*1024)throw Error('La foto supera il limite di 8 MB.');
   const v=await request('/api/recognize?mode=auto',{method:'POST',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob,signal});
   if(!signal.aborted)setResult(v);
  }catch(e){if(!signal.aborted)setError(e.message||'Analisi non disponibile. Riprova.');}
  finally{if(!signal.aborted)setBusy(false);}
 }
 async function example(p){
  scan.current?.abort();const controller=new AbortController();scan.current=controller;
  tearCamera();resetAnswer();clearImage();setMode('intro');setShowPoints(false);setResult(null);setBusy(true);setError('');
  document.getElementById('visit-view')?.scrollIntoView({block:'nearest'});
  try{
   const r=await fetch(p.photo.src,{signal:controller.signal});
   if(!r.ok)throw Error('Foto di esempio non disponibile.');
   await analyze(await r.blob(),'Esempio: '+p.name,'sample',controller);
  }catch(e){if(!controller.signal.aborted){setBusy(false);setMode('intro');clearImage();setError(e.message||'Foto di esempio non disponibile.');}}
 }
 useEffect(()=>{
  if(!liveAnalysis||mode!=='camera'||!ready)return;
  const ctl=new AbortController(), signal=ctl.signal;
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:false});
  let timer=0, expire=0, last='', repeated=0;
  const schedule=(ms)=>{if(!signal.aborted)timer=window.setTimeout(frame,ms)};
  const paused=()=>{clearTimeout(timer);clearTimeout(expire);if(document.hidden){setLiveGeometry(null);last='';repeated=0}else schedule(0)};
  const frame=async()=>{
   if(signal.aborted||document.hidden)return;
   const v=video.current,w=v?.videoWidth||0,h=v?.videoHeight||0;
   if(!ctx||!w||!h||v.readyState<2){schedule(750);return;}
   const scale=Math.min(1,1050/Math.max(w,h));
   const fw=Math.max(1,Math.round(w*scale)),fh=Math.max(1,Math.round(h*scale));
   if(canvas.width!==fw||canvas.height!==fh){canvas.width=fw;canvas.height=fh;}
   try{
    ctx.drawImage(v,0,0,fw,fh);
    const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.84));
    if(signal.aborted||document.hidden||!blob)return;
    const data=await request('/api/recognize?mode=catalogo',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob,signal});
    if(signal.aborted||document.hidden)return;
    setLiveError('');
    if(!data.monument){last='';repeated=0;setLiveGeometry(null);return;}
    repeated=data.monument===last?repeated+1:1;
    last=data.monument;
    if(repeated>=2){
     setLiveGeometry({data,dimensions:[fw,fh]});clearTimeout(expire);
     expire=window.setTimeout(()=>setLiveGeometry(null),2600);
    }else setLiveGeometry(null);
   }catch{
    if(!signal.aborted){last='';repeated=0;setLiveGeometry(null);setLiveError('Confronto in diretta interrotto. Disattiva la modalità o prova a scattare.');}
   }finally{if(!document.hidden){clearTimeout(timer);schedule(1050);}}
  };
  document.addEventListener('visibilitychange',paused);
  frame();
  return()=>{ctl.abort();clearTimeout(timer);clearTimeout(expire);document.removeEventListener('visibilitychange',paused);};
 },[liveAnalysis,mode,ready]);
 function toggleLive(){
  setLiveGeometry(null);setLiveError('');
  setLiveAnalysis(a=>!a);
 }
 function snap(){
  const v=video.current,w=v?.videoWidth||0,h=v?.videoHeight||0;
  if(!w||!h||busy)return;
  const scale=Math.min(1,1280/Math.max(w,h));const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d');if(!ctx){setError('Il browser non può salvare lo scatto. Carica una foto.');return;}
  try{ctx.drawImage(v,0,0,canvas.width,canvas.height);}catch{setError('Fotocamera non pronta. Riprova.');return;}
  setLiveAnalysis(false);setLiveGeometry(null);scan.current?.abort();const controller=new AbortController();scan.current=controller;setBusy(true);
  canvas.toBlob(blob=>{
   if(controller.signal.aborted||!mounted.current)return;
   if(blob)void analyze(blob,'Scatto della fotocamera','snap',controller);
   else{setError('Non posso salvare lo scatto. Carica una foto.');setBusy(false);}
  },'image/jpeg',.9);
 }
 useEffect(()=>{
  if(!match)return;
  const ctl=new AbortController();
  request('/api/rag/status',{signal:ctl.signal}).then(setRagStatus).catch(()=>{});
  return()=>ctl.abort();
 },[match?.id,engine]);
 useEffect(()=>{
  if(!match|| (engine==='rag'&&!asked))return;
  const ctl=new AbortController();guide.current?.abort();guide.current=ctl;
  setAnswer(null);setGuideError('');setGuideBusy(true);
  const usesRag=engine==='rag';
  request(usesRag?'/api/rag/ask':'/api/visita/guide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({monument:match.id,level,...(asked?{question:asked}:{})}),signal:ctl.signal})
   .then(a=>{if(!ctl.signal.aborted)setAnswer(usesRag?{...a,found:a.state!=='abstain'}:a)})
   .catch(e=>{if(!ctl.signal.aborted)setGuideError(e.message||'Guida non disponibile. Riprova.')})
   .finally(()=>{if(!ctl.signal.aborted)setGuideBusy(false)});
  return()=>ctl.abort();
 },[match?.id,level,asked,engine]);
 function changeEngine(next){if(next===engine)return;guide.current?.abort();cleanVoice();setAnswer(null);setGuideError('');setGuideBusy(false);setEngine(next);}
 function ask(q){const clean=q.trim();if(clean.length<3||guideBusy)return;cleanVoice();setAsked(clean);setQuestion('');}
 async function showInline(){
  setInline(true);setModelError(false);
  try{await import('@google/model-viewer');}
  catch{if(mounted.current)setModelError(true);}
  if(mounted.current)window.requestAnimationFrame(()=>document.querySelector('#visit-inline-model')?.scrollIntoView({block:'nearest'}));
 }
 function speak(){
  if(!supportedVoice||!answer?.answer)return;
  if(speaking){cleanVoice();return;}
  const u=new SpeechSynthesisUtterance(answer.answer);
  u.lang='it-IT';u.rate=.95;
  const italian=window.speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('it'));if(italian)u.voice=italian;
  u.onend=u.onerror=()=>{if(mounted.current)setSpeaking(false)};
  setSpeaking(true);window.speechSynthesis.speak(u);
 }
 const intro=mode==='intro',live=mode==='camera';
 const pilot=exhibition?.profile==='pilot';
 const liveMatch=live&&liveGeometry&&points.find(p=>p.id===liveGeometry.data.monument);
 const image=intro?sample?.photo?.src:photo?.url;
 return <div className="visit">
   <header className="visit-header portfolio-hero">
    <div className="portfolio-copy"><p className="visit-eyebrow"><span className="portfolio-hero-line"/> {pilot?'MOSTRA PILOTA · VISITA LIBERA':'PROGETTO TESI · UNIVERSITÀ DI BARI'}</p>
    <h1>Una foto apre <em>la visita</em></h1>
    <p>Una foto collega il riconoscimento di un bene culturale alla guida con fonti e alle esperienze 3D, AR, VR e MR.</p>
    {sample&&<button id="portfolio-demo" type="button" className="portfolio-primary" onClick={()=>example(sample)} disabled={busy}><VIcon n="scan"/> Avvia la demo <VIcon n="arrow" size={18}/></button>}
    <small>Foto di Castel del Monte inclusa · Nessun account o visore</small><button className="hero-method" type="button" onClick={()=>go('thesis')}>Dalla tesi al prototipo <VIcon n="arrow" size={16}/></button></div>
    <div className="portfolio-plan" aria-hidden="true">
     <svg viewBox="0 0 310 286" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="portfolio-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" stroke="currentColor" stroke-opacity=".16"/></pattern></defs>
      <rect x="1" y="1" width="308" height="284" fill="url(#portfolio-grid)" stroke="currentColor" stroke-opacity=".28"/>
      <path d="M155 16V270M28 143H282" stroke="currentColor" stroke-opacity=".45" stroke-dasharray="3 5"/>
      <circle cx="155" cy="143" r="103" stroke="currentColor" stroke-opacity=".48"/><circle cx="155" cy="143" r="91" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="3 4"/>
      <path d="M122 63H188L235 110V176L188 223H122L75 176V110Z" fill="#dbba7c" fill-opacity=".08" stroke="#e4be87" stroke-width="1.5"/>
      <path d="M134 92H176L206 122V164L176 194H134L104 164V122Z" stroke="#e4be87" stroke-opacity=".78"/>
      <path d="M143 113H167L185 131V155L167 173H143L125 155V131Z" stroke="#f4d09a" stroke-width="1.25"/>
      {[ [122,63],[188,63],[235,110],[235,176],[188,223],[122,223],[75,176],[75,110] ].map(([x,y])=><path key={x+','+y} d={'M '+(x-12)+' '+(y-5)+' l7 -7 h10 l7 7 v10 l-7 7 h-10 l-7 -7 z'} fill="#28473a" stroke="#edd09c" stroke-width="1.25"/>)}
      <circle cx="155" cy="143" r="3" fill="#e7c491"/></svg>
     <p><span>FIG. 01</span> PIANTA OTTAGONALE · SCHEMA</p>
    </div>
   </header>
   <div className="portfolio-ribbon" aria-label="Le tre tappe della demo"><span><b>01</b> Visione artificiale</span><span><b>02</b> Guida con fonti / IA</span><span><b>03</b> Esplorazione 3D / XR</span></div>
   {pilot&&<aside className="pilot-visit-info" aria-label="Informazioni sulla visita"><div><strong>Visita libera</strong><span>{exhibition.publishedItems} beni da esplorare, nessun accesso richiesto</span></div><div><strong>Catalogo a sola lettura</strong><span>Le schede personali dello studio non sono accessibili</span></div><div><strong>Foto su richiesta</strong><span>Le immagini di scansione non entrano nel catalogo</span></div></aside>}
   <div className="visit-columns">
    <section className="visit-camera" aria-label="Fotocamera e foto">
     <figure id="visit-view" className={'visit-view '+(intro?'is-intro':live?'is-live':'is-still')+(busy?' is-busy':'')}>
      {live?<video ref={video} playsInline muted autoPlay aria-label="Anteprima fotocamera" onCanPlay={()=>setReady(true)} onLoadedMetadata={()=>{if(video.current?.videoWidth)setReady(true)}}/>:image&&<img src={image} alt={intro?sample.name:photo.label} onLoad={e=>{if(!intro)setDimensions([e.currentTarget.naturalWidth,e.currentTarget.naturalHeight]);}}/>}
      <div className="visit-shade"/>
      
      {(intro||(live&&!liveMatch)||busy)&&<div className="visit-reticle" aria-hidden="true"><i/><i/><i/><i/><b/></div>}
      {busy&&<div className="visit-scanning" role="status">Confronto dell’immagine in corso…</div>}
      {!intro&&!live&&match&&<Geometry result={result} dimensions={dimensions} show={showPoints&&!!result.proof}/>}
      {liveMatch&&<Geometry result={liveGeometry.data} dimensions={liveGeometry.dimensions} live/>}
      {intro&&sample&&<div className="visit-photo-caption"><div><span>IMMAGINE DI REPERTORIO · {sample.city}</span><strong>{sample.name}</strong></div><Credit photo={sample.photo}/></div>}
      {mode==='sample'&&<div className="visit-sample-credit"><Credit photo={[...points,sampleOut].find(p=>'Esempio: '+p.name===photo?.label)?.photo}/></div>}
     <figcaption className="visit-view-top"><span><i/>{caps[mode]}</span><VIcon n="scan" size={21}/></figcaption>
     </figure>
     <div className="visit-tools">
      <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-label="Foto per la visita" onChange={e=>{const f=e.target.files?.[0];if(f)void analyze(f,f.name,'upload');e.target.value='';}}/>
      {live?<><button type="button" className="visit-primary" onClick={snap} disabled={!ready||busy}><VIcon n="camera"/>Scatta e riconosci</button><button type="button" className="visit-secondary" onClick={resetCamera} disabled={busy}><VIcon n="stop" size={16}/>Spegni fotocamera</button></>:<button type="button" className="visit-primary" onClick={turnOn} disabled={pendingCamera||busy}><VIcon n="camera"/>{pendingCamera?'Attendo il permesso…':'Attiva fotocamera'}</button>}
      <button type="button" className="visit-secondary" onClick={()=>input.current.click()} disabled={busy}><VIcon n="image"/>Carica una foto</button>
     {live&&<button type="button" className="visit-secondary" aria-pressed={liveAnalysis} onClick={toggleLive} disabled={!ready||busy}><VIcon n="scan"/>{liveAnalysis?'Disattiva analisi in diretta':'Attiva analisi in diretta'}</button>}
     {match&&<a href="#visit-readout" className="visit-guide-jump">Vai alla guida <VIcon n="arrow" size={17}/></a>}
     </div>
     {liveAnalysis&&<div className="visit-live-info"><p role="status">{liveMatch?'Inquadrato: '+liveMatch.name:'Analisi del catalogo in corso. Tieni fermo il bene per qualche secondo.'}</p>{liveMatch&&<button type="button" className="visit-detail" onClick={()=>xr(liveMatch,'ar')}><VIcon n="cube"/> Esplora in AR, VR o MR</button>}{liveMatch&&studio&&<button type="button" className="visit-detail" onClick={()=>studio(liveMatch)}><VIcon n="book"/> Apri in Studio IA</button>}</div>}
     {liveError&&<p className="visit-alert" role="alert">{liveError}</p>}
     {error&&<p className="visit-alert" role="alert">{error}</p>}
     {result?.monument&&match&&<details className="visit-proof" onToggle={e=>setShowPoints(e.currentTarget.open)}><summary><VIcon n="scan" size={17}/> Come l’ha riconosciuto?</summary><p><strong>{result.matches} punti coerenti</strong> con una foto di riferimento. SIFT confronta i dettagli visivi; RANSAC scarta i punti che non concordano geometricamente. Il conteggio non è una percentuale di accuratezza.</p>
     {result.proof&&<div className="proof-stats"><span><b>{result.proof.pairs}</b> coppie iniziali</span><span><b>{result.proof.pairs-result.matches}</b> scartate</span><span><b>{result.proof.points.length}</b> punti mostrati</span></div>}</details>}
     {inline&&match?.model&&<section id="visit-inline-model" className="visit-model" aria-label="Modello 3D di Castel del Monte"><h3>La geometria di Castel del Monte</h3><p>Modello didattico, non un rilievo. Trascina per ruotare.</p>{modelError?<p role="alert">Il visualizzatore non è disponibile.</p>:<Castle src={match.model}/>}<button type="button" className="visit-secondary" onClick={()=>{setInline(false);document.getElementById('visit-model-button')?.focus();}}>Chiudi il modello</button></section>}
     <p className="visit-privacy"><VIcon n="shield" size={16}/> La fotocamera si attiva solo su richiesta. Il server dell’app riceve solo lo scatto o, se attivi l’analisi in diretta, fotogrammi periodici. Non salva il video.</p>
    </section>
    <aside id="visit-readout" className="visit-readout" aria-label="Guida contestuale">
     <header><span className="visit-small"><span className="visit-rule"/> NOTA DI VISITA</span><VIcon n="book" size={22}/></header>
     {!result&&!busy?<div className="visit-instructions"><h2>Dalla foto<br/>alla guida</h2><p>Avvia la demo o carica una foto di un bene del catalogo. Quando l’app trova una corrispondenza, qui compaiono la scheda e le fonti.</p>
      <ol aria-label="Come funziona"><li><b>01</b><span><strong>Inquadra o carica</strong><small>Preferisci una vista nitida del bene.</small></span></li><li><b>02</b><span><strong>Riconosci</strong><small>Confronto con le immagini di riferimento.</small></span></li><li><b>03</b><span><strong>Approfondisci</strong><small>Guida contestuale e contenuti 3D dove disponibili.</small></span></li></ol></div>
     :busy?<div className="visit-instructions"><h2>Sto osservando.</h2><p>L’app confronta la foto con il catalogo. Non tutti i beni sono riconoscibili.</p></div>
     :match?<div className="visit-result">
      <p className="visit-result-label"><i/> {result.monument?'Corrispondenza nel catalogo':'Bene selezionato manualmente'}</p><h2>{match.name}</h2><p className="visit-place">{[match.city,match.period].filter(Boolean).join(' · ')}</p>
      <fieldset className="visit-levels visit-engine"><legend>Tipo di guida</legend><div><button type="button" aria-pressed={engine==='documentale'} onClick={()=>changeEngine('documentale')}>Documentale</button><button type="button" aria-pressed={engine==='rag'} onClick={()=>changeEngine('rag')}>IA con fonti (RAG)</button></div>{engine==='rag'&&<small>{ragStatus?.available?'Modello locale disponibile: '+ragStatus.model:ragStatus?'Modello locale non attivo. Riceverai un estratto, senza generazione.':'Controllo il modello locale…'}</small>}</fieldset>
      {engine==='documentale'&&<fieldset className="visit-levels"><legend>Livello della guida</legend><div>{levels.map(([value,label])=><button type="button" key={value} aria-pressed={value===level} onClick={()=>{cleanVoice();setLevel(value);}}>{label}</button>)}</div></fieldset>}
      <div className="visit-answer" aria-live="polite">
       {asked&&<p className="visit-asked">{asked}</p>}
       {guideBusy?<p role="status">{engine==='rag'?'Cerco i passaggi nel catalogo…':'Cerco nella guida…'}</p>:guideError?<p role="alert">{guideError}</p>:answer?<>{answer.state&&<p className="visit-answer-kind">{answerKinds[answer.state]}{answer.model?' · '+answer.model:''}</p>}<p>{answer.answer}</p><AnswerSources answer={answer}/>{answer.found&&supportedVoice&&<button type="button" className="visit-audio" onClick={speak}><VIcon n={speaking?'stop':'sound'} size={17}/>{speaking?'Ferma audio':'Ascolta la guida'}</button>}</>:engine==='rag'&&<p>Fai una domanda sul bene. La guida mostra quali passaggi del catalogo ha usato.</p>}
      </div>
      <form className="visit-ask" onSubmit={e=>{e.preventDefault();ask(question);}}>
       <label htmlFor="visit-question">Fai una domanda</label><div><input id="visit-question" placeholder={match.id==='monte'?'Es. Chi lo fece costruire?':'Scrivi una domanda sul bene'} minLength={3} maxLength={280} required value={question} onChange={e=>setQuestion(e.target.value)}/><button type="submit" className="visit-primary" disabled={guideBusy||question.trim().length<3} aria-label="Invia domanda"><VIcon n="arrow" size={18}/></button></div>
      </form>
      {match.facts?.length>0&&<div className="portfolio-prompts" role="group" aria-label="Domande suggerite">{match.facts.slice(0,3).filter(f=>f.question).map(f=><button type="button" className="visit-prompt" key={f.question} onClick={()=>ask(f.question)} disabled={guideBusy}>{f.question} <VIcon n="arrow" size={15}/></button>)}</div>}
      {match.model&&<button id="visit-model-button" type="button" className="visit-detail" onClick={showInline} aria-expanded={inline} aria-controls={inline?'visit-inline-model':undefined}><VIcon n="cube"/> Esplora il modello qui <VIcon n="arrow" size={16}/></button>}
      <button type="button" className="visit-detail" onClick={()=>{cleanVoice();open(match);}}><VIcon n={match.model?'cube':'book'} size={20}/>{match.model?'Apri scheda e modello 3D':'Apri la scheda del bene'}<VIcon n="arrow" size={16}/></button>
      <button type="button" className="visit-detail" onClick={()=>xr(match,'ar')}><VIcon n="cube"/> Esplora in AR, VR o MR <VIcon n="arrow" size={16}/></button>
      {studio&&<button type="button" className="visit-detail" onClick={()=>{cleanVoice();studio(match);}}><VIcon n="book"/> Apri in Studio IA <VIcon n="arrow" size={16}/></button>}
      {result.anchor&&<p className="visit-limit">Il contorno indica un allineamento 2D sulla foto, non un ancoraggio AR nello spazio.</p>}
     </div>:candidate?<div className="visit-instructions provisional" role="status"><p className="visit-result-label">Ipotesi da confermare · {result.candidate.method}</p><h2>{candidate.name}</h2><p>Le immagini sono simili, ma il confronto geometrico non conferma il bene. La similarità non è una probabilità.</p><button className="visit-primary" type="button" onClick={()=>setConfirmed(candidate.id)}>Conferma e apri la guida <VIcon n="arrow" size={16}/></button><button className="visit-detail" type="button" onClick={()=>go('catalog')}>Cerca nel catalogo <VIcon n="arrow" size={16}/></button></div>
     :result?.suggestion?<div className="visit-instructions provisional" role="status"><p className="visit-result-label">Ipotesi da verificare</p><h2>{result.suggestion.name}</h2><p>{result.suggestion.note||'Il modello propone un possibile nome, non un’identificazione certa.'}</p><p>La guida non si attiva finché il bene non è riconosciuto nel catalogo.</p><button className="visit-detail" type="button" onClick={()=>go('catalog')}>Apri il catalogo <VIcon n="arrow" size={16}/></button></div>
     :<div className="visit-instructions" role="status"><h2>Bene non riconosciuto.</h2><p>Non ho trovato una corrispondenza affidabile. Prova con un’altra foto o con un esempio qui sotto.</p><button className="visit-detail" type="button" onClick={()=>go('catalog')}>Esplora il catalogo <VIcon n="arrow" size={16}/></button></div>}
    </aside>
   </div>
   {featured.length>0&&<section className="visit-examples" aria-labelledby="visit-examples-title"><header><p className="visit-eyebrow"><span className="visit-rule"/> SENZA FOTOCAMERA</p><h2 id="visit-examples-title">Prova una foto di esempio.</h2></header><div>{featured.map(p=><button type="button" key={p.id} onClick={()=>example(p)} disabled={busy}><img src={p.photo.src} alt="" loading="lazy"/><span><small>{p.city}</small><strong>Prova {p.name}</strong></span><VIcon n="arrow" size={18}/></button>)}</div></section>}
   <div className="visit-boundary"><div><strong>Quando non sa, lo dice.</strong><p>Verifica il caso negativo con un’immagine non presente nel catalogo.</p></div><button type="button" className="visit-secondary" onClick={()=>example(sampleOut)} disabled={busy}>Prova una foto fuori catalogo <VIcon n="arrow" size={17}/></button></div>
   <section className="portfolio-more"  aria-labelledby="portfolio-more-title">
    <div className="portfolio-more-intro"><p className="visit-eyebrow"><span className="visit-rule"/> DIETRO LA DEMO</p><h2 id="portfolio-more-title">Il progetto e la tesi</h2><p>La visita di base funziona in locale. Le sezioni qui sotto approfondiscono i cinque casi della tesi e mostrano le funzioni che richiedono modelli o dispositivi aggiuntivi.</p></div>
    <div className="portfolio-more-items">
     <button className="portfolio-more-card" onClick={()=>go('cases')}><VIcon n="book"/><span><strong>I cinque casi della tesi</strong><small>Esperienze ispirate alla ricerca</small></span><VIcon n="arrow" size={16}/></button>
     <button className="portfolio-more-card" onClick={()=>go('studio')}><VIcon n="scan"/><span><strong>Studio IA</strong><small>Rilevamento YOLO e guida RAG con modelli opzionali</small></span><VIcon n="arrow" size={16}/></button>
     <button className="portfolio-more-card" onClick={()=>go('xr')}><VIcon n="cube"/><span><strong>AR, VR e realtà mista</strong><small>Anteprime sullo schermo, modalità immersive con dispositivi compatibili</small></span><VIcon n="arrow" size={16}/></button>
    </div>
   </section>
 </div>;
}
