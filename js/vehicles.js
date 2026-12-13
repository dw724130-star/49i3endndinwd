import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bodyFinish} from './shaders.js?v=2';
import {pads} from './environments.js';
const TAU=Math.PI*2,V=T.Vector3,clamp=T.MathUtils.clamp;
import {groundLights} from './effects.js';

function canvasMap(width,height,draw){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 draw(canvas.getContext('2d'));
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 return texture
}

export function car(style,finish,index=0,night=false,tier=2){
 const root=new T.Group(),shell=new T.Group(),wheels=[];
 root.add(shell);
 const baja=style===1,muscle=style===2,supercar=style===3;
 const lift=baja?.176:0,roof=[1.404,1.647,1.455,1.237][style];
 const width=[1.047,1.027,1.081,1.085][style],radius=baja?.514:.427;
 const rear=[-1.49,-1.46,-1.53,-1.53][style],front=[1.46,1.43,1.51,1.43][style];
 const belt=[.936,1.015,1.021,.854][style],nose=[.702,.849,.885,.57][style];
 const tail=supercar?.902:belt+.038,exhaust=supercar?.29:.775;
 const number=['07','18','42','09','53','86'][index];
 const color=index?[0,0x00b4ff,0xffc401,0x932aff,0x7af20c,0xff1238][index]:[0xff5105,0x256035,0xdd0927,0x555966,0xffb917,0x04ffef,0xf8faff][finish];
 const accent=index?['','#fbff42','#151822','#20faff','#172222','#ffffff'][index]:finish===6?'#194bfc':'#141922';
 const mat=(color,roughness=.47,metalness=.16)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const paint=bodyFinish(color,finish===1?.94:.235,finish===4?.74:.33,tier);
 const weave=canvasMap(64,64,ctx=>{
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
   const cross=(i+j)%2;
   for(let n=0;n<8;n++){
    const value=60+(cross?36:0)+Math.round(Math.sin(n*.42)*70);
    ctx.fillStyle='rgb('+value+','+value+','+(value+8)+')';
    ctx.fillRect(i*8+(cross?n:0),j*8+(cross?0:n),cross?1:8,cross?8:1)
   }
  }
 });
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(7,7);
 const carbon=mat(0x363947,.28,.38);carbon.map=weave;
 if(finish===3)paint.map=weave;
 const trim=mat(0x10141e,.36),black=mat(0x04050a,.72),rubber=mat(0x0b0c10,.86);
 const chrome=mat(0xe2ebff,.179,.8),alloy=mat(index%2?0x9195a4:0xcdd4df,.24,.68);
 const rotor=mat(0x646974,.49,.58),caliper=mat(index%2?0xffd923:0xff2312,.28,.38);
 const glass=new T.MeshPhysicalMaterial({color:0x13304b,metalness:.1,roughness:.05,clearcoat:1,reflectivity:.96,
  clearcoatRoughness:.042,transparent:true,opacity:.65,depthWrite:false,side:T.DoubleSide});
 const led=new T.MeshStandardMaterial({color:0xeafaff,emissive:0xdefaff,emissiveIntensity:2.5});
 const brakeLamp=new T.MeshStandardMaterial({color:0x980009,emissive:0xff001c,emissiveIntensity:1.65,toneMapped:false});
 const badge=new T.MeshBasicMaterial({map:canvasMap(256,160,ctx=>{
  ctx.fillStyle='#101521';ctx.fillRect(0,0,256,160);
  ctx.fillStyle='#fff';ctx.font='italic 900 134px Arial';ctx.textAlign='center';ctx.fillText(number,123,129);
  ctx.fillStyle='#ceff36';ctx.fillRect(0,146,256,14)
 })});
 const stripes=new T.MeshStandardMaterial({map:canvasMap(256,64,ctx=>{
  ctx.fillStyle=accent;
  for(const [x,w] of [[6,8],[24,96],[136,index%2?56:96],[242,8]])ctx.fillRect(x,0,w,64)
 }),alphaTest:.48,roughness:.28,side:T.DoubleSide});
 const plate=new T.MeshBasicMaterial({map:canvasMap(320,90,ctx=>{
  ctx.fillStyle='#0c1019';ctx.fillRect(0,0,320,90);ctx.fillStyle='#d8ff39';
  ctx.font='italic 900 56px Arial';ctx.textAlign='center';ctx.fillText('RUSH '+number,160,67)
 })});
 function add(g,m,x=0,y=0,z=0,parent=shell){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);
  o.castShadow=m!==glass&&!m.isMeshBasicMaterial;o.receiveShadow=!m.isMeshBasicMaterial;return o
 }
 function box(m,x,y,z,w,h,d,r=.025,parent=shell){
  return add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z,parent)
 }
 function rod(m,a,b,r){
  const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5);
  const o=add(new T.CylinderGeometry(r,r,dir.length(),8),m,mid.x,mid.y,mid.z);
  o.quaternion.setFromUnitVectors(new V(0,1,0),dir.normalize())
 }
 function panel(m,a,b,c,d){
  const g=new T.BufferGeometry().setFromPoints([a,b,c,d]);
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return add(g,m)
 }
 // Each section defines the longitudinal station, shoulder width and deck height.
 function loft(sections){
  const pos=[],uv=[],ix=[];
  sections.forEach(([z,w,y],i)=>{
   const ring=[[-w*.81,.27],[-w,.48],[-w*.99,y-.104],[-w*.88,y-.022],[-w*.63,y],[0,y+.012],[w*.63,y],[w*.88,y-.022],[w*.99,y-.104],[w,.48],[w*.81,.27]];
   ring.forEach(([x,h],j)=>{
    pos.push(x,h,z);uv.push((x+1.2)/2.4,z/2);
    if(i&&j){const k=i*11+j;ix.push(k-12,k-1,k,k-12,k,k-11)}
   })
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  add(g,paint)
 }
 const hoodStart=supercar?1.24:muscle?.79:1.035;
 const deck=[[ -2.21,width*.9,tail-.04],[-1.96,width,tail],[-1.49,width,tail+.024],[-.85,width*.94,belt],[.34,width*.93,belt],[hoodStart,width*.97,belt],[1.56,width*.98,Math.max(nose+.08,belt-.066)],[2.09,width*.93,nose+.028],[2.235,width*.84,nose]];
 loft(deck);
 function ribbon(a,b){
  const w=finish===6?.358:.24;
  panel(stripes,new V(-w,a[2]+.016,a[0]),new V(w,a[2]+.016,a[0]),new V(w,b[2]+.016,b[0]),new V(-w,b[2]+.016,b[0]))
 }
 for(const i of [0,1,5,6,7])ribbon(deck[i],deck[i+1]);
 // Sculpted sill with actual circular openings, plus separately flared outer arches.
 const profile=new T.Shape(),archY=radius-lift,archR=radius+.053;
 profile.moveTo(-2.129,.303);profile.lineTo(-front-archR,archY);
 profile.absarc(-front,archY,archR,Math.PI,0,true);
 profile.lineTo(-front+archR+.09,.29);profile.lineTo(-rear-archR-.1,.29);
 profile.absarc(-rear,archY,archR,Math.PI,0,true);
 profile.lineTo(2.13,.33);profile.lineTo(2.13,tail-.137);
 profile.quadraticCurveTo(1.52,1.079,.91,belt-.068);
 profile.bezierCurveTo(.3,belt-.132,-.51,belt-.08,-.91,belt-.058);
 profile.quadraticCurveTo(-1.46,1.085,-2.13,nose-.017);profile.closePath();
 const sideBody=new T.ExtrudeGeometry(profile,{depth:width*2-.124,curveSegments:10,bevelSize:.034,bevelThickness:.058,bevelSegments:4});
 sideBody.translate(0,0,.062-width);sideBody.rotateY(Math.PI/2);add(sideBody,paint);
 box(carbon,0,.219,0,1.95,.12,4.39,.055);
 const lip=new T.Shape();
 lip.moveTo(-1.11,1.82);lip.lineTo(-1.135,2.224);lip.quadraticCurveTo(0,2.532,1.135,2.224);lip.lineTo(1.11,1.82);lip.closePath();
 const splitter=new T.ExtrudeGeometry(lip,{depth:.037,bevelSize:.015,bevelThickness:.012,bevelSegments:2});
 splitter.rotateX(Math.PI/2);add(splitter,carbon,0,.269,0);
 box(paint,0,.47,2.134,2.055,.456,.239,.103);
 box(black,0,.423,2.267,1.17,.249,.058,.039);
 for(let n=-2;n<=2;n++)box(trim,n*.183,.423,2.301,.028,.213,.022,0);
 box(paint,0,.578,-2.131,2.04,.573,.219,.081);
 box(black,0,tail-.183,-2.225,2.001,.267,.113,.048);
 box(brakeLamp,0,tail-.133,-2.288,1.946,.044,.029);
 box(carbon,0,.367,-2.218,2.109,.266,.194,.068).rotation.x=-.12;
 for(let j=-3;j<=3;j++)box(trim,j*.163,.257,-2.217,.032,.199,.356,.009).rotation.x=-.19;
 add(new T.PlaneGeometry(.562,.156),plate,0,supercar?.585:.55,-2.332).rotation.y=Math.PI;
 const backTop=supercar?-.454:baja?-.71:-.688,frontTop=supercar?.443:muscle?.175:.318;
 const backFoot=supercar?-1.072:baja?-.965:-1.533;
 const cabin=(s,y,z)=>new V(s*(y===roof?.693:.892),y,z);
 const A=s=>cabin(s,belt,hoodStart),B=s=>cabin(s,roof,frontTop);
 const C=s=>cabin(s,roof,backTop),D=s=>cabin(s,tail,backFoot);
 panel(glass,A(-1),A(1),B(1),B(-1));
 panel(glass,D(1),D(-1),C(-1),C(1));
 box(paint,0,roof,(frontTop+backTop)/2,1.45,.077,frontTop-backTop+.075,.041);
 ribbon([backTop,0,roof+.025],[frontTop,0,roof+.025]);
 box(black,0,belt+.018,-.125,1.59,.054,1.62);
 for(const s of [-1,1]){
  panel(glass,D(s),A(s),B(s),C(s));
  rod(paint,A(s),B(s),.047);rod(paint,C(s),D(s),.069);
  rod(trim,A(s),D(s),.026);rod(trim,B(s),C(s),.028);
  rod(trim,new V(s*.87,belt,-.289),new V(s*.693,roof,-.289),.039);
  rod(alloy,new V(-s*.65,belt,-.61),new V(s*.59,roof-.057,backTop),.027);
  box(trim,s*.388,(belt+roof)/2-.04,-.219,.391,roof-belt-.032,.176,.06).rotation.x=-.14;
  box(black,s*.388,roof-.125,-.234,.251,.186,.178,.071);
  rod(carbon,new V(s*.89,belt,.626),new V(s*1.119,belt+.124,.589),.033);
  box(paint,s*1.148,belt+.123,.576,.282,.118,.207,.058);
  box(chrome,s*1.147,belt+.122,.475,.209,.068,.026);
  box(black,s*.826,nose-.029,2.212,.479,.166,.137,.059).rotation.y=s*.24;
  box(led,s*.816,nose-.009,2.288,.416,.035,.029).rotation.y=s*.24;
  box(led,s*.99,nose-.059,2.246,.029,.113,.028).rotation.z=-s*.35;
  box(trim,s*.83,.433,2.258,.334,.19,.053,.033);
  for(let k=0;k<3;k++)box(brakeLamp,s*(.709+k*.09),tail-.213,-2.294,.041,.084,.024,0).rotation.z=s*.38;
  for(const d of (supercar||baja?[0]:[-.101,.101])){
   const x=s*(exhaust+d),r=supercar||baja?.132:.094;
   add(new T.CylinderGeometry(r,r,.196,20),chrome,x,.39,-2.293).rotation.x=Math.PI/2;
   add(new T.CircleGeometry(r*.8,20),black,x,.39,-2.394).rotation.y=Math.PI
  }
  // Inset vents and raised lips match the rake of the hood.
  const pitch=Math.atan2(deck[6][2]-deck[7][2],.53);
  const ventY=(deck[6][2]+deck[7][2])/2;
  box(black,s*.465,ventY+.013,1.825,.263,.024,.386,.018).rotation.x=pitch;
  for(let j=-1;j<=1;j++)box(carbon,s*.465,ventY+.031-j*.093*Math.sin(pitch),1.825+j*.093,.237,.026,.051,.008).rotation.x=pitch+.18;
  box(carbon,s*width,.275,0,.17,.111,1.986,.047);
  box(paint,s*(width+.082),.318,0,.035,.056,1.862);
  const scoop=new T.Shape();
  scoop.moveTo(.162,.413);scoop.lineTo(.824,.772);scoop.quadraticCurveTo(.966,.802,.841,.457);scoop.lineTo(.162,.413);
  const intake=new T.ExtrudeGeometry(scoop,{depth:.034,bevelThickness:.012,bevelSegments:3,bevelSize:.018});
  intake.rotateY(Math.PI/2);add(intake,black,s*width-.017,0,0);
  rod(paint,new V(s*(width+.051),.405,-.147),new V(s*(width+.077),.739,-.864),.039);
  box(trim,s*(width+.008),belt-.159,-.147,.036,.037,.17);
  add(new T.PlaneGeometry(.584,.365),badge,s*(width+.015),.598,.362).rotation.y=s*Math.PI/2;
  for(const z of [rear,front]){
   const flare=new T.TorusGeometry(archR+.012,baja?.078:.062,8,28,Math.PI);
   flare.scale(1,1,1.66);flare.rotateY(Math.PI/2);
   add(flare,baja?carbon:paint,s*(width+.032),archY,z);
   const axle=new T.Group(),wheel=new T.Group();
   axle.position.set(s*(width-.022),radius,z);root.add(axle);axle.add(wheel);
   wheels.push({axle,wheel,radius,front:z>0});
   const tyre=[[.322,-.162],[radius-.034,-.167],[radius-.009,-.144],[radius,-.107],[radius,.107],[radius-.009,.144],[radius-.034,.167],[.322,.162],[.322,-.162]];
   const tireGeometry=new T.LatheGeometry(tyre.map(p=>new T.Vector2(...p)),32);
   tireGeometry.rotateZ(Math.PI/2);add(tireGeometry,rubber,0,0,0,wheel);
   for(let j=0;j<24;j++){
    const a=j*Math.PI/12;
    box(rubber,0,radius*Math.cos(a),radius*Math.sin(a),.254,baja?.031:.009,baja?.068:.022,0,wheel).rotation.x=a
   }
   add(new T.CylinderGeometry(.32,.32,.236,28),black,0,0,0,wheel).rotation.z=Math.PI/2;
   add(new T.CylinderGeometry(.255,.255,.025,28),rotor,s*.132,0,0,wheel).rotation.z=Math.PI/2;
   add(new T.TorusGeometry(.314,.016,6,32),chrome,s*.19,0,0,wheel).rotation.y=Math.PI/2;
   add(new T.CylinderGeometry(.317,.317,.064,32,1,true),alloy,s*.154,0,0,wheel).rotation.z=Math.PI/2;
   alloy.side=T.DoubleSide;
   const spokes=[10,6,5,8][style];
   for(let j=0;j<spokes;j++){
    const a=j*TAU/spokes;
    box(alloy,s*.193,.171*Math.cos(a),.171*Math.sin(a),.025,.269,muscle?.07:.035,0,wheel).rotation.x=a+.149;
    box(black,s*.146,.216*Math.cos(a+.26),.216*Math.sin(a+.26),.006,.019,.019,0,wheel)
   }
   box(caliper,s*.161,.023,.195,.03,.181,.088,.017,axle);
   for(const [r,x,m] of [[.085,.199,trim],[.048,.217,chrome]])add(new T.CylinderGeometry(r,r,.03,14),m,s*x,0,0,wheel).rotation.z=Math.PI/2;
   batch(wheel)
  }
  if(night){
   const beam=new T.SpotLight(0xe1faff,155,55,.52,.59,1.25);
   beam.position.set(s*.74,nose,2.32);beam.target.position.set(s*2,-.45,18);shell.add(beam,beam.target)
  }
 }
 if(baja){
  box(carbon,0,roof+.125,.214,1.59,.177,.194);
  for(let j=-4;j<=4;j++)box(led,j*.167,roof+.125,.322,.136,.108,.048);
  for(const s of [-1,1]){
   rod(trim,new V(s*.71,roof,backTop),new V(s*.946,tail,-2.04),.066);
   rod(trim,new V(s*.72,roof+.065,frontTop),new V(s*.72,roof+.065,backTop),.046)
  }
  box(trim,0,.526,-2.41,2.135,.086,.089)
 }else if(muscle){
  box(chrome,0,belt+.072,1.342,.8,.229,.774,.086);
  box(black,0,belt+.087,1.734,.703,.143,.037);
  for(const x of [-.218,0,.218])add(new T.TorusGeometry(.063,.012,6,18),chrome,x,belt+.087,1.766);
  box(paint,0,tail+.076,-2.079,2.117,.125,.221,.048).rotation.x=.3
 }else if(supercar){
  for(let j=0;j<7;j++)box(carbon,0,tail+.068-j*.005,-1.146-j*.123,1.401,.053,.11,.013).rotation.x=-.19;
  box(carbon,0,tail+.124,-2.06,2.121,.047,.284).rotation.x=.14;
  for(const s of [-1,1])box(trim,s*.714,tail+.067,-2.04,.043,.139,.12)
 }else{
  for(const s of [-1,1]){
   const x=s*.697;
   rod(carbon,new V(x,tail,-1.76),new V(x,1.394,-1.768),.045);
   rod(carbon,new V(x,1.394,-1.768),new V(x,1.369,-2.046),.045);
   box(carbon,s*1.118,1.31,-2,.05,.196,.43);
   box(paint,s*1.148,1.34,-2,.013,.034,.387,0)
  }
  box(carbon,0,1.31,-2,2.257,.064,.341).rotation.x=.111;
  box(carbon,0,1.37,-2.155,2.24,.043,.067)
 }
 const shadow=add(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.54,depthWrite:false}),0,.019,0,root);
 shadow.scale.set(1.23,2.48,1);shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;
 // Merge fixed mesh parts by material, leaving pivots and brake calipers independent.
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
 root.userData.illuminate=groundLights(root,index);
 root.userData.brakeLamp=brakeLamp;
 return {root,shell,wheels,index,color,lift,exhaust,s:index*5,x:index%2?2:-2,v:0,lateral:0,
  fuel:100,boost:0,contact:0,lane:0,steer:0,drift:false,passTime:0,passLane:0,slip:0}
}
export function pose(c,track,dt=0){
 const r=track.frame(c.s);
 c.root.position.copy(r.at(c.x,.045));
 c.root.rotation.set(-Math.asin(r.f.y),Math.atan2(r.f.x,r.f.z),-r.bank,'YXZ');
 c.root.rotateY(-c.lateral*(c.drift?.038:.011));
 c.shell.position.y=c.lift+.007*Math.sin(c.s*1.9);
 c.shell.rotation.z=-c.lateral*.008;c.shell.rotation.x=c.pitch||0;
 const lamp=c.root.userData.brakeLamp;
 lamp.emissiveIntensity=c.braking?5.8:1.65;
 lamp.emissive.setHex(c.braking?0xff3718:0xff001c);
 for(const {axle,wheel,radius,front} of c.wheels){
  wheel.rotation.x=(wheel.rotation.x+dt*c.v/radius)%(2*Math.PI);
  if(front)axle.rotation.y=-c.steer*.35+clamp(r.bend*.5,-.18,.18)
 }
}

