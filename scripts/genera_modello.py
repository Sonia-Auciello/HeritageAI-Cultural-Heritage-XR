"""GLB originale: modello didattico semplificato, non rilievo metrico."""
import json, math, struct
from pathlib import Path
positions=[]; normals=[]; colors=[]
def add(a,b,c,col):
 u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)]
 n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
 norm=math.sqrt(sum(i*i for i in n)) or 1;n=tuple(i/norm for i in n)
 for p in (a,b,c):positions.extend(p);normals.extend(n);colors.extend(col)
def quad(a,b,c,d,col):
 add(a,b,c,col);add(a,c,d,col)
def ring(cx,cz,ro,ri,lo,hi,n,col,phase=math.pi/8):
 def t(i,r,h):
  a=i/n*math.tau+phase
  return cx+r*math.cos(a),h,cz+r*math.sin(a)
 for i in range(n):
  j=i+1
  tint=0.93+(i%3)*0.035
  stone=tuple(c*tint for c in col)
  quad(t(j,ro,lo),t(i,ro,lo),t(i,ro,hi),t(j,ro,hi),stone)
  if ri:
   quad(t(i,ri,lo),t(j,ri,lo),t(j,ri,hi),t(i,ri,hi),tuple(c*.82 for c in col))
   quad(t(i,ro,hi),t(i,ri,hi),t(j,ri,hi),t(j,ro,hi),tuple(min(1,c*1.1) for c in col))
  else:
   add(t(i,ro,hi),(cx,hi,cz),t(j,ro,hi),col)
# Architectural accents in local facade coordinates. Positive z faces the viewer.
light=(.91,.775,.58)
shadow=(.32,.216,.13)
dark=(.054,.043,.039)
def facade(cx,cz,angle,radius,door=False,tower=False):
 def pt(x,y,d):
  return (cx+math.sin(angle)*(radius+d)+math.cos(angle)*x,y,
          cz+math.cos(angle)*(radius+d)-math.sin(angle)*x)
 def face(x,y,w,h,d,col):
  quad(pt(x-w,y,d),pt(x+w,y,d),pt(x+w,y+h,d),pt(x-w,y+h,d),col)
 def arch(x,y,w,h,d,col):
  face(x,y,w,h,d,col)
  for k in range(12):
   def arc(j):
    a=j*math.pi/12
    return pt(x+w*math.cos(a),y+h+w*math.sin(a),d)
   add(pt(x,y+h,d),arc(k),arc(k+1),col)
 if tower:
  for y in (.033,.078):
   face(0,y,.00165,.009,.0003,light)
   face(0,y+.001,.00085,.007,.0005,dark)
  return
 for x in (-.003,.003):
  arch(x,.058,.0036,.012,.0003,light)
  arch(x,.059,.0024,.010,.0006,dark)
 face(0,.057,.008,.0016,.0008,shadow)
 if door:
  for i,col in enumerate((shadow,light,shadow,dark)):
   arch(0,.012,.011-i*.0014,.020,.0004+i*.0004,col)
  add(pt(-.014,.042,.002),pt(.014,.042,.002),pt(0,.051,.002),light)
  add(pt(-.010,.043,.0022),pt(.010,.043,.0022),pt(0,.049,.0022),shadow)
 else:
  arch(0,.025,.0046,.011,.0003,light)
  arch(0,.026,.0033,.010,.0006,dark)
ring(0,0,.159,0,0,.006,8,(.09,.18,.15))
ring(0,0,.155,0,.006,.009,8,(.43,.49,.30))
ring(0,0,.136,0,.009,.012,8,(.55,.44,.30))
ring(0,0,.101,.038,.012,.09,8,(.72,.535,.33))
ring(0,0,.038,0,.012,.014,8,shadow)
for y in (.013,.050,.085):
 ring(0,0,.102,.037,y,y+.002,8,light)
ring(0,0,.103,.096,.086,.093,8,light)
ring(0,0,.043,.037,.086,.093,8,light)
for i in range(8):
 a=math.pi/8+i*math.tau/8
 x=.101*math.cos(a); z=.101*math.sin(a)
 facade(0,0,i*math.pi/4,.101*math.cos(math.pi/8),i==0)
 ring(x,z,.025,.014,.012,.110,8,(.79,.61,.41),a+math.pi/8)
 for y in (.015,.05,.101,.109):
  ring(x,z,.026,.014,y,y+.0025,8,light,a+math.pi/8)
 ring(x,z,.014,0,.094,.099,8,shadow,a+math.pi/8)
 for j in range(8):
  facade(x,z,j*math.pi/4,.025*math.cos(math.pi/8),tower=True)
p=[]; views=[]; ac=[]
for arr in (positions,normals,colors):
 data=struct.pack('<'+'f'*len(arr),*arr)
 idx=len(views);views.append({'buffer':0,'byteOffset':sum(map(len,p)),'byteLength':len(data),'target':34962})
 d={'bufferView':idx,'componentType':5126,'count':len(arr)//3,'type':'VEC3'}
 if idx==0:
  d.update(min=[min(arr[k::3]) for k in range(3)],max=[max(arr[k::3]) for k in range(3)])
 ac.append(d);p.append(data)
bin=b''.join(p)
g={'asset':{'version':'2.0','generator':'HeritageAI, modello didattico'},'scene':0,'scenes':[{'nodes':[0]}],
 'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'COLOR_0':2},'material':0}]}],
 'materials':[{'doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.84}}],
 'buffers':[{'byteLength':len(bin)}],'bufferViews':views,'accessors':ac}
j=json.dumps(g,separators=(',',':')).encode();j+=b' ' *((-len(j))%4);bin+=b'\0' *((-len(bin))%4)
out=struct.pack('<III',0x46546c67,2,28+len(j)+len(bin))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(bin),b'BIN\0')+bin
(Path(__file__).resolve().parents[1]/'frontend/public/media/castel-del-monte.glb').write_bytes(out)
