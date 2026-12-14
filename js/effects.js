import * as T from 'three';
export const flames=[0xff6500,0x197aff,0xa52aff,0x18ff88],smokes=[0xbbc2ca,0xff65ae,0x26eed5,0xaa5eff];
import {data} from './storage.js';
const V=T.Vector3,R=Math.random;
export const glowColors=[0x00eaff,0xff1638,0xb23aff,0x13ff82,0xffb316];
function falloff(ring=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 const stops=ring?[[0,.1],[.47,.32],[.52,1],[.59,.32],[1,0]]:[[0,1],[.39,.92],[.62,.48],[.84,.09],[1,0]];
 for(const [r,a] of stops)g.addColorStop(r,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 return new T.CanvasTexture(canvas)
}
function lightPlane(map){
 return new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
}
export function groundLights(root,index){
 const mat=lightPlane(falloff());
 const pool=new T.Mesh(new T.PlaneGeometry(5.1,7.9).rotateX(-Math.PI/2),mat);
 pool.position.y=.062;pool.renderOrder=2;root.add(pool);
 let rim;
 if(!index){
 rim=new T.MeshBasicMaterial({toneMapped:false});
 const strip=new T.InstancedMesh(new T.CylinderGeometry(.019,.019,2.02,6).rotateX(Math.PI/2),rim,2);
 for(const side of [-1,1]){
  strip.setMatrixAt(side<0?0:1,new T.Matrix4().makeTranslation(side*1.038,.195,0))
 }
 strip.instanceMatrix.needsUpdate=true;root.add(strip);
 }
 return (c,time,distance=0)=>{
  if(index){
   pool.visible=distance<115*115
  }
  const k=index?[0,4,1,0,3,2,5,2,4,3,0,1][index]:data.underglow;
  if(k===5)mat.color.setHSL(time*.23%1,1,.5);else mat.color.setHex(glowColors[k]);
  const pulse=.5+.5*Math.sin(time*4+c.s*.07);
  const power=.5+.08*pulse+.003*c.v+(c.drift?.23:0)+(c.turbo?.45:0);
  mat.opacity=Math.min(1,power)*(1-T.MathUtils.smoothstep(distance,65*65,115*115));mat.color.multiplyScalar(1.35+power*.55);
  if(rim)rim.color.copy(mat.color).multiplyScalar(power)
 }
}
export function effects({scene,frame,length},q){
 const count=[240,510,960][q],coins=[];
 const pool=Array.from({length:count},()=>({p:new V(),v:new V(),life:0}));
 const scratch=new V(),up=new V(0,1,0),direction=new V(),tint=new T.Color();
 const dummy=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0);
 function batch(g,m,n){
  const b=new T.InstancedMesh(g,m,n);b.frustumCulled=false;
  for(let i=0;i<n;i++)b.setMatrixAt(i,zero);scene.add(b);return b
 }
 const dust=batch(new T.IcosahedronGeometry(.5),new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),count);
 const skid=batch(new T.BoxGeometry(.23,.014,1),new T.MeshBasicMaterial({color:0x131118}),count);
 const metal=(color,emissive)=>new T.MeshStandardMaterial({color,emissive,metalness:.9,roughness:.18});
 const profile=[[.355,-.06],[.38,-.088],[.445,-.088],[.49,-.045],[.49,.045],[.445,.088],[.38,.088],[.355,.06],[.355,-.06]];
 const rim=batch(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32).rotateX(Math.PI/2),metal(0xffd03a,0x8a4904),72);
 const face=batch(new T.CylinderGeometry(.37,.37,.096,32).rotateX(Math.PI/2),metal(0xffa40c,0x673100),72);
 const star=new T.Shape();
 for(let j=0;j<10;j++){
  const r=j%2?.143:.316,a=j*Math.PI/5;
  star[j?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))
 }
 star.closePath();
 const emblem=batch(new T.ExtrudeGeometry(star,{depth:.165,bevelSize:.014,bevelThickness:.011,bevelSegments:2}).translate(0,0,-.0825),metal(0xffea66,0xd47705),72);
 const halo=batch(new T.PlaneGeometry(2.15,2.15).rotateX(-Math.PI/2),lightPlane(falloff(true)),72);
 halo.material.color.setRGB(1.8,.83,.05);
 const pieces=[rim,face,emblem],coinParts=[...pieces,halo];
 for(let i=0;i<72;i++){
  const s=length*(.025+Math.floor(i/3)*.04)+i%3*4,x=Math.sin(Math.floor(i/3)*2)*4;
  const r=frame(s);
  coins.push({s,x,p:r.at(x,1),floor:r.at(x,.082),yaw:Math.atan2(r.f.x,r.f.z),up:r.up})
 }
 let cursor=0,mark=0;
 function spawn(p,color,size,life,speed,gravity){
  const item=pool[cursor];
  item.p.copy(p);item.v.set(R()-.5,R(),R()-.5).multiplyScalar(speed);
  item.life=item.max=life;item.size=size;item.gravity=gravity;
  dust.setColorAt(cursor,tint.set(color));dust.instanceColor.needsUpdate=true;
  const particle=pool[cursor];cursor=(cursor+1)%count;return particle
 }
 function sparks(p){
  for(let i=0;i<20;i++)spawn(p,new T.Color(5,1.6,.17),.045+R()*.105,.16+R()*.32,6,16)
 }
 function trail(c,dt,time){
  const local=(x,y,z)=>c.root.localToWorld(scratch.set(x,y,z));
  for(const s of [-1,1]){
   if(c.turbo){
    const color=flames[c.index?c.index%4:data.nitro]??new T.Color().setHSL(time*2%1,1,.55);
    spawn(local(s*c.exhaust,.39+c.lift,-2.46),new T.Color(color).multiplyScalar(4),.5,.095,1,0)
   }
   if(c.drift||Math.abs(c.x)>16.5&&c.v>5){
    spawn(local(s,.2,-1.6),c.drift?smokes[data.smoke]:0x916642,c.drift?.64:.21,.61,3,4);
    if(c.drift){
     dummy.position.copy(local(s,.026,-1.46));dummy.quaternion.copy(c.root.quaternion);dummy.scale.set(1,1,c.v*dt+.25);dummy.updateMatrix();
     skid.setMatrixAt(mark,dummy.matrix);mark=(mark+1)%count;skid.instanceMatrix.needsUpdate=true
    }
   }
  }
 }
 function update(dt,t,c){
  let gained=0;
  coins.forEach((coin,i)=>{
   const gap=coin.s-(c.s-c.completedLaps*length),lateral=Math.abs(coin.x-c.x);
   if(coin.taken||gap>160||gap< -10){
    for(const item of coinParts)item.setMatrixAt(i,zero);
    return
   }
   const magnet=lateral<2.75&&gap<11&&gap>=-1;
   if(dt>0&&gap>=-Math.max(1.6,dt*c.v)&&gap<1.8&&lateral<2.75){
    gained+=5;coin.taken=true;
    for(const item of coinParts)item.setMatrixAt(i,zero);
    const p=c.root.localToWorld(new V(0,1.18,1.3));
    for(let j=0;j<21;j++){
     const particle=spawn(p,new T.Color(5,2.45,.19),.05+R()*.14,.19+R()*.28,7,9);
     particle.v.addScaledVector(c.root.getWorldDirection(direction),c.v*.64)
    }
    return
   }
   const pull=magnet?1-T.MathUtils.smoothstep(gap,1,11):0;
   dummy.position.copy(coin.p);dummy.position.y+=Math.sin(t*3.5+i)*.118;
   if(pull)dummy.position.lerp(c.root.localToWorld(new V(0,1.18,1.3)),pull);
   dummy.rotation.set(0,coin.yaw+t*2.55+i*.37,0);dummy.scale.setScalar(1-.48*pull);dummy.updateMatrix();
   for(const item of pieces)item.setMatrixAt(i,dummy.matrix);
   dummy.position.copy(coin.floor);dummy.quaternion.setFromUnitVectors(up,coin.up);
   dummy.scale.setScalar((1-pull)*(1+.08*Math.sin(t*5+i)));dummy.updateMatrix();halo.setMatrixAt(i,dummy.matrix)
  });
  for(const item of coinParts)item.instanceMatrix.needsUpdate=true;
  pool.forEach((a,i)=>{
   if(a.life<=0)return;
   if((a.life-=dt)<=0){dust.setMatrixAt(i,zero);return}
   a.v.y-=dt*a.gravity;a.p.addScaledVector(a.v,dt);
   dummy.position.copy(a.p);dummy.scale.setScalar(a.size*a.life/a.max);dummy.updateMatrix();dust.setMatrixAt(i,dummy.matrix)
  });dust.instanceMatrix.needsUpdate=true;
  return gained
 }
 function burst(point,c,color){
  if(point.distanceToSquared(scene.userData.eye)>180*180)return;
  const hot=new T.Color(color).multiplyScalar(4);
  for(let i=0;i<19;i++)spawn(point,hot,.07+R()*.12,.24+R()*.25,6,6)
 }
 return {trail,update,sparks,coins,burst}
}
