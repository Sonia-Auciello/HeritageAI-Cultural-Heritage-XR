import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const textColor='#fdf7df';
const markColor='#e1bb7d';
function words(ctx,text,x,y,maxWidth,lineHeight,maxLines=2) {
  const values=String(text||'').trim().split(/\s+/).filter(Boolean);
  for(let i=0;i<maxLines&&values.length;i++){
    let line=values.shift();
    while(values.length&&ctx.measureText(line+' '+values[0]).width<=maxWidth)line+=' '+values.shift();
    if(i===maxLines-1&&values.length){while(ctx.measureText(line+'…').width>maxWidth&&line.length)line=line.slice(0,-1);line+='…';}
    ctx.fillText(line,x,y+i*lineHeight,maxWidth);
  }
}
function canvasPlane(width,height,ratio,paint) {
  const c=document.createElement('canvas');c.width=Math.round(512*ratio);c.height=512;
  const ctx=c.getContext('2d');paint(ctx,c.width,c.height);
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
}
function plaque(point){
  return canvasPlane(.4,.2,2,(ctx,w,h)=>{
    ctx.fillStyle='#163a30';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#c19f64';ctx.lineWidth=4;ctx.strokeRect(12,12,w-24,h-24);
    ctx.fillStyle=markColor;ctx.font='700 36px system-ui';words(ctx,'HERITAGEAI · NOTA DI VISITA',52,69,w-100,40,1);
    ctx.fillStyle=textColor;ctx.font='73px Georgia';words(ctx,point.name,50,157,w-100,77,2);
    ctx.fillStyle='#e7e4c9';ctx.font='700 32px system-ui';words(ctx,[point.city,point.period].filter(Boolean).join(' · '),52,284,w-100,38,1);
    ctx.font='44px Georgia';words(ctx,point.summary||point.tag,52,340,w-100,45,3);
  });
}
function control(label,code,width=.16) {
  const p=canvasPlane(width,.071,2.4,(ctx,w,h)=>{
    ctx.fillStyle='#203e35';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=markColor;ctx.lineWidth=13;ctx.strokeRect(10,10,w-20,h-20);
    ctx.fillStyle='#f9efd6';ctx.font='700 130px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(label,w/2,h/2,w-85);
  });
  p.userData.action=code;
  return p;
}
function disposeObject(object){
  if(!object)return;
  const seen=new Set(),release=resource=>{if(resource?.dispose&&!seen.has(resource)){seen.add(resource);resource.dispose();}};
  object.traverse(o=>{
    release(o.geometry);
    for(const material of Array.isArray(o.material)?o.material:[o.material]){
      if(!material)continue;
      for(const value of Object.values(material))if(value?.isTexture)release(value);
      release(material);
    }
  });
}
const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3(),position=new THREE.Vector3();
const yAxis=new THREE.Vector3(0,1,0), forward=new THREE.Vector3(0,0,-1);
const localNormal=new THREE.Vector3(),dir=new THREE.Vector3(),origin=new THREE.Vector3();
const ray=new THREE.Raycaster(),limits={near:0.01,far:16};
const textures=new THREE.TextureLoader(),models=new GLTFLoader();

