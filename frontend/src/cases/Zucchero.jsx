import React,{useEffect,useRef,useState} from 'react';
import Spatial from '../xr/Spatial.jsx';
import {drawing,motifs,inspectPhoto} from './zuccheroVision.js';
import './zucchero.css';

export default function Zucchero(){
 const [image,setImage]=useState(null),[result,setResult]=useState(null),[chosen,setChosen]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[playing,setPlaying]=useState(false);
 const token=useRef(0);const [shotId,setShotId]=useState(0);
 useEffect(()=>()=>{token.current++;},[]);
 async function analyze(src){
  const k=++token.current;setShotId(k);setImage(src);setBusy(true);setError('');setResult(null);setChosen('');setPlaying(false);
  try{const r=await inspectPhoto(src);if(k!==token.current)return;setResult(r);setChosen(r.key||'');}
  catch(e){if(k===token.current)setError(e.message||'Analisi non riuscita.');}
  finally{if(k===token.current)setBusy(false);}
 }
 function upload(e){
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>8*1024*1024){setError('Scegli un file PNG, JPEG o WebP fino a 8 MB.');return;}
  const parent=token.current;const reader=new FileReader();reader.onload=()=>{if(parent===token.current)void analyze(reader.result);};reader.onerror=()=>{if(parent===token.current)setError('Il file non è leggibile.');};reader.readAsDataURL(f);
 }
 const motif=motifs[chosen];
 const point=chosen&&result?{id:'zucchero-'+shotId+'-'+chosen,name:motif.name+' di zucchero',city:'Laboratorio digitale',period:'Adattamento didattico',tag:'Sagoma ricavata dall’immagine',summary:'Seleziona MOVIMENTO per avviare o fermare la sagoma ancorata.',photo:{src:result.cleaned,author:'Immagine di sessione'},motion:chosen}:null;
 return <div className="hz-case">
  <header className="hz-intro"><p>CASO 4.5 / XIONG ET AL. (2025)</p><h2>Una figura di zucchero prende vita</h2><p>Il disegno con zucchero fuso è un sapere artigianale effimero. Prova a isolare una sagoma, riconoscerne il motivo e animarla sul tuo tavolo in realtà mista.</p><p><strong>Adattamento didattico:</strong> tre motivi, nessuna ricostruzione di SugArt o del suo riconoscimento gestuale.</p></header>
  <div className="hz-grid">
   <section className="hz-card"><h3>1. Scegli una foto o un campione</h3><p>Fotografa una sagoma singola, con margini liberi e uno sfondo uniforme e contrastato.</p>
    <div className="hz-actions">{Object.entries(motifs).map(([k,m])=><button type="button" key={k} onClick={()=>analyze(drawing(k,'#fbedd5'))}>Prova {m.name}</button>)}</div>
    <label className="hz-upload">Carica una foto<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>
    <small>PNG, JPEG o WebP fino a 8 MB. Analisi nel browser, senza caricamento al server.</small>
    {image&&<img className="hz-image" src={image} alt="Immagine originale"/>}
   </section>
   <section className="hz-card"><h3>2. Leggi o correggi il motivo</h3>
    {error&&<p role="alert">{error}</p>}
    <p role="status">{busy?'Isolo lo sfondo e confronto i contorni…':result?result.key?'Ipotesi del confronto: '+motifs[result.key].name+'.':'Esito incerto: se conosci il motivo, sceglilo a mano.':'I risultati appaiono dopo la selezione di un’immagine.'}</p>
    {result&&<><img className="hz-image hz-processed" src={result.cleaned} alt="Sagoma ripulita, su fondo trasparente"/>
    <p className="hz-score">Somiglianza di contorno (non probabilità di correttezza)</p>
    <ul className="hz-scores">{result.scores.map(s=><li key={s.key}>{motifs[s.key].name}: {Math.round(s.score*100)}/100</li>)}</ul>
    <label className="hz-choice">Motivo da animare<select value={chosen} onChange={e=>{setChosen(e.target.value);setPlaying(false);}}><option value="">Nessun motivo scelto</option>{Object.entries(motifs).map(([k,m])=><option key={k} value={k}>{m.name}</option>)}</select></label></>}
   </section>
  </div>
  {point&&<><section className="hz-card hz-preview"><h3>3. Muovi la sagoma</h3><p>Anteprima 2D: premi il pulsante per provare il movimento personalizzato. Non usa la fotocamera e non ancora la sagoma.</p>
    <div className="hz-stage"><img className={(playing?'hz-go ':'')+'hz-'+chosen} src={result.cleaned} alt={motif.name+' animato'}/></div>
    <button type="button" aria-pressed={playing} onClick={()=>setPlaying(v=>!v)}>{playing?'Ferma il movimento':motif.action}</button>
    <p>In MR, dopo aver posizionato l’ancora, usa il pulsante <strong>MOVIMENTO</strong> nella scena. Le trasformazioni mantengono la stessa ancora.</p></section>
    <Spatial mode="mr" selected={point}/>
  </>}
 </div>;
}
