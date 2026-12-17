import {upload,stream} from './resources.js?v=15';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {gasGiant,iceBands} from './shaders.js?v=15';

const tau=2*Math.PI,white=0xfff4de,steel=0x455468,wood=0x95532e,cyan=0x39eeff,red=0xf03239;
const jerseys=[red,cyan,0xffc217,0x9447ee,0x51e573,white];
export function populate(scene,id,rows,inst,length,rnd,frame,ground){
 const last=rows.length-1,motions=[];
 const row=u=>rows[Math.round(u*last)%last];
 const yaw=r=>Math.atan2(r.f.x,r.f.z);
 // Local positive x follows the car's X axis, opposite the lateral track offset.
 function site(r,offset,h=0,level=false){
  if(offset)offset+=Math.sign(offset)*(r.width-17.5);
  const anchor=level&&offset?ground(rows.indexOf(r),Math.sign(offset),Math.abs(offset)-r.width):null;
  const p=anchor?anchor.setY(anchor.y+h):r.at(offset,h),rot=new T.Euler(level?0:-Math.asin(r.f.y),yaw(r),level?0:-r.bank,'YXZ');
  const matrix=new T.Matrix4().makeRotationFromEuler(rot).setPosition(p);
  function block(type,c,x,y,z,w,b,d,turn=0,pitch=0,roll=0){
   const position=new T.Vector3(x,y,z).applyMatrix4(matrix);
   inst(type,c,position,[w,b,d],rot.y+turn,rot.x+pitch,rot.z+roll,!offset||!level)
  }
  function motion(x,y,z,draw,angle=0){
   const anchor=new T.Matrix4().makeRotationY(angle).setPosition(x,y,z).premultiply(matrix);
   motions.push({anchor,center:new T.Vector3().setFromMatrixPosition(anchor),draw})
  }
  return {block,motion,p,matrix}
 }
 function person(site,x,y,z,walk,s){
  const phase=rnd()*tau,shirt=jerseys[Math.floor(rnd()*6)],skin=[0xffbe91,0x96513c,0xd68c60][Math.floor(rnd()*3)],flag=!walk&&rnd()<.24;
  site.motion(x,y,z,(t,part)=>{
   const time=t+phase,step=Math.sin(time*(walk?6:4)),bob=Math.abs(step)*.052;
   const travel=walk?Math.sin(time*.29)*5.5:0,dir=Math.cos(time*.29)>0?1:-1;
   part(shirt,0,1.018+bob,travel,.45,.627,.28);
   part(skin,0,1.52+bob,travel,.294,.35,.306);
   part(shirt,0,1.693+bob,travel,.334,.095,.35);
   for(let k=-1;k<=1;k+=2){
    const swing=walk?k*step*.57:0;
    part(0x1c2741,k*.123,.384+bob,travel-Math.sin(swing)*.346,.163,.761,.17,swing);
    const lift=walk?-swing:2.54+k*.45*step;
    part(skin,k*.301,1.221+bob-.315*Math.cos(lift),travel-.315*Math.sin(lift),.118,.67,.127,lift);
    if(flag&&k===1){
     const tip=travel-.62*Math.sin(lift);
     part(steel,.32,2.014+bob,tip,.036,1.08,.036);
     part(shirt,.648,2.364+bob,tip,.65,.356,.048,0,.12*step)
    }
   }
   if(walk)part(0x222840,0,1.56+bob,travel+dir*.155,.23,.066,.04)
  },walk?0:s*Math.PI/2)
 }
 const sections=id===2?59:25;
 for(let j=0;j<sections;j++){
  const u=(j+.31)/sections;
  if(id===0&&(row(u).width<13||u>.2&&u<.26||u>.602&&u<.676)||id===3&&u>.3&&u<.4)continue;
  const s=j%2?-1:1,deck=site(row(u),s*23.2,.52),floor=id===2?steel:wood;
  deck.block('box',floor,0,-.42,0,4.1,.84,19);
  for(let k=-1;k<=1;k+=2){
   deck.block('box',floor,0,-2,k*8,3.4,3.6,.48);
   deck.block('box',white,s*1.94,.59,k*4.75,.094,.094,9.5)
  }
  for(let level=0;level<2;level++){
   deck.block('box',floor,-s*(.42+level),.225+level*.36,0,1,.45,14);
   for(let n=-5;n<=5;n++)person(deck,-s*(.42+level),.45+level*.36,n*1.21,false,s)
  }
  for(let i=0;i<2;i++)person(deck,s*(.69+i*.69),0,0,true,s)
 }
 // Cross-track bridges with a drivable deck above the racing surface.
 for(const u of [.155,.538,.834]){
  const r=row(u),{block}=site(r,0,0,true);
  for(const s of [-1,1]){
   // The first Alpine overpass spans the lower canyon as well as the road.
   for(const x of [22,54]){
    const foot=ground(rows.indexOf(r),s,x-r.width);
    const base=Math.min(foot?foot.y-r.p.y-6:-80,-5);
    block('box',steel,-s*x,(11+base)/2,0,x===22?2.3:8,11-base,10.4);
    if(x===54&&(id===0||id===3)){
     const end=ground(rows.indexOf(r),s,61-r.width)??foot;
     if(end)inst('rock',id===0?0x55626a:0xa7492a,end,[17,Math.max(16,r.p.y-end.y+18),18],yaw(r))
    }
   }
   block('box',steel,0,12,s*5.4,116,1.34,.49);
   block('glow',id===2?cyan:0xffba4d,0,12.52,s*5.4,116,.12,.56);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/24;
    block('box',id===0?0x908b82:steel,s*28*Math.cos(a),11*Math.sin(a),0,1.9,2.72,10.24,0,0,s*a)
   }
  }
  block('box',0x687385,0,11.08,0,116,1.19,11)
 }
 for(let j=0;j<10;j++){
  const u=(j+.47)/10,r=row(u),s=j%2?-1:1;
  if(id===0&&(r.width<14||u>.61&&u<.668))continue;
  const {block:b,motion}=site(r,26,0,true);
  if(id===0){
   b('box',steel,2,7,2,1,4,1);
   for(const k of [-1,1]){
    b('box',wood,k*4.23,2,-5.14,.4,7,.4);
    b('box',wood,k*2.52,6.16,-6,6.28,.36,.38,0,0,-k*.478)
   }
   b('box',wood,0,1.1,0,9,9,10);
   for(let k=-1;k<=1;k+=2){
    b('box',0x612b24,k*2.52,6.4,0,6.22,.54,12,0,0,-k*.478);
    for(let n=-1;n<=1;n++)b('glow',0xffba50,k*2.3,2.5+n*1.9,-5.02,1.32,1.12,.12)
   }
   for(let l=0;l<4;l++)for(let n=0;n<4-l;n++)b('bark',wood,3+n*.71+l*.35,l*.619,-10,.405,6,.405,0,Math.PI/2);
   b('box',white,7,1,-6,.4,3,.42);b('glow',0xffae22,7,2.3,-6,.44,.39,.46);
   if(j%2===0){
    for(const k of [-1,1])b('pole',steel,26+k*35,6,16,.34,29,.34);
    b('box',steel,26,20,16,71,.083,.083);
    motion(26,20,16,(t,part)=>{
     const x=34*Math.sin(.23*t+j);
     part(steel,x,-.88,0,.109,1.8,.13);part(red,x,-2.55,0,3,2.4,2);part(0x193b4b,x,-2.24,0,3.08,1.08,2.08)
    })
   }
  }else if(id===1){
   for(const k of [-1,1]){
    b('windows',0x84caff,5.03,2,k*2.6,.12,2.5,4.9);
    b('box',white,5.21,2,k*5,.28,4,.28);
    b('box',0x7bbacd,k*2,5.39,0,2,.47,6)
   }
   b('box',0xffd194,0,1.34,0,10,7,12);b('box',0x2ba5a5,0,5,0,12,.46,14);
   for(let n=-2;n<=2;n++){
    b('box',n%2?red:white,5.7,3.76,n*2,2.9,.26,2,0,0,-.27);
    b('pole',white,n*2,1.4,-10,.05,3,.05);
    b('cone',n%2?white:red,n*2,3,-10,1.2,.75,1.2);
    b('cone',n%2?red:white,n*2,3.19,-10,.78,.54,.78);
    b('rock',jerseys[n+2],n,1.46,-6.31,.332,1.76,.115,0,0,.23)
   }
   const boat=site(r,-(61+8*rnd()),0,true);boat.matrix.elements[13]=-2;
   boat.motion(0,0,0,(t,part)=>{
    const h=.24*Math.sin(1.8*t+j),roll=.08*Math.sin(t+j);
    part(white,0,h,0,8,1.52,3,0,roll);part(wood,0,h+5,0,.14,10,.14);
    for(let i=0;i<12;i++)part(i<2?red:white,1.57-i*.123,h+1.6+i*.67,0,3.07-i*.247,.7,.115,0,roll)
   });
   if(j===1||j===6){
    const light=site(r,-36,0,true);
    for(let i=0;i<6;i++)light.block('pole',i%2?red:white,0,i*4-3,0,3-i*.23,4,3-i*.23);
    light.block('glow',0xffde87,0,20,0,1.81,2,1.81);light.block('cone',red,0,22,0,3,2.5,3)
   }
  }else if(id===2){
   const shop=site(r,22);
   shop.block('box',steel,0,2.4,0,5,6,14);
   for(let n=-3;n<=3;n++)shop.block('glow',n%2?cyan:0xff27af,2.53,2,n*1.89,.12,2.75,1.61);
   const stop=site(r,-20);
   stop.block('box',steel,0,1.75,0,.22,3.7,6);stop.block('box',steel,-.97,3.65,0,2.4,.24,6);
   stop.block('glow',cyan,-2.19,3.67,0,.1,.18,6);
   stop.motion(0,7,0,(t,part)=>{
    for(let n=-3;n<=3;n++)part(n%2?cyan:0xff4fee,0,n*.48+.25*Math.sin(t),0,6+.6*Math.sin(n+t*3),.31,.1)
   });
   for(let x=-16;x<=16;x+=2)shop.block('box',white,r.width+4.5+x,.037,0,1.15,.018,4)
  }else if(!(u>.3&&u<.4)){
   b('box',0xd8b581,0,1,0,10,7,12);
   b('box',white,0,5,0,12,1,14);b('glow',red,0,5.04,0,12.16,.344,14.16);
   b('sign',white,0,7,-4,8,2,.3);
   b('windows',0x66a8b2,5.06,2,0,.14,3,10);
   b('box',red,5.9,3.68,0,2.8,.28,11,0,0,-.24);
   for(const k of [-1,1]){
    b('box',steel,k*2,6,2,2.5,1.2,3);
    b('grate',white,k*2,6.64,2,2.1,.12,2.6);
    b('box',wood,6.8,1.2,k*5,.24,4.6,.24)
   }
   for(const k of [-1,1]){
    b('box',red,4*k,.5,-10,1.21,2.8,1);
    for(const n of [-1,1])b('box',wood,k*2,4,14+n*2,.436,15,.43)
   }
   b('pole',wood,0,13,14,3,5,3);b('cone',steel,0,16,14,3.54,2,3.54)
  }
  if(j%3===0){
   b('pole',white,-22,10,27,.49,34,.49);
   motion(-22,27,27,(t,part)=>{
    for(let k=0;k<3;k++){
     const a=t*1.13+k*tau/3;
     part(white,-5*Math.sin(a),5*Math.cos(a),0,.53,10,.29,0,a)
    }
   })
  }
 }
 if(id===1)for(let i=28;i<last;i+=123){
  const pier=site(rows[i],-43,0,true);pier.matrix.elements[13]=.515;
  const path={motion(x,y,z,draw){pier.motion(z,y,x,draw,Math.PI/2)}};
  person(path,.75,0,0,true,1);person(path,-.75,0,0,true,1)
 }
 // Each carriage follows the banked rail independently through bends.
 if(id===2)for(let j=0;j<6;j++)for(let k=-1;k<=1;k++){
  const distance=(.25+.04*j)*length+k*10,offset=j%2?15:-15;
  const r=frame(distance),matrix=new T.Matrix4(),angles=new T.Euler(),point=new T.Vector3();
  motions.push({center:r.at(offset,10.9),anchor:matrix,draw(t,part){
   frame(distance+38*Math.sin(t*.28+j),r);
   angles.set(-Math.asin(r.f.y),yaw(r),-r.bank,'YXZ');
   matrix.makeRotationFromEuler(angles).setPosition(r.at(offset,9.4,point));
   part(white,0,1.51,0,3.1,2.94,9.72);
   part(0x173559,0,1.8,0,3.18,1.24,9.79);
   part(cyan,0,.46,0,3.2,.17,9.81)
  }})
 }
 if(id===3){
  for(let i=0;i<last;i++){
   const u=i/last;
   if(u<.311||u>=.386)continue;
   const b=site(rows[i],0).block;
   for(const s of [-1,1]){
    const phase=(u-.311)/.075*3,h=6+20*(2*(phase%1)-1)**2;
    b('box',red,s*18.36,h,0,.5,.59,2.4);
    if(i%3===0)b('pole',steel,s*18.36,h*.5,0,.095,h,.095);
    if(phase%1<.016){
     b('box',red,s*18.8,11,0,1.6,35,2.11);
     const r=rows[i];
     inst('box',steel,r.at(s*18.8).setY(r.p.y-28),[1.7,56,2.22],yaw(r))
    }
   }
  }
 }
 for(let i=0;i<length/90;i++){
  const {motion}=site(row(i*90/length),0,0,true);
  motion(0,25,0,(t,part)=>{
   for(let k=0;k<4;k++){
    const a=t*.31+i+k*.43;
    for(let s=-1;s<=1;s+=2)part(white,19*Math.sin(a)+s*.51,k+Math.sin(a),19*Math.cos(a),1.17,.09,.39,0,s*.46*Math.sin(4*t+k))
   }
  });
  motion(0,3,0,(t,part)=>{
   for(let k=0;k<21;k++)part(id===3?0xe4a866:id===0?0xb7cb50:white,15*Math.sin(k*34+i+t*.08),2*Math.sin(t+k),((t*2+k*4)%84)-42,.076,.036,.08,t+k)
  })
 }
 const crowd=animate(scene,motions),traffic=id===2?airTraffic(scene,frame,length):null;
 return (eye,t,frustum)=>{crowd(eye,t,frustum);if(traffic)traffic(t)}
}

