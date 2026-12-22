import * as THREE from './three/build/three.module.js';
import { RoundedBoxGeometry } from './three/examples/jsm/geometries/RoundedBoxGeometry.js';
const W=1080,H=1920, V3=THREE.Vector3, cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ez=x=>{x=cl(x);return x*x*(3-2*x)}, out=x=>1-Math.pow(1-cl(x),3), lerp=(a,b,k)=>a+(b-a)*k;
const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const mats={}; const M=(c,o={})=>mats[c+JSON.stringify(o)]??=new THREE.MeshStandardMaterial({color:c,roughness:.75,...o});
const BLACK=new THREE.MeshBasicMaterial({color:0x07060d});
function box(w,h,d,m,x=0,y=0,z=0,r=.06){const g=r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)):new THREE.BoxGeometry(w,h,d);
  const o=new THREE.Mesh(g,m.isMaterial?m:M(m));o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o}
function canvasTex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
// ---- faces
const faces={};
function face(kind,ink='#1c1420'){return faces[kind+ink]??=canvasTex(256,256,(g)=>{g.strokeStyle=g.fillStyle=ink;g.lineWidth=13;g.lineCap='round';
  const eye=(x,y,rx,ry)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();if(ink!='#ffffff'){g.fillStyle='#fff';g.beginPath();g.arc(x+5,y-9,6,0,7);g.fill();g.fillStyle=ink}};
  const arc=(x,y,r,a,b)=>{g.beginPath();g.arc(x,y,r,a,b);g.stroke()}, ln=(...p)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()};
  if(kind=='happy'){eye(80,105,17,24);eye(176,105,17,24);arc(128,140,46,.25,Math.PI-.25)}
  if(kind=='blank'){eye(80,105,13,13);eye(176,105,13,13);arc(128,110,70,.7,Math.PI-.7)}
  if(kind=='sleep'){arc(80,100,20,.2,Math.PI-.2);arc(176,100,20,.2,Math.PI-.2);g.beginPath();g.ellipse(128,180,13,17,0,0,7);g.fill()}
  if(kind=='shock'){for(const x of[78,178]){g.fillStyle='#fff';g.beginPath();g.arc(x,105,33,0,7);g.fill();g.lineWidth=8;g.stroke();g.fillStyle=ink;g.beginPath();g.arc(x,105,11,0,7);g.fill()}g.lineWidth=13;ln(50,48,92,40);ln(164,40,206,48);g.beginPath();g.ellipse(128,195,22,30,0,0,7);g.fill()}
  if(kind=='worry'){eye(80,112,17,24);eye(176,112,17,24);ln(52,72,98,54);ln(204,72,158,54);arc(128,215,34,Math.PI+.4,-.4)}
  if(kind=='pity'){eye(80,115,15,20);eye(176,115,15,20);ln(54,78,98,62);ln(202,78,158,62);arc(128,155,30,.3,Math.PI-.3)}
  if(kind=='eyes'){g.beginPath();g.ellipse(80,110,22,30,0,0,7);g.ellipse(176,110,22,30,0,0,7);g.fill()}
  if(kind=='evil'){for(const s of[-1,1]){g.beginPath();g.moveTo(128+s*20,112);g.lineTo(128+s*82,78);g.lineTo(128+s*74,132);g.closePath();g.fill()}g.lineWidth=15;arc(128,128,66,.35,Math.PI-.35)}
  if(kind=='sadeyes'){for(const s of[-1,1]){g.beginPath();g.moveTo(128+s*22,82);g.lineTo(128+s*78,106);g.lineTo(128+s*70,138);g.lineTo(128+s*28,134);g.closePath();g.fill()}arc(128,215,28,Math.PI+.4,-.4)}
 })}
