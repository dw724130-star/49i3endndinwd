import {shared,canvasMap} from './resources.js?v=15';
import {data,specs,lineup,difficulties} from './storage.js';
import * as T from 'three';
import {bodyFinish} from './shaders.js?v=15';
import {pads,halfWidth,startingGrid,roadFrame} from './environments.js?v=15';
const TAU=Math.PI*2,V=T.Vector3,clamp=T.MathUtils.clamp;

// Tail to splitter. z, half-width, deck, canopy, crown, arch flare.
const stations=[
 [-2.36,.85,.88,0,.02,0],[-2.28,.94,1,0,.02,0],[-2.14,.99,.96,0,.05,.01],
 [-1.82,1,.94,.01,.07,.05],[-1.48,1,.96,.13,.08,.065],[-1.1,.97,.95,.43,.05,.025],
 [-.74,.95,.93,.83,.04,0],[-.45,.94,.92,.98,.04,0],[-.12,.94,.92,1,.04,0],
 [.19,.95,.92,.94,.04,0],[.52,.96,.93,.62,.045,0],[.88,.98,.92,.15,.05,.01],
 [1.07,.99,.91,0,.07,.035],[1.46,1,.87,0,.09,.064],[1.82,.99,.81,0,.07,.045],
 [2.08,.97,.74,0,.06,.01],[2.27,.91,.65,0,.04,0],[2.36,.8,.51,0,.02,0]
];
export function createLoftedChassis({style,width,roof,belt,nose,rear,front,radius,lift}){
 const curve=fn=>new T.CatmullRomCurve3(stations.map(fn),false,'catmullrom',.4);
 const outline=curve(([z,w,h])=>new V(z,w*width,h*belt/.92+(nose-.705)*T.MathUtils.smoothstep(z,1,2.35)));
 const contours=curve(([z,w,h,c,k,f])=>new V(c**[.58,1,1,1,1.13,1.75,1.36,1.56][style],k,f));
 const pos=[],uv=[],paint=[],glass=[],rings=[],steps=85;
 for(let i=0;i<=steps;i++){
  const t=i/steps,{x:z,y:w,z:deck}=outline.getPoint(t);
  const {x:c,y:k,z:flare}=contours.getPoint(t);
  const d=Math.min(Math.abs(z-front),Math.abs(z-rear)),R=radius+.076;
  const arch=Math.sqrt(Math.max(0,R*R-d*d));
  const base=.165+T.MathUtils.smoothstep(z,2.25,2.36)*.028;
  const sill=base+(radius-lift-base)*T.MathUtils.smoothstep(R+.06-d,0,.06)+arch;
  // Blend over the full wheel well instead of following the tire arc.
  const flareTop=radius*2-lift+.13-.22*d*d;
  const shoulder=Math.max(deck-.092,flareTop),outer=w+flare;
  const haunch=Math.max(0,shoulder+.04-deck);
  const top=deck+Math.max(0,c)*(roof-belt)+.3*haunch;
  const scoop=T.MathUtils.smoothstep(z,-.96,-.78)*(1-T.MathUtils.smoothstep(z,-.76,-.18));
  const half=[
   [outer*.94,sill],[outer,sill+.035],[outer,sill+.035],
   [outer*.956-.148*scoop,sill*.44+shoulder*.56],[outer,shoulder],[outer,shoulder],
   [outer*.976,shoulder+.069],[w*.856,Math.max(deck-k*.6,shoulder+.055)],
   [w*.824,deck+haunch*.92],[w*(.799-.12*c),top-.02+haunch*.54],[w*(.71-.10*c),top+haunch*.28],
   [w*.39,top+k*.22+haunch*.09],[0,top+k*.34]
  ];
  const row=half.map(([x,y])=>[-x,y]).concat(half.slice(0,-1).reverse());
  const start=pos.length/3;rings.push(start);
  for(let j=0;j<row.length;j++){
   const [x,y]=row[j];pos.push(x,y,z);uv.push(j/24,(z+2.36)/4.72);
   if(!i||!j||[2,5,20,23].includes(j))continue;
   const a=start+j-1,b=rings[i-1]+j-1;
   const glazing=c>.095&&((j===9||j===16)&&Math.abs(z+.145)>.08||
     j>=10&&j<=15&&(z<-.62||z>.24));
   (glazing?glass:paint).push(b,a,a+1,b,a+1,b+1)
  }
 }
 // Separate end normals keep the bumper edges sharp.
 for(const start of [rings[0],rings[steps]]){
  const base=pos.length/3,outline=[];
  for(let j=0;j<25;j++){
   if([2,5,20,23].includes(j))continue;
   const a=(start+j)*3;pos.push(pos[a],pos[a+1],pos[a+2]);uv.push(.5+pos[a]*.4,pos[a+1]);
   outline.push(new T.Vector2(pos[a],pos[a+1]))
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(outline,[])){
   paint.push(base+a,base+(start?b:c),base+(start?c:b))
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(paint.concat(glass));g.addGroup(0,paint.length,0);g.addGroup(paint.length,glass.length,1);
 g.computeVertexNormals();return g
}

// Bake local component transforms and tints into one indexed draw per finish.
function collection(compact=false){
 const positions=[],normals=[],colors=[],indices=[],uv=[];
 function part(g,color,x=0,y=0,z=0){
  g.translate(x,y,z);
  const offset=positions.length/3,{position,normal,uv:tex}=g.attributes,c=new T.Color(color);
  for(let i=0;i<position.count;i++){
   positions.push(position.getX(i),position.getY(i),position.getZ(i));
   normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
   const tint=g.attributes.color;
   colors.push(tint?.getX(i)??c.r,tint?.getY(i)??c.g,tint?.getZ(i)??c.b);uv.push(tex?.getX(i)??0,tex?.getY(i)??0)
  }
  for(let i=0;i<(g.index?.count??position.count);i++)indices.push(offset+(g.index?g.index.getX(i):i));
  g.dispose()
 }
 function oval(color,x,y,z,w,h,d,angle=0){
  part(new T.SphereGeometry(1,12,6).scale(w,h,d).rotateX(angle),color,x,y,z)
 }
 function line(color,r,...points){
  const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
  part(new T.TubeGeometry(path,points.length===2?1:points.length*(compact?1:3),r,compact?4:6),color)
 }
 function geometry(){
  const g=new T.BufferGeometry();
  for(const [key,a] of Object.entries({position:positions,normal:normals,color:colors,uv}))
   g.setAttribute(key,new T.Float32BufferAttribute(a,key==='uv'?2:3));
  g.setIndex(indices);return g
 }
 return {part,oval,line,geometry}
}

function runningGear(root,wheels,radius,front,rear,width,index,style){
 const geometry=shared("wheel/"+style,()=>{
 const parts=collection(true),metal=0xd7deec,dark=0x11131b;
 function lathe(color,points){
  parts.part(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),26).rotateZ(-Math.PI/2),color)
 }
 lathe(dark,[[.29,-.185],[radius-.055,-.19],[radius-.015,-.164],[radius,-.12],[radius,.12],[radius-.015,.164],[radius-.055,.19],[.29,.185],[.29,-.185]]);
 lathe(metal,[[.282,.08],[.31,.08],[.32,.188],[.314,.2],[.29,.2],[.282,.08]]);
 const disc=(r,x,depth,color)=>parts.part(new T.CylinderGeometry(r,r,depth,24).rotateZ(Math.PI/2),color,x);
 disc(.275,.083,.026,0x787d89);disc(.084,.162,.06,dark);disc(.046,.194,.016,metal);
 const spokes=[6,8,5,10,7,9,12,14][style];
 for(let j=0;j<spokes;j++){
  const a=j*TAU/spokes,y=Math.cos(a),z=Math.sin(a);
  parts.line(style===6?0xeaba72:metal,.013+.072/spokes,[.17,.05*y,.05*z],[.147,.18*y-.028*z,.18*z+.028*y],[.194,.298*y,.298*z]);
  parts.line(0x24242a,.008,[.098,.16*y,.16*z],[.098,.241*y-.04*z,.241*z+.04*y]);
  for(const phase of [.12,.32]){
   const angle=a+phase;
   parts.part(new T.CircleGeometry(.009,6).rotateY(Math.PI/2),dark,.098,.251*Math.cos(angle),.251*Math.sin(angle))
  }
  if(j%2===0)parts.part(new T.CylinderGeometry(.012,.012,.025,6).rotateZ(Math.PI/2),metal,.192,.063*y,.063*z)
 }
 return parts.geometry()
 });
 const alloy=shared('alloy',()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.36}));
 const tires=new T.InstancedMesh(geometry,alloy,4);
 const brakes=new T.InstancedMesh(shared('caliper',()=>new T.SphereGeometry(1,10,6).scale(.034,.127,.061).translate(.119,0,.218)),
  shared('brake/'+(index%2),()=>new T.MeshLambertMaterial({color:index%2?0xffcc10:0xff2612})),4);
 for(const mesh of [tires,brakes]){
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.boundingSphere=new T.Sphere(new V(),3);root.add(mesh)
 }
 for(const z of [rear,front])for(const s of [-1,1]){
  const axle=new T.Object3D(),wheel=new T.Object3D();
  axle.position.set(s*(width-.134),radius-.03,z);
  wheel.rotation.y=s<0?Math.PI:0;wheel.rotation.order='XYZ';
  wheels.push({axle,wheel,radius,front:z===front,flip:wheel.rotation.y})
 }
 const m=new T.Matrix4();
 root.userData.roll=()=>{
  for(let i=0;i<4;i++){
   const {axle,wheel,flip}=wheels[i];axle.updateMatrix();wheel.updateMatrix();
   tires.setMatrixAt(i,m.multiplyMatrices(axle.matrix,wheel.matrix));
   brakes.setMatrixAt(i,m.makeRotationY(flip).premultiply(axle.matrix))
  }
  tires.instanceMatrix.needsUpdate=brakes.instanceMatrix.needsUpdate=true
 }
}