function animate(scene,motions,range=180,industrial=false){
 const dummy=new T.Object3D(),color=new T.Color(),pools={};
 function pool(key,geometry,material,capacity){
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name='Moving '+key;mesh.count=0;mesh.frustumCulled=false;
  stream(mesh.instanceMatrix);mesh.setColorAt(0,color);
  stream(mesh.instanceColor);scene.add(mesh);pools[key]=mesh
 }
 const steelFinish=industrial?new T.MeshStandardMaterial({metalness:.42,roughness:.39}):null;
 pool('body',industrial?new RoundedBoxGeometry(1,1,1,1,.088):new T.BoxGeometry(),
  industrial?steelFinish:new T.MeshLambertMaterial(),industrial?1100:3072);
 if(industrial){
  pool('rod',new T.CylinderGeometry(.5,.5,1,12),steelFinish,512);
  pool('hook',new T.TorusGeometry(.5,.115,8,18,Math.PI*1.62),steelFinish,32);
  pool('light',new RoundedBoxGeometry(1,1,1,1,.12),new T.MeshBasicMaterial({color:new T.Color(3,3,3)}),256)
 }
 const batches=Object.values(pools),bounds=new T.Sphere(new T.Vector3(),industrial?32:55);
 let base;
 function part(c,x,y,z,w,h,d,pitch=0,roll=0,key='body'){
  const mesh=pools[key];
  if(mesh.count>=mesh.instanceMatrix.count)return;
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(pitch,0,roll);
  dummy.updateMatrix();mesh.setMatrixAt(mesh.count,dummy.matrix.premultiply(base));mesh.setColorAt(mesh.count++,color.setHex(c))
 }
 return (eye,t,frustum)=>{
  for(const mesh of batches)mesh.count=0;
  for(const node of motions){
   if(eye.distanceToSquared(node.center)>range*range)continue;
   bounds.center.copy(node.center);
   if(frustum&&!frustum.intersectsSphere(bounds))continue;
   base=node.anchor;node.draw(t,part)
  }
  for(const mesh of batches){
   upload(mesh.instanceMatrix,mesh.count);upload(mesh.instanceColor,mesh.count)
  }
 }
}