// ---- characters: 5 units tall, facing +z
function person({skin=0xf2c79b,shirt=0xffc81f,pants=0x2f62c9,hair=0x5a3420,style='short',f='happy',shadow=false,flat=1}={}){
  const g=new THREE.Group(),m=c=>shadow?BLACK:M(c),P={};
  const limb=(w,h,d,c,x,y,tip)=>{const j=new THREE.Group();j.position.set(x,y,0);j.add(box(w,h,d,m(c),0,-h/2,0,.12));if(tip!=null)j.add(box(w+.02,.42,d+.02,m(tip),0,-h+.2,0,.12));g.add(j);return j};
  P.legL=limb(.94,2,.94,pants,-.5,2,0x2b2b38);P.legR=limb(.94,2,.94,pants,.5,2,0x2b2b38);
  P.torso=box(2,2,1,m(shirt),0,3,0,.14);g.add(P.torso);
  if(style=='messy'&&!shadow){g.add(box(1.0,.5,.1,m(0xe0a800),0,2.55,.5,.05));g.add(box(1.7,.35,1.2,m(0xe0a800),0,3.95,-.05,.12))}
  P.armL=limb(.9,2,.9,shirt,-1.47,3.9,skin);P.armR=limb(.9,2,.9,shirt,1.47,3.9,skin);
  P.head=new THREE.Group();P.head.position.y=4.05;g.add(P.head);
  P.head.add(box(1.5,1.4,1.4,m(skin),0,.7,0,.28));
  P.fm=new THREE.MeshBasicMaterial({map:face(f,shadow?'#ffffff':undefined),transparent:true});
  const fp=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),P.fm);fp.position.set(0,.68,.715);P.head.add(fp);P.fp=fp;
  const h=(...a)=>P.head.add(box(...a.slice(0,3),m(hair),...a.slice(3)));
  if(style=='short'||style=='messy'||style=='long')h(1.66,.5,1.56,0,1.36,-.03,.16),h(1.66,.95,.4,0,.95,-.62,.14);
  if(style=='messy'){[[-.5,1.7,.3,.3],[0,1.76,.1,-.2],[.5,1.68,.25,.4],[.2,1.72,-.4,.1],[-.35,1.7,-.35,-.4]].forEach(([x,y,z,r])=>{const b=box(.55,.45,.6,m(hair),x,y,z,.1);b.rotation.z=r;P.head.add(b)});h(.5,.3,.3,-.42,1.12,.68,.08);h(.4,.24,.3,.2,1.16,.68,.08)}
  if(style=='long')h(.3,1.5,1.2,-.8,.6,-.1,.12),h(.3,1.5,1.2,.8,.6,-.1,.12),h(1.66,1.7,.35,0,.5,-.68,.12);
  if(style=='cap')h(1.62,.45,1.5,0,1.35,0,.14),h(1.4,.14,.8,0,1.18,.95,.05);
  P.setFace=k=>{P.fm.map=face(k,shadow?'#ffffff':undefined)};
  if(shadow)g.traverse(o=>{o.castShadow=false}); g.scale.z=flat; g.P=P; return g}
const milo=(f='happy')=>person({style:'messy',f});
const shadeM=(f='eyes',flat=.22)=>person({style:'messy',shadow:true,f,flat});
function run(c,t,sp=13,a=1.05){const s=Math.sin(t*sp);c.P.legL.rotation.x=s*a;c.P.legR.rotation.x=-s*a;c.P.armL.rotation.x=-s*a*1.1;c.P.armR.rotation.x=s*a*1.1;c.P.torso.rotation.x=.06;c.position.y=Math.abs(Math.cos(t*sp))*.28}
function sitP(c){c.P.legL.rotation.x=c.P.legR.rotation.x=-Math.PI/2}
// ---- town
function skyDome(a,b,c){const t=canvasTex(8,512,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,a);q.addColorStop(.36,b);q.addColorStop(.5,c);q.addColorStop(1,c);g.fillStyle=q;g.fillRect(0,0,w,h)});
  return new THREE.Mesh(new THREE.SphereGeometry(300,24,24),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false}))}
const TOD={sunset:{sky:['#5a3f96','#ff8a5c','#ffd08a'],sun:0xffa75e,si:3.4,amb:[0xffc9a8,0x7a5a78,1.5],dir:[-22,15,16],fog:0xffb98a,win:0xffe2a0},
  night:{sky:['#050a24','#132257','#2c4483'],sun:0xd5dcff,si:1.7,amb:[0xb4bcf0,0x4a4468,1.5],dir:[16,24,14],fog:0x1c2d63,win:0xffcf5a},
  dawn:{sky:['#4a6bb8','#e9a5b6','#ffe0b8'],sun:0xffd2a8,si:2.6,amb:[0xd8d8ff,0x8a7a94,1.6],dir:[20,14,14],fog:0xeec0c0,win:0xbfd8ee}};
function world(tod,{town=true}={}){const s=new THREE.Scene(),q=TOD[tod];s.q=q;s.tod=tod;s.add(skyDome(...q.sky));s.fog=new THREE.Fog(q.fog,45,190);
  s.add(new THREE.HemisphereLight(...q.amb));const d=new THREE.DirectionalLight(q.sun,q.si);d.position.set(...q.dir).multiplyScalar(2);d.castShadow=true;d.shadow.mapSize.set(2048,2048);
  Object.assign(d.shadow.camera,{left:-32,right:32,top:32,bottom:-32,far:140});d.shadow.bias=-.0008;d.shadow.normalBias=.05;s.add(d,d.target);s.sun=d;
  if(tod=='sunset'||tod=='night'){const o=new THREE.Mesh(new THREE.CircleGeometry(tod=='night'?9:17,40),new THREE.MeshBasicMaterial({color:tod=='night'?0xf4f1d8:0xfff0b8,fog:false}));o.position.set(tod=='night'?34:-14,tod=='night'?92:34,-200);s.add(o)}
  if(tod=='night'){const p=[];for(let i=0;i<260;i++){const f=x=>{x=Math.sin(x)*43758.5;return x-Math.floor(x)},a=f(i+1)*6.283,r=.1+.85*f(i*7.3+2);p.push(250*Math.cos(a)*Math.sqrt(1-r*r),250*r,250*Math.sin(a)*Math.sqrt(1-r*r))}const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(p,3));s.add(new THREE.Points(b,new THREE.PointsMaterial({color:0xffffff,size:1.4,fog:false})))}
  const grass=box(400,1,400,0x6cc04a,0,-.55,0,0);s.add(grass);if(town){buildTown(s)}return s}
