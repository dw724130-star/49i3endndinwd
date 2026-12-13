import * as T from 'three';
import {data,save,catalog} from './storage.js';
import {buildTrack,names,dispose} from './environments.js';
import {car,pose,drive,bump} from './vehicles.js';
import {pipeline} from './shaders.js?v=2';
import {effects} from './effects.js';
import {controls,tilt} from './controls.js';
import {unlock,tone,volume,sound} from './audio.js';

const $=id=>document.getElementById(id),main=document.querySelector('main'),summary=$('summary');
const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
$('settings').innerHTML=icon('<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 2.6 2 .9 2.5-1.2 2.1 3.5-2 2v4.3l2 2-2.1 3.5-2.6-1.2-2 .9L14 22h-4l-.8-2.7-2-.9-2.5 1.2-2.1-3.5 2-2V9.8l-2-2 2.1-3.5 2.5 1.2 2-.9Z"/>');
$('garageBtn').innerHTML=icon('<path d="M2 21V8l10-5 10 5v13H2Zm4 0V11h12v10M6 15h12M6 18h12"/>')+'Garage';
const mountain=icon('<path d="M1 19 9 5l5 9 3-5 6 10H1Zm5-9 3 2 2-3"/>');
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
const camera=new T.PerspectiveCamera(50,1,.075,1550),V=T.Vector3;
let state='Menu',world,fx,cars=[],player,time=0,elapsed=0,count=0,checkpoint=1,earned=0,drifting=0,place=1,tab='body',post,warp=0;
let quality,ratio,avg=1/60,adjustAt=0,previous=0;
const cap=()=>Math.min(devicePixelRatio,[1,1.45,2][quality]);
function resize(){
 const {clientWidth:w,clientHeight:h}=$('world');
 if(!w||!h)return;
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);post?.resize(w,h,ratio);
 if(post&&(state==='Paused'||state==='Results'))view(0)
}
addEventListener('resize',resize);
function load(race=false,preserve=false){
 // Recreate GPU resources while retaining the current race and wallet.
 const previousCars=preserve?cars:[],taken=preserve?fx?.coins.map(c=>c.taken):null;
 post?.dispose();post=null;
 if(world){dispose(world.scene);renderer.renderLists.dispose()}
 quality=data.quality;ratio=cap();resize();
 world=buildTrack(data.track,quality,data.shader);fx=null;cars=[];
 for(let i=0;i<(race?6:1);i++){
  const c=car(i?i%3:data.body,i?0:data.paint,i,world.night&&!i,data.shader);
  if(!race)c.x=0;
  if(previousCars[i]){
   const {root,shell,wheels,...motion}=previousCars[i];
   Object.assign(c,motion);c.root.visible=root.visible
  }
  cars.push(c);world.scene.add(c.root);pose(c,world)
 }
 player=cars[0];if(race)fx=effects(world,quality);
 if(taken)fx.coins.forEach((coin,i)=>coin.taken=taken[i]);
 post=pipeline(renderer,world.scene,camera,data.shader)
}
function screenState(next){
 state=next;input.clear();
 const drive=['Racing','Paused','Results'].includes(next);
 main.classList.toggle('drive',drive);
 document.querySelector('header').hidden=drive;
 $('options').hidden=$('menu').hidden=next!=='Menu';
 $('garage').hidden=next!=='Garage';$('hud').hidden=next!=='Racing';
 $('bank').textContent=data.coins.toLocaleString();
 $('track').innerHTML=mountain+'Track<b>'+names[data.track]+'</b>';
 $('steer').hidden=data.scheme!==0;$('wheel').hidden=data.scheme!==1;
 if(!['Paused','Results'].includes(next))summary.close();
 if(next!=='Racing')sound(null)
}
function format(t){
 const ticks=Math.round(t*100);
 return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0')
}
const recordKey=(track=data.track)=>['world2',track,data.mode,data.difficulty].join('-');
async function start(){
 if(data.scheme===2&&!await tilt()){data.scheme=0;$('scheme').selectedIndex=0;save()}
 unlock();load(true);screenState('Racing');
 elapsed=earned=drifting=warp=0;checkpoint=1;count=3;place=6;
 $('message').textContent='3'
}
function showSummary(title,description){
 summary.querySelector('h2').textContent=title;summary.querySelector('p').textContent=description;
 $('resume').hidden=state!=='Paused';$('again').textContent=state==='Paused'?'Restart':'Race again';
 summary.showModal()
}
function pause(){
 if(state!=='Racing')return;
 screenState('Paused');showSummary('Paused',names[data.track]+'   ·   '+format(elapsed))
}
function finish(lost){
 const prize=lost?0:[300,210,150,100,70,40][place-1];
 earned+=prize;data.coins+=earned;
 const key=recordKey();
 if(!lost)data.best[key]=Math.min(data.best[key]||Infinity,elapsed);
 const saved=save();screenState('Results');
 showSummary(lost?'Eliminated':['1st','2nd','3rd','4th','5th','6th'][place-1]+' place',
 names[data.track]+'  ·  '+format(elapsed)+(data.best[key]?'\nBest time  '+format(data.best[key]):'')+
 '\n\nPlacement  +'+prize+'   ·   On track  +'+(earned-prize)+'\nTotal earned  '+earned+' coins'+(saved?'':'\nStorage unavailable. Progress lasts this session.'))
}
const input=controls(pause,()=>{if(state==='Racing'){data.camera=(data.camera+1)%3;$('camera').selectedIndex=data.camera;save()}});
$('world').addEventListener('webglcontextlost',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('blur',pause);
document.addEventListener('pointerdown',unlock,{once:true});
document.addEventListener('click',e=>{if(e.target.closest('button')){unlock();tone()}},true);
$('pause').onclick=pause;$('start').onclick=$('again').onclick=start;
$('resume').onclick=()=>screenState('Racing');
summary.oncancel=e=>{e.preventDefault();if(state==='Paused')screenState('Racing')};
$('quit').onclick=()=>{load();screenState('Menu')};
$('track').onclick=()=>{
 $('courses').replaceChildren();
 names.forEach((name,i)=>{
  const b=document.createElement('button');
  const best=data.best[recordKey(i)];
  b.textContent=(i+1)+'   '+name+(best?'   '+format(best):'');b.classList.toggle('selected',i===data.track);
  b.onclick=()=>{data.track=i;save();$('levels').close();load();screenState('Menu')};$('courses').append(b)
 });$('levels').showModal()
};
function garage(){
 screenState('Garage');$('tabs').replaceChildren();$('items').replaceChildren();
 for(const k in catalog){
  const button=document.createElement('button');button.textContent=k[0].toUpperCase()+k.slice(1);
  button.classList.toggle('selected',tab===k);button.onclick=()=>{tab=k;garage()};$('tabs').append(button)
 }
 catalog[tab].forEach(([name,price],i)=>{
  const equipped=data[tab]===i,owned=!price||data.owned.includes(tab+i);
  const b=document.createElement('button');
  b.innerHTML=name+'<em>'+(equipped?'Equipped':owned?'Equip':price+' ₵')+'</em>';
  b.classList.toggle('selected',equipped);
  b.onclick=()=>{
   if(!owned){
    if(data.coins<price){b.querySelector('em').textContent='Need '+(price-data.coins)+' more';return}
    data.coins-=price;data.owned.push(tab+i)
   }
   data[tab]=i;save();
   if(tab==='body'||tab==='paint'){dispose(player.root);player=cars[0]=car(data.body,data.paint,0,world.night,data.shader);player.x=0;world.scene.add(player.root);pose(player,world)}
   garage()
  };$('items').append(b)
 })
}
$('garageBtn').onclick=garage;$('back').onclick=()=>screenState('Menu');
$('settings').onclick=$('adjust').onclick=()=>$('prefs').showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('prefs').onclose=()=>{

 screenState(state)
};
for(const el of document.querySelectorAll('select,input')){
 const k=el.id,prop=el.type==='checkbox'?'checked':el.type==='range'?'valueAsNumber':'selectedIndex';
 el[prop]=data[k];
 el.oninput=async()=>{
  if(k==='scheme'&&el.selectedIndex===2&&!await tilt()){el.selectedIndex=0;alert('Tilt unavailable. Using touch buttons.')}
  data[k]=el[prop];save();volume();
  if(k==='quality'||k==='shader'){
   load(!!fx,true);fx?.update(0,time,player);view(0)
  }
 }
}

function scrape(c,p){
 if(c.contact>0)return;
 c.contact=.19;fx.sparks(p);
 if(c===player)tone(0,.095)
}
function step(dt){
 const keys=input.read(),active=cars.filter(c=>!c.out&&!c.finished);
 for(const c of active){
  const wall=drive(c,keys,cars,world,data.difficulty,dt);
  if(wall)scrape(c,world.frame(c.s).at(c.x+wall*1.14,.5))
 }
 for(let pass=0;pass<3;pass++)for(const a of active)for(const b of active){
  if(a.index>=b.index)continue;
  const impact=bump(a,b);
  if(impact>5)scrape(a,world.frame((a.s+b.s)/2).at((a.x+b.x)/2,.51))
 }
 for(const c of active){
  pose(c,world,dt);
  if(c.s>=world.length){c.finished=true;c.root.visible=c===player}
 }
 if(data.mode&&checkpoint<=5){
  active.sort((a,b)=>b.s-a.s);
  if(active.length>1&&active[0].s>=world.length*checkpoint/6){
   const last=active.at(-1);last.out=true;last.root.visible=false;
   checkpoint++;tone(320,.19)
  }
 }
}
function race(dt){
 const c=player;
 if(count>0){
  const before=Math.ceil(count);count-=dt;
  if(before!==Math.ceil(count)){tone(count<=0?990:620);$('message').textContent=count<=0?'GO':Math.ceil(count)}
  fx.update(0,time,c);return
 }
 elapsed+=dt;
 const n=Math.ceil(dt*90)||1;
 for(let i=0;i<n&&!c.out&&!c.finished;i++)step(dt/n);
 if(c.drift){drifting+=dt*8;earned+=Math.floor(drifting);drifting%=1}
 for(const o of cars)if(!o.out&&!o.finished)fx.trail(o,dt,time);
 const coins=fx.update(dt,time,c);if(coins){earned+=coins;tone(970,.17)}
 place=1+cars.filter(o=>o!==c&&!o.out&&(o.finished||o.s>c.s)).length;
 $('message').textContent=elapsed<.7?'GO':'';
 sound(c);
 if(c.finished||c.out)finish(c.out)
}
function hud(){
 $('rank').textContent=place;$('earned').textContent=earned;document.querySelector('time').textContent=format(elapsed);
 $('speed').innerHTML=Math.round(player.v*(data.units?2.237:3.6))+' <small>'+(data.units?'MPH':'KM/H')+'</small>';
 $('field').textContent=cars.filter(c=>!c.out).length;$('fuel').value=player.fuel;$('distance').value=player.s/world.length
}
function view(dt){
 const c=player,portrait=camera.aspect<=1;
 if(state==='Menu'||state==='Garage'){
  const a=state==='Garage'?time*.22:(data.track===1?-.85:.42)+.11*Math.sin(time*.24);
  const radius=portrait?Math.max(10.2,6.7/camera.aspect):Math.max(7.15,12.65/camera.aspect);
  const offset=new V(Math.sin(a),0,-Math.cos(a)).multiplyScalar(radius);
  const shift=new V(Math.cos(a),0,Math.sin(a)).multiplyScalar(portrait?0:radius*camera.aspect*.11);
  const target=new V(0,portrait?(state==='Garage'?-.75:1.66):1.04,0).add(shift);
  camera.position.copy(c.root.localToWorld(offset.add(shift).setY(portrait?(state==='Garage'?1.2:2.86):2.18)));
  camera.lookAt(c.root.localToWorld(target));camera.fov=portrait?48:39
 }else{
  const hood=data.camera===1,far=data.camera===2;
  const r=world.frame(c.s),eye=r.at(c.x,hood?1.48:far?5.2:3.35).addScaledVector(r.f,hood?.54:far?-11:-8.1);
  camera.position.copy(eye);
  camera.lookAt(world.frame(c.s+10).at(c.x*.86,hood?1.25:.24));
  warp=T.MathUtils.damp(warp,c.turbo?1:0,9,dt);
  camera.fov=57+Math.min(21,c.v*.283)+warp*7
 }
 camera.updateProjectionMatrix();world.update(c.root.position,dt);post.render(c.turbo?warp:0,dt)
}
function loop(now){
 requestAnimationFrame(loop);
 const real=Math.min(.1,(now-previous)/1000);previous=now;
 if(document.hidden)return;
 if(state==='Paused'||state==='Results')return;
 time+=real;
 if(state==='Racing'){race(real);hud()}
 avg+=(real-avg)*.045;
 if(time>adjustAt){
  adjustAt=time+2;
  const next=T.MathUtils.clamp(ratio+(avg>.022?-.15:avg<.0175?.075:0),.7,cap());
  if(next!==ratio){ratio=next;resize()}
 }
 view(real)
}
load();screenState('Menu');view(0);$('loading').hidden=true;main.hidden=false;requestAnimationFrame(loop);
