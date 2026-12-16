import React,{Suspense,lazy,useState} from 'react';
import './xrHub.css';

const Gallery=lazy(()=>import('./Gallery.jsx'));
const Spatial=lazy(()=>import('./Spatial.jsx'));
const modes=[
 {id:'ar',no:'01',tag:'REALTÀ AUMENTATA',title:'Guarda nello spazio',copy:'Inquadra una superficie reale e posiziona il contenuto digitale del bene.'},
 {id:'vr',no:'02',tag:'REALTÀ VIRTUALE',title:'Entra in galleria',copy:'Visita una sala tridimensionale con il catalogo. Con un visore puoi entrare in modalità immersiva.'},
 {id:'mr',no:'03',tag:'REALTÀ MISTA',title:'Interagisci con il bene',copy:'Ancora una teca digitale nello spazio reale e seleziona i suoi contenuti con i comandi nello spazio.'},
];
function Symbol({id}){return <svg aria-hidden="true" viewBox="0 0 42 42" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.25">{id==='ar'?<><path d="M4 13V4h9m16 0h9v9m0 16v9h-9m-16 0H4v-9"/><circle cx="21" cy="21" r="7"/><path d="M21 12v4m0 10v4m-9-9h4m10 0h4"/></>:id==='vr'?<><path d="M7 14a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-3l-5-5h-4l-5 5h-3a4 4 0 0 1-4-4zM7 17H3v7h4m28-7h4v7h-4"/><circle cx="14" cy="19" r="2"/><circle cx="28" cy="19" r="2"/></>:<><path d="m21 5 13 7v15l-13 8-13-8V12l13-7Zm0 15v15m13-23-13 8-13-8M3 32l18 9 18-9"/><circle cx="21" cy="20" r="2" fill="currentColor"/></>}</svg>}
export default function XrHub({points,initial,open,go}){
 const [id,setId]=useState(initial?.id||points[0]?.id),[mode,setMode]=useState(initial?.mode||'ar');
 const selected=points.find(p=>p.id===id)||points[0];
 return <div className="xrh">
  <header className="xrh-hero"><div className="xrh-drawing" aria-hidden="true"><i/><i/><i/><b/></div><div className="xrh-copy"><p className="xrh-tag">HERITAGEAI / ATLANTE IMMERSIVO</p><h1>Oltre la <em>scheda.</em></h1><p>Un bene riconosciuto dalla fotocamera o scelto nel catalogo diventa il punto di partenza di tre esperienze. Funziona anche con i beni che aggiungi tu.</p></div><div className="xrh-index"><b>{points.length.toString().padStart(2,'0')}</b><span>BENI IN ATLANTE</span></div></header>
  <div className="xrh-modes" role="group" aria-label="Modalità immersive">
  {modes.map(m=><button type="button" aria-pressed={mode===m.id} key={m.id} onClick={()=>setMode(m.id)}><span className="xrh-mode-top"><Symbol id={m.id}/><span>{m.no} · {m.id.toUpperCase()}</span></span><b>{m.title}</b><span className="xrh-card-copy">{m.copy}</span><small>{mode===m.id?'●  ':''}{m.tag}</small></button>)}</div>
  {selected&&<div className="xrh-selected"><img src={selected.photo.src} alt="" width="68" height="54"/><label>Bene da esplorare<select aria-label="Bene da esplorare" value={selected.id} onChange={e=>setId(e.target.value)}>{points.map(p=><option key={p.id} value={p.id}>{p.name}{p.personal?' · personale':''}</option>)}</select></label><div className="xrh-selected-meta"><span>{selected.tag} · {selected.city}</span><button type="button" className="link" onClick={()=>open(selected)}>Apri scheda e fonti ↗</button></div></div>}
  {selected&&<Suspense fallback={<p role="status" className="paper">Preparazione della scena…</p>}>{mode==='vr'?<Gallery points={points} selected={selected} onSelect={p=>setId(p.id)}/>:<Spatial key={mode} mode={mode} selected={selected}/>}</Suspense>}
  <aside className="xrh-notes"><div><p className="xrh-tag">COMPATIBILITÀ</p><p>Per AR e MR serve un browser e un dispositivo WebXR compatibili; per la VR immersiva serve un visore. Le anteprime sullo schermo sono distinte dalle sessioni immersive.</p></div><button className="link" onClick={()=>go('catalog')}>Aggiungi altri beni ↗</button></aside>
 </div>;
}