function house(s,x,z,c,rc,ry=0,h=9){const g=new THREE.Group(),win=new THREE.MeshStandardMaterial({color:s.tod=='night'?s.q.win:0xaad7ee,emissive:s.q.win,emissiveIntensity:s.tod=='night'?.95:.15});
  g.add(box(11,h,9,c,0,h/2,0,.1));const sh=new THREE.Shape();sh.moveTo(-6.3,0);sh.lineTo(6.3,0);sh.lineTo(0,4.6);sh.closePath();
  const r=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:10,bevelEnabled:false}),M(rc));r.position.set(0,h,-5);r.castShadow=true;g.add(r);
  g.add(box(2.1,4.2,.3,0x7a4a2c,0,2.1,4.55),box(.25,.25,.25,0xffd34d,.7,2.1,4.75));
  for(const wx of[-3.5,3.5])for(const wy of h>8?[3,7]:[3]){g.add(box(2.3,2.3,.2,0xffffff,wx,wy,4.5),box(1.9,1.9,.24,win,wx,wy,4.53,0),box(.14,1.9,.3,0xffffff,wx,wy,4.55,0),box(1.9,.14,.3,0xffffff,wx,wy,4.55,0))}
  g.position.set(x,0,z);g.rotation.y=ry;s.add(g);return g}
function tree(s,x,z,k=1){const g=new THREE.Group();g.add(box(1,3.4,1,0x8a5a35,0,1.7,0),box(4,3,4,0x3f9e46,0,4.6,0,.2),box(2.8,2.2,2.8,0x55b84f,0,6.9,0,.2));g.scale.setScalar(k);g.position.set(x,0,z);s.add(g)}
function lamp(s,x,z,light=false){const g=new THREE.Group(),n=s.tod=='night';g.add(box(.35,8,.35,0x33364a,0,4,0),box(1.1,1,1.1,new THREE.MeshStandardMaterial({color:0xfff0c0,emissive:0xffd070,emissiveIntensity:n?2.2:.1}),0,8.3,0,.15),box(1.5,.3,1.5,0x33364a,0,8.95,0));
  if(n&&light){const l=new THREE.PointLight(0xffc870,190,30,1.7);l.position.y=7.4;g.add(l)}g.position.set(x,0,z);s.add(g)}
const HC=[0xf4a7a0,0x8fd0e8,0xf7dd86,0xb9a4ea,0xa5dca0,0xf6b77c],RC=[0xb5473f,0x35608f,0x9b5a33,0x5d4896,0x3d7a58,0x8a3c5a];
function buildTown(s){s.add(box(13,.12,400,0x5b5f70,0,-.02,0,0),box(4,.3,400,0xc9c3bb,-8.5,.05,0,0),box(4,.3,400,0xc9c3bb,8.5,.05,0,0));
  for(let z=-120;z<60;z+=8)s.add(box(.4,.06,3.4,0xf5edd0,0,.05,z,0));
  let i=0;for(let z=-110;z<50;z+=15){house(s,-18,z,HC[i%6],RC[i%6],Math.PI/2,i%2?9:7);house(s,18,z+5,HC[(i+3)%6],RC[(i+2)%6],-Math.PI/2,i%2?7:9);i++;tree(s,-12.2,z+7.5,.8);tree(s,12.2,z-3,.8)}}
