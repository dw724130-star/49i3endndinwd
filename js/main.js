// Reuse loaded circuits, model buffers, particle pools and fixed-step scratch space.
// Sample packed road frames, cull spatial batches and draw merged rival shells.
// One snapped sun shadow, half-size bloom and frame-time-driven resolution scaling.
import {clearAssets} from './resources.js?v=15';
import {supply} from './nitro.js?v=15';
import * as T from 'three';
import {data,save,difficulties,racePayout} from './storage.js';
import {buildTrack,names,dispose,roadFrame} from './environments.js?v=15';
import {minimap} from './minimap.js?v=15';
import {showroom} from './garage.js?v=15';
import {car,pose,drive,bump,startTiming,trackLap,standings,positionOf} from './vehicles.js?v=15';
import {pipeline,reflections} from './shaders.js?v=15';
import {effects,atmosphere} from './effects.js?v=15';
import {controls,tilt} from './controls.js?v=15';
import {unlock,tone,volume,sound,soundtrack,pickup,impact,level} from './audio.js?v=15';

const $=id=>document.getElementById(id),main=document.querySelector('main'),summary=$('summary');
const icon=path=>'<svg stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
$('settings').innerHTML=icon('<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 2.6 2 .9 2.5-1.2 2.1 3.5-2 2v4.3l2 2-2.1 3.5-2.6-1.2-2 .9L14 22h-4l-.8-2.7-2-.9-2.5 1.2-2.1-3.5 2-2V9.8l-2-2 2.1-3.5 2.5 1.2 2-.9Z"/>');
$('garageBtn').innerHTML=icon('<path d="M2 21V8l10-5 10 5v13H2Zm4 0V11h12v10M6 15h12M6 18h12"/>')+'Garage';
$('adjust').insertAdjacentHTML('afterbegin',$('settings').innerHTML);
const symbol=name=>icon('<use href="#ic-'+name+'"/>');
const stillRacing=c=>!c.finished&&!c.out;
const totalLaps=3,grid=[0,3,2,1,4,7,1,2,0,3,6,5];
let weather;
const suffix=['th','st','nd','rd'],ordinal=n=>n+(suffix[n]||'th');
let drawMap,finalUntil=0;
const mountain=icon('<path d="M1 19 9 5l5 9 3-5 6 10H1Zm5-9 3 2 2-3"/>');
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
const camera=new T.PerspectiveCamera(50,1,.075,1550),V=T.Vector3;
let state='Menu',world,fx,cars=[],player,time=0,elapsed=0,count=0,checkpoint=1,earned=0,trackCoins=0,drifting=0,place=1,post,warp=0;
let quality,ratio,avg=1/60,adjustAt=0,previous=0;
const cap=()=>Math.min(window.devicePixelRatio||1,quality===0?1:1.5);
let actors,loadedTrack=-1,loadedShader=-1,stable=0;
const size=new T.Vector2(),roadHit=roadFrame(),hitPoint=new V(),active=[],field=[];
const cameraMatrix=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(new V(),4.5);
addEventListener('pagehide',event=>{if(!event.persisted)clearAssets()});
function resize(){
 const {clientWidth:w,clientHeight:h}=$('world');
 if(!w||!h)return;
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer.getSize(size);
 if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
 if(size.x!==w||size.y!==h)renderer.setSize(w,h,false);
 post?.resize(w,h,ratio);
 if(post&&(state==='Paused'||state==='Results'))view(0)
}
addEventListener('resize',resize);
function load(race=false,preserve=false){
 // Recreate GPU resources while retaining the current race and wallet.
 const delays=preserve?world?.supply?.cells.map(cell=>cell.delay):null;
 const previousCars=preserve?cars:[],taken=preserve?fx?.coins.map(c=>c.taken):null;
 // On restart only the actors, pickup and particle state need replacing.
 const rebuild=loadedTrack!==data.track||quality!==data.quality||loadedShader!==data.shader;
 if(rebuild){
  post?.dispose();post=null;
  if(world)dispose(world.scene);
  quality=data.quality;loadedTrack=data.track;loadedShader=data.shader;
  ratio=cap();avg=1/60;resize();
  world=buildTrack(data.track,quality,data.shader);
  reflections(renderer,world.scene,world.lighting);
  weather=atmosphere(world,quality);
  post=pipeline(renderer,world.scene,camera,data.shader)
 }else dispose(actors);
 renderer.renderLists.dispose();
 actors=new T.Group();actors.userData.eye=world.scene.userData.eye;world.scene.add(actors);
 fx=null;world.supply=null;cars=[];active.length=field.length=0;
 adjustAt=time+1;stable=0;
 for(let i=0;i<(race?grid.length:1);i++){
  const c=car(i?grid[i]:data.body,i,world.night&&!i,data.shader);
  if(!race)c.x=0;else if(!previousCars[i])startTiming(c,world.length,data.difficulty);
  if(previousCars[i]){
   const {root,shell,wheels,repaint,...motion}=previousCars[i];
   Object.assign(c,motion);c.root.visible=root.visible
  }
  cars.push(c);actors.add(c.root);pose(c,world)
 }
 player=cars[0];
 drawMap=race?minimap($('minimap'),world.samples):null;
 if(race){
  const dynamic={...world,scene:actors};
  fx=effects(dynamic,quality);world.supply=supply(dynamic);
  if(delays)world.supply.cells.forEach((cell,i)=>cell.delay=delays[i])
 }
 if(taken)fx.coins.forEach((coin,i)=>coin.taken=taken[i]);
}
function screenState(next){
 state=next;input.clear();
 const drive=['Racing','Paused','Results'].includes(next);
 main.classList.toggle('drive',drive);
 main.classList.toggle('shopping',next==='Garage');
 document.querySelector('header').hidden=drive||next==='Garage';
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
const recordKey=(track=data.track)=>['world5',totalLaps,track,data.mode,data.difficulty].join('-');
async function start(){
 if(data.scheme===2&&!await tilt()){data.scheme=0;$('scheme').selectedIndex=0;save()}
 unlock();load(true);
 elapsed=earned=trackCoins=drifting=warp=finalUntil=0;checkpoint=1;count=3;place=cars.length;screenState('Racing');
 $('field').textContent=cars.length;hud();$('message').textContent='3'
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
 $('payout').hidden=$('podium').hidden=paused;
 $('raceStats').hidden=!paused;
 summary.scrollTop=0;
 if(!paused){
  const payout=player.payout;
  $('prize').textContent=payout.prize.toLocaleString();
  $('bonusTier').textContent=difficulties[data.difficulty]+' · '+payout.multiplier+'×';
  $('bonus').textContent='+'+payout.bonus.toLocaleString();
  $('collected').textContent='+'+payout.trackCoins.toLocaleString();
  $('driftReward').hidden=!payout.driftCoins;
  $('driftCoins').textContent='+'+payout.driftCoins.toLocaleString();
  $('totalEarned').textContent=payout.total.toLocaleString();
  $('podium').replaceChildren();
  $('podium').scrollTop=0;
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
 // A new race creates a fresh player. Menu changes and repeat finish
 // callbacks cannot credit this car twice.
 if(state!=='Racing'||!player.finished||player.completedLaps!==totalLaps||player.payout)return;
 place=standings(cars).indexOf(player)+1;
 player.payout=racePayout(place,data.difficulty,trackCoins,earned-trackCoins);
 data.coins+=player.payout.total;
 const key=recordKey();
 if(!player.out)data.best[key]=Math.min(data.best[key]||Infinity,elapsed);
 const saved=save();
 screenState('Results');

 // Finish slower rivals only after banking the player's locked result.
 let clock=player.finishTime;
 while(clock-player.finishTime<600&&cars.some(stillRacing)){
  step(1/90,clock,true);clock+=1/90
 }
 showSummary(ordinal(place)+' place',
  (player.out?'Knocked out  /  ':'')+'Race time  '+format(elapsed)+(data.best[key]?'   /   Best  '+format(data.best[key]):'')+
  (saved?'':'\nStorage unavailable. Progress lasts this session.'))
}
const input=controls(pause,()=>{if(state==='Racing'){data.camera=(data.camera+1)%3;$('camera').selectedIndex=data.camera;save()}});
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
let studio;
$('garageBtn').onclick=()=>{
 screenState('Garage');
 studio=showroom(renderer,symbol,icon)
};
$('back').onclick=()=>{
 studio.dispose();studio=null;
 dispose(player.root);
 player=cars[0]=car(data.body,0,world.night,data.shader);
 player.x=0;actors.add(player.root);pose(player,world);
 screenState('Menu')
};
$('settings').onclick=$('adjust').onclick=()=>$('prefs').showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('prefs').onclose=()=>{

 screenState(state)
};
for(const el of document.querySelectorAll('select,#prefs input')){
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
function step(dt,clock,simulating=false,renderPose=true){
 const keys=simulating?null:input.read();
 let n=0;
 for(const c of cars)if(!c.finished&&(!c.out||c===player))active[n++]=c;
 active.length=n;
 for(const c of active){
  c.previous=c.s;
  const wall=drive(c,keys,cars,world,data.difficulty,dt);
  if(!simulating&&wall)scrape(c,world.frame(c.s,roadHit).at(c.x+wall*1.14,.5,hitPoint))
 }
 for(let pass=0;pass<3;pass++)for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
  const a=active[i],b=active[j];
  if(a.out||b.out)continue;
  const impulse=bump(a,b,world.length);
  if(!simulating&&impulse>5)scrape(a,world.frame(a.s,roadHit).at((a.x+b.x)/2,.51,hitPoint))
 }
 // A bumper impact can shift a car longitudinally onto a narrower shoulder.
 for(const c of active){
  c.edge=world.widthAt(c.s)-(c.index?1.82:.92);
  c.x=Math.max(-c.edge,Math.min(c.edge,c.x))
 }
 world.supply.collect(active,dt,simulating?null:burst);
 for(const c of active){
  const crossed=trackLap(c,c.previous,world.length,totalLaps,clock,dt);
  if(!simulating)pose(c,world,dt,renderPose||c.finished);
  if(c.finished)c.root.visible=c===player;
  if(c===player&&crossed&&!c.finished){
   for(const coin of fx.coins)coin.taken=false;
   if(c.currentLap===totalLaps){finalUntil=c.lapStart+2.25;tone(1175,.32)}
  }
 }
 // Final-lap knockouts lock a place. A knocked-out player can drive to the flag.
 if(data.mode&&checkpoint<cars.length){
  standings(cars,field);
  if(field[0].progress>=totalLaps-1+checkpoint/cars.length){
   const last=field[cars.length-checkpoint];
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
  step(dt/n,elapsed,false,i===n-1);elapsed+=dt/n
 }
 if(c.finished)elapsed=c.finishTime;
 if(c.drift){drifting+=dt*8;earned+=Math.floor(drifting);drifting%=1}
 for(const o of cars)if(!o.out&&!o.finished&&o.root.position.distanceToSquared(c.root.position)<32400)fx.trail(o,dt,time,camera);
 const coins=fx.update(dt,time,c);if(coins){trackCoins+=coins;earned+=coins;pickup()}
 place=positionOf(cars,c);
 const message=elapsed<.7?'GO':elapsed<finalUntil?'FINAL LAP':'';
 if($('message').textContent!==message)$('message').textContent=message;
 sound(c);
 if(c.finished)finish()
}
const clockText=$('stats').querySelector('time'),speedText=document.createTextNode(''),unitText=document.createElement('small');
$('speed').append(speedText,unitText);
let lastSpeed,lastUnits,lastRank,lastLap,lastCoins,lastFuel,lastBurn,lastTime=-1;
function hud(){
 if(lastRank!==place){lastRank=place;$('rank').textContent=ordinal(place)}
 if(lastCoins!==earned){lastCoins=earned;$('earned').textContent=earned}
 if(lastLap!==player.currentLap){lastLap=player.currentLap;$('lap').textContent='LAP '+lastLap+' / '+totalLaps}
 if(elapsed<lastTime||elapsed-lastTime>=.032||player.finished){
  lastTime=elapsed;clockText.textContent=format(elapsed)
 }
 const speed=Math.round(player.v*(data.units?2.237:3.6));
 if(speed!==lastSpeed){lastSpeed=speed;speedText.data=speed+' '}
 if(data.units!==lastUnits){lastUnits=data.units;unitText.textContent=data.units?'MPH':'KM/H'}
 $('distance').value=player.progress/totalLaps;
 const fuel=Math.round(player.fuel);
 if(lastFuel!==fuel){
  lastFuel=fuel;$('fuel').value=player.fuel;$('reserve').textContent=fuel+'%';
  $('pedals').style.setProperty('--charge',fuel+'%')
 }
 if(lastBurn!==player.burning){
  lastBurn=player.burning;$('bars').classList.toggle('active',lastBurn);
  $('nitroToggle').setAttribute('aria-pressed',String(lastBurn))
 }
}
const offset=new V(),shift=new V(),target=new V(),cameraRow=roadFrame(),lookRow=roadFrame();
function view(dt){

 const c=player,portrait=camera.aspect<=1;
 if(state==='Garage'){studio.draw(dt);return}
 if(state==='Menu'){
  const a=(data.track===1?-.85:.42)+.11*Math.sin(time*.24);
  const radius=portrait?Math.max(10.2,6.7/camera.aspect):Math.max(7.15,12.65/camera.aspect);
  offset.set(Math.sin(a),0,-Math.cos(a)).multiplyScalar(radius);
  shift.set(Math.cos(a),0,Math.sin(a)).multiplyScalar(portrait?0:radius*camera.aspect*.11);
  target.set(0,portrait?1.66:1.04,0).add(shift);
  camera.position.copy(c.root.localToWorld(offset.add(shift).setY(portrait?2.86:2.18)));
  camera.lookAt(c.root.localToWorld(target));camera.fov=portrait?48:39
 }else{
  const hood=data.camera===1,far=data.camera===2;
  const r=world.frame(c.s,cameraRow),eye=r.at(c.x,(hood?1.48:far?5.2:3.35)+c.air*(hood?1:.36),offset).addScaledVector(r.f,hood?.54:far?-11:-8.1);
  camera.position.copy(eye);
  world.frame(c.s+10,lookRow);camera.lookAt(lookRow.at(c.x*.86,hood?1.25:.24,target));
  warp=T.MathUtils.damp(warp,c.turbo?1:0,9,dt);
  camera.fov=57+Math.min(21,c.v*.283)+warp*7
 }
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 frustum.setFromProjectionMatrix(cameraMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(const racer of cars){
  bounds.center.copy(racer.root.position);
  const distance=racer.root.position.distanceToSquared(camera.position);
  // Retain the complete car until its silhouette is fully obscured by fog.
  racer.root.visible=racer===player||(!racer.out&&!racer.finished&&distance<world.visibilitySq&&frustum.intersectsSphere(bounds));
  if(racer.root.visible)racer.root.userData.roll()
 }
 world.scene.userData.height=renderer.domElement.height;world.update(camera.position,dt,c.root.position,frustum);
 weather(camera,time,state==='Racing'?c.v:0,world.sheltered(c.s));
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
 avg+=(real-avg)*.055;
 stable=avg<.014?stable+real:0;
 if(time>=adjustAt&&state!=='Garage'){
  const step=avg>.019?-.1:stable>=1.5?.05:0;
  const next=T.MathUtils.clamp(step?Math.round((ratio+step)*100)/100:ratio,.85,cap());
  if(next!==ratio){ratio=next;resize();stable=0}
  adjustAt=time+(step<0?.85:1.5)
 }
 view(real)
}
load();screenState('Menu');view(0);$('loading').hidden=true;main.hidden=false;requestAnimationFrame(loop);