export async function beginSpatial({session,host,point,mr,notify,onFinish}){
  const motion=mr&&['pesce','fiore','drago'].includes(point.motion)?point.motion:null;
  let moving=false,elapsed=0,lastTick=null;
  let active=true,hitSource=null,anchor=null,creating=false,placed=false,locating=false,queue=false;
  let renderer=null,scene=null,reticle=null,base=null,dolly=null,artifact=null,info=null,currentCarousel=0;
  let controls=[],pointers=[],rayInput=null,rayPose=null,viewSpace=null,xrSpace=null,currentHit=false,currentAnchor=true,rotationIndex=0;
  function clean(){
    if(!active)return;
    active=false;session.removeEventListener('end',onSessionEnd);session.removeEventListener('select',select);
    try{hitSource?.cancel();anchor?.delete();}catch{}
    if(renderer){renderer.setAnimationLoop(null);renderer.dispose();renderer.domElement?.remove();}
    disposeObject(scene);
    onFinish?.();
  }
  function onSessionEnd(){queueMicrotask(clean);}
  session.addEventListener('end',onSessionEnd,{once:true});
  const shutdown=()=>session.end().catch(()=>{}).finally(clean);
  const availability = text=>{if(active)notify(text);};
  function layers(){
    currentCarousel=(currentCarousel+1)%3;
    artifact.visible=currentCarousel!==2;info.visible=currentCarousel!==1;
    availability(['Mostro reperto e scheda.','Mostro il reperto: scheda nascosta.','Mostro la scheda: reperto nascosto.'][currentCarousel]);
  }
  function rotate(){
    rotationIndex=(rotationIndex+1)%8;artifact.rotation.y=rotationIndex*Math.PI/4;availability('Reperto ruotato di 45 gradi.');
  }
  function toggleMotion(){
    if(!motion)return rotate();
    moving=!moving;elapsed=0;lastTick=null;
    if(!moving){artifact.position.set(0,0,0);artifact.rotation.set(0,0,0);artifact.scale.setScalar(1);}
    availability(moving?'Movimento avviato sulla stessa ancora.':'Movimento fermato. L’ancora resta in posizione.');
  }
  function select(e){
    if(!placed){queue=true;return;}
    if(!mr||!currentAnchor||!controls.length)return;
    rayInput=e.inputSource?.targetRaySpace||null;
    if(rayInput)try{rayPose=e.frame?.getPose(rayInput,xrSpace)||null;}catch{rayPose=null;}
  }
  function createExhibit(){
    base=new THREE.Group();base.matrixAutoUpdate=false;base.visible=false;
    dolly=new THREE.Group();artifact=new THREE.Group();
    dolly.add(artifact);
    const plate=new THREE.Mesh(new THREE.CylinderGeometry(.21,.225,.043,42),new THREE.MeshStandardMaterial({color:0x294e3e,roughness:.82}));
    plate.position.y=.024;dolly.add(plate);
    const textureFrame=new THREE.Mesh(new THREE.BoxGeometry(.337,.238,.012),new THREE.MeshStandardMaterial({color:0xd9b97d,roughness:.75}));
    textureFrame.position.set(0,.177,0);
    let placeholderActive=true;
    const placeholder=new THREE.Group();if(!motion)placeholder.add(textureFrame);else disposeObject(textureFrame);
    const picture=new THREE.Mesh(new THREE.PlaneGeometry(.317,.218),new THREE.MeshBasicMaterial({color:motion?0xffffff:0x54715d,...(motion?{transparent:true,alphaTest:.12}:{} )}));
    picture.position.set(0,.177,.007);if(motion)picture.visible=false;placeholder.add(picture);artifact.add(placeholder);
    if(point.photo?.src)textures.load(point.photo.src,texture=>{
      if(!active||!placeholderActive){texture.dispose();return;}
      texture.colorSpace=THREE.SRGBColorSpace;picture.visible=true;picture.material.map=texture;picture.material.color.setHex(0xffffff);
      const img=texture.image;
      if(img?.width&&img?.height){
        const ratio=img.width/img.height,target=.317/.218;
        if(motion)picture.scale.set(Math.min(1,ratio/target),Math.min(1,target/ratio),1);
        else if(ratio>target){texture.repeat.x=target/ratio;texture.offset.x=(1-texture.repeat.x)/2;}
        else{texture.repeat.y=ratio/target;texture.offset.y=(1-texture.repeat.y)/2;}
      }
      picture.material.needsUpdate=true;
    },undefined,()=>{});
    if(point.model)models.load(point.model,gltf=>{
      const model=gltf.scene;if(!active){disposeObject(model);return;}
      const box=new THREE.Box3().setFromObject(model),s=box.getSize(new THREE.Vector3());
      const size=Math.max(s.x,s.y,s.z);
      if(!Number.isFinite(size)||size<=0){disposeObject(model);return;}
      model.scale.multiplyScalar(.39/size);
      box.setFromObject(model);
      const center=box.getCenter(new THREE.Vector3());
      model.position.x-=center.x;model.position.z-=center.z;model.position.y+=.045-box.min.y;
      placeholderActive=false;artifact.remove(placeholder);disposeObject(placeholder);artifact.add(model);
    },undefined,()=>{});
    info=plaque(point);
    info.position.set(mr?.29:0,mr?.22:.43,.015);info.rotation.y=mr?-.11:0;dolly.add(info);
    if(mr){
      // Headsets do not all supply a visible targeting ray: draw our own for tracked pointers.
      pointers=Array.from({length:2},()=>{
        const line=new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(0,0,-1)]),
          new THREE.LineBasicMaterial({color:0xeadaad,transparent:true,opacity:.88})
        );
        line.visible=false;scene.add(line);return line;
      });
      const layers=control('LIVELLI','layers'),rotate=control(motion?'MOVIMENTO':'RUOTA','rotate');
      layers.position.set(-.101,.075,.22);rotate.position.set(.101,.075,.22);
      layers.rotation.x=-.30;rotate.rotation.x=-.30;controls=[layers,rotate];dolly.add(...controls);
    }
    base.add(dolly);scene.add(base);
  }
  function place(pose,cam){
    matrix.fromArray(pose.transform.matrix);base.matrix.copy(matrix);
    position.setFromMatrixPosition(matrix);
    const toCamera=Math.atan2(cam.x-position.x,cam.z-position.z);
    const localForward=Math.atan2(matrix.elements[8],matrix.elements[10]);
    dolly.rotation.y=toCamera-localForward; 
    base.visible=true;placed=true;reticle.visible=false;
    availability(motion?'Sagoma ancorata. Punta e seleziona MOVIMENTO.':mr?'Reperto ancorato. Punta e seleziona LIVELLI o RUOTA.':'Reperto posizionato. Spostati intorno per osservarlo.');
  }
  async function anchorOn(frame,hit,pose,cam){
    creating=true;availability('Creo un’ancora spaziale sul piano rilevato…');
    try{
      let fresh;
      if(typeof hit.createAnchor==='function')fresh=await hit.createAnchor();
      else if(typeof frame.createAnchor==='function')fresh=await frame.createAnchor(pose.transform,xrSpace);
      else throw Error('API delle ancore non disponibile');
      if(!active){fresh?.delete();return;}
      if(!fresh?.anchorSpace)throw Error('Ancora non restituita dal dispositivo');
      anchor?.delete();anchor=fresh;
      place(pose,cam);
    }catch{
      if(active){availability('Il dispositivo non ha creato l’ancora richiesta. La sessione MR è stata chiusa.');void shutdown();}
    }finally{creating=false;}
  }
  async function setup(){
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(360,220);renderer.setClearColor(0x000000,0);renderer.xr.enabled=true;
    renderer.xr.setReferenceSpaceType('local');host.appendChild(renderer.domElement);
    const camera=new THREE.PerspectiveCamera(54,1,limits.near,limits.far);
    scene=new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff2d5,0x44463d,2.1));
    const key=new THREE.DirectionalLight(0xfff4db,2.5);key.position.set(2,5,4);scene.add(key);
    createExhibit();
    const ring=new THREE.RingGeometry(.077,.086,44);
    ring.rotateX(-Math.PI/2);
    reticle=new THREE.Mesh(ring,new THREE.MeshBasicMaterial({color:0xbfeab6,side:THREE.DoubleSide,transparent:true,opacity:.9}));
    reticle.visible=false;reticle.matrixAutoUpdate=false;scene.add(reticle);
    if(mr&&Array.isArray(session.enabledFeatures)&&!session.enabledFeatures.includes('anchors'))throw Error('La sessione non offre il supporto ad ancore persistenti nello spazio.');
    await renderer.xr.setSession(session);
    if(!active)return;
    xrSpace=renderer.xr.getReferenceSpace();
    if(!xrSpace)throw Error('Spazio di riferimento XR non disponibile.');
    viewSpace=await session.requestReferenceSpace('viewer');
    if(!active)return;
    hitSource=await session.requestHitTestSource({space:viewSpace});
    if(!active){hitSource?.cancel();return;}
    session.addEventListener('select',select);
    availability('Muovi lentamente il dispositivo e cerca una superficie orizzontale.');
    renderer.setAnimationLoop((time,frame)=>{
      if(!frame||!active)return;
      if(anchor&&placed){
        const anchorPose=frame.getPose(anchor.anchorSpace,xrSpace);
        base.visible=Boolean(anchorPose);
        if(anchorPose)base.matrix.fromArray(anchorPose.transform.matrix);
        if(base.visible!==currentAnchor){currentAnchor=base.visible;availability(base.visible?(motion?'Ancora ritrovata. Usa MOVIMENTO.':'Ancora ritrovata. Usa LIVELLI o RUOTA.'):'Ancora temporaneamente fuori tracciamento. Inquadra di nuovo il piano.');}
      }
      if(!placed&&!creating){
        const hit=frame.getHitTestResults(hitSource)[0];
        const pose=hit?.getPose(xrSpace);
        if(pose){
          matrix.fromArray(pose.transform.matrix).decompose(position,rotation,scale);
          localNormal.copy(yAxis).applyQuaternion(rotation);
        }
        const ok=Boolean(pose&&localNormal.y>.5);
        reticle.visible=ok;
        if(ok)reticle.matrix.fromArray(pose.transform.matrix);
        if(ok!==currentHit){currentHit=ok;availability(ok?'Superficie trovata. Tocca o premi Seleziona per posizionare.':'Cerco una superficie orizzontale…');}
        if(queue){
          queue=false;
          if(ok){
            const viewPose=frame.getViewerPose(xrSpace)?.transform?.position;
            const cam=viewPose?new THREE.Vector3(viewPose.x,viewPose.y,viewPose.z):new THREE.Vector3();
            if(mr)void anchorOn(frame,hit,pose,cam);else place(pose,cam);
          }else availability('Nessuna superficie agganciata. Continua a inquadrare il piano.');
        }
      }
      if(mr){
        const tracked=[...session.inputSources].filter(source=>source.targetRayMode==='tracked-pointer');
        pointers.forEach((line,i)=>{
          const src=tracked[i],pose=placed&&currentAnchor&&src?frame.getPose(src.targetRaySpace,xrSpace):null;
          line.visible=Boolean(pose);
          if(!pose)return;
          matrix.fromArray(pose.transform.matrix).decompose(origin,rotation,scale);
          dir.copy(forward).applyQuaternion(rotation).normalize();
          scene.updateMatrixWorld(true);ray.set(origin,dir);
          const hit=ray.intersectObjects(controls,false)[0];
          line.position.copy(origin);line.quaternion.copy(rotation);
          line.scale.z=hit?Math.min(hit.distance,2):.28;
          line.material.color.setHex(hit?0xcff8be:0xeadaad);
        });
      }
      if(rayInput&&placed&&currentAnchor){
        const pose=rayPose||frame.getPose(rayInput,xrSpace);
        rayInput=null;rayPose=null;
        if(pose){
          matrix.fromArray(pose.transform.matrix).decompose(origin,rotation,scale);
          dir.copy(forward).applyQuaternion(rotation).normalize();
          scene.updateMatrixWorld(true);ray.set(origin,dir);
          const target=ray.intersectObjects(controls,false)[0]?.object;
          if(target?.userData.action==='layers')layers();
          else if(target?.userData.action==='rotate')toggleMotion();
        }
      }
      if(moving&&placed&&currentAnchor){
        if(lastTick!==null)elapsed+=Math.min(.075,Math.max(0,(time-lastTick)/1000));
        lastTick=time;const wave=Math.sin(elapsed*(motion==='drago'?3.3:2.4));
        if(motion==='pesce'){artifact.position.x=.11*wave;artifact.rotation.z=.13*wave;}
        if(motion==='fiore'){const size=.86+.14*wave;artifact.scale.setScalar(size);artifact.rotation.z=.15*wave;}
        if(motion==='drago'){artifact.position.y=.047*wave;artifact.position.x=.07*Math.cos(elapsed*3.3);artifact.rotation.z=.22*wave;}
      }else lastTick=null;
      renderer.render(scene,camera);
    });
  }
  try{await setup();}
  catch(e){await shutdown();throw e;}
  return {
    stop:shutdown,
    place(){if(!placed)queue=true;},
    reset(){
      if(creating)return;
      if(moving)toggleMotion();
      anchor?.delete();anchor=null;placed=false;base.visible=false;currentAnchor=true;
      currentHit=false;queue=false;
      availability('Muovi il dispositivo e cerca un nuovo piano orizzontale.');
    },
    layers(){if(placed&&currentAnchor&&mr)layers();},
    rotate(){if(placed&&currentAnchor&&mr)toggleMotion();}
  };
}