function sign(txt,w,h,bg='#2b2350',fg='#ffe06a',px=150){return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:canvasTex(1024,Math.round(1024*h/w),(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=fg;g.lineWidth=12;g.strokeRect(16,16,W-32,H-32);g.fillStyle=fg;g.font=px+'px Lilita';g.textAlign='center';g.textBaseline='middle';const L=txt.split('\n');L.forEach((l,i)=>g.fillText(l,W/2,H/2+6+(i-(L.length-1)/2)*px*1.02))})}))}
// desk: booth at origin, front +z. returns {g,rack[]}
function desk(s,{closed=false,rack=true,clerk=true,z=-6,x=0}={}){const g=new THREE.Group();
  g.add(box(13,1,8,0xd9cbb8,0,.2,-1,.1),box(.8,9,.8,0x7b4b8f,-6,4.8,2),box(.8,9,.8,0x7b4b8f,6,4.8,2),box(13,9,.5,0x4d3a78,0,4.8,-4.6),box(.5,9,7,0x5b4589,-6.2,4.8,-1.2),box(.5,9,7,0x5b4589,6.2,4.8,-1.2),box(13.6,.7,8,0x7b4b8f,0,9.5,-1));
  g.add(box(11.4,2.8,1.4,0xb97a45,0,1.9,2.2,.1),box(12,.35,2,0x8a5530,0,3.4,2.3,.1));
  for(let i=0;i<9;i++){const b=box(1.5,.25,3.2,i%2?0xffffff:0xef5a6f,-6+i*1.5,8.7,3.6,.05);b.rotation.x=.42;g.add(b)}
  const sg=sign('SHADOW\nRETURN',7,3.9,'#2b2350','#ffe06a',235);sg.position.set(0,11.8,3.1);g.add(box(7.4,4.3,.4,0x2b2350,0,11.8,2.85),sg);
  g.rack=[];if(rack){g.add(box(11.5,.2,.2,0xd8d8e8,0,8.75,-3.1));for(let i=0;i<5;i++){const h=hung(i);h.position.set(-4.6+i*2.3,2.55,-2.7);g.add(h);g.rack.push(h)}}
  if(closed){const sh=new THREE.Group();for(let i=0;i<9;i++)sh.add(box(11.2,.56,.25,i%2?0x9aa0b4:0x868ca2,0,3.9+i*.56,1.9,.04));const c=sign('CLOSED',5.4,1.9,'#e23b4e','#ffffff',240);c.position.set(0,6.75,2.12);c.rotation.z=-.07;sh.add(c);g.add(sh);g.shutter=sh}
  if(clerk){const c=person({shirt:0x4a4f78,pants:0x333,hair:0x333a5c,style:'cap',skin:0xd9a06f,f:'blank'});c.position.set(0,.7,-.4);g.add(c);g.clerk=c}
  if(!closed){const l=new THREE.PointLight(0xffe0b0,s.tod=='night'?120:60,18,1.6);l.position.set(0,8,0);g.add(l)}
  g.position.set(x,0,z);s.add(g);return g}
function hung(i,f='eyes'){const p=person({shadow:true,flat:.14,style:['short','long','messy','cap','short'][i%5],f});p.P.armL.rotation.z=-.12;p.P.armR.rotation.z=.12;const g=new THREE.Group();p.position.y=-5.4;p.scale.multiplyScalar(1);const k=new THREE.Group();k.add(p,box(.12,.5,.12,0xd8d8e8,0,.25,0));k.position.y=5.7;k.scale.setScalar(.85);g.add(k);g.k=k;g.p=p;return g}
const FOLK=[{shirt:0xe85d75,pants:0x3b3f63,hair:0x2a1a14,style:'long',skin:0xc98a5a},{shirt:0x3fb68b,pants:0x6a4a3a,hair:0xe0b04a,style:'short',skin:0xf5d0ae},{shirt:0x5b8def,pants:0x2c2c3a,hair:0x1c1c22,style:'cap',skin:0x8a5a3a},{shirt:0xf08a3c,pants:0x3a5a7a,hair:0x8a3c22,style:'long',skin:0xf2c79b},{shirt:0x9a6ae0,pants:0x444,hair:0x777788,style:'short',skin:0xdba878}];
const MOM={shirt:0xe0384c,pants:0xe0384c,hair:0x5a3420,style:'long'};
function cam(c,p,t,fov=42){c.fov=fov;c.position.set(...p);c.lookAt(...t);c.updateProjectionMatrix()}
// carried flat shadow
function carried(p,i){const h=hung(i);h.scale.setScalar(.62);h.position.set(0,.55,1.35);p.add(h);p.P.armL.rotation.x=p.P.armR.rotation.x=-1.45;return h}
function room(s,z){ // dining room behind a window wall; window opening 7x6 centred at (0,5.5,z)
  const w=0xf7dd86;s.add(box(8,16,.6,w,-7.7,8,z,0),box(8,16,.6,w,7.7,8,z,0),box(7.6,2.6,.6,w,0,1.3,z,0),box(7.6,8,.6,w,0,12.6,z,0));
  s.add(box(8.2,.5,1.3,0xffffff,0,2.6,z+.1),box(8.2,.5,1,0xffffff,0,8.7,z),box(.5,6.4,1,0xffffff,-3.8,5.6,z),box(.5,6.4,1,0xffffff,3.8,5.6,z));
  s.add(box(18,16,.4,0xf2b48a,0,8,z-13,0),box(.4,16,13,0xe79f78,-9,8,z-6.5,0),box(.4,16,13,0xe79f78,9,8,z-6.5,0),box(18,.4,13,0xa06a42,0,.2,z-6.5,0),box(18,.4,13,0xffeedd,0,14,z-6.5,0));
  s.add(box(3,2.2,.2,0x6b4a2c,-4.5,8.4,z-12.7),box(2.6,1.8,.22,0x8fd0e8,-4.5,8.4,z-12.65,0),box(2.4,2.8,.2,0x6b4a2c,4.6,8.5,z-12.7),box(2,2.4,.22,0xa5dca0,4.6,8.5,z-12.65,0));
  const l=new THREE.PointLight(0xffd8a0,170,30,1.5);l.position.set(0,11,z-6);s.add(l);s.add(box(.12,3,.12,0x333,0,12.6,z-7),box(2.4,.9,2.4,new THREE.MeshStandardMaterial({color:0xffe9b0,emissive:0xffd070,emissiveIntensity:1.2}),0,10.9,z-7,.3))}
