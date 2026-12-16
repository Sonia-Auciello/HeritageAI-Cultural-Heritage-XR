export const motifs={
 pesce:{name:'Pesce',action:'Nuota',path:'M32 100 Q75 42 150 102 Q83 151 32 111 L6 142 L9 71 Z'},
 fiore:{name:'Fiore',action:'Sboccia',path:'M79 80 C45 77 48 39 72 41 C74 7 110 7 115 41 C143 37 151 75 119 82 C136 103 110 116 96 99 L97 146 L87 146 L86 106 C61 116 56 93 79 80 Z'},
 drago:{name:'Drago',action:'Serpeggia',path:'M20 133 L33 92 L66 102 L81 85 L57 60 L64 44 L96 55 L113 23 L119 44 L144 33 L140 50 L162 53 L158 72 L130 76 L122 93 L102 92 L75 126 L49 118 L31 151 L8 153 Z'}
};
export const drawing=(key,background='transparent')=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="166" viewBox="0 0 180 166"><rect width="100%" height="100%" fill="'+background+'"/><path d="'+motifs[key].path+'" fill="#a14a15"/></svg>');
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
export function readPhoto(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('Immagine non leggibile.'));i.src=src;});}
function describe(img){
 const scale=Math.min(1,216/Math.max(img.width,img.height)),w=Math.max(2,Math.round(img.width*scale)),h=Math.max(2,Math.round(img.height*scale)),n=w*h;
 const c=canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
 const rgba=ctx.getImageData(0,0,w,h),a=rgba.data;
 // Border median estimates an opaque backdrop; transparent backgrounds use alpha directly.
 const channels=[[],[],[]];let transparent=0,border=0;
 for(let i=0;i<n;i++){const x=i%w,y=Math.floor(i/w);if(x>1&&x<w-2&&y>1&&y<h-2)continue;border++;if(a[4*i+3]<38)transparent++;for(let k=0;k<3;k++)channels[k].push(a[4*i+k]);}
 const bg=channels.map(v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]);
 const distance=i=>Math.hypot(a[4*i]-bg[0],a[4*i+1]-bg[1],a[4*i+2]-bg[2]);
 const ds=[];for(let i=0;i<n;i++){const x=i%w,y=Math.floor(i/w);if(x<2||x>=w-2||y<2||y>=h-2)ds.push(distance(i));}
 ds.sort((a,b)=>a-b);const threshold=Math.max(30,ds[Math.floor(ds.length*.8)]*1.65+12);
 const mask=new Uint8Array(n),labels=new Int32Array(n),q=new Int32Array(n);
 for(let i=0;i<n;i++)mask[i]=+(a[4*i+3]>55&&(transparent>border*.5||distance(i)>threshold));
 let id=0,top=0,best=0;
 for(let i=0;i<n;i++){if(!mask[i]||labels[i])continue;++id;let head=0,end=1;q[0]=i;labels[i]=id;
  while(head<end){const j=q[head++],x=j%w;for(const k of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(k>=0&&k<n&&mask[k]&&!labels[k]){labels[k]=id;q[end++]=k;}}
  if(end>top){top=end;best=id;}
 }
 if(!best||top<Math.max(14,n*.012)||top>n*.92)throw Error('Non trovo una sagoma separabile. Inquadra un solo soggetto su sfondo uniforme e contrastato.');
 let l=w,r=0,t=h,b=0;
 for(let i=0;i<n;i++)if(labels[i]===best){const x=i%w,y=Math.floor(i/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 const m=40,normalized=new Uint8Array(m*m),sx=r-l+1,sy=b-t+1,k=Math.max(sx,sy)/(m-4);
 for(let y=0;y<m;y++)for(let x=0;x<m;x++){const dx=Math.round((l+r)/2+(x-(m-1)/2)*k),dy=Math.round((t+b)/2+(y-(m-1)/2)*k);if(dx>=0&&dx<w&&dy>=0&&dy<h)normalized[y*m+x]=+(labels[dy*w+dx]===best);}
 // Keep the cleaned silhouette with transparent padding; no image leaves the browser.
 const out=canvas(w,h),oc=out.getContext('2d');for(let i=0;i<n;i++)if(labels[i]!==best)a[4*i+3]=0;oc.putImageData(rgba,0,0);
 const crop=canvas(180,166),cc=crop.getContext('2d'),z=Math.min(157/sx,144/sy);cc.drawImage(out,l,t,sx,sy,(180-sx*z)/2,(166-sy*z)/2,sx*z,sy*z);
 return {mask:normalized,cleaned:crop.toDataURL('image/png')};
}
let references;
function similarity(a,b){
 let best=0;
 for(const angle of [0,-15,15,-30,30,90,-90,180])for(const mirror of [-1,1]){
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);let hit=0,union=0;
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){const dx=x-19.5,dy=y-19.5,u=Math.round(19.5+mirror*(dx*c-dy*s)),v=Math.round(19.5+dx*s+dy*c);const other=u>=0&&u<40&&v>=0&&v<40?b[v*40+u]:0,one=a[y*40+x];union+=one||other;hit+=one&&other;}
  best=Math.max(best,hit/Math.max(1,union));
 }
 return best;
}
export async function inspectPhoto(src){
 const shot=describe(await readPhoto(src));
 references??=Promise.all(Object.keys(motifs).map(async key=>[key,describe(await readPhoto(drawing(key))).mask]));
 const scores=(await references).map(([key,mask])=>({key,score:similarity(shot.mask,mask)})).sort((a,b)=>b.score-a.score);
 return {...shot,scores,key:scores[0].score>=.68&&scores[0].score-scores[1].score>=.14?scores[0].key:null};
}
