import * as T from 'three';
import {car} from './vehicles.js?v=15';
import {data,lineup,save,specs,owned,equipCar} from './storage.js';
import {dispose} from './environments.js?v=15';

const $=id=>document.getElementById(id);
const palette=[0xff2336,0x157aff,0x1ece64,0xff550b,0xf3f7ff,0x262b34,0xffbd15,0x9639ff,0x10d9dc];
const number=n=>String(n).padStart(2,'0');

function studioLights(renderer){
 const scene=new T.Scene();
 scene.background=new T.Color(0x0a111d);
 scene.add(new T.HemisphereLight(0xe1f6ff,0xb5b2d5,1.65));
 const lamp=new T.DirectionalLight(0xfff1df,3.7);
 lamp.position.set(5,6,3);scene.add(lamp);
 function batchBoxes(group){
  const sets=new Map();
  for(const item of group.children){
   if(!item.geometry?.isBoxGeometry&&item.geometry?.type!=='BoxGeometry')continue;
   if(!sets.has(item.material))sets.set(item.material,[]);
   sets.get(item.material).push(item)
  }
  for(const [material,parts] of sets){
   const batch=new T.InstancedMesh(new T.BoxGeometry(),material,parts.length);
   for(let i=0;i<parts.length;i++){
    const item=parts[i],dim=item.geometry.parameters;
    item.scale.set(dim.width,dim.height,dim.depth);item.updateMatrix();
    batch.setMatrixAt(i,item.matrix);group.remove(item);item.geometry.dispose()
   }
   batch.computeBoundingSphere();group.add(batch)
  }
 }
 function mesh(geometry,material,x,y,z){
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);scene.add(part);return part
 }
 const steel=new T.MeshStandardMaterial({color:0x24313f,metalness:.48,roughness:.42});
 const dark=new T.MeshStandardMaterial({color:0x0f1723,metalness:.37,roughness:.63});
 const cyan=new T.MeshBasicMaterial({color:new T.Color(2,5,7)});
 const white=new T.MeshBasicMaterial({color:new T.Color(8,8,8)});
 const box=(w,h,d,...args)=>mesh(new T.BoxGeometry(w,h,d),...args);
 const amber=new T.MeshBasicMaterial({color:new T.Color(6,2,.38)});
 box(70,.1,50,dark,0,-.23,0);
 for(let n=-12;n<=12;n++){
  box(.019,.008,30,steel,n*2,-.178,0);
  box(50,.008,.019,steel,0,-.178,n*2)
 }
 for(const side of [-1,1]){
  const accent=side===1?amber:cyan;
  for(let n=0;n<6;n++){
   const x=side*(4.6+n*2.98);
   box(.28,9,.5,dark,x,3.6,-5.49);
   box(2.36,.28,.27,dark,x+side*1.43,3.15,-5.61);
   box(2.14,.074,.3,accent,x+side*1.43,3.15,-5.55);
   box(.19,3.35,.2,steel,x+side*.26,1.42,-5.41).rotation.z=side*.28
  }

 }
 for(let i=-10;i<=10;i++){
  box(2.94,10,.2,steel,i*3,4,-6);
  box(.13,10,.29,dark,i*3+1.5,4,-5.94);
  box(2.86,.032,.13,cyan,i*3,1.1,-5.81);
  box(1.3,.07,7,white,i*3,5.6,-1);
  box(.12,.12,18,steel,i*3+1.5,5.5,0)
 }
 for(const side of [-1,1]){
  box(.09,4,.22,cyan,side*3.91,2,-5.49);
  box(.18,4,9,white,side*12,3,0)
 }
 for(let j=0;j<19;j++)box(7.4,.186,.21,dark,0,j*.209,-5.62);
 box(7.36,.064,.16,white,0,4.18,-5.51);
 mesh(new T.CylinderGeometry(3.28,3.34,.17,96),steel,0,-.087,0);
 mesh(new T.CylinderGeometry(3.01,3.02,.022,96),dark,0,0,0);
 for(const r of [3.04,3.23])mesh(new T.TorusGeometry(r,r>3.1?.009:.024,6,128),cyan,0,.005,0).rotation.x=Math.PI/2;
 batchBoxes(scene);
 if(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')){
  const pmrem=new T.PMREMGenerator(renderer);
  const map=pmrem.fromScene(scene,.035,.1,80);
  scene.environment=map.texture;scene.userData.reflections=map;pmrem.dispose()
 }
 const dial=new T.Group();
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  const tick=mesh(new T.BoxGeometry(i%4?.022:.095,.012,.11),i%4?dark:cyan,3.14*Math.sin(a),.005,3.14*Math.cos(a));
  tick.rotation.y=a;dial.add(tick)
 }
 batchBoxes(dial);scene.add(dial);scene.userData.dial=dial;
 return scene
}

