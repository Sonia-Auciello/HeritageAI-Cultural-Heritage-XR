import {useEffect,useRef,useState} from 'react';
const options={langs:['it-IT'],processLocally:true};
const fn=()=>window.SpeechRecognition||window.webkitSpeechRecognition;

export function useMuseoSpeech(){
 const [mic,setMic]=useState('idle'),[listening,setListening]=useState(false),[notice,setNotice]=useState('');
 const [voice,setVoice]=useState(null),[speaking,setSpeaking]=useState(false);
 const alive=useRef(false),active=useRef(null),synthStarted=useRef(false);
 const supportedSynth='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
 function detectVoices(){
  if(!supportedSynth)return;
  // Do not fall back to browser voices described as remote, even if they speak Italian.
  const selected=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('it'));
  setVoice(selected||null);
 }
 async function check(){
  setMic('checking');
  try{
   const Recognition=fn();
   if(!window.isSecureContext||!Recognition?.available||!('processLocally' in Recognition.prototype)){
    if(alive.current)setMic('unsupported');return;
   }
   const state=await Recognition.available(options);
   if(alive.current)setMic(['available','downloadable','downloading'].includes(state)?state:'unsupported');
  }catch{if(alive.current)setMic('unsupported');}
 }
 useEffect(()=>{
  alive.current=true;
  return()=>{
   alive.current=false;
   try{active.current?.abort();}catch{} active.current=null;
   if(supportedSynth&&synthStarted.current){window.speechSynthesis.removeEventListener('voiceschanged',detectVoices);window.speechSynthesis.cancel();synthStarted.current=false;}
  };
 },[]);
 async function install(){
  const Recognition=fn();if(mic!=='downloadable'||!Recognition?.install)return;
  setMic('downloading');setNotice('');
  try{
   const installed=await Recognition.install(options);if(!installed&&alive.current)setNotice('Non riesco a installare il pacchetto vocale italiano.');
  }catch{if(alive.current)setNotice('Il browser non ha completato l’installazione della voce in italiano.');}
  finally{if(alive.current)void check();}
 }
 function enableNative(){
  void check();
  if(supportedSynth){
   try{
    if(!synthStarted.current){synthStarted.current=true;window.speechSynthesis.addEventListener('voiceschanged',detectVoices);}
    detectVoices();
   }catch{}
  }
 }
 function stopVoice(){if(supportedSynth&&synthStarted.current)window.speechSynthesis.cancel();setSpeaking(false);}
 function say(text){
  if(!voice||!text)return false;
  window.speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang=voice.lang;u.rate=.94;
  u.onend=u.onerror=()=>{if(alive.current)setSpeaking(false);};
  setSpeaking(true);window.speechSynthesis.speak(u);return true;
 }
 function listen(onText){
  if(listening||active.current||mic!=='available')return;
  const Recognition=fn();if(!Recognition||!('processLocally' in Recognition.prototype))return;
  setNotice('');stopVoice();
  const x=new Recognition();
  try{
   x.lang='it-IT';x.processLocally=true;x.continuous=false;x.interimResults=false;x.maxAlternatives=1;
   if(x.processLocally!==true)throw Error('Local speech unavailable');
   active.current=x;
   x.onresult=e=>{
    if(!alive.current||active.current!==x)return;
    const value=e.results?.[e.resultIndex]?.[0]?.transcript?.trim();
    if(value){onText(value);setNotice('Dettatura locale pronta. Controlla la domanda, poi inviala.');}
   };
   x.onerror=e=>{
    if(!alive.current||active.current!==x)return;
    if(e.error==='not-allowed'||e.error==='service-not-allowed')setNotice('Non è stato autorizzato l’accesso al microfono.');
    else if(e.error==='no-speech')setNotice('Non ho rilevato una domanda. Riprova o scrivila.');
    else if(e.error!=='aborted')setNotice('Dettatura locale non disponibile. Usa il campo di testo.');
    active.current=null;setListening(false);
   };
   x.onend=()=>{if(active.current===x){active.current=null;if(alive.current)setListening(false);}};
   x.start();setListening(true);
  }catch{active.current=null;setListening(false);setNotice('Non è stato possibile avviare la dettatura in locale.');}
 }
 function stopMic(){
  const x=active.current;active.current=null;
  try{x?.abort();}catch{}
  setListening(false);
 }
 return {mic,listening,notice,voice,speaking,check,enableNative,install,listen,stopMic,say,stopVoice};
}

export const handMeter={minScore:.70,holdMs:480,sampleMs:125};
export function testGestureState(prev,category,now){
 const accepted=['Open_Palm','Thumb_Up'].includes(category?.categoryName)&&category.score>=handMeter.minScore?category.categoryName:null;
 if(!accepted){
  return {candidate:null,since:now,locked:prev.locked&&now-(prev.release??now)<330,release:prev.release??now,action:null};
 }
 if(prev.locked)return {...prev,release:null,action:null};
 if(accepted!==prev.candidate)return {candidate:accepted,since:now,locked:false,release:null,action:null};
 if(now-prev.since>=handMeter.holdMs)return {...prev,locked:true,release:null,action:accepted};
 return {...prev,release:null,action:null};
}
export async function makeMuseoRecognizer(signal){
 const main='/museo-hands';
 const status=await fetch(main+'/status.json',{signal});
 if(!status.ok||!(await status.json().catch(()=>({}))).installed)throw Error('Esegui Attiva_Gesti_Museo_Windows.cmd oppure python scripts/attiva_gesti_museo.py, poi ricarica.');
 const bundle=main+'/vision_bundle.mjs';
 const {GestureRecognizer,FilesetResolver}=await import(/* @vite-ignore */bundle);
 if(signal.aborted)return null;
 const files=await FilesetResolver.forVisionTasks(main+'/wasm');
 const instance=await GestureRecognizer.createFromOptions(files,{
  baseOptions:{modelAssetPath:main+'/gesture_recognizer.task',delegate:'CPU'},
  runningMode:'VIDEO',numHands:1,
  minHandDetectionConfidence:.62,minHandPresenceConfidence:.62,minTrackingConfidence:.6,
  cannedGesturesClassifierOptions:{scoreThreshold:.65,categoryAllowlist:['Open_Palm','Thumb_Up']}
 });
 if(signal.aborted){instance.close();return null;}
 return instance;
}