// ---- shots: each returns update(t, d, abs) with camera
const S={};
S[1]=c=>{const s=world('sunset');const d=desk(s,{z:-12});const q=[];for(let i=0;i<6;i++){const p=i==1?milo():person({...FOLK[(i+(i>1?4:0))%5],f:i%2?'happy':'blank'});carried(p,i);p.rotation.y=Math.PI;s.add(p);q.push(p)}
  return[s,(t,D)=>{q.forEach((p,i)=>{const z=-6+i*4.3-ez((t-.2)/1.1)*1.2-ez((t-1.7)/1.1)*1.2;p.position.set(i%2?.25:-.25,0,z);const w=Math.sin(t*11)*.4*((t>.2&&t<1.3)||(t>1.7&&t<2.8)?1:0);p.P.legL.rotation.x=w;p.P.legR.rotation.x=-w});
   d.clerk.P.armR.rotation.x=-1.2+Math.sin(t*6)*.3;const k=out(t/D);cam(c,[lerp(15,9.5,k),lerp(15,8.5,k),lerp(27,14,k)],[lerp(0,-.5,k),lerp(5,4.8,k),lerp(-8,-6,k)],44)}]};
S[2]=c=>{const s=world('sunset');const d=desk(s,{z:0});d.rack[2].visible=false;const h=hung(2);s.add(h);const m=milo();m.position.set(-2.3,0,5.6);m.rotation.y=Math.PI-.55;s.add(m);d.clerk.P.setFace('happy');
  return[s,t=>{const a=ez(t/.55),b=ez((t-.7)/.75);h.position.set(lerp(lerp(-1.2,.3,a),0,b),lerp(lerp(1.4,1.9,a),2.55,b),lerp(lerp(5,1.4,a),-2.7,b));h.scale.setScalar(lerp(.7,1,b));h.k.rotation.z=Math.sin(t*9)*.12*(1-ez((t-1.4)/.8));
   d.clerk.rotation.y=Math.PI*ez((t-.7)/.3)*(1-ez((t-1.6)/.3));const up=t<.75?-1.3:lerp(-1.3,-2.5,b);d.clerk.P.armL.rotation.x=d.clerk.P.armR.rotation.x=t>1.6?lerp(-2.5,0,ez((t-1.6)/.3)):up;
   m.P.armL.rotation.x=m.P.armR.rotation.x=-1.4*(1-ez((t-.5)/.4));if(t>1.6)m.P.armR.rotation.x=-2.7+Math.sin(t*14)*.25;const k=out(t/2.4);cam(c,[lerp(4.2,2.6,k),7.4,lerp(18,14.5,k)],[0,6,0],44)}]};
S[3]=c=>{const s=world('sunset');const P=[];for(let r=0;r<3;r++)for(let i=0;i<4+r;i++){const p=person({...FOLK[(i*2+r)%5],f:'blank'});p.position.set((i-(3+r)/2)*3.3,0,-r*3.4);s.add(p);P.push(p)}
  return[s,(t,D)=>{const q=t>1.15;P.forEach((p,i)=>{p.P.head.rotation.z=q?.34*back((t-1.15)/.22):Math.sin(t*2+i)*.03;p.P.head.rotation.y=0});const k=t/D;cam(c,[0,lerp(6.6,5.6,k),lerp(16,10,k)-(q?1.4:0)],[0,4.4,-1],42)}]};
function bus(s,night){const g=new THREE.Group(),y=0xf4b733;g.add(box(13,.3,24,0x59607a,0,0,0,0),box(13,3.6,.3,y,0,1.8,-5,0),box(13,3,.3,y,0,10.2,-5,0),box(13,.3,24,0xeadfc8,0,11.6,0,0));for(const x of[-6.2,0,6.2])g.add(box(.8,5.4,.35,y,x,6.2,-5,0));g.add(box(13,.25,.6,0x33364a,0,3.7,-4.8));
  for(const x of[-3.2,3.2])g.add(box(5,.8,3.2,0x3f6fd0,x,1.9,-2.6,.2),box(5,4.4,.8,0x3563bd,x,3.8,-4.3,.2));g.add(box(13,.2,.2,0xd8d8e8,0,10.6,-1));for(const x of[-4,-1,2,5])g.add(box(.1,1.3,.1,0x333,x,9.9,-1),box(.8,.2,.2,0xffffff,x,9.2,-1));
  const l=new THREE.PointLight(night?0xbcd0ff:0xffd0a0,night?60:70,30,1.5);l.position.set(0,10,4);g.add(l);s.add(g);
  const hs=new THREE.Group();for(let i=0;i<12;i++){house({add:o=>hs.add(o),tod:s.tod,q:s.q},i*17-70,-32,HC[i%6],RC[i%6],0,i%2?9:7);tree({add:o=>hs.add(o)},i*17-61,-28,.9)}hs.position.y=-2;s.add(hs);return hs}