// Copy indexed vertices once per finish, keeping the glass/paint boundary hard.
// One standard-material draw per rival shell, including lights and brake LEDs.
function raceShell(chassis,parts){
 const positions=[],normals=[],tints=[],finish=[],indices=[];
 function add(g,kind,first=0,count=g.index.count){
  const {position,normal,color}=g.attributes;
  const mapping=new Int32Array(position.count).fill(-1);
  for(let j=first;j<first+count;j++){
   const i=g.index.getX(j);
   if(mapping[i]<0){
    mapping[i]=finish.length;finish.push(kind);
    positions.push(position.getX(i),position.getY(i),position.getZ(i));
    normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
    if(kind===2&&color)tints.push(color.getX(i),color.getY(i),color.getZ(i));
    else tints.push(1,1,1)
   }
   indices.push(mapping[i])
  }
 }
 for(const group of chassis.groups)add(chassis,group.materialIndex,group.start,group.count);
 add(parts.accents,0);add(parts.trim,2);add(parts.tips,2);
 add(parts.aero,3);add(parts.lights,4);add(parts.lamps,5);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 g.setAttribute('finishID',new T.Uint8BufferAttribute(finish,1));
 g.setIndex(indices);return g
}
function rivalFinish(color){
 const mat=new T.MeshStandardMaterial({color,metalness:.67,roughness:.22,vertexColors:true,envMapIntensity:1.55});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float finishID;varying float finishType;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\nfinishType=finishID;');
  shader.fragmentShader='varying float finishType;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    if(finishType>.5)diffuseColor.rgb=finishType<1.5?vec3(.004,.007,.018):
     finishType<2.5?vColor.rgb:finishType<3.5?vec3(.033,.038,.058):vec3(.012);
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(finishType>.5)roughnessFactor=finishType<1.5?.065:finishType<2.5?.32:.58;
   `)
   .replace('#include <emissivemap_fragment>',`
    totalEmissiveRadiance=finishType>4.5?totalEmissiveRadiance:finishType>3.5?vec3(3.,4.,5.):vec3(0.);
   `)
 };
 mat.customProgramCacheKey=()=> 'race-shell';
 return mat
}

export function car(style,index=0,night=false,tier=2){
 const root=new T.Group(),shell=new T.Group(),wheels=[];
 root.add(shell);
 const baja=style===1,muscle=style===2,supercar=[3,5,6,7].includes(style);
 const lift=baja?.176:0,roof=[1.51,1.647,1.455,1.237,1.39,1.16,1.29,1.11][style];
 const width=[1.01,1.027,1.081,1.085,1.041,1.09,1.106,1.13][style],radius=baja?.514:supercar?.392:.427;
 const rear=[-1.35,-1.46,-1.53,-1.53,-1.46,-1.61,-1.58,-1.62][style],front=[1.38,1.43,1.51,1.43,1.49,1.35,1.59,1.54][style];
 const belt=[.982,1.015,1.021,.854,.92,.836,.894,.802][style],nose=[.78,.849,.885,.655,.688,.645,.68,.615][style];
 const tail=supercar?.902:belt+.038,exhaust=supercar?.29:.775;
 const number=['07','18','42','09','53','86','25','91','64','31','14','77'][index];
 const spec=specs[style];
 const color=index?[0,0x00b4ff,0xffc401,0x932aff,0x7af20c,0xff1238,0xff58c5,0x21e1ba,0xf8faff,0xf7801f,0x6850ff,0x458452][index]:(data.paints[style]??spec.color);
 const chassis=shared('chassis/'+style,()=>createLoftedChassis({style,width,roof,belt,nose,rear,front,radius,lift}));
 const parts=shared('details/'+style,()=>{
 const tips=collection(),accents=collection(),trim=collection(),aero=collection(),lights=collection(),lamps=collection();
 const black=0x090c13,chrome=0xcbd6e2,white=0xffffff;
 const tailY=belt*.79;
 trim.oval(black,0,tailY,-2.354,.915,.118,.045);
 trim.oval(black,0,.314,-2.325,1.01,.164,.084);
 // A curved black grille sits behind the metal surround and crossed slats.
 trim.oval(black,0,.337,2.354,.756,.129,.046);
 trim.part(new T.TorusGeometry(1,.043,5,36).scale(.727,.127,.35),0x414852,0,.337,2.409);
 for(let j=-11;j<=11;j++){
  const x=j*.058,dy=.112*Math.sqrt(1-(x/.69)**2);
  for(const dir of [-1,1])trim.line(0x313947,.004,[x-dir*dy*.45,.337-dy,2.403],[x+dir*dy*.45,.337+dy,2.403])
 }
 aero.oval(white,0,.174,2.166,1.035,.039,.321);
 for(let j=-3;j<=3;j++)aero.oval(white,j*.16,.206,-2.237,.019,.117,.269,-.21);
 const wingY=tail+[.105,.25,.135,.284,.175,.09,.212,.416][style],span=[.936,1.035,1.01,1.18,1.014,1.045,1.107,1.205][style];
 aero.oval(white,0,wingY,-2.056,span,.042,[.105,.17,.145,.245,.14,.18,.216,.26][style],.15);
 for(const s of [-1,1]){
  const x=s*[.54,.74,.59,.68,.72,.78,.45,.58][style];
  aero.line(white,muscle?.036:.029,[x,tail-.09,-1.86],[x,wingY+.048,-1.82],[x,wingY+.067,-1.97],[x,wingY,-2.052]);
  aero.oval(white,s*(span-.041),wingY,-2.05,.021,muscle?.06:.112,.235,.16);
  accents.line(white,.014,[s*(span-.025),wingY+.041,-2.24],[s*(span-.025),wingY+.096,-2.04],[s*(span-.025),wingY+.055,-1.9]);
  trim.oval(black,s*.63,nose*.76,2.325,.226,.087,.065);
  for(let i=0;i<3;i++){
   const x=s*(.526+i*.094),y=nose*.76-.021+i*.004;
   trim.part(new T.TorusGeometry(.039,.006,5,12),chrome,x,y,2.39);
   lights.oval(white,x,y,2.392,.029,.028,.015)
  }
  lights.line(white,.018,[s*.41,nose*.76,2.38],[s*.69,nose*.76+.026,2.39],[s*.814,nose*.76+.066,2.345]);
  lamps.line(white,.017,[s*.097,tailY+.029,-2.409],[s*.64,tailY+.03,-2.402],[s*.85,tailY+.068,-2.384]);
  for(let j=0;j<5;j++){
   const x=.37+j*.093;
   lamps.line(white,.021,[s*x,tailY-.055,-2.406],[s*(x+.035),tailY-.006,-2.406])
  }
  trim.line(0x212839,.009,[s*(width*.953),belt-.104,-.78],[s*(width*.944),belt-.105,-.18],[s*(width*.968),belt-.102,.72]);
  accents.line(white,.024,[s*width*.946,.33,-.854],[s*width*.917,.58,-.811],[s*width*.947,.75,-.53]);
  trim.line(black,.027,[s*.799,belt,.63],[s*1.074,belt+.105,.55]);
  accents.oval(white,s*1.116,belt+.129,.56,.145,.067,.103);
  trim.oval(chrome,s*1.116,belt+.129,.484,.107,.048,.027);
  trim.oval(black,s*(width*.93-.06),.518,-.717,.052,.184,.2,.49);
  for(let j=0;j<4;j++)trim.line(0x505966,.011,[s*width*.94,.41+j*.066,-.828],[s*width*.916,.41+j*.066,-.59]);
  aero.line(white,.044,[s*width,.22,-.951],[s*width,.191,0],[s*width,.22,.89]);
  for(const z of [rear,front]){
   const well=radius+.087;
   trim.part(new T.CircleGeometry(radius-.048,32).rotateY(s*Math.PI/2),black,s*.634,radius-lift,z);
   const liner=new T.CylinderGeometry(well,well,.707,32,1,true,-Math.PI,Math.PI).rotateZ(-Math.PI/2);
   liner.index.array.reverse();
   const n=liner.attributes.normal;
   for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
   trim.part(liner,black,s*.66,radius-lift,z)
  }
  for(const k of [-1,1]){
   const px=s*(exhaust+k*.091);
   trim.part(new T.CylinderGeometry(.079,.079,.23,20,1,true).rotateX(Math.PI/2),chrome,px,.372,-2.345);
   tips.part(new T.TorusGeometry(.072,.014,6,20),chrome,px,.372,-2.461);
   trim.part(new T.CircleGeometry(.073,20).rotateY(Math.PI),black,px,.372,-2.452)
  }
  if(baja)trim.line(black,.041,[s*.71,roof-.06,.24],[s*.71,roof+.04,-.63],[s*.89,tail,-1.99]);
 }
 if(baja){
  trim.oval(black,0,roof+.08,.18,.811,.109,.111);
  for(let j=-4;j<=4;j++)lights.oval(white,j*.164,roof+.086,.265,.063,.042,.047)
 }
 if(muscle){
  trim.oval(chrome,0,belt,.134+1.18,.398,.132,.432);
  trim.oval(black,0,belt+.03,1.67,.268,.068,.06)
 }
 if(supercar)for(let j=0;j<6;j++)aero.oval(white,0,roof-.093-j*.061,-.795-j*.145,.709,.026,.11,-.35);
 if(style===7){
  aero.oval(white,0,wingY-.128,-2.025,span,.026,.162,.13);
  aero.line(white,.056,[0,roof-.04,-.45],[0,wingY-.11,-1.98])
 }
 if(style===6)for(const side of [-1,1])for(let j=0;j<4;j++)
  aero.oval(white,side*.5,.876-.026*j,1.23+j*.12,.207,.032,.062,.16);
 if(style===5)for(const side of [-1,1])
  trim.part(new T.TorusGeometry(.198,.038,6,18),chrome,side*.42,1.012,-.69);
 const result={};
 for(const [name,part] of Object.entries({trim,accents,aero,lamps,tips,lights})){
  result[name]=shared('detail/'+style+'/'+name,()=>part.geometry())
 }
 return result
 });
 let paint,brakeLamp;
 if(index){
  paint=brakeLamp=rivalFinish(color);
  shell.add(new T.Mesh(shared('rival/'+style,()=>raceShell(chassis,parts)),paint))
 }else{
 paint=bodyFinish(color,[.21,.225,.18,.14,.17,.19,.13,.16][style],.8,tier);
 const weave=canvasMap("weave",64,64,ctx=>{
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
 const seams=canvasMap("seams",512,512,ctx=>{
  ctx.fillStyle='#fff';ctx.fillRect(0,0,512,512);
  ctx.fillStyle='#292929';
  for(const x of [0,345]){
   for(const y of [148,342])ctx.fillRect(x,y,167,2);
   ctx.fillRect(x?345:165,148,2,196)
  }
  for(const x of [195,315])ctx.fillRect(x,367,2,133);
  ctx.fillRect(195,498,122,2)
 });
 seams.colorSpace=weave.colorSpace=T.NoColorSpace;
 Object.assign(paint,{bumpMap:seams,bumpScale:.012,roughnessMap:seams});
 const glass=shared('glass',()=>new T.MeshPhysicalMaterial({color:0x091424,metalness:.28,roughness:.04,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:2.2}));
 const body=new T.Mesh(chassis,[paint,glass]);
 body.castShadow=true;shell.add(body);
 brakeLamp=new T.MeshStandardMaterial({color:0x980009,emissive:0xff001c,emissiveIntensity:1.65,toneMapped:false});
 const nozzle=new T.MeshStandardMaterial({color:0xcbd6e2,metalness:.77,roughness:.23});
 root.userData.nozzle=nozzle;
 shell.add(new T.Mesh(parts.accents,paint),
  new T.Mesh(parts.trim,shared('trim',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.29,metalness:.48}))),
  new T.Mesh(parts.aero,shared('aero',()=>new T.MeshStandardMaterial({color:0x333744,map:weave,bumpMap:weave,bumpScale:.0016,roughnessMap:weave,roughness:.61,metalness:.44}))),
  new T.Mesh(parts.lamps,brakeLamp),new T.Mesh(parts.tips,nozzle),
  new T.Mesh(parts.lights,shared('led',()=>new T.MeshBasicMaterial({color:new T.Color(3,4,5)}))))
 }
 const plate=new T.Mesh(shared('plate',()=>new T.PlaneGeometry(.53,.148).rotateY(Math.PI)),new T.MeshBasicMaterial({map:canvasMap("plate/"+number,320,90,ctx=>{
  ctx.fillStyle='#0c1019';ctx.fillRect(0,0,320,90);ctx.fillStyle='#d8ff39';
  ctx.font='italic 900 56px Arial';ctx.textAlign='center';ctx.fillText('RUSH '+number,160,67)
 })}));
 plate.position.set(0,.511,-2.409);shell.add(plate);
 runningGear(root,wheels,radius,front,rear,width,index,style);
 const ao=canvasMap("ao/"+style,128,256,ctx=>{
  function patch(x,z,w,h,a){
   ctx.save();ctx.translate(64+x*32,128-z*32);ctx.scale(w*32,h*32);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.58,'rgba(0,0,0,'+a*.86+')');g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  patch(0,0,1.78,3.54,.62);patch(0,0,1.49,3.18,.91);
  for(const z of [front,rear])for(const s of [-1,1])patch(s*(width-.134),z,.45,.71,1)
 });
 const shadow=new T.Mesh(shared('contact',()=>new T.PlaneGeometry(4,8).rotateX(-Math.PI/2)),new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false}));
 shadow.position.y=.017;shadow.renderOrder=1;root.add(shadow);root.userData.shadow=shadow;
 root.userData.brakeLamp=brakeLamp;
 root.userData.sample=roadFrame();
 for(const part of shell.children){part.updateMatrix();part.matrixAutoUpdate=false}
 return {root,shell,wheels,index,color,lift,exhaust,spec,mass:spec.strength,
  repaint(value){this.color=value;paint.color.setHex(value)},...startingGrid[index],edge:halfWidth-(index?1.82:.92),v:0,lateral:0,
  heading:0,pitch:0,charge:0,mini:0,burning:false,air:0,verticalSpeed:0,fuel:0,turbo:false,boost:0,contact:0,steer:0,drift:false,slip:0}
}
export function pose(c,track,dt=0,render=true){
 // Integrate suspension and wheel phase at physics rate, compose the rig once.
 const wheels=c.wheels;
 if(dt>0){
  const gravity=31+Math.min(75,c.v)**2*track.verticalCurve(c.s);
  c.verticalSpeed-=gravity*dt;
  c.air=Math.max(0,c.air+c.verticalSpeed*dt);
  if(!c.air)c.verticalSpeed=0
 }
 for(let i=0;i<wheels.length;i++){
  const w=wheels[i];
  w.wheel.rotation.x=(w.wheel.rotation.x+dt*c.v/w.radius)%TAU
 }
 if(!render)return;
 const r=track.frame(c.s,c.root.userData.sample);
 r.at(c.x,.045+c.air,c.root.position);
 const shadow=c.root.userData.shadow;
 shadow.position.y=.017-c.air;shadow.material.opacity=1/(1+c.air*1.4);
 c.root.rotation.set(-Math.asin(r.f.y),Math.atan2(r.f.x,r.f.z),-r.bank,'YXZ');
 c.root.rotateY(c.driver?-c.driver.heading:data.autoCenter?-c.lateral*(c.drift?.038:.011):-c.heading-c.steer*(c.drift?.21:0));
 c.shell.position.y=c.lift+.007*Math.sin(c.s*1.9);
 c.shell.rotation.z=-c.lateral*.008;c.shell.rotation.x=c.pitch||0;
 const nozzle=c.root.userData.nozzle;
 if(nozzle){
  nozzle.emissive.setHex(c.charge<.42?0xff8605:c.charge<.78?0x00edff:0xff15dc);
  nozzle.emissiveIntensity=c.charge>0?2+4*c.charge:0;
 }
 const lamp=c.root.userData.brakeLamp;
 if(lamp.userData.braking!==!!c.braking){
  lamp.userData.braking=!!c.braking;
  lamp.emissiveIntensity=c.braking?5.8:1.65;
  lamp.emissive.setHex(c.braking?0xff3718:0xff001c)
 }
 const steering=-c.steer*.35+(c.driver||!data.autoCenter?0:clamp(r.bend*.5,-.18,.18));
 for(let i=0;i<wheels.length;i++)if(wheels[i].front)wheels[i].axle.rotation.y=steering
}

const boostMultiplier=1.30;
const braking=39;
const padSpeed=d=>d>=4?34:25;
// Take the first recommended garage model, independent of the bot's visual body ID.
const tiers=[
 {skill:.25,min:.45,max:.95},
 {skill:.45,min:.30,max:.65},
 {skill:.68,min:.15,max:.35},
 {skill:.85,min:.05,max:.15},
 {skill:.98,min:.05,max:.15},
 {skill:1,min:0,max:0,expert:true}
].map((tier,d)=>({...tier,spec:lineup.find(model=>model.recommended===difficulties[d])}));
const randomBetween=(a,b)=>a+(b-a)*Math.random();
function driver(c,d){
 const tier=tiers[d],delay=randomBetween(tier.min,tier.max);
 c.spec=tier.spec;c.mass=c.spec.strength;
 return {
  tier,difficulty:d,baseLaneOffset:randomBetween(-.65,.65)*halfWidth,aggression:tier.expert?randomBetween(.91,1):randomBetween(.2,.9),
  paceVariance:randomBetween(-.04,.04),phase:randomBetween(0,TAU),
  launchDelay:delay,waiting:delay,gridLane:c.x,travel:0,targetLaneOffset:c.x,
  checkIn:randomBetween(2.5,4.5),state:'racing',remaining:0,outside:0,
  passTime:0,passLane:c.x,cell:null,decisionIn:0,burst:0,
  here:roadFrame(),ahead:roadFrame(),delta:new V(),position:new V(),curvature:0,heading:0,lastLateral:0,
  commands:{drift:false,steer:0,gas:false,brake:false,boost:false}
 }
}
function gapTo(a,b,length){
 const diff=a.s-b.s;
 return diff-Math.round(diff/length)*length
}

// Choose a passing side by measuring both free corridors, including cars closing from behind.
function overtake(c,leader,cars,length){
 const p=c.driver,space=c.edge-1;
 let left=leader.x+space,right=space-leader.x;
 for(let i=0;i<cars.length;i++){
  const other=cars[i];
  if(other===c||other===leader||other.finished||other.out)continue;
  const gap=gapTo(other,c,length);
  if(gap< -8||gap>26)continue;
  const dx=other.x-leader.x+.32*other.lateral;
  if(dx<0)left=Math.min(left,-dx-1.35);
  else right=Math.min(right,dx-1.35)
 }
 if(Math.max(left,right)<3.1)return;
 const side=left>right?-1:1;
 p.passLane=clamp(leader.x+side*(4.8-p.aggression),-space,space);
 p.passTime=1.12+.38*p.aggression
}
function mistakes(p,bend,pressure,dt){
 const {skill}=p.tier;
 p.checkIn-=dt;p.remaining-=dt;
 if(p.checkIn<=0){
  p.checkIn=randomBetween(2.5,4.5);
  const odds=(1-skill)**1.62*(pressure?1.45:1);
  if(p.state==='racing'&&Math.abs(bend)>.115+skill*.052&&Math.random()<odds){
   p.state='late';p.remaining=.24+.15*p.aggression;p.outside=Math.sign(bend);
   p.passTime=0;p.burst=0
  }
 }
 if(p.remaining>0)return;
 if(p.state==='late'){p.state='wide';p.remaining=.78}
 else if(p.state==='wide'){p.state='recovering';p.remaining=.60}
 else p.state='racing'
}

function rival(c,cars,track,dt){
 const p=c.driver,{skill,expert}=p.tier,{grip}=c.spec,botLimit=c.edge;
 const look=expert?clamp(17+c.v*.13,20,36):clamp(28+c.v*.1,28,35);
 const near=track.bendAt(c.s+8),ahead=track.bendAt(c.s+look);
 const far=track.bendAt(c.s+look+c.v*(.62-.31*p.aggression));
 const bend=Math.abs(near)>Math.abs(ahead)?near:ahead;
 const turn=Math.abs(far)>Math.abs(bend)?far:bend;
 let challenger=null,behind=30,leader=null,closest=expert?48:32,repel=0,pressure=false;
 for(let i=0;i<cars.length;i++){
  const o=cars[i];
  if(o===c||o.finished||o.out)continue;
  const dz=gapTo(o,c,track.length),dx=c.x-o.x;
  if(dz>0&&dz<closest&&Math.abs(dx)<2.58){leader=o;closest=dz}
  if(expert&&dz< -5&&-dz<behind&&o.v>c.v&&Math.abs(dx)<8){challenger=o;behind=-dz}
  const distance2=dx*dx+dz*dz;
  if(distance2>100)continue;
  pressure=true;
  const sign=Math.abs(dx)>.04?Math.sign(dx):c.index>o.index?1:-1;
  const weight=(1-distance2/100)**2;
  repel+=sign*weight*(1-T.MathUtils.smoothstep(Math.abs(dx),2.6,6.5))
 }
 p.passTime=Math.max(0,p.passTime-dt);
 const closing=leader?c.v-leader.v:0;
 if(leader&&closest<(expert?36:22)&&closing>.18&&!p.passTime&&p.state==='racing'&&p.travel>25){
  overtake(c,leader,cars,track.length)
 }
 c.slip=skill>.8&&leader&&closest>6&&closest<(expert?46:27)?(expert?4.5:1.5+.5*skill):0;
 mistakes(p,turn,pressure,dt);

 // Roll once per opportunity. A failed check cannot turn into a success on the next tick.
 const cell=c.fuel<(expert?100:74)?track.supply?.target(c):null;
 if(cell!==p.cell){
  p.cell=cell;p.seek=!!cell&&Math.random()<Math.min(1,1.5*skill*skill)
 }
 p.decisionIn-=dt;p.burst=Math.max(0,p.burst-dt);
 const open=Math.abs(turn)<.125&&Math.abs(track.bendAt(c.s+c.v*1.12))<.15;
 if(!open||p.state!=='racing'||c.fuel<=0||c.boost)p.burst=0;
 if(p.decisionIn<=0){
  // Above the probability cap, spend the excess on quicker decisions.
  const usage=1.5*skill**2.5;
  p.decisionIn=expert?.1:randomBetween(1.6,3.2)*(1.45-skill)/Math.max(1,usage);
  if(open&&p.state==='racing'&&c.v>13.5&&!c.boost&&c.fuel>0&&
   Math.random()<Math.min(1,usage*(p.passTime?1.55:1)))p.burst=expert?c.spec.nitro:.3+1.44*skill
 }
 const apex=-clamp(ahead*5,-1,1);
 const natural=p.baseLaneOffset+1.18*Math.sin(p.phase+c.s*.014);
 const racingLine=expert?-clamp(track.bendAt(c.s+look+6)*5,-1,1):apex;
 let lane=T.MathUtils.lerp(natural,racingLine*Math.min(8,botLimit*.58),skill*(expert?.98:.79)*Math.abs(racingLine));
 if(challenger&&Math.abs(turn)<.16)lane=T.MathUtils.lerp(lane,challenger.x+challenger.lateral*.25,.8);
 if(cell&&p.seek)lane=cell.x;
 if(p.passTime&&!(expert&&cell&&p.seek&&closest>12))lane=p.passLane;
 const player=cars[0];
 if(skill<.5&&!player.out&&!player.finished&&Math.abs(gapTo(player,c,track.length))<19&&Math.abs(player.x-lane)<4.1){
  lane=player.x+(c.x>=player.x?5:-5)
 }
 if(p.state==='late'||p.state==='wide')lane=p.outside*(botLimit-.46);
 if(p.state==='recovering')lane=T.MathUtils.lerp(lane,p.outside*12,p.remaining/.6);
 // Hold the painted grid lanes until the rear row has room to accelerate.
 lane=T.MathUtils.lerp(p.gridLane,lane,T.MathUtils.smoothstep(p.travel,18,85));
 p.targetLaneOffset=T.MathUtils.damp(p.targetLaneOffset,clamp(lane,.46-botLimit,botLimit-.46),3.9+3*p.aggression,dt);

 // Pure pursuit in the actual banked road frame. A forward chord supplies signed
 // steering curvature, and separation adds lateral acceleration independently.
 const r=p.here=track.frame(c.s,p.here);
 const goal=p.ahead=track.frame(c.s+look,p.ahead);
 const chord=goal.at(p.targetLaneOffset,0,p.delta).sub(r.at(c.x,0,p.position));
 const forward=chord.dot(r.f),across=chord.dot(r.side);
 const error=across*Math.cos(p.heading)-forward*Math.sin(p.heading);
 const pursuit=2*error/Math.max(90,forward*forward+across*across);
 const avoid=clamp(repel,-1,1)*(17+10*(1-skill))/Math.max(500,c.v*c.v);
 const edge=Math.sign(c.x)*T.MathUtils.smoothstep(Math.abs(c.x),botLimit-2.65,botLimit)*.023;
 const maxCurve=Math.min(.104,grip/Math.max(1,c.v*c.v));
 // A missed braking point carries the car across its line until grip returns.
 const runout=p.state==='wide'?p.outside*.011*T.MathUtils.smoothstep(p.remaining,0,.34):0;
 const desired=clamp(pursuit+avoid+runout-edge,-maxCurve,maxCurve);
 p.curvature=T.MathUtils.damp(p.curvature,desired,expert?22:8+skill*6,dt);
 const cmd=p.commands;
 cmd.steer=clamp(Math.atan(p.curvature*2.96)/.35,-1,1);
 cmd.limit=c.spec.maxSpeed*(1+p.paceVariance);
 // Brake only for the grip-limited approach. A second bend penalty used to
 // slow even the matching car on gentle sweepers and cancel straightaway pads.
 let target=cmd.limit+c.slip+(c.boost?padSpeed(p.difficulty):0);
 // Sample the braking distance, not just the next chord. At high speed
 // a complete chicane may lie between two steering targets.
 const horizon=Math.min(190,c.v*c.v/(2*braking)+look);
 for(let distance=10;distance<horizon;distance+=14){
  const curve=Math.abs(track.curvatureAt(c.s+distance));
  if(curve<.003)continue;
  const safe=grip*(.76+.16*p.aggression)/curve+2*braking*Math.max(0,distance-14+9*p.aggression);
  if(target*target>safe)target=Math.sqrt(safe)
 }
 if(p.state==='late')target=cmd.limit;
 if(p.state==='wide'||p.state==='recovering')target*=p.state==='wide'?.69:.86;
 const blocked=leader&&closest<7.5+Math.max(0,closing)*.34;
 if(blocked)target=Math.min(target,Math.max(0,leader.v-2));
 cmd.boost=p.burst>0&&!blocked&&target>=cmd.limit*.95;
 cmd.gas=c.v<target||cmd.boost;
 cmd.brake=!cmd.boost&&c.v>target+1.4+2*p.aggression;
 return cmd
}

function advanceRival(c,track,dt){
 const p=c.driver;
 // Integrate yaw relative to the changing road tangent. Account for the
 // shorter arc on inside lanes and retain lateral impulses from collisions.
 const road=track.curvatureAt(c.s);
 const stride=clamp(1-road*c.x,.62,1.48);
 const speed=c.v*Math.cos(p.heading)/stride;
 const mismatch=c.lateral-p.lastLateral;
 const impact=clamp(mismatch/Math.max(14,c.v),-.18,.18);
 p.heading=clamp(p.heading+impact+(c.v*p.curvature-speed*road)*dt,-.42,.42);
 c.lateral=c.v*Math.sin(p.heading);
 c.s+=speed*dt;c.x+=c.lateral*dt;p.travel+=c.v*dt;
 const botLimit=c.edge=track.widthAt(c.s)-1.82;
 if(Math.abs(c.x)>botLimit){
  const side=Math.sign(c.x);
  c.x=side*botLimit;p.heading=-side*.045;
  c.lateral=c.v*Math.sin(p.heading);p.curvature=-side*.009
 }
 p.lastLateral=c.lateral;
}
const assistStrength=[2.8,1.1,.18,.055,0,0],cornerForce=[.05,.16,.29,.37,.46,.46];
export function drive(c,input,cars,track,d,dt){
 const ai=c.index!==0;
 c.edge=track.widthAt(c.s)-(ai?1.82:.92);
 if(ai){
  if(!c.driver)c.driver=driver(c,d);
  const hold=Math.min(c.driver.waiting,dt);
  c.driver.waiting-=hold;dt-=hold;
  if(dt<=0)return 0
 }
 const {gas,brake,steer,boost,drift,limit=c.spec.maxSpeed}=ai?rival(c,cars,track,dt):input;
 c.contact=Math.max(0,c.contact-dt);c.boost=Math.max(0,c.boost-dt);
 const local=c.s%track.length;
 if(Math.abs(c.x)<2.38)for(let i=0;i<pads.length;i++){
  const offset=local-pads[i]*track.length;
  if(offset>=0&&offset<9){c.boost=1.04;break}
 }
 const grip=(c.spec.grip-54)/46;
 const wasDrifting=c.drift;
 c.drift=!!(drift&&c.v>13&&Math.abs(steer)>.1);
 if(!ai){
  c.mini=Math.max(0,c.mini-dt);
  if(c.drift)c.charge=Math.min(1,c.charge+dt);
  else if(wasDrifting){
   if(!brake&&gas&&c.charge>.42)c.mini=c.charge*(.28+.42*grip);
   c.charge=0
  }
  if(brake)c.mini=0
 }
 // Track pads provide their own boost and never consume bottle fuel.
 const nitro=boost&&c.fuel>0&&!c.boost;
 if(nitro)c.fuel=Math.max(0,c.fuel-dt*100/c.spec.nitro);
 const mini=c.mini>0&&gas&&!nitro;
 c.burning=!!(nitro&&c.fuel>0);
 c.turbo=!!(mini||c.boost||(nitro&&c.fuel>0));
 c.throttle=!!gas;c.braking=!!brake;
 const thrust=gas?c.spec.acceleration:0;
 const drag=3+c.v*.102+(Math.abs(c.x)>c.edge-.08?Math.min(17,c.v*.49):0);
 const extraThrust=(c.boost?(d>=4?42:35):nitro?30:mini?12+9*grip:0);
 const extraSpeed=c.boost?padSpeed(d):nitro?limit*(boostMultiplier-1):mini?6+6*grip:0;
 const acceleration=thrust+extraThrust+c.slip-drag-(brake?braking:0)-(c.drift?5:0);
 const top=limit+c.slip+extraSpeed;
 c.v=Math.max(0,c.v+dt*acceleration);
 if(c.v>top)c.v=Math.max(top,c.v-(Math.max(0,acceleration)+21)*dt);
 c.pitch=T.MathUtils.damp(c.pitch,brake?.043:gas?-.014:0,7,dt);
 c.steer=T.MathUtils.damp(c.steer,clamp(steer,-1,1),12,dt);
 if(ai){advanceRival(c,track,dt);return 0}
 const response=c.drift?(d>=3?3:4.6)+grip*2:8+grip*4;
 if(data.autoCenter){
  const assist=assistStrength[d]*Math.max(0,1-Math.abs(steer));
  const force=track.bendAt(c.s)*c.v*cornerForce[d]*(1.18-.4*grip);
  const lateral=steer*Math.min(c.v*.7,c.drift?14+4*grip:11+2*grip)+force-assist*c.x;
  c.lateral=T.MathUtils.damp(c.lateral,clamp(lateral,-c.v,c.v),response,dt);
  c.heading=0;c.s+=c.v*dt
 }else{
  // Conserve world heading without input as the road turns underneath.
  const road=track.curvatureAt(c.s);
  const forward=c.v*Math.cos(c.heading)/clamp(1-road*c.x,.62,1.48);
  const yaw=c.steer*Math.min(c.v*.07,(c.drift?1.6:1.23)+.44*grip);
  c.heading=clamp(c.heading+(yaw-forward*road)*dt,-.82,.82);
  c.lateral=T.MathUtils.damp(c.lateral,c.v*Math.sin(c.heading),response,dt);
  c.s+=forward*dt
 }
 c.x+=c.lateral*dt;
 const wallLimit=c.edge=track.widthAt(c.s)-.92;
 if(Math.abs(c.x)>wallLimit){
  const side=Math.sign(c.x),impact=Math.abs(c.lateral);
  c.heading=-side*.08;c.x=side*(wallLimit-.06);c.lateral=-side*Math.max(3,impact*.56);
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
  const share=back.mass/(front.mass+back.mass);
  front.s+=depth*share;back.s-=depth*(1-share);
  front.v+=closing*1.1*share;back.v-=closing*1.1*(1-share);
  const shove=Math.min(7,closing*.26)*Math.sign(front.x-back.x||front.index-back.index||1);
  front.lateral+=shove*share;back.lateral-=shove*(1-share);
  return closing
 }
 const [right,left]=dx>0?[a,b]:[b,a];
 const low=-left.edge+1.22;
 const high=right.edge-1.22;
 const share=left.mass/(left.mass+right.mass);
 const center=clamp(right.x+width*share-1.22,low,high);
 right.x=center+1.22;left.x=center-1.22;
 const closing=Math.max(0,left.lateral-right.lateral);
 right.lateral+=closing*1.52*share;left.lateral-=closing*1.52*(1-share);
 return closing+Math.abs(a.v-b.v)*.35
}

// Physics uses unwrapped metres. Only the position on the circuit wraps.
export function startTiming(c,length,d=data.difficulty){
 c.heading=c.charge=c.mini=0;c.fuel=0;c.boost=0;c.turbo=false;
 if(c.index)c.driver=driver(c,d);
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

function compare(a,b){
 if(a.out!==b.out)return a.out?1:-1;
 if(a.out)return b.elimination-a.elimination||a.index-b.index;
 if(a.finished||b.finished)return a.finishTime-b.finishTime||a.index-b.index;
 return b.progress-a.progress||a.index-b.index
}
export function positionOf(cars,player){
 let rank=1;
 for(let i=0;i<cars.length;i++)if(compare(cars[i],player)<0)rank++;
 return rank
}
export function standings(cars,out=[]){
 out.length=cars.length;
 for(let i=0;i<cars.length;i++){
  const c=cars[i];let j=i;
  while(j&&compare(c,out[j-1])<0){out[j]=out[j-1];j--}
  out[j]=c
 }
 return out
}
