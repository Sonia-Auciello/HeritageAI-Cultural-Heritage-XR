import React,{useEffect,useRef,useState} from 'react'
import {TessituraVR} from './TessituraVR'
import './tessitura.css'

const rules={tela:'Alterna sopra e sotto; ogni riga parte al contrario della precedente.',saia:'Ripeti due sopra e uno sotto; sposta il ritmo di un filo a ogni riga.'}
const names={tela:'Tela',saia:'Saia'}
const bitAt=(pattern,i)=>pattern==='tela'?+((Math.floor(i/6)+i%6)%2===0):+(((i%6-Math.floor(i/6)+6)%3)!==2)
const protocol=pattern=>Array.from({length:36},(_,i)=>bitAt(pattern,i)).join('')
const example=(kind,mat)=>`/api/tessitura/esempi/${kind}?materiale=${mat==='lana'?'lana':'lino'}`
const encode=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(blob)})
function Loom({woven}){
 return <svg className="te-loom" viewBox="0 0 320 274" role="img" aria-label="Telaio virtuale: ordito verde verticale e trama ocra orizzontale">
  <rect x="14" y="12" width="292" height="250" rx="26" fill="#192d24" stroke="#799077"/>
  <rect x="34" y="30" width="252" height="212" rx="10" fill="#0b2118" stroke="#a98154"/>
  <path d="M58 48H264M58 224H264" stroke="#a3794d" strokeWidth="13" strokeLinecap="round"/>
  {Array.from({length:6},(_,c)=><path key={'v'+c} d={`M${78+c*33} 51V221`} stroke="#8eb287" strokeWidth="6" strokeLinecap="round"/>)}
  {Array.from({length:6},(_,r)=><path key={'g'+r} d={`M62 ${68+r*27}H260`} stroke="#e9ecd0" opacity=".17" strokeDasharray="2 6"/>)}
  {[...woven].map((bit,i)=>{const x=78+i%6*33,y=68+Math.floor(i/6)*27;return <g key={i}>
    <path d={`M${x-(i%6===0?13:17)} ${y}H${x+(i%6===5?13:17)}`} stroke="#d59b57" strokeWidth="10" strokeLinecap={i%6===0||i%6===5?'round':'butt'}/>
    {bit==='0'&&<path d={`M${x} ${y-9}V${y+9}`} stroke="#8eb287" strokeWidth="7" strokeLinecap="round"/>}
  </g>})}
  {woven.length<36&&<rect x={65+woven.length%6*33} y={55+Math.floor(woven.length/6)*27} width="26" height="26" rx="6" stroke="#f8d39b" fill="none" strokeWidth="2" strokeDasharray="3 3"/>}
 </svg>
}
export default function Tessitura(){
 const [sample,setSample]=useState('tela'),[file,setFile]=useState(null),[preview,setPreview]=useState(''),[material,setMaterial]=useState('lino'),[sequence,setSequence]=useState(protocol('tela'))
 const [answer,setAnswer]=useState(null),[working,setWorking]=useState(false),[error,setError]=useState('')
 const [woven,setWoven]=useState(''),[loomStatus,setLoomStatus]=useState('Analizza i segnali e segui il campione nel telaio.')
 const abort=useRef(null)
 useEffect(()=>()=>abort.current?.abort(),[])
 useEffect(()=>{if(!file)return;const url=URL.createObjectURL(file);setPreview(url);return ()=>URL.revokeObjectURL(url)},[file])
 const clear=()=>{abort.current?.abort();abort.current=null;setWorking(false);setAnswer(null);setError('');setWoven('');setLoomStatus('Analizza i segnali e segui il campione nel telaio.')}
 const select=pattern=>{clear();setFile(null);setPreview('');setSample(pattern);setSequence(protocol(pattern))}
 function upload(f){
   if(!f)return
   clear()
   if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>2e6){setError('Usa un file PNG, JPEG o WebP fino a 2 MB.');return}
   setFile(f);setSample(null);setSequence('')
 }
 async function analyze(){
   if(working||(!sample&&!file)||sequence.length<6)return
   clear();setWorking(true)
   const ctrl=new AbortController();abort.current=ctrl
   try{
     let blob=file
     if(!blob){const source=await fetch(example(sample,material),{signal:ctrl.signal});if(!source.ok)throw Error('Campione non disponibile.');blob=await source.blob()}
     const r=await fetch('/api/tessitura/analisi',{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({image_b64:await encode(blob),sequence,material})})
     const payload=await r.json();if(!r.ok)throw Error(typeof payload.detail==='string'?payload.detail:'Dati non validi.')
     if(ctrl.signal.aborted)return
     setAnswer(payload);setLoomStatus(payload.pattern?`Segui la regola ${names[payload.pattern]} nel telaio.`:'Correggi i segnali o prova un altro campione prima di tessere.')
   }catch(e){if(!ctrl.signal.aborted)setError(e.message||'Analisi non riuscita.')}
   finally{if(!ctrl.signal.aborted){setWorking(false);abort.current=null}}
 }
 const pattern=answer?.pattern
 const current=woven.length<36&&pattern?bitAt(pattern,woven.length):null
 const pass=bit=>{
   if(current===null)return
   if(bit!==current){setLoomStatus(`Ripeti il gesto: passa ${current?'sopra':'sotto'} il filo ${woven.length%6+1}. Nessun incrocio aggiunto.`);return}
   const n=woven.length+1;setWoven(woven+String(bit))
   setLoomStatus(n===36?'Campione completato.':n%6===0?`Riga ${n/6} completata. Segui il nuovo ritmo.`:`Passaggio corretto: trama ${bit?'sopra':'sotto'}.`)
 }
 return <section className="te" aria-label="Caso 4.3: tessitura multimodale">
   <header className="te-hero"><p>CASO 4.3 · PATRIMONIO IMMATERIALE</p><h2>Il sapere <em>nel gesto.</em></h2><p>Leggi il tessuto combinando immagine e sequenza. Poi esegui sul telaio la stessa regola, sullo schermo o in realtà virtuale.</p></header>
   <div className="te-pipeline" aria-label="Fasi"><span><b>01</b> Campione</span><span><b>02</b> Evidenze</span><span><b>03</b> Telaio</span></div>
   <div className="te-grid">
   <section className="te-card" aria-label="Campione e sequenza"><h3>Prepara le due evidenze</h3>
    <p>Nei campioni sintetici la trama è ocra e l’ordito verde. Per una prova personalizzata, carica un quadrato centrato con una griglia allineata 6×6 e gli stessi colori.</p>
    <div className="te-actions" role="group" aria-label="Campioni sintetici">
     {Object.keys(names).map(k=><button type="button" key={k} aria-pressed={sample===k} data-testid={'tessitura-sample-'+k} onClick={()=>select(k)}>{names[k]} · esempio</button>)}
    </div>
    <div className="te-inputs"><div>
      {(sample||preview)&&<img className="te-sample" src={sample?example(sample,material):preview} alt={sample?'Campione sintetico '+names[sample]:'Campione caricato'}/>}
      <label>Immagine personalizzata<input type="file" accept="image/png,image/jpeg,image/webp" data-testid="tessitura-upload" onChange={e=>{upload(e.target.files?.[0]);e.target.value=''}}/></label>
      <label>Materiale dichiarato<select value={material} onChange={e=>{clear();setMaterial(e.target.value)}}><option value="lino">Lino</option><option value="lana">Lana</option><option value="non_indicato">Non indicato</option></select></label>
    </div><div>
      <label>Sequenza di incroci<textarea rows="2" maxLength="36" value={sequence} data-testid="tessitura-sequence" onChange={e=>{clear();setSequence(e.target.value.replace(/[^01]/g,''))}}/></label>
      <p className="te-help">Scrivi da 6 a 36 valori: 1 = trama sopra, 0 = trama sotto. Parti in alto a sinistra e leggi ogni riga da sinistra a destra.</p>
      <div className="te-actions"><button type="button" onClick={()=>{clear();setSequence((sequence+'1').slice(0,36))}}>+ Sopra</button><button type="button" onClick={()=>{clear();setSequence((sequence+'0').slice(0,36))}}>+ Sotto</button><button type="button" onClick={()=>{clear();setSequence('')}}>Svuota</button></div>
      <button type="button" className="te-primary" disabled={working||(!file&&!sample)||sequence.length<6} data-testid="tessitura-analyze" onClick={analyze}>{working?'Analisi in corso…':'Confronta immagine e sequenza'}</button>
      {error&&<p role="alert">{error}</p>}
    </div></div>
   </section>
   <section className="te-card" aria-label="Esito dell’analisi"><h3>Cosa dicono i segnali</h3>
    {answer?<div data-testid="tessitura-result" role="status"><p className="te-result"><b>{pattern?`Le evidenze concordano: ${names[pattern]}`:'Nessuna identificazione'}</b></p>
      <dl>
       <dt>Immagine · CNN e controllo geometrico</dt><dd>CNN: {names[answer.image.cnn?.label]||'non conclusiva'} · controllo: {names[answer.image.label]||'non affidabile'} · copertura cromatica {Math.round(answer.image.coverage*100)}%</dd>
       <dt>Sequenza · RNN e confronto con i ritmi</dt><dd>RNN: {names[answer.sequence.rnn?.label]||'non conclusiva'} · controllo: {names[answer.sequence.label]||'non discriminante'} · {answer.sequence.length} passaggi, errori tela {answer.sequence.errors.tela}, saia {answer.sequence.errors.saia}</dd>
       <dt>Materiale · contesto</dt><dd>{answer.material.declared.replace('_',' ')}. Dichiarato, non dedotto da immagine o gesto.</dd>
      </dl>
      {!pattern&&<p>{answer.reason==='disaccordo'?'Immagine e sequenza indicano intrecci diversi.':answer.reason==='modelli_discordanti'?'Le reti e le verifiche di controllo non concordano.':'Almeno un segnale è insufficiente.'} Non propongo un percorso nel telaio.</p>}
    </div>:<p>I due segnali sono letti indipendentemente. Il telaio si imposta solo se entrambi indicano lo stesso intreccio.</p>}
    <p className="te-help">CNN addestrata su 128 immagini sintetiche e RNN su 310 sequenze simulate. Le prove sono controllate anche da centroidi e distanza tra sequenze. Non misura precisione su fotografie, fibre o gesti reali.</p>
   </section>
   </div>
   <section className="te-card te-workshop" aria-label="Telaio interattivo">
    <div><h3>Telaio interattivo</h3><Loom woven={woven}/></div>
    <div><p data-testid="tessitura-instruction">{pattern?rules[pattern]:'Il ritmo sarà impostato dal risultato multimodale.'}</p>
    <p className="te-progress" data-testid="tessitura-progress">{woven.length}/36</p>
    <div className="te-actions">
      <button type="button" className="te-primary" data-testid="tessitura-over" disabled={current===null} onClick={()=>pass(1)}>↑ Sopra</button>
      <button type="button" className="te-primary" data-testid="tessitura-under" disabled={current===null} onClick={()=>pass(0)}>↓ Sotto</button>
      <button type="button" disabled={!woven.length} onClick={()=>{setWoven('');setLoomStatus('Pronto: riparti dal primo filo.')}}>Ricomincia</button>
    </div><p role="status">{loomStatus}</p>
    <TessituraVR pattern={pattern} woven={woven} next={current} pass={pass} feedback={loomStatus}/></div>
   </section>
   <aside className="te-source"><b>Adattamento del caso Li e Wang (2025), tesi pp. 95–98.</b> Lo studio combina informazioni sui materiali, passaggi e gesti con una proposta immersiva. Qui CNN e RNN sono addestrate su esempi sintetici originali e affiancate da controlli più semplici; non riproducono i modelli o i sensori dello studio. In VR il controller è un comando virtuale, non un sistema che riconosce i gesti fisici di una persona.</aside>
 </section>
}