S[4]=c=>{const s=world('sunset',{town:false});const hs=bus(s);const m=milo('sleep');sitP(m);m.position.set(-1.9,.35,-2.2);s.add(m);const zz=[0,1,2].map(i=>{const o=sign('Z',1,1,'rgba(0,0,0,0)','#ffffff',800);o.material.map=canvasTex(128,128,g=>{g.font='110px Lilita';g.fillStyle='#fff';g.strokeStyle='#223';g.lineWidth=12;g.textAlign='center';g.strokeText('Z',64,104);g.fillText('Z',64,104)});o.material.transparent=true;s.add(o);return o});
  return[s,(t,D)=>{hs.position.x=30-t*13;m.P.head.rotation.z=.3+Math.sin(t*3)*.09;m.P.head.rotation.x=.16+Math.sin(t*3)*.07;m.rotation.z=.05;zz.forEach((o,i)=>{const p=(t*.7+i/3)%1;o.position.set(-.8+p*2.4+Math.sin(p*8)*.2,6+p*3,-1);o.scale.setScalar(.5+p*.9);o.material.opacity=1-p*p});const k=t/D;cam(c,[lerp(3,1.2,k),5.8+Math.sin(t*17)*.03,lerp(13.5,10,k)],[-1.2,4.9,-3],44)}]};
S[5]=c=>{const s=world('night',{town:false});const hs=bus(s,true);const m=milo('sleep');sitP(m);m.position.set(-1.9,.35,-2.2);s.add(m);
  return[s,(t,D)=>{const a=t>.28,j=a?back((t-.28)/.18):0;m.P.setFace(a?'shock':'sleep');m.P.head.rotation.z=.3*(1-j);m.position.y=.35+(a?Math.sin(cl((t-.28)/.3)*Math.PI)*.7:0);m.P.armL.rotation.x=m.P.armR.rotation.x=-.6*j;m.P.armL.rotation.z=-.5*j;m.P.armR.rotation.z=.5*j;m.P.head.rotation.y=t>1?-.75*ez((t-1)/.15):0;const k=ez((t-.2)/.35);cam(c,[lerp(1.4,-.9,k),lerp(5.8,6,k),lerp(10,6.4,k)-t*.3],[lerp(-1.2,-1.5,k),lerp(4.9,5.2,k),-3],44)}]};
S[6]=c=>{const s=world('night');const d=desk(s,{z:-8,closed:true,rack:false,clerk:false});lamp(s,8,-1,true);const m=milo('worry');s.add(m);
  return[s,(t,D)=>{const k=cl(t/.85);m.position.set(lerp(.6,0,k),0,lerp(11,0,k));m.rotation.y=Math.PI+.2*(1-k);if(k<1)run(m,t,17);else{run(m,0,0,0);m.position.y=0;const h=ez((t-.95)/.15);m.P.armL.rotation.z=-2.5*h;m.P.armR.rotation.z=2.5*h;m.P.armL.rotation.x=m.P.armR.rotation.x=-.4*h}
   const y=out((t-.72)/.16);d.shutter.position.y=lerp(4.9,0,cl(y));const sh=t>.86&&t<1.15?Math.sin(t*90)*.18*(1.15-t)*4:0;const z=ez((t-.95)/.9);cam(c,[lerp(-4.5,-1.6,z),lerp(6.4,6.2,z)+sh,lerp(19,14.5,z)],[0,lerp(5.4,6,z),-6],44)}]};
S[7]=c=>{const s=world('night');lamp(s,-7.5,-4,true);lamp(s,7.5,-16,true);const m=milo('worry');m.position.set(-1.9,0,0);s.add(m);const h=shadeM('eyes');s.add(h);h.P.fp.visible=false;
  return[s,(t,D)=>{const r=ez((t-.35)/1.0);const pivot=[1.7,.12,-.4];h.position.set(...pivot);h.rotation.set(-Math.PI/2*(1-r),0,0);h.P.fp.visible=t>1.25;const on=t>1.9;h.P.setFace(on?'evil':'eyes');h.P.head.rotation.y=on?0:-.6*r;m.P.head.rotation.y=.9*ez((t-.3)/.3);m.P.setFace(t>.9?'shock':'worry');m.position.x=-1.9-.7*ez((t-.9)/.25);m.P.armL.rotation.z=-.9*ez((t-.9)/.2);m.P.armR.rotation.z=.5*ez((t-.9)/.2);
   if(on){const k=ez((t-1.9)/.2);h.P.head.rotation.z=.18*Math.sin(t*2);cam(c,[lerp(1,1.7,k),lerp(5.8,4.9,k),lerp(11.5,5.4,k)-(t-1.9)*.5],[lerp(0,1.7,k),lerp(4.2,4.9,k),-.4],42)}else cam(c,[lerp(-.9,.2,t/1.9),lerp(4.6,5.8,t/1.9),16.6-t*.8],[-.4,3.9,0],42)}]};
