import React,{useEffect,useMemo,useRef,useState} from 'react';
import Spatial from '../xr/Spatial.jsx';
import {makeSample,motifPng,paletteColor,renderElements,safeSavedMotif,samples,styles,vectorize,vectorSvg} from './porcellanaVector.js';
import './porcellana.css';

const storeKey='heritageai.4.4.raccolta.v1';
const blankForm={title:'',story:'',sourceName:'',sourceUrl:''};
const userLimit=12;
function secureSource(value){
 const t=value.trim();
 if(!t)return null;
 try{
  const u=new URL(t);
  if(u.protocol!=='https:'||!u.hostname||u.username||u.password||t.length>400)throw Error();
  return u.href;
 }catch{throw Error('Indica un indirizzo HTTPS valido, oppure lascia vuoto il campo fonte.');}
}
function validEntry(v) {
 if(!v||typeof v.id!=='string'||!safeSavedMotif(v.motif))return false;
 if(!v.form||Object.keys(blankForm).some(k=>typeof v.form[k]!=='string'||v.form[k].length>520))return false;
 if(!Object.hasOwn(styles,v.style)||typeof v.mirror!=='boolean'||!Array.isArray(v.hidden)||v.hidden.some(i=>!Number.isInteger(i)||i<0||i>6))return false;
 return true;
}
function readList(){
 try{const x=JSON.parse(localStorage.getItem(storeKey)||'[]');return Array.isArray(x)?x.filter(validEntry).slice(0,userLimit):[];}catch{return [];}
}
function download(data,name){
 const a=document.createElement('a');a.href=data;a.download=name;document.body.appendChild(a);a.click();a.remove();
}
function VectorPicture({motif,style='originale',hidden=[],mirror=false,label='Motivo vettoriale',testid}){
 const body=renderElements(motif,style,hidden).map((p,i)=><path key={i} d={p.d} fill={p.fill} fillRule="evenodd"/>);
 return <svg data-testid={testid} viewBox={'0 0 '+motif.width+' '+motif.height} role="img" aria-label={label}>{mirror?<g transform={'translate('+motif.width+' 0) scale(-1 1)'}>{body}</g>:body}</svg>;
}
export default function Porcellana(){
 const input=useRef(null), loadToken=useRef(0), lastObject=useRef(''), [ar,setAr]=useState(null);
 const presets=useMemo(()=>samples.map(s=>{
  const canvas=makeSample(s.id);
  return {...s,canvas,motif:vectorize(canvas,{count:5,cleanup:3})};
 }),[]);
 const first=presets[0];
 const [source,setSource]=useState(first.canvas), [original,setOriginal]=useState(first.canvas.toDataURL('image/png'));
 const [mode,setMode]=useState('fixture'), [current,setCurrent]=useState(first.id), [name,setName]=useState(first.name);
 const [form,setForm]=useState({...blankForm,title:first.name,story:first.story});
 const [motif,setMotif]=useState(first.motif), [count,setCount]=useState(5), [cleanup,setCleanup]=useState(3);
 const [style,setStyle]=useState('originale'), [hidden,setHidden]=useState([]),[mirror,setMirror]=useState(false);
 const [library,setLibrary]=useState(readList), [status,setStatus]=useState(''), [error,setError]=useState(''), [busy,setBusy]=useState(false);
 useEffect(()=>()=>{loadToken.current++;if(lastObject.current)URL.revokeObjectURL(lastObject.current);},[]);
 const validShape=hidden.length<motif.layers.length;
 function setView(newStyle='originale',newHidden=[],newMirror=false){
  setStyle(newStyle);setHidden(newHidden);setMirror(newMirror);setAr(null);
 }
 function selectPreset(s){
  loadToken.current++;setBusy(false);if(lastObject.current){URL.revokeObjectURL(lastObject.current);lastObject.current='';}
  setMode('fixture');setCurrent(s.id);setName(s.name);setSource(s.canvas);setOriginal(s.canvas.toDataURL('image/png'));
  setForm({...blankForm,title:s.name,story:s.story});setCount(5);setCleanup(3);setMotif(s.motif);
  setView();setError('');setStatus('Esempio didattico selezionato: '+s.name+'.');
 }
 async function upload(file){
  if(!file)return;
  setError('');setStatus('');
  if(!/^image\/(?:png|jpeg|webp)$/.test(file.type)||file.size>8*1024*1024){setError('Usa un file JPG, PNG o WebP fino a 8 MiB.');return;}
  const token=++loadToken.current,url=URL.createObjectURL(file), image=new Image();
  setBusy(true);
  try{
   image.src=url;await image.decode();
   if(token!==loadToken.current){URL.revokeObjectURL(url);return;}
   const next=vectorize(image,{count:5,cleanup:3});
   if(lastObject.current)URL.revokeObjectURL(lastObject.current);
   lastObject.current=url;setMode('upload');setCurrent(null);
   const uploadName=file.name.replace(/\.[a-z]+$/i,'').slice(0,75);
   setName(uploadName||'Motivo personale');setForm({...blankForm,title:uploadName||'Motivo personale'});
   setSource(image);setOriginal(url);setCount(5);setCleanup(3);setMotif(next);setView();
   setStatus('Immagine elaborata sul dispositivo. Livelli vettoriali ricavati: '+next.layers.length+'.');
  }catch(e){URL.revokeObjectURL(url);if(token===loadToken.current)setError(e.message&&e instanceof Error&&!(e instanceof DOMException)?e.message:'Il browser non riesce a leggere questo file. Prova con un JPG o un PNG.');}
  finally{if(token===loadToken.current)setBusy(false);}
 }
 function recalc(newCount,newCleanup){
  if(!source)return;
  try{
   const next=vectorize(source,{count:newCount,cleanup:newCleanup});
   setMotif(next);setCount(newCount);setCleanup(newCleanup);setHidden([]);setAr(null);setError('');setStatus('Vettore aggiornato: '+next.layers.length+' livelli.');
  }catch(e){setError(e.message);}
 }
 function setNarrative(key,value){setForm(v=>({...v,[key]:value}));setAr(null);}
 function sourceData(){
  const url=secureSource(form.sourceUrl);
  return url?{url,name:form.sourceName.trim()||'Fonte indicata da chi ha creato la scheda'}:null;
 }
 function keep(){
  setError('');setStatus('');
  try{
   if(!validShape)throw Error('Mostra almeno un livello prima di salvare.');
   const title=form.title.trim();if(!title)throw Error('Dai un titolo al motivo prima di salvarlo.');
   sourceData();
   const id=typeof crypto?.randomUUID==='function'?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(36).slice(2);
   const chosen={id,motif,style,mirror,hidden,origin:mode==='saved'?'raccolta':mode,form:{...form,title}};
   if(library.length>=userLimit)throw Error('La raccolta contiene già 12 motivi: rimuovine uno prima di salvarne un altro.');
   const next=[chosen,...library];
   localStorage.setItem(storeKey,JSON.stringify(next));setLibrary(next);setStatus('«'+title+'» aggiunto alla raccolta di questo browser.');
  }catch(e){setError(e instanceof DOMException?'Non è stato possibile salvare in questo browser. Puoi comunque esportare il motivo.':e.message);}
 }
 function restore(v){
  loadToken.current++;setBusy(false);if(lastObject.current){URL.revokeObjectURL(lastObject.current);lastObject.current='';}
  setMode('saved');setCurrent(v.id);setSource(null);setOriginal('');
  setName(v.form.title);setForm({...v.form});setMotif(v.motif);setCount(v.motif.layers.length);setCleanup(3);
  setView(v.style,v.hidden,v.mirror);setError('');setStatus('Motivo ripristinato dalla raccolta.');
 }
 function remove(id){
  setError('');setStatus('');
  try{
   const next=library.filter(v=>v.id!==id);localStorage.setItem(storeKey,JSON.stringify(next));setLibrary(next);
   if(current===id)setCurrent(null);
   setStatus('Motivo rimosso dalla raccolta. I file già esportati restano sul tuo dispositivo.');
  }catch{setError('Non è stato possibile aggiornare la raccolta del browser.');}
 }
 function prepareAr(){
  setError('');setStatus('');
  try{
   if(!validShape)throw Error('Mostra almeno un livello prima di aprire l’AR.');
   const art=motifPng(motif,style,hidden,mirror), reference=sourceData();
   if(!art)throw Error('Non è stato possibile creare la tavola del motivo.');
   const title=form.title.trim()||name;
   setAr({id:'c44-'+Date.now(),name:title,city:'Atelier HeritageAI',period:'Tavola didattica',summary:form.story.trim()||'Rielaborazione vettoriale; nessuna interpretazione culturale verificata.',tag:'Motivo vettoriale',photo:{src:art,author:mode==='fixture'?'Illustrazione originale HeritageAI':'Immagine rielaborata nell’atelier'},...(reference?{source:reference}:{})});
  }catch(e){setError(e.message);}
 }
 function exportFile(kind){
  setError('');setStatus('');
  try{
   if(!validShape)throw Error('Mostra almeno un livello prima di esportare.');
   const title=(form.title.trim()||name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,45)||'motivo';
   if(kind==='SVG'){
    const imageURL=URL.createObjectURL(new Blob([vectorSvg(motif,style,hidden,mirror)],{type:'image/svg+xml'}));
    download(imageURL,'heritageai-'+title+'.svg');setTimeout(()=>URL.revokeObjectURL(imageURL),2000);
   }else{
    const img=motifPng(motif,style,hidden,mirror);if(!img)throw Error('Non è stato possibile generare il PNG.');
    download(img,'heritageai-'+title+'.png');
   }
   setStatus('Esportazione '+kind+' avviata.');
  }catch(e){setError(e.message);}
 }
 let previewSource=null;
 try{previewSource=sourceData();}catch{}
 return <section className="pc44" aria-label="Atelier della porcellana" data-testid="case-porcellana">
   <header className="pc44-hero">
    <div><p className="pc44-kicker">CAPITOLO 4 / ESPERIENZA 4.4</p><h1>Atlante dei <em>motivi.</em></h1>
    <p>Dall’immagine alla forma, dalla forma al racconto. Costruisci una tavola vettoriale e portala nello spazio con l’AR.</p></div>
    <div className="pc44-hero-art" aria-hidden="true"><div><VectorPicture motif={first.motif}/></div><i/><span>01 / FIGURA E FONDO</span></div>
   </header>
   <ol className="pc44-flow" aria-label="Percorso dell’atelier"><li><b>01</b> Scegli un’immagine</li><li><b>02</b> Vettorializza e ritocca</li><li><b>03</b> Racconta ed esponi</li></ol>
   <section className="pc44-section">
    <header className="pc44-heading"><div><p className="pc44-kicker">01 / MATERIALI</p><h2>Da dove parti?</h2></div><button type="button" className="pc44-primary" disabled={busy} onClick={()=>input.current.click()}>{busy?'Elaborazione…':'Carica un’immagine'}</button>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp" hidden aria-label="Carica un’immagine per il motivo" data-testid="pc44-input" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void upload(f);}}/></header>
    <p className="pc44-note">JPG, PNG o WebP, massimo 8 MiB e 20 megapixel. L’immagine originale resta nella sessione del browser. Per una prova scegli un campione progettato per questo atelier, non un’opera storica.</p>
    <div className="pc44-presets">{presets.map(s=><button type="button" key={s.id} aria-pressed={mode==='fixture'&&current===s.id} onClick={()=>selectPreset(s)}><span className="pc44-mini" aria-hidden="true"><VectorPicture motif={s.motif} label={s.name}/></span><span><b>{s.name}</b><small>{s.short}</small></span></button>)}</div>
   </section>
   <div className="pc44-work">
    <section className="pc44-section">
     <header className="pc44-heading"><div><p className="pc44-kicker">02 / OFFICINA VETTORIALE</p><h2>Vedi i livelli.</h2></div><span className="pc44-pill">{motif.layers.length} livelli SVG</span></header>
     <div className={'pc44-previews'+(!original?' pc44-one':'')}>
      {original&&<figure><div><img src={original} alt="Immagine prima della vettorializzazione"/></div><figcaption>Immagine di partenza</figcaption></figure>}
      <figure><div className="pc44-vector"><VectorPicture motif={motif} style={style} hidden={hidden} mirror={mirror} testid="pc44-vector"/></div><figcaption>Vettore modificabile</figcaption></figure>
     </div>
     <div className="pc44-controls">
      <label>Numero di colori <output>{count}</output><input aria-label="Numero di colori" type="range" min="2" max="7" value={count} disabled={!source} onChange={e=>recalc(+e.target.value,cleanup)}/></label>
      <label>Pulizia dei dettagli <output>{cleanup}</output><input aria-label="Pulizia dei dettagli" type="range" min="1" max="5" value={cleanup} disabled={!source} onChange={e=>recalc(count,+e.target.value)}/></label>
     </div>
     {!source&&<p className="pc44-note">È salvato il vettore, non la foto originale. Per ricalcolare i contorni ricarica una foto.</p>}
     <fieldset className="pc44-layers"><legend>Mostra o nascondi livelli</legend>{motif.layers.map((x,i)=><label key={i} style={{'--pc44-swatch':paletteColor(x,i,style)}}><input type="checkbox" checked={!hidden.includes(i)} onChange={()=>{setHidden(v=>v.includes(i)?v.filter(j=>j!==i):[...v,i]);setAr(null);}}/><i aria-hidden="true"/> Livello {i+1}</label>)}</fieldset>
     <div className="pc44-variants"><label>Variante cromatica<select value={style} onChange={e=>setView(e.target.value,hidden,mirror)}>{Object.entries(styles).map(([v,s])=><option key={v} value={v}>{s.name}</option>)}</select></label>
     <label className="pc44-switch"><input type="checkbox" checked={mirror} onChange={e=>setView(style,hidden,e.target.checked)}/> Rifletti orizzontalmente</label></div>
     <p className="pc44-note">La semplificazione accorpa colori e traccia i contorni. Le varianti sono ricolorazioni e trasformazioni procedurali, non immagini create da un modello di diffusione.</p>
    </section>
    <section className="pc44-section pc44-story">
     <p className="pc44-kicker">03 / NOTA DI LETTURA</p><h2>Scrivi il racconto.</h2>
     <p className="pc44-note">Distingui ciò che osservi da ciò che interpreti. La fonte facoltativa viene da te: il programma non certifica l’interpretazione né le attribuisce un’origine.</p>
     <label>Titolo<input value={form.title} maxLength="75" onChange={e=>setNarrative('title',e.target.value)}/></label>
     <label>Nota o interpretazione<textarea maxLength="500" rows="5" value={form.story} onChange={e=>setNarrative('story',e.target.value)} placeholder="Es. i cerchi scandiscono un ritmo regolare…"/></label>
     <label>Nome della fonte (facoltativo)<input value={form.sourceName} maxLength="100" onChange={e=>setNarrative('sourceName',e.target.value)} placeholder="Es. catalogo del museo"/></label>
     <label>Fonte HTTPS (facoltativa)<input type="url" value={form.sourceUrl} maxLength="400" onChange={e=>setNarrative('sourceUrl',e.target.value)} placeholder="https://…"/></label>
     {previewSource&&<a href={previewSource.url} target="_blank" rel="noreferrer">Apri la fonte indicata</a>}
     <div className="pc44-buttons"><button type="button" className="pc44-primary" onClick={keep}>Salva nella raccolta</button><button type="button" className="pc44-secondary" onClick={()=>exportFile('SVG')}>Esporta SVG</button><button type="button" className="pc44-secondary" onClick={()=>exportFile('PNG')}>Esporta PNG</button></div>
    </section>
   </div>
   <div className="pc44-messages">{error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}</div>
   <section className="pc44-section pc44-collection"><header className="pc44-heading"><div><p className="pc44-kicker">04 / RACCOLTA DIGITALE</p><h2>I tuoi motivi.</h2></div><span className="pc44-pill">{library.length} / {userLimit}</span></header>
    <p className="pc44-note">Raccolta privata su questo browser. Salva solo il vettore e la tua nota, non il file originale. Gli SVG esportati si aprono negli editor vettoriali.</p>
    {library.length?<ul>{library.map(v=><li key={v.id}><button className="pc44-open" type="button" onClick={()=>restore(v)}><span className="pc44-mini" aria-hidden="true"><VectorPicture motif={v.motif} style={v.style} hidden={v.hidden} mirror={v.mirror}/></span><span>{v.form.title}</span></button><button className="pc44-remove" type="button" onClick={()=>remove(v.id)} aria-label={'Rimuovi '+v.form.title}>Rimuovi</button></li>)}</ul>:<p className="pc44-empty">Nessun motivo salvato. Dopo aver modificato il vettore usa «Salva nella raccolta».</p>}
   </section>
   <section className="pc44-section pc44-ar"><header className="pc44-heading"><div><p className="pc44-kicker">05 / ESPOSIZIONE</p><h2>Porta il motivo nello spazio.</h2></div><button type="button" className="pc44-primary" onClick={prepareAr}>Prepara la tavola AR</button></header>
    <p>La sessione WebXR colloca la tua tavola su una superficie reale quando il dispositivo lo supporta. Su desktop resta disponibile l’anteprima; non simula una sessione AR.</p>
    {ar&&<Spatial key={ar.id} mode="ar" selected={ar}/>}
   </section>
   <aside className="pc44-reference"><p className="pc44-kicker">DALLA TESI AL PROTOTIPO</p><p><strong>Ceng e Chen (2025) · porcellana intarsiata di Chaoshan.</strong> Il modulo riprende la sequenza documentazione visiva, rielaborazione del motivo, racconto e interazione AR. Gli esempi sono originali didattici: non certificano stili, materiali o simbolismi storici e non replicano il sistema dello studio.</p></aside>
 </section>;
}
