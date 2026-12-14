import {canisters,supply} from './nitro.js';
import * as T from 'three';
import {data,save,catalog} from './storage.js';
import {buildTrack,names,dispose} from './environments.js?v=7';
import {minimap} from './minimap.js?v=6';
import {car,pose,drive,bump,startTiming,trackLap,standings} from './vehicles.js?v=7';
import {pipeline,reflections} from './shaders.js?v=6';
import {effects,glowColors} from './effects.js?v=6';
import {controls,tilt} from './controls.js?v=6';
import {unlock,tone,volume,sound,soundtrack,pickup,impact,level} from './audio.js';

const $=id=>document.getElementById(id),main=document.querySelector('main'),summary=$('summary');
const icon=path=>'<svg stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
$('settings').innerHTML=icon('<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 2.6 2 .9 2.5-1.2 2.1 3.5-2 2v4.3l2 2-2.1 3.5-2.6-1.2-2 .9L14 22h-4l-.8-2.7-2-.9-2.5 1.2-2.1-3.5 2-2V9.8l-2-2 2.1-3.5 2.5 1.2 2-.9Z"/>');
$('garageBtn').innerHTML=icon('<path d="M2 21V8l10-5 10 5v13H2Zm4 0V11h12v10M6 15h12M6 18h12"/>')+'Garage';
$('adjust').insertAdjacentHTML('afterbegin',$('settings').innerHTML);
const symbol=name=>icon('<use href="#ic-'+name+'"/>');
const totalLaps=3,grid=[0,3,2,1,0,3,1,2,0,3,2,1];
let preview,previewSkin;
const ordinal=n=>n+(['th','st','nd','rd'][n]||'th');
let drawMap,finalUntil=0;
const mountain=icon('<path d="M1 19 9 5l5 9 3-5 6 10H1Zm5-9 3 2 2-3"/>');
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
const camera=new T.PerspectiveCamera(50,1,.075,1550),V=T.Vector3;
let state='Menu',world,fx,cars=[],player,time=0,elapsed=0,count=0,checkpoint=1,earned=0,drifting=0,place=1,tab='body',post,warp=0;
let quality,ratio,avg=1/60,adjustAt=0,previous=0;
const cap=()=>Math.min(devicePixelRatio,[1,1.45,1.75][quality]);
function resize(){
 const {clientWidth:w,clientHeight:h}=$('world');
 if(!w||!h)return;
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);post?.resize(w,h,ratio);
 if(post&&(state==='Paused'||state==='Results'))view(0)
}
addEventListener('resize',resize);
function load(race=false,preserve=false){
 // Recreate GPU resources while retaining the current race and wallet.
 const delays=preserve?world?.supply?.cells.map(cell=>cell.delay):null;
 const previousCars=preserve?cars:[],taken=preserve?fx?.coins.map(c=>c.taken):null;
 post?.dispose();post=null;
 preview=null;
 if(world){dispose(world.scene);renderer.renderLists.dispose()}
 quality=data.quality;ratio=cap();avg=1/60;adjustAt=time+1;resize();
 world=buildTrack(data.track,quality,data.shader);fx=null;cars=[];
 reflections(renderer,world.scene,world.lighting);
 for(let i=0;i<(race?grid.length:1);i++){
  const c=car(i?grid[i]:data.body,i?0:data.paint,i,world.night&&!i,data.shader);
  if(!race)c.x=0;else if(!previousCars[i])startTiming(c,world.length,data.difficulty);
  if(previousCars[i]){
   const {root,shell,wheels,...motion}=previousCars[i];
   Object.assign(c,motion);c.root.visible=root.visible
  }
  cars.push(c);world.scene.add(c.root);pose(c,world)
 }
 player=cars[0];
 drawMap=race?minimap($('minimap'),world.samples):null;
 if(race){
  fx=effects(world,quality);world.supply=supply(world,data.tank);
  if(delays)world.supply.cells.forEach((cell,i)=>cell.delay=delays[i])
 }else if(state==='Garage'&&tab==='tank')showTank(previewSkin??data.tank);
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
 $('track').innerHTML=mountain+'Track<b>'+names[data.track]+'</b>'+symbol('next');
 $('steer').hidden=data.scheme!==0;$('wheel').hidden=data.scheme!==1;
 if(!['Paused','Results'].includes(next))summary.close();
 soundtrack(next==='Paused'||(next==='Racing'&&count>0));
 if(next!=='Racing')sound(null)
}
function format(t){
 const ticks=Math.round(t*100);
 return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0')
}
const recordKey=(track=data.track)=>['world4',totalLaps,track,data.mode,data.difficulty].join('-');
async function start(){
 if(data.scheme===2&&!await tilt()){data.scheme=0;$('scheme').selectedIndex=0;save()}
 unlock();load(true);
 elapsed=earned=drifting=warp=finalUntil=0;checkpoint=1;count=3;place=cars.length;screenState('Racing');
 $('message').textContent='3'
}
function showSummary(title,description){
 const paused=state==='Paused';
 $('summaryTitle').textContent=title;
 $('venue').textContent=names[data.track];
 $('pausePosition').textContent=ordinal(place)+' / '+cars.length;
 $('pauseLap').textContent=player.currentLap+' / '+totalLaps;
 $('pauseBest').textContent=Number.isFinite(player.bestLap)?format(player.bestLap):'--:--.--';
 $('pauseCoins').textContent=earned;
 $('details').textContent=description;
 $('resume').hidden=!paused;
 $('again').querySelector('span').textContent=paused?'Restart race':'Race again';
 $('again').classList.toggle('go',!paused);
 $('podium').hidden=paused;
 if(!paused){
  $('podium').replaceChildren();
  standings(cars).forEach((c,i)=>{
   const row=document.createElement('li');
   row.classList.toggle('you',c===player);
   row.style.setProperty('--paint','#'+c.color.toString(16).padStart(6,'0'));
   const name=c===player?'You':'Rival '+c.index;
   row.innerHTML='<b>'+ordinal(i+1)+'</b><span>'+name+'</span><time>'+(c.out?'Knocked out':c.finished?format(c.finishTime):'DNF')+'</time>';
   $('podium').append(row)
  })
 }
 summary.showModal()
}
function pause(){
 if(state!=='Racing')return;
 screenState('Paused');showSummary('Paused','Race time  '+format(elapsed))
}
function finish(){
 // Complete the remaining AI field with the same physics, without delaying
 // the player for a slower rival or attributing that time to the player.
 let clock=player.finishTime;
 while(clock-player.finishTime<300&&cars.some(c=>!c.finished&&!c.out)){
  step(1/90,clock,true);clock+=1/90
 }
 place=standings(cars).indexOf(player)+1;
 const prize=player.out?0:[300,210,150,100,70,55,45,35,30,25,20,15][place-1];
 data.coins+=earned+prize;
 const key=recordKey();
 if(!player.out)data.best[key]=Math.min(data.best[key]||Infinity,elapsed);
 const saved=save();screenState('Results');
 showSummary(ordinal(place)+' place',
  'Race time  '+format(elapsed)+(data.best[key]?'   /   Best  '+format(data.best[key]):'')+
  '\n'+(player.out?'Knocked out':('Placement +'+prize))+'   /   Total earned  '+(earned+prize)+' coins'+(saved?'':'\nStorage unavailable. Progress lasts this session.'))
}
const input=controls(pause,()=>{if(state==='Racing'){data.camera=(data.camera+1)%3;$('camera').selectedIndex=data.camera;save()}},()=>{
 if(state==='Racing'&&player.fuel>0)player.nitroOn=!player.nitroOn
});
$('world').addEventListener('webglcontextlost',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('blur',pause);
for(const event of ['pointerdown','touchend','keydown'])document.addEventListener(event,unlock,{capture:true,passive:true});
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
function showTank(skin){
 if(preview)dispose(preview);
 previewSkin=skin;preview=canisters(skin,1);
 preview.setMatrixAt(0,new T.Matrix4());preview.instanceMatrix.needsUpdate=true;
 world.scene.add(preview)
}
function garage(){
 if(tab==='tank')showTank(previewSkin??data.tank);
 else if(preview){dispose(preview);preview=null;previewSkin=undefined}
 screenState('Garage');$('tabs').replaceChildren();$('items').replaceChildren();
 for(const k in catalog){
  const button=document.createElement('button');button.textContent=({tank:'Nitro Skins',nitro:'Flames'})[k]||k[0].toUpperCase()+k.slice(1);
  button.classList.toggle('selected',tab===k);button.onclick=()=>{tab=k;garage()};$('tabs').append(button)
 }
 catalog[tab].forEach(([name,price],i)=>{
  const equipped=data[tab]===i,owned=!price||data.owned.includes(tab+i);
  const b=document.createElement('button');
  if(tab==='underglow'){
   const swatch=document.createElement('span');swatch.className='swatch';
   swatch.style.background=i===5?'linear-gradient(115deg,#ff4a61,#dcff22,#05eeea,#b72eff)':'#'+glowColors[i].toString(16).padStart(6,'0');
   b.append(swatch)
  }
  const inspecting=tab==='tank'&&previewSkin===i;
  b.insertAdjacentHTML('beforeend',name+'<em>'+(tab==='tank'&&!inspecting?(equipped?'Equipped':'Preview'):equipped?'Equipped':owned?'Equip':price+' '+symbol('coin'))+'</em>');
  b.classList.toggle('selected',tab==='tank'?inspecting:equipped);
  b.onclick=()=>{
   if(tab==='tank'&&!inspecting){previewSkin=i;garage();return}
   if(equipped)return;
   if(!owned){
    if(data.coins<price){b.querySelector('em').textContent='Need '+(price-data.coins)+' more';return}
    data.coins-=price;data.owned.push(tab+i)
   }
   data[tab]=i;save();
   if(tab==='body'||tab==='paint'||tab==='tank'){dispose(player.root);player=cars[0]=car(data.body,data.paint,0,world.night,data.shader);player.x=0;world.scene.add(player.root);pose(player,world)}
   garage()
  };$('items').append(b)
 })
}
$('garageBtn').onclick=garage;$('back').onclick=()=>{
 if(preview){dispose(preview);preview=null;previewSkin=undefined}
 screenState('Menu')
};
$('settings').onclick=$('adjust').onclick=()=>$('prefs').showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('prefs').onclose=()=>{

 screenState(state)
};
for(const el of document.querySelectorAll('select,input')){
 const k=el.id,prop=el.type==='checkbox'?'checked':el.type==='range'?'valueAsNumber':'selectedIndex';
 el[prop]=data[k];
 if(k==='sensitivity')$('sensitivityValue').textContent=data[k].toFixed(1)+'x';
 el.oninput=async()=>{
  if(k==='scheme'&&el.selectedIndex===2&&!await tilt()){el.selectedIndex=0;alert('Tilt unavailable. Using touch buttons.')}
  data[k]=el[prop];save();volume();
  if(k==='sensitivity')$('sensitivityValue').textContent=data[k].toFixed(1)+'x';
  if(k==='quality'||k==='shader'){
   load(!!fx,true);fx?.update(0,time,player);view(0)
  }
 }
}

function scrape(c,p){
 if(c.contact>0)return;
 c.contact=.19;fx.sparks(p);
 if(c===player)impact()
}
function burst(point,c,color){
 fx.burst(point,c,color);
 if(c===player)pickup()
}
function step(dt,clock,simulating=false){
 const keys=simulating?null:input.read();
 const active=cars.filter(c=>!c.finished&&(!c.out||c===player));
 for(const c of active){
  c.previous=c.s;
  const wall=drive(c,keys,cars,world,data.difficulty,dt);
  if(!simulating&&wall)scrape(c,world.frame(c.s).at(c.x+wall*1.14,.5))
 }
 for(let pass=0;pass<3;pass++)for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
  const a=active[i],b=active[j];
  if(a.out||b.out)continue;
  const impulse=bump(a,b,world.length);
  if(!simulating&&impulse>5)scrape(a,world.frame(a.s).at((a.x+b.x)/2,.51))
 }
 world.supply.collect(active,dt,simulating?null:burst);
 for(const c of active){
  const crossed=trackLap(c,c.previous,world.length,totalLaps,clock,dt);
  if(!simulating)pose(c,world,dt);
  if(c.finished)c.root.visible=c===player;
  if(c===player&&crossed&&!c.finished){
   for(const coin of fx.coins)coin.taken=false;
   if(c.currentLap===totalLaps){finalUntil=c.lapStart+2.25;tone(1175,.32)}
  }
 }
 // Final-lap knockouts lock a place. A knocked-out player can drive to the flag.
 if(data.mode&&checkpoint<cars.length){
  const field=standings(cars.filter(c=>!c.out));
  if(field[0].progress>=totalLaps-1+checkpoint/cars.length){
   const last=field.at(-1);
   last.out=true;last.elimination=checkpoint++;
   if(last!==player)last.root.visible=false;
   if(!simulating)tone(320,.19)
  }
 }
}
function race(dt){
 const c=player;
 if(count>0){
  const before=Math.ceil(count);count-=dt;
  if(count<=0)soundtrack(false);
  if(before!==Math.ceil(count)){tone(count<=0?990:620);$('message').textContent=count<=0?'GO':Math.ceil(count)}
  fx.update(0,time,c);return
 }
 const n=Math.ceil(dt*90)||1;
 for(let i=0;i<n&&!c.finished;i++){
  step(dt/n,elapsed);elapsed+=dt/n
 }
 if(c.finished)elapsed=c.finishTime;
 if(c.drift){drifting+=dt*8;earned+=Math.floor(drifting);drifting%=1}
 for(const o of cars)if(!o.out&&!o.finished&&o.root.position.distanceToSquared(c.root.position)<32400)fx.trail(o,dt,time);
 const coins=fx.update(dt,time,c);if(coins){earned+=coins;pickup()}
 place=standings(cars).indexOf(c)+1;
 $('message').textContent=elapsed<.7?'GO':elapsed<finalUntil?'FINAL LAP':'';
 sound(c);
 if(c.finished)finish()
}
let lastSpeed,lastUnits;
function hud(){
 $('rank').textContent=ordinal(place);$('earned').textContent=earned;
 $('lap').textContent='LAP '+player.currentLap+' / '+totalLaps;
 $('stats').querySelector('time').textContent=format(elapsed);
 const speed=Math.round(player.v*(data.units?2.237:3.6));
 if(speed!==lastSpeed||data.units!==lastUnits){
  $('speed').innerHTML=speed+' <small>'+(data.units?'MPH':'KM/H')+'</small>';
  lastSpeed=speed;lastUnits=data.units
 }
 $('field').textContent=cars.length;$('fuel').value=player.fuel;
 $('distance').value=player.progress/totalLaps;
 $('reserve').textContent=Math.round(player.fuel)+'%';
 $('bars').classList.toggle('active',player.nitroOn);
 $('nitroToggle').setAttribute('aria-pressed',String(player.nitroOn));
 $('pedals').style.setProperty('--charge',player.fuel+'%')
}
const offset=new V(),shift=new V(),target=new V();
let cameraRow,lookRow;
function view(dt){

 const c=player,portrait=camera.aspect<=1;
 if(state==='Menu'||state==='Garage'){
  const a=state==='Garage'?time*.22:(data.track===1?-.85:.42)+.11*Math.sin(time*.24);
  const radius=portrait?Math.max(10.2,6.7/camera.aspect):Math.max(7.15,12.65/camera.aspect);
  offset.set(Math.sin(a),0,-Math.cos(a)).multiplyScalar(radius);
  shift.set(Math.cos(a),0,Math.sin(a)).multiplyScalar(portrait?0:radius*camera.aspect*.11);
  target.set(0,portrait?(state==='Garage'?-.75:1.66):1.04,0).add(shift);
  camera.position.copy(c.root.localToWorld(offset.add(shift).setY(portrait?(state==='Garage'?1.2:2.86):2.18)));
  camera.lookAt(c.root.localToWorld(target));camera.fov=portrait?48:39
 }else{
  const hood=data.camera===1,far=data.camera===2;
  const r=cameraRow=world.frame(c.s,cameraRow),eye=r.at(c.x,hood?1.48:far?5.2:3.35,offset).addScaledVector(r.f,hood?.54:far?-11:-8.1);
  camera.position.copy(eye);
  lookRow=world.frame(c.s+10,lookRow);camera.lookAt(lookRow.at(c.x*.86,hood?1.25:.24,target));
  warp=T.MathUtils.damp(warp,c.turbo?1:0,9,dt);
  camera.fov=57+Math.min(21,c.v*.283)+warp*7
 }
 for(const racer of cars)if(racer.root.visible){
  const info=racer.root.userData,distance=racer.root.position.distanceToSquared(camera.position);
  if(!info.detail||info.detail(distance))info.roll();
  info.illuminate(racer,time,distance)
 }
 if(preview&&state==='Garage'){
  preview.position.set(portrait?0:.81,portrait?.41:.32,-2.25).applyQuaternion(camera.quaternion).add(camera.position);
  preview.quaternion.copy(camera.quaternion);preview.rotateZ(-.31);preview.rotateY(time*1.65);
  preview.scale.setScalar(portrait?.31:.341)
 }
 camera.updateProjectionMatrix();world.update(camera.position,dt);
 world.supply?.draw(time,camera.position);
 post.render(c.turbo?warp:0,dt);
 if(state==='Racing')drawMap(cars,time)
}
function loop(now){
 requestAnimationFrame(loop);
 const real=Math.min(.1,(now-previous)/1000);previous=now;
 if(document.hidden)return;
 if($('prefs').open)$('signal').value=level();
 if(state==='Paused'||state==='Results')return;
 time+=real;
 if(state==='Racing'){race(real);hud()}
 avg+=(real-avg)*.045;
 if(time>adjustAt){
  adjustAt=time+2;
  const next=T.MathUtils.clamp(ratio+(avg>.018?-.15:avg<.0175?.075:0),.7,cap());
  if(next!==ratio){ratio=next;resize()}
 }
 view(real)
}
load();screenState('Menu');view(0);$('loading').hidden=true;main.hidden=false;requestAnimationFrame(loop);