S[8]=c=>{const s=world('night');lamp(s,-7.5,0,true);lamp(s,7.5,-22,true);lamp(s,-7.5,-44);const h=shadeM('evil',.3),m=milo('shock');s.add(h,m);
  return[s,(t,D)=>{const z=-62+t*30;h.position.set(-.7,0,z+7.5);m.position.set(1.6,0,z);run(h,t,19,1.2);run(m,t+.1,16,1.1);h.P.armL.rotation.x=-2.8+Math.sin(t*20)*.3;h.P.armR.rotation.x=-2.8-Math.sin(t*20)*.3;cam(c,[1.6+Math.sin(t*5)*.5,3.1+Math.sin(t*31)*.08,z+21],[.2,3.9,z+4],46)}]};
function dinner(s,z){room(s,z);const mom=person({...MOM,f:'happy'});const h=shadeM('happy',.35);sitP(mom);sitP(h);mom.position.set(-2.6,.6,z-8.6);mom.rotation.y=.75;h.position.set(2.6,.6,z-8.6);h.rotation.y=-.75;s.add(mom,h);
  s.add(box(6.8,.4,3.8,0x9b5e34,0,3.7,z-6.4,.12));for(const x of[-2.9,2.9])s.add(box(.4,3.4,.4,0x7a4726,x,2,z-5));s.add(box(1.5,.12,1.2,0xffffff,-1.7,4,z-6),box(1.5,.12,1.2,0xffffff,1.7,4,z-6),box(.7,.45,.6,0xc7643a,-1.7,4.2,z-6,.15),box(.7,.45,.6,0xc7643a,1.7,4.2,z-6,.15),box(1.1,.9,1.1,0x57b36a,0,4.35,z-6.6,.2));return{mom,h}}
S[9]=c=>{const s=world('night',{town:false});const{mom,h}=dinner(s,0);const m=milo('worry');s.add(m);tree(s,-11,4);
  return[s,(t,D)=>{const k=out(t/.7);m.position.set(lerp(-9,-2.5,k),0,lerp(9,3.2,k));m.rotation.y=Math.PI-.35;if(t<.6)run(m,t,17);else{run(m,0,0,0);m.position.y=0;m.P.armL.rotation.x=m.P.armR.rotation.x=-2.2*ez((t-.6)/.2)}
   h.P.armL.rotation.x=-1.4+Math.sin(t*9)*.45;mom.P.armR.rotation.x=-1.3+Math.sin(t*6)*.3;mom.P.head.rotation.x=Math.sin(t*9)*.07;h.P.head.rotation.z=Math.sin(t*9)*.09;
   const z=ez((t-1.7)/1.3);m.visible=z<.55;h.P.setFace(t>3.35?'evil':'happy');if(t>3.35){h.P.head.rotation.y=.7*ez((t-3.35)/.12)}cam(c,[lerp(2.4,.3,z),lerp(6.6,6.5,z),lerp(17,3.6,z)-t*.15],[0,lerp(5.4,5.2,z),-7],lerp(44,50,z))}]};
S[10]=(c,L)=>{const s=world('night',{town:false});const{mom,h}=dinner(s,0);const m2=person({...MOM,f:'happy'});s.add(m2);const m=milo('shock');s.add(m);const l=new THREE.PointLight(0xffe0c0,60,14,1.5);l.position.set(0,8.5,1.6);s.add(l);
  const hands=[-1.6,1.6].map(x=>{const b=box(.9,1.6,.9,0xffc81f,x,3.4,2.2,.12),q=box(.92,.6,.92,0xf2c79b,x,4.4,2.2,.12);s.add(b,q);return[b,q]});
  return[s,(t,D)=>{const b=t<1.3;const kn=b?Math.max(0,Math.sin(t*22)):0;m.visible=b;hands.forEach(([x,q],i)=>{x.visible=q.visible=!b;});m.position.set(0,0,2.9);m.rotation.y=Math.PI;m.P.armL.rotation.x=-2.3-kn*.45;m.P.armR.rotation.x=-2.3-(b?Math.max(0,-Math.sin(t*22)):0)*.45;
   mom.visible=b;m2.visible=!b;const k=ez((t-1.3)/.45);m2.position.set(lerp(-1.5,0,k),1.5,lerp(-6,-1.4,k));m2.P.setFace(t>L[2]?'pity':'blank');m2.P.head.rotation.z=.2*ez((t-L[2])/.3);if(t>L[2]){m2.P.head.rotation.x=.04*Math.sin(t*13)}h.position.y=.6;h.P.head.rotation.y=.7;h.P.setFace('evil');
   if(b)cam(c,[4.4,7.2,14.5-t*.5],[0,5,0],42);else{const z=t/D;cam(c,[0,6,lerp(9.6,6.6,z)],[0,6,-3],42)}}]};
