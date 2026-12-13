import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bodyFinish} from './shaders.js?v=2';
import {pads} from './environments.js';
const V=T.Vector3,clamp=T.MathUtils.clamp;
export const flames=[0xff6500,0x197aff,0xa52aff,0x18ff88],smokes=[0xbbc2ca,0xff65ae,0x26eed5,0xaa5eff];
export function car(style,finish,index=0,night=false,tier=2){
 const root=new T.Group(),shell=new T.Group(),wheels=[];
 root.add(shell);
 const buggy=style===1,muscle=style===2,lift=buggy?.22:0;
 const mat=(color,roughness=.52,metalness=.18)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const paint=bodyFinish(index?[0,0x20d5ff,0xffdd14,0x9a35ff,0x58ef44,0xe32738][index]:[0xff5105,0x256035,0xdd0927,0x393d43,0xffb917,0x04ffef,0xf8faff][finish],finish===1?.96:.24,finish===4?.74:.32,tier);
 if(finish===3){
  const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){ctx.fillStyle=(i+j)%2?'#999':'#eee';ctx.fillRect(i*8,j*8,8,8)}
  paint.map=new T.CanvasTexture(c);paint.map.wrapS=paint.map.wrapT=T.RepeatWrapping;paint.map.repeat.set(12,12)
 }
 const trim=mat(0x111620,.38),rubber=mat(0x090a0c,.89),glass=new T.MeshPhysicalMaterial({color:0x061324,roughness:.084,metalness:.36,reflectivity:.97,clearcoat:1,clearcoatRoughness:.05}),steel=mat(0xb1bbc5,.24,.72);
 const red=new T.MeshBasicMaterial({color:new T.Color(4.8,.001,.008),toneMapped:false}),white=new T.MeshBasicMaterial({color:new T.Color(4,5,6)});
 function add(g,m,x,y,z,parent=shell){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);o.castShadow=o.receiveShadow=true;return o
 }
 function box(m,x,y,z,w,h,d,r=.025,parent=shell){
  return add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z,parent)
 }
 // Cross-sections of the greenhouse and swept fenders
 function loft(m,rows){
  const positions=[],indices=[];
  rows.forEach(([z,w,y,h,t],i)=>{
   for(const [x,v] of [[-w,y],[-w,y+h*.58],[-t,y+h],[t,y+h],[w,y+h*.58],[w,y]])positions.push(x,v,z);
   if(i)for(let j=0;j<6;j++){
    const a=(i-1)*6+j,b=(i-1)*6+(j+1)%6;indices.push(a,b,a+6,b,b+6,a+6)
   }
  });
  const n=positions.length/3-6;
  for(let j=1;j<5;j++)indices.push(0,j+1,j,n,n+j,n+j+1);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
  m.side=T.DoubleSide;return add(g,m,0,0,0)
 }
 // A beveled sill profile wraps both wheel openings on each flank.
 const profile=new T.Shape();
 profile.moveTo(-2.16,.35);
 profile.lineTo(-1.92,.35);
 profile.absarc(-1.45,.35,.47,Math.PI,0,true);
 profile.lineTo(.97,.35);
 profile.absarc(1.44,.35,.47,Math.PI,0,true);
 profile.lineTo(2.13,.35);
 profile.lineTo(2.13,.81);
 profile.quadraticCurveTo(1.6,1.09,.84,.946);
 profile.bezierCurveTo(.25,.89,-.35,.91,-.92,.943);
 profile.quadraticCurveTo(-1.47,1.035,-2.16,.72);
 profile.closePath();
 const body=new T.ExtrudeGeometry(profile,{depth:1.986,bevelEnabled:true,bevelSegments:3,bevelSize:.044,bevelThickness:.065,curveSegments:9});
 body.translate(0,0,-.993);body.rotateY(Math.PI/2);
 add(body,paint,0,0,0);
 const wingHeight=buggy?1.48:muscle?1.106:1.335,wingWidth=buggy?1.97:muscle?2.08:2.31,wingDepth=muscle?.217:.354;
 box(red,0,.834,-2.262,1.976,.042,.035);
 box(trim,0,.233,2.176,2.23,.082,.488,.034);
 for(const side of [-1,1])box(trim,side*1.085,.288,2.208,.048,.163,.395);
 loft(paint,[[-2.18,1.03,.34,.65,.96],[-1.43,.966,.58,.49,.94],[.46,1.01,.27,.68,.91],[1.44,.97,.58,.38,.94],[2.22,.96,.29,muscle?.61:.42,.86]]);
 const roof=buggy?1.65:muscle?1.47:1.37;
 if(buggy){
  for(const s of [-1,1]){
   box(trim,s*.83,1.35,-1.08,.11,.11,1.33).rotation.x=-.6;
   box(trim,s*.83,1.35,.82,.11,.11,1.25).rotation.x=.7;
   box(trim,s*.84,roof+.035,-.15,.11,.11,1.3);
   box(trim,s*1.12,.42,0,.15,.15,1.96);
  }
  box(trim,0,roof+.12,.26,1.6,.19,.19);
  for(let j=-3;j<=3;j++)box(white,j*.208,roof+.12,.365,.156,.12,.04);
  box(trim,0,.57,-2.4,2.31,.13,.17);
 }
 if(muscle){
  box(paint,0,.997,1.5,.92,.23,.83,.06);
  box(trim,0,1.004,1.917,.788,.122,.04);
  box(paint,0,.94,-1.96,2.19,.27,.63,.052);
  for(const s of [-1,1])box(paint,s*1.04,.75,-1.46,.24,.49,1.38,.08);
 }
 loft(glass,[[-1.57,.89,.95,.085,.8],[-.62,.87,.92,roof-.92,.72],[.32,.85,.9,roof-.9,.7],[1.14,.88,.87,.064,.77]]);
 box(paint,0,roof,-.15,1.48,.075,1.02,.06);
 const hood=box(paint,0,.896,1.51,1.52,.10,1.24,.045);hood.rotation.x=muscle?.02:.145;
 box(paint,0,.44,2.17,2.06,.39,.28,.085);
 box(trim,0,.4,2.324,1.24,.23,.03);
 box(trim,0,.265,0,2.17,.145,4.58);
 box(trim,0,.74,-2.17,2.04,.345,.15,.065);
 box(trim,0,.392,-2.185,1.52,.235,.17);
 for(let j=-3;j<=3;j++)box(rubber,j*.145,.325,-2.28,.042,.19,.22,0);
 for(const s of [-1,1]){
  box(paint,s*1.013,.675,-.035,.12,.552,1.66,.055);
  box(trim,s*1.078,.274,0,.21,.134,1.94,.052);
  box(paint,s*1.163,.32,0,.045,.047,1.88);
  box(glass,s*1.135,1.011,.418,.24,.092,.03);
  box(trim,s*.87,.47,2.293,.305,.19,.08);
  box(trim,s*1.078,.855,-.51,.028,.049,.25);
  box(trim,s*1.084,.463,-.64,.031,.22,.29).rotation.x=.24;
  box(paint,s*1.116,1.014,.53,.31,.125,.205,.054);
  box(paint,s*.807,1.165,-1.08,.135,.106,1.19).rotation.x=-Math.atan((roof-1)/1.02);
  box(trim,s*.845,1.135,-.31,.082,.45,.088);
  box(paint,s*.809,1.145,.713,.093,.083,1.02).rotation.x=Math.atan((roof-.92)/.84);
  box(white,s*.735,.724,2.205,.466,.084,.073);
  box(red,s*.99,.748,-2.233,.043,.115,.042);
  for(let k=0;k<5;k++)box(red,s*(.445+k*.113),.708,-2.258,.075,.081,.03,0).rotation.z=s*.34;
  for(let k=0;k<2;k++){
   const x=s*(.69+k*.206);
   add(new T.CylinderGeometry(.1,.1,.24,14),steel,x,.39,-2.23).rotation.x=Math.PI/2;
   add(new T.CircleGeometry(.081,14),rubber,x,.39,-2.356).rotation.y=Math.PI
  }
  box(trim,s*wingWidth*.335,(wingHeight+.965)/2,-1.943,.063,wingHeight-.94,.184).rotation.x=-.27;
  box(trim,s*(wingWidth/2-.02),wingHeight+.025,-2,.055,muscle?.092:.193,wingDepth+.055);
  for(const z of [-1.44,1.45]){
   const axle=new T.Group(),wheel=new T.Group(),radius=buggy?.508:.424;
   axle.position.set(s*1.045,radius,z);root.add(axle);axle.add(wheel);
   wheels.push({axle,wheel,radius,front:z>0});
   const face=s*.215;
   add(new T.CylinderGeometry(radius,radius,.362,32),rubber,0,0,0,wheel).rotation.z=Math.PI/2;
   add(new T.CylinderGeometry(.324,.324,.38,32),trim,0,0,0,wheel).rotation.z=Math.PI/2;
   add(new T.CylinderGeometry(.243,.243,.396,32),steel,0,0,0,wheel).rotation.z=Math.PI/2;
   add(new T.TorusGeometry(.306,.018,6,32),steel,face,0,0,wheel).rotation.y=Math.PI/2;
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5;
    box(steel,s*.235,.166*Math.cos(a),.166*Math.sin(a),.027,.288,.026,0,wheel).rotation.x=a+.16;
    box(trim,s*.202,.205*Math.cos(a+.3),.205*Math.sin(a+.3),.007,.017,.024,0,wheel)
   }
   box(red,s*.211,-.032,.202,.024,.166,.078,.015,axle);
   for(const [r,m,w] of [[.088,trim,.49],[.052,steel,.505]])
    add(new T.CylinderGeometry(r,r,w,16),m,0,0,0,wheel).rotation.z=Math.PI/2;
   batch(wheel);
   const arch=new T.TorusGeometry(radius+.067,.055,7,24,Math.PI);
   arch.rotateY(Math.PI/2);
   add(arch,buggy?trim:paint,s*1.105,radius-lift+.018,z)
  }
  if(finish===6||muscle)for(const [y,z,d,a] of [[roof+.044,-.15,1,0],[.956,1.51,1.23,muscle?.02:.145],[1.043,-1.85,.58,-.13]])box(trim,s*.145,y,z,.213,.014,d,0).rotation.x=a;
  if(night){
   const beam=new T.SpotLight(0xe1faff,165,56,.52,.59,1.25);beam.position.set(s*.74,.81,2.31);beam.target.position.set(s*2,-.45,18);shell.add(beam,beam.target)
  }
 }
 box(muscle?paint:trim,0,wingHeight,-2,wingWidth,.074,wingDepth).rotation.x=.105;
 if(buggy)box(trim,0,wingHeight-.135,-1.97,wingWidth,.05,.28);
 if(!buggy&&!muscle)for(let i=0;i<4;i++)box(trim,0,1.08+i*.066,-1.39+i*.16,1.49,.042,.116);
 const plate=document.createElement('canvas');plate.width=256;plate.height=72;
 const ctx=plate.getContext('2d');ctx.fillStyle='#151a22';ctx.fillRect(0,0,256,72);ctx.font='italic bold 54px Arial';ctx.fillStyle='#d4ff37';ctx.textAlign='center';ctx.fillText('RUSH',128,56);
 add(new T.PlaneGeometry(.599,.169),new T.MeshBasicMaterial({map:new T.CanvasTexture(plate)}),0,.703,-2.259).rotation.y=Math.PI;
 const shadow=add(new T.PlaneGeometry(2.34,4.65),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.48,depthWrite:false}),0,.047,0,root);shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;
 // Merge each rigid subassembly by material to limit draw calls.
 function batch(parent){
 const groups=new Map();
 for(const child of parent.children){
  if(!child.isMesh)continue;
  if(!groups.has(child.material))groups.set(child.material,[]);
  groups.get(child.material).push(child)
 }
 for(const [material,list] of groups){
  if(list.length<2)continue;
  const positions=[],normals=[],uv=[];
  for(const o of list){
   o.updateMatrix();
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
   g.applyMatrix4(o.matrix);
   positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
   if(g.attributes.uv)uv.push(...g.attributes.uv.array);
   else for(let i=0;i<g.attributes.position.count;i++)uv.push(g.attributes.position.getX(i),g.attributes.position.getZ(i));
   o.removeFromParent();o.geometry.dispose();if(g!==o.geometry)g.dispose()
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  add(geo,material,0,0,0,parent)
 }
 }
 batch(shell);
 return {root,shell,wheels,index,lift,s:index*5,x:index%2?2:-2,v:0,lateral:0,
  fuel:100,boost:0,contact:0,lane:0,steer:0,drift:false,passTime:0,passLane:0,slip:0}
}

