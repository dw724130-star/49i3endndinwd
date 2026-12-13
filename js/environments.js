import * as T from 'three';
import {wind,ocean,roadSurface,skyMaterial} from './shaders.js?v=2';
export const names=['Alpine Forest & Mountain Pass','Sunset Tropical Beach Coast','Downtown Neon Metropolis','Red Rock Desert Canyon'];
export const pads=[.09,.28,.49,.68,.86];
const V=T.Vector3,C=T.Color,TAU=Math.PI*2;
const palettes=[
 [0x3686dc,0xffefd2,0xadc9dd,0xffe2ba,0x639048],
 [0x905fd0,0xffba76,0xffc395,0xffad69,0xffce81],
 [0x070a26,0x633689,0x331d60,0x77baff,0x17182e],
 [0x5085bd,0xffca85,0xeaa477,0xffcb85,0xcd7842]
];

function texture(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 draw(canvas.getContext('2d'));
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;return map
}
function canopy(){
 // Offset branch tips form an irregular scalloped skirt on each tier.
 const points=[];
 function tip(i){
  const a=i*Math.PI/9,r=i%2?.72:1;
  return [Math.cos(a)*r,i%2?-.29:-.5,Math.sin(a)*r]
 }
 for(let i=0;i<18;i++){
  const a=tip(i),b=tip(i+1);
  points.push(...b,...a,0,.56,0,...a,...b,0,-.22,0)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();return g
}
function frond(){
 const pos=[],ix=[];
 for(let i=0;i<=10;i++){
  const t=i/10,w=.015+.14*Math.sin(Math.PI*t)*(i%2?.8:1);
  for(const side of [-1,0,1])pos.push(side*w,.48*Math.sin(t*2.95)-.34*t-Math.abs(side)*w*.5,t);
  if(i)for(let j=0;j<2;j++){const k=i*3+j;ix.push(k-3,k,k-2,k-2,k,k+1)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();return g
}
export function buildTrack(id,q,tier=2){
 const scene=new T.Scene(),forest=id===0,beach=id===1,night=id===2,desert=id===3;
 const clock={value:0},[blue,glow,haze,sunlight,soil]=palettes[id];
 let seed=844+id;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const nodes=Array.from({length:32},(_,i)=>{
  const a=i*TAU/32;
  const r=[268+49*Math.sin(3*a)+23*Math.cos(6*a)+13*Math.sin(8*a),
   228+4*Math.sin(5*a)+3*Math.cos(8*a),
   260+33*Math.cos(4*a)+17*Math.sin(8*a),
   305+52*Math.cos(3*a)+27*Math.sin(5*a)][id];
  const y=[15*Math.sin(3*a)+5*Math.cos(5*a),1.9+1.36*Math.sin(3*a),
   4*Math.cos(4*a)+2*Math.sin(6*a),9*Math.cos(3*a)+4*Math.sin(6*a)][id];
  return new V(r*Math.cos(a),y,r*Math.sin(a))
 });
 const curve=new T.CatmullRomCurve3(nodes,true);curve.arcLengthDivisions=4096;
 const length=curve.getLength(),N=Math.ceil(length/1.7);
 // Cache the evenly spaced centre line, slope and bank for the race loop.
 const samples=curve.getSpacedPoints(N);samples.pop();
 const point=i=>samples[(i%N+N)%N];
 const tangent=samples.map((_,i)=>point(i+1).clone().sub(point(i-1)).normalize());
 const turns=tangent.map((f,i)=>{
  const b=tangent[(i+9)%N];return b.x*f.z-f.x*b.z
 });
 function frame(s){
  const a=T.MathUtils.euclideanModulo(s/length,1)*N,i=Math.floor(a)%N,j=(i+1)%N,t=a-Math.floor(a);
  const p=point(i).clone().lerp(point(j),t),f=tangent[i].clone().lerp(tangent[j],t).normalize();
  const bend=T.MathUtils.lerp(turns[i],turns[j],t);
  const bank=T.MathUtils.clamp(bend*.51,-.155,.155);
  const side=new V(-f.z,0,f.x).normalize().applyAxisAngle(f,-bank);
  const up=side.clone().cross(f).normalize();
  return {p,f,side,up,bend,bank,at:(x,y=0)=>p.clone().addScaledVector(side,x).addScaledVector(up,y)}
 }
 const rows=Array.from({length:N+1},(_,i)=>frame(i*length/N));
 const sun=rows[0].f.clone().addScaledVector(rows[0].side,.36).setY(beach?.14:.47).normalize();
 scene.fog=new T.FogExp2(haze,[.0024,.003,.006,.0031][id]);
 const top=new C(blue),bottom=new C(glow);
 const sphere=new T.SphereGeometry(1100,48,40);
 const colors=[];
 for(let i=0;i<sphere.attributes.position.count;i++){
  const h=sphere.attributes.position.getY(i)/1100;
  colors.push(...bottom.clone().lerp(top,T.MathUtils.smoothstep(h,-.04,.59)).toArray())
 }
 sphere.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const dome=new T.Mesh(sphere,tier===4?skyMaterial(top,bottom,sun,night,clock):new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false,fog:false}));
 scene.add(dome);
 if(tier!==4&&!night){
  const disc=new T.Mesh(new T.SphereGeometry(beach?36:19,24,16),new T.MeshBasicMaterial({color:new C(5,3,1),fog:false}));
  disc.position.copy(sun).multiplyScalar(900);dome.add(disc)
 }
 if(tier>=2){
  const env=texture(256,128,ctx=>{
   const gradient=ctx.createLinearGradient(0,0,0,128);
   [blue,glow,soil,0x18202a].forEach((color,i)=>gradient.addColorStop([0,.48,.55,1][i],'#'+new C(color).getHexString()));
   ctx.fillStyle=gradient;ctx.fillRect(0,0,256,128);
   for(let i=0;i<20;i++){
    ctx.fillStyle=night?(i%2?'#fd31d5':'#2efaff'):'#fff4df';ctx.fillRect(i*13,36+i%5*3,night?4:2,24)
   }
  });
  env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=night?.42:.34
 }
 const light=new T.DirectionalLight(sunlight,night?1.1:2.85);
 light.castShadow=true;
 Object.assign(light.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:135});
 light.shadow.mapSize.setScalar([512,1024,2048][q]);light.shadow.normalBias=.028;
 const fill=new T.DirectionalLight(night?0xfb54ff:0xffefda,night?1:1.46);
 fill.position.copy(rows[0].f).multiplyScalar(-1).addScaledVector(rows[0].side,-1).setY(.7);
 scene.add(light,light.target,fill,new T.HemisphereLight(night?0x91a5ff:0xdfedff,soil,night?1.25:1.58));

 function mesh(pos,mat,idx,col,uv){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(idx)g.setIndex(idx);
  if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m
 }
 if(forest){
  const positions=[],tints=[];
  function peak(i,j){
   const a=i*TAU/240,r=510-j*11+10*Math.sin(i*11+j);
   const y=-58+j*(18+7*Math.sin(9*a)+4*Math.cos(17*a)+2*Math.sin(i*4))+8*Math.sin(i+j*9);
   return new V(r*Math.cos(a),y,r*Math.sin(a))
  }
  for(let i=0;i<240;i++)for(let j=0;j<7;j++){
   const a=peak(i,j),b=peak(i+1,j),c=peak(i,j+1),d=peak(i+1,j+1);
   for(const p of [a,b,c,c,b,d]){
    positions.push(...p.toArray());tints.push(...new C(p.y>56+14*Math.sin(p.z)?0xf6fdff:0x586e84).toArray())
   }
  }
  mesh(positions,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}),null,tints)
 }
 if(beach){
  // Match foam distance to the beach edge along the entire spline.
  const pos=[],uv=[],idx=[],rings=46;
  for(let i=0;i<=N;i++){
   const r=rows[i],edge=r.at(-32.6),dir=new V(edge.x,0,edge.z).normalize();
   for(let j=0;j<=rings;j++){
    const depth=j<40?j*1.45-10:48+(j-40)**2*21;
    const p=edge.clone().addScaledVector(dir,depth);
    pos.push(p.x,-2,p.z);uv.push(depth,i);
    if(i&&j){
     const k=i*(rings+1)+j;
     idx.push(k-rings-2,k-rings-1,k,k-rings-2,k,k-1)
    }
   }
  }
  mesh(pos,ocean(clock,tier),idx,null,uv)
 }
 // Vertex pairs follow the bank at both edges, including lane markings.
 function strip(x1,x2,h1,h2,color,show=()=>true,props={}){
  const pos=[],idx=[],uv=[];
  rows.forEach((r,i)=>{
   for(const [x,h] of [[x1,h1],[x2,h2]]){
    const p=r.at(x,typeof h==='function'?h(i):h);
    if(Math.abs(x)>10){
     if(beach&&x<0)p.y=Math.abs(x)>23?-2.65:-.36;
     else p.y=r.p.y+(typeof h==='function'?h(i):h)
    }
    pos.push(...p.toArray());uv.push(x,i*length/N)
   }
   const k=i*2;if(i<N&&show(i))idx.push(k,k+1,k+2,k+1,k+3,k+2)
  });
  return mesh(pos,new T.MeshStandardMaterial({color,side:T.DoubleSide,...props}),idx,null,uv)
 }
 const road=strip(-7,7,0,0,night?0x272940:0x464955,undefined,{roughness:night?.28:.74,metalness:night?.48:.08});
 if(tier>=3)roadSurface(road.material);
 for(const sign of [-1,1]){
  strip(sign*6.12,sign*6.24,.026,.026,0xfffcea);
  strip(sign*(night?2.22:.065),sign*(night?2.36:.16),.023,.023,night?0xf9ffff:0xffc547,i=>i%6<3);
  strip(sign*7,sign*9,0,-.13,night?0x39364b:soil);
  strip(sign*9,sign*19,-.13,forest?i=>2*Math.sin(i*.05):-.3,soil);
  strip(sign*19,sign*38,forest?i=>2*Math.sin(i*.05):-.3,beach&&sign>0?3:-3,soil);
  if(!beach||sign>0)strip(sign*38,sign*95,beach?3:-3,-19,soil);
  for(let k=0;k<2;k++)strip(sign*6.32,sign*7,.035,.1,k?0xef272b:0xfff9ed,i=>Math.abs(turns[i])>.046&&i%2===k);
  strip(sign*7.35,sign*7.35,.43,.8,forest?0x925028:night?0x555774:0xe4d8c3);
  if(night)strip(sign*7.32,sign*7.32,.78,.89,0x222222,undefined,{emissive:new C(sign>0?0xff05ad:0x00caff).multiplyScalar(3)})
 }
 const batches=new Map(),dummy=new T.Object3D();
 function inst(type,color,p,size,yaw=0,pitch=0,roll=0){
  if(!batches.has(type))batches.set(type,[]);
  dummy.position.copy(p);dummy.scale.set(...size);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.updateMatrix();
  batches.get(type).push([dummy.matrix.clone(),new C(color)])
 }
 function tree(p,h,redwood){
  p.y-=3;
  const width=h*(redwood?.046:.035);
  inst('bark',redwood?0xc47a51:0x99633e,p.clone().add(new V(0,h*.48,0)),[width,h,width]);
  for(let j=0;j<5;j++){
   const w=h*(.24-.032*j)*(redwood?.72:1);
   inst('pine',[0x15412d,0x215736,0x286b3e,0x377e41,0x568e44][j],p.clone().add(new V(0,h*(.46+.132*j),0)),[w,h*.39,w],j*.96+rnd())
  }
 }
 function palm(p,h,yaw){
  const head=p.clone();head.y-=1;
  for(let j=0;j<6;j++){
   const a=.08*j,dir=new V(Math.sin(yaw)*Math.sin(a),Math.cos(a),Math.cos(yaw)*Math.sin(a)).multiplyScalar(h/6);
   const w=.3-j*.027;
   inst('bark',0xe4a565,head.clone().addScaledVector(dir,.5),[w,h/6+.14,w],yaw,a);
   head.add(dir)
  }
  for(let j=0;j<11;j++)inst('leaf',j%2?0x459437:0x186939,head,[4,3,3+rnd()*2],j*2.4,j%3*.22-.35);
  for(let j=0;j<3;j++)inst('rock',0x88542c,head.clone().add(new V(Math.sin(j*2)*.3,-.26,Math.cos(j*2)*.3)),[.26,.36,.26])
 }
 function tower(p,h,yaw){
  const w=8+6*rnd();p.y-=9;
  inst('windows',rnd()>.5?0xa4eaff:0xd9acff,p.clone().add(new V(0,h/2,0)),[w,h,w],yaw);
  for(let j=0;j<3;j++)inst('box',0x2e3157,p.clone().add(new V(0,h+j*1.4,0)),[w*(1-j*.29),1.6,w*(1-j*.29)],yaw);
  inst('pole',0x56658a,p.clone().add(new V(0,h+6,0)),[.17,10,.17]);
  inst('glow',0xff2962,p.clone().add(new V(0,h+11,0)),[.36,.62,.36])
 }
 for(let i=0;i<N;i++){
  const row=rows[i],u=i/N,yaw=Math.atan2(row.f.x,row.f.z),slope=-Math.asin(row.f.y);
  const local=(type,color,x,h,size,turn=0)=>inst(type,color,row.at(x,h),size,yaw+turn,slope,-row.bank);
  const tunnel=forest&&((u>.205&&u<.252)||(u>.61&&u<.668));
  for(const s of [-1,1]){
   if(i%3===0)local('box',forest?0x522f20:0x707688,s*7.39,.4,[.21,1,.23]);
   if(i%6===0)local('glow',0xff7e14,s*7.39,.88,[.18,.12,.14]);
   if(forest){
    if(tunnel){
     local('box',0x5c626a,s*8.7,2.85,[2,6.5,2.36]);
     local('box',0x858883,s*6.84,6.1,[3.6,1.65,2.4]);
     if(i%3!==0)local('glow',0xffde80,s*5.8,5.24,[.25,.13,1.65]);
     if(s===1&&i%4<3)local('box',0x777d83,0,6.99,[15,1.1,2.4])
    }else{
     if(i%4===0)inst('rock',0x747771,row.at(s*(11+rnd()*5),-.57),[1+rnd(),1+rnd()*3,1.7],yaw);
     if(s===1&&i<56)continue;
     if(s===1&&i<107){
      if(i%5===0)tree(row.at(16+rnd()*11,-3),6+4*rnd(),false);
      continue
     }
     if(rnd()<[.4,.68,.94][q])tree(row.at(s*(11+rnd()*16),-1),9+rnd()*11,false);
     if(i%[6,4,3][q]===0)tree(row.at(s*(24+rnd()*12),-3),23+rnd()*10,true)
    }
   }
   if(beach){
    if(i%(s===-1?15:8)===0)palm(row.at(s*(11+3*rnd()),-1),8+5*rnd(),yaw-s*1.57);
    if(s===-1&&i%123===28){
     for(let j=0;j<38;j++){
      const plank=row.at(-14-j);plank.y=.34;
      inst('box',j%2?0xb76b38:0xd2894d,plank,[.99,.35,4.6],yaw)
     }
     for(let j=0;j<8;j++)for(const k of [-1,1])inst('bark',0x905834,row.at(-14-j*5).addScaledVector(row.f,k*2).setY(-2.65),[.22,7,.22])
    }
   }
   if(night){
    if(i%10===0)tower(row.at(s*21,-1),29+52*rnd(),yaw);
    if(i%16===0)tower(row.at(s*43,-3),65+68*rnd(),yaw+.18);
    if(i%12===0){
     local('pole',0x697391,s*8.35,3,[.088,6.2,.088]);
     local('box',0xa7b5d4,s*7.16,6,[2.56,.11,.15]);
     local('glow',0xb2f9ff,s*6.1,5.87,[1.47,.16,.39])
    }
    if(i%35===0){
     local('box',0x231446,s*12.7,5,[7.8,4,.39],s*.56);
     local('sign',0xffffff,s*12.7,5,[7.55,3.81,.43],s*.56)
    }
    if(u>.23&&u<.48){
     local('box',0x464258,s*3,9,[5.95,.7,2.44]);
     local('glow',0x36eaff,s*5.96,9,[.12,.21,2.44]);
     if(i%8===0)local('box',0x444460,s*8.15,4.6,[1,9,1.4]);
     if(i%8===0)local('box',0x60627c,s*6.2,8.47,[5.1,.62,1.32])
    }
   }
   if(desert){
    if(i%6===0&&(s<0||i>30)){
     const h=11+26*rnd(),x=s*(21+8*rnd());
     for(let j=0;j<6;j++){
      const w=(12-j*1.25)*(.86+.18*rnd());
      inst('mesa',[0xa7492a,0xc05a37,0x943826,0xdc7441,0xb9502b,0xeb8b4c][j],row.at(x,h*(j-.42)/6),[w,h/5,w],yaw)
     }
    }
    if(i%9===0){
     const x=s*(9.5+rnd()*3),green=0x4d773a;
     local('pole',green,x,1.36,[.19,3.68,.19]);
     for(const k of [-1,1]){
      local('box',green,x+k*.32,1.2+k*.28,[.72,.23,.21]);
      local('pole',green,x+k*.6,1.72+k*.28,[.115,1.15,.115])
     }
    }
    if(i%182===55)for(let j=0;j<=7;j++){
     const a=j*Math.PI/14;
     local('rock',j%2?0xbb5834:0xca663b,s*11.6*Math.cos(a),11*Math.sin(a),[3.1,3.16,3.56])
    }
   }
  }
  if(i%207===79||i===N-2){
   for(const s of [-1,1])local('box',0x333c48,s*7.96,3.6,[.41,7.6,.52]);
   local('box',0x152330,0,7.31,[16.4,1.56,.65]);
   local('sign',0xffffff,0,7.32,[7,1.44,.71]);
   for(const s of [-1,1])local('glow',0xd1ff36,s*5.81,7.31,[3.72,.25,.74])
  }
 }
 for(const u of pads)for(let k=0;k<6;k++)for(const s of [-1,1]){
  const r=frame(length*u+k*1.6);
  inst('glow',0x15eeff,r.at(s*.99,.074),[2.27,.065,.47],Math.atan2(r.f.x,r.f.z)+s*.42,-Math.asin(r.f.y),-r.bank)
 }
 for(let i=-7;i<7;i++)for(let j=0;j<2;j++){
  const r=frame(length-3+j);
  inst('box',(i+j)%2?0xffffff:0x121522,r.at(i+.5,.05),[1,.04,1],Math.atan2(r.f.x,r.f.z),-Math.asin(r.f.y),-r.bank)
 }
 for(const [key,list] of batches){
  let geo,mat;
  if(key==='pine')geo=canopy();
  else if(key==='leaf')geo=frond();
  else if(key==='pole'||key==='bark'||key==='mesa')geo=new T.CylinderGeometry(key==='bark'?.71:key==='mesa'?.84:1,1,1,8);
  else if(key==='rock')geo=new T.DodecahedronGeometry(1);
  else geo=new T.BoxGeometry();
  if(key==='bark'){
   const map=texture(64,128,ctx=>{
    ctx.fillStyle='#ecd5b3';ctx.fillRect(0,0,64,128);
    for(let i=0;i<160;i++){
     ctx.fillStyle=i%2?'#765443':'#b68a69';ctx.fillRect(rnd()*64,rnd()*128,1+rnd()*2,4+rnd()*29)
    }
   });
   map.repeat.set(2,4);mat=new T.MeshStandardMaterial({map})
  }else if(key==='windows'){
   const map=texture(128,256,ctx=>{
    ctx.fillStyle='#10152d';ctx.fillRect(0,0,128,256);
    for(let x=0;x<128;x+=16)for(let y=0;y<256;y+=8){
     ctx.fillStyle=rnd()<.47?'#29335d':rnd()<.75?'#86ddff':'#ffd6a5';ctx.fillRect(x+2,y+2,12,4)
    }
   });
   mat=new T.MeshBasicMaterial({map,color:new C(1.36,1.36,1.36)})
  }else if(key==='sign'){
   const map=texture(512,128,ctx=>{
    ctx.fillStyle='#0a1024';ctx.fillRect(0,0,512,128);
    ctx.font='italic 900 78px Arial';ctx.textAlign='center';
    ctx.fillStyle=night?'#ff30d1':'#ccff33';ctx.fillText('RIDGE',133,92);
    ctx.fillStyle=night?'#19faff':'#ffffff';ctx.fillText('RUSH',376,92)
   });
   mat=new T.MeshBasicMaterial({map,color:new C(3,3,3)})
  }else if(key==='glow')mat=new T.MeshBasicMaterial({color:new C(3,3,3)});
  else mat=new T.MeshStandardMaterial({flatShading:true,side:key==='leaf'?T.DoubleSide:T.FrontSide});
  if(tier>=2&&(key==='leaf'||key==='pine'))wind(mat,clock);
  const batch=new T.InstancedMesh(geo,mat,list.length);
  list.forEach(([matrix,color],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)});
  batch.castShadow=!['glow','sign','windows'].includes(key);batch.receiveShadow=true;scene.add(batch)
 }
 function update(p,dt){
  clock.value=(clock.value+dt)%4096;
  dome.position.copy(p);light.position.copy(p).addScaledVector(sun,62);light.target.position.copy(p)
 }
 return {scene,frame,length,update,night}
}
export function dispose(root){
 const resources=new Set();
 if(root.environment)resources.add(root.environment);
 root.traverse(o=>{
  if(o.geometry)resources.add(o.geometry);
  if(o.isInstancedMesh)resources.add(o);
  if(o.shadow)resources.add(o.shadow);
  for(const m of [o.material].flat())if(m){resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v)}
 });
 resources.forEach(r=>r.dispose());root.removeFromParent()
}