// Three traffic levels share a continuous closed route and four GPU pools.
function airTraffic(scene,frame,length,orbital=false){
 const count=orbital?36:108,dummy=new T.Object3D(),row=frame(0),tint=new T.Color();
 function pool(g,mat,n){
  const mesh=new T.InstancedMesh(g,mat,n);
  mesh.frustumCulled=false;stream(mesh.instanceMatrix);scene.add(mesh);return mesh
 }
 const alloy=new T.MeshStandardMaterial({metalness:.55,roughness:.29});
 const profile=[[0,-1],[.82,-.99],[1,-.55],[.78,.21],[.32,.83],[0,1]];
 const hull=pool(orbital?new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),10).rotateX(Math.PI/2):
  new T.SphereGeometry(1,9,5),alloy,count);
 const wings=orbital?pool(new RoundedBoxGeometry(1,1,1,1,.12),alloy,count*2):null;
 const engines=orbital?pool(new T.CylinderGeometry(.69,1,1,10).rotateX(Math.PI/2),alloy,count*2):null;
 const glass=pool(new T.SphereGeometry(1,8,4),new T.MeshStandardMaterial({color:0x081841,metalness:.72,roughness:.1}),count);
 const jets=pool(new T.SphereGeometry(1,6,3),new T.MeshBasicMaterial(),count*2);
 const trails=pool(new T.ConeGeometry(1,1,6).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
  transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false
 }),count*2);
 for(let i=0;i<count;i++){
  hull.setColorAt(i,tint.setHex([0x9ecae5,0x86309e,0xe6864a,0x223858,0x46a5af][i%5]));
  tint.setHex(i%2?0x21faff:0xff2079).multiplyScalar(4);
  for(let j=0;j<2;j++){jets.setColorAt(i*2+j,tint);trails.setColorAt(i*2+j,tint)}
 }
 const anchor=new T.Matrix4(),rotation=new T.Euler(),point=new T.Vector3();
 function part(mesh,index,x,y,z,w,h,d,yaw=0){
  dummy.rotation.y=yaw;
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
  mesh.setMatrixAt(index,dummy.matrix.premultiply(anchor))
 }
 return t=>{
  for(let i=0;i<count;i++){
   const lane=i%3,dir=lane===1?-1:1;
   frame((i+.22*Math.sin(i))*length/count+dir*(orbital?58+lane*18:26+lane*10)*t,row);
   rotation.set(-Math.asin(row.f.y),Math.atan2(row.f.x,row.f.z),-row.bank,'YXZ');
   if(orbital){
    rotation.z=.16*Math.sin(i+t*.55);
    if(dir<0){rotation.y+=Math.PI;rotation.x*=-1}
    point.copy(row.p).addScaledVector(row.side,(lane-1)*42).setY(row.p.y+37+10*Math.sin(i+t*.41))
   }else row.at((lane-1)*10+2*Math.sin(i*37),20+7*lane+Math.sin(i+t),point);
   anchor.makeRotationFromEuler(rotation).setPosition(point);
   part(hull,i,0,0,0,1.68,.51,orbital?5.4:3.5);
   part(glass,i,0,.39,orbital?.77:dir*.14,1.04,.54,1.94);
   for(let j=0;j<2;j++){
    const x=j?1.08:-1.08;
    if(orbital){
     part(wings,i*2+j,2.34*x,0,-1.53,5.7,.21,1.88,x*.59);
     part(engines,i*2+j,2.1*x,.08,-2.8,.61,.61,3.9);
     part(jets,i*2+j,2.1*x,.08,-4.81,.53,.53,.27);
     part(trails,i*2+j,2.1*x,.08,-10.75,.44,.44,12);
     continue
    }
    part(jets,i*2+j,x,-.03,-dir*2.44,.34,.26,.64);
    part(trails,i*2+j,x,-.03,-dir*5.56,.205,.145,5.6)
   }
  }
  if(wings)wings.instanceMatrix.needsUpdate=engines.instanceMatrix.needsUpdate=true;
  hull.instanceMatrix.needsUpdate=glass.instanceMatrix.needsUpdate=jets.instanceMatrix.needsUpdate=trails.instanceMatrix.needsUpdate=true
 }
}

