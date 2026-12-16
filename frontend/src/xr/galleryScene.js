import * as T from 'three'

const mark=(canvas,w,h)=>{canvas.width=w;canvas.height=h;return canvas.getContext('2d')}
function lines(ctx,text,x,y,width,max,leading) {
 let line='',n=0
 const words=String(text||'').trim().split(/\s+/)
 for(let i=0;i<words.length;i++){
   const p=line?line+' '+words[i]:words[i]
   if(line&&ctx.measureText(p).width>width){
     if(++n===max){while(line&&ctx.measureText(line+'…').width>width)line=line.slice(0,-1);ctx.fillText(line+'…',x,y);return}
     ctx.fillText(line,x,y); y+=leading; line=words[i]
   }else line=p
 }
 ctx.fillText(line,x,y,width)
}
export function createGallery(canvas,{navigate,onSessionEnd}) {
 let renderer, stopped=false, group, scopeId=0
 renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65))
 renderer.xr.enabled=true
 renderer.xr.setReferenceSpaceType('local-floor')
 const scene=new T.Scene()
 scene.background=new T.Color('#102622')
 scene.fog=new T.Fog('#102622',13,22)
 const camera=new T.PerspectiveCamera(51,1,.04,45)
 camera.rotation.order='YXZ'
 const rig=new T.Group()
 rig.add(camera);scene.add(rig)
 let yaw=0,pitch=0, pointer=null
 const objects=[], ray=new T.Raycaster(), cursor=new T.Vector2(), rotation=new T.Matrix4()
 const material=(color)=>new T.MeshBasicMaterial({color})
 const box=(parent,w,h,d,x,y,z,color)=>{
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),material(color))
   m.position.set(x,y,z);parent.add(m);return m
 }
 const plane=(parent,w,h,x,y,z,color,map)=>{
   const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color,map:map||null,side:T.DoubleSide}))
   m.position.set(x,y,z);parent.add(m);return m
 }
 const room=new T.Group();scene.add(room)
 box(room,17,.15,18,0,-.08,-2,'#283e37')
 box(room,17,5,.3,0,2.4,-5.7,'#223b36')
 box(room,17,.12,.33,0,.12,-5.49,'#b4844d')
 box(room,17,.06,.33,0,3.54,-5.49,'#a88353')
 box(room,17,.018,.30,0,3.66,-5.49,'#6c6850')
 for(const sign of [-1,1]){
    box(room,.24,4.7,18,sign*8.15,2.3,-1.4,'#293d35')
    for(let i=0;i<5;i++){
      const side=sign*(3.28+i*1.03)
      box(room,.08,4.9,.36,side,2.35,-5.4,i%2?'#43584a':'#344e43')
      box(room,.06,2.4,.09,side,2.35,-5.18,'#546358')
    }
    for(let i=0;i<4;i++)box(room,.021,.022,14,sign*(2.5+i*.82),.009,-1.8,'#46594a')
    box(room,2.45,.12,1,sign*5.2,.46,-2.9,'#bc8853')
    box(room,.10,.41,.88,sign*(5.2-.9),.24,-2.9,'#8e6443')
    box(room,.10,.41,.88,sign*(5.2+.9),.24,-2.9,'#8e6443')
 }
 for(let z=-5;z<=5;z+=.75)box(room,16.3,.018,.014,0,.009,z,'#3c5143')
 const rug=plane(room,5.2,6.8,0,.02,-1.25,'#4e4c36')
 rug.rotateX(-Math.PI/2)
 for(let z=-4.5;z<=1.9;z+=.28){
   const tile=plane(room,5,.02,0,.021,z,'#666148');tile.rotateX(-Math.PI/2)
 }
 for(const x of [-2.53,-2.44,2.44,2.53]){
   const trim=plane(room,.028,6.6,x,.023,-1.25,'#af8855');trim.rotateX(-Math.PI/2)
 }
 const detail=new T.Group();scene.add(detail)
 function texture(w,h,paint) {
   const cn=document.createElement('canvas'),ctx=mark(cn,w,h)
   paint(ctx);const t=new T.CanvasTexture(cn); t.colorSpace=T.SRGBColorSpace;return t
 }
 function plaque(parent,text,w,h,x,y,z,click){
   const t=texture(768,Math.round(768*h/w),ctx=>{
      ctx.fillStyle=click?'#e1ba7d':'#19312d';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height)
      ctx.strokeStyle=click?'#79603d':'#9b815b';ctx.lineWidth=3;ctx.strokeRect(9,9,ctx.canvas.width-18,ctx.canvas.height-18)
      ctx.fillStyle=click?'#182e27':'#e7d2a8';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font=(click?'700 62':'600 38')+'px system-ui';ctx.fillText(text,384,ctx.canvas.height*.49,700)
   })
   const m=plane(parent,w,h,x,y,z,'#fff',t)
   if(click){m.userData.action=click;objects.push(m)}
 }
 plaque(detail,'H E R I T A G E A I   /   G A L L E R I A',3.24,.39,0,3.37,-5.07)
 plaque(detail,'‹   INDIETRO',1.68,.37,-2.35,.72,-3.95,()=>navigate(-1))
 plaque(detail,'AVANTI   ›',1.68,.37,2.35,.72,-3.95,()=>navigate(1))
 const loader=new T.TextureLoader()
 function release(g){g.traverse(n=>{n.geometry?.dispose();if(n.material){n.material.map?.dispose();n.material.dispose()}})}
 function setArtifact(p,i,count){
   const id=++scopeId
   if(group){scene.remove(group);release(group);group=null}
   group=new T.Group();scene.add(group)
   box(group,4.04,2.38,.22,0,2.03,-5.30,'#7f633e')
   box(group,3.95,2.3,.23,0,2.03,-5.27,'#c79e64')
   box(group,3.83,2.18,.24,0,2.03,-5.24,'#1c3029')
   const fallback=texture(1200,680,ctx=>{
      ctx.fillStyle='#243a32';ctx.fillRect(0,0,1200,680)
      for(let j=40;j<330;j+=32){ctx.strokeStyle=j%3?'#6c6249':'#a98150';ctx.beginPath();ctx.rect(j,j,1200-j*2,680-j*2);ctx.stroke()}
      ctx.fillStyle='#e3c28d';ctx.textAlign='center';ctx.font='52px Georgia';ctx.fillText('Archivio visivo',600,365)
   })
   const artwork=plane(group,3.72,2.1,0,2.03,-5.097,'#fff',fallback)
   if(p?.photo?.src){
     loader.load(p.photo.src,t=>{
       if(stopped||id!==scopeId){t.dispose();return}
       t.colorSpace=T.SRGBColorSpace
       const ratio=t.image.width/t.image.height,frame=3.72/2.1
       if(ratio>frame){t.repeat.x=frame/ratio;t.offset.x=(1-t.repeat.x)/2}
       else{t.repeat.y=ratio/frame;t.offset.y=(1-t.repeat.y)/2}
       artwork.material.map.dispose();artwork.material.map=t;artwork.material.needsUpdate=true
     },undefined,()=>{})
   }
   const legend=texture(1200,322,ctx=>{
      ctx.fillStyle='#ead6af';ctx.fillRect(0,0,1200,322)
      ctx.strokeStyle='#916739';ctx.lineWidth=4;ctx.strokeRect(17,17,1166,288)
      ctx.fillStyle='#754820';ctx.font='700 36px system-ui'
      ctx.fillText(`SALA DIGITALE   /   STAZIONE ${String(i+1).padStart(2,'0')} DI ${String(count).padStart(2,'0')}`,60,78,1080)
      ctx.fillStyle='#1b322b';ctx.font='700 68px Georgia';lines(ctx,p?.name||'Nessuna opera',58,157,1075,2,68)
      ctx.fillStyle='#365346';ctx.font='500 33px system-ui';ctx.fillText([p?.city,p?.period].filter(Boolean).join('  ·  '),60,270,1080)
   })
   plane(group,3.36,.9,0,.46,-4.95,'#fff',legend)
 }
 const resize=()=>{
   const r=canvas.parentElement.getBoundingClientRect()
   if(r.width<2||r.height<2)return
   if(!renderer.xr.isPresenting){renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.fov=Math.max(51,T.MathUtils.radToDeg(2*Math.atan(.51/camera.aspect)));camera.updateProjectionMatrix()}
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas.parentElement);resize()
 const placeCamera=()=>{camera.position.set(0,1.58,2.72);camera.rotation.set(pitch,yaw,0,'YXZ')}
 placeCamera()
 const pick=()=>{const hit=ray.intersectObjects(objects,false)[0];if(hit)hit.object.userData.action();return Boolean(hit)}
 function controllerPick(e){const c=e.target;c.updateWorldMatrix(true,false);rotation.identity().extractRotation(c.matrixWorld);ray.ray.origin.setFromMatrixPosition(c.matrixWorld);ray.ray.direction.set(0,0,-1).applyMatrix4(rotation);pick()}
 const controllers=[0,1].map(i=>{
   const ctrl=renderer.xr.getController(i);rig.add(ctrl)
   const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-9)]),new T.LineBasicMaterial({color:'#f9d590'}));ctrl.add(line)
   ctrl.addEventListener('select',controllerPick);return ctrl
 })
 const sessionEnd=()=>{if(stopped)return;placeCamera();resize();onSessionEnd()}
 renderer.xr.addEventListener('sessionend',sessionEnd)
 function start(e){if(e.button!==0)return; pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};canvas.setPointerCapture?.(e.pointerId)}
 function move(e){if(!pointer||pointer.id!==e.pointerId)return; const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.abs(dx)+Math.abs(dy)>7)pointer.moved=true;if(pointer.moved){yaw=T.MathUtils.clamp(pointer.yaw-dx*.004,-.62,.62);pitch=T.MathUtils.clamp(pointer.pitch-dy*.004,-.32,.32);placeCamera()}}
 function end(e){if(!pointer||e.pointerId!==pointer.id)return;if(!pointer.moved){const r=canvas.getBoundingClientRect();cursor.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(cursor,camera);pick()}pointer=null}
 const cancel=()=>{pointer=null}
 for(const [name,fn] of [['pointerdown',start],['pointermove',move],['pointerup',end],['pointercancel',cancel]])canvas.addEventListener(name,fn)
 renderer.setAnimationLoop(()=>renderer.render(scene,camera))
 return {
   setArtifact,
   center(){yaw=pitch=0;placeCamera()},
   async present(session){if(stopped)throw new Error('La galleria non è più aperta.');camera.position.set(0,0,0);camera.rotation.set(0,0,0);try{await renderer.xr.setSession(session)}catch(e){if(!stopped)placeCamera();throw e}},
   dispose(){
     stopped=true;observer.disconnect();renderer.setAnimationLoop(null)
     renderer.xr.removeEventListener('sessionend',sessionEnd)
     renderer.xr.getSession()?.end().catch(()=>{})
     for(const c of controllers)c.removeEventListener('select',controllerPick)
     for(const [name,fn] of [['pointerdown',start],['pointermove',move],['pointerup',end],['pointercancel',cancel]])canvas.removeEventListener(name,fn)
     release(scene);renderer.dispose();renderer.forceContextLoss()
   }
 }
}
