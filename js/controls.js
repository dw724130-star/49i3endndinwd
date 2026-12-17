import {data} from './storage.js';
export async function tilt(){
 try{
  const api=window.DeviceOrientationEvent;
  if(!api||api.requestPermission&&await api.requestPermission()!=='granted')return false;
  return true
 }catch{return false}
}
export function controls(pause,camera){
 const keys=new Set(),touches=new Map(),wheel=document.querySelector('#wheel');
 let angle=0,turn=0,pointer,dirty=true,arrows=0;
 const map={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',KeyA:'left',ArrowLeft:'left',ArrowRight:'right',KeyD:'right',Space:'drift',ShiftLeft:'boost',ShiftRight:'boost'};
 addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(!e.repeat&&e.code==='Escape')pause();
  if(!e.repeat&&e.code==='KeyC')camera();
  if(map[e.code]&&!document.querySelector('#hud').hidden){e.preventDefault();if(!e.repeat){keys.add(e.code);dirty=true}}
 });
 addEventListener('keyup',e=>{keys.delete(e.code);dirty=true});
 for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{
   e.preventDefault();b.setPointerCapture(e.pointerId);
   dirty=true;touches.set(e.pointerId,b.dataset.key);b.classList.add('on')
  };
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{touches.delete(e.pointerId);dirty=true;
   if(![...touches.values()].includes(b.dataset.key))b.classList.remove('on')}
 }
 function rotate(e){
  if(pointer!==e.pointerId)return;
  const rect=wheel.getBoundingClientRect(),x=e.clientX-rect.x-rect.width/2,y=e.clientY-rect.y-rect.height/2;
  turn=Math.max(-1,Math.min(1,Math.atan2(x,-y)/1.6));wheel.style.transform='rotate('+turn*90+'deg)'
 }
 wheel.onpointerdown=e=>{if(pointer!==undefined)return;e.preventDefault();pointer=e.pointerId;wheel.setPointerCapture(pointer);rotate(e)};
 wheel.onpointermove=rotate;
 function center(){turn=0;pointer=undefined;wheel.style.transform=''}
 wheel.onpointerup=wheel.onpointercancel=wheel.onlostpointercapture=e=>{if(e.pointerId===pointer)center()};
 addEventListener('deviceorientation',e=>{
  const a=screen.orientation?.angle??window.orientation??0;
  angle=Math.max(-1,Math.min(1,(a===90?-e.beta:a===-90||a===270?e.beta:e.gamma)/26))
 });
 function clear(){dirty=true;keys.clear();touches.clear();center();document.querySelectorAll('.on').forEach(b=>b.classList.remove('on'))}
 addEventListener('blur',clear);
 document.addEventListener('visibilitychange',clear);
 const state={boost:false,gas:false,brake:false,drift:false,steer:0};
 function held(action){
  for(const code of keys)if(map[code]===action)return true;
  for(const value of touches.values())if(value===action)return true;
  return false
 }
 return {clear,read(){
  if(dirty){
   state.boost=held('boost');state.gas=held('gas');state.brake=held('brake');state.drift=held('drift');
   arrows=Number(held('right'))-Number(held('left'));dirty=false
  }
  state.steer=data.sensitivity*(arrows||(data.scheme===1?turn:data.scheme===2?angle:0));
  return state
 }}
}
