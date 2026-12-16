import React,{useRef,useState} from 'react';

const views=[
 ['Insieme','28deg 61deg 0.53m','Segui il profilo delle mura. Ogni angolo della pianta ospita una torre ottagonale.'],
 ['Portale','0deg 83deg 0.41m','Osserva il portale sotto la bifora. Le aperture e le fasce di pietra distinguono i due livelli.'],
 ['Cortile','0deg 1deg 0.49m','Conta i lati del cortile. La stessa forma si ripete nelle torri e nel perimetro esterno.']
];
export default function Castle({src}){
 const ref=useRef(null);
 const [view,setView]=useState(0);
 const [failed,setFailed]=useState(false);
 function move(i){
  setView(i);
  const el=ref.current;
  el.cameraOrbit=views[i][1];
  el.cameraTarget='auto auto auto';
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) el.jumpCameraToGoal?.();
 }
 return <>
  <div className="castle-tabs" role="group" aria-label="Inquadrature del castello">
   {views.map(([label],i)=><button type="button" key={label} aria-pressed={i===view} onClick={()=>move(i)}>{label}</button>)}
  </div>
  <model-viewer ref={ref} src={src} camera-controls="" camera-orbit={views[0][1]} shadow-intensity="1" interaction-prompt="none" alt="Castel del Monte con cortile e otto torri" onerror={()=>setFailed(true)}/>
  <p className="castle-note" aria-live="polite">{failed?'Impossibile caricare il modello. Verifica WebGL nel browser.':views[view][2]}</p>
 </>;
}
