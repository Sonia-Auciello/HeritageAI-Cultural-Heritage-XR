import React,{useEffect,useRef,useState} from 'react'
import * as T from 'three'

function sceneFor(canvas,onPick,onEnd){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor')
 renderer.outputColorSpace=T.SRGBColorSpace
 const scene=new T.Scene();scene.background=new T.Color('#152e25')
 const camera=new T.PerspectiveCamera(54,1,.04,24)
 const ray=new T.Raycaster(),rotation=new T.Matrix4(),targets=[],controllers=[]
 let stopped=false;let session, piece
 function block(parent,w,h,d,x,y,z,color){
   const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}))
   mesh.position.set(x,y,z);parent.add(mesh);return mesh
 }
 function label(w,h,x,y,z,bg,ink,title,action){
   const cn=document.createElement('canvas');cn.width=768;cn.height=Math.floor(768*h/w)
   const g=cn.getContext('2d')
   const render=(text,sub='')=>{
     g.fillStyle=bg;g.fillRect(0,0,cn.width,cn.height)
     g.strokeStyle=ink;g.globalAlpha=.5;g.strokeRect(12,12,cn.width-24,cn.height-24);g.globalAlpha=1
     g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink
     g.font=action?'700 74px system-ui':'600 49px Georgia'
     g.fillText(text,384,cn.height*(sub ? .39 : .49),700)
     if(sub){g.font='600 25px system-ui';g.fillText(sub,384,cn.height*.72,700)}
   }
   render(title)
   const tx=new T.CanvasTexture(cn);tx.colorSpace=T.SRGBColorSpace
   const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx}))
   mesh.position.set(x,y,z);scene.add(mesh)
   if(action){mesh.userData.action=action;targets.push(mesh)}
   return (title,sub)=>{render(title,sub);tx.needsUpdate=true}
 }
 block(scene,8,.12,11,0,-.07,-2,'#344935')
 block(scene,8,4,.1,0,1.98,-4.1,'#213e30')
 for(let i=0;i<16;i++)block(scene,8,.01,.015,0,.001,-4+i*.48,'#465b40')
 for(const x of [-3.6,-2.8,-2,2,2.8,3.6])block(scene,.065,4,.06,x,2,-3.98,'#3b5841')
 block(scene,2.22,1.62,.08,0,1.57,-2.93,'#3d513c')
 block(scene,2.35,.105,.15,0,2.38,-2.86,'#ab794b')
 block(scene,2.35,.105,.15,0,.77,-2.86,'#ab794b')
 for(const x of [-1.12,1.12])block(scene,.105,1.61,.14,x,1.575,-2.86,'#9b7049')
 for(let i=0;i<6;i++)block(scene,.038,1.47,.021,-.825+i*.33,1.57,-2.72,'#8eb287')
 label(2.35,.24,0,2.64,-2.9,'#19332a','#eec88c','ATELIER HERITAGEAI')
 const info=label(2.35,.49,0,.47,-2.82,'#e9c78e','#243c2c','Telaio')
 label(1.14,.28,-1.59,1.21,-2.46,'#e9c78e','#203526','↑  SOPRA', 'over')
 label(1.14,.28,1.59,1.21,-2.46,'#e9c78e','#203526','↓  SOTTO', 'under')
 label(.73,.18,0,.121,-2.5,'#325c45','#efe7ce','ESCI', 'exit')
 function select(e){
   const c=e.target;c.updateWorldMatrix(true,false)
   rotation.extractRotation(c.matrixWorld)
   ray.ray.origin.setFromMatrixPosition(c.matrixWorld)
   ray.ray.direction.set(0,0,-1).applyMatrix4(rotation)
   const hit=ray.intersectObjects(targets,false)[0]
   if(hit){const action=hit.object.userData.action;if(action==='exit')session?.end().catch(()=>{});else onPick(action==='over'?1:0)}
 }
 for(let i=0;i<2;i++){
   const ctrl=renderer.xr.getController(i);scene.add(ctrl);controllers.push(ctrl)
   ctrl.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-7)]),new T.LineBasicMaterial({color:'#fff1bc'})))
   ctrl.addEventListener('select',select)
 }
 const release=o=>o.traverse(v=>{v.geometry?.dispose();v.material?.map?.dispose();v.material?.dispose()})
 function ended(){session=undefined;if(!stopped)onEnd()}
 renderer.xr.addEventListener('sessionend',ended)
 renderer.setSize(640,420,false)
 renderer.setAnimationLoop(()=>renderer.render(scene,camera))
 return {
   update({pattern,woven,next,feedback}){
     if(piece){scene.remove(piece);release(piece)}
     piece=new T.Group();scene.add(piece)
     for(let i=0;i<woven.length;i++){
       const x=-.825+i%6*.33,y=2.21-Math.floor(i/6)*.255
       block(piece,.335,.059,.028,x,y,-2.70,'#d59b57')
       if(woven[i]==='0')block(piece,.04,.108,.028,x,y,-2.67,'#8eb287')
     }
     if(next!==null){const x=-.825+woven.length%6*.33,y=2.21-Math.floor(woven.length/6)*.255
       block(piece,.077,.077,.025,x,y,-2.655,'#f8d39b')}
     info(`${pattern==='tela'?'TELA':pattern==='saia'?'SAIA':'PAUSA'}  ·  ${woven.length}/36`,next===null?(woven.length===36?'Campione completato':'Analizza un campione'):(feedback?.startsWith('Ripeti')?'Riprova · ':'Prossimo incrocio · ')+(next?'Sopra':'Sotto'))
   },
   async show(s){session=s;await renderer.xr.setSession(s);if(stopped)await s.end()},
   dispose(){
     if(stopped)return;stopped=true
     renderer.setAnimationLoop(null)
     renderer.xr.removeEventListener('sessionend',ended)
     for(const c of controllers)c.removeEventListener('select',select)
     session?.end().catch(()=>{})
     release(scene);renderer.dispose()
   }
 }
}
export function TessituraVR({pattern,woven,next,pass,feedback}){
 const [support,setSupport]=useState(false),[active,setActive]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const canvas=useRef(null),engine=useRef(null),session=useRef(null),data=useRef(null),live=useRef(false)
 data.current={pattern,woven,next,pass,feedback}
 useEffect(()=>{
   live.current=true
   if(window.isSecureContext&&navigator.xr?.isSessionSupported)navigator.xr.isSessionSupported('immersive-vr').then(v=>{if(live.current)setSupport(v)}).catch(()=>{})
   return ()=>{live.current=false;engine.current?.dispose();engine.current=null;session.current?.end().catch(()=>{});session.current=null}
 },[])
 useEffect(()=>{engine.current?.update(data.current)},[pattern,woven,next,feedback])
 async function enter(){
   if(!support||!pattern||busy||active)return
   setBusy(true);setMessage('')
   let s
   try{
     s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
     if(!live.current){await s.end();return}
     session.current=s
     if(!engine.current)engine.current=sceneFor(canvas.current,bit=>data.current.pass(bit),()=>{
       session.current=null
       engine.current?.dispose();engine.current=null
       if(live.current){setActive(false);setMessage('Sessione VR terminata: gli incroci restano nel telaio sullo schermo.')}
     })
     engine.current.update(data.current)
     await engine.current.show(s)
     if(live.current){setActive(true);setMessage('Usa il controller per puntare Sopra o Sotto. Il progresso è condiviso col telaio sullo schermo.')}
   }catch{
     await s?.end().catch(()=>{})
     engine.current?.dispose();engine.current=null;session.current=null
     if(live.current){setActive(false);setMessage('Avvio VR non riuscito. Continua con il telaio sullo schermo.')}
   }finally{if(live.current)setBusy(false)}
 }
 return <div className="te-vr">
   <canvas ref={canvas} aria-hidden="true" className={active?'te-xr-canvas te-xr-active':'te-xr-canvas'}/>
   <button type="button" className="te-primary" disabled={busy||!active&&(!pattern||!support)} data-testid="tessitura-vr" onClick={()=>active?session.current?.end().catch(()=>setMessage('Esci con il comando di sistema del visore.')):enter()}>{active?'Esci dalla VR':busy?'Connessione al visore…':'Entra nel telaio in VR'}</button>
   <p role="status">{message||(support?'Disponibile dopo un’analisi concordante.':'Per la VR serve un visore WebXR compatibile: il telaio sullo schermo resta interattivo.')}</p>
 </div>
}
