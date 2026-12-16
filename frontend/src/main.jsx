import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import Visita from './Visita.jsx';
import Lab from './Lab.jsx';
import XrHub from './xr/XrHub.jsx';
import AIStudio from './AIStudio.jsx';

import Capitolo from './cases/Capitolo.jsx';

const nav=[['visit','Visita','scan'],['cases','Capitolo 4','book'],['xr','AR · VR · MR','cube'],['studio','Studio IA','scan'],['home','Esplora','compass'],['catalog','Catalogo','folder'],['scan','Riconosci','scan'],['guide','Guida','chat'],['map','Percorsi','pin'],['thesis','La tesi','book'],['lab','Laboratorio','cube']];
const mainNav=new Set(['visit','catalog','cases','studio','xr']);
const icons={compass:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm3.5-13.5L14 14l-5.5 1.5L10 10l5.5-1.5Z',scan:'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3m0-4h18',chat:'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4 5h8m-8 3h5',pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',book:'M12 7c-2-3-7-4-10-3v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-3-1-8 0-10 3Zm0 0v14',arrow:'M3 12h17m-6-6 6 6-6 6',up:'M7 17 17 7M7 7h10v10',audio:'M3 9v6h4l5 4V5L7 9H3Zm13 0c2 2 2 4 0 6m3-9c4 4 4 8 0 12',cube:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10v10m9-15-9 5-9-5',folder:'M3 6h7l3 3h8v11H3V6Zm5 10 4-4 4 4m-4-4v7',close:'m6 6 12 12M18 6 6 18',clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2',image:'M3 4h18v16H3V4Zm0 12 5-5 4 4 3-3 6 6M16 8h.01'};
function I({n,size=21}){return <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[n]||icons.arrow}/></svg>}
async function api(path,body,mime='application/json',options={}){
  const init=body===undefined?{...options}:{method:'POST',headers:{'Content-Type':mime},body:mime==='application/json'?JSON.stringify(body):body,...options};
  const r=await fetch('/api/'+path,init);
  if(!r.ok){const v=await r.json().catch(()=>({})); throw Error(typeof v.detail==='string'?v.detail:'Non riesco a completare la richiesta. Riprova.');}
  return r.status===204?null:r.json();
}
function Tiny({children}){return <span className="tiny">{children}</span>}
function PhotoCredit({photo}){if(!photo.url)return <span className="photocredit">{photo.author}</span>;return <span className="photocredit">Foto: <a href={photo.url} target="_blank" rel="noreferrer">{photo.author}</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a></span>}
function Title({label,title,detail}){return <header className="page-title"><Tiny>{label}</Tiny><h1>{title}</h1><p>{detail}</p></header>}
function Source({data}){return data&&<a className="source" href={data.url} target="_blank" rel="noreferrer">{data.name} <I n="up" size={14}/></a>}
function Cards({points,open}){return <div className="cards">{points.map(p=><article className="place" key={p.id}><button className="cover" onClick={()=>open(p)} aria-label={'Apri '+p.name}><img src={p.photo.src} alt={p.name} loading="lazy"/><span>{p.tag}</span></button><div className="place-inner"><Tiny>{p.city} · {p.period}</Tiny><h3>{p.name}</h3><p>{p.summary}</p><div className="card-end"><button className="link" onClick={()=>open(p)}>Esplora la scheda <I n="arrow" size={17}/></button><PhotoCredit photo={p.photo}/></div></div></article>)}</div>}
function Home({points,go,open}){
 const p=points.find(p=>p.id==='monte');
 return <><section className="hero"><div className="hero-copy"><Tiny><span className="pin-dot"/> PROGETTO TESI · ATLANTE ESTENDIBILE</Tiny><h1>Il patrimonio,<br/><em>da vicino.</em></h1><p>Una fotografia diventa l’inizio di una visita. Riconosci i monumenti, fai domande con fonti alla mano e osserva la loro forma in 3D.</p><div className="actions"><button className="primary" onClick={()=>go('scan')}><I n="scan"/> Riconosci una foto</button><button className="quiet" onClick={()=>go('thesis')}>Scopri la ricerca <I n="arrow" size={17}/></button></div></div><figure className="hero-image">{p&&<><img src={p.photo.src} alt="Le torri ottagonali in pietra di Castel del Monte"/><figcaption><div><Tiny>01 / ALTA MURGIA</Tiny><strong>Castel del Monte</strong></div><PhotoCredit photo={p.photo}/></figcaption></>}</figure></section>
 <div className="section-lead"><div><Tiny>CATALOGO PILOTA</Tiny><h2>Inizia da tre luoghi</h2></div><button className="link" onClick={()=>go('catalog')}>Apri il catalogo <I n="arrow" size={18}/></button></div><Cards points={points.slice(0,3)} open={open}/>
 <div className="research-banner"><I n="book" size={29}/><div><strong>Dalla revisione scientifica all’esperienza utente</strong><p>Un progetto portfolio basato sulla tesi di Sonia Auciello, Università degli Studi di Bari Aldo Moro.</p></div><button className="link" onClick={()=>go('thesis')}>La tesi <I n="arrow"/></button></div></>;
}
function readFile(f){return new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(",")[1]);reader.onerror=()=>fail(Error("Non riesco a leggere il file."));reader.readAsDataURL(f)})}
function CatalogPage({points,open,refresh,seed,canEdit}){
 const [q,setQ]=useState(''),[scope,setScope]=useState('tutti'),[form,setForm]=useState(Boolean(seed)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[remove,setRemove]=useState(null);
 const filtered=points.filter(p=>(scope!=='personale'||p.personal)&&[p.name,p.city,p.tag,p.kind,p.area].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
 async function save(e){
  e.preventDefault();const d=new FormData(e.currentTarget);setError('');setBusy(true);
  try{
   const files=d.getAll("images").filter(f=>f instanceof File&&f.size>0);
   if(files.length<1||files.length>3||files.some(f=>f.size>4194304))throw Error("Scegli da 1 a 3 foto, massimo 4 MB ciascuna.");
   const get=k=>String(d.get(k)||"").trim();
   const payload={name:get("name"),city:get("city"),kind:get("kind"),description:get("description"),source_name:get("source_name"),source_url:get("source_url"),images:await Promise.all(files.map(readFile))};
   for(const k of ["lat","lng"])if(get(k))payload[k]=Number(get(k).replace(",","."));
   const result=await api("catalog",payload);await refresh();
   setForm(false);setScope('personale');setQ('');setNotice("Scheda salvata: "+result.name);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function deleteItem(){
  if(!remove)return;setBusy(true);setError('');
  try{await api("catalog/"+remove.id,undefined,'application/json',{method:"DELETE"});await refresh();setNotice("Scheda rimossa.");setRemove(null);}
  catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <><Title label={canEdit?"CATALOGO ESTENDIBILE":"CATALOGO DELLA VISITA"} title={canEdit?"Il tuo atlante culturale.":"Esplora la collezione."} detail={canEdit?"Cerca fra i beni pronti o aggiungi monumenti, opere e reperti con le tue foto di riferimento. Le schede personali restano su questo computer.":"Cerca fra le schede della mostra pilota. Il catalogo è consultabile senza account e non può essere modificato dai visitatori."}/>
 <div className="catalog-tools"><label>Cerca nome, luogo o categoria<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Es. Bari o reperto"/></label>{canEdit&&<><label>Mostra<select value={scope} onChange={e=>setScope(e.target.value)}><option value="tutti">Tutte le schede</option><option value="personale">Le mie schede</option></select></label><button className="primary" onClick={()=>{setForm(x=>!x);setNotice('');setError('')}}>{form?"Chiudi modulo":"Aggiungi un bene"} <I n="folder"/></button></>}</div>
 {notice&&<p role="status" className="match personal-feedback">{notice}</p>}
 {error&&<p role="alert" className="notice personal-feedback">{error}</p>}
 {canEdit&&form&&<section className="paper catalog-editor"><div className="paper-head"><I n="folder"/><h2>Nuova scheda personale</h2></div><form onSubmit={save} className="catalog-form">
 <label>Nome del bene<input name="name" minLength={2} maxLength={100} defaultValue={seed||''} required/></label><label>Luogo o museo<input name="city" minLength={2} maxLength={80} required/></label>
 <label>Categoria<select name="kind">{["Monumento","Opera d’arte","Reperto","Museo","Altro"].map(k=><option key={k}>{k}</option>)}</select></label>
 <label className="whole">Descrizione<textarea name="description" rows={4} minLength={15} maxLength={2500} required placeholder="Che cosa si sa di questo bene?"/></label>
 <label>Nome della fonte (facoltativo)<input name="source_name" maxLength={150}/></label><label>Indirizzo HTTPS della fonte (facoltativo)<input name="source_url" type="url" maxLength={600}/></label>
 <label>Latitudine (facoltativa)<input name="lat" type="number" step="any" min="-90" max="90"/></label><label>Longitudine (facoltativa)<input name="lng" type="number" step="any" min="-180" max="180"/></label>
 <label className="whole">Foto di riferimento (da 1 a 3)<input name="images" type="file" multiple required accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp"/><span className="minor">Usa foto nitide di angolazioni diverse, solo se ne hai il diritto. Le foto di riferimento vengono salvate in locale.</span></label>
 <button className="primary" disabled={busy}>{busy?'Salvataggio…':'Salva nel catalogo'} <I n="arrow"/></button></form></section>}
 <div className="section-lead"><div><Tiny>{filtered.length} SCHEDE</Tiny><h2>Beni nel catalogo</h2></div></div>{filtered.length?<Cards points={filtered} open={open}/>:<p className="quiet-note">Nessun bene con questi filtri.</p>}
 {canEdit&&scope==='personale'&&filtered.length>0&&<div className="personal-manage"><Tiny>GESTIONE LOCALE</Tiny>{filtered.map(x=><button type="button" className="quiet" key={x.id} onClick={()=>setRemove(x)}>Rimuovi {x.name}</button>)}</div>}
 {canEdit&&remove&&<section className="notice" role="alert"><p>Rimuovere «{remove.name}» e le relative foto da questo computer?</p><div className="actions"><button className="quiet" onClick={()=>setRemove(null)}>Annulla</button><button className="primary" disabled={busy} onClick={deleteItem}>Rimuovi la scheda</button></div></section>}</>
}
function Scan({points,open,goCatalog,canEdit}){
 const [img,setImg]=useState(null), [result,setResult]=useState(null), [error,setError]=useState(''), [busy,setBusy]=useState(false);
 const [mode,setMode]=useState('auto'),[model,setModel]=useState(null);
 const url=useRef(null), input=useRef(null), active=useRef(null);
 useEffect(()=>{const ctl=new AbortController();api('landmarks',undefined,'application/json',{signal:ctl.signal}).then(setModel).catch(()=>{});return()=>ctl.abort()},[]);

 useEffect(()=>()=>{if(url.current)URL.revokeObjectURL(url.current);active.current?.abort();},[]);
 async function run(blob,label,selectedMode=mode){
  active.current?.abort();
  const controller=new AbortController();active.current=controller;
  if(url.current)URL.revokeObjectURL(url.current);
  url.current=URL.createObjectURL(blob);
  setImg({url:url.current,label});setBusy(true);setError('');setResult(null);
  try{
   if(blob.size>8*1024*1024)throw Error('La foto supera il limite di 8 MB.');
   const v=await api('recognize?mode='+selectedMode,blob,blob.type||'application/octet-stream',{signal:controller.signal});
   if(!controller.signal.aborted)setResult(v);
  }catch(e){if(!controller.signal.aborted)setError(e.message)}
  finally{if(!controller.signal.aborted)setBusy(false)}
 }
 async function example(p){try{const r=await fetch(p.photo.src);if(!r.ok)throw Error('Esempio non disponibile.');await run(await r.blob(),p.name);}catch(e){setError(e.message)}}
 const match=points.find(p=>p.id===result?.monument);
 return <><Title label="LABORATORIO · VISIONE ARTIFICIALE" title="Che bene è?" detail="Carica una foto o usa un esempio. Puoi confrontarla con le immagini di riferimento; un’ipotesi non equivale a un’identificazione."/>
 <div className="two scan-grid"><section className="paper"><div className="paper-head"><I n="scan"/><h2>Foto da analizzare</h2></div>
 {img?<figure className="scan-image"><img src={img.url} alt={img.label}/><figcaption>{img.label}</figcaption></figure>:<div className="drop"><I n="image" size={43}/><strong>Inizia da una fotografia</strong><p>JPG, PNG o WebP · massimo 8 MB</p></div>}
 <label className="model-select">Metodo di riconoscimento<select value={mode} disabled={busy} onChange={e=>{setMode(e.target.value); setError('');setResult(null)}}><option value="auto">Automatico: catalogo, poi modello Europa</option><option value="catalogo">Solo catalogo e foto di riferimento</option>{model?.available&&<option value="ampio">Solo modello Europa</option>}</select></label>
 {model&&!model.available&&<p className="minor model-note">Il modello Europa non è attivo. Puoi usarlo dopo aver eseguito lo script di installazione del modello e riavviato l’app.</p>}
 <input ref={input} hidden aria-label="Foto da riconoscere" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={e=>{const f=e.target.files?.[0];if(f)void run(f,f.name);e.target.value='';}}/>
 <button className="primary" onClick={()=>input.current.click()}><I n="folder"/> Carica una foto</button>
 </section><section className="paper"><div className="paper-head"><I n="compass"/><h2>Risultato</h2></div>
 {busy?<p role="status">Confronto in corso…</p>:error?<div className="notice" role="alert">{error}</div>:!result?<div className="quiet-note">Qui comparirà la scheda del bene se il confronto trova una corrispondenza affidabile.</div>:match?<div aria-live="polite" className="match"><Tiny>CORRISPONDENZA TROVATA</Tiny><h3>{match.name}</h3><p>{result.matches} punti coerenti · {result.method}. Non è una percentuale di accuratezza.</p><button className="primary" onClick={()=>open(match)}>Apri la scheda <I n="arrow"/></button></div>:result.suggestion?<div role="status" className="notice"><Tiny>IPOTESI DEL MODELLO EUROPA</Tiny><h3>{result.suggestion.name}</h3><p>{result.suggestion.note}</p><div className="actions"><a className="quiet" target="_blank" rel="noreferrer" href={'https://it.wikipedia.org/w/index.php?search='+encodeURIComponent(result.suggestion.name)}>Verifica il nome <I n="up" size={16}/></a>{canEdit&&<button className="primary" onClick={()=>goCatalog(result.suggestion.name)}>Aggiungi una scheda</button>}</div></div>:<div role="status" className="notice"><strong>Bene non riconosciuto</strong><p>Non ho una corrispondenza affidabile. Prova un’altra inquadratura oppure usa una delle foto di esempio.</p><button className="quiet" onClick={()=>goCatalog('')}>Apri il catalogo</button></div>}
 <p className="minor">Il confronto locale usa le tue immagini di riferimento. Il modello Europa propone ipotesi, non identifica ogni monumento o opera.</p></section></div>
 <div className="section-lead"><div><Tiny>PROVA SUBITO</Tiny><h2>Foto di esempio</h2></div></div>
 {model?.available&&<button className="quiet" type="button" disabled={busy} onClick={async()=>{try{const r=await fetch('/media/bigben.jpg');if(!r.ok)throw Error('Esempio non disponibile.');await run(await r.blob(),'Foto europea di esempio', 'ampio')}catch(e){setError(e.message)}}}>Prova una foto fuori catalogo <I n="arrow" size={18}/></button>}
 <p className="minor">Foto europea di esempio: <a href="https://commons.wikimedia.org/wiki/File:Big_Ben_Elizabeth_Tower_Full_View.JPG" target="_blank" rel="noreferrer">Chitetskoy, Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.</p>
 <div className="choices">{points.filter(p=>!p.personal).map(p=><button key={p.id} onClick={()=>example(p)}><img src={p.photo.src} alt=""/><span>Prova {p.name}</span><I n="arrow" size={18}/></button>)}</div></>
}
function useSpeech(){
 const [speaking,setSpeaking]=useState(false);
 useEffect(()=>()=>window.speechSynthesis?.cancel(),[]);
 return {speaking,available:'speechSynthesis' in window,say(text){
  if(!window.speechSynthesis)return;
  if(speaking){window.speechSynthesis.cancel();setSpeaking(false);return;}
  window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='it-IT';u.rate=.95;
  const italian=window.speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('it'));if(italian)u.voice=italian;
  u.onend=u.onerror=()=>setSpeaking(false);setSpeaking(true);window.speechSynthesis.speak(u);
 }};
}
function Guide({points,selected,setSelected}){
 const [q,setQ]=useState(''),[turns,setTurns]=useState([]),[working,setWorking]=useState(false),[error,setError]=useState('');
 const audio=useSpeech();const p=points.find(p=>p.id===selected)||points[0];
 async function ask(question){const clean=question.trim();if(!clean||working)return;setError('');setWorking(true);setQ('');
  setTurns(v=>[...v,{q:clean}]);
  try{const a=await api('guide',{monument:p.id,question:clean});setTurns(v=>v.map((t,i)=>i===v.length-1?{...t,a}:t))}
  catch(e){setError(e.message)}finally{setWorking(false)}
 }
 return <><Title label="GUIDA DOCUMENTALE" title="Chiedi al patrimonio." detail="Una guida in italiano che recupera risposte da un catalogo curato. Ogni spiegazione rimanda alla fonte istituzionale."/>
 <div className="two guide-grid"><aside className="paper controls"><label>Quale bene?<select value={p.id} onChange={e=>{setSelected(e.target.value);setTurns([]);setError('');}} disabled={working}>{points.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><p className="minor">DOMANDE SUGGERITE</p>{p.facts.map(f=><button className="prompt" key={f.question} onClick={()=>ask(f.question)} disabled={working}>{f.question} <I n="arrow" size={16}/></button>)}<p className="minor">Non usa un modello generativo e non inventa risposte: se non trova una fonte, lo segnala.</p></aside>
 <section className="paper chat"><div className="paper-head"><I n="chat"/><h2>Conversazione</h2></div><div className="thread" aria-live="polite">{!turns.length&&<p className="empty-chat">Scegli una domanda oppure scrivi la tua. Qui puoi anche ascoltare le risposte.</p>}
 {turns.map((t,i)=><div key={i} className="turn"><div className="bubble question">{t.q}</div>{t.a&&<div className="bubble answer"><Tiny>{t.a.found?'RISPOSTA DOCUMENTATA':'LIMITE DEL CATALOGO'}</Tiny><p>{t.a.answer}</p><Source data={t.a.source}/>{t.a.found&&audio.available&&<button className="listen" onClick={()=>audio.say(t.a.answer)}><I n="audio" size={17}/>{audio.speaking?'Ferma audio':'Ascolta risposta'}</button>}</div>}</div>)}
 {working&&<p role="status">Cerco nel catalogo…</p>}{error&&<p role="alert">{error}</p>}</div>
 <form onSubmit={e=>{e.preventDefault();ask(q)}} className="send"><label className="sr-only" htmlFor="question">Scrivi una domanda</label><input id="question" value={q} maxLength={280} onChange={e=>setQ(e.target.value)} placeholder="Es. Chi fece costruire Castel del Monte?" required/><button className="primary" disabled={working||q.trim().length<2}>Invia <I n="arrow" size={18}/></button></form></section></div></>
}
function MapPage({points,open}){
 const [minutes,setMin]=useState(90),[interest,setInterest]=useState('tutti'),[area,setArea]=useState('bari'),[route,setRoute]=useState(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 async function build(e){e.preventDefault();setErr('');setBusy(true);try{setRoute(await api('itinerary',{minutes,interest,area}));}catch(e){setErr(e.message)}finally{setBusy(false)}}
 const locations={monte:[19,58],svevo:[61,62],basilica:[73,40]};
 return <><Title label="ITINERARI · CATALOGO PILOTA" title="Progetta la tua visita." detail="Scegli tempo, zona e interessi. Il percorso ordina le tappe senza confondere il tempo di visita con quello di viaggio."/>
 <div className="two map-layout"><section className="paper"><div className="paper-head"><I n="pin"/><h2>Da Bari all’Alta Murgia</h2></div>
 <div className="map-board" aria-label="Mappa schematica della zona"><svg aria-hidden="true" viewBox="0 0 500 290" preserveAspectRatio="none"><path d="M0 0h500v290H0Z" fill="#d5ddc8"/><path d="M305 0h195v290h-73c-30-63-45-84-63-93-38-17-33-76-68-99-13-19-3-53 9-98Z" fill="#a4c4bf"/><path d="M0 154c123-58 191 20 326-12M3 204c158-53 210 14 345-35M0 89c110 44 185-30 295 11M108 0c-4 97 14 148 79 290" fill="none" stroke="#f4eed8" strokeWidth="5"/><path d="M110 167Q208 109 334 150" fill="none" stroke="#7d926b" strokeWidth="2" strokeDasharray="5 6"/></svg>
 <span className="map-sea">ADRIATICO</span><span className="map-land">PUGLIA</span>
 {points.filter(p=>locations[p.id]).map((p,i)=><button type="button" className={'map-pin '+(route?.stops.includes(p.id)?'picked':'')} key={p.id} style={{left:locations[p.id][0]+'%',top:locations[p.id][1]+'%'}} onClick={()=>open(p)} aria-label={'Apri '+p.name}><span>{p.city==='Bari'?(p.id==='svevo'?'Castello':'Basilica'):'Castel del Monte'}</span><b>{route?.stops.includes(p.id)?route.stops.indexOf(p.id)+1:i+1}</b></button>)}</div>
 <p className="minor map-note">Schema non in scala delle tappe pugliesi iniziali. Le altre posizioni sono nelle schede dei beni.</p></section>
 <section className="paper controls"><div className="paper-head"><I n="clock"/><h2>Le tue preferenze</h2></div><form className="route-form" onSubmit={build}>
 <label>Tempo per le visite<select value={minutes} onChange={e=>setMin(Number(e.target.value))}>{[30,60,90,120,180,240].map(n=><option key={n} value={n}>{n} minuti</option>)}</select></label>
 <label>Zona<select value={area} onChange={e=>setArea(e.target.value)}><option value="bari">Solo Bari</option><option value="puglia">Bari e Alta Murgia</option><option value="tutte">Suggerisci una città</option>{[...new Set(points.filter(p=>p.lat!==null&&p.lng!==null&&p.city!=="Bari").map(p=>p.city))].map(city=><option key={city} value={city}>{city}</option>)}</select></label>
 <label>Interesse<select value={interest} onChange={e=>setInterest(e.target.value)}>{['tutti','architettura','storia','arte'].map(s=><option key={s}>{s}</option>)}</select></label>
 <button className="primary" disabled={busy}>Genera itinerario <I n="arrow"/></button></form></section></div>
 {err&&<p role="alert" className="notice">{err}</p>}{route&&<section className="paper route-result" aria-live="polite"><Tiny>ITINERARIO SUGGERITO</Tiny><h2>{route.stops.length?route.minutes+' minuti di visita':'Nessuna tappa nel tempo indicato'}</h2><ol>{route.stops.map(id=>{const p=points.find(x=>x.id===id);return <li key={id}><button className="link" onClick={()=>open(p)}>{p.name}</button><span>{p.minutes} min</span></li>})}</ol><p>{route.note}</p></section>}</>
}
const cases=[
 ['Pisnyi et al. · § 4.2','Riconoscimento culturale in AR','Foto o fotocamera, MobileNetV2 e confronto geometrico locale, poi scheda, guida e AR. Nell’app la guida web sostituisce il bot Telegram del caso.'],
 ['Li e Wang · § 4.3','Tessitura in realtà virtuale','Un campione e la sua sequenza entrano in due modelli didattici. Le evidenze concordi impostano il telaio interattivo, anche in VR.'],
 ['Ceng e Chen · § 4.4','Porcellana intarsiata Chaoshan','Nel nostro atelier i motivi si rielaborano in vettori, si collegano a una nota e si espongono in AR. Le varianti cromatiche sono procedurali.'],
 ['Xiong et al. · § 4.5','Pittura di zucchero e realtà mista','Fotografa una sagoma, puliscila e conferma un motivo. La figura assume un movimento specifico, attivabile anche nella teca ancorata.'],
 ['Yuen et al. · § 4.6','Guida museale intelligente','Rilevamento YOLO, identificazione separata del bene, comandi gestuali, domanda parlata o scritta, modello locale e fonti RAG.'],
];
const stats=[['Tecnologie immersive',[['Realtà aumentata',316],['Realtà virtuale',57],['MR / XR',44]]],['Tecnologie di IA',[['IA generativa',211],['ML / computer vision',133],['Deep learning / detection',64],['Chatbot / NLP / LLM / RAG',9]]]];
function Thesis({go}){return <><Title label="DALLO STUDIO ALL’APPLICAZIONE" title="La ricerca dietro HeritageAI." detail="Come possono l’intelligenza artificiale e le tecnologie immersive rendere più comprensibile il patrimonio culturale?"/><section className="thesis-intro"><Tiny>UNIVERSITÀ DEGLI STUDI DI BARI ALDO MORO</Tiny><h2>L’Intelligenza Artificiale a supporto della Realtà Aumentata e della Realtà Virtuale nell’Ambito dei Beni Culturali</h2><p>Sonia Auciello · Informatica e Tecnologie per la Produzione del Software · A.A. 2025/2026</p><p>La revisione sistematica adotta PRISMA. HeritageAI è un prototipo successivo, non una replica degli studi né un esperimento condotto nella tesi.</p></section>
 <div className="section-lead"><div><Tiny>PRESENTAZIONE DELLA TESI · SLIDE 5</Tiny><h2>La classificazione dei report</h2></div></div>
 <div className="two">{stats.map(([n,arr])=><section className="paper bars" key={n}><h3>{n}</h3>{arr.map(([k,a])=><div key={k}><div className="bar-label"><span>{k}</span><b>{a} <small>({(100*a/417).toFixed(1).replace('.',',')}%)</small></b></div><div className="bar" aria-hidden="true"><i style={{width:100*a/417+'%'}}/></div></div>)}<p className="minor">Totale riportato nella slide: 417. Non sono risultati dell’app.</p></section>)}</div>
 <div className="section-lead"><div><Tiny>CINQUE CASI STUDIO</Tiny><h2>Dalla letteratura al prototipo</h2></div><button className="link" onClick={()=>go('cases')}>Prova i cinque flussi <I n="arrow" size={18}/></button></div>
 <div className="case-list">{cases.map(([a,t,d],i)=><article key={t}><b className="case-num">0{i+1}</b><div><Tiny>{a}</Tiny><h3>{t}</h3><p>{d}</p></div></article>)}</div></>}
function Detail({p,onClose,guide,xr,inVisit=false}){
 const audio=useSpeech();const ref=useRef(null);const [model,setModel]=useState(false),[modelError,setModelError]=useState(false);
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>{if(d?.open)d.close()};},[]);
 async function show(){if(!p.model)return;setModel(true);try{await import('@google/model-viewer');}catch{setModelError(true);}}
 return <dialog ref={ref} className="detail" onCancel={e=>{e.preventDefault();onClose()}} aria-labelledby="detail-title">
 <div className="detail-hero"><img src={p.photo.src} alt={p.name}/><button className="close" onClick={onClose} aria-label="Chiudi scheda"><I n="close"/></button></div>
 <div className="detail-inner"><PhotoCredit photo={p.photo}/><Tiny>{p.city} · {p.period}</Tiny><h2 id="detail-title">{p.name}</h2><p>{p.story}</p><Source data={p.source}/>
 <div className="actions"><button className="primary" onClick={guide}><I n="chat"/> {inVisit?"Torna alla guida di visita":"Fai una domanda"}</button>{audio.available&&<button className="quiet" onClick={()=>audio.say(p.story)}><I n="audio"/>{audio.speaking?'Ferma audio':'Ascolta la scheda'}</button>}{p.lat!==null&&p.lng!==null&&<a className="quiet" href={'https://www.openstreetmap.org/?mlat='+p.lat+'&mlon='+p.lng+'#map=17/'+p.lat+'/'+p.lng} target="_blank" rel="noreferrer"><I n="pin"/> Mappa</a>}<button className="quiet" onClick={()=>xr(p)}><I n="cube"/> Esperienze AR, VR e MR</button></div>
 {p.model&&<div className="immersive"><Tiny>MODELLO DIDATTICO</Tiny><h3>Leggi la geometria in 3D</h3><p>Osserva l’ottagono e le otto torri. È un modello schematico originale, non un rilievo metrico.</p>{!model?<button className="primary" onClick={show}><I n="cube"/> Apri il modello 3D</button>:modelError?<p role="alert">Il visualizzatore 3D non è disponibile in questo browser.</p>:<model-viewer src={p.model} camera-controls="" ar="" ar-modes="webxr" ar-placement="floor" camera-orbit="35deg 53deg 0.63m" shadow-intensity="1" interaction-prompt="none" alt="Modello didattico ottagonale di Castel del Monte"><button className="primary ar-button" slot="ar-button">Posiziona in AR</button></model-viewer>}
 <p className="minor">L’AR richiede WebXR, un dispositivo compatibile e accesso sicuro HTTPS. In alternativa usa il modello 3D.</p></div>}</div></dialog>
}
function App(){
 const [exhibition,setExhibition]=useState(null),[visitKey,setVisitKey]=useState(0);
 const [screen,setScreen]=useState('visit'),[points,setPoints]=useState([]),[failure,setFailure]=useState(''),[retry,setRetry]=useState(0),[detail,setDetail]=useState(null),[selected,setSelected]=useState('monte'),[catalogSeed,setCatalogSeed]=useState(''),[xrInitial,setXrInitial]=useState(null),[studioInitial,setStudioInitial]=useState(null);
 const extraNav=useRef(null);
 const pilot=exhibition?.profile==='pilot',canEdit=exhibition?.canEditCatalog===true;
 async function refresh(){setPoints(await api('monuments'));}
 function goCatalog(name){setCatalogSeed(canEdit?name:'');go('catalog');}
 function restart(){setVisitKey(k=>k+1);setSelected('monte');setCatalogSeed('');setXrInitial(null);setStudioInitial(null);go('visit');}
 useEffect(()=>{let on=true;setFailure('');Promise.all([api('exhibition'),api('monuments')]).then(([configuration,items])=>{if(on){setExhibition(configuration);setPoints(items);}}).catch(e=>{if(on)setFailure(e.message)});return()=>{on=false}},[retry]);
 useEffect(()=>{const id=new URLSearchParams(location.search).get('ar');const p=id&&points.find(x=>x.id===id);if(p){setXrInitial({id:p.id,mode:'ar'});setScreen('xr');}},[points]);
 function enterXr(p,mode='ar'){setXrInitial({id:p?.id,mode});go('xr');}
 function enterStudio(p){setStudioInitial({id:p?.id});go('studio');}
 function go(s){if(extraNav.current)extraNav.current.open=false;setScreen(s);setDetail(null);requestAnimationFrame(()=>{window.scrollTo(0,0);document.querySelector('main')?.focus({preventScroll:true})});}
 function navButton([key,label,icon]){
  return <button type="button" key={key} aria-current={key===screen?'page':undefined} onClick={()=>{if(key==='xr'&&screen!=='xr')setXrInitial(null);if(key==='studio'&&screen!=='studio')setStudioInitial(null);go(key);}}><I n={icon} size={17}/>{label}</button>;
 }
 return <><a className="skip" href="#content">Vai al contenuto</a><header className="top"><div className="top-in"><button className="brand" onClick={()=>go('visit')}><img src="/mark.svg" alt=""/><span>Heritage<em>AI</em><small>{pilot?'MOSTRA PILOTA':'STUDIO LOCALE'}</small></span></button><nav aria-label="Navigazione principale" className="portfolio-nav">{nav.filter(([key])=>mainNav.has(key)).map(navButton)}<details className="portfolio-nav-extra" ref={extraNav} onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus();}}}><summary>Altri strumenti</summary><div>{nav.filter(([key])=>!mainNav.has(key)).map(navButton)}</div></details></nav>{pilot?<button type="button" className="pilot-restart" onClick={restart}><I n="close" size={16}/> Termina visita</button>:<span className="top-note"><i/> STUDIO LOCALE</span>}</div></header>
 <main id="content" className="shell" tabIndex="-1">{failure?<div role="alert" className="paper">{failure} <button className="link" onClick={()=>setRetry(x=>x+1)}>Riprova</button></div>:!exhibition||!points.length?<p role="status">Caricamento del catalogo…</p>:screen==='visit'?<Visita key={visitKey} exhibition={exhibition} points={points} open={setDetail} go={go} xr={enterXr} studio={enterStudio}/>:screen==='xr'?<XrHub points={points} initial={xrInitial} open={setDetail} go={go}/>:screen==='studio'?<AIStudio points={points} initial={studioInitial} open={setDetail}/>:screen==='cases'?<Capitolo points={points} open={setDetail} xr={enterXr} go={go}/>:screen==='lab'?<Lab go={go}/>:screen==='home'?<Home points={points} go={go} open={setDetail}/>:screen==='catalog'?<CatalogPage canEdit={canEdit} key={catalogSeed} points={points} open={setDetail} refresh={refresh} seed={catalogSeed}/>:screen==='scan'?<Scan canEdit={canEdit} points={points} open={setDetail} goCatalog={goCatalog}/>:screen==='guide'?<Guide points={points} selected={selected} setSelected={setSelected}/>:screen==='map'?<MapPage points={points} open={setDetail}/>:<Thesis go={go}/>}</main>
 <footer><div><strong>HeritageAI</strong><p>Un progetto portfolio sui beni culturali · Puglia, Italia</p></div><button className="link" onClick={()=>go('thesis')}>Metodologia <I n="book" size={17}/></button></footer>
 {detail&&<Detail key={detail.id} p={detail} xr={enterXr} inVisit={screen==='visit'} onClose={()=>setDetail(null)} guide={()=>{if(screen==='visit'){setDetail(null);requestAnimationFrame(()=>document.getElementById('visit-question')?.focus());}else{setSelected(detail.id);go('guide');}}}/>}</>;
}
createRoot(document.getElementById('root')).render(<App/>);