export function showroom(renderer,symbol,icon){
 const scene=studioLights(renderer),camera=new T.PerspectiveCamera(40,1,.1,90);
 const stage=$('showcase'),row=$('items'),hue=$('hue'),equip=$('equip');
 const lock=icon('<rect x="5" y="10" width="14" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v4"/>');
 const stats=[
  ['speed','Speed',icon('<path d="M3 19a10 10 0 1 1 18 0H3Zm9-5 5-6M6 11l2 1m4-6v2"/>')],
  ['drift','Drifting',symbol('drift')],['nitro','Nitro',symbol('boost')],
  ['strength','Strength',icon('<path d="m12 2 9 4c0 8-2 12-9 16C5 18 3 14 3 6Zm0 0v20"/>')]
 ];
 $('ratings').innerHTML=stats.map(([,label,svg])=>'<div>'+svg+label+'<b></b><div><span></span></div></div>').join('');
 const cards=new Map(),pending=new Set();
 let current,model,gesture,angle=1,dirty=true,rect;
 const swatches=palette.map((value,i)=>{
  const b=document.createElement('button');
  b.setAttribute('aria-label',['Red','Blue','Green','Orange','White','Black','Gold','Purple','Turquoise'][i]);
  b.style.setProperty('--paint','#'+value.toString(16).padStart(6,'0'));
  b.onclick=()=>paint(value,true);return b
 });
 $('swatches').replaceChildren(...swatches);
 row.replaceChildren();
 for(const m of lineup){
  const b=document.createElement('button');
  b.innerHTML='<small>'+number(m.tier)+'</small><canvas width="320" height="136"></canvas><b>'+m.name+'</b><em>Rec: '+m.recommended+'</em><span></span>';
  b.onclick=()=>select(m);row.append(b);cards.set(m,b);pending.add(m)
 }
 function refresh(){
  $('balance').textContent=data.coins.toLocaleString();
  for(const [m,b] of cards){
   b.setAttribute('aria-pressed',String(m===current));
   b.querySelector('span').innerHTML=m.id===data.body?'Selected':owned(m)?'Owned':lock+m.price.toLocaleString()+' '+symbol('coin')
  }
  equip.disabled=current.id===data.body;
  equip.innerHTML=equip.disabled?'Equipped':owned(current)?'Select car':'Purchase '+current.price.toLocaleString()+' '+symbol('coin')
 }
 function showColor(sync){
  swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(palette[i]===model.color)));
  if(sync)hue.value=Math.round(new T.Color(model.color).getHSL({},T.SRGBColorSpace).h*360)
 }
 function paint(value,sync){
  model.repaint(value);data.paints[current.id]=value;save();showColor(sync);
  pending.add(current)
 }
 hue.oninput=()=>paint(new T.Color().setHSL(hue.valueAsNumber/360,.94,.53,T.SRGBColorSpace).getHex(),false);
 function make(m){
  const c=car(m.id,0,false,data.shader);
  c.shell.position.y=c.lift;c.root.position.y=.035;c.root.userData.roll();
  scene.add(c.root);return c
 }
 function select(m){
  if(model)dispose(model.root);
  current=m;angle=.92;model=make(m);
  $('modelName').textContent=m.name;
  $('modelClass').textContent='Tier '+number(m.tier)+' / '+m.category+' · Rec: '+m.recommended;
  stats.forEach(([key],i)=>{
   const el=$('ratings').children[i],seconds=key==='nitro';
   el.querySelector('b').textContent=seconds?m[key].toFixed(1)+'s':m[key]+' / 100';
   el.querySelector('span').style.width=(seconds?m[key]*40:m[key])+'%'
  });
  refresh();showColor(true);
  centerCard(m,true)
 }
 function centerCard(m,smooth){
  const card=cards.get(m);
  row.scrollTo({left:card.offsetLeft+(card.offsetWidth-row.clientWidth)/2,behavior:smooth?'smooth':'auto'})
 }
 equip.onclick=()=>{
  if(equipCar(current.id))refresh();
  else equip.textContent='Need '+(current.price-data.coins)+' more'
 };
 const move=dir=>select(lineup[(current.tier-1+dir+lineup.length)%lineup.length]);
 $('prevCar').onclick=()=>move(-1);$('nextCar').onclick=()=>move(1);
 stage.onpointerdown=e=>{
  if(e.target!==stage||gesture)return;
  stage.setPointerCapture(e.pointerId);gesture=e
 };
 stage.onpointerup=e=>{
  if(e.pointerId!==gesture?.pointerId)return;
  const dx=e.clientX-gesture.clientX,dy=e.clientY-gesture.clientY;
  gesture=null;
  if(Math.abs(dx)>Math.max(38,Math.abs(dy)))move(dx<0?1:-1)
 };
 stage.onlostpointercapture=stage.onpointercancel=e=>{if(e.pointerId===gesture?.pointerId)gesture=null};
 const observer=new ResizeObserver(()=>dirty=true);observer.observe(stage);
 select(specs[data.body]);

 // Share one renderer and read back only new or repainted thumbnails.
 const w=320,h=136,buffer=new Uint8Array(w*h*4),image=new ImageData(w,h);
 const target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace,samples:2});
 const thumb=new T.PerspectiveCamera(17,w/h,.1,80);
 thumb.position.set(0,2.48,9.5);thumb.lookAt(0,.71,0);
 function snapshot(m){
  const c=m===current?model:make(m);
  model.root.visible=c===model;
  c.root.rotation.y=.99;
  const previous=renderer.getRenderTarget();
  renderer.setRenderTarget(target);renderer.render(scene,thumb);
  renderer.readRenderTargetPixels(target,0,0,w,h,buffer);
  renderer.setRenderTarget(previous);
  for(let y=0;y<h;y++)image.data.set(buffer.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);
  cards.get(m).querySelector('canvas').getContext('2d').putImageData(image,0,0);
  if(c!==model)dispose(c.root);
  model.root.visible=true;pending.delete(m)
 }
 return {
  draw(dt){
   if(pending.size)snapshot(pending.values().next().value);
   if(dirty){
    rect=stage.getBoundingClientRect();dirty=false;centerCard(current,false);
    const width=renderer.domElement.clientWidth,height=renderer.domElement.clientHeight;
    const scale=Math.min(rect.width*.148,rect.height*.245);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/(20*scale)));
    camera.position.set(0,3.02,9.74);camera.lookAt(0,.78,0);
    camera.setViewOffset(width,height,width/2-rect.left-rect.width/2,height/2-rect.top-rect.height/2,width,height)
   }
   if(!gesture)angle+=dt*.19;
   model.root.rotation.y=scene.userData.dial.rotation.y=angle;renderer.render(scene,camera)
  },
  dispose(){
   observer.disconnect();target.dispose();dispose(scene);
   for(const el of [equip,$('nextCar'),$('prevCar')])el.onclick=null;
   stage.onpointerdown=stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=hue.oninput=null;
   row.replaceChildren();$('swatches').replaceChildren()
  }
 }
}