const speeds=[.60,.82,.98,1.05,1.12],baseSpeed=69;
function gapTo(a,b,length){
 const diff=a.s-b.s;
 return diff-Math.round(diff/length)*length
}
function rival(c,cars,track,d,dt){
 const local=c.s%track.length;
 const gapToCar=o=>gapTo(o,c,track.length);
 const near=track.frame(c.s+9),ahead=track.frame(c.s+23+c.v*.36);
 const bend=Math.max(Math.abs(near.bend),Math.abs(ahead.bend));
 const apex=clamp(-near.bend*22+ahead.bend*7,-1,1);
 let lane=apex*[1,1.9,3,3.9,4.5][d]+Math.sin(c.index*3.7)*1.3;
 const pad=pads.some(u=>u*track.length-local<53&&u*track.length-local>-6);
 if(pad)lane=0;
 const traffic=cars.filter(o=>o!==c&&!o.finished&&!o.out);
 const leader=traffic.filter(o=>gapToCar(o)>0&&gapToCar(o)<38&&Math.abs(o.x-c.x)<2.48).sort((a,b)=>gapToCar(a)-gapToCar(b))[0];
 c.passTime=Math.max(0,c.passTime-dt);
 c.slip=0;
 if(leader){
  const gap=gapToCar(leader);
  if(d===4&&gap>10){lane=leader.x;c.slip=5}
  if(gap<(d===4?12:24)+Math.max(0,c.v-leader.v)*.28&&c.passTime===0){
   const options=[-4.8,-2.5,0,2.5,4.8];
   const score=x=>Math.abs(x-lane)+.6*Math.abs(x-c.x)+traffic.reduce((n,o)=>
    n+(Math.abs(gapToCar(o))<27&&Math.abs(o.x-x)<2.45?25:0),0);
   c.passLane=options.sort((a,b)=>score(a)-score(b))[0];c.passTime=.64
  }
 }
 if(c.passTime>0)lane=c.passLane;
 const player=cars[0],gap=gapToCar(player);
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
 const local=c.s%track.length;
 if(Math.abs(c.x)<2.38&&pads.some(u=>local>=u*track.length&&local<u*track.length+9))c.boost=1.04;
 c.drift=!!(drift&&c.v>13&&Math.abs(steer)>.1);
 if(!boost||c.fuel>16)c.empty=false;
 const nitro=boost&&!c.empty&&c.fuel>0;
 c.turbo=!!(c.boost||nitro);
 c.fuel=clamp(c.fuel+dt*(nitro?-27:c.drift?24:[15,10,7,6,8][d]),0,100);
 if(!c.fuel)c.empty=true;
 c.throttle=!!gas;c.braking=!!brake;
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
export function bump(a,b,length){
 const dx=a.x-b.x,dz=length?gapTo(a,b,length):a.s-b.s;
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

// Physics uses unwrapped metres. Only the position on the circuit wraps.
export function startTiming(c,length){
 c.t=c.s/length;
 c.completedLaps=0;c.currentLap=1;c.sector=0;c.progress=c.t;
 c.lapStart=0;c.bestLap=Infinity;c.finishTime=Infinity;
 c.finished=false;c.out=false;c.elimination=0
}

export function trackLap(c,previous,length,totalLaps,clock,dt){
 if(c.finished)return false;
 const distance=c.s-previous;
 const t0=c.t;
 const t=c.s/length-Math.floor(c.s/length);
 c.t=t;
 const start=c.completedLaps*length;
 const line=start+length;
 // Never treat grid contact or a backwards recrossing as almost a full lap.
 c.progress=c.completedLaps+clamp((c.s-start)/length,0,1);
 if(distance<=0)return false;
 // Reject discontinuities and missed sectors. Rebase at the same physical
 // position so a subsequent complete circuit can still count.
 if(distance>=length*.1||(previous<line&&c.s>=line&&c.sector!==3)){
  c.sector=0;
  if(c.s>=line){
   c.s=start+t*length;
   c.progress=c.completedLaps+t;
   c.lapStart=clock+dt
  }
  return false
 }
 const gate=start+(c.sector+1)*length/4;
 if(c.sector<3&&previous<gate&&c.s>=gate)c.sector++;
 if(t0<=.9||t>=.1||previous>=line||c.s<line||c.sector!==3)return false;
 const crossed=clock+dt*(line-previous)/distance;
 c.bestLap=Math.min(c.bestLap,crossed-c.lapStart);
 c.lapStart=crossed;c.sector=0;c.completedLaps++;
 c.currentLap=Math.min(totalLaps,c.completedLaps+1);
 c.finished=c.completedLaps===totalLaps;
 c.progress=c.finished?totalLaps:c.completedLaps+t;
 if(c.finished)c.finishTime=crossed;
 return true
}

export function standings(cars){
 return [...cars].sort((a,b)=>{
  if(a.out!==b.out)return a.out?1:-1;
  if(a.out)return b.elimination-a.elimination||a.index-b.index;
  if(a.finished||b.finished)return a.finishTime-b.finishTime||a.index-b.index;
  return b.progress-a.progress||a.index-b.index
 })
}
