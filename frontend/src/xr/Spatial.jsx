import React,{useEffect,useRef,useState} from 'react';
import {beginSpatial} from './spatialRuntime.js';
import './spatial.css';

const marks={
 ar:'M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3m4-4h8m-4-4v8',
 mr:'M3 9 12 4l9 5-9 5-9-5zm0 4 9 5 9-5M3 17l9 5 9-5',
 cube:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10v10m9-15-9 5-9-5',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 rotate:'M20 11a8 8 0 1 0-2 5m2-10v5h-5',
 stop:'M6 6h12v12H6z',
 shield:'M12 22S20 18 20 11V5l-8-3-8 3v6c0 5 4 9 8 11Zm-3-10 2 2 4-4',
 book:'M12 7c-2-3-7-4-10-3v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-3-1-8 0-10 3Zm0 0v14',
 external:'M7 17 17 7M7 7h10v10'
};
const urls=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)?u.href:null;}catch{return null;}};
const aborted=()=>'';
function Icon({kind,size=20}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={marks[kind]}/></svg>;}
function availableMessage(status,isMR){
 if(status==='checking')return 'Controllo il supporto WebXR…';
 if(status==='insecure')return 'WebXR richiede HTTPS o localhost. L’anteprima resta disponibile.';
 if(status==='unsupported')return 'Il browser o il dispositivo non offre una sessione WebXR immersiva. Usa l’anteprima qui sotto.';
 return isMR?'Sessione immersiva rilevata. Il supporto alle ancore verrà verificato all’avvio.':'Sessione immersiva rilevata. Il rilevamento dei piani verrà verificato all’avvio.';
}
function errorDetail(e,mr){
 if(e?.name==='NotAllowedError'||e?.name==='SecurityError')return 'Non è stato autorizzato l’accesso alla sessione XR. Verifica permessi e connessione sicura.';
 if(e?.name==='NotSupportedError')return mr?'Questo dispositivo non ha concesso passthrough, rilevamento dei piani e ancore. La modalità MR non viene simulata.':'Il dispositivo non ha concesso la sessione AR con rilevamento delle superfici.';
 if(e?.name==='InvalidStateError')return 'Un’altra sessione immersiva è già in corso. Chiudila e riprova.';
 if(e?.name==='AbortError')return 'Il browser ha interrotto l’avvio della sessione XR.';
 return "Non è stato possibile avviare o mantenere la sessione XR. L’anteprima rimane disponibile.";
}
function Preview({point,mr}){
 const [layers,setLayers]=useState(0),[degrees,setDegrees]=useState(0),[model,setModel]=useState(false),[modelError,setModelError]=useState(false);
 const showAsset=layers!==2,showText=layers!==1;
 const source=urls(point.source?.url);
 const assetTitle=point.model?'Oggetto e modello':'Oggetto fotografico';
 async function showModel(){
  setModel(true);
  try{await import('@google/model-viewer');}
  catch{setModelError(true);setModel(false);}
 }
 return <section className="hxs-preview" aria-label="Anteprima tradizionale">
   <div className="hxs-preview-head"><span className="hxs-eyebrow"><i/> ANTEPRIMA TRADIZIONALE</span><span className="hxs-preview-badge">SENZA SENSORE XR</span></div>
   <div className={'hxs-preview-stage'+(mr?' is-mr':'')+(showText&&showAsset?' is-dual':'')}>
    <div className="hxs-stage-lines" aria-hidden="true"/>
    {showAsset&&<div className={'hxs-asset'+(model?' is-model':'')}>
      {model&&point.model?<model-viewer
       src={point.model} camera-controls="" interaction-prompt="none" shadow-intensity="1"
       camera-orbit={`${35+degrees}deg 55deg 0.63m`} alt={'Modello 3D didattico di '+point.name}/>
      :<figure style={{'--hxs-turn':Math.sin(degrees*Math.PI/180)*-24+'deg'}}><img src={point.photo?.src} alt={point.name}/><figcaption>{point.tag||'Bene culturale'}</figcaption></figure>}
      <span className="hxs-pedestal" aria-hidden="true"/>
    </div>}
    {showText&&<div className="hxs-label">
       <p>NOTA DI VISITA</p><h4>{point.name}</h4>
       <span>{[point.city,point.period].filter(Boolean).join(' · ')}</span>
       <p className="hxs-label-summary">{point.summary}</p>
       {source&&<a href={source} target="_blank" rel="noreferrer">Fonte documentale <Icon kind="external" size={14}/></a>}
    </div>}
   </div>
   <div className="hxs-preview-tools">
    {mr&&<div className="hxs-layer-buttons" role="group" aria-label="Livelli anteprima">{[['Oggetto + scheda',0],[assetTitle,1],['Solo scheda',2]].map(([name,value])=><button type="button" key={value} aria-pressed={layers===value} onClick={()=>setLayers(value)}>{name}</button>)}</div>}
    {showAsset&&<div className="hxs-preview-extra">
      {mr&&<button type="button" onClick={()=>setDegrees(d=>(d+45)%360)}><Icon kind="rotate" size={17}/>{model?'Ruota il modello':'Inclina la foto'}</button>}
      {point.model&&<button type="button" onClick={model?()=>setModel(false):showModel}><Icon kind="cube" size={18}/>{model?'Mostra la foto':'Mostra il 3D'}</button>}
    </div>}
   </div>
   {modelError&&<p className="hxs-meta" role="alert">Il modello non è disponibile in questo browser. Resta visibile la fotografia.</p>}
   <p className="hxs-meta">{mr?'Questi controlli illustrano i livelli e il reperto senza camera, superfici o ancore reali.':'Questa vista mostra il reperto senza usare la fotocamera e non lo posiziona nello spazio.'}</p>
 </section>;
}
export default function Spatial({mode='ar',selected}){
 const mr=mode==='mr',motion=mr&&['pesce','fiore','drago'].includes(selected?.motion),title=mr?'Modalità MR':'Modalità AR';
 const [cap,setCap]=useState('checking'),[phase,setPhase]=useState('idle'),[feedback,setFeedback]=useState(''),[error,setError]=useState('');
 const generation=useRef(0),remember=useRef(null),runtime=useRef(null),pending=useRef(null),host=useRef(null),overlay=useRef(null),mounted=useRef(true);
 useEffect(()=>{
  let live=true;
  const xr=navigator.xr;
  if(window.isSecureContext===false)setCap('insecure');
  else if(!xr?.isSessionSupported||!xr?.requestSession)setCap('unsupported');
  else xr.isSessionSupported('immersive-ar').then(s=>{if(live)setCap(s?'supported':'unsupported');}).catch(()=>{if(live)setCap('unsupported');});
  return()=>{live=false;};
 },[]);
 useEffect(()=>{
  mounted.current=true;
  return()=>{mounted.current=false;generation.current++;try{pending.current?.end().catch(aborted);}catch{}pending.current=null;runtime.current=null;};
 },[]);
 useEffect(()=>{
   generation.current++;setPhase('idle');setFeedback('');setError('');
   try{pending.current?.end().catch(aborted);}catch{}
   pending.current=null;runtime.current=null;
 },[mode,selected?.id]);
 useEffect(()=>{
   const root=overlay.current;
   function ignore(e){if(e.target instanceof Element&&e.target.closest('button'))e.preventDefault();}
   root?.addEventListener('beforexrselect',ignore);
   return()=>root?.removeEventListener('beforexrselect',ignore);
 },[selected?.id,mode]);
 async function start(){
  if(phase!=='idle'||cap!=='supported'||!selected||!host.current)return;
  const id=++generation.current;
  const isCurrent=()=>mounted.current&&id===generation.current;
  setPhase('starting');setFeedback('');remember.current='';setError('');
  let session;
  try{
   session=await navigator.xr.requestSession('immersive-ar',{
    requiredFeatures:mr?['hit-test','anchors']:['hit-test'],
    optionalFeatures:['dom-overlay'],
    ...(overlay.current?{domOverlay:{root:overlay.current}}:{})
   });
   if(!isCurrent()){await session.end().catch(aborted);return;}
   // An alpha composited frame is required: do not claim a camera passthrough if the device replaces the view.
   if(session.environmentBlendMode==='opaque'){
     await session.end().catch(aborted);
     if(isCurrent()){setPhase('idle');setError('Il dispositivo espone solo una vista opaca, senza passthrough. Usa l’anteprima tradizionale.');}
     return;
   }
   pending.current=session;
   setFeedback('La sessione è aperta. Avvio il rilevamento…');
   let ended=false;
   const rendering=await beginSpatial({session,host:host.current,point:selected,mr,
    notify(text){if(isCurrent()){remember.current=text;setFeedback(text);}},
    onFinish(){
      ended=true;
      if(isCurrent()){
        runtime.current=null;pending.current=null;setPhase('idle');
        if(remember.current?.includes('è stata chiusa.'))setError(remember.current);
        else setFeedback('Sessione terminata.');
      }
    }
   });
   if(!isCurrent()||ended)return;
   runtime.current=rendering;setPhase('live');
  }catch(e){
   if(!isCurrent())return;
   pending.current=null;runtime.current=null;
   setPhase('idle');setError(errorDetail(e,mr));setFeedback('');
   if(session)try{await session.end();}catch{}
  }
 }
 function close(){
  if(runtime.current)void runtime.current.stop();
  else if(pending.current)void pending.current.end().catch(aborted);
 }
 if(!selected)return <section className="hxs"><h3>{title}</h3><p>Seleziona un bene per aprire la modalità spaziale.</p></section>;
 return <section className={'hxs'+(mr?' hxs-mr':' hxs-ar')} aria-label={title}>
   <div className="hxs-intro">
    <div className="hxs-intro-mark"><Icon kind={mode}/></div>
    <div><p className="hxs-eyebrow">{mr?'REALTÀ MISTA · ANCORE E INTERAZIONE':'REALTÀ AUMENTATA · SUPERFICI REALI'}</p><h3>{motion?'Una sagoma che si muove nello spazio.':mr?'Un reperto con cui interagire.':'Porta il bene nel tuo spazio.'}</h3><p>{motion?'Posiziona la sagoma con un’ancora su un piano. Punta e seleziona MOVIMENTO per avviare o fermare l’animazione.':mr?'Ancora il reperto e la sua scheda alla superficie reale. Punta e seleziona i tasti nello spazio per mostrare i livelli oppure ruotare l’oggetto.':'Cerca una superficie orizzontale con la fotocamera e posiziona il bene con un tocco. Se non c’è un modello, l’app colloca una tavola fotografica.'}</p></div>
   </div>
   <div className="hxs-actions">
     <button className="hxs-launch" type="button" onClick={start} disabled={cap!=='supported'||phase!=='idle'}><Icon kind={mode} size={19}/>{phase==='starting'?'Avvio sessione…':phase==='live'?'Sessione attiva':mr?'Avvia MR':'Avvia AR'}</button>
     {phase!=='idle'&&pending.current&&<button className="hxs-quiet" type="button" onClick={close}><Icon kind="stop" size={17}/> Esci dalla sessione</button>}
     <p role="status">{availableMessage(cap,mr)}</p>
   </div>
   {phase==='idle'&&feedback&&!error&&<p className="hxs-meta" role="status">{feedback}</p>}
   {error&&<p className="hxs-error" role="alert">{error}</p>}
   <div className="hxs-render" ref={host} aria-hidden="true"/>
   <div className="hxs-immersive-overlay" ref={overlay}>
    {phase!=='idle'&&<div className="hxs-immersive-controls">
     <p role="status">{feedback||'Avvio della sessione XR…'}</p>
     {phase==='live'&&<>
      <button type="button" onClick={()=>runtime.current?.place()}>Posiziona</button>
      {mr&&<><button type="button" onClick={()=>runtime.current?.layers()}>Modifica livelli</button><button type="button" onClick={()=>runtime.current?.rotate()}>{motion?'Attiva o ferma movimento':'Ruota reperto'}</button></>}
      <button type="button" onClick={()=>runtime.current?.reset()}>Riposiziona</button>
     </>}
     <button type="button" onClick={close}>Esci</button>
    </div>}
   </div>
   <Preview key={mode+'-'+selected.id} point={selected} mr={mr}/>
   <p className="hxs-meta hxs-privacy"><Icon kind="shield" size={16}/> {mr?'Serve un dispositivo con vista passthrough e ancore WebXR. L’ancora è valida nella sessione e non viene salvata.':'La fotocamera è usata dal dispositivo per il rilevamento della superficie. Questo modulo non invia fotogrammi al server.'}</p>
 </section>;
}
