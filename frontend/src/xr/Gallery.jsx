import React,{useEffect,useRef,useState} from 'react'
import {createGallery} from './galleryScene'
import './gallery.css'

export default function Gallery({points=[],selected,onSelect}) {
  const match=points.findIndex(p=>p.id===selected?.id)
  const index=Math.max(0,match)
  const point=points[index]
  const [canvasOk,setCanvasOk]=useState(false),[active,setActive]=useState(false),[busy,setBusy]=useState(false)
  const [support,setSupport]=useState('checking'),[status,setStatus]=useState(''),[lost,setLost]=useState(false)
  const canvas=useRef(null), world=useRef(null), xrSession=useRef(null), mounted=useRef(false), navState=useRef(null)
  const move=delta=>{
    if(points.length>=2){const next=(index+delta+points.length)%points.length;onSelect?.(points[next])}
  }
  navState.current=move
  useEffect(()=>{
    mounted.current=true
    const element=canvas.current
    let stage
    const handleLost=e=>{e.preventDefault();if(mounted.current){setLost(true);setStatus('La grafica 3D si è interrotta. Puoi continuare con la scheda; rientra nella galleria per riprovare.')}}
    try {
      stage=createGallery(element,{navigate:d=>navState.current(d),onSessionEnd:()=>{xrSession.current=null;if(mounted.current){setActive(false);setStatus('Sessione VR terminata. Sei nella galleria 3D.')}}})
      world.current=stage
      element.addEventListener('webglcontextlost',handleLost)
      setCanvasOk(true)
    } catch {setCanvasOk(false)}
    let canCheck=Boolean(window.isSecureContext&&navigator.xr?.isSessionSupported)
    if(!canCheck)setSupport('no')
    else navigator.xr.isSessionSupported('immersive-vr').then(v=>{if(mounted.current)setSupport(v?'yes':'no')}).catch(()=>{if(mounted.current)setSupport('no')})
    return ()=>{
      mounted.current=false
      element.removeEventListener('webglcontextlost',handleLost)
      if(!stage&&xrSession.current)xrSession.current.end().catch(()=>{})
      xrSession.current=null
      stage?.dispose(); world.current=null
    }
  },[])
  useEffect(()=>{world.current?.setArtifact(point,index,points.length)},[point,index,points.length])
  const visible=canvasOk&&!lost
  async function enter(){
    if(!world.current||support!=='yes'||busy||active||!visible)return
    setBusy(true);setStatus('')
    let session
    const renderer=world.current
    try {
      session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
      if(!mounted.current||renderer!==world.current){await session.end();return}
      xrSession.current=session
      await renderer.present(session)
      if(mounted.current){setActive(true);setStatus('Sessione VR attiva. Punta il controller verso Avanti o Indietro e premi il grilletto.')}
    }catch{
      if(session)await session.end().catch(()=>{})
      xrSession.current=null
      if(mounted.current)setStatus('Non è stato possibile avviare la VR. Controlla il visore e i permessi, oppure continua nella galleria 3D.')
    }finally{if(mounted.current)setBusy(false)}
  }
  async function exit(){
    try{await xrSession.current?.end()}catch{setStatus('Per uscire usa il comando di sistema del visore.')}
  }

  return <section className="vr-gallery" data-testid="xr-gallery" aria-labelledby="gallery-title">
    <header className="vr-gallery-header"><div><p>02 / SALA DIGITALE</p><h2 id="gallery-title">Galleria <em>immersiva.</em></h2></div><span className="vr-badge">{visible?'3D interattivo':'Scheda digitale'}</span></header>
    <p className="vr-intro">Entra in una sala 3D e visita una stazione alla volta. Le fotografie sono esposte come opere, non come ricostruzioni dei monumenti.</p>
    <div className="vr-grid">
      <div className="vr-window" data-testid="xr-gallery-stage">
        <canvas aria-hidden="true" ref={canvas} hidden={!visible}/>
        {!visible&&<div className="vr-flat">
          {point?.photo?.src&&<img src={point.photo.src} alt={point.name}/>}
          <span>{lost?'Grafica 3D interrotta':'Grafica 3D non disponibile'} · modalità scheda</span>
        </div>}
      </div>
      <aside className="vr-record" aria-label="Scheda della stazione">
        <div className="vr-record-top"><p className="vr-counter" aria-live="polite" data-testid="xr-gallery-counter">{points.length?`STAZIONE ${String(index+1).padStart(2,'0')} / ${String(points.length).padStart(2,'0')}`:'CATALOGO VUOTO'}</p><p className="vr-tag">{point?.tag||'ATLANTE'}</p></div>
        <h3 data-testid="xr-gallery-current">{point?.name||'Nessun bene disponibile'}</h3>
        <p className="vr-metadata">{[point?.city,point?.period].filter(Boolean).join(' · ')}</p>
        <p>{point?.summary}</p>
        {point?.source?.url&&<a href={point.source.url} target="_blank" rel="noreferrer">Fonte: {point.source.name||'consulta la fonte'}</a>}
        {point?.photo?.author&&<p className="vr-credit">Foto: {point.photo.url?<a href={point.photo.url} target="_blank" rel="noreferrer">{point.photo.author}</a>:point.photo.author}{point.photo.license&&<> · {point.photo.licenseUrl?<a href={point.photo.licenseUrl} target="_blank" rel="noreferrer">{point.photo.license}</a>:point.photo.license}</>}</p>}
        <div className="vr-stations" aria-label="Cambia stazione">
          <button type="button" data-testid="xr-gallery-prev" onClick={()=>move(-1)} disabled={points.length<2}>← Indietro</button>
          <button type="button" data-testid="xr-gallery-next" onClick={()=>move(1)} disabled={points.length<2}>Avanti →</button>
        </div>
        {points.length>2&&<label className="vr-select">Vai a una stazione<select data-testid="xr-gallery-select" value={point.id} onChange={e=>{const target=points.find(p=>String(p.id)===e.target.value);if(target)onSelect?.(target)}}>{points.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      </aside>
    </div>
    <div className="vr-gallery-controls">
      <div><strong>{active?'Visore collegato':'Vuoi usare un visore?'}</strong><p>{active?'In VR, punta verso i pannelli Avanti e Indietro e premi il grilletto.':support==='checking'?'Verifica del supporto WebXR…':support==='yes'&&visible?'Il browser segnala il supporto WebXR. Avvia la sessione quando il visore è pronto.':'Per la VR servono un visore compatibile, WebXR e una connessione sicura (HTTPS o localhost). La navigazione delle schede resta disponibile senza visore.'}</p></div>
      <div className="vr-buttons">
        {visible&&<button type="button" data-testid="xr-gallery-center" onClick={()=>world.current?.center()} disabled={active||busy}>Centra la vista</button>}
        {active?<button type="button" className="vr-primary" onClick={exit}>Esci dalla VR</button>:<button type="button" className="vr-primary" data-testid="xr-gallery-enter" disabled={!visible||support!=='yes'||busy} onClick={enter}>{busy?'Connessione…':'Entra in VR'}</button>}
      </div>
    </div>
    {visible&&<p className="vr-help">Trascina sulla scena per guardarti intorno. Usa Indietro e Avanti (anche sulla scena), oppure scegli una stazione dall’elenco.</p>}
    <p className="vr-status" role="status" data-testid="xr-gallery-status">{status}</p>
  </section>
}
