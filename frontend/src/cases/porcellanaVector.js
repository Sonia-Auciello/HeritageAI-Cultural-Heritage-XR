const sizeLimit = 72;
export const styles = {
 originale: {name:'Colori estratti', hues:null},
 cobalto: {name:'Blu d’atelier', hues:[214,222,194,228,203,219,207]},
 rame: {name:'Terra e rame', hues:[19,31,9,47,19,32,14]},
 giada: {name:'Giada e inchiostro', hues:[146,165,155,177,142,171,161]},
};
export const samples = [
 {id:'petali', name:'Rosetta a sei petali', short:'Simmetria e ripetizione', story:'Sei petali ripetono lo stesso movimento intorno a un centro. Il campione mostra come si può ottenere una composizione leggibile usando forma, intervallo e contrasto. Il significato è un’interpretazione didattica interna, non un’attribuzione culturale.'},
 {id:'onde', name:'Onde sovrapposte', short:'Ritmo e sovrapposizione', story:'Tre fasce ondulate si sovrappongono a distanze regolari. Il campione serve a esplorare il ritmo visivo e il rapporto tra figura e sfondo; non riproduce un motivo storico di Chaoshan.'},
 {id:'rami', name:'Ramo e foglie', short:'Variazione e direzione', story:'Le foglie cambiano lato lungo un ramo centrale. Un asse comune rende visibile il dialogo tra somiglianza e variazione. È un esempio progettato per questo atelier, senza significati tradizionali attribuiti.'},
];
const rgba = color => '#' + color.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const distance = (a,b) => .28*(a[0]-b[0])**2 + .49*(a[1]-b[1])**2 + .23*(a[2]-b[2])**2;
const luminance = c => .2126*c[0]+.7152*c[1]+.0722*c[2];
const nearest = (color,palette) => {
 let index=0, best=Infinity;
 for (let i=0;i<palette.length;i++){const d=distance(color,palette[i]);if(d<best){best=d;index=i;}}
 return index;
};
function paletteFor(pixels, count){
 const hist=new Map();
 for(const pixel of pixels){
  if(pixel===null)continue;
  const key=(pixel[0]>>4)*256+(pixel[1]>>4)*16+(pixel[2]>>4);
  const a=hist.get(key)||[0,0,0,0];
  a[0]+=pixel[0];a[1]+=pixel[1];a[2]+=pixel[2];a[3]++;hist.set(key,a);
 }
 const cloud=[...hist.values()].map(v=>({p:v.slice(0,3).map(x=>x/v[3]),n:v[3]})).sort((a,b)=>b.n-a.n);
 if(!cloud.length)throw Error('L’immagine è trasparente: carica un motivo visibile.');
 const limit=Math.min(count,cloud.length), selected=[cloud[0].p];
 while(selected.length<limit){
  let best=-1, next=null;
  for(const entry of cloud){
   const v=Math.min(...selected.map(x=>distance(entry.p,x)))*Math.sqrt(entry.n);
   if(v>best){best=v;next=entry.p;}
  }
  selected.push(next);
 }
 let centers=selected;
 for(let round=0;round<11;round++){
  const sums=centers.map(()=>[0,0,0,0]);
  for(const {p,n} of cloud){
   const r=sums[nearest(p,centers)];
   r[0]+=p[0]*n;r[1]+=p[1]*n;r[2]+=p[2]*n;r[3]+=n;
  }
  centers=centers.map((c,i)=>sums[i][3]?sums[i].slice(0,3).map(v=>v/sums[i][3]):c);
 }
 return centers;
}
function removeSpecks(labels,w,h,limit){
 const copy=Int16Array.from(labels), seen=new Uint8Array(labels.length);
 for(let start=0;start<labels.length;start++){
  const kind=labels[start];if(seen[start]||kind<0)continue;
  const cells=[start], neighbors=new Map();
  seen[start]=1;
  for(let i=0;i<cells.length;i++){
   const k=cells[i],x=k%w,y=Math.floor(k/w);
   for(const n of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1]){
    if(n<0)continue;
    if(labels[n]===kind){if(!seen[n]){seen[n]=1;cells.push(n);}continue;}
    const v=labels[n];if(v>=0)neighbors.set(v,(neighbors.get(v)||0)+1);
   }
  }
  if(cells.length<limit&&neighbors.size){
   const to=[...neighbors].sort((a,b)=>b[1]-a[1])[0][0];
   for(const index of cells)copy[index]=to;
  }
 }
 return copy;
}
function outline(labels,w,h,kind){
 const stride=w+1, edges=new Map();
 function edge(ax,ay,bx,by){
  const a=ay*stride+ax,b=by*stride+bx;
  if(!edges.has(a))edges.set(a,[]);
  edges.get(a).push(b);
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(labels[i]!==kind)continue;
  if(y===0||labels[i-w]!==kind)edge(x,y,x+1,y);
  if(x===w-1||labels[i+1]!==kind)edge(x+1,y,x+1,y+1);
  if(y===h-1||labels[i+w]!==kind)edge(x+1,y+1,x,y+1);
  if(x===0||labels[i-1]!==kind)edge(x,y+1,x,y);
 }
 const direction=(a,b)=>b-a===1?0:b-a===stride?1:b-a===-1?2:3;
 let d='';
 while(edges.size){
  const first=edges.keys().next().value, loop=[first];
  let prev=null,at=first;
  do{
   const options=edges.get(at);if(!options?.length)break;
   let next=0;
   if(options.length>1&&prev!==null){
    const incoming=direction(prev,at);
    for(const turn of [1,0,3,2]){
     const n=options.findIndex(q=>(direction(at,q)-incoming+4)%4===turn);
     if(n>=0){next=n;break;}
    }
   }
   const [newAt]=options.splice(next,1);
   if(!options.length)edges.delete(at);
   prev=at;at=newAt;loop.push(at);
  }while(at!==first);
  if(loop.length<=4||at!==first)continue;
  loop.pop();
  const corners=loop.filter((v,j)=>direction(loop[(j+loop.length-1)%loop.length],v)!==direction(v,loop[(j+1)%loop.length]));
  if(corners.length<4)continue;
  d+='M'+corners.map(v=>(v%stride)+' '+Math.floor(v/stride)).join('L')+'Z';
 }
 return d;
}
export function vectorize(source,{count=5,cleanup=3}={}){
 const width=source.naturalWidth||source.videoWidth||source.width, height=source.naturalHeight||source.videoHeight||source.height;
 if(!width||!height||width*height>20000000)throw Error('Usa un’immagine valida da non più di 20 megapixel.');
 const scale=sizeLimit/Math.max(width,height), w=Math.max(2,Math.round(width*scale)), h=Math.max(2,Math.round(height*scale));
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Il browser non supporta l’elaborazione Canvas.');
 ctx.drawImage(source,0,0,w,h);
 const bytes=ctx.getImageData(0,0,w,h).data, pixels=[];
 for(let i=0;i<bytes.length;i+=4)pixels.push(bytes[i+3]>=75?[bytes[i],bytes[i+1],bytes[i+2]]:null);
 const colors=paletteFor(pixels,count);
 const initial=Int16Array.from(pixels.map(pixel=>pixel===null?-1:nearest(pixel,colors)));
 const labels=cleanup>1?removeSpecks(initial,w,h,cleanup*cleanup):initial;
 const layers=colors.map((color,i)=>({color:rgba(color),d:outline(labels,w,h,i),light:luminance(color)})).filter(x=>x.d).sort((a,b)=>b.light-a.light);
 if(!layers.length)throw Error('Non sono riuscito a ricavare livelli visibili.');
 return {width:w,height:h,layers};
}
function circle(ctx,x,y,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
export function makeSample(id){
 const canvas=document.createElement('canvas');canvas.width=450;canvas.height=390;
 const x=canvas.getContext('2d');x.fillStyle='#efe4c8';x.fillRect(0,0,450,390);
 if(id==='petali'){
  x.strokeStyle='#29465c';x.lineWidth=7;x.beginPath();x.arc(225,193,144,0,2*Math.PI);x.stroke();
  circle(x,225,193,131,'#c7ddd4');
  for(let i=0;i<6;i++){
   x.save();x.translate(225,193);x.rotate(i*Math.PI/3);x.fillStyle=i%2?'#b66039':'#325d70';x.beginPath();x.ellipse(0,-69,25,54,0,0,2*Math.PI);x.fill();x.restore();
  }
  circle(x,225,193,30,'#d7ad57');circle(x,225,193,12,'#325d70');
 }else if(id==='onde'){
  x.fillStyle='#add1c6';x.fillRect(0,0,450,390);circle(x,346,107,48,'#d8a053');
  for(let i=0;i<3;i++){
   x.fillStyle=['#7bafa7','#3d777a','#214e62'][i];const yy=182+i*63;
   x.beginPath();x.moveTo(-2,yy);x.bezierCurveTo(100,yy-125,200,yy+117,294,yy-24);x.bezierCurveTo(360,yy-88,390,yy-22,452,yy);x.lineTo(452,391);x.lineTo(-2,391);x.closePath();x.fill();
  }
 }else{
  x.fillStyle='#f0e2c3';x.fillRect(0,0,450,390);x.strokeStyle='#784a32';x.lineWidth=14;x.lineCap='round';x.beginPath();x.moveTo(132,350);x.bezierCurveTo(272,241,207,165,334,57);x.stroke();
  for(let i=0;i<5;i++){
   x.save();x.translate(161+i*36,302-i*48);x.rotate((i%2?.9:-.85));x.fillStyle=i%2?'#527673':'#347260';x.beginPath();x.ellipse(-45,0,55,18,0,0,2*Math.PI);x.fill();x.restore();
  }
  circle(x,324,61,23,'#b06139');
 }
 return canvas;
}
export function paletteColor(layer,i,style){
 const hues=styles[style]?.hues;if(!hues)return layer.color;
 const light=Math.round(24+65*layer.light/255), sat=i===0?37:48+(i%3)*7;
 return 'hsl('+hues[i%hues.length]+','+sat+'%,'+light+'%)';
}
export function renderElements(motif,style,hidden){
 return motif.layers.flatMap((layer,i)=>hidden.includes(i)?[]:[{d:layer.d,fill:paletteColor(layer,i,style)}]);
}
export function vectorSvg(motif,style,hidden,mirror){
 const paths=renderElements(motif,style,hidden).map(p=>'<path fill="'+p.fill+'" fill-rule="evenodd" d="'+p.d+'"/>').join('');
 const g=mirror?'<g transform="translate('+motif.width+' 0) scale(-1 1)">'+paths+'</g>':paths;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(motif.width*10)+'" height="'+(motif.height*10)+'" viewBox="0 0 '+motif.width+' '+motif.height+'" role="img"><title>HeritageAI – motivo vettoriale didattico</title>'+g+'</svg>';
}
export function motifPng(motif,style,hidden,mirror){
 const canvas=document.createElement('canvas'), s=10;canvas.width=motif.width*s;canvas.height=motif.height*s;
 const ctx=canvas.getContext('2d');if(!ctx)return '';
 ctx.fillStyle='#f3ead4';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.scale(s,s);
 if(mirror){ctx.translate(motif.width,0);ctx.scale(-1,1);}
 for(const {d,fill} of renderElements(motif,style,hidden)){ctx.fillStyle=fill;ctx.fill(new Path2D(d),'evenodd');}
 return canvas.toDataURL('image/png');
}
export function safeSavedMotif(v){
 return !!v&&Number.isInteger(v.width)&&v.width>=2&&v.width<=sizeLimit&&Number.isInteger(v.height)&&v.height>=2&&v.height<=sizeLimit&&Array.isArray(v.layers)&&v.layers.length>0&&v.layers.length<=7&&v.layers.every(l=>typeof l.d==='string'&&l.d.length<130000&&/^[MLZ\d ]+$/.test(l.d)&&/^#[0-9a-f]{6}$/.test(l.color)&&Number.isFinite(l.light)&&l.light>=0&&l.light<=255);
}
