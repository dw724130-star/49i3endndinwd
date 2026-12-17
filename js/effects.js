import {canvasMap,upload,stream} from './resources.js?v=15';
import * as T from 'three';
const V=T.Vector3,R=Math.random;
function falloff(ring=false){
 return canvasMap(ring?'halo':'mist',128,128,ctx=>{
 const g=ctx.createRadialGradient(64,64,0,64,64,64);
 const stops=ring?[[0,.1],[.47,.32],[.52,1],[.59,.32],[1,0]]:[[0,1],[.39,.92],[.62,.48],[.84,.09],[1,0]];
 for(const [r,a] of stops)g.addColorStop(r,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 })
}
function lightPlane(map){
 return new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
}
// Keep rain seed positions fixed in world space. Wrap the volume around the camera
// in the vertex shader so movement has parallax without streaming a particle buffer.
export function atmosphere({scene,wet,night,lighting,space,factory},q){
 const clock={value:0},speed={value:0},pixels={value:720};
 let rain,glare;
 if(wet){
  const positions=new Float32Array([1250,2400,3900][q]*3);
  for(let i=0;i<positions.length;i++)positions[i]=R();
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{clock,speed,pixels,tint:{value:new T.Color(night?0x9bcaff:0xd9f3ff)}},
   vertexShader:`
    uniform float clock,speed,pixels;
    varying float alpha;
    varying vec2 axis;
    void main(){
     vec3 box=vec3(44.,25.,44.);
     vec3 velocity=vec3(3.8,-21.-position.x*7.,1.3);
     vec3 delta=mod((position-.5)*box+velocity*clock-cameraPosition+.5*box,box)-.5*box;
     vec3 view=mat3(viewMatrix)*delta;
     gl_Position=projectionMatrix*vec4(view,1.);
     float z=max(.1,-view.z);
     gl_PointSize=clamp(pixels*.22/z,3.,46.);
     vec3 v=mat3(viewMatrix)*velocity;
     axis=normalize(vec2(v.x,-v.y)+vec2(view.x,-view.y)*speed/z*.54+vec2(.01));
     alpha=(1.-smoothstep(12.,22.,length(delta)))*smoothstep(.45,2.,z);
    }`,
   fragmentShader:`
    uniform vec3 tint;
    varying vec2 axis;
    varying float alpha;
    void main(){
     vec2 p=gl_PointCoord-.5;
     float width=abs(dot(p,vec2(-axis.y,axis.x)));
     float streak=(1.-smoothstep(.005,.055,width))*(1.-smoothstep(.1,.5,abs(dot(p,axis))));
     gl_FragColor=vec4(tint,streak*alpha*.42);
    }`
  });
  rain=new T.Points(g,mat);rain.frustumCulled=false;rain.renderOrder=6;scene.add(rain)
 }else if(!space&&!factory){
  const material=new T.SpriteMaterial({map:falloff(),transparent:true,depthWrite:false,
   color:0xffcd8b,blending:T.AdditiveBlending,fog:false});
  glare=new T.Sprite(material);glare.scale.setScalar(410);scene.add(glare)
 }
 const seeds=[];
 for(let i=0;i<70;i++){
  const a=i*2.39996;
  for(let j=0;j<2;j++)seeds.push(Math.cos(a),Math.sin(a),j)
 }
 const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
 const streaks=new T.LineSegments(lines,new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,uniforms:{clock,speed},
  vertexShader:`
   uniform float clock,speed;
   varying float opacity;
   void main(){
    float phase=fract(clock*2.7+position.x*39.1);
    vec2 ray=position.xy/max(abs(position.x),abs(position.y));
    float reach=.74+phase*.34+position.z*.12;
    gl_Position=vec4(ray*reach,0.,1.);
    opacity=position.z*smoothstep(52.,84.,speed)*sin(phase*3.14159);
   }`,
  fragmentShader:`varying float opacity;
    void main(){gl_FragColor=vec4(.75,.87,1.,.48*opacity);}`
 }));
 streaks.frustumCulled=false;streaks.renderOrder=9;scene.add(streaks);
 const forward=new V();
 return (camera,time,v,sheltered)=>{
  clock.value=time;speed.value=v;pixels.value=scene.userData.height||720;
  streaks.visible=v>52;
  if(rain)rain.visible=!sheltered;
  if(glare){
   glare.position.copy(camera.position).addScaledVector(lighting.sun,865);
   const facing=camera.getWorldDirection(forward).dot(lighting.sun);
   glare.material.opacity=.29*T.MathUtils.smoothstep(facing,.64,.99)
  }
 }
}
// Two connected strips per car, with a bounded ring of quads and GPU age fade.
function skidTrails(scene,frame,capacity){
 const geometry=new T.BufferGeometry(),clock={value:0},history=Array.from({length:12},()=>({edges:Array.from({length:4},()=>new V()),time:-Infinity,s:0}));
 const points=stream(new T.BufferAttribute(new Float32Array(capacity*12),3));
 const born=stream(new T.BufferAttribute(new Float32Array(capacity*4),1));
 const indices=[];
 for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3);
 geometry.setIndex(indices);geometry.setAttribute('position',points);geometry.setAttribute('birth',born);
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  side:T.DoubleSide,
  vertexShader:`attribute float birth;uniform float clock;varying float alpha;
   void main(){
    alpha=.68*(1.-smoothstep(3.,8.,clock-birth));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.023,.018,.029,alpha);}`
 }));
 mesh.frustumCulled=false;mesh.renderOrder=-1;scene.add(mesh);
 const r=frame(0),point=new V(),axis=new V();
 let slot=0,written=0,from=0,pending=0;
 geometry.setDrawRange(0,0);
 function flush(){
  if(!pending)return;
  const wrap=from+pending>capacity;
  upload(points,4*(wrap?capacity:pending),wrap?0:from*4);
  upload(born,4*(wrap?capacity:pending),wrap?0:from*4);
  geometry.setDrawRange(0,6*written);pending=0
 }

 function mark(c,time,active){
  clock.value=time;
  const last=history[c.index];
  if(!active){last.time=-Infinity;return}
  const join=time-last.time<.16&&Math.abs(c.s-last.s)<11;
  if(join&&Math.abs(c.s-last.s)<.5)return;
  frame(c.s-1.46,r);
  const rear=c.x-1.46*axis.set(0,0,1).applyQuaternion(c.root.quaternion).dot(r.side);
  if(join&&!pending)from=slot;
  for(let i=0;i<4;i++){
   const x=rear+(i<2?-.94:.94)+(i%2?.125:-.125);
   r.at(x,.024,point);
   if(join){
    const v=slot*4+i%2;
    last.edges[i].toArray(points.array,3*v);point.toArray(points.array,3*(v+2));
    born.setX(v,last.time);born.setX(v+2,time);
    if(i%2)slot=(slot+1)%capacity
   }
   last.edges[i].copy(point)
  }
  last.s=c.s;last.time=time;
  if(join){pending+=2;written=Math.min(capacity,written+2)}
 }
 return {mark,flush}
}
export function effects({scene,frame,length,wet,sheltered},q){
 const count=[240,510,960][q],coins=[];
 const pool=Array.from({length:count},()=>({p:new V(),v:new V(),life:0,color:new T.Color()}));
 const scratch=new V(),up=new V(0,1,0),direction=new V(),tint=new T.Color();
 const dummy=new T.Object3D();
 function batch(g,m,n){
  const b=new T.InstancedMesh(g,m,n);b.frustumCulled=false;
  b.count=0;stream(b.instanceMatrix);scene.add(b);return b
 }
 const dust=batch(new T.IcosahedronGeometry(.5),new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),count);
 const skid=skidTrails(scene,frame,[960,1600,2400][q]);
 const metal=(color,emissive)=>new T.MeshStandardMaterial({color,emissive,metalness:.9,roughness:.18});
 const profile=[[.355,-.06],[.38,-.088],[.445,-.088],[.49,-.045],[.49,.045],[.445,.088],[.38,.088],[.355,.06],[.355,-.06]];
 const rim=batch(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32).rotateX(Math.PI/2),metal(0xffd03a,0x8a4904),72);
 const face=batch(new T.CylinderGeometry(.37,.37,.096,32).rotateX(Math.PI/2),metal(0xffa40c,0x673100),72);
 const star=new T.Shape();
 for(let j=0;j<10;j++){
  const r=j%2?.143:.316,a=j*Math.PI/5;
  star[j?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))
 }
 star.closePath();
 const emblem=batch(new T.ExtrudeGeometry(star,{depth:.165,bevelSize:.014,bevelThickness:.011,bevelSegments:2}).translate(0,0,-.0825),metal(0xffea66,0xd47705),72);
 const halo=batch(new T.PlaneGeometry(2.15,2.15).rotateX(-Math.PI/2),lightPlane(falloff(true)),72);
 halo.material.color.setRGB(1.8,.83,.05);
 const pieces=[rim,face,emblem],coinParts=[...pieces,halo];
 for(let i=0;i<72;i++){
  const s=length*(.025+Math.floor(i/3)*.04)+i%3*4,x=Math.sin(Math.floor(i/3)*2)*4;
  const r=frame(s);
  coins.push({s,x,p:r.at(x,1),floor:r.at(x,.082),yaw:Math.atan2(r.f.x,r.f.z),up:r.up})
 }
 let cursor=0;
 function spawn(p,color,size,life,speed,gravity){
  const item=pool[cursor];
  item.p.copy(p);item.v.set(R()-.5,R(),R()-.5).multiplyScalar(speed);
  item.life=item.max=life;item.size=size;item.gravity=gravity;
  item.color.copy(color);
  const particle=pool[cursor];cursor=(cursor+1)%count;return particle
 }
 function sparks(p){
  for(let i=0;i<20;i++)spawn(p,hot,.045+R()*.105,.16+R()*.32,6,16)
 }
 // Tire mist and smoke use one soft billboard pool, independent of pickup sparks.
 const vaporCount=[112,210,340][q],vapor=batch(new T.PlaneGeometry(1,1),
  new T.MeshBasicMaterial({map:falloff(),transparent:true,depthWrite:false}),vaporCount);
 const opacity=stream(new T.InstancedBufferAttribute(new Float32Array(vaporCount),1));
 vapor.geometry.setAttribute('fade',opacity);
 vapor.material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float fade;varying float alphaFade;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n alphaFade=fade;');
  shader.fragmentShader='varying float alphaFade;\n'+shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\n diffuseColor.a*=alphaFade;')
 };

 const plumes=Array.from({length:vaporCount},()=>({p:new V(),life:0}));
 const flame=batch(new T.ConeGeometry(1,1,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending}),96);
 const hot=new T.Color(5,1.6,.21),blue=new T.Color(.19,1.6,4),core=new T.Color(4,3,1);
 const coinGlow=new T.Color(5,2.45,.19),flash=new T.Color();
 const gears=[0,14,27,41,56,72,91,121];
 let nozzle=0,tail=0;
 const facing=new V(),aim=new V(),viewRotation=new T.Quaternion();
 for(const b of [vapor,dust,flame]){
  b.setColorAt(0,tint);stream(b.instanceColor)
 }
 function puff(position,side,color,size,life,alpha){
  const p=plumes[tail];tail=(tail+1)%vaporCount;
  p.p.copy(position);p.life=p.max=life*(.8+.4*R());
  p.color=color;p.alpha=alpha;p.size=size;p.rise=.86+R();
  p.wind=side*(.3+.8*R());p.spin=R()*6.28
 }
 function local(c,x,y,z){
  return scratch.set(x,y,z).applyQuaternion(c.root.quaternion).add(c.root.position)
 }
 function trail(c,dt,time,camera){
  if(!dt)return;
  const dist=c.root.position.distanceToSquared(camera.position);
  const angle=Math.abs(Math.atan2(c.lateral,Math.max(1,c.v)));
  const sliding=c.air<.04&&c.v>12&&(angle>.23||c.drift&&angle>.075);
  const braking=c.air<.04&&c.braking&&c.v>23;
  c.slideTime=sliding?(c.slideTime||0)+dt:0;
  skid.mark(c,time,sliding||braking);
  if(c.index&&aim.subVectors(c.root.position,camera.position).dot(camera.getWorldDirection(facing))< -3)return;
  viewRotation.copy(camera.quaternion);
  const densityScale=c.index?1-T.MathUtils.smoothstep(dist,32*32,112*112):1;
  direction.set(0,0,1).applyQuaternion(c.root.quaternion);
  c.gear??=0;c.pop=Math.max(0,(c.pop||0)-dt);
  if(c.mini>0&&!c.wasMini||c.burning&&!c.wasBurning)c.pop=.19;
  c.wasMini=c.mini>0;c.wasBurning=c.burning;
  if(c.gear<6&&c.v>gears[c.gear+1]){c.gear++;if(c.throttle)c.pop=.115}
  if(c.gear>0&&c.v<gears[c.gear]-2)c.gear--;
  const spray=wet&&c.v>24&&!sheltered(c.s);
  const gravel=Math.abs(c.x)>c.edge-.14&&c.v>5;
  for(let side=-1;side<=1;side+=2){
   if(c.turbo||c.pop>0){
    const length=(c.pop>0&&c.turbo?1.52:c.turbo?.86:.38)*(.7+R()*.52);
    for(let k=-1;k<=1;k+=2)for(let layer=0;layer<2;layer++){
     const extent=layer?length*.54:length,radius=layer?.046:.082;
     dummy.position.copy(local(c,side*(c.exhaust+k*.091),.372+c.lift,-2.46-extent*.5));
     dummy.quaternion.copy(c.root.quaternion);dummy.scale.set(radius,radius,extent);
     dummy.updateMatrix();flame.setMatrixAt(nozzle,dummy.matrix);
     flame.setColorAt(nozzle++,layer?core:c.turbo?blue:hot)
    }
   }
   if(c.air<.04&&(spray||sliding||gravel||braking)&&(densityScale===1||R()<densityScale)){
    const thick=sliding||braking,density=thick?2:1;
    for(let j=0;j<density;j++){
     puff(local(c,side*.95,.17,-1.56-j*c.v*dt/density),side,
      thick?0xd6d8de:spray?0xb8d7df:0xb87648,thick?2.35:1.16,thick?.96:.42,thick?.56:.24)
    }
   }
   if(sliding&&c.slideTime>.18&&dist<75*75){
    const rate=Math.min(1,angle*3+.2)*Math.min(1,c.slideTime);
    for(let j=R();j<dt*105*rate*densityScale;j++){
     const spark=spawn(local(c,side*.94,.22,-1.57),R()<.5?hot:core,.048+R()*.096,.19+R()*.26,4,14);
     spark.v.addScaledVector(direction,-7-R()*6)
    }
   }
   if((c.pop>0||c.burning&&R()<.37)&&(densityScale===1||R()<densityScale)){
    const p=local(c,side*c.exhaust,.39+c.lift,-2.7);
    puff(p,side,0xffc189,.94,.47,.34);
    spawn(p,hot,.085,.26,3,8).v.addScaledVector(direction,-10)
   }
  }
 }
 function commit(mesh,n){
  mesh.count=n;upload(mesh.instanceMatrix,n);
  if(mesh.instanceColor)upload(mesh.instanceColor,n)
 }
 function particles(dt){
  commit(flame,nozzle);nozzle=0;skid.flush();
  let n=0;
  for(const p of plumes){
   if(p.life<=0||(p.life-=dt)<=0)continue;
   const age=1-p.life/p.max,size=p.size*(.26+1.22*(1-(1-age)**2));
   p.p.y+=dt*p.rise;p.p.x+=dt*(p.wind+.63*Math.sin(age*7+p.spin));p.p.z+=dt*Math.cos(age*6+p.spin);
   dummy.position.copy(p.p);dummy.quaternion.copy(viewRotation);dummy.rotateZ(p.spin+p.wind*age);
   dummy.scale.set(size*1.22,size,1);dummy.updateMatrix();
   opacity.setX(n,p.alpha*(1-T.MathUtils.smoothstep(age,.04,1)));
   vapor.setMatrixAt(n,dummy.matrix);vapor.setColorAt(n++,tint.setHex(p.color))
  }
  upload(opacity,n);commit(vapor,n)
 }
 function update(dt,t,c){
  particles(dt);let gained=0;
  let visible=0;
  direction.set(0,0,1).applyQuaternion(c.root.quaternion);
  for(let i=0;i<coins.length;i++){
   const coin=coins[i];
   const gap=coin.s-(c.s-c.completedLaps*length),lateral=Math.abs(coin.x-c.x);
   if(coin.taken||gap>160||gap< -10)continue;
   const magnet=lateral<2.75&&gap<11&&gap>=-1;
   if(dt>0&&gap>=-Math.max(1.6,dt*c.v)&&gap<1.8&&lateral<2.75){
    gained+=5;coin.taken=true;
    const p=local(c,0,1.18,1.3);
    for(let j=0;j<21;j++){
     const particle=spawn(p,coinGlow,.05+R()*.14,.19+R()*.28,7,9);
     particle.v.addScaledVector(direction,c.v*.64)
    }
    continue
   }
   const pull=magnet?1-T.MathUtils.smoothstep(gap,1,11):0;
   dummy.position.copy(coin.p);dummy.position.y+=Math.sin(t*3.5+i)*.118;
   if(pull)dummy.position.lerp(local(c,0,1.18,1.3),pull);
   dummy.rotation.set(0,coin.yaw+t*2.55+i*.37,0);dummy.scale.setScalar(1-.48*pull);dummy.updateMatrix();
   for(const item of pieces)item.setMatrixAt(visible,dummy.matrix);
   dummy.position.copy(coin.floor);dummy.quaternion.setFromUnitVectors(up,coin.up);
   dummy.scale.setScalar((1-pull)*(1+.08*Math.sin(t*5+i)));dummy.updateMatrix();halo.setMatrixAt(visible++,dummy.matrix)
  }
  for(const item of coinParts)commit(item,visible);
  let n=0;
  for(let i=0;i<count;i++){
   const a=pool[i];
   if(a.life<=0||(a.life-=dt)<=0)continue;
   a.v.y-=dt*a.gravity;a.p.addScaledVector(a.v,dt);
   dummy.position.copy(a.p);dummy.scale.setScalar(a.size*a.life/a.max);dummy.updateMatrix();
   dust.setColorAt(n,a.color);dust.setMatrixAt(n++,dummy.matrix)
  }
  commit(dust,n);
  return gained
 }
 function burst(point,c,color){
  if(point.distanceToSquared(scene.userData.eye)>180*180)return;
  const hot=flash.set(color).multiplyScalar(4);
  for(let i=0;i<19;i++)spawn(point,hot,.07+R()*.12,.24+R()*.25,6,6)
 }
 return {trail,update,sparks,coins,burst}
}
