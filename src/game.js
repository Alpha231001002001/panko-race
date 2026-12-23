/* Panko Race — created by Dipanko Misra. Procedural arcade simulation. */
(() => {
'use strict';
const T = THREE, $ = id => document.getElementById(id);
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const mix = (a,b,t) => a+(b-a)*t;
const mod = (a,b) => ((a%b)+b)%b;
const smooth = x => (x=clamp(x,0,1),x*x*(3-2*x));
const TAU = Math.PI*2, L = 6100, HALF = 9;
let lapCount=3,totalDistance=L*lapCount,buildingCourse=null,routePlan=[0,1,2];
const courseNames=['Dock Circuit','Crown Switchbacks','Abyss Helix','Neon Chicane','Breakwater Run'];
function courseIndex(s){
 if(buildingCourse!==null)return buildingCourse;
 return routePlan[clamp(Math.floor(s/L),0,routePlan.length-1)]??0;
}
let seed=918273;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick = a => a[Math.floor(rnd()*a.length)];
const C = {navy:0x0b1130, ink:0x10152d, white:0xecfaff, cyan:0x2aeafa, pink:0xff286e, lime:0xceff40};
const bikes = [
 {name:'Redsnap',num:'07',cls:'Street chopper',gun:'Alternating pulses',color:0xf23c52,base:125,turn:1.00,acc:27,mag:18,rate:.16,reload:1.25,damage:9,spread:.6,wb:1.20},
 {name:'Mako',num:'12',cls:'Drift skimmer',gun:'Close-range scatter',color:0x22ddc8,base:124,turn:1.16,acc:29,mag:7,rate:.48,reload:1.65,damage:17,spread:2.1,wb:.94},
 {name:'Bolt',num:'33',cls:'Light scrambler',gun:'Triple pulse',color:0xffcb33,base:128,turn:1.05,acc:28,mag:18,rate:.51,reload:1.45,damage:7,spread:.8,wb:1.04},
 {name:'Howler',num:'89',cls:'Drag turbine',gun:'Spinning pulse stream',color:0xa76cff,base:129,turn:.90,acc:25,mag:27,rate:.085,reload:1.85,damage:5,spread:1.4,wb:1.30},
 {name:'Needle',num:'05',cls:'Aero interceptor',gun:'Precision light lance',color:0x408cff,base:130,turn:1.04,acc:26,mag:10,rate:.29,reload:1.5,damage:13,spread:.35,wb:1.12},
 {name:'Brutus',num:'66',cls:'Armored bruiser',gun:'Twin impact pulses',color:0x9dde35,base:123,turn:.87,acc:24,mag:6,rate:.58,reload:1.9,damage:21,spread:1.1,wb:1.13}
];
// Fictional energy charges used only by the arcade simulation.
const burstTypes=[
 {name:'Ion Bloom',radius:6,damage:32,fuse:1.15,heat:12},
 {name:'Tidal Halo',radius:9,damage:24,fuse:1.45,heat:5},
 {name:'Nova Pulse',radius:5,damage:44,fuse:1.00,heat:15},
 {name:'Echo Flare',radius:7,damage:29,fuse:1.30,heat:22},
 {name:'Prism Spark',radius:4.5,damage:40,fuse:.85,heat:18},
 {name:'Titan Wave',radius:8,damage:37,fuse:1.65,heat:10}
];
const unitBox=new T.BoxGeometry(1,1,1), unitBall=new T.IcosahedronGeometry(1,1);
const unitRod=new T.CylinderGeometry(1,1,1,8), up=V(0,1,0);
const matCache=new Map(), toonRamp = new T.DataTexture(new Uint8Array([65,65,85,255,120,120,145,255,205,205,215,255,255,255,255,255]),4,1,T.RGBAFormat);
toonRamp.minFilter=T.NearestFilter;toonRamp.magFilter=T.NearestFilter;toonRamp.needsUpdate=true;
function material(color,kind='toon'){
 const k=color+':'+kind;if(matCache.has(k))return matCache.get(k);
 let m=kind==='glow'?new T.MeshBasicMaterial({color}):kind==='flat'?new T.MeshBasicMaterial({color}):new T.MeshToonMaterial({color,gradientMap:toonRamp});
 matCache.set(k,m);return m;
}
function mesh(parent,geo,col,pos,scale,kind='toon'){
 let o=new T.Mesh(geo,material(col,kind));parent.add(o);
 if(pos)o.position.copy(pos);if(scale)o.scale.copy(scale);return o;
}
function box(p,col,x,y,z,a,b,c,kind='toon'){return mesh(p,unitBox,col,V(x,y,z),V(a,b,c),kind)}
function ball(p,col,x,y,z,a,b,c,kind='toon'){return mesh(p,unitBall,col,V(x,y,z),V(a,b,c),kind)}
function rod(p,col,a,b,r,kind='toon'){
 const d=b.clone().sub(a),o=mesh(p,unitRod,col,a.clone().addScaledVector(d,.5),V(r,d.length(),r),kind);
 o.quaternion.setFromUnitVectors(up,d.normalize());return o;
}
const inkMaterial=new T.MeshBasicMaterial({color:C.ink,side:T.BackSide});
const shieldMaterial=new T.MeshBasicMaterial({color:C.cyan,transparent:true,opacity:.18,depthWrite:false,wireframe:true});
function outline(o,amount=1.035){
 const edge=new T.Mesh(o.geometry,inkMaterial);
 edge.scale.setScalar(amount);o.add(edge);return o;
}
function bakeGroup(parent,keep=[]){
 parent.updateWorldMatrix(true,true);
 let inv=parent.matrixWorld.clone().invert(),bins=new Map(),parts=parent.children.filter(o=>!keep.includes(o));
 for(let part of parts)part.traverse(o=>{
  if(!o.isMesh)return;
  let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
  let key=o.material.uuid;if(!bins.has(key))bins.set(key,{mat:o.material,p:[],n:[]});
  let b=bins.get(key);b.p.push(...g.attributes.position.array);b.n.push(...g.attributes.normal.array);g.dispose();
 });
 parts.forEach(o=>parent.remove(o));
 for(let b of bins.values()){
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));parent.add(new T.Mesh(g,b.mat));
 }
}
function lights(scene){
 scene.add(new T.HemisphereLight(0xb8ddff,0x6e6da0,1.45));
 const key=new T.DirectionalLight(0xffe3bd,2.2);key.position.set(-30,65,-22);scene.add(key);
 const rim=new T.DirectionalLight(C.cyan,1.1);rim.position.set(22,15,20);scene.add(rim);
}
function backdrop(scene,garage=false){
 const sky=new T.Mesh(new T.SphereGeometry(10000,36,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{},vertexShader:'varying vec3 dir; void main(){vec4 w=modelMatrix*vec4(position,1.0);dir=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'varying vec3 dir; void main(){float h=normalize(dir).y;vec3 low=vec3(.075,.095,.23);vec3 mid=vec3(.035,.043,.17);vec3 top=vec3(.009,.014,.065);vec3 c=mix(low,mid,smoothstep(-.05,.28,h));c=mix(c,top,smoothstep(.25,.9,h));gl_FragColor=vec4(c,1.0); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
 }));
 // GLSL preprocessor directives must start on their own lines.
 sky.material.fragmentShader=sky.material.fragmentShader.replace('; #include',';\n#include');
 sky.renderOrder=-5;scene.add(sky);
 const stars=new Float32Array(2100*3);
 for(let i=0;i<2100;i++){let a=rnd()*TAU,h=.07+rnd()*.85,r=4500;stars[i*3]=Math.cos(a)*r;stars[i*3+1]=h*r;stars[i*3+2]=Math.sin(a)*r}
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(stars,3));
 scene.add(new T.Points(sg,new T.PointsMaterial({color:0xb5e8ff,size:3.4,sizeAttenuation:true,fog:false})));
 const moon=new T.Group();scene.add(moon);
 if(garage){moon.position.set(-60,2,-75);moon.scale.setScalar(16)}
 else {
  let f=frame(0);
  moon.position.copy(V(230,235,2050).applyQuaternion(f.q).add(f.p));moon.scale.setScalar(300);
 }
 mesh(moon,new T.SphereGeometry(1,32,20),0xd8f5ec,V(),null,'flat');
 for(let i=0;i<20;i++){
  let a=rnd()*TAU,z=.55+rnd()*.4,r=Math.sqrt(1-z*z);
  let o=mesh(moon,new T.CircleGeometry(.025+rnd()*.10,9),0xb2d5d7,V(Math.cos(a)*r,Math.sin(a)*r,z+.006),null,'flat');
  o.lookAt(moon.localToWorld(V(0,0,2)));
 }
 moon.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.fog=false}});
 const cloudGeo=new T.DodecahedronGeometry(1,0);
 if(!garage){
  let clouds=new T.InstancedMesh(cloudGeo,material(0x303064,'flat'),105),d=new T.Object3D(),k=0;
  for(let i=0;i<35;i++){
   let a=i*TAU/35,r=1200+rnd()*1000;
   for(let j=0;j<3;j++){
    d.position.set(Math.cos(a)*r+j*95,170+rnd()*180,Math.sin(a)*r);
    let moonDir=V(230,235,2050).applyQuaternion(frame(0).q).normalize();
    if(d.position.clone().normalize().dot(moonDir)>Math.cos(.19))continue;
    d.scale.set(150+rnd()*170,12+rnd()*20,70);d.updateMatrix();clouds.setMatrixAt(k++,d.matrix);
   }
  }clouds.count=k;scene.add(clouds);
 }
 return sky;
}
// A closed road sampled by physical distance. The inserted vertical loop has
// a transported frame, so the road, bike and camera share the same orientation.
const basePts=[[0,0,0],[330,0,90],[660,0,260],[750,0,640],[590,0,980],[180,0,1120],[-230,0,1050],[-650,0,830],[-760,0,460],[-600,0,130],[-290,0,-130]].map(p=>V(...p));
let baseCurve=new T.CatmullRomCurve3(basePts,true,'centripetal');
let scale=(L-TAU*43)/baseCurve.getLength();
baseCurve=new T.CatmullRomCurve3(basePts.map(p=>p.clone().multiplyScalar(scale)),true,'centripetal');
const baseLen=baseCurve.getLength(), loopU=.615, loopR=43;
const jumpU=[.135,.395,.785], raw=[];
function baseAt(u){
 let p=baseCurve.getPointAt(mod(u,1)),t=baseCurve.getTangentAt(mod(u,1));
 p.y=17+4*Math.sin(u*TAU*3)+2*Math.sin(u*TAU*7);
 for(let j of jumpU){
  let d=(u-j)*baseLen;
  if(d>-75&&d<75)p.y+=9*(d<0?smooth((d+75)/55):1-smooth((d-18)/57));
 }
 return {p,r:V(t.z,0,-t.x).normalize()};
}
for(let i=0;i<2500;i++){
 let u=i/2500;
 if(i===Math.round(loopU*2500)){
  const b=baseAt(u),f=baseCurve.getTangentAt(u);f.y=0;f.normalize();
  for(let k=0;k<120;k++){let a=k/120*TAU;raw.push({p:b.p.clone().addScaledVector(f,loopR*Math.sin(a)).add(V(0,loopR*(1-Math.cos(a)),0)),r:b.r.clone(),u})}
 }
 raw.push({...baseAt(u),u});
}
let lengths=[0],totalLen=0;
for(let i=1;i<=raw.length;i++){totalLen+=raw[i%raw.length].p.distanceTo(raw[i-1].p);lengths.push(totalLen)}
const N=2400, samples=[];
let ri=0;
for(let i=0;i<N;i++){
 let d=i/N*totalLen;while(lengths[ri+1]<d)ri++;
 let a=raw[ri],b=raw[(ri+1)%raw.length],v=(d-lengths[ri])/(lengths[ri+1]-lengths[ri]);
 samples.push({p:a.p.clone().lerp(b.p,v),r:a.r.clone().lerp(b.r,v).normalize(),u:mix(a.u,b.u<a.u?b.u+1:b.u,v)});
}
const gauss=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,4));
// Move the racing surface around the inside of the tunnel as it rolls.
const tunnelFrames=samples.map((a,i)=>{
 let f=samples[(i+1)%N].p.clone().sub(samples[mod(i-1,N)].p).normalize();
 let r=a.r.clone().addScaledVector(f,-a.r.dot(f)).normalize(),upv=f.clone().cross(r).normalize();
 let theta=TAU*smooth((mod(a.u,1)-.465)/.07);
 return {offset:r.clone().multiplyScalar(Math.sin(theta)*11).addScaledVector(upv,(1-Math.cos(theta))*11),
  up:upv.clone().multiplyScalar(Math.cos(theta)).addScaledVector(r,-Math.sin(theta))};
});
samples.forEach((a,i)=>a.p.add(tunnelFrames[i].offset));
for(let i=0;i<N;i++){
 const a=samples[i],f=samples[(i+1)%N].p.clone().sub(samples[mod(i-1,N)].p).normalize();
 let r=a.r.clone().addScaledVector(f,-a.r.dot(f)).normalize();
 let u=mod(a.u,1),bank=1.28*gauss(u,.265,.035)-1.30*gauss(u,.87,.035);
 if(u>.465&&u<.535)r=tunnelFrames[i].up.clone().cross(f).normalize();
 r.applyAxisAngle(f,bank);
 const upv=f.clone().cross(r).normalize();
 a.q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,upv,f));
}
// Five independently shaped layouts share the start straight. Each has its own
// bends, elevation profile and banking while retaining the same timing gates.
const courseSamples=[samples];
const variants=[
 {sx:1.28,sz:.81,slalom:54,freq:3,h:7,bank:.24},
 {sx:.79,sz:1.20,slalom:75,freq:4,h:21,bank:-.34},
 {sx:1.05,sz:1.13,slalom:110,freq:5,h:12,bank:.39},
 {sx:.90,sz:.90,slalom:145,freq:6,h:16,bank:-.43}
];
for(let v of variants){
 let arr=samples.map((a,i)=>{
  let u=mod(a.u,1),env=smooth((u-.04)/.12)*smooth((.96-u)/.12);
  let r=V(1,0,0).applyQuaternion(a.q),p=a.p.clone();
  p.x+=a.p.x*(v.sx-1)*env;p.z+=a.p.z*(v.sz-1)*env;
  p.addScaledVector(r,v.slalom*env*Math.sin(TAU*v.freq*u));
  p.y+=v.h*env*Math.sin(TAU*3*u);
  return {p,up:V(0,1,0).applyQuaternion(a.q),u,env};
 });
 for(let i=0;i<N;i++){
  let a=arr[i],f=arr[(i+1)%N].p.clone().sub(arr[mod(i-1,N)].p).normalize();
  let r=a.up.clone().cross(f).normalize();
  if(r.lengthSq()<.1)r=V(1,0,0);
  r.applyAxisAngle(f,v.bank*a.env*Math.sin(TAU*4*a.u));
  let upv=f.clone().cross(r).normalize();
  a.q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,upv,f));
 }
 courseSamples.push(arr);
}
function frame(s,lane=0,height=0){
 let arr=courseSamples[courseIndex(s)];
 let f=mod(s,L)/L*N,i=Math.floor(f),t=f-i,a=arr[i],b=arr[(i+1)%N];
 let q=a.q.clone().slerp(b.q,t),p=a.p.clone().lerp(b.p,t);
 if(lane||height)p.add(V(lane,height,0).applyQuaternion(q));
 return {p,q};
}
function baseToS(u){
 let idx=Math.round(u*2500)+(u>loopU?120:0);
 return lengths[Math.min(idx,raw.length)]/totalLen*L;
}
const jumps=jumpU.map(baseToS), gaps=jumps.map(s=>[s-18,s+18]);
function inGap(s){return gaps.some(([a,b])=>mod(s,L)>a&&mod(s,L)<b)}
function roadTexture(){
 let c=document.createElement('canvas');c.width=c.height=512;let x=c.getContext('2d');
 x.fillStyle='#202944';x.fillRect(0,0,512,512);
 for(let i=0;i<19000;i++){let v=35+Math.floor(rnd()*38);x.fillStyle='rgba('+v+','+(v+7)+','+(v+26)+',.55)';x.fillRect(rnd()*512,rnd()*512,1+rnd()*3,1+rnd()*2)}
 for(let i=0;i<55;i++){x.fillStyle=pick(['#53657b40','#171b344d','#31869b25']);x.beginPath();x.ellipse(rnd()*512,rnd()*512,4+rnd()*48,1+rnd()*9,0,0,TAU);x.fill()}
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function makeRoad(scene){
 const roadMat=new T.MeshPhongMaterial({map:roadTexture(),color:0xc3c9e1,shininess:34,specular:0x53718d,side:T.DoubleSide});
 const edgeMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 for(let start=0;start<N;start+=80){
  let pos=[],uv=[],idx=[],ep=[],ec=[],ei=[];
  for(let k=0;k<=80;k++){
   let s=(start+k)/N*L,f=frame(s);
   for(let side of [-1,1]){
    let p=V(side*HALF,0,0).applyQuaternion(f.q).add(f.p);pos.push(...p.toArray());uv.push(side<0?0:1,s/13);
    let col=new T.Color(side>0?C.cyan:C.pink);
    for(let off of [-.18,.18]){
     let e=V(side*(HALF+off),.08,0).applyQuaternion(f.q).add(f.p);ep.push(...e.toArray());ec.push(col.r,col.g,col.b);
    }
   }
   if(k<80&&!inGap(s+L/N*.5)){
    let j=k*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);
    for(let side=0;side<2;side++){let h=k*4+side*2;ei.push(h,h+1,h+4,h+1,h+5,h+4)}
   }
  }
  let g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();scene.add(new T.Mesh(g,roadMat));
  let e=new T.BufferGeometry();e.setIndex(ei);e.setAttribute('position',new T.Float32BufferAttribute(ep,3));e.setAttribute('color',new T.Float32BufferAttribute(ec,3));scene.add(new T.Mesh(e,edgeMat));
 }
}
// Static port geometry is batched by shape and material.
function batcher(scene){
 const bins=new Map(),dummy=new T.Object3D();
 function add(geo,col,p,sz,q=null,kind='toon'){
  let key=geo.uuid+':'+col+':'+kind;
  if(!bins.has(key))bins.set(key,{geo,col,kind,ms:[]});
  dummy.position.copy(p);dummy.scale.copy(sz);dummy.quaternion.copy(q||new T.Quaternion());dummy.updateMatrix();
  bins.get(key).ms.push(dummy.matrix.clone());
 }
 function beam(col,a,b,r,kind='toon'){
  let d=b.clone().sub(a),len=d.length(),q=new T.Quaternion().setFromUnitVectors(up,d.normalize());
  add(unitRod,col,a.clone().lerp(b,.5),V(r,len,r),q,kind);
 }
 function flush(){for(let b of bins.values()){
  let o=new T.InstancedMesh(b.geo,material(b.col,b.kind),b.ms.length);
  b.ms.forEach((m,i)=>o.setMatrixAt(i,m));scene.add(o);
 }}
 return {add,beam,flush};
}
const rotY=a=>new T.Quaternion().setFromAxisAngle(up,a);
function sea(scene){
 const m=new T.ShaderMaterial({
  uniforms:{time:{value:0}},side:T.DoubleSide,
  vertexShader:'varying vec3 w; void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`uniform float time; varying vec3 w;
  void main(){
   vec2 p=w.xz;float a=sin(p.x*.09+p.y*.045+time*.55);
   float b=sin(p.y*.32+sin(p.x*.055+time*.4)*2.5-time*.7);
   float c=sin(p.x*.21-p.y*.15+time*.4);
   float band=smoothstep(.71,.88,b*.65+a*.22+c*.13);
   vec3 col=mix(vec3(.009,.028,.085),vec3(.025,.09,.17),floor((a*.5+.5)*4.)/4.);
   col=mix(col,vec3(.10,.32,.40),band*.75);
   float glint=smoothstep(.94,1.,b*.7+c*.3);
   col+=vec3(.16,.30,.32)*glint;
   float fog=clamp(length(cameraPosition-w)/9000.,0.,.65);
   gl_FragColor=vec4(mix(col,vec3(.045,.052,.15),fog),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 let o=new T.Mesh(new T.PlaneGeometry(18000,18000),m);o.rotation.x=-Math.PI/2;o.position.y=-4;scene.add(o);return m;
}
function makePort(scene){
 let b=batcher(scene),add=b.add,beam=b.beam;
 const steel=0x39466b,dark=0x202947,orange=0xc74c66;
 // Road paint, directional chevrons and luminous edge bollards.
 const cone=new T.ConeGeometry(1,1,4);
 for(let s=0;s<L;s+=8){
  if(inGap(s))continue;
  let f=frame(s),q=f.q;
  add(unitBox,0x8597b2,V(0,.045,0).applyQuaternion(q).add(f.p),V(.12,.035,2.4),q,'glow');
  for(let side of [-1,1]){
   add(unitBox,side>0?C.cyan:C.pink,V(side*8.45,.07,0).applyQuaternion(q).add(f.p),V(.13,.05,4),q,'glow');
   if(Math.round(s/8)%3===0){
    add(unitBox,dark,V(side*9.5,.38,0).applyQuaternion(q).add(f.p),V(.35,.9,.45),q);
    add(unitBox,side>0?C.cyan:C.pink,V(side*9.5,.83,0).applyQuaternion(q).add(f.p),V(.4,.13,.5),q,'glow');
   }
  }
  if(Math.round(s/8)%4===0){
   for(let side of [-1,1]){
    let p=V(side*6.6,.07,0).applyQuaternion(q).add(f.p);
    for(let d of [-1,1]){
     let r=q.clone().multiply(new T.Quaternion().setFromAxisAngle(up,d*.65));
     add(unitBox,0x74a6b9,p.clone().add(V(d*.33,0,0).applyQuaternion(q)),V(.16,.035,1.25),r,'glow');
    }
   }
  }
 }
 // Freight islands and cranes line the course, leaving the driving corridor open.
 for(let s=60;s<L;s+=115){
  let f=frame(s),flat=V(0,0,1).applyQuaternion(f.q);flat.y=0;flat.normalize();
  let right=V(flat.z,0,-flat.x),side=rnd()<.5?-1:1;
  let p=f.p.clone().addScaledVector(right,side*(35+rnd()*65));p.y=-1;
  let yaw=Math.atan2(flat.x,flat.z),q=rotY(yaw);
  add(unitBox,dark,p.clone().add(V(0,1,0)),V(38,5,48),q);
  for(let k=0;k<5;k++){
   let cp=V((k%2-.5)*8,5+Math.floor(k/2)*3.1,Math.floor(k/2)*4-5).applyQuaternion(q).add(p);
   let col=pick([0x96436d,0x237a91,0x464c9c,0xb66d53]);
   add(unitBox,col,cp,V(6.8,2.8,12),q);
   for(let n=-2;n<=2;n++){
    let rp=V(n*1.15,0,-6.04).applyQuaternion(q).add(cp);
    add(unitBox,steel,rp,V(.16,2.4,.12),q);
   }
  }
  if(Math.round(s)%3===0||rnd()<.45){
   let foot=p.clone().add(V(0,3,0)),top=foot.clone().add(V(0,30,0));
   for(let d of [-1,1]){
    let a=V(d*6,0,0).applyQuaternion(q).add(foot),z=V(d*2,30,0).applyQuaternion(q).add(foot);
    beam(orange,a,z,.7);beam(steel,a,top,.28);
   }
   let tip=V(-side*31,30,0).applyQuaternion(q).add(foot);
   beam(orange,top,tip,.85);beam(orange,top.clone().add(V(0,7,0)),tip,.3);
   beam(steel,tip,tip.clone().add(V(0,-16,0)),.18);
   add(unitBox,C.pink,top.clone().add(V(0,1,0)),V(1,1,1),null,'glow');
  }
 }
 // Tunnel ribs and suspended lamp strips.
 let ring=new T.TorusGeometry(12.4,.35,5,24);
 for(let s=baseToS(.465);s<baseToS(.54);s+=9){
  let f=frame(s,0,11);
  add(ring,steel,f.p,V(1,1,1),f.q);
  for(let side of [-1,1]){
   let p=V(side*11,3,0).applyQuaternion(f.q).add(f.p);
   add(unitBox,side<0?C.cyan:C.pink,p,V(.28,1.1,4),f.q,'glow');
  }
 }
 // The tunnel shell follows the same moving frame as the road.
 {
  let pos=[],idx=[],start=baseToS(.465),end=baseToS(.54),steps=70,sides=24;
  for(let i=0;i<=steps;i++){
   let f=frame(mix(start,end,i/steps),0,11);
   for(let j=0;j<sides;j++){
    let a=j*TAU/sides,p=V(Math.cos(a)*12.8,Math.sin(a)*12.8,0).applyQuaternion(f.q).add(f.p);
    pos.push(p.x,p.y,p.z);
    if(i<steps){let k=i*sides+j,n=i*sides+(j+1)%sides;idx.push(k,n,k+sides,n,n+sides,k+sides)}
   }
  }
  let g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  scene.add(new T.Mesh(g,new T.MeshToonMaterial({color:0x30385c,gradientMap:toonRamp,side:T.DoubleSide})));
 }
 // Starting gantry.
 let f=frame(0);
 for(let side of [-1,1])beam(steel,V(side*11,0,0).applyQuaternion(f.q).add(f.p),V(side*11,9,0).applyQuaternion(f.q).add(f.p),.7);
 add(unitBox,dark,V(0,9,0).applyQuaternion(f.q).add(f.p),V(23,2,2),f.q);
 add(unitBox,C.cyan,V(0,8.2,-1.1).applyQuaternion(f.q).add(f.p),V(20,.2,.15),f.q,'glow');
 b.flush();
}
function makeBike(info){
 let root=new T.Group(),lean=new T.Group();root.add(lean);
 const col=info.color,steel=0x748aa3,rubber=0x151a32,skin=0x71b74f,leather=0x313956;
 const wheels=[];
 for(let z of [-info.wb,info.wb]){
  let w=new T.Group();w.position.set(0,.58,z);lean.add(w);wheels.push(w);
  let tire=mesh(w,new T.TorusGeometry(.43,.15,8,18),rubber);tire.rotation.y=Math.PI/2;outline(tire);
  let rim=mesh(w,new T.CylinderGeometry(.34,.34,.22,12),0x35435c);rim.rotation.z=Math.PI/2;
  let rimRing=mesh(w,new T.TorusGeometry(.30,.035,5,16),steel);rimRing.rotation.y=Math.PI/2;
  let hub=mesh(w,new T.CylinderGeometry(.13,.13,.28,8),C.ink);hub.rotation.z=Math.PI/2;
  for(let a=0;a<6;a++){
   let t=a*Math.PI/3;
   for(let side of [-1,1])rod(w,col,V(side*.13,Math.cos(t)*.12,Math.sin(t)*.12),V(side*.13,Math.cos(t)*.31,Math.sin(t)*.31),.025);
  }
  for(let a=0;a<14;a++){
   let t=a*TAU/14,block=box(w,0x222941,0,Math.cos(t)*.56,Math.sin(t)*.56,.20,.045,.12);
   block.rotation.x=t;
  }
  bakeGroup(w);
 }
 for(let side of [-1,1]){
  let x=side*.22;
  rod(lean,steel,V(x,.58,-info.wb),V(x,.95,.1),.075);
  rod(lean,col,V(x,.95,.1),V(x,.58,info.wb),.07);
  rod(lean,steel,V(x,.65,info.wb),V(x,1.35,info.wb-.23),.065);
  rod(lean,steel,V(x,.7,-info.wb),V(x,1.13,-.45),.055);
 }
 let body=mesh(lean,new T.DodecahedronGeometry(1,0),col,V(0,1.1,.24),V(.44,.38,.75));outline(body);
 box(lean,C.white,0,1.38,.24,.12,.05,.91);
 box(lean,rubber,0,1.10,-.55,.5,.13,.63);
 box(lean,steel,0,.74,-.03,.47,.32,.58);
 for(let side of [-1,1]){
  for(let j=0;j<3;j++)box(lean,0x465572,side*.25,.68+j*.10,0,.07,.04,.55);
  rod(lean,steel,V(side*.32,.72,-.18),V(side*.42,.88,-1.06),.11);
  ball(lean,C.cyan,side*.42,.88,-1.10,.09,.09,.06,'glow');
 }
 rod(lean,steel,V(-.54,1.37,.77),V(.54,1.37,.77),.055);
 let variant=bikes.indexOf(info);
 // Colored pulse emitters give each arcade bike a readable front silhouette.
 for(let side of [-1,1]){
  let x=side*.53,len=[.38,.25,.43,.50,.58,.34][variant];
  rod(lean,steel,V(x,1.04,.36),V(x,1.04,.36+len),variant===5?.13:.085);
  ball(lean,C.cyan,x,1.04,.38+len,.075,.075,.075,'glow');
 }
 for(let side of [-1,1]){
  if(variant===0){
   rod(lean,col,V(side*.27,1.15,.52),V(side*.23,.61,info.wb+.22),.075);
   box(lean,col,side*.40,.99,-.55,.12,.21,.58);
  }else if(variant===1){
   let fin=mesh(lean,new T.ConeGeometry(.20,.65,4),col,V(side*.49,.93,.02));
   fin.rotation.x=-Math.PI/2;fin.rotation.z=side*.3;
  }else if(variant===2){
   box(lean,col,side*.40,1.12,.68,.15,.40,.34);
   box(lean,C.lime,side*.40,1.15,.86,.13,.16,.04,'glow');
  }else if(variant===3){
   rod(lean,steel,V(side*.48,.95,-.33),V(side*.48,1.21,-1.45),.15);
   ball(lean,col,side*.48,1.21,-1.45,.16,.16,.10);
  }else if(variant===4){
   mesh(lean,new T.DodecahedronGeometry(1,0),col,V(side*.33,1.08,.57),V(.17,.29,.61));
   box(lean,C.cyan,side*.44,1.14,.59,.05,.06,.58,'glow');
  }else{
   box(lean,col,side*.44,1.04,-.06,.19,.48,.81);
   for(let z=-.35;z<.32;z+=.2)box(lean,steel,side*.55,1.08,z,.05,.08,.08);
  }
 }
 // Rider in a forward riding pose.
 let torso=mesh(lean,new T.DodecahedronGeometry(1,0),leather,V(0,1.48,-.27),V(.42,.46,.28));torso.rotation.x=.35;outline(torso);
 box(lean,col,0,1.56,-.53,.59,.31,.10);
 box(lean,col,0,1.59,.005,.49,.27,.10);
 for(let side of [-1,1]){
  let x=side;
  ball(lean,col,x*.39,1.59,-.18,.20,.17,.20);
  rod(lean,skin,V(x*.4,1.55,-.1),V(x*.45,1.34,.35),.105);
  rod(lean,leather,V(x*.45,1.34,.35),V(x*.49,1.37,.76),.09);
  ball(lean,leather,x*.49,1.37,.76,.115,.105,.13);
  rod(lean,leather,V(x*.23,1.24,-.48),V(x*.37,.94,.03),.14);
  rod(lean,steel,V(x*.37,.94,.03),V(x*.34,.64,-.38),.115);
  box(lean,rubber,x*.34,.62,-.3,.19,.15,.42);
 }
 let head=ball(lean,skin,0,1.92,-.04,.28,.29,.27);outline(head);
 let helmet=mesh(lean,new T.SphereGeometry(.31,10,6,0,TAU,0,Math.PI*.59),col,V(0,2.02,-.06));outline(helmet);
 ball(lean,skin,0,1.87,.235,.105,.095,.115);
 box(lean,0x35412d,0,1.77,.211,.22,.055,.07);
 box(lean,C.ink,0,1.99,.195,.52,.17,.13);
 for(let side of [-1,1]){
  box(lean,C.cyan,side*.13,1.99,.269,.19,.105,.06,'glow');
  box(lean,C.white,side*.13-.035,2.02,.303,.055,.018,.012,'glow');
 }
 box(lean,col,0,2.285,-.04,.09,.07,.42);
 for(let side of [-1,1]){
  let tusk=mesh(lean,new T.ConeGeometry(.055,.19,6),C.white,V(side*.16,1.78,.19));tusk.rotation.z=side*-.25;
  for(let j=0;j<2;j++){
   let spike=mesh(lean,new T.ConeGeometry(.065,.22,5),steel,V(side*(.12+j*.12),2.34-j*.06,-.10));spike.rotation.z=-side*.3;
  }
 }
 // Stylized game modules and folding energy discs.
 box(lean,steel,0,1.25,1.02,.25,.20,.36);
 ball(lean,C.cyan,0,1.28,1.23,.10,.10,.10,'glow');
 const arms=[];
 for(let side of [-1,1]){
  let arm=new T.Group();arm.position.set(side*.29,.92,-.20);lean.add(arm);arms.push(arm);
  rod(arm,steel,V(),V(side*.53,0,0),.07);
  let disc=new T.Group();disc.position.set(side*.58,0,0);arm.add(disc);arm.userData.disc=disc;
  let ring=mesh(disc,new T.TorusGeometry(.24,.045,5,16),C.cyan,null,null,'glow');ring.rotation.y=Math.PI/2;
  for(let k=0;k<8;k++){
   let a=k*TAU/8;let tooth=box(disc,C.white,0,Math.cos(a)*.27,Math.sin(a)*.27,.05,.11,.11);
   tooth.rotation.x=a+.4;
  }
  arm.rotation.y=side*1.35;
  bakeGroup(disc);
 }
 // Bake the stationary body pieces by material. Wheels and arms remain animated.
 bakeGroup(lean,[...wheels,...arms]);
 let exhaust=new T.Group();lean.add(exhaust);exhaust.position.z=-1.1;
 for(let side of [-1,1]){
  let jet=mesh(exhaust,new T.ConeGeometry(.13,.85,7),C.cyan,V(side*.42,.88,-.38),null,'glow');
  jet.rotation.x=-Math.PI/2;
  let core=mesh(exhaust,new T.ConeGeometry(.065,.55,6),C.white,V(side*.42,.88,-.24),null,'glow');core.rotation.x=-Math.PI/2;
 }
 let shield=new T.Mesh(new T.IcosahedronGeometry(1,1),shieldMaterial);
 shield.position.y=1.1;shield.scale.set(.85,1.25,1.7);shield.visible=false;root.add(shield);
 root.userData={lean,wheels,arms,exhaust,shield};return root;
}
function garageWorld(){
 let s=new T.Scene();s.background=new T.Color(C.navy);backdrop(s,true);lights(s);
 let stage=mesh(s,new T.CylinderGeometry(3.1,3.35,.35,32),0x263252,V(0,-.19,0));
 let ring=mesh(s,new T.TorusGeometry(3.04,.045,6,48),C.cyan,V(0,.01,0),null,'glow');ring.rotation.x=Math.PI/2;
 let ring2=mesh(s,new T.TorusGeometry(3.32,.045,6,48),C.pink,V(0,-.21,0),null,'glow');ring2.rotation.x=Math.PI/2;
 let b=batcher(s);
 for(let k=0;k<36;k++){
  let a=k*TAU/36,p=V(Math.cos(a)*2.75,.01,Math.sin(a)*2.75);
  b.add(unitBox,0x6e839e,p,V(.08,.03,.31),rotY(-a+Math.PI/2),'glow');
 }
 for(let i=0;i<42;i++){
  let side=-27+rnd()*54,depth=20+rnd()*22;
  let p=V(-depth*.72+side*.70,-5+rnd()*1.5,-depth*.70-side*.72);
  let q=rotY(.78);
  b.add(unitBox,pick([0x34456a,0x573960,0x26516a]),p,V(3+rnd()*3,2+rnd()*5,4),q);
  b.add(unitBox,pick([C.cyan,C.pink]),p.clone().add(V(1.45,.6,1.45)),V(2,.10,.07),q,'glow');
 }
 for(let side of [-1,1]){
  let p=V(-19+side*15,-5,-19-side*15),top=p.clone().add(V(0,11,0));
  b.beam(0x923b72,p,top,.45);b.beam(0x923b72,top,top.clone().add(V(5,1,-5)),.45);
  b.beam(0x546487,top.clone().add(V(5,1,-5)),top.clone().add(V(5,-5,-5)),.10);
  b.add(unitBox,C.pink,top,V(.6,.6,.6),null,'glow');
 }
 b.flush();
 let bike=makeBike(bikes[0]);s.add(bike);
 return {scene:s,bike};
}
// Short, reusable synthesized sounds. A local Blob worker prepares PCM data.
class Sound {
 constructor(){this.on=true;this.ctx=null;this.buffers={};this.engine=null;this.paused=true;this.lastGear=0;this.rivalNodes=[]}
 async unlock(){
  if(!this.ctx){
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   this.ctx=new AC();let c=this.ctx;
   this.master=c.createGain();this.master.gain.value=this.on?.48:0;
   let limiter=c.createDynamicsCompressor();this.master.connect(limiter);limiter.connect(c.destination);
   this.engine=c.createOscillator();this.engine.type='sawtooth';
   this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=340;
   this.engineGain=c.createGain();this.engineGain.gain.value=0;
   this.engine.connect(this.filter);this.filter.connect(this.engineGain);this.engineGain.connect(this.master);this.engine.start();
   const synth=()=>{
    let rate=22050,out={};
    let defs={fire:[.16,800,100],scatter:[.32,160,50],burst:[.24,660,180],spin:[.13,320,180],rail:[.25,1400,260],twin:[.21,115,45],cut:[.20,850,120],tow:[.38,230,900],latch:[.20,90,40],ready:[.22,760,1200],perfect:[.45,420,1500],saw:[.45,180,470],hit:[.26,125,38],pad:[.3,420,1050],warn:[.24,480,320],land:[.20,90,35],rev:[.42,75,230],reload:[.18,380,190]};
    for(let [name,[dur,f,g]] of Object.entries(defs)){
     let a=new Float32Array(Math.floor(rate*dur)),phase=0,noise=0;
     for(let i=0;i<a.length;i++){
      let t=i/a.length,env=Math.min(1,t*45)*Math.pow(1-t,2);
      phase+=2*Math.PI*(f+(g-f)*t)/rate;noise=(Math.random()*2-1)*.65+noise*.35;
      let pulse=name==='burst'?(.35+.65*Math.pow(Math.max(0,Math.cos(t*TAU*3)),8)):1;
      a[i]=env*pulse*(Math.sin(phase)*.35+Math.sin(phase*2.03)*.12+noise*.22);
     }out[name]=a;
    }return out;
   };
   // The worker function receives its own constant through the wrapper.
   try{
    let blob=new Blob(['const TAU=Math.PI*2;onmessage=()=>{const o=('+synth.toString()+')();postMessage(o)}'],{type:'text/javascript'});
    let url=URL.createObjectURL(blob),worker=new Worker(url);
    worker.onmessage=e=>{this.install(e.data);worker.terminate();URL.revokeObjectURL(url)};
    worker.onerror=()=>{this.install(synth());worker.terminate();URL.revokeObjectURL(url)};
    worker.postMessage(1);
   }catch(e){this.install(synth())}
  }
  if(this.ctx.state==='suspended')await this.ctx.resume().catch(()=>{});
 }
 install(o){for(let [k,a] of Object.entries(o)){let b=this.ctx.createBuffer(1,a.length,22050);b.copyToChannel(a,0);this.buffers[k]=b}}
 toggle(){this.on=!this.on;if(this.master)this.master.gain.setTargetAtTime(this.on?.48:0,this.ctx.currentTime,.04);return this.on}
 play(k,pan=0,vol=1,rate=1){
  if(!this.on||!this.ctx||!this.buffers[k])return;
  let c=this.ctx,s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;
  s.buffer=this.buffers[k];s.playbackRate.value=rate;g.gain.value=clamp(vol,0,1);
  s.connect(g);if(p){p.pan.value=clamp(pan,-1,1);g.connect(p);p.connect(this.master)}else g.connect(this.master);
  s.onended=()=>{s.disconnect();g.disconnect();if(p)p.disconnect()};s.start();
 }
 update(speed,boost,paused,idx,near){
  if(!this.ctx||!this.engine)return;
  let c=this.ctx,t=c.currentTime;
  this.engine.frequency.setTargetAtTime(31+speed*.30+idx*2.4+(boost?12:0),t,.07);
  this.filter.frequency.setTargetAtTime(120+speed*2.2+(boost?170:0),t,.1);
  this.engineGain.gain.setTargetAtTime(paused||!this.on?0:.10,t,.08);
  // Quiet spatial engine voices for the nearest rivals.
  while(this.rivalNodes.length<5){
   let o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;
   o.type='triangle';g.gain.value=0;o.connect(g);if(p){g.connect(p);p.connect(this.master)}else g.connect(this.master);
   o.start();this.rivalNodes.push({o,g,p});
  }
  this.rivalNodes.forEach((n,i)=>{
   let a=near[i];n.g.gain.setTargetAtTime(!paused&&this.on&&a?Math.max(0,1-a.dist/70)*.045:0,t,.12);
   if(a){n.o.frequency.setTargetAtTime(45+a.speed*.36+i*2,t,.12);if(n.p)n.p.pan.setTargetAtTime(clamp(a.lane/9,-1,1),t,.1)}
  });
 }
}
const audio=new Sound();
const world=new T.Scene();world.background=new T.Color(0x303064);world.fog=new T.FogExp2(0x343663,.00065);
backdrop(world);lights(world);const water=sea(world);
const garage=garageWorld();
const camera=new T.PerspectiveCamera(62,1,.12,18000);
let renderer;
try{
 let canvas=$('world'),gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2 unavailable');
 renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
}catch(e){$('error').classList.remove('hidden');$('error').textContent='WebGL is unavailable. Enable hardware acceleration in your browser and reopen this file.';return}
let quality= Math.min(window.devicePixelRatio||1,innerWidth<800?1.15:1.35);
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 renderer.setPixelRatio(quality);renderer.setSize(innerWidth,innerHeight,false);
}
addEventListener('resize',resize);resize();
// Hazard objects live at the same physical coordinates used by the simulation.
const hazards=[],pads=[],rings=[],courseVisuals=[];
let hazardRoot=null;
function placeAt(obj,s,lane=0,h=0){
 let f=frame(s,lane,h);obj.position.copy(f.p);obj.quaternion.copy(f.q);
}
function hazard(type,s,side=1){
 let root=new T.Group();hazardRoot.add(root);placeAt(root,s);
 let h={type,s,side,root,state:new Map()},visual={root};
 if(type==='cargo'){
  let trolley=new T.Group();root.add(trolley);visual.moving=trolley;
  box(root,0x42466e,0,13,0,27,.55,.8);
  for(let x of [-12,12])box(root,0x384669,x,6,0,.6,13,.65);
  box(trolley,0xa14c79,0,2.4,0,5,2.8,5);
  for(let x=-2;x<=2;x++)box(trolley,0x65345f,x,2.4,-2.53,.16,2.5,.1);
  rod(trolley,0x788aa2,V(0,4,0),V(0,13,0),.16);
  ball(trolley,C.lime,0,1.55,-2.55,.35,.35,.20,'glow');
 }else if(type==='chain'){
  let chain=new T.Group();root.add(chain);visual.moving=chain;
  let link=new T.TorusGeometry(.32,.085,5,10);
  for(let i=0;i<18;i++){
   let o=mesh(chain,link,C.pink,V(side*(.1+i*.49),1.0+Math.sin(i/17*Math.PI)*-.25,0),null,'glow');
   o.rotation.y=i%2?Math.PI/2:0;
  }
  bakeGroup(chain);
  for(let x of [side*8.8,0])box(root,C.lime,x,.6,0,.45,1.2,.45,'glow');
 }else if(type==='magnet'){
  box(root,0x323f6e,0,.035,0,17,.07,17);
  for(let z=-7;z<=7;z+=2)box(root,C.pink,0,.09,z,16,.04,.20,'glow');
 }else if(type==='cell'){
  let cell=new T.Group();root.add(cell);visual.moving=cell;
  let core=mesh(cell,new T.OctahedronGeometry(.6),C.lime,V(0,1.3,0),null,'glow');
  let r=mesh(cell,new T.TorusGeometry(.8,.10,5,12),C.cyan,V(0,1.3,0),null,'glow');r.rotation.x=Math.PI/2;
 }
 if(buildingCourse===0){h.visuals=[];hazards.push(h)}
 else h=hazards.find(o=>o.type===type&&o.s===s);
 h.visuals[buildingCourse]=visual;
}
for(let ci=0;ci<courseNames.length;ci++){
 buildingCourse=ci;
 let group=new T.Group();world.add(group);courseVisuals.push(group);
 makeRoad(group);makePort(group);
 hazardRoot=new T.Group();group.add(hazardRoot);
[[.075,'cargo',1],[.19,'chain',-1],[.295,'magnet',1],[.335,'cell',1],
 [.365,'cargo',-1],[.45,'chain',1],[.565,'cell',-1],[.59,'magnet',1],
 [.705,'cargo',1],[.735,'chain',-1],[.84,'cell',1],[.91,'magnet',1],[.95,'chain',1]]
 .forEach(([u,t,side])=>hazard(t,baseToS(u),side));
const staticMarkers=new T.Group();group.add(staticMarkers);
for(let i=0;i<15;i++){
 let s=mod(75+i*(L-110)/15,L),lane=(i%3-1)*5.1;
 if(inGap(s))continue;
 let root=new T.Group();staticMarkers.add(root);placeAt(root,s,lane,.07);
 box(root,0x147c8d,0,0,0,3,.07,7);
 for(let z=-2.5;z<=2.5;z+=1.25){
  for(let side of [-1,1]){
   let o=box(root,C.cyan,side*.55,.055,z,.13,.04,1.05,'glow');o.rotation.y=side*.65;
  }
 }
 if(ci===0)pads.push({s,lane});
}
for(let i=0;i<16;i++){
 let s=mod(190+i*(L-120)/16,L),lane=(i%2?1:-1)*7;
 if(inGap(s))continue;
 let root=new T.Group();staticMarkers.add(root);placeAt(root,s,lane,2);
 let r=mesh(root,new T.TorusGeometry(.65,.13,6,16),C.cyan,null,null,'glow');
 rod(root,0x526b87,V(0,-2,0),V(0,-.65,0),.13);
 if(ci===0)rings.push({s,lane,root});
}
bakeGroup(staticMarkers);
 group.visible=ci===0;
}
buildingCourse=null;
// Pooled visual effects and tow links.
const fxCount=180,fx=new T.InstancedMesh(unitBox,new T.MeshBasicMaterial({color:0xffffff}),fxCount);
fx.instanceMatrix.setUsage(T.DynamicDrawUsage);fx.frustumCulled=false;world.add(fx);
const particles=Array.from({length:fxCount},()=>({life:0,p:V(),v:V(),col:C.cyan,size:.1}));
const dummy=new T.Object3D();let fxCursor=0;
function burst(p,col,n=12,power=5){
 if(testing)return;
 for(let k=0;k<n;k++){
  let a=particles[fxCursor++%fxCount];a.life=.2+rnd()*.55;a.max=a.life;a.p.copy(p);
  a.v.set((rnd()-.5)*power,(rnd()*.8+.1)*power,(rnd()-.5)*power);a.col=col;a.size=.04+rnd()*.13;
 }
}
function updateFx(dt){
 particles.forEach((a,i)=>{
  if(a.life>0){a.life-=dt;a.p.addScaledVector(a.v,dt);a.v.y-=8*dt;
   dummy.position.copy(a.p);dummy.scale.setScalar(a.size*Math.max(.01,a.life/a.max));dummy.scale.z*=3;
   dummy.rotation.set(0,0,0);dummy.updateMatrix();fx.setMatrixAt(i,dummy.matrix);fx.setColorAt(i,new T.Color(a.col));
  }else{dummy.scale.setScalar(0);dummy.updateMatrix();fx.setMatrixAt(i,dummy.matrix)}
 });fx.instanceMatrix.needsUpdate=true;if(fx.instanceColor)fx.instanceColor.needsUpdate=true;
}
const linkGeo=new T.TorusGeometry(.13,.038,4,8);
const LINKS=112,LINK_CAP=6*LINKS;
const towLinks=new T.InstancedMesh(linkGeo,material(C.cyan,'glow'),LINK_CAP);
towLinks.frustumCulled=false;world.add(towLinks);
const spearMesh=new T.InstancedMesh(new T.OctahedronGeometry(1),material(C.lime,'glow'),6);
spearMesh.frustumCulled=false;world.add(spearMesh);
const shotMesh=new T.InstancedMesh(unitBox,material(C.white,'glow'),160);
shotMesh.frustumCulled=false;world.add(shotMesh);
const shots=Array.from({length:160},()=>({life:0}));let shotCursor=0,testing=null;
const charges=Array.from({length:48},()=>({active:false}));
const shockwaves=Array.from({length:32},()=>({life:0}));
const chargeOrb=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material(C.white,'glow'),48);
const chargeHalo=new T.InstancedMesh(new T.TorusGeometry(1,.08,5,20),material(C.white,'glow'),48);
const shockMesh=new T.InstancedMesh(new T.TorusGeometry(1,.035,5,28),material(C.white,'glow'),32);
for(let o of [chargeOrb,chargeHalo,shockMesh]){o.frustumCulled=false;world.add(o)}
let chargeCursor=0,shockCursor=0;
let selected=0,mode='garage',pausedFrom='race',racers=[],elapsed=0,count=0,accum=0,clock=0;
let tour=false,keys=new Set(),actions=new Set(),toastTime=0,previewTime=0,camMode=0,rear=false;
let camReady=false,camPos=V(),camUp=V(0,1,0),lastLeader=-1,metrics=null;
const DT=1/120, LIMIT=HALF-.8;
let padKeys=new Set(),padSteer=0;
const isDown=(...ks)=>ks.some(k=>keys.has(k)||padKeys.has(k));
function notify(t){if(testing)return;$('toast').textContent=t;$('toast').style.opacity=1;toastTime=1.05}
function createRacer(id,bi,s,lane){
 let info=bikes[bi],model=testing?new T.Group():makeBike(info);world.add(model);
 return {id,bi,info,model,s,lane,vlat:0,speed:0,shield:100,heat:0,boost:100,ammo:info.mag,
  reload:0,fireCd:0,burst:0,burstCd:0,boosting:false,overheat:0,saw:0,sawCd:0,towCd:0,blastCd:0,flash:0,warnKey:'',
  tow:null,incoming:null,protected:0,wipe:0,finish:null,eliminated:false,eliminatedAt:null,eliminatedBy:null,hooks:0,knockouts:0,
  lapStart:0,bestLap:Infinity,prevS:s,lastHit:'',commit:0,commitLane:0,aiTimer:rnd()*.8,
  launch:id===0?0:id*.12,rank:id+1,padKey:'',lastAction:0,aimPlayer:0};
}
function disposeModel(model){
 let geos=new Set();model.traverse(o=>{if(o.isMesh&&![unitBox,unitRod,unitBall].includes(o.geometry))geos.add(o.geometry)});
 geos.forEach(g=>g.dispose());
}
function clearRacers(){for(let r of racers){world.remove(r.model);disposeModel(r.model)}racers=[]}
function makeRoutePlan(n){
 let plan=[];
 while(plan.length<n){
  let bag=[0,1,2,3,4];
  for(let i=bag.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
  if(bag[0]===plan[plan.length-1])[bag[0],bag[1]]=[bag[1],bag[0]];
  plan.push(...bag.slice(0,n-plan.length));
 }
 return plan;
}
function resetRace(isTour=false,quiet=false,requestedLaps=lapCount){
 clearRacers();tour=isTour;elapsed=0;count=quiet?0:3.2;accum=0;clock=0;camReady=false;camMode=0;
 lapCount=isTour?1:clamp(Math.round(requestedLaps)||3,1,99);totalDistance=L*lapCount;
 routePlan=makeRoutePlan(lapCount);
 courseVisuals.forEach((g,i)=>g.visible=i===routePlan[0]);
 shots.forEach(s=>s.life=0);particles.forEach(p=>p.life=0);
 charges.forEach(c=>c.active=false);shockwaves.forEach(s=>s.life=0);
 hazards.forEach(h=>h.state.clear());
 lastLeader=-1;metrics={overtakes:0,leadChanges:0,closeTime:0,collisions:0,jumps:0,loops:0,tunnels:0,perfect:0,cuts:0,hazards:0};
 racers.push(createRacer(0,selected,-8,0));
 if(!tour){
  let others=[0,1,2,3,4,5].filter(i=>i!==selected);
  others.forEach((bi,i)=>racers.push(createRacer(i+1,bi,[0,-4,-12,-16,-20][i],[-5,5,-5,5,-2][i])));
 }
 for(let r of racers)r.speed=0;
 mode=quiet?'race':'countdown';
 if(!quiet){$('garage').classList.add('hidden');$('hud').classList.remove('hidden');$('touch').classList.remove('hidden');$('overlay').classList.add('hidden');}
}
function showGarage(){
 mode='garage';clearRacers();keys.clear();actions.clear();camReady=false;
 $('garage').classList.remove('hidden');$('hud').classList.add('hidden');$('touch').classList.add('hidden');
 $('overlay').classList.add('hidden');$('countdown').textContent='';$('towMeter').classList.add('hidden');updateGarage();
}
function selectBike(d){
 selected=mod(selected+d,bikes.length);garage.scene.remove(garage.bike);disposeModel(garage.bike);garage.bike=makeBike(bikes[selected]);garage.scene.add(garage.bike);
 previewTime=0;updateGarage();audio.play('rev',0,.6,.88+selected*.07);
}
function updateGarage(){
 let b=bikes[selected];$('bikeIndex').textContent=String(selected+1).padStart(2,'0');
 $('bikeName').textContent=b.name;$('bikeClass').textContent=b.cls.toUpperCase();$('bikeWeapon').textContent=b.gun.toUpperCase();
 $('burstName').textContent='CHARGE · '+burstTypes[selected].name.toUpperCase();
 $('stats').innerHTML=[['SPEED',(b.base-110)/22],['TURN',b.turn/1.2],['ACCEL',b.acc/30]].map(([n,v])=>'<div class="stat">'+n+'<i><b style="width:'+clamp(v*100,0,100)+'%"></b></i></div>').join('');
 $('sound').textContent=audio.on?'SOUND ON':'SOUND OFF';
 let best=storedBest();$('bestBadge').textContent=best?'PERSONAL BEST  '+timeStr(best.time):'';
}
function preview(type){
 previewTime=1.0;garage.bike.userData.preview=type;
 audio.play(type==='fire'?'fire':type==='tow'?'tow':type==='blast'?'hit':'saw',0,.75);
}
function targetTow(r){
 let best=null,dist=150;
 for(let o of racers){if(o===r||o.eliminated||o.finish!==null||o.protected>0)continue;
  let d=o.s-r.s;if(d>=7&&d<dist&&d<=149){best={r:o};dist=d}
 }
 if(best)return best;
 let n=Infinity,ring=null;
 for(let a of rings){let d=mod(a.s-mod(r.s,L),L);if(d>=56&&d<=193&&d<n){n=d;ring=a}}
 return ring?{ring,s:r.s+n,lane:ring.lane}:null;
}
function releaseTow(r,perfect=false){
 if(!r.tow)return;
 let t=r.tow;
 if(t.r&&t.r.incoming===r)t.r.incoming=null;
 if(perfect){r.speed=Math.max(r.speed,166);r.shield=Math.min(100,r.shield+12);metrics.perfect++;if(r.id===0){notify('PERFECT LAUNCH! +12 SHIELD');audio.play('perfect')}}
 else r.speed=Math.max(r.speed,148);
 r.tow=null;r.towCd=4;
}
function castTow(r){
 if(r.wipe>0||r.finish!==null)return;
 if(r.tow){let p=Math.max(0,(r.tow.age-.15)/1.3);releaseTow(r,p>=.48&&p<=.91);return}
 if(r.towCd>0)return;
 let t=targetTow(r);if(!t){r.towCd=1;if(r.id===0)notify('NO TOW TARGET');return}
 if(t.r&&t.r.incoming){r.towCd=1;return}
 r.tow={...t,age:0,ready:false};r.hooks++;
 if(t.r){t.r.incoming=r;if(t.r.id===0){notify('TOW LINE ATTACHED · C TO CUT');audio.play('warn')}}
 if(r.id===0)audio.play('tow');
}
function cutTow(r){
 if(!r.incoming)return;
 let owner=r.incoming; r.incoming=null;
 if(owner.tow){owner.tow=null;owner.towCd=4}
 metrics.cuts++;
 if(r.id===0)notify('TOW LINE CUT!');
}
function deploySaw(r){
 if(r.sawCd>0||r.wipe>0)return;
 r.saw=.8;r.sawCd=3;cutTow(r);if(r.id===0)audio.play('saw');
}
function deployCharge(r){
 if(tour||r.blastCd>0||r.eliminated||r.finish!==null)return;
 let c=charges[chargeCursor++%charges.length];
 Object.assign(c,{active:true,s:r.s-4,lane:r.lane,age:0,owner:r,type:burstTypes[r.bi]});
 r.blastCd=[8,10,9,7,11,12][r.bi];
 if(r.id===0){notify(burstTypes[r.bi].name.toUpperCase()+' DEPLOYED');audio.play('tow',0,.45)}
}
function updateCharges(dt){
 for(let w of shockwaves)w.life=Math.max(0,w.life-dt);
 for(let c of charges){
  if(!c.active)continue;
  c.age+=dt;
  let close=racers.some(r=>r!==c.owner&&!r.eliminated&&r.finish===null&&
   Math.hypot(r.s-c.s,(r.lane-c.lane)*1.2)<c.type.radius*.65);
  if(c.age<c.type.fuse&&!(c.age>.18&&close))continue;
  c.active=false;
  for(let r of racers){
   if(r===c.owner||r.eliminated||r.finish!==null)continue;
   let d=Math.hypot(r.s-c.s,(r.lane-c.lane)*1.2);
   if(d<c.type.radius){
    let force=1-d/c.type.radius*.65;hit(r,c.type.damage*force,c.owner);
    r.heat=Math.min(100,r.heat+c.type.heat*force);
   }
  }
  let p=frame(c.s,c.lane,.7).p;
  burst(p,bikes[c.owner.bi].color,25,12);
  let w=shockwaves[shockCursor++%shockwaves.length];
  Object.assign(w,{life:.6,s:c.s,lane:c.lane,bi:c.owner.bi,radius:c.type.radius});
  if(c.owner.id===0)audio.play('hit',0,.8);
 }
}
function drawCharges(){
 function hide(o,i){dummy.scale.setScalar(0);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
 charges.forEach((c,i)=>{
  if(!c.active){hide(chargeOrb,i);hide(chargeHalo,i);return}
  let f=frame(c.s,c.lane,.8),color=new T.Color(bikes[c.owner.bi].color);
  dummy.position.copy(f.p);dummy.quaternion.copy(f.q);dummy.scale.setScalar(.33+.05*Math.sin(clock*20));
  dummy.updateMatrix();chargeOrb.setMatrixAt(i,dummy.matrix);chargeOrb.setColorAt(i,color);
  dummy.quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),Math.PI/2));
  dummy.scale.setScalar(.56);dummy.updateMatrix();chargeHalo.setMatrixAt(i,dummy.matrix);chargeHalo.setColorAt(i,color);
 });
 shockwaves.forEach((w,i)=>{
  if(w.life<=0){hide(shockMesh,i);return}
  let f=frame(w.s,w.lane,.2),v=1-w.life/.6;
  dummy.position.copy(f.p);dummy.quaternion.copy(f.q).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),Math.PI/2));
  dummy.scale.setScalar(Math.max(.01,w.radius*v));dummy.updateMatrix();shockMesh.setMatrixAt(i,dummy.matrix);
  shockMesh.setColorAt(i,new T.Color(bikes[w.bi].color));
 });
 for(let o of [chargeOrb,chargeHalo,shockMesh]){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
}
function fireOne(r){
 if(r.ammo<=0||r.reload>0||r.wipe>0)return;
 let b=r.info;r.ammo--;r.heat=Math.min(100,r.heat+2.1);
 let target=null,best=110;
 let aim=r.id===0&&mouseFire?r.lane-mouseAim*7:r.lane;
 for(let o of racers){
  let d=o.s-r.s;if(o===r||o.eliminated||o.finish!==null||o.protected>0||d<2||d>best)continue;
  if(o.id===0&&r.id!==0&&r.aimPlayer<=0)continue;
  if(Math.abs(o.lane-aim)<(r.id===0?3.3:4.0)){target=o;best=d}
 }
 if(r.id!==0){
  let p=racers[0],d=p.s-r.s;
  if(r.aimPlayer>0&&!p.eliminated&&d>2&&d<110&&Math.abs(p.lane-r.lane)<4&&p.protected<=0){target=p;best=d}
 }
 let laneV=target?clamp((target.lane-r.lane)/Math.max(.15,best/240),-18,18):r.id===0&&mouseFire?-mouseAim*15:0;
 let count=r.bi===1?5:1;
 for(let k=0;k<count;k++){
  let s=shots[shotCursor++%shots.length];
  Object.assign(s,{life:.65,owner:r,prev:r.s+1,s:r.s+1,lane:r.lane,
   lv:laneV+(rnd()-.5)*b.spread*5+(k-(count-1)/2)*3,
   speed:r.speed+220+r.bi*18,damage:b.damage/(count>1?2.3:1)*(r.id===0?1:.65),col:b.color});
 }
 if(r.id===0){audio.play(['fire','scatter','burst','spin','rail','twin'][r.bi],r.ammo%2?.25:-.25,.48, .9+r.bi*.04);
  let p=frame(r.s+1,r.lane,1.1).p;burst(p,C.lime,3,2)}
 if(r.ammo===0){r.reload=b.reload;r.burst=0}
}
function fire(r){
 if(r.fireCd>0||r.reload>0||r.burst>0||r.wipe>0)return;
 r.burst=r.bi===2?3:r.bi===5?2:1;r.burstCd=0;r.fireCd=r.info.rate;
}
function hit(r,damage,source=null){
 if(r.eliminated||r.protected>0||r.wipe>0||r.finish!==null)return;
 r.shield-=damage;r.flash=.20;r.heat=Math.min(100,r.heat+damage*.35);
 let p=frame(r.s,r.lane,1).p;burst(p,C.cyan,12,6);
 if(r.id===0){audio.play('hit');notify('SHIELD HIT!')}
 if(r.shield<=0){
  r.shield=0;r.eliminated=true;r.eliminatedAt=elapsed;r.eliminatedBy=source?.info.name||'Track hazard';
  r.speed=0;r.vlat=0;
  if(source)source.knockouts++;
  if(r.tow){if(r.tow.r?.incoming===r)r.tow.r.incoming=null;r.tow=null}cutTow(r);
  burst(p,C.pink,24,10);if(r.id===0)notify('ELIMINATED');
  else notify(r.info.name.toUpperCase()+' ELIMINATED');
 }
}
function hazardState(h,lap){
 if(!h.state.has(lap))h.state.set(lap,{cut:false,lift:false});
 return h.state.get(lap);
}
function cargoLane(h,t){return Math.sin(t*.8+h.s)*7}
function checkHazards(r,oldS){
 if(tour)return;
 let lap=Math.floor(r.s/L);
 for(let h of hazards){
  let hs=lap*L+h.s,d=r.s-hs;
  if(d< -2||d>3||oldS>hs+3)continue;
  let key=lap+':'+h.s;if(r.lastHit===key)continue;
  let st=hazardState(h,lap),contact=false;
  if(h.type==='chain'&&!st.cut){
   if(r.saw>0){st.cut=true;metrics.cuts++;if(r.id===0){notify('CHAIN BREAK!');audio.play('saw')}}
   else contact=r.lane*h.side>=-.5;
  }
  if(h.type==='cargo'&&!st.lift)contact=Math.abs(r.lane-cargoLane(h,clock))<3.2;
  if(h.type==='cell'&&!st.cut)contact=Math.abs(r.lane-h.side*4)<1.6;
  if(h.type==='magnet'&&!r.boosting&&!r.tow){
   r.speed=Math.max(65,r.speed-27);r.heat=Math.min(100,r.heat+10);
   if(r.id===0){notify('MAGNETIC DRAG · BOOST OR TOW');audio.play('warn')}
  }
  if(contact){hit(r,h.type==='cargo'?30:18);r.speed*=.83}
  r.lastHit=key;metrics.hazards++;
 }
}
function updateShots(dt){
 for(let s of shots){
  if(s.life<=0)continue;
  s.life-=dt;s.prev=s.s;s.s+=s.speed*dt;s.lane+=s.lv*dt;
  if(Math.abs(s.lane)>11){s.life=0;continue}
  for(let r of racers){
   if(r===s.owner||r.eliminated||r.finish!==null||r.protected>0)continue;
   if(s.prev<=r.s+1&&s.s>=r.s-1&&Math.abs(s.lane-r.lane)<1.1){
    hit(r,s.damage,s.owner);s.life=0;break;
   }
  }
  if(s.life<=0||tour)continue;
  let lap=Math.floor(s.s/L);
  for(let h of hazards){
   let hs=lap*L+h.s;
   if(s.prev>hs+1||s.s<hs-1)continue;
   let st=hazardState(h,lap);
   if(h.type==='cargo'&&!st.lift&&Math.abs(s.lane-cargoLane(h,clock))<3){
    st.lift=true;s.life=0;if(s.owner.id===0)notify('CARGO LIFTED!');break;
   }
   if(h.type==='cell'&&!st.cut&&Math.abs(s.lane-h.side*4)<2){
    st.cut=true;s.life=0;s.owner.shield=Math.min(100,s.owner.shield+16);s.owner.heat=Math.max(0,s.owner.heat-25);
    if(s.owner.id===0){notify('+16 SHIELD · COOLED');audio.play('pad')}break;
   }
  }
 }
}
function aiControl(r,dt){
 let u=mod(r.s,L)/L,style=r.id-1;
 let line=[-5.6,0,5.8,6.5,-1][style];
 if(style===1){
  let p=pads.reduce((a,b)=>mod(b.s-mod(r.s,L),L)<mod(a.s-mod(r.s,L),L)?b:a,pads[0]);
  if(mod(p.s-mod(r.s,L),L)<45)line=p.lane;
 }
 if(style===2&&u>.46&&u<.54)line=5.5;
 line+=Math.sin(clock*.7+r.id*2)*.55;
 r.commit=Math.max(0,r.commit-dt);
 if(r.commit<=0){
  let block=null,dist=66;
  for(let o of racers){let d=o.s-r.s;if(o!==r&&!o.eliminated&&o.finish===null&&d>0&&d<dist&&Math.abs(o.lane-r.lane)<2.8){block=o;dist=d}}
  if(block){
   let left=clamp(block.lane-3.1,-LIMIT,LIMIT),right=clamp(block.lane+3.1,-LIMIT,LIMIT);
   const cost=x=>racers.reduce((v,o)=>o===r?v:v+(o.s-r.s>0&&o.s-r.s<35?Math.max(0,3-Math.abs(o.lane-x)):0),0)+Math.abs(x-r.lane)*.12;
   r.commitLane=cost(left)<cost(right)?left:right;r.commit=.74;
  }
 }
 if(r.commit>0)line=r.commitLane;
 let lap=Math.floor(r.s/L);
 for(let h of hazards){
  let d=lap*L+h.s-r.s;if(d<0||d>36)continue;
  if(h.type==='chain'&&!hazardState(h,lap).cut){
   line=-h.side*4;if(d<18)deploySaw(r);
  }
  if(h.type==='cargo'&&!hazardState(h,lap).lift)line=cargoLane(h,clock)>0?-5:5;
 }
 if(r.incoming&&rnd()<dt*3)deploySaw(r);
 r.aiTimer-=dt;
 if(r.aiTimer<=0){
  r.aiTimer=.22+rnd()*.38;
  let p=racers[0],slots=racers.filter(o=>o.id!==0&&o!==r&&o.aimPlayer>0&&!o.eliminated).length;
  if(elapsed>4&&!p.eliminated&&p.s-r.s>2&&p.s-r.s<75&&Math.abs(p.lane-r.lane)<2.5&&slots<2)r.aimPlayer=1.1;
  let close=racers.filter(o=>o!==r&&!o.eliminated&&o.finish===null&&(o.id!==0||r.aimPlayer>0)&&o.s-r.s>0&&o.s-r.s<100&&Math.abs(o.lane-r.lane)<4);
  if(elapsed>3&&close.length&&r.heat<75)fire(r);
  if(elapsed>4&&racers.some(o=>o!==r&&!o.eliminated&&o.finish===null&&r.s-o.s>0&&r.s-o.s<35&&Math.abs(o.lane-r.lane)<4))deployCharge(r);
  if(r.tow){let p=(r.tow.age-.15)/1.3;if(p>.55&&p<.9)castTow(r)}
  else if(r.towCd<=0&&rnd()<.50)castTow(r);
  if(r.sawCd<=0&&racers.some(o=>o!==r&&Math.abs(o.s-r.s)<3&&Math.abs(o.lane-r.lane)<3))deploySaw(r);
 }
 let player=racers[0],gap=player.s-r.s;
 // Pace changes are applied through acceleration, with a taper near the finish.
 let taper=clamp((totalDistance-r.s)/376,0,1);
 let pace=129+r.id*.85+clamp(gap*.03,-3,5)*taper;
 if(totalDistance-r.s<376)pace+=3*(1-taper);
 let boost=r.boost>30&&r.heat<62&&((Math.sin(clock*.52+r.id*2)>.25)||totalDistance-r.s<230);
 return {steer:clamp((line-r.lane)*.38,-1,1),boost,pace,brake:0};
}
function playerControl(){
 if(testing){
  let r=racers[0],s=mod(r.s,L),line=0;
  if(testing==='skilled'){
   let p=pads.reduce((a,b)=>mod(b.s-s,L)<mod(a.s-s,L)?b:a,pads[0]);
   if(mod(p.s-s,L)<65)line=p.lane;
   for(let h of hazards){let d=mod(h.s-s,L);if(d<35&&h.type==='chain')line=-h.side*4;if(d<35&&h.type==='cargo')line=cargoLane(h,clock)>0?-5:5}
   if(shots.some(b=>b.life>0&&b.owner!==r&&b.s<r.s&&r.s-b.s<24&&Math.abs(b.lane-r.lane)<1.5))
    line=r.lane>0?-5:5;
  }else line=Math.sin(clock*.5)*2;
  return {steer:clamp((line-r.lane)*.35,-1,1),boost:testing==='skilled'?r.boost>45&&r.heat<55:Math.sin(clock*.45)>.8,pace:bikes[selected].base,brake:0};
 }
 let steer=clamp((isDown('KeyA','ArrowLeft')?1:0)-(isDown('KeyD','ArrowRight')?1:0)-padSteer,-1,1);
 return {steer,boost:isDown('ShiftLeft','ShiftRight'),pace:bikes[selected].base,brake:isDown('KeyS','ArrowDown')?1:0};
}
function updateRacer(r,dt){
 if(r.eliminated||r.finish!==null)return;
 for(let k of ['fireCd','reload','burstCd','saw','sawCd','towCd','blastCd','protected','wipe','overheat','flash','aimPlayer'])
  r[k]=Math.max(0,r[k]-dt);
 if(r.reload===0&&r.ammo===0){r.ammo=r.info.mag;if(r.id===0)audio.play('reload',0,.35)}
 if(r.burst>0&&r.burstCd<=0){
  fireOne(r);r.burst--;r.burstCd=r.bi===5?.048:.11;
 }
 if(r.launch>elapsed)return;
 let c=r.id===0?playerControl():aiControl(r,dt);
 if(r.id===0){
  if(isDown('Space')&&!tour)fire(r);
  if(actions.has('KeyX'))castTow(r);
  if(actions.has('KeyC'))deploySaw(r);
  if(actions.has('KeyB'))deployCharge(r);
 }
 r.boosting=c.boost&&r.boost>1&&r.overheat<=0&&r.wipe<=0;
 if(r.boosting){r.boost=Math.max(0,r.boost-24*dt);r.heat+=18*dt}
 else {r.boost=Math.min(100,r.boost+7*dt);r.heat=Math.max(0,r.heat-9*dt)}
 if(r.heat>=99){r.overheat=2.5;r.heat=95;if(r.id===0){notify('OVERHEAT');audio.play('warn')}}
 let goal=r.wipe>0?75:r.overheat>0?92:c.brake?78:r.boosting?166.7:c.pace;
 if(r.tow){
  r.tow.age+=dt;let p=(r.tow.age-.15)/1.3;
  if(p>0){goal=Math.max(goal,151+10*clamp(p,0,1));
   if(r.tow.r)r.tow.r.speed=Math.max(65,r.tow.r.speed-7*dt);
  }
  if(p>=1)releaseTow(r,false);
 }
 if(r.incoming)goal-=5;
 let acc=r.info.acc*(goal>r.speed?1:1.8);
 r.speed+=clamp(goal-r.speed,-acc*dt,acc*dt);
 let drift=r.id===0&&isDown('KeyQ','KeyE')?1:0;
 let air=r.id===0?(isDown('KeyQ')?.32:0)+(isDown('KeyE')?-.32:0):0;
 let steer=clamp(c.steer+air,-1,1);
 r.vlat+=(steer*12*r.info.turn-r.vlat)*Math.min(1,dt*(drift?3.7:5.8));
 if(r.wipe>0)r.vlat*=.95;
 r.lane+=r.vlat*dt;
 if(Math.abs(r.lane)>LIMIT){
  r.lane=clamp(r.lane,-LIMIT,LIMIT);r.vlat*=-.35;r.speed=Math.max(70,r.speed-12*dt);
 }
 let old=r.s;r.s+=r.speed*dt;
 let lap=Math.floor(r.s/L);
 if(r.s>=0&&Math.floor(old/L)<lap&&old>=0){
  let at=elapsed-(r.s-lap*L)/Math.max(1,r.speed),lt=at-r.lapStart;
  r.bestLap=Math.min(r.bestLap,lt);r.lapStart=at;
  if(r.id===0&&lap<lapCount)notify('LAP '+(lap+1)+' · '+courseNames[courseIndex(r.s)].toUpperCase());
 }
 if(old<0&&r.s>=0)r.lapStart=elapsed+r.s*-1/Math.max(1,r.speed);
 for(let p of pads){
  let d=mod(r.s,L)-p.s;
  if(d>=-3.5&&d<=3.5&&Math.abs(r.lane-p.lane)<1.8){
   let key=lap+':'+p.s;if(r.padKey!==key){
    r.padKey=key;r.boost=Math.min(100,r.boost+25);r.shield=Math.min(100,r.shield+28);r.heat=Math.max(0,r.heat-35);r.speed=Math.max(r.speed,154);
    if(r.id===0){notify('BOOST PAD · +28 SHIELD');audio.play('pad')}
   }
  }
 }
 if(checkJump(old,r.s)&&r.id===0){metrics.jumps++}
 if(r.id===0){
  for(let j of jumps){
   if(Math.floor((r.s-j-18)/L)>Math.floor((old-j-18)/L)){
    audio.play('land',0,.65);if(!testing)burst(frame(r.s,r.lane,.1).p,C.cyan,8,4);
   }
  }
  let h=nextHazard(r);
  if(h&&h.dist<110){
   let key=lap+':'+h.h.s;
   if(key!==r.warnKey){r.warnKey=key;audio.play('warn',0,.28)}
  }
 }
 if(r.id===0){
  let crossed=s=>Math.floor((r.s-s)/L)>Math.floor((old-s)/L);
  if(crossed(baseToS(loopU)))metrics.loops++;
  if(crossed(baseToS(.465)))metrics.tunnels++;
 }
 checkHazards(r,old);r.prevS=old;
 let finish=tour?L:totalDistance;
 if(r.s>=finish){
  r.finish=elapsed-(r.s-finish)/Math.max(1,r.speed);r.s=finish;
  r.bestLap=Math.min(r.bestLap,r.finish-r.lapStart);
  if(r.tow)releaseTow(r,false);cutTow(r);
 }
}
function checkJump(a,b){return jumps.some(j=>Math.floor((a-(j-18))/L)<Math.floor((b-(j-18))/L))}
function collisions(){
 if(tour)return;
 for(let i=0;i<racers.length;i++)for(let j=i+1;j<racers.length;j++){
  let a=racers[i],b=racers[j];if(a.eliminated||b.eliminated||a.finish!==null||b.finish!==null||a.protected>0||b.protected>0)continue;
  let ds=a.s-b.s,dl=a.lane-b.lane;
  if(Math.abs(ds)<2.0&&Math.abs(dl)<1.05){
   let side=dl>=0?1:-1;a.vlat+=side*2;b.vlat-=side*2;
   if(Math.abs(a.speed-b.speed)>4){let fast=a.speed>b.speed?a:b,slow=fast===a?b:a;fast.speed-=1.8;slow.speed+=.5;metrics.collisions++}
  }
  if(a.saw>0&&Math.abs(ds)<1.7&&Math.abs(Math.abs(dl)-.87)<.45){
   if(Math.floor(clock*8)!==a.sawTick){a.sawTick=Math.floor(clock*8);hit(b,5,a);if(a.id===0)audio.play('cut')}
  }
  if(b.saw>0&&Math.abs(ds)<1.7&&Math.abs(Math.abs(dl)-.87)<.45){
   if(Math.floor(clock*8)!==b.sawTick){b.sawTick=Math.floor(clock*8);hit(a,5,b);if(b.id===0)audio.play('cut')}
  }
 }
}
function step(dt){
 elapsed+=dt;clock+=dt;
 if(testing){
  keys.clear();keys.add('Space');
  let p=racers[0],phase=mod(clock,4.5);
  if(phase<dt*1.1)actions.add('KeyX');
  if(p.tow&&p.tow.age>.15+1.3*.70&&p.tow.age<.15+1.3*.70+dt*1.1&&testing==='skilled')actions.add('KeyX');
  if(p.incoming||hazards.some(h=>h.type==='chain'&&mod(h.s-mod(p.s,L),L)<12))actions.add('KeyC');
  if(testing==='skilled'&&mod(clock,9)<dt*1.1)actions.add('KeyB');
 }
 let oldRanks=racers.slice().sort((a,b)=>b.s-a.s).map(r=>r.id);
 for(let r of racers)updateRacer(r,dt);
 collisions();updateShots(dt);updateCharges(dt);
 let order=racers.slice().sort((a,b)=>b.s-a.s);
 if(lastLeader!==-1&&lastLeader!==order[0].id)metrics.leadChanges++;
 lastLeader=order[0].id;
 for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++)if(oldRanks.indexOf(order[i].id)>oldRanks.indexOf(order[j].id))metrics.overtakes++;
 if(racers.slice(1).some(r=>Math.abs(r.s-racers[0].s)<70))metrics.closeTime+=dt;
 actions.clear();
 return racers.every(r=>r.finish!==null||r.eliminated);
}
// Labels are small canvas textures, created locally.
function label(text,color='#ecfaff',size=30){
 let c=document.createElement('canvas');c.width=256;c.height=64;let x=c.getContext('2d');
 x.fillStyle='#0b1130ce';x.beginPath();x.roundRect(12,7,232,50,7);x.fill();
 x.font='italic 800 '+size+'px Barlow, Arial';x.textAlign='center';x.textBaseline='middle';x.fillStyle=color;x.fillText(text,128,34);
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 let o=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false,transparent:true}));o.scale.set(3.6,.9,1);return o;
}
const marker=label('X  ·  TOW','#ceff40',34);world.add(marker);marker.visible=false;
const warnings=label('!','#ff286e',36);world.add(warnings);warnings.visible=false;
function animateBike(r,t){
 r.model.visible=!(r.id===0&&(camMode===1||rear));
 let f=frame(r.s,r.lane,0);
 let jump=0;
 for(let j of jumps){let d=mod(r.s-j+L/2,L)-L/2;if(Math.abs(d)<21)jump=Math.max(jump,2.2*Math.sin((d+21)/42*Math.PI))}
 r.model.position.copy(f.p).add(V(0,jump,0).applyQuaternion(f.q));
 let roll=new T.Quaternion().setFromAxisAngle(V(0,0,1),-r.vlat*.024);
 let yaw=new T.Quaternion().setFromAxisAngle(up,Math.atan2(r.vlat,Math.max(30,r.speed))*1.7);
 r.model.quaternion.copy(f.q).multiply(yaw).multiply(roll);
 let u=r.model.userData;
 if(!u.wheels)return;
 u.shield.visible=r.flash>0||r.protected>0;
 u.exhaust.visible=r.speed>25;u.exhaust.scale.z=r.boosting?2.4:1;
 u.wheels.forEach(w=>w.rotation.x=t*80+r.s*1.7);
 u.arms.forEach((a,i)=>{
  let side=i?1:-1;a.rotation.y=side*(r.saw>0?0:1.35);
  a.userData.disc.rotation.x=t*65;a.userData.disc.scale.setScalar(r.saw>0?1:.65);
 });
}
function updateVisuals(){
 let ci=courseIndex(racers[0].s);
 courseVisuals.forEach((g,i)=>g.visible=i===ci);
 $('courseName').textContent=courseNames[ci].toUpperCase();
 for(let r of racers){
  animateBike(r,clock);
  if(r.eliminated||courseIndex(r.s)!==ci)r.model.visible=false;
 }
 let lap=Math.floor(racers[0].s/L);
 for(let h of hazards){
  let st=h.state.get(lap),moving=h.visuals[ci].moving;
  if(h.type==='cargo'){moving.position.x=cargoLane(h,clock);moving.position.y=st&&st.lift?8:0}
  if(h.type==='chain')moving.visible=!(st&&st.cut);
  if(h.type==='cell'){
   moving.visible=!(st&&st.cut);moving.position.x=h.side*4;moving.rotation.y=clock*2;
  }
 }
 let player=racers[0],target=targetTow(player);marker.visible=!!target&&player.towCd<=0&&!player.tow&&mode==='race'&&!tour;
 if(target){let f=target.r?frame(target.r.s,target.r.lane,3.2):frame(target.s,target.lane,3.4);marker.position.copy(f.p)}
 let h=nextHazard(player);
 warnings.visible=!!h&&h.dist<110&&!tour;
 if(warnings.visible)warnings.position.copy(frame(player.s+h.dist,0,5).p);
 let linkIndex=0,spearIndex=0;
 for(let r of racers){
  if(!r.tow)continue;
  let t=r.tow,a=frame(r.s,r.lane,1.25).p;
  let b=t.r?frame(t.r.s,t.r.lane,1.2).p:frame(t.s,t.lane,2).p;
  let distance=a.distanceTo(b),travel=clamp(t.age/.15,0,1),count=clamp(Math.ceil(distance/.65),4,LINKS);
  let tangent=b.clone().sub(a).normalize(),orient=new T.Quaternion().setFromUnitVectors(up,tangent);
  let tip=a.clone().lerp(b,travel);dummy.position.copy(tip);dummy.quaternion.copy(orient);
  dummy.scale.set(.16,.58,.16);dummy.updateMatrix();spearMesh.setMatrixAt(spearIndex++,dummy.matrix);
  for(let k=0;k<count&&linkIndex<LINK_CAP;k++){
   let v=k/(count-1);if(v>travel)break;
   let p=a.clone().lerp(b,v);p.y-=Math.sin(v*Math.PI)*Math.min(2,distance*.012);
   dummy.position.copy(p);dummy.quaternion.copy(orient).multiply(new T.Quaternion().setFromAxisAngle(up,k%2?Math.PI/2:0));
   dummy.scale.set(1.3,Math.max(1.3,distance/count/.25),1.3);dummy.updateMatrix();towLinks.setMatrixAt(linkIndex++,dummy.matrix);
  }
 }
 while(linkIndex<LINK_CAP){dummy.scale.setScalar(0);dummy.updateMatrix();towLinks.setMatrixAt(linkIndex++,dummy.matrix)}
 while(spearIndex<6){dummy.scale.setScalar(0);dummy.updateMatrix();spearMesh.setMatrixAt(spearIndex++,dummy.matrix)}
 spearMesh.instanceMatrix.needsUpdate=true;
 towLinks.instanceMatrix.needsUpdate=true;
 let j=0;
 for(let s of shots)if(s.life>0&&j<160){
  let f=frame(s.s,s.lane,1.12);dummy.position.copy(f.p);dummy.quaternion.copy(f.q);dummy.scale.set(.07,.07,1.8);dummy.updateMatrix();
  shotMesh.setMatrixAt(j,dummy.matrix);shotMesh.setColorAt(j,new T.Color(s.col));j++;
 }
 while(j<160){dummy.scale.setScalar(0);dummy.updateMatrix();shotMesh.setMatrixAt(j++,dummy.matrix)}
 shotMesh.instanceMatrix.needsUpdate=true;if(shotMesh.instanceColor)shotMesh.instanceColor.needsUpdate=true;
 drawCharges();
}
function nextHazard(r){
 let best=null;
 for(let h of hazards){
  let d=mod(h.s-mod(r.s,L),L);
  if(d<170&&(!best||d<best.dist))best={h,dist:d};
 }return best;
}
const mapCtx=$('map').getContext('2d');
let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
for(let arr of courseSamples)for(let a of arr){minX=Math.min(minX,a.p.x);maxX=Math.max(maxX,a.p.x);minZ=Math.min(minZ,a.p.z);maxZ=Math.max(maxZ,a.p.z)}
function mapXY(p){let sc=Math.min(216/(maxX-minX),130/(maxZ-minZ));return [120+(p.x-(minX+maxX)/2)*sc,80+(p.z-(minZ+maxZ)/2)*sc]}
function drawMap(){
 let c=mapCtx;c.clearRect(0,0,240,160);c.beginPath();
 courseSamples[courseIndex(racers[0].s)].forEach((a,i)=>{let [x,y]=mapXY(a.p);i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath();
 c.strokeStyle='#43617a';c.lineWidth=5;c.stroke();c.strokeStyle='#96b9c9';c.lineWidth=1;c.stroke();
 for(let r of racers){if(r.eliminated||courseIndex(r.s)!==courseIndex(racers[0].s))continue;
  let [x,y]=mapXY(frame(r.s).p);c.beginPath();c.arc(x,y,r.id===0?4:3,0,TAU);c.fillStyle=r.id===0?'#ceff40':'#ff286e';c.fill()}
}
function timeStr(t){
 t=Math.max(0,t);let ms=Math.floor(t*1000)%1000,sec=Math.floor(t)%60,min=Math.floor(t/60);
 return String(min).padStart(2,'0')+':'+String(sec).padStart(2,'0')+'.'+String(ms).padStart(3,'0');
}
function updateHud(){
 let r=racers[0],order=racers.slice().sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||
  (a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s);
 let rank=order.indexOf(r)+1;
 $('position').innerHTML=tour?'—':' '+rank+'<span>/6</span>';
 $('lap').innerHTML=Math.min(lapCount,Math.max(1,Math.floor(r.s/L)+1))+'<span>/'+lapCount+'</span>';
 $('timer').textContent=timeStr(elapsed);
 $('speed').textContent=Math.round(r.speed*3.6);
 $('shieldNum').textContent=Math.ceil(r.shield);$('shieldBar').style.width=r.shield+'%';
 $('heatNum').textContent=Math.round(r.heat)+'%';$('heatBar').style.width=r.heat+'%';
 $('boostBar').style.width=r.boost+'%';
 $('speedLines').classList.toggle('on',r.boosting&&r.speed>135);
 $('ammo').textContent=r.reload>0?'RELOAD '+r.reload.toFixed(1):r.ammo+' / '+r.info.mag;
 $('cooldowns').textContent='TOW '+(r.towCd>0?r.towCd.toFixed(1)+'s':'READY')+' · SAWS '+(r.sawCd>0?r.sawCd.toFixed(1)+'s':'READY');
 $('standings').innerHTML=tour?'':order.map((o,i)=>{
  let d=Math.round(o.s-r.s),gap=o===r?'YOU':(d>0?'+':'')+d+'m';
  return '<div class="standing '+(o===r?'me':Math.abs(d)<35?'near':'')+'"><span>'+String(i+1).padStart(2,'0')+' '+o.info.name.toUpperCase()+'</span><b>'+(o.eliminated?'OUT':gap)+'</b></div>';
 }).join('');
 let h=nextHazard(r),cue='';
 if(r.overheat>0)cue='OVERHEAT';
 else if(r.incoming)cue='HOOKED · C TO CUT';
 else if(h&&!tour&&h.dist<150){
  let hints={cargo:'DODGE / FIRE AT LOCK',chain:'C TO CUT',magnet:'SHIFT TO BOOST',cell:'FIRE FOR SHIELD'};
  cue=h.h.type.toUpperCase()+' · '+Math.ceil(h.dist)+'m · '+hints[h.h.type];
 }else if(targetTow(r)&&!r.tow&&r.towCd<=0&&!tour)cue='X · TOW TARGET';
 $('cue').textContent=cue;
 $('towMeter').classList.toggle('hidden',!r.tow);
 if(r.tow){
  let p=clamp((r.tow.age-.15)/1.3,0,1),green=p>=.48&&p<=.91;
  $('towFill').style.width=p*100+'%';$('towText').textContent=green?'RELEASE NOW · X':'TOWING';
  if(green&&!r.tow.ready){r.tow.ready=true;audio.play('ready')}
 }
 $('raceProgress').firstElementChild.style.width=clamp(r.s/(tour?L:totalDistance)*100,0,100)+'%';
 $('burstStatus').textContent=tour?'':burstTypes[r.bi].name.toUpperCase()+' · '+(r.blastCd>0?r.blastCd.toFixed(1)+'s':'B READY');
 drawMap();
}
function cameraRace(dt){
 let r=racers[0],first=camMode===1||rear;
 let dist=camMode===2?15:8,height=camMode===2?8.5:3.25;
 let f=first?frame(r.s+(rear?-.3:.3),r.lane,1.65):frame(r.s-dist,r.lane*.80,height);
 let look=frame(r.s+(rear?-17:camMode===1?17:13),r.lane*.85,first?1.65:1.25);
 let uv=V(0,1,0).applyQuaternion(frame(r.s).q);
 if(!camReady){camPos.copy(f.p);camUp.copy(uv);camReady=true}
 else {camPos.lerp(f.p,1-Math.exp(-dt*10));camUp.lerp(uv,1-Math.exp(-dt*12)).normalize()}
 // Keep the chase camera in the road's local frame through the loop.
 camera.position.copy(camPos);camera.up.copy(camUp);camera.lookAt(look.p);
 let fov=r.boosting?76:63;
 camera.fov=mix(camera.fov,fov,1-Math.exp(-dt*4));camera.updateProjectionMatrix();
}
function cameraGarage(t){
 let mobile=innerWidth<700,a=Math.sin(t*.28)*.17;
 camera.position.set(4.8+Math.sin(a)*3,2.75,5.9+Math.cos(a)*.15);
 camera.up.set(0,1,0);
 camera.lookAt(mobile?V(0,.1,0):V(-1.25,1.08,.82));
 camera.fov=mobile?49:42;camera.updateProjectionMatrix();
 let u=garage.bike.userData;
 u.exhaust.scale.z=.3;
 u.wheels.forEach(w=>w.rotation.x=previewTime>0?t*8:0);
 u.arms.forEach((a,i)=>{let side=i?1:-1,open=previewTime>0&&u.preview==='saw';a.rotation.y=side*(open?0:1.35);a.userData.disc.rotation.x=t*24;a.userData.disc.scale.setScalar(open?1:.65)});
}
const previewFx=new T.Group();garage.scene.add(previewFx);
const previewShot=mesh(previewFx,new T.OctahedronGeometry(1),C.lime,V(),V(.06,.06,.42),'glow');
const previewBlast=mesh(previewFx,new T.IcosahedronGeometry(1,1),C.lime,V(),V(.3,.3,.3),'glow');
const previewLinks=[];
for(let i=0;i<22;i++)previewLinks.push(mesh(previewFx,new T.TorusGeometry(.085,.025,4,8),C.cyan,V(),null,'glow'));
function renderPreview(){
 let on=previewTime>0,type=garage.bike.userData.preview;
 previewFx.visible=on&&type!=='saw';if(!previewFx.visible)return;
 previewShot.visible=type==='fire'||type==='tow';
 previewBlast.visible=type==='blast';
 if(previewBlast.visible){previewBlast.position.set(0,.7,-1.5-(1-previewTime)*2);previewBlast.scale.setScalar(.3+(1-previewTime)*.6)}
 let dist=(1-previewTime)*6;
 previewShot.position.set(0,1.25,1.25+dist);
 previewLinks.forEach((o,i)=>{
  o.visible=type==='tow'&&i/22<1-previewTime;
  o.position.set(0,1.25-Math.sin(i/22*Math.PI)*.12,1.25+dist*i/22);
  o.rotation.y=i%2?Math.PI/2:0;
 });
}
function storedBest(){
 try{return JSON.parse(localStorage.getItem('panko-race-best-'+lapCount)||'null')}catch(e){return null}
}
function saveBest(r){
 let old=storedBest(),best={time:r.finish,lap:r.bestLap,bike:bikes[r.bi].name};
 if(!old||best.time<old.time){
  try{localStorage.setItem('panko-race-best-'+lapCount,JSON.stringify(best))}catch(e){}
  return true;
 }return false;
}
function dialog(title,body,buttons){
 $('overlay').classList.remove('elimination');
 $('dialogTitle').textContent=title;$('dialogBody').innerHTML=body;
 $('dialogButtons').replaceChildren();
 for(let [name,fn] of buttons){
  let b=document.createElement('button');b.textContent=name;b.onclick=()=>{audio.unlock();fn()};$('dialogButtons').append(b);
 }
 $('overlay').classList.remove('hidden');
}
function resume(){
 mode=pausedFrom;$('overlay').classList.add('hidden');accum=0;keys.clear();actions.clear();
}
function pause(){
 if(mode==='pause'){resume();return}
 if(mode!=='race'&&mode!=='countdown')return;
 pausedFrom=mode;mode='pause';keys.clear();actions.clear();
 dialog('Paused','<p>Race clock stopped. Press Z to cycle cameras, or use the button below.</p>',[
  ['RESUME',resume],['CAMERA',()=>{camMode=(camMode+1)%3;camReady=false}],['RESTART',()=>resetRace(tour)],['GARAGE',showGarage]
 ]);
}
function results(){
 mode='results';keys.clear();actions.clear();$('countdown').textContent='';
 let order=racers.slice().sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||
  (a.eliminated?b.eliminatedAt-a.eliminatedAt:a.finish-b.finish)),r=racers[0],fresh=!tour&&!r.eliminated&&saveBest(r),best=storedBest();
 let rows=order.map((o,i)=>'<div class="resultRow '+(o.id===0?'mine':'')+'"><b>'+String(i+1).padStart(2,'0')+' '+o.info.name.toUpperCase()+'</b><span>'+(o.eliminated?'OUT':timeStr(o.finish))+'</span></div>').join('');
 let body=(fresh?'<p class="record">PERSONAL BEST</p>':'')+
  '<div class="resultRows">'+rows+'</div><p>Best lap '+timeStr(r.bestLap)+' · Hooks '+r.hooks+' · Knockouts '+r.knockouts+'</p>'+
  (best&&!tour?'<p>Saved best '+timeStr(best.time)+' · '+best.bike+'</p>':'');
 dialog(tour?'Tour complete':'Race results',body,[['REPLAY',()=>resetRace(tour)],['GARAGE',showGarage]]);
}
function eliminationScreen(){
 mode='eliminated';keys.clear();actions.clear();$('countdown').textContent='';
 let r=racers[0];
 dialog('Eliminated','<p>Eliminated by <b>'+r.eliminatedBy+'</b>. Restart to enter a new race with a fresh track order.</p>',
  [['RESTART RACE',()=>resetRace(false)],['GARAGE',showGarage]]);
 $('overlay').classList.add('elimination');
 let photo=$('creatorPhoto').cloneNode();photo.removeAttribute('id');photo.hidden=false;photo.className='eliminationPhoto';
 $('dialogBody').prepend(photo);
}
function setupRace(){
 mode='setup';
 dialog('Race setup','<p>Choose how many laps to race. Each lap uses a randomly selected course layout.</p><label class="lapLabel" for="lapInput">LAPS</label><input id="lapInput" type="number" min="1" max="99" step="1" value="'+(lapCount||3)+'" required>',
  [['START RACE',confirmRace],['CANCEL',closeGarageDialog]]);
 $('lapInput').focus();$('lapInput').select();
}
function confirmRace(){
 let input=$('lapInput');if(!input||!input.reportValidity())return;
 resetRace(false,false,Number(input.value));
}
function closeGarageDialog(){mode='garage';$('overlay').classList.add('hidden')}
function about(){
 mode='help';
 dialog('Dipanko Misra','<p><b>Creator of Panko Race</b></p><p>Dipanko is an Electronics and Communication Engineering undergraduate at Techno India University (2023–2027, expected), focused on full-stack development and interactive experiences.</p><p>His work spans React, TypeScript, JavaScript, Node.js, Express, SQL, MongoDB, Three.js and browser game development. He has also studied Java, data structures and algorithms.</p><p>Projects include Misra Performance Gym, Panko Roadways, Dune Circuit and 3D Stack Game. Coursework includes full-stack web development and Java with data structures and algorithms.</p>',
  [['CLOSE',closeGarageDialog],['LICENSES',credits]]);
}
function toggleSound(){audio.toggle();updateGarage()}
function fullscreen(){
 try{
  let p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  if(p&&p.catch)p.catch(()=>{});
 }catch(e){}
}
function help(){
 mode='help';
 dialog('Controls','<p>Automatic throttle. A / D or arrows steer. Q / E airbrake. S brakes. Shift boosts. Space or click fires. X casts or releases tow. C deploys saws. B drops an energy charge. Z cycles cameras. Hold V for rear view. Esc / P pauses. R restarts. G returns to the garage. M toggles sound. F toggles fullscreen.</p><p>On a gamepad, steer with the left stick. Right trigger fires, left trigger brakes, A boosts, B tows, X deploys saws, Y drops a charge, and Start pauses. Bumpers airbrake.</p><p>Touch controls appear on touch devices. Release tow while the meter is green for a stronger launch. Shield depletion eliminates a rider.</p>',[['CLOSE',closeGarageDialog],['LICENSES',credits]]);
}
function credits(){
 mode='help';
 dialog('Licenses','<p>Created by <b>Dipanko Misra</b>. Panko Race uses procedural models, tracks, textures, effects and sound.</p><p>Three.js r160 · MIT License. Barlow Condensed by Jeremy Tribby · SIL Open Font License 1.1. Full licenses are embedded in this file.</p>',[['CLOSE',closeGarageDialog],['CONTROLS',help]]);
 let details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
 summary.textContent='Read licenses';pre.textContent=$('third-party-licenses')?.textContent||'';
 details.append(summary,pre);$('dialogBody').append(details);
}
$('start').onclick=()=>{audio.unlock();setupRace()};
$('tour').onclick=()=>{audio.unlock();resetRace(true)};
$('prev').onclick=()=>{audio.unlock();selectBike(-1)};
$('next').onclick=()=>{audio.unlock();selectBike(1)};
$('testFire').onclick=()=>{audio.unlock();preview('fire')};
$('testHook').onclick=()=>{audio.unlock();preview('tow')};
$('testSaw').onclick=()=>{audio.unlock();preview('saw')};
$('testBlast').onclick=()=>{audio.unlock();preview('blast')};
$('sound').onclick=()=>{audio.unlock();toggleSound()};
$('pauseBtn').onclick=pause;
$('helpBtn').onclick=help;
$('creditBtn').onclick=credits;
$('aboutBtn').onclick=about;
const prevent=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight']);
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement){
  if(e.code==='Enter'){e.preventDefault();confirmRace()}
  else if(e.code==='Escape'){e.preventDefault();closeGarageDialog()}
  return;
 }
 if(prevent.has(e.code))e.preventDefault();
 audio.unlock();
 if(e.repeat){keys.add(e.code);return}
 keys.add(e.code);actions.add(e.code);
 if(e.code==='KeyM'){toggleSound();return}
 if(e.code==='KeyF'){fullscreen();return}
 if(mode==='garage'){
  if(e.code==='KeyA'||e.code==='ArrowLeft')selectBike(-1);
  if(e.code==='KeyD'||e.code==='ArrowRight')selectBike(1);
  if(e.code==='Enter'){e.preventDefault();setupRace()}
 }else if(mode==='race'||mode==='countdown'){
  if(e.code==='Escape'||e.code==='KeyP')pause();
  else if(e.code==='KeyR')resetRace(tour);
  else if(e.code==='KeyZ'){camMode=(camMode+1)%3;camReady=false}
 }else if(mode==='pause'){
  if(e.code==='Escape'||e.code==='KeyP')resume();
  else if(e.code==='KeyR')resetRace(tour);
  else if(e.code==='KeyG')showGarage();
 }else if(mode==='results'){
  if(e.code==='Enter'||e.code==='KeyR')resetRace(tour);
  else if(e.code==='KeyG')showGarage();
 }else if(mode==='eliminated'){
  if(e.code==='Enter'||e.code==='KeyR')resetRace(false);else if(e.code==='KeyG')showGarage();
 }else if((mode==='help'||mode==='setup')&&e.code==='Escape'){closeGarageDialog()}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();actions.clear();if(mode==='race'||mode==='countdown')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(mode==='race'||mode==='countdown'))pause()});
