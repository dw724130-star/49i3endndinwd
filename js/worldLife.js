import * as T from 'three';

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
   inst(type,c,position,[w,b,d],rot.y+turn,rot.x+pitch,rot.z+roll)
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
  const s=j%2?-1:1,deck=site(row(u),s*20.55,.52),floor=id===2?steel:wood;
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
    block('box',id===0?0x908b82:steel,s*22*Math.cos(a),10*Math.sin(a),0,1.9,2.72,10.24,0,0,s*a)
   }
  }
  block('box',0x687385,0,11.08,0,116,1.19,11)
 }
 for(let j=0;j<10;j++){
  const u=(j+.47)/10,r=row(u),s=j%2?-1:1;
  if(id===0&&(r.width<14||u>.61&&u<.668))continue;
  const {block:b,motion}=site(r,26,0,true);
  if(id===0){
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
   if(u<.311||u>=.386)continue
   const b=site(rows[i],0).block;
   b('box',steel,0,-.69,0,37,1.34,2.1);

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
 return (eye,t)=>{crowd(eye,t);if(traffic)traffic(t)}
}

function animate(scene,motions){
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),3072);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,new T.Color());
 mesh.instanceColor.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;scene.add(mesh);
 const dummy=new T.Object3D(),color=new T.Color();
 let count,base;
 function part(c,x,y,z,w,h,d,pitch=0,roll=0){
  if(count>=mesh.instanceMatrix.count)return;
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(pitch,0,roll);
  dummy.updateMatrix();mesh.setMatrixAt(count,dummy.matrix.premultiply(base));mesh.setColorAt(count++,color.setHex(c))
 }
 return (eye,t)=>{
  count=0;
  for(const node of motions){
   if(eye.distanceToSquared(node.center)>180*180)continue;
   base=node.anchor;node.draw(t,part)
  }
  mesh.count=count;
  for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
   attr.clearUpdateRanges();if(count)attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
  }
 }
}

// Three traffic levels share a continuous closed route and four GPU pools.
function airTraffic(scene,frame,length){
 const count=108,dummy=new T.Object3D(),row=frame(0),tint=new T.Color();
 function pool(g,mat,n){
  const mesh=new T.InstancedMesh(g,mat,n);
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh
 }
 const hull=pool(new T.SphereGeometry(1,9,5),new T.MeshStandardMaterial({metalness:.67,roughness:.24}),count);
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
 function part(mesh,index,x,y,z,w,h,d){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
  mesh.setMatrixAt(index,dummy.matrix.premultiply(anchor))
 }
 return t=>{
  for(let i=0;i<count;i++){
   const lane=i%3,dir=lane===1?-1:1;
   frame((i+.22*Math.sin(i))*length/count+dir*(26+lane*10)*t,row);
   rotation.set(-Math.asin(row.f.y),Math.atan2(row.f.x,row.f.z),-row.bank,'YXZ');
   row.at((lane-1)*10+2*Math.sin(i*37),20+7*lane+Math.sin(i+t),point);
   anchor.makeRotationFromEuler(rotation).setPosition(point);
   part(hull,i,0,0,0,1.68,.51,3.5);part(glass,i,0,.39,dir*.14,1.04,.54,1.94);
   for(let j=0;j<2;j++){
    const x=j?1.08:-1.08;
    part(jets,i*2+j,x,-.03,-dir*2.44,.34,.26,.64);
    part(trails,i*2+j,x,-.03,-dir*5.56,.205,.145,5.6)
   }
  }
  hull.instanceMatrix.needsUpdate=glass.instanceMatrix.needsUpdate=jets.instanceMatrix.needsUpdate=trails.instanceMatrix.needsUpdate=true
 }
}
