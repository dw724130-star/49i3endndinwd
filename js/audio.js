import {data} from './storage.js';

let ctx,analyser,wave,music,sfx,noise,engine,filter,whine,slip,wind,lead,sub;
let step=0,next=0,gear=0,throttle=false,turbo=false,duck=false;
const beat=60/128/4;
function gain(out,value=0){
 const node=ctx.createGain();node.gain.value=value;node.connect(out);return node
}
function band(out,type,hz,q=.8){
 const node=ctx.createBiquadFilter();
 node.type=type;node.frequency.value=hz;node.Q.value=q;node.connect(out);return node
}
function source(type,hz,out){
 const node=type==='noise'?ctx.createBufferSource():ctx.createOscillator();
 if(type==='noise'){node.buffer=noise;node.loop=true}
 else{node.type=type;node.frequency.value=hz}
 node.connect(out);return node
}
function sweep(param,value,delay=.035){
 param.setTargetAtTime(value,ctx.currentTime,delay)
}
function note(out,type,hz,start,length,level,end=hz,cutoff=0){
 const env=gain(out);
 const eq=cutoff?band(env,type==='noise'?'bandpass':'lowpass',cutoff):null;
 const o=source(type,hz,eq||env);
 if(end!==hz&&o.frequency){
  o.frequency.setValueAtTime(hz,start);
  o.frequency.exponentialRampToValueAtTime(end,start+length*.75)
 }
 env.gain.setValueAtTime(0,start);
 env.gain.linearRampToValueAtTime(level,start+.004);
 env.gain.exponentialRampToValueAtTime(.0001,start+length);
 o.start(start);o.stop(start+length+.005);
 o.onended=()=>{o.disconnect();eq?.disconnect();env.disconnect()}
}
const hz=midi=>440*2**((midi-69)/12);
const roots=[33,29,36,31],arps=[[0,7,12,15,19,15,12,7],[0,7,12,16,19,16,12,7]];
function sequence(){
 if(ctx.state!=='running')return;
 if(next<ctx.currentTime)next=ctx.currentTime+.025;
 while(next<ctx.currentTime+.135){
  const bar=Math.floor(step/16)%4,i=step%16,root=roots[bar];
  if(i%4===0)note(music,'sine',151,next,.27,.56,43);
  if(i%8===4){
   note(music,'noise',0,next,.17,.27,0,2300);
   note(music,'triangle',208,next,.12,.18,118)
  }
  if(i%2===0||i===15)note(music,'noise',0,next,i%4===2?.117:.052,.092,0,8700);
  if(i%4!==0){
   const bass=hz(root+(i%4===3?12:0));
   note(music,'sawtooth',bass,next,.155,.22,bass,340);
   note(music,'sine',bass,next,.14,.16)
  }
  if(i%2===0){
   const pitch=hz(root+24+arps[bar===0?0:1][i/2]);
   note(music,'triangle',pitch,next,.31,.155);
   note(music,'sine',pitch*1.003,next+beat*1.5,.19,.045)
  }
  if(i===0||i===10){
   for(const offset of [12,bar===0?15:16,19]){
    const f=hz(root+offset);
    note(music,'sawtooth',f,next+.033,.64,.058,f,1300)
   }
  }
  next+=beat;step=(step+1)%64
 }
}
function continuous(type,hz,cutoff,q){
 const bus=gain(sfx),eq=band(bus,'bandpass',cutoff,q),o=source(type,hz,eq);
 o.start();return {o,eq,bus}
}
export function unlock(){
 if(!ctx){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ctx=new AC();
  const master=ctx.createDynamicsCompressor();
  master.threshold.value=-10;master.ratio.value=4;analyser=ctx.createAnalyser();analyser.fftSize=512;
  wave=new Float32Array(analyser.fftSize);
  master.connect(analyser);analyser.connect(ctx.destination);
  music=gain(master);sfx=gain(master);
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  engine=gain(sfx);filter=band(engine,'lowpass',290);
  lead=source('sawtooth',51,gain(filter,.6));sub=source('triangle',25,gain(filter,.88));
  lead.start();sub.start();
  whine=continuous('sine',1300,2100,.6);
  slip=continuous('noise',0,1800,7);
  wind=continuous('noise',0,430,.8);
  volume();setInterval(sequence,40)
 }
 // Call resume synchronously from the user gesture, including Safari interruptions.
 if(ctx.state!=='running')ctx.resume().then(sequence).catch(()=>{});
 else sequence()
}
export function level(){
 if(!analyser||ctx.state!=='running')return 0;
 analyser.getFloatTimeDomainData(wave);
 let peak=0;
 for(const sample of wave)peak=Math.max(peak,Math.abs(sample));
 return Math.min(1,peak*3)
}
export function volume(){
 if(!ctx)return;
 sweep(music.gain,data.mute?0:data.music*.008*(duck?.53:1),data.mute?.012:.14);
 sweep(sfx.gain,data.mute?0:data.sfx*.008,.015)
}
export function soundtrack(quiet){
 duck=quiet;volume()
}
export function tone(f=520,d=.09){
 if(ctx)note(sfx,'sine',f,ctx.currentTime,d,.22)
}
export function pickup(){
 if(!ctx)return;
 [1175,1760,2349].forEach((f,i)=>note(sfx,'sine',f,ctx.currentTime+i*.038,.19,.29-i*.055))
}
export function impact(){
 if(!ctx)return;
 const t=ctx.currentTime;
 note(sfx,'sine',153,t,.24,.8,39);
 note(sfx,'noise',0,t,.17,.83,0,920);
 for(const f of [594,1280,2167])note(sfx,'triangle',f,t,.133,.086,f*.84)
}
export function sound(c){
 if(!ctx)return;
 if(!c){
  for(const g of [engine,whine.bus,slip.bus,wind.bus])sweep(g.gain,0,.023);
  gear=0;turbo=throttle=false;return
 }
 const t=ctx.currentTime,v=c.v;
 const ratios=[0,14,27,41,56,72,91,121];
 const old=gear;
 if(gear<6&&v>ratios[gear+1])gear++;
 if(gear>0&&v<ratios[gear]-2)gear--;
 if(old<gear){
  for(let i=0;i<3;i++)note(sfx,'noise',0,t+i*.034,.058,.37-i*.08,0,620+i*220);
  note(sfx,'sine',122,t,.1,.34,53)
 }
 if((throttle&&!c.throttle&&v>13)||(!turbo&&c.turbo)){
  note(sfx,'noise',0,t,.39,.42,0,4550);note(sfx,'sine',2380,t,.29,.042,760)
 }
 throttle=c.throttle;turbo=c.turbo;
 const rpm=Math.max(0,Math.min(1,(v-ratios[gear])/(ratios[gear+1]-ratios[gear])));
 const f=49+(gear?42:0)+rpm*85+(throttle?7:0)+Math.sin(t*19)*1.4;
 sweep(lead.frequency,f,.044);sweep(sub.frequency,f*.502,.048);
 sweep(filter.frequency,210+rpm*640+(throttle?740:0)+(turbo?520:0));
 sweep(engine.gain,throttle?.34:.18);
 sweep(whine.o.frequency,980+v*21+rpm*252);
 sweep(whine.bus.gain,turbo?.088:throttle?.036*rpm:0);
 const angle=Math.abs(Math.atan2(c.lateral,Math.max(1,v)));
 sweep(slip.eq.frequency,1250+angle*1870);
 sweep(slip.bus.gain,c.drift?.24+angle*.64:0);
 sweep(wind.bus.gain,Math.min(.29,(v/94)**2*.33))
}