let mouseFire=false,mouseAim=0,padPrevious=[];
$('world').addEventListener('pointerdown',e=>{
 if(mode==='race'&&e.pointerType==='mouse'&&e.button===0){mouseFire=true;keys.add('Space');aimMouse(e);audio.unlock()}
});
function aimMouse(e){
 mouseAim=clamp((e.clientX/innerWidth-.5)*2,-1,1);
 let el=$('reticle');el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';el.classList.remove('hidden');
}
addEventListener('pointermove',e=>{if(mouseFire)aimMouse(e)});
addEventListener('pointerup',()=>{if(mouseFire){mouseFire=false;keys.delete('Space');$('reticle').classList.add('hidden')}});
function pollGamepad(){
 let padsList=[];
 try{padsList=navigator.getGamepads?Array.from(navigator.getGamepads()):[]}catch(e){}
 let g=padsList.find(p=>p&&p.connected);
 padKeys.clear();padSteer=0;
 if(!g){padPrevious=[];return}
 let down=g.buttons.map(b=>b.pressed||b.value>.55),edge=i=>down[i]&&!padPrevious[i];
 if(down[7])padKeys.add('Space');if(down[6])padKeys.add('KeyS');
 if(down[0])padKeys.add('ShiftLeft');if(down[4])padKeys.add('KeyQ');if(down[5])padKeys.add('KeyE');
 let x=g.axes[0]||0;padSteer=Math.abs(x)>.14?Math.sign(x)*(Math.abs(x)-.14)/.86:0;
 if(down[14])padKeys.add('ArrowLeft');if(down[15])padKeys.add('ArrowRight');
 if(down.some((v,i)=>v&&!padPrevious[i]))audio.unlock();
 if(mode==='garage'){
  if(edge(14)||edge(4))selectBike(-1);if(edge(15)||edge(5))selectBike(1);
  if(edge(0)||edge(9))setupRace();
 }else if(mode==='race'||mode==='countdown'){
  if(edge(1))actions.add('KeyX');if(edge(2))actions.add('KeyC');if(edge(3))actions.add('KeyB');if(edge(9))pause();
 }else if(mode==='pause'){
  if(edge(9)||edge(0))resume();else if(edge(1))showGarage();
 }else if(mode==='results'||mode==='eliminated'){
  if(edge(0))resetRace(tour);else if(edge(1))showGarage();
 }else if(mode==='setup'){
  if(edge(0))confirmRace();else if(edge(1))closeGarageDialog();
 }
 padPrevious=down;
}
let touches=new Map();
for(let b of document.querySelectorAll('[data-key]')){
 const key=b.dataset.key;
 b.addEventListener('pointerdown',e=>{
  e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,key);keys.add(key);actions.add(key);b.classList.add('active');audio.unlock();
 });
 const end=e=>{
  touches.delete(e.pointerId);if(![...touches.values()].includes(key)){keys.delete(key);b.classList.remove('active')}
 };
 b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);b.addEventListener('lostpointercapture',end);
}
function loop(now){
 requestAnimationFrame(loop);
 pollGamepad();
 let realDt=clamp((now-(loop.last||now))/1000,0,.5),dt=Math.min(realDt,.10);loop.last=now;
 loop.avg=(loop.avg||realDt)*.96+realDt*.04;
 if(loop.avg>.045&&quality>.75&&(!loop.adjust||now-loop.adjust>3500)){
  quality=Math.max(.75,quality*.82);loop.adjust=now;resize();
 }
 let rearNow=isDown('KeyV');if(rearNow!==rear)camReady=false;rear=rearNow;
 let t=now/1000;water.uniforms.time.value=t;
 previewTime=Math.max(0,previewTime-dt);
 if(mode==='garage'||mode==='help'||mode==='setup'){
  cameraGarage(t);renderPreview();renderer.render(garage.scene,camera);
  audio.update(0,false,true,selected,[]);
 }else if(racers.length){
  if(mode==='countdown'){
   count-=realDt;$('countdown').textContent=count>2.2?'3':count>1.2?'2':count>.2?'1':'GO';
   if(count<=0){mode='race';$('countdown').textContent='';audio.play('pad')}
  }
  if(mode==='race'){
   accum+=realDt;
   while(accum>=DT){
    let done=step(DT);accum-=DT;
    if(racers[0].eliminated){eliminationScreen();accum=0;break}
    if(done){results();accum=0;break}
   }
  }
  if(mode!=='pause'){
   updateVisuals();updateFx(dt);cameraRace(dt);
   if(Math.floor(t*12)!==loop.hudTick){loop.hudTick=Math.floor(t*12);updateHud()}
   if(toastTime>0){toastTime-=dt;$('toast').style.opacity=Math.min(1,toastTime*3)}
  }
  let r=racers[0],near=racers.slice(1).map(o=>({dist:Math.abs(o.s-r.s),lane:o.lane-r.lane,speed:o.speed})).sort((a,b)=>a.dist-b.dist);
  audio.update(r.speed,r.boosting,mode!=='race',selected,near);
  renderer.render(world,camera);
 }
}
updateGarage();requestAnimationFrame(loop);
// Opt-in test entry point for repeatable, accelerated full-race checks.
if(location.hash==='#test'){
 window.PankoTest={
  run(bike=0,driver='skilled'){
   if(mode!=='garage')throw Error('Run tests from the garage');
   testing=driver;selected=clamp(bike,0,5);resetRace(false,true,3);
   let n=0;
   while(n++<40000&& !step(DT)){}
   let p=racers[0],result={bike:bikes[selected].name,driver,seconds:p.finish,
    eliminated:p.eliminated,eliminatedBy:p.eliminatedBy,progress:p.s,route:routePlan.slice(),
    rank:racers.slice().sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s).indexOf(p)+1,
    gap:p.finish===null?null:p.finish-Math.min(...racers.map(r=>r.finish??Infinity)),...metrics};
   testing=null;showGarage();return result;
  },
  mechanics(){
   if(mode!=='garage')throw Error('Run tests from the garage');
   testing='skilled';resetRace(false,true);
   let p=racers[0],checks={};p.speed=125;
   castTow(p);checks.tow=!!p.tow;
   if(p.tow){p.tow.age=.15+1.3*.7;castTow(p)}
   checks.perfect=metrics.perfect>0&&p.shield===100;
   p.towCd=0;p.s=0;racers[1].s=-30;racers.slice(2).forEach(r=>r.s=-100);
   castTow(racers[1]);checks.incoming=p.incoming===racers[1];
   if(p.incoming){deploySaw(p);checks.cut=!p.incoming}else checks.cut=false;
   checks.sawCooldown=p.saw>0&&p.sawCd>2.9;
   let chain=hazards.find(h=>h.type==='chain');
   p.s=chain.s;p.lane=chain.side*4;p.lastHit='';p.saw=.5;
   checkHazards(p,p.s-1);checks.chainCut=hazardState(chain,0).cut;
   let magnet=hazards.find(h=>h.type==='magnet');
   p.s=magnet.s;p.speed=125;p.boosting=false;p.tow=null;p.lastHit='';
   checkHazards(p,p.s-1);checks.magnet=p.speed<125;
   let cell=hazards.find(h=>h.type==='cell');p.shield=50;p.heat=50;
   Object.assign(shots[0],{life:1,owner:p,prev:cell.s-2,s:cell.s-2,lane:cell.side*4,lv:0,speed:480,damage:1,col:C.cyan});
   racers.slice(1).forEach(r=>r.s=-1000);p.s=-1000;
   updateShots(DT);checks.cell= p.shield===66&&p.heat===25;
   p.s=0;p.heat=99.8;p.overheat=0;updateRacer(p,DT);checks.overheat=p.overheat>0;
   p.s=100;p.lane=0;racers[1].s=96;racers[1].lane=0;
   deployCharge(p);let charge=charges.find(c=>c.active&&c.owner===p);charge.age=.2;
   updateCharges(DT);checks.charge=racers[1].shield<100;
   hit(p,200,racers[1]);checks.elimination=p.eliminated&&p.eliminatedBy===racers[1].info.name;
   testing=null;showGarage();return checks;
  },
  seek(section){
   if(mode==='garage'||mode==='pause'||mode==='results')throw Error('Start a race first');
   let pos=section==='loop'?baseToS(loopU)+Math.PI*loopR:
    section==='tunnel'?baseToS(.50):section==='jump'?jumps[0]-30:0;
   racers[0].s=pos;racers[0].speed=125;racers[0].lane=0;camReady=false;
   mode='race';count=0;$('countdown').textContent='';return pos;
  },
  state(){return {mode,lane:racers[0]?.lane??0,speed:racers[0]?.speed??0,laps:lapCount,route:routePlan.slice()}},
  eliminate(){
   if(mode!=='race'&&mode!=='countdown')throw Error('Start a race first');
   mode='race';
   hit(racers[0],1000,racers[1]);eliminationScreen();return true;
  },
  courses(){
   let lengths=courseSamples.map(a=>a.reduce((n,p,i)=>n+p.p.distanceTo(a[(i+1)%N].p),0));
   let plan=makeRoutePlan(15);
   return {lengths,unique:new Set(lengths.map(x=>Math.round(x))).size,
    noRepeats:plan.every((x,i)=>i===0||x!==plan[i-1]),plan};
  },
  finish(){
   if(mode!=='race')throw Error('Start a race first');
   shots.forEach(s=>s.life=0);charges.forEach(c=>c.active=false);
   for(let i=0;i<racers.length;i++){racers[i].s=(tour?L:totalDistance)-2-i*.5;racers[i].speed=125;racers[i].tow=null;racers[i].eliminated=false;racers[i].protected=1000}
   for(let i=0;i<20;i++)if(step(DT)){results();return true}
   return false;
  }
 };
}
})();