export function pose(c,track,dt=0){
 const r=track.frame(c.s);
 c.root.position.copy(r.at(c.x,.045));
 c.root.rotation.set(-Math.asin(r.f.y),Math.atan2(r.f.x,r.f.z),-r.bank,'YXZ');
 c.root.rotateY(-c.lateral*(c.drift?.038:.011));
 c.shell.position.y=c.lift+.007*Math.sin(c.s*1.9);
 c.shell.rotation.z=-c.lateral*.008;c.shell.rotation.x=c.pitch||0;
 for(const {axle,wheel,radius,front} of c.wheels){
  wheel.rotation.x=(wheel.rotation.x+dt*c.v/radius)%(2*Math.PI);
  if(front)axle.rotation.y=-c.steer*.35+clamp(r.bend*.5,-.18,.18)
 }
}

const speeds=[.60,.82,.98,1.05,1.12],baseSpeed=69;
function rival(c,cars,track,d,dt){
 const near=track.frame(c.s+9),ahead=track.frame(c.s+23+c.v*.36);
 const bend=Math.max(Math.abs(near.bend),Math.abs(ahead.bend));
 const apex=clamp(-near.bend*22+ahead.bend*7,-1,1);
 let lane=apex*[1,1.9,3,3.9,4.5][d]+Math.sin(c.index*3.7)*1.3;
 const pad=pads.some(u=>u*track.length-c.s<53&&u*track.length-c.s>-6);
 if(pad)lane=0;
 const traffic=cars.filter(o=>o!==c&&!o.finished&&!o.out);
 const leader=traffic.filter(o=>o.s>c.s&&o.s-c.s<38&&Math.abs(o.x-c.x)<2.48).sort((a,b)=>a.s-b.s)[0];
 c.passTime=Math.max(0,c.passTime-dt);
 c.slip=0;
 if(leader){
  const gap=leader.s-c.s;
  if(d===4&&gap>10){lane=leader.x;c.slip=5}
  if(gap<(d===4?12:24)+Math.max(0,c.v-leader.v)*.28&&c.passTime===0){
   const options=[-4.8,-2.5,0,2.5,4.8];
   const score=x=>Math.abs(x-lane)+.6*Math.abs(x-c.x)+traffic.reduce((n,o)=>
    n+(Math.abs(o.s-c.s)<27&&Math.abs(o.x-x)<2.45?25:0),0);
   c.passLane=options.sort((a,b)=>score(a)-score(b))[0];c.passTime=.64
  }
 }
 if(c.passTime>0)lane=c.passLane;
 const player=cars[0],gap=player.s-c.s;
 if(!player.out&&!player.finished&&Math.abs(gap)<14){
  if(d<2&&Math.abs(player.x-lane)<3.1)lane=player.x>0?-4.7:4.7;
  if(d===4&&Math.abs(gap)<3&&Math.abs(c.x-player.x)<3.6)lane=player.x
 }
 c.lane=T.MathUtils.damp(c.lane,clamp(lane,-5,5),5.4,dt);
 const limit=baseSpeed*speeds[d]*(1+.013*Math.sin(c.index*4));
 const corner=clamp(bend*[1.32,1.08,.85,.68,.53][d],0,.47);
 const target=limit*(1-corner)+c.slip;
 const boost=d>=2&&c.fuel>(c.turbo?9:48)&&c.v>37&&bend<.113&&(d>=3||gap>12||pad);
 return {steer:clamp((c.lane-c.x)*.44,-1,1),gas:c.v<target||boost,
  brake:!boost&&c.v>target+3,boost,drift:false,limit}
}

