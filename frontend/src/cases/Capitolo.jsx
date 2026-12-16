import React,{Suspense,lazy,useState} from 'react';
import './capitolo.css';
const Percorso=lazy(()=>import('./Percorso.jsx'));
const Tessitura=lazy(()=>import('./Tessitura.jsx'));
const Porcellana=lazy(()=>import('./Porcellana.jsx'));
const Zucchero=lazy(()=>import('./Zucchero.jsx'));
const Museo=lazy(()=>import('./Museo.jsx'));

const casi=[
 {id:'percorso',sec:'4.2',lett:'I',by:'Pisnyi et al.',tipo:'VISIONE · AR',name:'Riconosci e visita',summary:'Dalla fotocamera alla scheda di un bene: confronto con le foto di riferimento, dialogo con fonti e anteprima AR.',symbol:'occhio',Component:Percorso},
 {id:'tessitura',sec:'4.3',lett:'II',by:'Li e Wang',tipo:'MULTIMODALE · VR',name:'Leggi un intreccio',summary:'Metti a confronto le informazioni di un’immagine e la sequenza di lavorazione, poi prova il telaio nella sala 3D.',symbol:'maglia',Component:Tessitura},
 {id:'porcellana',sec:'4.4',lett:'III',by:'Ceng e Chen',tipo:'MOTIVI · AR',name:'Scomponi un motivo',summary:'Trasforma un motivo in livelli digitali, collegalo a una storia documentata e portalo nello spazio.',symbol:'fiore',Component:Porcellana},
 {id:'zucchero',sec:'4.5',lett:'IV',by:'Xiong et al.',tipo:'ANIMAZIONE · MR',name:'Dai movimento a una forma',summary:'Isola una figura effimera, indica o conferma il motivo e osserva l’animazione in una scena ancorabile in realtà mista.',symbol:'onda',Component:Zucchero},
 {id:'museo',sec:'4.6',lett:'V',by:'Yuen et al.',tipo:'GESTI · VOCE · RAG',name:'Domanda al museo',summary:'Rilevamento, guida con fonti, comandi gestuali e strumenti vocali. La tastiera rimane sempre disponibile.',symbol:'voce',Component:Museo},
];
const shape={occhio:'M3 16c4-5 8-8 13-8s9 3 13 8c-4 5-8 8-13 8S7 21 3 16Zm13-5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',maglia:'M4 6h24v20H4V6Zm5 0v20m7-20v20m7-20v20M4 11h24M4 16h24M4 21h24',fiore:'M16 14C8 8 11 2 16 6c5-4 8 2 0 8Zm-2 2c-7 8-13 5-9 0-4-5 2-8 9 0Zm4 0c7-8 13-5 9 0 4 5-2 8-9 0Zm-2 2c8 6 5 12 0 8-5 4-8-2 0-8Z',onda:'M3 22c8 0 7-12 15-12 4 0 6 3 6 6-4-3-7-1-6 2 1 3 6 4 11 2M4 27c7-1 8-1 13 0 5 1 8 1 11-1M7 10l2-4m3 2 2-4',voce:'M13 18a3 3 0 0 0 6 0V8a3 3 0 0 0-6 0v10Zm-4-2v2a7 7 0 1 0 14 0v-2m-7 9v4m-5 0h10'};
function Orn({type}){return <svg width="35" height="35" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={shape[type]}/></svg>}
class CaseBoundary extends React.Component{
 constructor(p){super(p);this.state={bad:false}}
 static getDerivedStateFromError(){return {bad:true}}
 render(){return this.state.bad?<section className="paper" role="alert">Non riesco ad aprire questa esperienza. Ricarica la pagina o scegli un altro percorso.</section>:this.props.children}
}
export default function Capitolo({points,open,xr,go}){
 const [id,setId]=useState(null);
 const current=casi.find(c=>c.id===id);
 function choose(next){setId(next); requestAnimationFrame(()=>document.querySelector('#hc-active')?.scrollIntoView({block:'start'}));}
 return <div className="hc">
  <header className="hc-hero">
   <div className="hc-ruler" aria-hidden="true"><i/><i/><i/><span>4</span></div>
   <div className="hc-hero-copy"><p className="hc-kicker"><span/> HERITAGEAI · EDIZIONE PORTFOLIO</p><h1>La tesi,<br/><em>da provare.</em></h1><p>Cinque esperienze ispirate alla tesi: riconoscere un bene, interpretare un gesto, leggere un motivo, animare una forma e dialogare con una guida.</p></div>
   <div className="hc-hero-meta"><b>05</b><span>ESPERIENZE<br/>CAPITOLO 4</span></div>
  </header>
  <div className="hc-index">
    <div><p className="hc-kicker">INDICE DEL CAPITOLO</p><h2>Scegli da dove iniziare.</h2></div>
    <p>Il numero indica il paragrafo della tesi. I moduli riusano anche beni e materiali aggiunti da te: non sono cinque demo chiuse.</p>
  </div>
  <div className="hc-cards" role="group" aria-label="Esperienze del capitolo 4">
   {casi.map(c=><button type="button" className="hc-card" key={c.id} aria-pressed={id===c.id} onClick={()=>choose(c.id)}>
    <div className="hc-card-head"><Orn type={c.symbol}/><span>§ {c.sec}</span></div><b>{c.name}</b><span className="hc-card-summary">{c.summary}</span><small>{c.tipo}</small>
   </button>)}
  </div>
  {current?<section id="hc-active" className="hc-active" aria-label={current.name}>
   <div className="hc-active-label"><p className="hc-kicker">§ {current.sec} · ADATTAMENTO DA {current.by.toUpperCase()}</p><button className="link" onClick={()=>{setId(null);window.scrollTo(0,0)}} type="button">Torna all’indice</button></div>
   <CaseBoundary key={id}><Suspense fallback={<p className="paper" role="status">Apro l’esperienza…</p>}><current.Component points={points} open={open} xr={xr} go={go}/></Suspense></CaseBoundary>
  </section>:<div className="hc-empty"><p className="hc-kicker">DALLO STUDIO AL CODICE</p><p>Le esperienze adottano strumenti adatti a un prototipo locale. Dove cambiano modelli, dati o sensori, il progetto lo dichiara. Le prove in emulazione non sostituiscono un collaudo con hardware fisico.</p><button type="button" className="link" onClick={()=>go('thesis')}>Leggi la sezione ricerca ↗</button></div>}
 </div>;
}
