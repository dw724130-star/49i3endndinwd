import {data} from './storage.js';
let ctx,motor,sfx,rev,hiss,squeal,noise,next=0,note=0;
function gain(target){
 const g=ctx.createGain();g.gain.value=0;g.connect(target);return g
}
function voice(type,hz,target){
 const o=type==='noise'?ctx.createBufferSource():ctx.createOscillator();
 if(type==='noise'){o.loop=true;o.buffer=noise}else{o.type=type;o.frequency.value=hz}
 o.connect(target);o.start();return o
}
export function unlock(){
 if(!ctx){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ctx=new AC();motor=gain(ctx.destination);sfx=gain(ctx.destination);
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  rev=voice('triangle',48,motor);hiss=gain(sfx);voice('noise',0,hiss);squeal=gain(sfx);voice('sawtooth',690,squeal);
  volume()
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function volume(){if(ctx)sfx.gain.value=data.mute?0:data.sfx*.006}
export function tone(f=520,d=.09,target=sfx){
 if(!ctx)return;
 const env=gain(target),o=voice(f?'sine':'noise',f,env);
 env.gain.setValueAtTime(f?.19:.6,ctx.currentTime);env.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+d);
 o.stop(ctx.currentTime+d);o.onended=()=>{o.disconnect();env.disconnect()}
}
export function sound(c){
 if(!ctx)return;
 const t=ctx.currentTime;
 rev.frequency.setTargetAtTime(38+(c?.v||0)*2.1,t,.06);
 motor.gain.setTargetAtTime(c&&!data.mute?data.music*.004:0,t,.04);
 hiss.gain.setTargetAtTime(c?.turbo?.14:0,t,.05);squeal.gain.setTargetAtTime(c?.drift?.067:0,t,.04);
 if(c&&t>next){next=t+.285;tone([220,330,440,330,196,294,392,294][note++%8],.24,motor)}
}
