import React, { useState } from 'react'
import './lab.css'
export const LAB_SIZE = 6
export const overAt = (pattern, row, col) => pattern === 'saia' ? (col - row + LAB_SIZE * 2) % 3 < 2 : (row + col) % 2 === 0
const patterns = {
  tela: {name:'Tela', subtitle:'Uno sopra, uno sotto', intro:'Alterna i passaggi. A ogni nuova riga inverti il punto di partenza.'},
  saia: {name:'Saia', subtitle:'Una diagonale prende forma', intro:'Ripeti due sopra e uno sotto. Ogni nuova riga fa slittare il ritmo di un filo.'}
}
const materials = {lino:{name:'Lino',color:'#f7e3b5',description:'Chiaro e asciutto: la trama si legge con contrasto.'}, lana:{name:'Lana',color:'#f4b77a',description:'Calda e morbida: qui è rappresentata con un filo più pieno.'}}
function Weave({points, pattern, material, guide = false}) {
  const size=34, left=82, top=63
  const ended=points.length===LAB_SIZE**2
  const x = c => left+c*size
  const y = r => top+r*size
  const wool=material==='lana'
  return <svg viewBox="0 0 334 304" className="lab-weave" role="img" aria-label="Telaio: fili verticali dell’ordito e passaggi orizzontali della trama">
    <rect x="14" y="12" width="306" height="280" rx="26" fill="#222f27" stroke="#675343" strokeWidth="2"/>
    <rect x="29" y="27" width="276" height="234" rx="14" fill="#141e19" stroke="#a27e4f" strokeWidth="1.5"/>
    {[41,245].map(yy=><g key={yy}><path d={`M41 ${yy} H293`} stroke="#9e7046" strokeWidth="16" strokeLinecap="round"/><path d={`M47 ${yy-3} H287`} stroke="#d1a878" strokeWidth="1" opacity=".8"/></g>)}
    {Array.from({length:LAB_SIZE},(_,c)=><g key={c}><path d={`M${x(c)} 48 V238`} stroke={c%2?'#788e73':'#aac09c'} strokeWidth="6" strokeLinecap="round"/><path d={`M${x(c)-1} 49 V237`} stroke="#d0dfbe" opacity=".35"/><circle cx={x(c)} cy="41" r="3" fill="#e1c192"/><circle cx={x(c)} cy="245" r="3" fill="#e1c192"/></g>)}
    {Array.from({length:LAB_SIZE},(_,r)=><path key={r} d={`M58 ${y(r)} H276`} stroke="#e9ecd0" opacity=".17" strokeDasharray="2 6"/>)}
    {points.map((over,i)=>{
      const r=Math.floor(i/LAB_SIZE),c=i%LAB_SIZE, cx=x(c),cy=y(r)
      const l=c===0?cx-14:cx-18, rr=c===LAB_SIZE-1?cx+14:cx+18
      return <g key={i}><path d={`M${l} ${cy} H${rr}`} stroke={r%2?materials[material].color:'#cf9154'} strokeWidth={wool?14:10} strokeLinecap={c===0||c===LAB_SIZE-1?'round':'butt'}/>
      <path d={`M${l} ${cy-2} H${rr}`} stroke="#fff1d2" strokeWidth="1" opacity=".56"/>
      {!over&&<><path d={`M${cx} ${cy-10} V${cy+10}`} stroke={c%2?'#788e73':'#aac09c'} strokeWidth="7" strokeLinecap="round"/><path d={`M${cx-1} ${cy-8} V${cy+8}`} stroke="#d0dfbe" opacity=".53"/></>}
      </g>
    })}
    {!ended&&<g><rect x={x(points.length%LAB_SIZE)-13} y={y(Math.floor(points.length/LAB_SIZE))-13} width="26" height="26" rx="6" fill="none" stroke="#f8d39b" strokeWidth="2" strokeDasharray="3 3"/>{guide&&<circle cx={x(points.length%LAB_SIZE)} cy={y(Math.floor(points.length/LAB_SIZE))} r="3" fill="#fde0aa"/>}</g>}
    <path d="M111 275 H223" stroke="#b2854e" opacity=".56"/><text x="167" y="284" textAnchor="middle" fill="#e1c192" fontSize="8" letterSpacing="3">TELAIO / {patterns[pattern].name.toUpperCase()}</text>
  </svg>
}
function Choice({onClick, value, text, glyph, disabled}) {
  return <button type="button" className="lab-choice" data-testid={'lab-'+value} onClick={onClick} disabled={disabled}><span aria-hidden="true">{glyph}</span><strong>{text}</strong></button>
}
export default function Lab({go}) {
  const [pattern,setPattern]=useState('tela'), [material,setMaterial]=useState('lino'), [points,setPoints]=useState([])
  const [message,setMessage]=useState({text:'Comincia facendo passare la trama sopra il primo filo.',error:false})
  const [guide,setGuide]=useState(false),[compare,setCompare]=useState(false)
  const done=points.length===LAB_SIZE**2, row=Math.floor(points.length/LAB_SIZE), col=points.length%LAB_SIZE
  const target=overAt(pattern,row,col), next=target?'sopra':'sotto'
  const other=pattern==='tela'?'saia':'tela'
  const reset = p => { setPattern(p); setPoints([]); setCompare(false); setMessage({text:'Telaio pronto. Riparti dal primo filo.',error:false}) }
  const choose = over => {
    if(done)return
    if(over!==target){setMessage({text:`Riprova: al filo ${col+1} la trama passa ${next}. Nessun filo è stato aggiunto.`,error:true});return}
    const count=points.length+1
    setPoints([...points,over])
    setMessage({text:count===LAB_SIZE**2?'Campione completato! Ora puoi confrontare i due intrecci.':count%LAB_SIZE===0?`Riga ${row+1} completata. Osserva come cambia il ritmo nella successiva.`:`Passaggio corretto: trama ${next} l’ordito.`,error:false})
  }
  const keyboard = e => {
    if (e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.tagName==='BUTTON'||e.target.tagName==='SUMMARY') return
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();choose(e.key==='ArrowUp')}
  }
  return <section className="lab-shell" aria-label="Atelier tessile" id="laboratorio-tessile">
    <header className="lab-hero">
      <div className="lab-eyebrow"><span aria-hidden="true">✦</span> HERITAGEAI STUDIO <span className="lab-hero-tag">PATRIMONIO IMMATERIALE</span></div>
      <h1>Atelier <em>tessile.</em></h1>
      <p>Un intreccio, un gesto alla volta. Scegli il materiale, guida il filo e scopri come un cambio di ritmo trasforma il tessuto.</p>
    </header>
    <div className="lab-flow" aria-label="Le tre fasi del laboratorio">
      {['Scegli filo e intreccio','Muovi la trama','Confronta i campioni'].map((step,i)=><div key={step}><span>0{i+1}</span> {step}</div>)}
    </div>
    <div className="lab-workshop">
      <section className="lab-stage" aria-label="Anteprima interattiva del telaio">
        <div className="lab-stage-label"><span>01 / BANCO DI TESSITURA</span><span>{patterns[pattern].name} · {materials[material].name}</span></div>
        <Weave points={points} pattern={pattern} material={material} guide={guide}/>
        <div className="lab-legend"><span><i/> Ordito · verticale</span><span><i/> Trama · orizzontale</span></div>
      </section>
      <section className="lab-panel" tabIndex={0} aria-label="Controlli del telaio; freccia su per sopra, freccia giù per sotto" onKeyDown={keyboard}>
        <h2>Crea il tuo campione</h2>
        <div className="lab-options" role="group" aria-label="Intreccio">
          {Object.entries(patterns).map(([id,opt])=><button type="button" key={id} aria-pressed={id===pattern} onClick={()=>id!==pattern&&reset(id)} data-testid={'lab-pattern-'+id}><b>{opt.name}</b><small>{opt.subtitle}</small></button>)}
        </div>
        <div className="lab-material" role="group" aria-label="Materiale">
          <span>Materiale</span>
          {Object.entries(materials).map(([id,m])=><button type="button" key={id} aria-pressed={material===id} onClick={()=>setMaterial(id)}><i style={{background:m.color}}/>{m.name}</button>)}
        </div>
        <p className="lab-material-note">{materials[material].description} La resa tattile è solo illustrata.</p>
        <p className="lab-instruction">{patterns[pattern].intro}</p>
        <div className="lab-progress-label"><span>{done?'Campione completato':`Riga ${row+1} di 6 · Filo ${col+1} di 6`}</span><span>{points.length}/36</span></div>
        <progress value={points.length} max="36" aria-label="Passaggi completati"/>
        <div className="lab-choices">
          <Choice value="sopra" text="Sopra" glyph="↑" onClick={()=>choose(true)} disabled={done}/>
          <Choice value="sotto" text="Sotto" glyph="↓" onClick={()=>choose(false)} disabled={done}/>
        </div>
        <p className={'lab-status'+(message.error?' lab-error':'')} role="status" data-testid="lab-status">{message.text}</p>
        <div className="lab-actions"><button type="button" aria-pressed={guide} onClick={()=>setGuide(!guide)}>{guide?'Nascondi suggerimento':'Mostra suggerimento'}</button><button type="button" data-testid="lab-reset" onClick={()=>reset(pattern)}>Ricomincia</button><button type="button" aria-expanded={compare} data-testid="lab-compare" onClick={()=>setCompare(!compare)}>{compare?'Chiudi confronto':'Confronta'}</button></div>
        {guide&&!done&&<p className="lab-hint">Prossimo passaggio: <strong>{next}</strong> il filo {col+1}.</p>}
        <p className="lab-keyboard">Da tastiera: <kbd>Tab</kbd> per selezionare, <kbd>Invio</kbd> per scegliere. Nella scheda puoi usare anche <kbd>↑</kbd> e <kbd>↓</kbd>.</p>
      </section>
    </div>
    {compare&&<section className="lab-compare" aria-label="Confronto dei campioni"><h2>Due intrecci, due geometrie</h2><p>Nella tela sopra e sotto si alternano; nella saia lo slittamento dei passaggi forma linee diagonali.</p><div>
      {[pattern,other].map(p=><figure key={p}><Weave pattern={p} material={material} points={Array.from({length:36},(_,i)=>overAt(p,Math.floor(i/6),i%6))}/><figcaption>{patterns[p].name} · esempio completo</figcaption></figure>)}
    </div></section>}
    <aside className="lab-source"><strong>Dalla tesi al gesto</strong><p>Il caso di Li e Wang (2025) discusso nella tesi (pp. 95–98) ispira la scelta di far provare un processo, non solo mostrare un manufatto. L’atelier è una simulazione web originale basata su regole: non replica il sistema dello studio, non usa sensori o IA addestrata sui gesti e non è un’esperienza VR.</p></aside>
  </section>
}
