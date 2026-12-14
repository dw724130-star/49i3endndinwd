export const catalog={
 body:[['GT Coupe',0],['Baja Rally',450],['Muscle Interceptor',800],['Apex Supercar',1050]],
 paint:[['Solar Orange',0],['Matte Forest Green',120],['Metallic Crimson',200],['Carbon Fiber',300],['Gold Chrome',500],['Neon Cyber',350],['Rally Stripes',250]],
 nitro:[['Classic Orange',0],['Cobalt Blue',90],['Hyper Purple',120],['Emerald',160],['Rainbow',400]],
 tank:[['Standard Alloy Cell',0],['Cyber Plasma Core',180],['Gold Turbo Tank',350],['Cryo Neon Cylinder',500],['Void Matter Reactor',750]],
 underglow:[['Cyber Cyan',0],['Crimson Red',100],['Hyper Purple',150],['Emerald Green',180],['Solar Gold',220],['Prismatic RGB',450]],
 smoke:[['White',0],['Pink',80],['Turquoise',110],['Violet',150]]
};
const key='ridge-rush-1';
export const data={coins:0,owned:[],best:{},body:0,paint:0,nitro:0,tank:0,sensitivity:1,smoke:0,underglow:0,version:2,shader:2,quality:1,scheme:0,camera:0,units:0,music:45,sfx:65,mute:false,difficulty:2,mode:0,track:0};
try{
 const d=JSON.parse(localStorage.getItem(key));
 if(d){
  if(!d.version&&Number.isInteger(d.difficulty))d.difficulty++;
  for(const [k,max] of Object.entries({coins:Number.MAX_SAFE_INTEGER,quality:2,scheme:2,camera:2,units:1,music:100,sfx:100,shader:4,difficulty:4,mode:1,track:3}))
   if(Number.isInteger(d[k])&&d[k]>=0&&d[k]<=max)data[k]=d[k];
  if(Number.isFinite(d.sensitivity))data.sensitivity=Math.max(.4,Math.min(2,d.sensitivity));
  data.mute=d.mute===true;
  if(Array.isArray(d.owned))data.owned=d.owned.filter(x=>typeof x==='string');
  for(const k in catalog)if(Number.isInteger(d[k])&&catalog[k][d[k]]&&data.owned.includes(k+d[k]))data[k]=d[k];
  for(const [k,t] of Object.entries(d.best||{}))if(Number.isFinite(t)&&t>0)data.best[k]=t
 }
}catch{}
export function save(){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