async function wav16000(blob){
 if(blob.size>8*1024*1024)throw Error('L’audio è troppo grande. Scegli una clip breve.');
 const Audio=window.AudioContext||window.webkitAudioContext;
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(!Audio||!Offline)throw Error('La conversione audio non è disponibile in questo browser.');
 const audio=new Audio();
 let input;
 try{input=await audio.decodeAudioData(await blob.arrayBuffer());}
 finally{await audio.close?.().catch(()=>{});}
 if(input.duration>25||input.duration<.18)throw Error('Scegli una clip tra 0,18 e 25 secondi.');
 const length=Math.min(Math.round(input.duration*16000),400000);
 const render=new Offline(1,length,16000);
 const src=render.createBufferSource();src.buffer=input;src.connect(render.destination);src.start();
 const out=(await render.startRendering()).getChannelData(0);
 const buf=new ArrayBuffer(44+out.length*2),view=new DataView(buf);
 const text=(s,i)=>[...s].forEach((ch,j)=>view.setUint8(i+j,ch.charCodeAt(0)));
 text('RIFF',0);view.setUint32(4,36+out.length*2,true);text('WAVE',8);text('fmt ',12);
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,16000,true);view.setUint32(28,32000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
 text('data',36);view.setUint32(40,out.length*2,true);
 for(let i=0;i<out.length;i++){const value=Math.max(-1,Math.min(1,out[i]));view.setInt16(44+2*i,value<0?value*32768:value*32767,true);}
 return new Blob([buf],{type:'audio/wav'});
}
export function useMuseoVosk(){
 const [available,setAvailable]=useState(false),[phase,setPhase]=useState('idle'),[note,setNote]=useState('');
 const recorder=useRef(null),stream=useRef(null),request=useRef(null),timer=useRef(null),id=useRef(0),enabled=useRef(false);
 function haltMic(){window.clearTimeout(timer.current);timer.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;}
 useEffect(()=>{
  enabled.current=true;const c=new AbortController();
  fetch('/api/museo/voce/status',{signal:c.signal}).then(r=>r.ok?r.json():null).then(v=>{if(enabled.current)setAvailable(Boolean(v?.available));}).catch(()=>{});
  return()=>{enabled.current=false;id.current++;c.abort();request.current?.abort();haltMic();};
 },[]);
 async function transcribe(blob,onText,version=id.current){
  if(!available||!enabled.current||version!==id.current)return;
  request.current?.abort();const c=new AbortController();request.current=c;
  setPhase('decoding');setNote('Trascrizione italiana in corso con Vosk sul server locale…');
  try{
   const body=await wav16000(blob);if(c.signal.aborted||version!==id.current)return;
   const response=await fetch('/api/museo/voce/trascrivi',{method:'POST',headers:{'Content-Type':'audio/wav'},body,signal:c.signal});
   const result=await response.json().catch(()=>({}));
   if(c.signal.aborted||version!==id.current)return;
   if(!response.ok)throw Error(typeof result.detail==='string'?result.detail:'La trascrizione locale non è riuscita.');
   const clean=result.text?.trim();
   if(clean){onText(clean);setNote('Trascrizione locale pronta. Controlla la domanda, poi inviala.');}
   else setNote('Non ho trovato parole nell’audio. Riprova o scrivi la domanda.');
  }catch(e){if(!c.signal.aborted&&version===id.current)setNote(e.message||'Audio non leggibile.');}
  finally{if(!c.signal.aborted&&version===id.current)setPhase('idle');}
 }
 async function start(onText){
  if(!available||phase!=='idle')return;
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder||!window.isSecureContext){setNote('Il browser non consente di registrare. Puoi caricare un audio WAV.');return;}
  const version=++id.current;setPhase('requesting');setNote('');
  try{
   const next=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:{ideal:1},echoCancellation:true}});
   if(!enabled.current||version!==id.current){next.getTracks().forEach(t=>t.stop());return;}
   stream.current=next;
   const m=new MediaRecorder(next);recorder.current=m;const chunks=[];
   m.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   m.onerror=()=>{if(version!==id.current)return;recorder.current=null;haltMic();setPhase('idle');setNote('Registrazione interrotta. Puoi caricare un WAV.');};
   m.onstop=()=>{if(version!==id.current)return;recorder.current=null;haltMic();if(chunks.length)void transcribe(new Blob(chunks,{type:m.mimeType}),onText,version);else{setPhase('idle');setNote('La registrazione è vuota.');}};
   m.start();setPhase('recording');setNote('Registrazione locale · massimo 18 secondi.');
   timer.current=window.setTimeout(()=>{if(m.state==='recording')m.stop();},18000);
  }catch(e){if(version===id.current){haltMic();setPhase('idle');setNote(e.name==='NotAllowedError'?'Permesso microfono negato. Usa un WAV oppure scrivi.':'Non riesco ad avviare il microfono.');}}
 }
 function stop(){if(recorder.current?.state==='recording')recorder.current.stop();}
 function cancel(){
  id.current++;request.current?.abort();stop();recorder.current=null;haltMic();setPhase('idle');setNote('');
 }
 return {available,phase,note,start,stop,cancel,transcribe};
}
