export const difficulties=['Beginner','Casual','Standard','Pro','Chaos','Impossible'];
const recommended=[0,1,2,3,3,4,4,5];
const multipliers=[1,1.25,1.5,2,2.5,3.5];
const prizes=[500,350,250,180,140,110,80,80,80,50,50,50];

export function racePayout(place,difficulty,trackCoins,driftCoins){
 const prize=prizes[place-1],multiplier=multipliers[difficulty];
 const bonus=Math.round(prize*(multiplier-1));
 return {prize,multiplier,bonus,trackCoins,driftCoins,total:prize+bonus+trackCoins+driftCoins}
}

// IDs are permanent save keys. Display order follows performance.
export const lineup=[
 [0,'Compact GT','Sport',0,0xff550b,68,54,1.5,38],
 [4,'Street Coupe','Sport',275,0x20a5ff,73,60,1.6,47],
 [1,'Baja Rally','Rally',563,0x10b39b,78,67,1.8,56],
 [2,'V8 Interceptor','Muscle',1000,0xbc162f,81,71,1.9,63],
 [5,'Mid-Engine Spyder','Supercar',1188,0xffbd15,88,81,2.1,77],
 [3,'Apex GT-X','Supercar',1313,0x2266de,91,85,2.2,82],
 [6,'Chronos V12','Hypercar',2000,0x9639ff,97,96,2.4,96],
 [7,'Vortex Hyper','Hypercar',2875,0xf3f7ff,100,100,2.5,100]
].map(([id,name,category,price,color,speed,drift,nitro,strength],i)=>
 ({id,name,category,price,color,speed,drift,nitro,strength,
  maxSpeed:69+(speed-83)*.52,acceleration:24+(speed-83)*.25,grip:drift,
  tier:i+1,recommended:difficulties[recommended[i]]}));
export const specs=Object.fromEntries(lineup.map(model=>[model.id,model]));
const key='ridge-rush-1';
export const data={coins:0,owned:[],best:{},body:0,sensitivity:1,version:3,autoCenter:true,paints:{},shader:2,quality:1,scheme:0,camera:0,units:0,music:45,sfx:65,mute:false,difficulty:2,mode:0,track:0};
try{
 const d=JSON.parse(localStorage.getItem(key));
 if(d){
  if(!d.version&&Number.isInteger(d.difficulty))d.difficulty++;
  for(const [k,max] of Object.entries({coins:Number.MAX_SAFE_INTEGER,quality:2,scheme:2,camera:2,units:1,music:100,sfx:100,shader:4,difficulty:5,mode:1,track:5}))
   if(Number.isInteger(d[k])&&d[k]>=0&&d[k]<=max)data[k]=d[k];
  if(Number.isFinite(d.sensitivity))data.sensitivity=Math.max(.4,Math.min(2,d.sensitivity));
  data.mute=d.mute===true;
  if(Array.isArray(d.owned))data.owned=d.owned.filter(x=>typeof x==='string'&&/^body[1-7]$/.test(x));
  if(Number.isInteger(d.body)&&specs[d.body]&&data.owned.includes('body'+d.body))data.body=d.body;
  data.autoCenter=d.autoCenter!==false;
  for(const {id} of lineup){
   const value=d.paints?.[id];
   if(Number.isInteger(value)&&value>=0&&value<=0xffffff)data.paints[id]=value
  }
  for(const [k,t] of Object.entries(d.best||{}))if(Number.isFinite(t)&&t>0)data.best[k]=t
 }
}catch{}
export function save(){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}

export const owned=model=>!model.price||data.owned.includes('body'+model.id);
export function equipCar(id){
 const model=specs[id];
 if(!owned(model)){
  if(data.coins<model.price)return false;
  data.coins-=model.price;data.owned.push('body'+id)
 }
 data.body=id;save();return true
}
