import React,{useEffect,useRef,useState} from 'react';
import {handMeter,makeMuseoRecognizer,testGestureState,useMuseoSpeech,useMuseoVosk} from './museoSensori.js';
import './museo.css';

const marks={
 camera:'M5 6h3l2-2h4l2 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
 hand:'M9 10V4a1.5 1.5 0 0 1 3 0v5-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v7c0 3-2 6-5 7h-3c-3 0-5-2-7-5l-3-4a1.5 1.5 0 0 1 2.4-1.8L8 13V5',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5Zm-4 6v1a7 7 0 1 0 14 0v-1m-7 8v3m-3 0h6',
 sound:'M3 9v6h4l5 4V5L7 9H3Zm13 0c2 2 2 4 0 6m3-9c4 4 4 8 0 12',
 stop:'M6 6h12v12H6z',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 cube:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10v10m9-15-9 5-9-5',
 image:'M3 4h18v16H3V4Zm0 12 5-5 4 4 3-3 6 6M16 8h.01',
 book:'M12 7c-2-3-7-4-10-3v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-3-1-8 0-10 3Zm0 0v14',
 lock:'M6 10V7a6 6 0 0 1 12 0v3M5 10h14v11H5z',
 external:'M7 17 17 7M7 7h10v10',
 scan:'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3m0-4h18',
 tag:'M4 4h8l8 8-8 8-8-8V4Zm5 4h.01'
};
const quoteStates={generated:'Risposta generata dal modello locale',extractive:'Risposta estrattiva · senza LLM',abstain:'Nessuna risposta documentata'};
const objectLabels={person:'Persona',car:'Auto',bicycle:'Bicicletta',bench:'Panchina',bus:'Autobus',truck:'Camion',bird:'Uccello',dog:'Cane'};
function Icon({kind,size=18}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={marks[kind]}/></svg>;}
function url(u){try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:null;}catch{return null;}}
function Credit({photo}){
 if(!photo?.author)return null;
 const source=url(photo.url),l=url(photo.licenseUrl);
 return <p className="hm-credit">{source?<a href={source} target="_blank" rel="noreferrer">{photo.author}</a>:photo.author}{photo.license&&<> · {l?<a href={l} target="_blank" rel="noreferrer">{photo.license}</a>:photo.license}</>}</p>;
}
async function request(path,init={}){
 const response=await fetch(path,init);
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const e=Error(typeof data.detail==='string'?data.detail:'Il servizio locale non ha risposto. Riprova.');e.status=response.status;throw e;}
 return data;
}
function Photo({src,label,boxes=[],compact=false}){
 const [dims,setDims]=useState(null);
 return <figure className={'hm-foto'+(compact?' compact':'')}>
  <img src={src} alt={label} onLoad={e=>setDims([e.currentTarget.naturalWidth,e.currentTarget.naturalHeight])}/>
  {dims&&boxes.length>0&&<svg aria-hidden="true" className="hm-boxes" preserveAspectRatio="xMidYMid meet" viewBox={`0 0 ${dims[0]} ${dims[1]}`}>
   {boxes.slice(0,20).map((b,i)=>b.box&&<rect key={i} x={b.box.x*dims[0]} y={b.box.y*dims[1]} width={b.box.width*dims[0]} height={b.box.height*dims[1]} fill="#bbf59617" stroke="#d4ffa9" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}
  </svg>}
  <figcaption>{label}</figcaption>
 </figure>;
}
function Evidence({rows}){
 if(!rows?.length)return null;
 return <section className="hm-citations" aria-label="Fonti della guida museale"><h4>Fonti della risposta</h4>
  <ol>{rows.map((src,i)=>{const u=url(src.url);return <li key={(src.id||src.name)+i}><b>{String(i+1).padStart(2,'0')}</b><div>{u?<a href={u} target="_blank" rel="noreferrer">{src.name}<Icon kind="external" size={14}/></a>:<strong>{src.name}</strong>}{src.excerpt&&<blockquote>{src.excerpt}</blockquote>}</div></li>;})}</ol>
 </section>;
}
const blankGesture={candidate:null,since:0,locked:false,release:null,action:null};
const nasa={src:'/media/yolo-astronauta.jpg',name:'Astronauta NASA · esempio YOLO',photo:{author:'NASA (via scikit-image)',url:'https://flic.kr/p/r9qvLn',license:'Pubblico dominio'}};

export default function Museo({points,open,xr,go}){
 const reference=points.find(p=>p.id==='monte')||points.find(p=>!p.personal)||points[0];
 const [engines,setEngines]=useState({vision:null,rag:null});
 const [streamOpen,setStreamOpen]=useState(false),[camPending,setCamPending]=useState(false),[ready,setReady]=useState(false),[mediaNotice,setMediaNotice]=useState('');
 const [gestures,setGestures]=useState(false),[handPending,setHandPending]=useState(false),[handNotice,setHandNotice]=useState(''),[countdown,setCountdown]=useState(false);
 const [photo,setPhoto]=useState(null),[detection,setDetection]=useState(null),[match,setMatch]=useState(null),[noMatch,setNoMatch]=useState(false),[work,setWork]=useState(false);
 const [context,setContext]=useState(reference?.id||''),[ctxFrom,setCtxFrom]=useState('scelta'),[question,setQuestion]=useState(''),[asked,setAsked]=useState(''),[answer,setAnswer]=useState(null),[askBusy,setAskBusy]=useState(false),[askError,setAskError]=useState(''),[autoVoice,setAutoVoice]=useState(false);
 const stream=useRef(null),video=useRef(null),fileInput=useRef(null),live=useRef(false),camId=useRef(0),runs=useRef(null),guide=useRef(null),shown=useRef(null),contextVersion=useRef(0);
 const hand=useRef(null),handAbort=useRef(null),gestureState=useRef({...blankGesture}),timeout=useRef(null),snapshotPending=useRef(false),callbacks=useRef(null);
 const speech=useMuseoSpeech(),vosk=useMuseoVosk();
 const [voiceConsent,setVoiceConsent]=useState(false);const audioFile=useRef(null);
 const putSpeech=value=>setQuestion(value.slice(0,420));
 const selected=points.find(p=>p.id===context)||reference;
 const boxes=detection?.payload?.detections||[];
 const facts=selected?.id==='monte'?[...(selected?.facts||[])].sort((a,b)=>Number(/UNESCO|costruire/i.test(b.question))-Number(/UNESCO|costruire/i.test(a.question))):(selected?.facts||[]);
 function haltStream(){
  camId.current++;setCamPending(false);setStreamOpen(false);setReady(false);
  const x=stream.current;stream.current=null;
  x?.getTracks().forEach(t=>t.stop());
  if(video.current)video.current.srcObject=null;
  disableHands();
 }
 function disableHands(){
  window.clearTimeout(timeout.current);timeout.current=null;setCountdown(false);
  handAbort.current?.abort();handAbort.current=null;
  hand.current?.close();hand.current=null;gestureState.current={...blankGesture};setGestures(false);setHandPending(false);
 }
 useEffect(()=>{
  live.current=true;
  const ctrl=new AbortController();
  for(const [key,path] of [['vision','/api/vision/status'],['rag','/api/rag/status']])
   request(path,{signal:ctrl.signal}).then(v=>{if(!ctrl.signal.aborted)setEngines(a=>({...a,[key]:v}));}).catch(()=>{if(!ctrl.signal.aborted)setEngines(a=>({...a,[key]:{available:false}}));});
  return()=>{
   live.current=false;camId.current++;
   ctrl.abort();runs.current?.abort();guide.current?.abort();handAbort.current?.abort();
   stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
   hand.current?.close();hand.current=null;window.clearTimeout(timeout.current);
   if(shown.current)URL.revokeObjectURL(shown.current);
  };
 },[]);
 useEffect(()=>{
  if(!streamOpen||!video.current||!stream.current)return;
  video.current.srcObject=stream.current;video.current.play().catch(()=>{});
 },[streamOpen]);
 async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia||!isSecureContext){setMediaNotice('La fotocamera richiede HTTPS o localhost. Puoi usare una foto.');return;}
  if(stream.current||camPending)return;
  const id=++camId.current;setCamPending(true);setMediaNotice('');
  try{
   const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720}},audio:false});
   if(!live.current||id!==camId.current){next.getTracks().forEach(t=>t.stop());return;}
   stream.current=next;
   for(const t of next.getVideoTracks())t.addEventListener('ended',()=>{if(live.current&&id===camId.current){haltStream();setMediaNotice('La fotocamera è stata interrotta. Puoi caricare una foto.');}},{once:true});
   setReady(false);setStreamOpen(true);
  }catch(e){if(live.current&&id===camId.current)setMediaNotice(e.name==='NotAllowedError'?'Permesso fotocamera negato. Usa una foto di esempio o carica una foto.':'Fotocamera non disponibile. Usa una foto.');}
  finally{if(live.current&&id===camId.current)setCamPending(false);}
 }
 function choose(id,source='scelta'){
  if(!id)return;
  setCtxFrom(source);
  if(id===selected?.id)return;
  contextVersion.current++;guide.current?.abort();speech.stopVoice();setContext(id);
  setAnswer(null);setAsked('');setAskBusy(false);setAskError('');
 }
 async function analyze(blob,label,credit,control=null){
  if(control?.signal.aborted||!live.current)return;
  if(blob.size>8*1024*1024||blob.type&&!['image/jpeg','image/png','image/webp'].includes(blob.type)){
   setMediaNotice('Scegli una foto JPG, PNG o WebP (massimo 8 MB).');setWork(false);return;
  }
  if(!control){runs.current?.abort();control=new AbortController();runs.current=control;}
  const {signal}=control, revision=contextVersion.current;
  setWork(true);setDetection(null);setNoMatch(false);setMatch(null);setMediaNotice('');
  if(shown.current)URL.revokeObjectURL(shown.current);
  shown.current=URL.createObjectURL(blob);setPhoto({url:shown.current,label,credit});
  const init={method:'POST',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob,signal};
  await Promise.all([
   request('/api/vision/detect',init).then(v=>{if(!signal.aborted)setDetection({payload:v});}).catch(e=>{if(!signal.aborted)setDetection({detail:e.message,disabled:e.status===503});}),
   request('/api/recognize?mode=catalogo',init).then(v=>{
    if(signal.aborted)return;
    const target=points.find(p=>p.id===v.monument);
    if(target){setMatch(target);if(revision===contextVersion.current)choose(target.id,'foto');}
    else setNoMatch(true);
   }).catch(e=>{if(!signal.aborted)setMediaNotice(e.message);})
  ]);
  if(!signal.aborted)setWork(false);
 }
 function snap(){
  const v=video.current,w=v?.videoWidth,h=v?.videoHeight;
  if(!w||!h||snapshotPending.current||work)return;
  if(timeout.current)clearTimeout(timeout.current);
  timeout.current=null;setCountdown(false);
  const c=document.createElement('canvas'),s=Math.min(1,1280/Math.max(w,h));
  c.width=Math.round(w*s);c.height=Math.round(h*s);
  const ctx=c.getContext('2d');if(!ctx){setMediaNotice('Non riesco a catturare questa immagine. Carica una foto.');return;}
  try{ctx.drawImage(v,0,0,c.width,c.height);}catch{setMediaNotice('La fotocamera non è pronta.');return;}
  snapshotPending.current=true;
  c.toBlob(blob=>{
   snapshotPending.current=false;
   if(!live.current)return;
   if(blob)void analyze(blob,'Scatto della fotocamera');
   else setMediaNotice('Non riesco a salvare lo scatto. Carica una foto.');
  },'image/jpeg',.91);
 }
 async function example(item){
  if(work)return;
  runs.current?.abort();const ctrl=new AbortController();runs.current=ctrl;
  setWork(true);setMediaNotice('');
  try{
   const r=await fetch(item.src||item.photo.src,{signal:ctrl.signal});
   if(!r.ok)throw Error('Immagine di esempio non disponibile.');
   await analyze(await r.blob(),'Esempio: '+item.name,item.photo,ctrl);
  }catch(e){if(!ctrl.signal.aborted){setWork(false);setMediaNotice(e.message);}}
 }
 async function enableHands(){
  if(!streamOpen||handPending||hand.current)return;
  const ctrl=new AbortController();handAbort.current=ctrl;setHandPending(true);setHandNotice('Avvio il modello locale MediaPipe…');
  try{
   const instance=await makeMuseoRecognizer(ctrl.signal);
   if(ctrl.signal.aborted||!live.current||!instance){instance?.close();return;}
   hand.current=instance;setGestures(true);setHandNotice('Gesti attivi. Tieni il palmo aperto o il pollice alzato per circa mezzo secondo.');
  }catch(e){if(!ctrl.signal.aborted)setHandNotice(e.message||'Il riconoscimento gesti non è disponibile. Usa i comandi manuali.');}
  finally{if(!ctrl.signal.aborted)setHandPending(false);}
 }
 const readAnswer=()=>{if(answer?.state!=='abstain'&&answer?.answer&&speech.voice&&vosk.phase==='idle'){if(speech.speaking)speech.stopVoice();else if(!speech.listening)speech.say(answer.answer);return true;}return false;};
 callbacks.current={
  snap,
  action(g){
   if(g==='Open_Palm'){
    if(!ready||work||timeout.current)return;
    setCountdown(true);setHandNotice('Palmo aperto: scatto tra un secondo. Abbassa la mano.');
    timeout.current=window.setTimeout(()=>{timeout.current=null;if(!live.current)return;setCountdown(false);if(stream.current){callbacks.current?.snap();setHandNotice('Scatto richiesto con il palmo aperto.');}},1050);
   }else if(g==='Thumb_Up'){
    if(readAnswer())setHandNotice('Pollice alzato: comando di lettura locale.');
    else setHandNotice('Pollice alzato. Per leggere serve una risposta e una voce italiana locale.');
   }
  }
 };
 useEffect(()=>{
  if(!gestures)return;
  let task,last=0;
  function tick(now){
   if(!live.current||!hand.current)return;
   task=requestAnimationFrame(tick);
   const v=video.current;
   if(now-last<handMeter.sampleMs||!v||v.readyState<2||document.hidden)return;
   last=now;
   try{
    const out=hand.current.recognizeForVideo(v,now);
    const category=out.gestures?.[0]?.[0];
    const state=testGestureState(gestureState.current,category,now);gestureState.current=state;
    if(state.action)callbacks.current?.action(state.action);
   }catch{disableHands();setHandNotice('Il motore dei gesti si è interrotto. I comandi manuali restano disponibili.');}
  }
  task=requestAnimationFrame(tick);return()=>cancelAnimationFrame(task);
 },[gestures]);
 async function ask(e){
  e.preventDefault();const clean=question.trim();if(!selected||clean.length<3||askBusy||speech.listening||vosk.phase!=='idle')return;
  contextVersion.current++;speech.stopVoice();guide.current?.abort();const ctrl=new AbortController();guide.current=ctrl;
  setAsked(clean);setAskBusy(true);setAskError('');setAnswer(null);
  try{
   const result=await request('/api/rag/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({monument:selected.id,question:clean,level:'base'}),signal:ctrl.signal});
   if(!ctrl.signal.aborted){
    setAnswer(result);
    if(autoVoice&&result.state!=='abstain')speech.say(result.answer);
   }
  }catch(e){if(!ctrl.signal.aborted)setAskError(e.message);}
  finally{if(!ctrl.signal.aborted)setAskBusy(false);}
 }
 const speechLabel=speech.mic==='available'?'Italiano sul dispositivo':speech.mic==='downloadable'?'Pacchetto italiano non installato':speech.mic==='downloading'?'Installazione pacchetto in corso':speech.mic==='checking'?'Verifico il supporto locale…':speech.mic==='idle'?'Motori vocali del browser non ancora verificati':'Dettatura locale non disponibile';
 return <div className="hm">
  <header className="hm-head"><div className="hm-head-main"><p className="hm-kicker"><span/> ESPERIENZA 05 · CASO 4.6</p><h1>Il museo <em>che risponde.</em></h1><p>Inquadra un bene, fai una domanda con la voce o con il testo e apri il contenuto in realtà aumentata.</p></div><div className="hm-case"><Icon kind="book" size={24}/><div><b>Museo intelligente</b><span>Ispirato a Yuen et al. · 2025</span></div></div></header>
  <div className="hm-steps" aria-label="Percorso della visita"><span><b>01</b> Inquadra</span><span><b>02</b> Fai una domanda</span><span><b>03</b> Ascolta ed esplora</span></div>
  <div className="hm-columns">
   <section className="hm-panel" aria-labelledby="hm-view-title">
    <div className="hm-headline"><Icon kind="scan"/><div><p>01 · SGUARDO</p><h2 id="hm-view-title">L’occhio della visita</h2></div></div>
    {streamOpen?<figure className="hm-camera"><video ref={video} muted autoPlay playsInline aria-label="Fotocamera del museo" onCanPlay={()=>setReady(true)} onLoadedMetadata={()=>{if(video.current?.videoWidth)setReady(true);}}/><span className="hm-camera-frame" aria-hidden="true"><i/><i/><i/><i/></span><figcaption><i/> Fotocamera attiva</figcaption>{countdown&&<span className="hm-countdown" role="status">Scatto tra un secondo</span>}</figure>
     :photo?<Photo key={photo.url} src={photo.url} label={photo.label} boxes={boxes}/>:reference&&<Photo src={reference.photo.src} label={'Repertorio · '+reference.name}/>}
    {!streamOpen&&<Credit photo={photo?photo.credit:reference?.photo}/>}
    <div className="hm-actions">
     {streamOpen?<><button type="button" className="hm-primary" onClick={snap} disabled={!ready||work||countdown}><Icon kind="camera"/>Scatta e identifica</button><button type="button" className="hm-secondary" onClick={haltStream}><Icon kind="stop"/>Spegni fotocamera</button></>:<button type="button" className="hm-primary" onClick={startCamera} disabled={camPending}><Icon kind="camera"/>{camPending?'Attendo il permesso…':'Attiva fotocamera'}</button>}
     <input ref={fileInput} hidden aria-label="Foto del museo" type="file" accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp" onChange={e=>{const f=e.target.files?.[0];if(f)void analyze(f,f.name);e.target.value='';}}/>
     <button type="button" className="hm-secondary" onClick={()=>fileInput.current?.click()} disabled={work}><Icon kind="image"/>Carica foto</button>
    </div>
    <div className="hm-examples">{reference&&<button type="button" disabled={work} onClick={()=>example(reference)}>Prova {reference.name}</button>}<button type="button" disabled={work} onClick={()=>example(nasa)}>Prova esempio YOLO</button></div>
    {mediaNotice&&<p className="hm-alert" role="alert">{mediaNotice}</p>}
    <section className="hm-gestures" aria-label="Comandi con la mano">
     <div><Icon kind="hand" size={24}/><div><h3>Comandi con la mano</h3><p>Palmo aperto: scatta. Pollice alzato: leggi o ferma la risposta. Tieni il gesto per circa mezzo secondo.</p></div></div>
     {gestures?<button type="button" className="hm-secondary" onClick={()=>{disableHands();setHandNotice('Gesti disattivati.');}}>Disattiva gesti</button>:<button type="button" className="hm-secondary" disabled={!streamOpen||!ready||handPending} onClick={enableHands}>{handPending?'Avvio gesti…':'Attiva gesti MediaPipe'}</button>}
     {handNotice?<p role="status">{handNotice}</p>:<p>Serve la fotocamera e il modello locale MediaPipe. I pulsanti restano sempre disponibili.</p>}
    </section>
    {streamOpen&&photo&&<><Photo key={photo.url} src={photo.url} label={photo.label} boxes={boxes} compact/><Credit photo={photo.credit}/></>}
    <div className="hm-readings">
     <div className="hm-reading" aria-label="Oggetti rilevati con YOLO"><p>OGGETTI · YOLO</p>{work?<span>Rilevamento in corso…</span>:detection?.payload?<><b>{boxes.length?'Oggetti rilevati':'Nessun oggetto rilevato'}</b>{boxes.length>0&&<ul>{boxes.slice(0,12).map((d,i)=><li key={i}>{objectLabels[d.label]||d.label} · {Math.round(d.confidence*100)}%</li>)}</ul>}</>:detection?.detail?<span>{detection.detail}</span>:<span>{engines.vision?.available?'Rilevamento locale disponibile.':'Rilevamento opzionale: attiva YOLO locale.'}</span>}</div>
     <div className="hm-reading" aria-label="Bene identificato con SIFT"><p>BENE · SIFT</p>{work?<span>Confronto con il catalogo…</span>:match?<><b>{match.name}</b><button type="button" className="hm-text" onClick={()=>choose(match.id,'foto')}>Usa per la guida <Icon kind="arrow" size={14}/></button></>:<span>{noMatch?'Nessuna corrispondenza affidabile.':'Identificazione da immagini di riferimento.'}</span>}</div>
    </div>
    <p className="hm-note"><Icon kind="lock" size={15}/> YOLO rileva classi generiche, non l’identità di un bene o di una persona. I fotogrammi dei gesti restano nel browser.</p>
   </section>
   <section className="hm-panel hm-guide" aria-labelledby="hm-guide-title">
    <div className="hm-headline"><Icon kind="mic"/><div><p>02 · ASCOLTO</p><h2 id="hm-guide-title">La voce della guida</h2></div></div>
    <form className="hm-form" onSubmit={ask}>
     <label htmlFor="hm-context">Bene per la guida {ctxFrom==='foto'&&<small>· dalla foto</small>}</label>
     <select id="hm-context" value={selected?.id||''} onChange={e=>choose(e.target.value)}>{points.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
     <label htmlFor="hm-question">Domanda al museo</label>
     <textarea id="hm-question" value={question} onChange={e=>setQuestion(e.target.value)} required minLength={3} maxLength={420} rows={2} placeholder="Es. Da quando è patrimonio UNESCO?"/>
     {facts.length>0&&<div className="hm-suggestions" aria-label="Domande suggerite">{facts.slice(0,3).filter(p=>p.question).map(p=><button type="button" key={p.question} onClick={()=>setQuestion(p.question)}>{p.question}</button>)}</div>}
     <div className="hm-mic">
      <span><Icon kind="mic" size={16}/> {speechLabel}</span>
      {speech.mic==='idle'&&<button type="button" className="hm-secondary" onClick={speech.enableNative}>Verifica voce e dettatura locali</button>}
      {speech.mic==='available'&&<button type="button" className="hm-secondary" disabled={askBusy||vosk.phase!=='idle'} onClick={speech.listening?speech.stopMic:()=>speech.listen(putSpeech)}>{speech.listening?'Ferma microfono':'Detta una domanda'}</button>}
      {speech.mic==='downloadable'&&<button type="button" className="hm-secondary" onClick={speech.install}>Scarica italiano nel browser</button>}
      {speech.mic==='downloading'&&<button type="button" className="hm-secondary" onClick={speech.check}>Verifica pacchetto</button>}
     </div>
     {speech.notice&&<p className="hm-note" role="status">{speech.notice}</p>}
     {vosk.available&&<fieldset className="hm-vosk"><legend>Alternativa vocale · Vosk locale</legend>
       <label className="hm-autoplay"><input type="checkbox" checked={voiceConsent} onChange={e=>{setVoiceConsent(e.target.checked);if(!e.target.checked)vosk.cancel();}}/> Consento a inviare l’audio al server locale dell’app per trascriverlo.</label>
       <input ref={audioFile} hidden type="file" accept=".wav,audio/wav,audio/wave" aria-label="Audio WAV del museo" onChange={e=>{const f=e.target.files?.[0];if(f&&voiceConsent){speech.stopVoice();void vosk.transcribe(f,putSpeech);}e.target.value='';}}/>
       <div className="hm-actions">
        {vosk.phase==='recording'?<button type="button" className="hm-secondary" onClick={vosk.stop}><Icon kind="stop"/>Termina e trascrivi</button>:<button type="button" className="hm-secondary" disabled={!voiceConsent||speech.listening||askBusy||vosk.phase!=='idle'} onClick={()=>{speech.stopVoice();void vosk.start(putSpeech);}}><Icon kind="mic"/>Registra per Vosk</button>}
        <button type="button" className="hm-secondary" disabled={!voiceConsent||speech.listening||askBusy||vosk.phase!=='idle'} onClick={()=>audioFile.current?.click()}>Carica audio WAV</button>
       </div>
       {vosk.note&&<p className="hm-note" role="status">{vosk.note}</p>}
     </fieldset>}
     <button type="submit" className="hm-primary" disabled={askBusy||speech.listening||vosk.phase!=='idle'||question.trim().length<3}>{askBusy?'Consulto le fonti…':'Chiedi al museo'} <Icon kind="arrow"/></button>
    </form>
    <p className="hm-note"><Icon kind="lock" size={15}/> Nessuna dettatura cloud. Con il browser l’audio resta sul dispositivo; con Vosk va solo al server dell’app, dopo il tuo consenso.</p>
    <section className={'hm-answer '+(answer?.state||'')} aria-label="Risposta del museo" aria-live="polite">
     <p className="hm-answer-index">03 · RISPOSTA GUIDATA</p>
     {askBusy?<p role="status">Ricerca documentale in corso…</p>:askError?<p className="hm-alert" role="alert">{askError}</p>:answer?<><h3>{quoteStates[answer.state]}</h3><p className="hm-asked">{asked}</p><p className="hm-answer-text">{answer.answer}</p>
       {answer.state==='generated'&&answer.model&&<p className="hm-note">{answer.model} · brani recuperati dal catalogo</p>}
       <Evidence rows={answer.citations}/>
       {answer.state!=='abstain'&&<div className="hm-listen">{speech.voice?<button type="button" className="hm-secondary" onClick={readAnswer}><Icon kind={speech.speaking?'stop':'sound'}/>{speech.speaking?'Ferma lettura':'Ascolta la risposta'}</button>:<p>{speech.mic==='idle'?'Verifica prima la voce locale oppure leggi qui la risposta.':'Voce italiana locale non rilevata: puoi leggere qui la risposta.'}</p>}</div>}
      </>:<><h3>Il racconto parte dalle fonti.</h3><p>{engines.rag?.available?'Il modello locale può formulare una risposta dai brani pertinenti.':'Senza modello locale la guida riporta i brani pertinenti; se non bastano, si astiene.'}</p></>}
    </section>
    {speech.voice&&<label className="hm-autoplay"><input type="checkbox" checked={autoVoice} onChange={e=>setAutoVoice(e.target.checked)}/> Leggi automaticamente con la voce locale</label>}
    {selected&&<div className="hm-actions hm-immersive"><button type="button" className="hm-primary" onClick={()=>{speech.stopMic();speech.stopVoice();vosk.cancel();xr(selected,'ar');}}><Icon kind="cube"/> Apri il bene in AR</button><button type="button" className="hm-secondary" onClick={()=>open(selected)}>Scheda e fonti</button></div>}
   </section>
  </div>
  <p className="hm-foot">Esperienza portfolio ispirata all’integrazione fra visione, interazione e guida documentata del caso 4.6. I modelli usati qui non riproducono il dataset né il sistema originale.</p>
 </div>;
}
