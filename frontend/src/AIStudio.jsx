import React,{useEffect,useRef,useState} from 'react';
import './aiStudio.css';

const glyph={
 scan:'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3m0-4h18',
 image:'M3 4h18v16H3V4Zm0 12 5-5 4 4 3-3 6 6M16 8h.01',
 arrow:'M4 12h16m-6-6 6 6-6 6', up:'M7 17 17 7M7 7h10v10',
 book:'M12 7c-2-3-7-4-10-3v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-3-1-8 0-10 3Zm0 0v14',
 layers:'M3 9 12 4l9 5-9 5-9-5zm0 4 9 5 9-5M3 17l9 5 9-5',
 shield:'M12 22S20 18 20 11V5l-8-3-8 3v6c0 5 4 9 8 11Zm-3-10 2 2 4-4',
 chat:'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4 5h8m-8 3h5'
};
const localClasses={person:'Persona',bicycle:'Bicicletta',car:'Auto',bus:'Autobus',truck:'Camion',dog:'Cane',cat:'Gatto',bottle:'Bottiglia',bench:'Panchina','traffic light':'Semaforo',umbrella:'Ombrello',backpack:'Zaino',chair:'Sedia'};
const boxColors=['#caffaa','#f9d085','#bbebff','#f4beed','#fff0a0','#aeefce'];
const states={
 generated:{label:'Risposta generata',name:'LLM locale + RAG',desc:'Risposta formulata dal modello locale usando i brani recuperati.'},
 extractive:{label:'Risposta estrattiva',name:'Solo fonti · nessuna generazione LLM',desc:'Il testo proviene dal repertorio documentale, non da una generazione del modello.'},
 abstain:{label:'Non documentata',name:'Dati insufficienti',desc:'Non risultano evidenze sufficienti per una risposta affidabile.'}
};
const levels=[['base','Breve'],['tutti','Per tutti'],['approfondito','Approfondito'],['ragazzi','Per ragazzi']];
const YOLO_DEMO={src:'/media/yolo-astronauta.jpg',label:'Esempio YOLO: astronauta NASA',credit:{author:'NASA (via scikit-image)',url:'https://flic.kr/p/r9qvLn',license:'Pubblico dominio'}};
function Icon({kind,size=20}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={glyph[kind]}/></svg>;}
function uri(u){try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:null;}catch{return null;}}
function Credit({photo}){
 if(!photo?.author)return null;
 const source=uri(photo.url),license=uri(photo.licenseUrl);
 return <div className="ais-credit"><span>{source?<a href={source} target="_blank" rel="noreferrer">{photo.author}</a>:photo.author}</span>{photo.license&&<> · {license?<a href={license} target="_blank" rel="noreferrer">{photo.license}</a>:photo.license}</>}</div>;
}
async function request(path,init={}){
 const res=await fetch(path,init);const data=await res.json().catch(()=>({}));
 if(!res.ok){
  const msg=typeof data.detail==='string'?data.detail:[400,415,422].includes(res.status)?'I dati non risultano validi. Controlla immagine o domanda.':'Il servizio locale non ha risposto. Riprova.';
  const e=Error(msg);e.status=res.status;throw e;
 }
 return data;
}
function DetectionBoxes({detections,dims,active}){
 if(!dims||!detections?.length)return null;
 const [w,h]=dims,r=Math.max(w,h)/78;const pct=v=>Math.min(1,Math.max(0,v));
 return <svg className="ais-detection-overlay" aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
  {detections.map((d,i)=>{
   const b=d.box;if(!b||![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return null;
   const x=pct(b.x)*w,y=pct(b.y)*h,ww=Math.min(w-x,pct(b.width)*w),hh=Math.min(h-y,pct(b.height)*h);
   const color=boxColors[i%boxColors.length],emphasis=active===i;
   return <g key={i} opacity={active===null||emphasis?1:.35}>
    <rect x={x} y={y} width={ww} height={hh} rx={2} fill={color} fillOpacity={emphasis?.23:.09} stroke={color} strokeWidth={emphasis?3.5:2} vectorEffect="non-scaling-stroke"/>
    <circle cx={x+r+2} cy={y+r+2} r={r} fill={color}/><text x={x+r+2} y={y+r+2} textAnchor="middle" dominantBaseline="central" fill="#192d24" fontFamily="system-ui, sans-serif" fontWeight="800" fontSize={r}>{i+1}</text>
   </g>;
  })}
 </svg>;
}
function Evidence({citations}){
 const rows=Array.isArray(citations)?citations.filter(x=>x&&x.name):[];
 if(!rows.length)return null;
 return <section className="ais-evidence" aria-label="Fonti della risposta"><h4>Fonti della risposta</h4>
  <ol>{rows.map((src,i)=>{
   const href=uri(src.url);
   return <li key={(src.id||'fonte')+i}><span className="ais-ref">{String(i+1).padStart(2,'0')}</span><div>
    {href?<a href={href} target="_blank" rel="noreferrer">{src.name}<Icon kind="up" size={14}/></a>:<strong>{src.name}</strong>}
    {src.excerpt&&<blockquote>{src.excerpt}</blockquote>}
   </div></li>;
  })}</ol>
 </section>;
}
export default function AIStudio({points,initial,open}) {
 const featured=points.find(p=>p.id==='monte')||points.find(p=>!p.personal)||points[0];
 const [status,setStatus]=useState({vision:null,rag:null}),[checks,setChecks]=useState(0);
 const [photo,setPhoto]=useState(null),[dims,setDims]=useState(null),[activeBox,setActiveBox]=useState(null);
 const [detection,setDetection]=useState(null),[recognition,setRecognition]=useState(null),[fileIssue,setFileIssue]=useState(''),[loadingSample,setLoadingSample]=useState(false);
 const [context,setContext]=useState(initial?.id||featured?.id||''),[level,setLevel]=useState('base'),[question,setQuestion]=useState(''),[asked,setAsked]=useState(''),[answer,setAnswer]=useState(null),[askError,setAskError]=useState(''),[asking,setAsking]=useState(false);
 const imageInput=useRef(null),objectUrl=useRef(null),visReq=useRef(null),ragReq=useRef(null),contextVersion=useRef(0);
 const selected=points.find(p=>p.id===context)||featured;
 const facts=Array.isArray(selected?.facts)?selected.facts:[];
 const guesses=selected?.id==='monte'?[...facts].sort((a,b)=>Number(/UNESCO|costruire/i.test(b.question))-Number(/UNESCO|costruire/i.test(a.question))).slice(0,3):facts.slice(0,3);
 const boxes=detection?.value?.detections||[], matched=points.find(p=>p.id===recognition?.value?.monument);
 const responseType=states[answer?.state];
 const visionBusy=detection?.type==='working'||recognition?.type==='working'||loadingSample;
 useEffect(()=>{
  const controller=new AbortController();const {signal}=controller;
  for(const [key,path] of [['vision','/api/vision/status'],['rag','/api/rag/status']]){
   request(path,{signal}).then(v=>{if(!signal.aborted)setStatus(a=>({...a,[key]:v}));}).catch(()=>{if(!signal.aborted)setStatus(a=>({...a,[key]:{available:false,note:'Non riesco a verificare lo stato del modulo.'}}));});
  }
  return()=>controller.abort();
 },[checks]);
 useEffect(()=>()=>{visReq.current?.abort();ragReq.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[]);
 function choose(id){
  if(id===selected?.id)return;
  contextVersion.current++;ragReq.current?.abort();setContext(id);setAnswer(null);setAsked('');setAskError('');setAsking(false);
 }
 async function calculate(blob,label,credit,control=null){
  if(control?.signal.aborted)return;
  if(blob.size>8*1024*1024){setFileIssue('La foto supera il limite di 8 MB.');setLoadingSample(false);return;}
  if(blob.type&&!['image/jpeg','image/png','image/webp'].includes(blob.type)){setFileIssue('Scegli un’immagine JPG, PNG o WebP.');setLoadingSample(false);return;}
  if(!control){visReq.current?.abort();control=new AbortController();visReq.current=control;}
  const {signal}=control;
  const revision=contextVersion.current;
  if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);
  objectUrl.current=URL.createObjectURL(blob);
  setPhoto({url:objectUrl.current,label,credit});setDims(null);setActiveBox(null);setFileIssue('');
  setDetection({type:'working'});setRecognition({type:'working'});setLoadingSample(false);
  const init={method:'POST',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob,signal};
  await Promise.all([
   request('/api/vision/detect',init).then(v=>{if(!signal.aborted){setDetection({type:'result',value:v});setStatus(a=>({...a,vision:{...a.vision,available:true,engine:v.engine}}));}}).catch(e=>{if(!signal.aborted){setDetection({type:e.status===503?'disabled':'error',detail:e.message});if(e.status===503)setStatus(a=>({...a,vision:{...a.vision,available:false,note:e.message}}));}}),
   request('/api/recognize?mode=catalogo',init).then(v=>{
     if(signal.aborted)return;
     setRecognition({type:'result',value:v});
     if(v.monument&&points.some(p=>p.id===v.monument)&&revision===contextVersion.current)choose(v.monument);
   }).catch(e=>{if(!signal.aborted)setRecognition({type:'error',detail:e.message});})
  ]);
 }
 async function example(src,label,credit){
  visReq.current?.abort();
  const control=new AbortController();visReq.current=control;setLoadingSample(true);setFileIssue('');setDetection(null);setRecognition(null);setActiveBox(null);
  try{
   const r=await fetch(src,{signal:control.signal});
   if(!r.ok)throw Error('La foto di esempio non è disponibile.');
   await calculate(await r.blob(),label,credit,control);
  }catch(e){if(!control.signal.aborted){setLoadingSample(false);setFileIssue(e.message);}}
 }
 async function ask(e){
  e.preventDefault();const clean=question.trim();
  if(!selected||clean.length<3||asking)return;
  contextVersion.current++;
  const ctl=new AbortController();ragReq.current?.abort();ragReq.current=ctl;
  setAsked(clean);setAskError('');setAsking(true);setAnswer(null);
  try{
   const out=await request('/api/rag/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({monument:selected.id,level,question:clean}),signal:ctl.signal});
   if(!ctl.signal.aborted)setAnswer(out);
  }catch(e){if(!ctl.signal.aborted)setAskError(e.message);}
  finally{if(!ctl.signal.aborted)setAsking(false);}
 }
 return <div className="ais">
  <header className="ais-header">
   <div><p className="ais-kicker"><span className="ais-overline"/> STUDIO IA <b>05 / HERITAGEAI</b></p>
    <h1>Leggi le immagini.<br/><em>Interroga le fonti.</em></h1>
    <p>Un banco di prova per vedere cosa rileva YOLO, cosa riconosce il catalogo e quali risposte sono sostenute da fonti.</p>
   </div>
   <div className="ais-instrument" aria-label="Stato dei motori IA">
    <div className="ais-instrument-head"><Icon kind="layers" size={19}/><span>STATO DEI MOTORI</span><button type="button" className="ais-refresh" onClick={()=>setChecks(c=>c+1)}>Verifica</button></div>
    <div><i className={status.vision?.available?'ok':''}/><span><b>YOLO locale</b><small>{status.vision?.available?'Rilevamento disponibile':status.vision?'Da attivare':'Controllo in corso'}</small></span></div>
    <div><i className={status.rag?.available?'ok':''}/><span><b>LLM locale + ricerca RAG</b><small>{status.rag?.available?'Generazione disponibile':status.rag?'Ricerca documentale senza LLM':'Controllo in corso'}</small></span></div>
    <p><Icon kind="shield" size={14}/> Nessuna API cloud richiesta.</p>
   </div>
  </header>

  <div className="ais-columns">
   <section className="ais-lab" aria-labelledby="ais-vision-heading">
    <div className="ais-section-top"><span className="ais-index">01</span><div><span className="ais-overline-text">VISIONE ARTIFICIALE</span><h2 id="ais-vision-heading">Analizza un’immagine</h2></div><Icon kind="scan" size={23}/></div>
    <figure className={'ais-photo'+(photo?' has-photo':'')}>
     {(photo||featured)&&<img
      src={photo?.url||featured?.photo?.src} alt={photo?.label||featured?.name||'Foto di repertorio'}
      onLoad={e=>{if(photo)setDims([e.currentTarget.naturalWidth,e.currentTarget.naturalHeight]);}}/>}
     <span className="ais-photo-shade" aria-hidden="true"/>
     {photo&&<DetectionBoxes detections={boxes} dims={dims} active={activeBox}/>}
     <figcaption className="ais-photo-caption"><span><i/> {photo?(visionBusy?'Immagine in analisi':'Foto analizzata'):'Repertorio · anteprima'}</span><span>{photo?.label||featured?.name}</span></figcaption>
     {visionBusy&&<span className="ais-photo-busy" role="status">Analisi in corso…</span>}
    </figure>
    <Credit photo={photo?photo.credit:featured?.photo}/>
    <div className="ais-vision-tools">
      <input ref={imageInput} hidden aria-label="Foto per Studio IA" type="file" accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp" onChange={e=>{const f=e.target.files?.[0];if(f)void calculate(f,f.name);e.target.value='';}}/>
      <button type="button" className="ais-primary" onClick={()=>imageInput.current?.click()}><Icon kind="image" size={17}/>Carica foto</button>
      {featured&&<button type="button" className="ais-secondary" onClick={()=>example(featured.photo.src,'Esempio: '+featured.name,featured.photo)} disabled={loadingSample}>Prova {featured.name}</button>}
      <button type="button" className="ais-secondary" onClick={()=>example(YOLO_DEMO.src,YOLO_DEMO.label,YOLO_DEMO.credit)} disabled={loadingSample}>Prova esempio YOLO</button>
    </div>
    {fileIssue&&<p className="ais-warning" role="alert">{fileIssue}</p>}
    <p className="ais-hint">JPG, PNG o WebP · max 8 MB. Le etichette YOLO non sono nomi di monumenti.</p>
    <section className="ais-result vision" aria-label="Esito rilevamento YOLO">
     <header><span className="ais-result-tag">RILEVAMENTO GENERICO</span><h3>Cosa c’è nella foto</h3></header>
     {!detection?<p>YOLO individua oggetti come persone, biciclette e veicoli. Non assegna un nome al bene culturale.</p>
      :detection.type==='working'?<p role="status">YOLO sta cercando oggetti…</p>
      :detection.type==='disabled'?<p className="ais-warning" role="status">YOLO non attivo. {detection.detail} Il confronto con il catalogo resta indipendente.</p>
      :detection.type==='error'?<p className="ais-warning" role="alert">{detection.detail}</p>
      :boxes.length>0?<><div className="ais-list" aria-label="Oggetti rilevati">{boxes.map((d,i)=><button type="button" key={i} aria-pressed={activeBox===i} onClick={()=>setActiveBox(activeBox===i?null:i)} style={{'--ais-box':boxColors[i%boxColors.length]}}>
       <b>{i+1}</b><span>{localClasses[d.label]||d.label}</span><small>{Number.isFinite(d.confidence)?Math.round(d.confidence*100)+'%':'—'}</small>
      </button>)}</div><p className="ais-hint">{detection.value.engine||'YOLO'}. Il valore è la confidenza del modello sul singolo oggetto, non un’accuratezza misurata.</p></>
      :<p role="status">Nessun oggetto rilevato con la soglia del modello.</p>}
    </section>
    <section className="ais-result identity" aria-label="Esito identificazione catalogo">
     <header><span className="ais-result-tag">IDENTIFICAZIONE NEL CATALOGO</span><h3>Quale bene potrebbe essere</h3></header>
     {!recognition?<p>Il confronto geometrico SIFT confronta la foto con le immagini di riferimento dei beni.</p>
      :recognition.type==='working'?<p role="status">Confronto con il catalogo in corso…</p>
      :recognition.type==='error'?<p className="ais-warning" role="alert">{recognition.detail}</p>
      :matched?<div className="ais-match" role="status"><strong>{matched.name}</strong><span>{recognition.value.matches} punti coerenti · SIFT</span><button type="button" className="ais-text-button" onClick={()=>{choose(matched.id);document.getElementById('ais-question')?.focus();}}>Usa nella guida <Icon kind="arrow" size={15}/></button><button type="button" className="ais-text-button" onClick={()=>open(matched)}>Apri scheda <Icon kind="up" size={15}/></button></div>
      :<p role="status">Nessuna corrispondenza affidabile nel catalogo. Il risultato YOLO non identifica il bene.</p>}
    </section>
   </section>

   <section className="ais-guide" aria-labelledby="ais-guide-heading">
    <div className="ais-section-top"><span className="ais-index">02</span><div><span className="ais-overline-text">RICERCA E GENERAZIONE</span><h2 id="ais-guide-heading">Chiedi alle fonti</h2></div><Icon kind="book" size={23}/></div>
    <p className="ais-guide-intro">La guida cerca i brani pertinenti. Se il modello locale è attivo, formula la risposta con le fonti recuperate. Altrimenti mostra i brani o segnala che non bastano.</p>
    <form className="ais-form" onSubmit={ask}>
     <label htmlFor="ais-context">Bene della guida</label>
     <select id="ais-context" value={selected?.id||''} onChange={e=>choose(e.target.value)}>{points.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
     <label htmlFor="ais-level">Livello della risposta</label>
     <select id="ais-level" value={level} onChange={e=>setLevel(e.target.value)}>{levels.map(([value,name])=><option key={value} value={value}>{name}</option>)}</select>
     <label htmlFor="ais-question">Domanda per le fonti</label>
     <textarea id="ais-question" value={question} maxLength={420} onChange={e=>setQuestion(e.target.value)} required rows={2} placeholder={selected?.id==='monte'?'Es. Da quando è patrimonio UNESCO?':'Scrivi una domanda sul bene selezionato'}/>
     {guesses.length>0&&<div className="ais-suggestions" aria-label="Domande suggerite">{guesses.filter(x=>x.question).map((x,i)=><button key={i} type="button" onClick={()=>{setQuestion(x.question);document.getElementById('ais-question')?.focus();}}>{x.question}</button>)}</div>}
     <button type="submit" className="ais-primary" disabled={asking||question.trim().length<3}><Icon kind="chat" size={17}/>{asking?'Consultazione…':'Chiedi alle fonti'}</button>
    </form>
    {status.rag&&!status.rag.available&&<p className="ais-hint">LLM non attivo: la guida cita solo i brani pertinenti. {status.rag.note||''}</p>}
    <div className={'ais-answer'+(answer?' state-'+answer.state:'')} aria-live="polite">
     {asking?<p role="status">Sto cercando i brani pertinenti…</p>
      :askError?<p className="ais-warning" role="alert">{askError}</p>
      :answer&&responseType?<><span className="ais-answer-state">{responseType.label}</span><p className="ais-answer-mode">{responseType.name}{answer.state==='generated'&&answer.model?' · '+answer.model:''}</p>
        <p className="ais-asked">{asked}</p><p className="ais-answer-text">{answer.answer}</p>
        <p className="ais-hint">{responseType.desc}</p><Evidence citations={answer.citations}/></>
      :<><Icon kind="book" size={23}/><b>Le prove vengono prima della risposta.</b><p>Le fonti e gli estratti compariranno qui dopo la consultazione.</p></>}
    </div>
   </section>
  </div>
  <footer className="ais-footer"><Icon kind="shield" size={19}/><p><strong>Tre compiti, tre risultati.</strong> YOLO rileva oggetti, il confronto geometrico identifica un bene nel catalogo e la guida risponde sul bene selezionato. Nessuno dei tre sostituisce la verifica delle fonti.</p></footer>
 </div>;
}