// Static bays share the circuit batches. Only moving parts upload transforms.
export function specialCircuit({scene,space,frame,length,inst,rnd,dome,clock,texture}){
 const motions=[],vents=[],orange=0xff831b,iron=0x212939;
 if(space){
  dome.renderOrder=-5;
  const planet=new T.Mesh(new T.SphereGeometry(171,64,40),gasGiant());
  planet.position.set(-226,184,650);planet.rotation.set(.24,0,.36);dome.add(planet);
  const ice=iceBands();
  for(const [a,b] of [[198,224],[226,263],[268,287],[290,302]]){
   const ring=new T.Mesh(new T.RingGeometry(a,b,160),ice);
   ring.rotation.x=Math.PI/2;planet.add(ring)
  }
  const craters=texture('moon',512,256,ctx=>{
   ctx.fillStyle='#b2adbf';ctx.fillRect(0,0,512,256);
   for(let j=0;j<720;j++){
    const x=rnd()*512,y=rnd()*256,r=1+17*rnd()**5;
    const g=ctx.createRadialGradient(x-r*.16,y-r*.16,0,x,y,r);
    g.addColorStop(0,'#615b72');g.addColorStop(.57,'#898096');
    g.addColorStop(.71,'#ddd9df');g.addColorStop(1,'rgba(176,165,186,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
   }
  });
  const moons=new T.InstancedMesh(new T.SphereGeometry(1,48,28),
   new T.MeshStandardMaterial({map:craters,bumpMap:craters,bumpScale:2.4,roughness:1,fog:false}),3);
  const moon=new T.Object3D();
  [[329,149,624,55],[-545,165,-341,102],[580,36,-360,37]].forEach(([x,y,z,size],i)=>{
   moon.position.set(x,y,z);moon.scale.setScalar(size);moon.rotation.y=i*1.8;moon.updateMatrix();
   moons.setMatrixAt(i,moon.matrix)
  });
  dome.add(moons);
  const fly=airTraffic(scene,frame,length,true);
  for(let s=0;s<length;s+=44){
   const r=frame(s),yaw=Math.atan2(r.f.x,r.f.z);
   const center=r.at((rnd()<.5?-1:1)*(87+175*rnd()),rnd()*252-126);
   for(let j=0;j<6;j++){
    const p=center.clone().add(new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(65));
    const w=j?1+8*rnd()**2:11+10*rnd();
    inst('asteroid',[0x988495,0x888db6,0x6a688a][j%3],p,[w,w*(.57+.37*rnd()),w*.89],rnd()*tau)
   }
   for(const k of [-1,1]){
    const beam=(x,y,w,h,roll)=>inst('box',steel,r.at(k*x,y),[w,h,1.4],yaw,-Math.asin(r.f.y),-r.bank+k*roll,true);
    beam(10,-3.4,16,.82,.25);beam(17.9,1,.74,5,0);
    if(s%264===0){
     beam(23,4,1.3,32,0);beam(26,4,1.3,32,0);
     for(let j=0;j<8;j++)beam(24.5,j*4-10,5,.55,j%2?.92:-.92);
     const mount=(type,color,x,h,size,pitch=0)=>inst(type,color,r.at(k*x,h),size,yaw,-Math.asin(r.f.y)+pitch,-r.bank,true);
     mount('glow',cyan,24.5,20,[4.8,.67,2]);
     mount('dish',0xbacbdf,24.5,20.6,[4.8,4.8,4.8],-.65);
     mount('pole',steel,24.5,22.3,[.19,5,.19]);
     mount('glow',0xff3474,24.5,25,[.7,.7,.7]);
     mount('beacon',k>0?cyan:0xff69d6,24.5,11,[5.5,5.5,5.5]);
     for(const h of [-8,2,12])beam(24.5,h,4.6,.51,0)
    }
    inst('glow',k===1?cyan:0xff54ef,r.at(k*18,3.6),[.9,.67,1.7],yaw,0,0,true)
   }
  }
  return (eye,t)=>fly(t)
 }
 const bays=Math.round(length/28);
 for(let i=0;i<bays;i++){
  const r=frame(i*length/bays),yaw=Math.atan2(r.f.x,r.f.z);
  const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(r.p);
  const box=(x,y,z,w,h,d,c=steel,type='box',roll=0)=>
   inst(type,c,new T.Vector3(x,y,z).applyMatrix4(anchor),[w,h,d],yaw,0,roll,true);
  const moving=draw=>motions.push({center:r.p,anchor,draw});
  const k=i%2?1:-1;
  for(const side of [-1,1]){
   const x=side*22;
   box(x,8,0,.55,25,1.8);
   for(const h of [1,8.6,16.5])box(x,h,0,1.63,.4,2.62,orange);
   for(const z of [-.72,.72])box(x-k*.36,5,z,.17,7,.27,0x949cab);
   for(const z of [-1,1])box(x,8,z,1.35,25,.21,iron);
   box(x*.79,16,0,13,.56,1,orange,'box',side*.78);
   box(x,9,0,4,.49,30,steel,'grate');
   for(let j=-2;j<=2;j++)box(side*20,9.9,j*6,.14,1.7,.14,orange);
   box(side*20,10.7,0,.15,.14,30,orange);
   box(side*19.8,8.62,0,.38,.28,8,0xff941c,'glow');
   box(side*20,10.1,0,.12,.1,30,orange);
   box(side*34,7,0,1,29,32,0x7a8296,'corrugated');
   if((i+side)%3===0){
    box(side*33,5,0,1.2,7,15,steel);
    box(side*32.3,5,0,.43,5.8,13.4,white,'furnace');
    for(const z of [-7,7])box(side*32,5,z,.62,7,.56,orange)
   }
   box(side*33,4,0,.32,.5,30,orange,'glow');
   for(let j=-1;j<=1;j++){
    const floor=frame((i+j/3)*length/bays);
    inst('grate',iron,floor.at(-side*27,0),[14,2,10.2],Math.atan2(floor.f.x,floor.f.z),-Math.asin(floor.f.y),0,true)
   }
  }
  box(0,20,0,46,1.1,1.3);
  for(let j=-5;j<=5;j++)for(const sign of [-1,1])
   box(j*4,18.85,sign*.31,4.72,.21,.42,steel,'box',sign*.56);
  box(0,17.6,0,44,.35,.86);
  if(i%3)box(0,21,0,44,.51,29,iron,'grate');
  else{
   box(0,20.65,0,14,.28,9,0xffdda6,'glow');
   box(0,11,0,9,19,9,0xffda85,'shaft');
   vents.push(...r.at(k*19.7,1).toArray());
   box(-k*19.7,4,0,4,3,.26,white,'hazard')
  }
  const x=k*26.8;
  switch(i%5){
   case 0:
    for(const z of [-4,4])for(const dx of [-3,3]){
     box(x+dx,6,z,.33,12,.33,0xc8d2df,'pole');
     box(x+dx,10,z,.59,3,.59,iron,'pole')
    }
    box(x,11,0,8,2,10,orange);box(x,1.6,0,7,.32,7,orange,'glow');
    box(x,9.6,0,1.6,2.4,1.6,iron,'pole');
    moving((t,part)=>{
     const h=2.82+4*Math.sin(t*1.7+i)**2;
     part(0xc3d5df,x,(h+10)/2,0,2.1,10-h,2.1,0,0,'rod');
     part(orange,x,h,0,7.6,1.49,8.8);part(steel,x,h-.88,0,6.85,.58,6.85);
     part(0xffbe43,x-k*3.82,h,0,.09,.17,7.6,0,0,'light')
    });break;
   case 1:
    box(x,1.4,0,1.42,1.38,1.42,iron,'pole');
    moving((t,part)=>{
     let a=x,b=2;
     for(let j=0;j<3;j++){
      const angle=(j===0?.36:j===1?1.42:2.62)+.42*Math.sin(t*1.6+i+j);
      const dx=-k*2.65*Math.sin(angle),dy=2.65*Math.cos(angle);
      part(iron,a,b,0,1.42,1.65,1.42,Math.PI/2,0,'rod');
      part(0xd9dee7,a,b,0,.76,1.77,.76,Math.PI/2,0,'rod');
      part(orange,a+dx/2,b+dy/2,0,.91,2.64,1,k*angle);
      a+=dx;b+=dy
     }
     part(iron,a,b-.29,0,.52,.94,.52,0,0,'rod');
     const flash=.28+.25*Math.sin(17*t+i)**4;
     part(cyan,a,b-.85,0,flash,flash,flash,0,0,'light')
    });break;
   case 2:
    for(const dx of [0,1.1]){
     const pos=new T.Vector3(x+k*dx,6.8,0).applyMatrix4(anchor);
     inst('cowl',dx?orange:steel,pos,[5.31,5.31,5.31],yaw+Math.PI/2,0,0,true)
    }
    box(x,6.8,0,2.3,2.1,2.1,orange);
    box(x-k*1.2,6.8,0,.19,.65,.65,0xffcc46,'glow');
    moving((t,part)=>{
     for(let j=0;j<9;j++){
      const a=t*2.4+tau*j/9;
      part(0x9eafba,x,6.8+2.7*Math.cos(a),2.7*Math.sin(a),.74,3.96,1.01,a,.35)
     }
    });break;
   case 3:
    for(const z of [-3,3])box(0,14,z,45,.7,.7,orange);
    moving((t,part)=>{
     const a=15*Math.sin(t*.57+i),drop=2.7+.84*Math.sin(.92*t+i)-Math.max(0,-a*Math.sin(r.bank))*.65;
     part(orange,a,13,0,5,2,7);
     for(let dx=-.48;dx<=.48;dx+=.96)part(iron,a+dx,12-drop*.5,0,.085,drop,.085,0,0,'rod');
     part(orange,a,12-drop,0,1.52,.69,.8);
     part(0xcdd2d5,a,11-drop,0,1.53,1.53,1.53,0,2.14,'hook')
    });break;
   case 4:
    box(x,2,0,7,1,23,iron);
    for(const dx of [-3.2,3.2])box(x+dx,2.72,0,.26,.41,23,orange);
    moving((t,part)=>{
     for(let j=0;j<14;j++){
      const z=((j*1.6+t*4)%22.4)-11.2;
      part(j%4?steel:orange,x,2.6,z,6,.36,1.38);
      if(j%5===0){
       part(iron,x,3.87,z,3.4,2.25,3.3);
       part(0xff5510,x,3.87,z,3.47,1.42,3.37,0,0,'light');
       for(let dz=-1.28;dz<=1.28;dz+=2.56)part(steel,x,3.87,z+dz,3.57,2.37,.24)
      }
     }
    })
  }
 }
 const g=new T.BufferGeometry(),seeds=[];
 for(let i=0;i<vents.length;i+=3)for(let j=0;j<12;j++)seeds.push(vents[i],vents[i+1],vents[i+2]);
 g.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
 const steam=new T.Points(g,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{clock},
  vertexShader:`uniform float clock;varying float alpha;
   void main(){
    float seed=float(gl_VertexID)*.618;
    float age=fract(clock*.36+seed);
    vec4 v=modelViewMatrix*vec4(position+vec3(age*sin(seed*57.),8.*age,age*cos(seed*31.)),1.);
    gl_Position=projectionMatrix*v;gl_PointSize=clamp(1800.*(.3+age)/max(1.,-v.z),1.,150.);
    alpha=.21*sin(age*3.14)*(1.-smoothstep(50.,210.,-v.z));
   }`,
  fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(1.,.85,.72,alpha*(1.-smoothstep(.02,.5,length(gl_PointCoord-.5))));}`
 }));
 scene.add(steam);
 return animate(scene,motions,540,true)
}
