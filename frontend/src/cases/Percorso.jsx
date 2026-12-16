import React,{useEffect,useRef,useState} from 'react';
import './percorso.css';
async function req(path,init){const r=await fetch(path,init);const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(typeof data.detail==='string'?data.detail:'Analisi non disponibile. Riprova.');return data}
const media='image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp';
const stop=stream=>stream?.getTracks().forEach(t=>t.stop());
export default function Percorso({points,open,xr,go}){
 const sample=points.find(p=>p.id==='monte')||points[0];
 const heldout={id:'william-prova',name:'William · vista fuori repertorio',photo:{src:'/media/caso42-william.jpg',author:'The Metropolitan Museum of Art · Open Access',url:'https://www.metmuseum.org/it/art/collection/search/544227',license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/'}};
 const [mode,setMode]=useState(null),[waiting,setWaiting]=useState(false),[ready,setReady]=useState(false),[photo,setPhoto]=useState(null),[status,setStatus]=useState(null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [q,setQ]=useState(''),[asked,setAsked]=useState(''),[answer,setAnswer]=useState(null),[querying,setQuerying]=useState(false),[guideError,setGuideError]=useState('');
 const input=useRef(null),video=useRef(null),scan=useRef(null),guide=useRef(null),photoURL=useRef(null),captureSeq=useRef(0),stream=useRef(null);
 const match=points.find(p=>p.id===result?.monument);
 function closeCamera(){captureSeq.current++;stop(stream.current);stream.current=null;setMode(null);setReady(false);setWaiting(false)}
 useEffect(()=>{
  let alive=true;const c=new AbortController();
  req('/api/percorso/status',{signal:c.signal}).then(d=>{if(alive)setStatus(d)}).catch(()=>{});
  return()=>{alive=false;c.abort();captureSeq.current++;stop(stream.current);scan.current?.abort();guide.current?.abort();if(photoURL.current)URL.revokeObjectURL(photoURL.current);};
 },[]);
 useEffect(()=>{if(mode==='camera'&&video.current&&stream.current){video.current.srcObject=stream.current;video.current.play().catch(()=>{})}},[mode]);
 function resetGuide(){guide.current?.abort();setAnswer(null);setQ('');setAsked('');setGuideError('');setQuerying(false)}
 async function camera(){
  if(!navigator.mediaDevices?.getUserMedia){setError('La fotocamera richiede HTTPS o localhost. Puoi usare una foto.');return;}
  closeCamera();scan.current?.abort();setError('');setResult(null);resetGuide();setBusy(false);setWaiting(true);
  const seq=captureSeq.current;
  try{
   const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
   if(captureSeq.current!==seq){stop(next);return}stream.current=next;
   for(const t of next.getVideoTracks())t.addEventListener('ended',()=>{if(captureSeq.current===seq){closeCamera();setError('La fotocamera si è spenta. Puoi riattivarla o caricare una foto.');}},{once:true});
   setMode('camera');
  }catch{if(captureSeq.current===seq)setError('La fotocamera non è disponibile o non è stata autorizzata.');}
  finally{if(captureSeq.current===seq)setWaiting(false)}
 }
 async function analyze(file,label,credit,control=null){
  if(!control){scan.current?.abort();control=new AbortController();scan.current=control}
  const signal=control.signal;if(signal.aborted)return;
  closeCamera();resetGuide();setError('');setResult(null);
  if(!file?.size||file.size>8*1024*1024){setError('Scegli un’immagine valida di massimo 8 MB.');setBusy(false);return}
  if(photoURL.current)URL.revokeObjectURL(photoURL.current);
  photoURL.current=URL.createObjectURL(file);setPhoto({url:photoURL.current,label,credit});setBusy(true);
  try{
   const next=await req('/api/percorso/recognize',{method:'POST',headers:{'Content-Type':file.type||'application/octet-stream'},body:file,signal});
   if(!signal.aborted)setResult(next);
  }catch(e){if(!signal.aborted)setError(e.message);}
  finally{if(!signal.aborted)setBusy(false)}
 }
 async function example(p){
  closeCamera();scan.current?.abort();const c=new AbortController();scan.current=c;
  setBusy(true);setError('');setResult(null);resetGuide();
  try{const res=await fetch(p.photo.src,{signal:c.signal});if(!res.ok)throw Error('Esempio non disponibile.');await analyze(await res.blob(),p.name,p.photo,c);}
  catch(e){if(!c.signal.aborted){setError(e.message);setBusy(false)}}
 }
 function snap(){
  const v=video.current;if(!v?.videoWidth||busy)return;
  const c=document.createElement('canvas'),s=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight));
  c.width=Math.round(s*v.videoWidth);c.height=Math.round(s*v.videoHeight);
  try{const ctx=c.getContext('2d');if(!ctx)throw Error();ctx.drawImage(v,0,0,c.width,c.height);}catch{setError('Non riesco ad acquisire la foto.');return}
  const req=new AbortController();scan.current?.abort();scan.current=req;setBusy(true);
  c.toBlob(file=>{if(req.signal.aborted)return;if(file)void analyze(file,'Scatto della fotocamera',null,req);else{setBusy(false);setError('Impossibile acquisire lo scatto.') }},'image/jpeg',.9);
 }
 async function ask(e){
  e.preventDefault();const clean=q.trim();if(!match||clean.length<3||querying)return;
  const c=new AbortController();guide.current?.abort();guide.current=c;setAnswer(null);setGuideError('');setAsked(clean);setQuerying(true);
  try{
   const next=await req('/api/rag/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({monument:match.id,question:clean}),signal:c.signal});
   if(!c.signal.aborted)setAnswer(next);
  }catch(e){if(!c.signal.aborted)setGuideError(e.message)}
  finally{if(!c.signal.aborted)setQuerying(false)}
 }
 const p=photo?.credit||(!photo?sample?.photo:null);
 return <div className="cp">
  <header className="cp-hero"><div><p className="hc-kicker">RICONOSCIMENTO + GUIDA + AR</p><h2>Inquadra. Riconosci. Visita.</h2><p>Adattamento del percorso di Pisnyi: dal bene reale alla scheda senza digitarne il nome. Qui usi il browser, non Telegram.</p></div><div className="cp-engine" role="status"><b>{status?.available?'Rete visiva locale attiva':'Confronto geometrico disponibile'}</b><span>{status?.engine||'Controllo del motore visivo…'}</span></div></header>
  <div className="cp-columns">
   <section className="paper cp-observe" aria-label="Acquisizione e riconoscimento del bene">
    <figure className="cp-image">{mode==='camera'?<video ref={video} muted autoPlay playsInline aria-label="Fotocamera del riconoscimento" onCanPlay={()=>setReady(true)}/>:<img src={photo?.url||sample?.photo?.src} alt={photo?.label||sample?.name||'Anteprima'}/>}<figcaption>{mode==='camera'?'Fotocamera · scatto su richiesta':photo?.label||'Foto di repertorio'}</figcaption></figure>
    {mode!=='camera'&&p?.author&&<p className="cp-credit">{p.url?<a href={p.url} rel="noreferrer" target="_blank">{p.author}</a>:p.author}{p.license&&<> · {p.licenseUrl?<a href={p.licenseUrl} rel="noreferrer" target="_blank">{p.license}</a>:p.license}</>}</p>}
    <div className="cp-tools">
     <input ref={input} hidden type="file" accept={media} aria-label="Foto per il percorso" onChange={e=>{const f=e.target.files?.[0];if(f)void analyze(f,f.name);e.target.value=''}}/>
     {mode==='camera'?<><button className="primary" disabled={!ready||busy} onClick={snap}>Scatta per riconoscere</button><button className="quiet" onClick={()=>{scan.current?.abort();setBusy(false);closeCamera()}}>Spegni fotocamera</button></>:<button className="primary" disabled={waiting||busy} onClick={camera}>{waiting?'Attendo il permesso…':'Attiva fotocamera'}</button>}
     <button className="quiet" onClick={()=>input.current.click()}>Carica immagine</button>
     {sample&&<button className="quiet" disabled={busy} onClick={()=>example(sample)}>Prova la foto di Castel del Monte</button>}
     <button className="quiet" disabled={busy} onClick={()=>example(heldout)}>Prova William da un’altra vista</button>
    </div>
    {busy&&<p role="status" className="cp-note">Confronto la foto con il repertorio…</p>}{error&&<p className="cp-error" role="alert">{error}</p>}
    <p className="cp-note">Elaborazione locale. La fotocamera si spegne dopo lo scatto. La guida si apre solo con un riconoscimento affidabile.</p>
   </section>
   <section className="paper cp-result" aria-label="Scheda identificata e guida">
    <p className="hc-kicker">DALLA FOTO ALLA STORIA</p>
    {!result?<><h3>Che cosa stai osservando?</h3><p>Il confronto usa le immagini di riferimento dei beni inclusi e delle schede personali. Non assegna un nome a qualsiasi foto.</p><div className="cp-flow"><span>01 · Cattura</span><span>02 · Riconosci</span><span>03 · Approfondisci</span></div></>:match?<>
      <h3>{match.name}</h3><p className="cp-note">{result.engine} · {match.city}{result.embeddingMatch&&typeof result.similarity==='number'? ' · similarità visiva '+result.similarity.toFixed(2).replace('.',','):''}</p>
      {result.note&&<p className="cp-note">{result.note}</p>}
      <p>{match.summary}</p>
      {match.source?.url&&<a className="source" href={match.source.url} target="_blank" rel="noreferrer">{match.source.name} ↗</a>}
      <div className="cp-tools"><button className="primary" onClick={()=>xr(match,'ar')}>Apri l’AR per questo bene</button><button className="quiet" onClick={()=>open(match)}>Apri scheda</button></div>
      <form className="cp-question" onSubmit={ask}><label htmlFor="cp-chat">Domanda sul bene</label><div><input id="cp-chat" value={q} maxLength={420} onChange={e=>setQ(e.target.value)} placeholder="Es. Chi lo fece costruire?"/><button className="primary" disabled={querying||q.trim().length<3}>Chiedi</button></div></form>
      {querying&&<p role="status">Cerco nei documenti…</p>}{guideError&&<p role="alert">{guideError}</p>}
      {answer&&<div className="cp-answer" aria-live="polite"><small>{answer.state==='generated'?'LLM LOCALE + RAG':answer.state==='extractive'?'ESTRATTO CON FONTI':'INFORMAZIONE NON DOCUMENTATA'}</small><p className="cp-note">{asked}</p><p>{answer.answer}</p>{answer.citations?.map(x=><div key={x.id}><a className="source" href={x.url} target="_blank" rel="noreferrer">{x.name} ↗</a><p className="cp-note">{x.excerpt}</p></div>)}</div>}
    </>:<><h3>Nessuna corrispondenza affidabile.</h3><p>{result.note||'Cambia inquadratura o aggiungi foto autorizzate al repertorio.'}</p><button className="quiet" onClick={()=>go('catalog')}>Apri il catalogo</button></>}
   </section>
  </div>
 </div>;
}
