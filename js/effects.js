import * as T from 'three';
import {flames,smokes} from './vehicles.js';
import {data} from './storage.js';
const V=T.Vector3,R=Math.random;
export function effects({scene,frame,length},q){
 const count=[240,510,960][q],pool=[],coins=[];
 const dummy=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0);
 function batch(g,m,n){
  const b=new T.InstancedMesh(g,m,n);b.frustumCulled=false;
  for(let i=0;i<n;i++)b.setMatrixAt(i,zero);scene.add(b);return b
 }
 const dust=batch(new T.IcosahedronGeometry(.5),new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),count);
 const skid=batch(new T.BoxGeometry(.23,.014,1),new T.MeshBasicMaterial({color:0x131118}),count);
 const gold=batch(new T.CylinderGeometry(.48,.48,.125,18),new T.MeshStandardMaterial({color:0xffc516,emissive:0x995000,metalness:.4}),72);
 for(let i=0;i<72;i++){
  const s=length*(.025+Math.floor(i/3)*.04)+i%3*4,x=Math.sin(Math.floor(i/3)*2)*4;
  coins.push({s,x,p:frame(s).at(x,1)})
 }
 let cursor=0,mark=0;
 function spawn(p,color,size,life,speed,gravity){
  pool[cursor]={p:p.clone(),v:new V(R()-.5,R(),R()-.5).multiplyScalar(speed),life,max:life,size,gravity};
  dust.setColorAt(cursor,new T.Color(color));dust.instanceColor.needsUpdate=true;cursor=(cursor+1)%count
 }
 function sparks(p){
  for(let i=0;i<20;i++)spawn(p,new T.Color(5,1.6,.17),.045+R()*.105,.16+R()*.32,6,16)
 }
 function trail(c,dt,time){
  const local=(x,y,z)=>c.root.localToWorld(new V(x,y,z));
  for(const s of [-1,1]){
   if(c.turbo){
    const color=flames[data.nitro]??new T.Color().setHSL(time*2%1,1,.55);
    spawn(local(s*.77,.4+c.lift,-2.46),new T.Color(color).multiplyScalar(4),.5,.095,1,0)
   }
   if(c.drift||Math.abs(c.x)>6&&c.v>5){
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
   if(coin.taken)return;
   if(coin.s>=c.s-Math.max(2,dt*c.v)&&coin.s<c.s+2&&Math.abs(coin.x-c.x)<1.58){gained+=5;coin.taken=true;gold.setMatrixAt(i,zero);return}
   dummy.position.copy(coin.p);dummy.rotation.set(Math.PI/2,0,t*3+i*.4);dummy.scale.setScalar(1);dummy.updateMatrix();gold.setMatrixAt(i,dummy.matrix)
  });gold.instanceMatrix.needsUpdate=true;
  pool.forEach((a,i)=>{
   if((a.life-=dt)<=0){dust.setMatrixAt(i,zero);delete pool[i];return}
   a.v.y-=dt*a.gravity;a.p.addScaledVector(a.v,dt);
   dummy.position.copy(a.p);dummy.scale.setScalar(a.size*a.life/a.max);dummy.updateMatrix();dust.setMatrixAt(i,dummy.matrix)
  });dust.instanceMatrix.needsUpdate=true;
  return gained
 }
 return {trail,update,sparks,coins}
}