export function drive(c,input,cars,track,d,dt){
 const ai=c.index!==0;
 const {gas,brake,steer,boost,drift,limit=baseSpeed}=ai?rival(c,cars,track,d,dt):input;
 const bend=track.frame(c.s).bend;
 c.contact=Math.max(0,c.contact-dt);c.boost=Math.max(0,c.boost-dt);
 if(Math.abs(c.x)<2.38&&pads.some(u=>c.s>=u*track.length&&c.s<u*track.length+9))c.boost=1.04;
 c.drift=!!(drift&&c.v>13&&Math.abs(steer)>.1);
 if(!boost||c.fuel>16)c.empty=false;
 const nitro=boost&&!c.empty&&c.fuel>0;
 c.turbo=!!(c.boost||nitro);
 c.fuel=clamp(c.fuel+dt*(nitro?-27:c.drift?24:[15,10,7,6,8][d]),0,100);
 if(!c.fuel)c.empty=true;
 const thrust=gas?(ai?[15,19,23,25,27][d]:24):0;
 const drag=3+c.v*.102+(Math.abs(c.x)>6?Math.min(17,c.v*.49):0);
 const acceleration=thrust+(c.turbo?(d===4?42:35):0)+c.slip-drag-(brake?39:0)-(c.drift?5:0);
 const top=limit+c.slip+(c.turbo?(d===4?34:25):0);
 c.v=Math.max(0,c.v+dt*acceleration);
 if(c.v>top)c.v=Math.max(top,c.v-(Math.max(0,acceleration)+21)*dt);
 c.pitch=T.MathUtils.damp(c.pitch,brake?.043:gas?-.014:0,7,dt);
 c.steer=T.MathUtils.damp(c.steer,steer,12,dt);
 const assist=ai?0:[2.8,1.1,.18,.055,0][d]*(1-Math.abs(steer));
 const force=ai?0:bend*c.v*[.05,.16,.29,.37,.46][d];
 const lateral=steer*Math.min(c.v*.7,c.drift?16:12)+force-assist*c.x;
 c.lateral=T.MathUtils.damp(c.lateral,clamp(lateral,-c.v,c.v),c.drift?(d>=3?3:4.6):9,dt);
 c.s+=c.v*dt;c.x+=c.lateral*dt;
 if(Math.abs(c.x)>6.08){
  const side=Math.sign(c.x),impact=Math.abs(c.lateral);
  c.x=side*6.02;c.lateral=-side*Math.max(3,impact*.56);
  c.v*=1-Math.min(.125,impact*.009);
  if(impact>4||c.v>45)return side
 }
 return 0
}

// Resolve the shallower overlap axis and only transfer closing momentum.
export function bump(a,b){
 const dx=a.x-b.x,dz=a.s-b.s;
 const width=2.44-Math.abs(dx),depth=4.77-Math.abs(dz);
 if(width<=0||depth<=0)return 0;
 if(depth<width){
  const [front,back]=dz>0?[a,b]:[b,a];
  const closing=Math.max(0,back.v-front.v);
  front.s+=depth*.5;back.s-=depth*.5;
  front.v+=closing*.55;back.v-=closing*.55;
  return closing
 }
 const [right,left]=dx>0?[a,b]:[b,a];
 const center=clamp((a.x+b.x)*.5,-4.86,4.86);
 right.x=center+1.22;left.x=center-1.22;
 const closing=Math.max(0,left.lateral-right.lateral);
 right.lateral+=closing*.76;left.lateral-=closing*.76;
 return closing+Math.abs(a.v-b.v)*.35
}