S[11]=(c,L)=>{const s=world('night');lamp(s,-7.5,-5,true);lamp(s,7.5,-18,true);const h=shadeM('eyes',.5);s.add(h);const m=milo('worry');s.add(m);const rim=new THREE.Mesh(new THREE.CircleGeometry(3.4,48),new THREE.MeshBasicMaterial({color:0xffe6a0,transparent:true,opacity:.55}));rim.rotation.x=-Math.PI/2;rim.position.y=.14;s.add(rim);const fl=new THREE.PointLight(0xffe2b8,90,20,1.6);fl.position.set(0,5,6);s.add(fl);
  return[s,(t,D)=>{const r=t>L[1]-.12;m.visible=!r;h.visible=r;const p=r?h:m;const u=ez((t-.15)/.35);p.P.armL.rotation.x=p.P.armR.rotation.x=-1.5*u;p.P.armL.rotation.z=.18*u;p.P.armR.rotation.z=-.18*u;p.P.head.rotation.x=.42*u*(r?1-ez((t-L[1]-.6)/.3):1);h.P.setFace(t>L[1]+.6?'sadeyes':'eyes');
   if(!r)cam(c,[0,7.3,8.6-t*.5],[0,4.2,0],42);else{const k=(t-L[1]);cam(c,[0,lerp(5.6,5.2,cl(k)),6.6+k*1.5],[0,4.3,0],42)}}]};
S[12]=c=>{const s=world('dawn');const d=desk(s,{z:-4});d.rack[2].visible=false;const h=hung(2,'sadeyes');h.position.set(0,2.55,-2.7);d.add(h);d.clerk.position.x=-3.6;const F=[0,1,3].map((i,j)=>{const p=person({...FOLK[i]});p.rotation.y=Math.PI;s.add(p);return p});
  return[s,(t,D)=>{h.k.rotation.z=Math.sin(t*3.2)*.07;h.p.P.head.rotation.y=Math.sin(t*2.2)*.5;d.clerk.P.armL.rotation.x=-1.3+Math.sin(t*5)*.3;d.rack.forEach((r,i)=>r.k.rotation.z=Math.sin(t*2+i)*.03);F.forEach((p,j)=>{const w=t*3.2-j*1.1;p.position.set([-4.8,4.9,7.6][j],0,4+j*2.6-Math.min(w,.9)*1);const q=Math.sin(t*10)*.35*(w<.9&&w>0?1:0);p.P.legL.rotation.x=q;p.P.legR.rotation.x=-q});
   const k=ez(t/D);cam(c,[lerp(0,3.6,k),lerp(7,9.6,k),lerp(5.5,22,k)],[0,lerp(6.4,5.6,k),-6],lerp(38,44,k))}]};
// ---- main
let R,C,TL,ctx,cur={n:0};
window.init=async tl=>{TL=tl;await document.fonts.load('80px Lilita');await document.fonts.ready;R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setSize(W,H);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.12;C=new THREE.PerspectiveCamera(42,W/H,.1,700);const c=document.createElement('canvas');c.width=W;c.height=H;ctx=c.getContext('2d');document.body.append(c)};
window.frame=async t=>{const sh=TL.shots.findLast(s=>t>=s.s-1e-6)??TL.shots[0];if(cur.n!=sh.n){const[s,u]=S[sh.n](C,sh.lines.map(l=>l[0]-sh.s));cur={n:sh.n,s,u}}
  cur.u(t-sh.s,sh.e-sh.s);R.render(cur.s,C);ctx.drawImage(R.domElement,0,0);
  const w=TL.words.findLast(w=>t>=w.s-.02);if(w&&t<w.e+.22&&!(TL.words.some(x=>x.s>w.s&&t>=x.s))){const p=back((t-w.s+.03)/.12),txt=w.w.toUpperCase();ctx.save();ctx.translate(W/2,1290);ctx.rotate(-.02);let fs=txt.length>9?140:168;ctx.font=fs+'px Lilita';ctx.scale(.72+.28*p,.72+.28*p);ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=34;ctx.strokeStyle='#0d0a18';ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowOffsetY=10;ctx.strokeText(txt,0,0);ctx.shadowColor='transparent';
   ctx.fillStyle=w.v=='am_onyx'?'#c08bff':w.v=='af_heart'?'#ff8fa3':/^(SHADOW|CLOSED|SUNSET|MILO)$/.test(txt)?'#ffdf3d':'#ffffff';ctx.fillText(txt,0,0);ctx.restore()}
  return ctx.canvas.toDataURL('image/jpeg',.93)};
window.ready=true;
