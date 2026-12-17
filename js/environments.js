import {canvasMap,release,upload,stream} from './resources.js?v=15';
import {populate,specialCircuit} from './worldLife.js?v=15';
import * as T from 'three';
import {tumble,orbitalSky,prismRoad,wind,ocean,roadSurface,skyMaterial} from './shaders.js?v=15';
export const names=['Alpine Forest & Mountain Pass','Sunset Tropical Beach Coast','Downtown Neon Metropolis','Red Rock Desert Canyon','Orbital Rainbow Road','Foundry Works'];
export const pads=[.09,.28,.49,.68,.86];
export const halfWidth=17.5;
export const startingGrid=Array.from({length:12},(_,index)=>{
 const column=index%4;
 return {x:[-3.3,3.3,-9.9,9.9][column],s:10*Math.floor(index/4)+[0,2.4,1.2,3.6][column]}
});
const V=T.Vector3,C=T.Color,TAU=Math.PI*2;
const palettes=[
 [0x3686dc,0xffefd2,0xadc9dd,0xffe2ba,0x639048],
 [0x905fd0,0xffba76,0xffc395,0xffad69,0xffce81],
 [0x070a26,0x633689,0x452477,0x77baff,0x17182e],
 [0x5085bd,0xffca85,0xeaa477,0xffcb85,0xcd7842],
 [0x04041d,0x9146dc,0x151038,0xbbeaff,0x29365a],
 [0x252f42,0xff9748,0x775045,0xffd094,0x38383b]
];

export function roadFrame(){
 const p=new V(),f=new V(),side=new V(),up=new V();
 return {p,f,side,up,at(x,y=0,out=new V()){return out.copy(p).addScaledVector(side,x).addScaledVector(up,y)}}
}
function ridges(x,z){
 return .54*Math.sin(x+Math.cos(z))+.29*Math.sin(2.3*x-1.8*z)+.17*Math.cos(5.7*x+3.7*z)
}
function sculpt(key){
 const trunk=key==='bark',mesa=key==='mesa',oak=key==='oak';
 const geo=trunk||mesa?new T.CylinderGeometry(trunk?.59:.83,1,1,trunk?5:13,trunk?3:2,trunk):
  new T.IcosahedronGeometry(1,oak?1:0);
 const pos=geo.attributes.position,tints=[];
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const n=ridges(x*4+y,z*5-y),r=trunk?1:.89+.11*n;
  pos.setXYZ(i,x*r+(trunk?.28*Math.sin((y+.5)*Math.PI):0),trunk?y:y*(.94+.06*n),z*r)
 }
 geo.computeVertexNormals();
 for(let i=0;i<pos.count;i++){
  const slope=Math.abs(geo.attributes.normal.getY(i)),height=pos.getY(i);
  const tint=.77+.23*slope+.12*height;
  tints.push(tint,tint,tint)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 return geo
}
function canopy(){
 const points=[];
 function tip(i){
  const a=i*Math.PI/9,r=i%2?.52:.9+.1*Math.sin(a*5);
  return [Math.cos(a)*r,i%2?-.19:-.46+.09*Math.sin(a*3),Math.sin(a)*r]
 }
 for(let i=0;i<18;i++){
  const a=tip(i),b=tip(i+1);
  points.push(...b,...a,.08,.56,0,...a,...b,0,-.22,0)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();return g
}
function frond(){
 const pos=[],ix=[];
 for(let i=0;i<=18;i++){
  const t=i/18,w=.015+.14*Math.sin(Math.PI*t)*(i%2?.57:1);
  for(const side of [-1,0,1])pos.push(side*w,.48*Math.sin(t*2.95)-.34*t-Math.abs(side)*w*.5,t);
  if(i)for(let j=0;j<2;j++){const k=i*3+j;ix.push(k-3,k,k-2,k-2,k,k+1)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();return g
}
// Survey coordinates in the horizontal plane. The first waypoint is the grid.
const plans=[
 // Ridge climb, opposing switchbacks, summit, long valley descent.
 [[560,0],[560,240],[410,420],[190,440],[120,330],[240,250],[338,168],
 [259,73],[90,112],[-120,364],[-320,438],[-536,270],[-540,64],[-424,-18],
 [-290,57],[-196,30],[-178,-83],[-414,-209],[-485,-393],[-267,-560],
 [-61,-488],[83,-270],[253,-292],[370,-505],[539,-400],[560,-210]],
 // An asymmetric headland and a long oceanfront boulevard.
 [[455,0],[455,300],[402,505],[240,635],[-45,643],[-208,494],[-245,290],
 [-353,120],[-486,-98],[-464,-320],[-310,-475],[-78,-498],[154,-625],
 [344,-583],[455,-385],[455,-184]],
 // Rectangular blocks broken by a double chicane and the expressway.
 [[540,0],[540,380],[236,380],[236,574],[-272,574],[-272,345],[-546,345],
 [-546,98],[-308,98],[-308,-83],[-566,-83],[-566,-345],[-330,-547],
 [-30,-555],[120,-433],[120,-206],[306,-206],[306,-369],[540,-369]],
 // Mesa perimeter, high-speed return hairpin and a pair of long bends.
 [[740,0],[732,268],[552,471],[200,503],[-64,387],[-357,560],[-664,493],
 [-776,210],[-608,5],[-275,12],[-111,-100],[-206,-257],[-506,-233],
 [-678,-390],[-485,-630],[-120,-598],[141,-411],[389,-530],[643,-435],[737,-226]],
 [[615,0],[615,370],[418,565],[132,495],[-14,271],[-290,358],[-581,264],[-540,15],[-296,-8],[-185,-202],[-427,-473],[-158,-624],[187,-497],[349,-242],[550,-276]],
 [[495,0],[495,324],[314,463],[98,436],[10,204],[-201,207],[-302,405],[-510,246],[-493,-44],[-242,-155],[-194,-362],[69,-473],[341,-421],[295,-233],[470,-146]]
];
function layout(id){
 const plan=plans[id],nodes=[],n=plan.length;
 for(let i=0;i<n;i++){
  const [x,z]=plan[i];
  if(id!==2||!i){nodes.push(new V(x,0,z));continue}
  const [ax,az]=plan[i-1],[bx,bz]=plan[(i+1)%n];
  const corner=new V(x,0,z),a=new V(ax,0,az),b=new V(bx,0,bz);
  const radius=Math.min(i>=11&&i<=14?126:84,.42*corner.distanceTo(a),.42*corner.distanceTo(b));
  const entry=a.sub(corner).setLength(radius).add(corner);
  const exit=b.sub(corner).setLength(radius).add(corner);
  for(let j=0;j<=4;j++){
   const u=j/4;
   nodes.push(entry.clone().multiplyScalar((1-u)**2).addScaledVector(corner,2*u*(1-u)).addScaledVector(exit,u*u))
  }
 }
 return nodes
}
function elevation(id,u){
 const a=u*TAU;
 if(id===0)return 64*Math.sin(2*a)+18*Math.sin(5*a)+10*Math.sin(9*a);
 if(id===1)return 6+3*Math.sin(2*a)+2*Math.cos(4*a);
 if(id===2)return 4*Math.sin(3*a)+24*T.MathUtils.smootherstep(u,.49,.59)*(1-T.MathUtils.smootherstep(u,.7,.81));
 if(id===4)return 78*Math.sin(2*a)+38*Math.sin(4*a)+13*Math.sin(7*a);
 if(id===5)return 9*Math.sin(3*a)+5*Math.cos(5*a);
 let y=26*Math.sin(2*a)+14*Math.cos(5*a)+6*Math.sin(10*a);
 for(const crest of [.118,.435,.771,.906])y+=8*Math.exp(-(((u-crest)/.008)**2));
 return y
}
// Horizontal segment projection uses the same closed polyline as the road mesh.
// The spatial grid only rejects segments outside the query's bounding square.
function clearance(rows){
 const grid=new Map(),cell=32;
 for(let i=0;i<rows.length-1;i++){
  const a=rows[i],b=rows[i+1],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
  const key=1024*Math.floor(a.p.x/cell)+Math.floor(a.p.z/cell);
  if(!grid.has(key))grid.set(key,[]);
  grid.get(key).push({a,b,dx,dz,inv:1/(dx*dx+dz*dz)})
 }
 return function ceiling(p,radius=0){
  let limit=Infinity;
  const range=radius+24;
  for(let x=Math.floor((p.x-range)/cell);x<=Math.floor((p.x+range)/cell);x++)
   for(let z=Math.floor((p.z-range)/cell);z<=Math.floor((p.z+range)/cell);z++){
    const list=grid.get(1024*x+z);if(!list)continue;
    for(const {a,b,dx,dz,inv} of list){
     const ax=p.x-a.p.x,az=p.z-a.p.z;
     const t=T.MathUtils.clamp((ax*dx+az*dz)*inv,0,1);
     const ex=ax-t*dx,ez=az-t*dz;
     const width=T.MathUtils.lerp(a.width,b.width,t)+1.1+radius;
     if(ex*ex+ez*ez>width*width)continue;
     const up=a.up,other=b.up;
     const y=T.MathUtils.lerp(a.p.y,b.p.y,t)-
      (ex*T.MathUtils.lerp(up.x,other.x,t)+ez*T.MathUtils.lerp(up.z,other.z,t))/T.MathUtils.lerp(up.y,other.y,t);
     limit=Math.min(limit,y-.35)
    }
   }
  return limit
 }
}

// One draw per prop family. Repack only when a whole 64 m cell enters or
// leaves the frustum. Bounds include the full transformed geometry and sway.
function sceneryBatch(scene,key,geometry,material,list){
 const mesh=new T.InstancedMesh(geometry,material,list.length);
 mesh.name=key;mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
 stream(mesh.instanceMatrix);
 mesh.setColorAt(0,list[0][1]);stream(mesh.instanceColor);
 scene.add(mesh);
 const bins=new Map(),sphere=new T.Sphere();
 geometry.computeBoundingSphere();
 for(const item of list){
  const m=item[0].elements;
  const id=Math.floor(m[12]/64)*1024+Math.floor(m[14]/64);
  if(!bins.has(id))bins.set(id,[]);
  bins.get(id).push(item)
 }
 const cells=[];
 let offset=0;
 for(const group of bins.values()){
  const bounds=new T.Sphere();
  const first=offset;
  for(const [matrix,tint] of group){
   mesh.setMatrixAt(offset,matrix);mesh.setColorAt(offset++,tint);
   sphere.copy(geometry.boundingSphere).applyMatrix4(matrix);
   bounds.union(sphere)
  }
  bounds.radius+=key==='asteroid'?4:2;
  cells.push({bounds,first,end:offset,visible:true})
 }
 const transforms=mesh.instanceMatrix.array,colors=mesh.instanceColor.array;
 const allTransforms=transforms.slice(),allColors=colors.slice();
 for(const cell of cells){
  cell.transforms=allTransforms.subarray(cell.first*16,cell.end*16);
  cell.colors=allColors.subarray(cell.first*3,cell.end*3)
 }
 return (eye,frustum,far)=>{
  let dirty=false;
  for(let i=0;i<cells.length;i++){
   const cell=cells[i],b=cell.bounds;
   const visible=!frustum||(eye.distanceToSquared(b.center)<(far+b.radius)**2&&frustum.intersectsSphere(b));
   if(cell.visible!==visible){dirty=true;cell.visible=visible}
  }
  if(!dirty)return;
  let count=0;
  for(let i=0;i<cells.length;i++){
   const cell=cells[i];if(!cell.visible)continue;
   transforms.set(cell.transforms,count*16);colors.set(cell.colors,count*3);
   count+=cell.end-cell.first
  }
  mesh.count=count;mesh.visible=count>0;
  upload(mesh.instanceMatrix,count);upload(mesh.instanceColor,count)
 }
}

export function buildTrack(id,q,tier=2){
 const scene=new T.Scene(),forest=id===0,beach=id===1,night=id===2,desert=id===3,space=id===4,factory=id===5;
 scene.userData.eye=new V();
 const clock={value:0},[blue,glow,haze,sunlight,soil]=palettes[id];
 let seed=844+id;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // A cached draw must not advance the scenery generator on first use only.
 function texture(key,w,h,draw){
  const saved=seed;
  const map=canvasMap('road/'+key,w,h,draw,true);
  seed=saved;
  return map
 }
 const nodes=layout(id);
 const wet=forest||night;
 const baseWidth=[14.6,16.4,19,17.5,17,15.8][id],bankGain=[.51,.88,.29,.69,1.2,.38][id];
 const span=(u,a,b)=>T.MathUtils.smootherstep(u,a-.014,a)*(1-T.MathUtils.smootherstep(u,b,b+.014));
 function roadWidth(s){
  const u=T.MathUtils.euclideanModulo(s/length,1);
  const blend=T.MathUtils.smootherstep(Math.min(u,1-u)*length,65,174);
  const narrow=forest?3.6*(span(u,.127,.162)+span(u,.719,.758)):0;
  return halfWidth+blend*(baseWidth-halfWidth-narrow)
 }
 function sheltered(s){
  const u=T.MathUtils.euclideanModulo(s/length,1);
  return forest&&((u>.205&&u<.252)||(u>.61&&u<.668))
 }
 const curve=new T.CatmullRomCurve3(nodes,true);curve.arcLengthDivisions=8192;
 // Keep each course at 2.5 times its original measured lap distance.
 const length=2.5*[1957.195214,1438.922026,1819.559784,2119.360532,1880,1550][id];
 const scale=length/curve.getLength();
 for(const node of nodes)node.multiplyScalar(scale);
 curve.updateArcLengths();
 const N=Math.ceil(length/1.7);
 // Blend an 85 m straight into both approaches, then restore even arc spacing.
 const guide=curve.getSpacedPoints(N);guide.pop();
 for(let i=0;i<N;i++)guide[i].y=elevation(id,i/N);
 const origin=guide[0].clone(),direction=guide[8].clone().sub(origin).normalize();
 for(let i=0;i<N;i++){
  const s=(i>N/2?i-N:i)*length/N;
  const distance=Math.max(0,-22-s,s-63);
  if(distance>=142)continue;
  const straight=origin.clone().addScaledVector(direction,s);
  guide[i].lerp(straight,1-T.MathUtils.smootherstep(distance,0,142))
 }
 const route=new T.CatmullRomCurve3(guide,true);route.arcLengthDivisions=N*3;
 const correction=length/route.getLength();
 for(const p of guide)p.multiplyScalar(correction);
 route.updateArcLengths();
 const samples=route.getSpacedPoints(N);samples.pop();
 const point=i=>samples[(i%N+N)%N];
 const tangent=samples.map((_,i)=>point(i+1).clone().sub(point(i-1)).normalize());
 // Arc-length samples have uniform spacing, so every query is O(1), even
 // across the finish line. Duplicate row zero for the last interpolation.
 const turns=new Float64Array(N+1),curvature=new Float64Array(N+1);
 const widths=new Float64Array(N+1),vertical=new Float64Array(N+1);
 const stride=13,table=new Float64Array((N+1)*stride);
 const axis=new V(),normal=new V();
 for(let i=0;i<=N;i++){
  const a=tangent[(i+N-1)%N],b=tangent[(i+1)%N],f=tangent[i%N];
  curvature[i]=Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z)*N/(2*length);
  vertical[i]=(tangent[(i+3)%N].y-tangent[(i+N-3)%N].y)*N/(6*length);
  const before=tangent[(i+N-6)%N],after=tangent[(i+11)%N];
  turns[i]=after.x*before.z-before.x*after.z;
  const u=i/N,offset=i*stride;
  widths[i]=roadWidth(u*length);
  let bank=T.MathUtils.clamp(turns[i]*bankGain,-.18,.18);
  if(space){
   const roll=T.MathUtils.smootherstep(Math.min(u,1-u)*length,80,240);
   bank=roll*(bank+.45*Math.sin(TAU*u*5)+.26*Math.sin(TAU*u*9))
  }
  axis.set(-f.z,0,f.x).normalize().applyAxisAngle(f,-bank);
  normal.copy(axis).cross(f).normalize();
  point(i).toArray(table,offset);f.toArray(table,offset+3);
  axis.toArray(table,offset+6);normal.toArray(table,offset+9);
  table[offset+12]=bank
 }
 function station(s){
  const u=s/length;
  const row=(u-Math.floor(u))*N;
  return row<N?row:0
 }
 function lookup(array,s){
  const a=station(s),i=Math.floor(a);
  return array[i]+(array[i+1]-array[i])*(a-i)
 }
 function curvatureAt(s){return lookup(curvature,s)}
 function widthAt(s){return lookup(widths,s)}
 function verticalCurve(s){return desert?vertical[Math.round(station(s))]:0}
 function bendAt(s){return lookup(turns,s)}
 function read(out,k,t){
  const j=k+stride;
  out.set(table[k]+(table[j]-table[k])*t,
   table[k+1]+(table[j+1]-table[k+1])*t,
   table[k+2]+(table[j+2]-table[k+2])*t)
 }
 function frame(s,out=roadFrame()){
  const a=station(s),i=Math.floor(a),t=a-i,k=i*stride;
  read(out.p,k,t);read(out.f,k+3,t);read(out.side,k+6,t);read(out.up,k+9,t);
  out.f.normalize();out.side.normalize();out.up.normalize();
  out.bend=turns[i]+(turns[i+1]-turns[i])*t;
  out.width=widths[i]+(widths[i+1]-widths[i])*t;
  out.bank=table[k+12]+(table[k+stride+12]-table[k+12])*t;
  return out
 }
 const rows=Array.from({length:N+1},(_,i)=>frame(i*length/N));
 const ceiling=clearance(rows);
 const sun=rows[0].f.clone().addScaledVector(rows[0].side,.36).setY(beach?.14:.47).normalize();
 scene.fog=new T.FogExp2(haze,[.0042,.004,.0047,.004,.0026,.0048][id]);
 const top=new C(forest?0x3e5368:blue),bottom=new C(forest?0x96abb9:glow);
 const sphere=new T.SphereGeometry(1100,48,40);
 const colors=[];
 for(let i=0;i<sphere.attributes.position.count;i++){
  const h=sphere.attributes.position.getY(i)/1100;
  colors.push(...bottom.clone().lerp(top,T.MathUtils.smoothstep(h,-.04,.59)).toArray())
 }
 sphere.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const dome=new T.Mesh(sphere,space?orbitalSky(clock):night||tier===4?skyMaterial(top,bottom,sun,night,clock,wet):new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false,fog:false}));
 scene.add(dome);
 if(tier!==4&&!wet&&!space&&!factory){
  const disc=new T.Mesh(new T.SphereGeometry(beach?36:19,24,16),new T.MeshBasicMaterial({color:new C(5,3,1),fog:false}));
  disc.position.copy(sun).multiplyScalar(900);dome.add(disc)
 }
 const light=new T.DirectionalLight(sunlight,night?1.3:forest?1.9:3.05);
 light.castShadow=q>0;
 Object.assign(light.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:34,far:90});
 light.shadow.camera.updateProjectionMatrix();
 light.shadow.mapSize.setScalar([512,512,1024][q]);light.shadow.normalBias=.028;
 const shadowRight=new V(sun.z,0,-sun.x).normalize(),shadowUp=new V().crossVectors(sun,shadowRight);
 const texel=24/light.shadow.mapSize.x;
 function snap(focus,axis){
  const d=focus.dot(axis);return Math.round(d/texel)*texel-d
 }
 scene.add(light,light.target,new T.HemisphereLight(night?0xaea3ff:0xf0f3ff,soil,night?2.05:2.46));

 function mesh(pos,mat,idx,col,uv){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(idx)g.setIndex(idx);
  if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();const m=new T.Mesh(g,mat);scene.add(m);return m
 }
 // Share GPU attributes across sectors, with a tight sphere per draw range.
 // Preserve common vertex normals at the seams, including the closing row.
 const pools=[],scenery=[];
 function sectors(source,indicesPerRow){
  const g=source.geometry,position=g.attributes.position,index=g.index;
  const point=new V(),box=new T.Box3();
  for(let row=0;row<N;row+=160){
   const first=row*indicesPerRow,count=Math.min(160,N-row)*indicesPerRow;
   const part=row?new T.BufferGeometry():g;
   if(row){
    for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr);
    part.setIndex(index)
   }
   box.makeEmpty();
   for(let j=first;j<first+count;j++)box.expandByPoint(point.fromBufferAttribute(position,index.getX(j)));
   part.boundingSphere=box.getBoundingSphere(new T.Sphere());
   part.setDrawRange(first,count);
   const section=row?new T.Mesh(part,source.material):source;
   section.receiveShadow=true;
   if(row)scene.add(section);
   pools.push(section)
  }
 }
 if(forest){
  const positions=[],tints=[];
  function peak(i,j){
   const a=(i%240)*TAU/240,r=1110-j*27+24*ridges(13*a,j*.45);
   const y=-162+j*(63+7*Math.sin(9*a)+4*Math.cos(17*a)+2*Math.sin((i%240)*4))+j*11*ridges(31*a,j*.32);
   return new V(r*Math.cos(a),y,r*Math.sin(a))
  }
  for(let i=0;i<240;i++)for(let j=0;j<7;j++){
   const a=peak(i,j),b=peak(i+1,j),c=peak(i,j+1),d=peak(i+1,j+1);
   const slope=Math.abs(new T.Triangle(a,b,c).getNormal(new V()).y);
   for(const p of [a,b,c,c,b,d]){
    positions.push(...p.toArray());tints.push(...new C(0x244739).lerp(new C(0x56657d),T.MathUtils.smoothstep(p.y,-65,40))
     .multiplyScalar(.54+slope).lerp(new C(0xebf6ff),T.MathUtils.smoothstep(p.y+slope*92,120,188)).toArray())
   }
  }
  mesh(positions,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}),null,tints)
 }
 if(beach){
  // Match foam distance to the beach edge along the entire spline.
  const pos=[],uv=[],idx=[],rings=18;
  for(let i=0;i<=N;i++){
   const r=rows[i],edge=r.at(-r.width-25.6),dir=new V(edge.x,0,edge.z).normalize();
   for(let j=0;j<=rings;j++){
    const depth=j<10?j*2.8-10:18+(j-10)**2*16;
    const p=edge.clone().addScaledVector(dir,depth);
    pos.push(p.x,-2,p.z);uv.push(depth,i);
    if(i&&j){
     const k=i*(rings+1)+j;
     idx.push(k-rings-2,k-rings-1,k,k-rings-2,k,k-1)
    }
   }
  }
  mesh(pos,ocean(clock,Math.max(2,tier)),idx,null,uv)
 }
 function grain(scale,base,variance){
  const map=texture("grain"+scale,256,256,ctx=>{
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,256,256);
   for(let i=0;i<26000;i++){
    const n=Math.round(base-variance*rnd());ctx.fillStyle='rgb('+n+','+n+','+n+')';
    ctx.fillRect(rnd()*256,rnd()*256,rnd()*2+.4,rnd()*2+.4)
   }
  });
  map.colorSpace=T.NoColorSpace;map.repeat.setScalar(scale);
  return {bumpMap:map,roughnessMap:map,bumpScale:.016}
 }
 const asphalt=space?{prism:true}:grain(.26,239,99),marking=grain(.76,249,68),curb=grain(.51,214,139);
 if(!space){
  asphalt.map=texture("rubber",512,256,ctx=>{
   ctx.fillStyle='#fff';ctx.fillRect(0,0,512,256);
   for(let i=0;i<4000;i++){
    ctx.fillStyle='rgba(12,14,20,.032)';
    const lane=i%2?1:-1;
    ctx.fillRect(256+lane*(18+58*(rnd()+rnd()-1)),rnd()*310-54,1+rnd()*2,15+rnd()*50)
   }
  });
  asphalt.map.repeat.set(1/36,1/52);asphalt.map.offset.x=.5
 }
 const bridge=i=>desert&&i/N>.311&&i/N<.386||forest&&rows[i].width<11.1;
 // Build from the exact asphalt vertices. Limit each outward ray to its
 // own side of the medial axis so return legs cannot cover one another.
 const floorY=[-155,-26,-44,-120,-360,-75][id];
 const floor=new T.Mesh(new T.PlaneGeometry(4200,4200),new T.MeshStandardMaterial({color:beach?0x147f95:soil}));
 floor.rotation.x=-Math.PI/2;floor.position.y=floorY;floor.receiveShadow=true;if(!space)scene.add(floor);else dispose(floor);
 const shelves=[0,2,5,10,16,25,37,54,78,112];
 const banks=[[],[]];
 const smooth=T.MathUtils.smootherstep,lerp=T.MathUtils.lerp;
 for(const sign of [-1,1]){
  if(space)continue;
  const bank=banks[sign>0?1:0],pos=[],idx=[],colors=[],stride=shelves.length+1;
  for(let i=0;i<N;i++){
   const r=rows[i],edge=r.at(sign*r.width),u=i/N;
   const horizontal=Math.hypot(r.f.x,r.f.z);
   const dx=-sign*r.f.z/horizontal,dz=sign*r.f.x/horizontal;
   let reach=112;
   for(let j=0;j<N;j+=2){
    const other=samples[j],x=other.x-r.p.x,z=other.z-r.p.z;
    if(Math.abs(x)>270||Math.abs(z)>270)continue;
    const dot=dx*x+dz*z;
    if(dot<=0)continue;
    const square=x*x+z*z;
    if(square<36)continue;
    reach=Math.min(reach,.485*square/dot-r.width)
   }
   // Tight curvature can make even adjacent normals cross before the
   // centreline distance limit, particularly during a change of bank.
   for(const j of [(i+1)%N,(i+N-1)%N]){
    const next=rows[j],p=next.at(sign*next.width);
    const cross=dx*next.f.x+dz*next.f.z;
    if(Math.abs(cross)<1e-7)continue;
    const hit=((p.x-edge.x)*next.f.x+(p.z-edge.z)*next.f.z)/cross;
    if(hit>0)reach=Math.min(reach,.92*hit)
   }
   reach=Math.max(3.8,reach);
   const ravine=forest?1-smooth(r.width,11,14.6):desert?span(u,.311,.386):0;
   const ridge=Math.sin(37*TAU*u+sign)*2+Math.sin(13*TAU*u)*3;
   const path=[];
   for(let j=0;j<stride;j++){
    const t=shelves[Math.min(j,stride-2)];
    // Keep the first two metres unscaled. Compress distant layers first.
    const d=t<=2?t:2+(reach-2)*(t-2)/((reach-2)+(112-reach)*(t-2)/110);
    let y=edge.y-.065*d;
    const roll=smooth(d,2,18);
    if(beach&&sign<0){
     y=lerp(y,-.36,smooth(d,2,12))-2.38*smooth(d,12,32)
    }else{
     let profile=night?-.35:beach?2.1+ridge*.38:desert?2+ridge*.4:1.6+ridge*.66;
     if(forest||desert)profile+=smooth(d,16,54)*((desert?14:10)+ridge*2);
     y=lerp(y,r.p.y+profile,roll);
     y-=ravine*54*smooth(d,1.1,10)*(1-smooth(d,32,66));
     y-=smooth(d,55,112)*22
    }
    if(j===stride-1)y=floorY-.5;
    const p=new V(edge.x+dx*d,y,edge.z+dz*d);
    p.y=Math.min(p.y,ceiling(p));y=p.y;
    if(j<stride-1)path.push({d,p});
    pos.push(p.x,p.y,p.z);
    const tone=night?(d<5?0x39364b:soil):ravine>.15&&d>2&&d<54?
     (forest?0x56605d:0x923925):forest&&d>30?0x435e45:soil;
    const tint=new C(tone).multiplyScalar(.95+.065*Math.sin(121*TAU*u+j)+.09*Math.cos(j*3));
    colors.push(tint.r,tint.g,tint.b);
    if(j){
     const a=i*stride+j-1,b=((i+1)%N)*stride+j-1;
     if(sign<0)idx.push(a,b,a+1,b,b+1,a+1);
     else idx.push(a,a+1,b,b,a+1,b+1)
    }
   }
   bank.push(path)
  }
  const surface=mesh(pos,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96}),idx,colors);
  surface.name='Embankment '+sign;sectors(surface,(stride-1)*6)
 }
 // Interpolate the same triangle edge used by the renderer, including
 // the bridge valleys and the bank-to-level transition.
 function ground(i,sign,d){
  const path=banks[sign>0?1:0][i%N];
  for(let k=1;k<path.length;k++){
   const a=path[k-1],b=path[k];
   if(d<=b.d)return a.p.clone().lerp(b.p,(d-a.d)/(b.d-a.d))
  }
  return null
 }
 // A continuous channel beneath the bridge decks anchors the piers.
 if(forest||desert){
  const positions=[],indices=[];
  for(let i=0;i<N;i++){
   const r=rows[i],depth=forest?54:53;
   for(const sign of [-1,1]){
    const p=r.at(sign*(r.width+13));
    positions.push(p.x,r.p.y-depth,p.z)
   }
   if(bridge(i)){
    const k=2*i;
    indices.push(k,k+2,k+1,k+1,k+2,k+3)
   }
  }
  mesh(positions,new T.MeshStandardMaterial({color:forest?0x425b66:0x84381e,side:T.DoubleSide}),indices)
 }
 const ribbons=new Map();
 // Vertex pairs follow the bank at both edges, including lane markings.
 function strip(x1,x2,h1,h2,color,show=()=>true,props={}){
  const edge=!props.avenue&&Math.abs(x1)>5;
  if(props.avenue)props={};

  if(x2<x1){[x1,x2]=[x2,x1];[h1,h2]=[h2,h1]}
  if(x1!==x2&&h1>0)props={...(h1===.035?curb:marking),...props};
  const key=props.prism||props.bumpMap||props.emissive||'terrain';
  if(!ribbons.has(key))ribbons.set(key,{pos:[],idx:[],uv:[],colors:[],props});
  const {pos,idx,uv,colors}=ribbons.get(key),start=pos.length/3,tint=new C(color);
  rows.forEach((r,i)=>{
   for(const [x,h] of [[x1,h1],[x2,h2]]){
    const lane=edge?x+Math.sign(x)*(r.width-7):x;
    const p=r.at(lane,h);
    pos.push(p.x,p.y,p.z);uv.push(lane,i*length/N);colors.push(tint.r,tint.g,tint.b)
   }
   const k=start+i*2;if(i<N&&show(i))idx.push(k,k+1,k+2,k+1,k+3,k+2)
  });

 }
 strip(-7,7,0,0,[0x394653,0x72717a,0x202638,0x654f44,0xffffff,0x45434a][id],undefined,{...asphalt,roughness:[.37,.81,.24,.91,.3,.54][id],metalness:wet?.36:.045});

 strip(-7,7,-.83,-.83,0x252f43,i=>space||bridge(i));
 for(const sign of [-1,1]){
  // A fascia closes the drop from the deck to the recessed terrain.
  strip(sign*7,sign*7,0,-.94,space?0x363a78:0x373941);
  strip(sign*6.12,sign*6.24,.026,.026,0xfffcea);
  strip(sign*(night?2.22:.065),sign*(night?2.36:.16),.023,.023,night?0xf9ffff:0xffc547,i=>i%6<3);
  if(night)for(const x of [7.7,13.2])strip(sign*x,sign*(x+.15),.025,.025,0xd6fcff,i=>i%8<4,{avenue:true});
  for(let k=0;k<2;k++){
   const apex=i=>Math.abs(turns[i])>.046&&i%2===k;
   strip(sign*6.32,sign*6.81,.035,.12,k?0xef272b:0xfff9ed,apex);
   strip(sign*6.81,sign*7,.12,.065,k?0xb01424:0xe5dfd2,apex,curb)
  }
  if(!space)strip(sign*7.35,sign*7.35,.43,.8,forest?0x925028:night?0x555774:0xe4d8c3);
  if(space)strip(sign*7.28,sign*7.28,.05,1.32,0x233578,undefined,{transparent:true,opacity:.62,depthWrite:false,emissive:new C(sign>0?0x05ffff:0xff21ce).multiplyScalar(2)});
  if(night)strip(sign*7.32,sign*7.32,.78,.89,0x222222,undefined,{emissive:new C(sign>0?0xff05ad:0x00caff).multiplyScalar(3)})
 }
 for(const {pos,idx,uv,colors,props} of ribbons.values()){
  const mat=props.prism?prismRoad(clock,scene.fog.density):new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...props});
  if(!space&&tier>=3&&props.bumpMap===asphalt.bumpMap)roadSurface(mat);
  mesh(pos,mat,idx,colors,uv).receiveShadow=light.castShadow&&!!props.bumpMap&&props.bumpMap===asphalt.bumpMap
 }
 ribbons.clear();
 const batches=new Map(),dummy=new T.Object3D();
 const natural=new Set(['asteroid','rock','mesa','pine','bark','leaf','oak','cyanTower','pinkTower','tire']);
 function inst(type,color,p,size,yaw=0,pitch=0,roll=0,structure=false){
  // Ground props have a radius in XZ. Deck markings, rails and gantries
  // are structural parts of the road and use their own road-relative offsets.
  if(natural.has(type)){
   const radius=type.endsWith('Tower')?Math.hypot(size[0],size[2])*.5:
    type==='mesa'?Math.hypot(Math.max(size[0],size[2]),size[1]*.5*Math.sin(pitch)):
    Math.max(size[0],size[2])*(type==='bark'?1.3:1)+Math.abs(size[1]*Math.sin(pitch));
   if(ceiling(p,radius)!==Infinity)return
  }else if(!structure&&size[1]>.08){
   const halfHeight=size[1]*.5;
   const radius=Math.hypot(size[0],size[2])*(type==='pole'||type==='cone'?1:.5)
    +halfHeight*(Math.abs(Math.sin(pitch))+Math.abs(Math.sin(roll)));
   const limit=ceiling(p,radius);
   if(p.y+halfHeight>limit&&p.y-halfHeight<limit+5.35)return
  }
  if(!batches.has(type))batches.set(type,[]);
  dummy.position.copy(p);dummy.scale.set(...size);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.updateMatrix();
  batches.get(type).push([dummy.matrix.clone(),new C(color)])
 }
 function tree(p,h,redwood){
  if(ceiling(p,h*(redwood?.18:.24))!==Infinity)return;
  p.y-=.55;
  if(!redwood&&rnd()<.12&&ceiling(p,4.2)===Infinity){
   inst('bark',0x925939,p.clone().add(new V(0,h*.32,0)),[.39,h*.69,.39]);
   for(let j=0;j<4;j++)inst('oak',j%2?0x45782e:0x719444,p.clone().add(new V(Math.cos(j*2)*1.6,h*(.59+.087*j),Math.sin(j*2)*1.6)),[2.45,2.77,2.45],j);
   return
  }
  const width=h*(redwood?.046:.035);
  inst('bark',redwood?0xc47a51:0x99633e,p.clone().add(new V(0,h*.48,0)),[width,h,width]);
  for(let j=0;j<4;j++){
   const w=h*(.24-.037*j)*(redwood?.72:1);
   inst('pine',[0x15412d,0x215736,0x286b3e,0x377e41,0x568e44][j],p.clone().add(new V(0,h*(.46+.17*j),0)),[w,h*.39,w],j*.96+rnd())
  }
 }
 function palm(p,h,yaw){
  if(!p||ceiling(p,1.4)!==Infinity)return;
  const head=p.clone();head.y-=.32;
  for(let j=0;j<6;j++){
   const a=.08*j,dir=new V(Math.sin(yaw)*Math.sin(a),Math.cos(a),Math.cos(yaw)*Math.sin(a)).multiplyScalar(h/6);
   const w=.3-j*.027;
   inst('bark',0xe4a565,head.clone().addScaledVector(dir,.5),[w,h/6+.14,w],yaw,a);
   head.add(dir)
  }
  for(let j=0;j<11;j++)inst('leaf',j%2?0x459437:0x186939,head,[4,3,3+rnd()*2],j*2.4,j%3*.22-.35);
  for(let j=0;j<3;j++)inst('rock',0x88542c,head.clone().add(new V(Math.sin(j*2)*.3,-.26,Math.cos(j*2)*.3)),[.26,.36,.26])
 }
 function tower(p,h,yaw){
  const w=10+7*rnd(),neon=rnd()<.5?0x18eaff:0xff1f98;
  if(ceiling(p,w*.72)!==Infinity)return;
  p.y-=9;
  const at=(x,y,z)=>new V(x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw)).add(p);
  let y=0;
  for(let j=0;j<3;j++){
   const size=w*(1-j*.18),height=h*[.57,.27,.16][j];
   inst(neon===0x18eaff?'cyanTower':'pinkTower',j===1?0xcbb0ff:0xa4eaff,at(0,y+height/2,0),[size,height,size],yaw);
   for(const k of [-1,1])inst('box',0x303950,at(k*size*.49,y+height/2,size*.49),[.54,height,.54],yaw);
   y+=height;
  }
  for(const k of [-1,1])inst('grate',0xa7aabb,at(k*2,h+.54,1),[2.2,1.1,3.4],yaw);
  inst('pole',0x56658a,at(0,h+4,0),[.17,9,.17]);
  inst('glow',0xff2962,at(0,h+9,0),[.36,.62,.36]);
  if(rnd()<.34)inst('sign',0xffffff,at(0,h+3,-1),[w,4,.18],yaw+.35)
 }
 for(let i=0;i<N;i++){
  const row=rows[i],u=i/N,yaw=Math.atan2(row.f.x,row.f.z),slope=-Math.asin(row.f.y);
  const roadside=(x,h)=>row.at(x+Math.sign(x)*(row.width-7),h);
  const local=(type,color,x,h,size,turn=0,tilt=0)=>inst(type,color,roadside(x,h),size,yaw+turn,slope,tilt-row.bank,true);
  const tunnel=sheltered(u*length);
  if(forest&&bridge(i)){
   if(i%21===0)inst('box',0x536174,row.p.clone().add(new V(0,-29,0)),[9,53,3.1],yaw)
  }
  for(const s of [-1,1]){
   const phase=s>0?1:0;
   const scatter=(key,c,d,size)=>{
    const p=ground(i,s,d);
    if(p)inst(key,c,p,size,yaw)
   };
   if(i%3===0)local('box',forest?0x522f20:0x707688,s*7.39,.4,[.21,1,.23]);
   if(i%6===0)local('glow',0xff7e14,s*7.39,.88,[.18,.12,.14]);
   if(forest){
    const rockColor=rnd()<.54?0x667555:0x636c65;
    if(row.width<14.1&&i%5===phase){
     const p=ground(i,s,26);
     if(p){
      const height=Math.max(8,row.p.y-p.y+3+7*Math.sin(i*.16+s));
      inst('rock',rockColor,p,[9,height,11],yaw)
     }
    }
    if(bridge(i)){
     local('box',0x647482,s*7.49,.21,[.34,.64,2.4]);
     if(i%4===0)scatter('rock',0x4b5954,17,[5,9+rnd()*7,6])
    }else if(tunnel){
     local('box',0x5c626a,s*8.7,2.85,[2,6.5,2.36]);
     local('box',0x858883,s*6.84,6.1,[3.6,1.65,2.4]);
     if(i%3!==0)local('glow',0xffde80,s*5.8,5.24,[.25,.13,1.65]);
     if(s===1)local('box',0x777d83,0,6.99,[row.width*2+2,1.1,2.4]);
     if(i%4===0)scatter('rock',rockColor,7,[5,11+rnd()*5,6])
    }else{
     if(i%3===0)scatter('rock',rockColor,3+rnd()*1.9,[1+rnd(),.9+rnd()*2.1,2]);
     if(i%7===0&&row.p.y+15*Math.sin(42*TAU*u)>14)
      scatter('rock',0xe3f2f7,5,[3.2,.76+rnd(),5]);
     if(i%[3,2,2][q]===phase&&row.width>13.8){
      const trunk=ground(i,s,5.1+1.5*rnd());
      if(trunk)tree(trunk,8+rnd()*7,false)
     }
    }
    // Stagger three additional rows. The far row stands on a raised ridge.
    for(let layer=0;layer<3;layer++){
     const step=[3,5,8][layer]+(q===0?2:0);
     if((i+layer*2+phase)%step)continue;
     const d=(row.width<14.1?[37,49,57]:[11,22,43])[layer]+rnd()*[3,7,10][layer];
     const trunk=ground(i,s,d);
     if(trunk)tree(trunk,13+layer*6+rnd()*8,layer>0)
    }
    if(i%11===phase){
     const p=ground(i,s,68);
     if(p){
      const h=30+18*Math.sin(37*TAU*u)+rnd()*28;
      inst('rock',0x55626a,p,[24,h,24],yaw);
      if(h>42)inst('rock',0xe1eef8,p.clone().add(new V(0,h*.68,0)),[14,h*.35,15],yaw)
     }
    }
   }
   if(beach){
    if(i%(s<0?10:6)===phase)palm(ground(i,s,4+2*rnd()),8+5*rnd(),yaw-s*1.57);
    if(s>0){
     if(i%8===3)palm(ground(i,s,15+6*rnd()),11+6*rnd(),yaw-1.57);
     if(i%11===5)palm(ground(i,s,37+4*rnd()),15+6*rnd(),yaw-1.27);
     if(i%5===0)scatter('rock',0xf7ba70,10,[6,2+rnd(),7])
    }else{
     if(i%5===0)scatter('rock',0x82695b,18+rnd()*6,[2.6,1.1+rnd(),2.9]);
     if(i%6===3)scatter('rock',0xffd995,10,[3.4,1.4,5.6])
    }
    if(s===-1&&i%123===28){
     for(let j=0;j<38;j++){
      const plank=roadside(-19-j);plank.y=.34;
      inst('box',j%2?0xb76b38:0xd2894d,plank,[.99,.35,4.6],yaw)
     }
     for(let j=0;j<8;j++)for(const k of [-1,1])inst('bark',0x905834,roadside(-19-j*5).addScaledVector(row.f,k*2).setY(-2.65),[.22,7,.22])
    }
   }
   if(night){
    const building=(d,h,angle)=>{
     const p=ground(i,s,d);
     if(p)tower(p,h,angle)
    };
    if(i%9===phase)building(16,26+42*rnd(),yaw);
    if(i%10===0){
     local('box',0x141831,s*15.6,2,[5,6,18]);
     local('windows',0x63deff,s*13.07,2.48,[.22,3.6,16]);
     local('glow',s>0?0x12faff:0xff27b5,s*12.91,4.61,[.68,.19,18])
    }
    if(s===1&&i%105===36){
     const span=2*(row.width+12);
     local('windows',0x7fa5fa,0,14.5,[span,3.8,5]);
     local('box',0x1f2240,0,12.51,[span,.36,5.5]);
     local('glow',0x24deff,0,12.26,[span,.13,5.6])
    }
    if(i%13===phase)building(35,51+73*rnd(),yaw+.18);
    if(i%21===phase)building(66,100+108*rnd(),yaw);
    if(i%12===0){
     local('pole',0x697391,s*8.35,3,[.088,6.2,.088]);
     local('box',0xa7b5d4,s*7.16,6,[2.56,.11,.15]);
     local('glow',0xb2f9ff,s*6.1,5.87,[1.47,.16,.39])
    }
    if(i%35===0){
     local('box',0x231446,s*12.7,5,[7.8,4,.39],s*.56);
     local('sign',0xffffff,s*12.7,5,[7.55,3.81,.43],s*.56)
    }
    if(u>.23&&u<.48){
     local('box',0x464258,s*3,9,[6.1,.7,2.44]);
     local('glow',0x36eaff,s*5.96,9,[.12,.21,2.44]);
     if(i%8===0)local('box',0x444460,s*8.15,4.6,[1,9,1.4]);
     if(i%8===0)local('box',0x60627c,s*4.7,8.47,[7.9,.62,1.32])
    }
   }
   if(desert){
    if(i%5===phase){
     const d=bridge(i)?37:16+rnd()*4;
     const base=ground(i,s,d);
     if(base){
      const h=17+10*Math.sin(u*TAU*26)+rnd()*17;
      for(let j=0;j<6;j++){
       const w=(12-j*1.19)*(.94+.08*rnd());
       inst('mesa',[0xa7492a,0xc05a37,0x943826,0xdc7441,0xb9502b,0xeb8b4c][j],
        base.clone().add(new V(0,h*(j-.42)/6,0)),[w,h/5,w],yaw)
      }
     }
    }
    if(i%13===phase){
     const base=ground(i,s,62);
     if(base){
      const height=39+35*rnd();
      inst('mesa',0x983c26,base.clone().add(new V(0,height*.34,0)),[26,height,31],yaw);
      inst('mesa',0xdf7342,base.clone().add(new V(0,height*.84,0)),[23,5,27],yaw)
     }
    }
    if(bridge(i))continue;
    if(i%4===phase)scatter('rock',0xb25634,5.5+rnd()*3,[2,1+rnd()*3,2.9]);
    if(i%3===phase)scatter('rock',0x858439,2.6+rnd()*1.2,[1,.56+rnd()*.42,1.2]);
    if(i%9===0){
     const p=ground(i,s,4+rnd()*1.4),green=0x4d773a;
     const cactus=(type,x,y,size)=>inst(type,green,p.clone().add(new V(x,y,0)),size);
     cactus('pole',0,1.36,[.19,3.68,.19]);
     for(const k of [-1,1]){
      cactus('box',k*.32,1.2+k*.28,[.72,.23,.21]);
      cactus('pole',k*.6,1.72+k*.28,[.115,1.15,.115])
     }
    }
    if(i%182===55)for(let j=0;j<5;j++){
     const w=3.7-j*.45;
     inst('rock',j%2?0xbb5834:0xca663b,row.at(s*(24+j*.3),j*4),[w,3.16,w],yaw)
    }
   }
  }
  if(i%207===79||i===0){
   for(const s of [-1,1])local('box',0x333c48,s*7.96,3.6,[.41,7.6,.52]);
   local('box',0x152330,0,7.31,[row.width*2+2.4,1.56,.65]);
   local('box',0x394659,0,8.97,[row.width*2+2.4,.19,.51]);
   const span=(row.width+1.2)/5;
   for(let j=-5;j<5;j++)local('box',0x8597a6,(j+.5)*span,8.53,[Math.hypot(span,.84),.16,.34],0,(j%2?1:-1)*Math.atan(.84/span));
   local('sign',0xffffff,0,7.32,[10,1.44,.71]);
   for(const s of [-1,1])local('glow',0xd1ff36,s*5.81,7.31,[3.72,.25,.74])
  }
 }
 // Select separated curvature maxima so consecutive braking zones never overlap.
 const corners=[];
 for(const i of Array.from({length:N},(_,i)=>i).sort((a,b)=>Math.abs(turns[b])-Math.abs(turns[a]))){
  const s=i*length/N;
  if(space||Math.abs(turns[i])<.12||s<210||corners.some(x=>Math.abs(x-s)<245))continue;
  corners.push(s);
  const side=Math.sign(turns[i]);
  for(const distance of [150,100,50]){
   const r=frame(s-distance),yaw=Math.atan2(r.f.x,r.f.z),x=side*(r.width+2.6);
   inst('pole',0xc8cbd4,r.at(x,1.4),[.09,3.6,.09],yaw);
   inst('brake'+distance,0xffffff,r.at(x,2.7),[2.64,1.36,.14],yaw)
  }
  for(let j=-7;j<=7;j++){
   const r=frame(s+j*1.22);
   for(let k=0;k<4;k++)inst('tire',k===2?0xf9f4e1:0x24232b,r.at(side*(r.width+2.2),.18+k*.34),[.6,.62,.6])
  }
 }
 if(forest)for(let mile=1;mile*1609.344<length;mile++){
  const r=frame(mile*1609.344),yaw=Math.atan2(r.f.x,r.f.z);
  inst('pole',0xadb5bf,r.at(r.width+1.38,1.44),[.08,3.2,.08],yaw);
  inst('mile'+mile,0xffffff,r.at(r.width+1.38,2.83),[1.46,1.83,.14],yaw)
 }
 for(const u of pads)for(let k=0;k<6;k++)for(const s of [-1,1]){
  const r=frame(length*u+k*1.6);
  inst('glow',0x15eeff,r.at(s*.99,.074),[2.27,.065,.47],Math.atan2(r.f.x,r.f.z)+s*.42,-Math.asin(r.f.y),-r.bank)
 }
 for(const slot of startingGrid){
  const r=frame(slot.s+2.85),yaw=Math.atan2(r.f.x,r.f.z),pitch=-Math.asin(r.f.y);
  inst('box',0xf0f6ff,r.at(slot.x,.028),[3.65,.015,.16],yaw,pitch);
  for(const side of [-1,1]){
   const p=r.at(slot.x+side*1.76,.028).addScaledVector(r.f,-.72);
   inst('box',0xf0f6ff,p,[.13,.015,1.52],yaw,pitch)
  }
 }
 for(let i=-17;i<17;i++)for(let j=0;j<2;j++){
  const r=frame(j-.5);
  inst('box',(i+j)%2?0xffffff:0x121522,r.at(i+.5,.05),[1,.04,1],Math.atan2(r.f.x,r.f.z),-Math.asin(r.f.y),-r.bank)
 }
 const life=space||factory?specialCircuit({scene,space,frame,length,inst,rnd,dome,clock,texture}):
  populate(scene,id,rows,inst,length,rnd,frame,ground);
 for(const [key,list] of batches){
  let geo,mat;
  if(key==='asteroid'){
   geo=new T.IcosahedronGeometry(1,2);
   const pos=geo.attributes.position,v=new V();
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    const n=ridges(v.x*4+v.y*1.7,v.z*4.8-v.y);
    v.multiplyScalar(.82+.18*n);
    pos.setXYZ(i,v.x,v.y,v.z)
   }
   geo.computeVertexNormals();
   mat=new T.MeshStandardMaterial({flatShading:true,roughness:.86});
   tumble(mat,clock)
  }else if(key==='beacon'||key==='cowl'){
   geo=new T.TorusGeometry(1,key==='cowl'?.104:.026,8,48);
   mat=key==='beacon'?new T.MeshBasicMaterial({color:new C(3,3,3)}):new T.MeshStandardMaterial({metalness:.6,roughness:.36})
  }else if(key==='dish'){
   geo=new T.LatheGeometry([new T.Vector2(.01,0),new T.Vector2(.48,.1),new T.Vector2(.82,.34),new T.Vector2(1,.58)],20);
   mat=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:.47,roughness:.42})
  }else if(key==='pine')geo=canopy();
  else if(key==='cone')geo=new T.ConeGeometry(1,1,12);
  else if(key==='leaf')geo=frond();
  else if(key==='tire')geo=new T.TorusGeometry(.72,.28,5,10).rotateX(Math.PI/2);
  else if(key==='shaft')geo=new T.CylinderGeometry(.45,1,1,12,1,true);
  else if(['bark','mesa','rock','oak'].includes(key))geo=sculpt(key);
  else if(key==='pole')geo=new T.CylinderGeometry(1,1,1,night?5:8,1,night);

  else geo=new T.BoxGeometry();
  if(key==='corrugated'){
   const map=texture(key,128,128,ctx=>{
    for(let x=0;x<128;x++){
     const v=Math.round(145+64*Math.cos(x*Math.PI/8)+rnd()*16);
     ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.fillRect(x,0,1,128)
    }
    ctx.fillStyle='#444859';ctx.fillRect(0,0,128,3);
    ctx.fillStyle='#deded9';
    for(let x=0;x<128;x+=16)ctx.fillRect(x,5,2,2)
   });
   map.repeat.set(3,4);
   mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.15,metalness:.36,roughnessMap:map})
  }else if(key==='furnace'){
   const map=texture(key,128,128,ctx=>{
    const heat=ctx.createLinearGradient(0,0,0,128);
    heat.addColorStop(0,'#660915');heat.addColorStop(.6,'#ff5a04');heat.addColorStop(1,'#ffdf60');
    ctx.fillStyle=heat;ctx.fillRect(0,0,128,128);
    for(let i=0;i<100;i++){
     ctx.fillStyle='rgba(255,238,128,.26)';ctx.fillRect(rnd()*128,128*rnd(),2,5*rnd())
    }
    ctx.fillStyle='#1d151b';
    for(let x=0;x<128;x+=16)ctx.fillRect(x,0,3,128)
   });
   mat=new T.MeshBasicMaterial({map,color:new C(2.8,1.8,1.1)})
  }else if(key==='shaft'){
   const map=texture(key,8,128,ctx=>{
    const g=ctx.createLinearGradient(0,0,0,128);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,8,128)
   });
   mat=new T.MeshBasicMaterial({map,transparent:true,opacity:.14,blending:T.AdditiveBlending,depthWrite:false})
  }else if(key==='grate'){
   const map=texture(key,64,64,ctx=>{
    ctx.fillStyle='#555765';ctx.fillRect(0,0,64,64);ctx.fillStyle='#d4d7ee';
    for(let i=0;i<64;i+=8)ctx.fillRect(i,0,2,64);
    ctx.fillRect(0,0,64,4)
   });
   map.repeat.set(4,6);mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.08})
  }else if(key==='hazard'||key.startsWith('brake')){
   const map=texture(key,256,128,ctx=>{
    ctx.fillStyle=key==='hazard'?'#ff9a05':'#ffffff';ctx.fillRect(0,0,256,128);
    ctx.fillStyle='#121621';ctx.textAlign='center';ctx.font='900 84px Arial';
    ctx.fillText(key==='hazard'?'HOT':key.slice(5)+'m',128,95,236);
    ctx.fillRect(0,112,256,12)
   });
   mat=new T.MeshBasicMaterial({map})
  }else if(key==='rock'||key==='mesa'){
   const strata=texture('strata',128,128,ctx=>{
    for(let y=0;y<128;y++){
     const shade=165+Math.floor(rnd()*60+29*Math.sin(y*.39));
     ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';ctx.fillRect(0,y,128,1)
    }
   });
   strata.colorSpace=T.NoColorSpace;
   mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,bumpMap:strata,bumpScale:.095,roughnessMap:strata})
  }else if(key==='oak')mat=new T.MeshLambertMaterial({vertexColors:true});
  else if(key==='bark'){
   const map=texture(key,64,128,ctx=>{
    ctx.fillStyle='#ecd5b3';ctx.fillRect(0,0,64,128);
    for(let i=0;i<160;i++){
     ctx.fillStyle=i%2?'#765443':'#b68a69';ctx.fillRect(rnd()*64,rnd()*128,1+rnd()*2,4+rnd()*29)
    }
   });
   map.repeat.set(2,4);mat=new T.MeshLambertMaterial({map})
  }else if(key==='windows'||key.endsWith('Tower')){
   const map=texture(key,128,256,ctx=>{
    ctx.fillStyle='#10152d';ctx.fillRect(0,0,128,256);
    for(let x=0;x<128;x+=16)for(let y=0;y<256;y+=8){
     ctx.fillStyle=rnd()<.47?'#29335d':rnd()<.75?'#86ddff':'#ffd6a5';ctx.fillRect(x+2,y+2,12,4)
    }
   });
   const mask=texture('mask/'+key,128,256,ctx=>{
    ctx.fillStyle='#000';ctx.fillRect(0,0,128,256);ctx.fillStyle='#fff';
    for(let x=0;x<128;x+=16)for(let y=0;y<256;y+=8)if(rnd()<.5)ctx.fillRect(x+2,y+2,12,4)
   });
   mat=new T.MeshStandardMaterial({map,emissiveMap:mask,emissive:key==='pinkTower'?0xff559c:0x6fdcff,
    roughnessMap:map,bumpMap:mask,bumpScale:-.07});
   if(key!=='windows'){
    // Facade UVs keep continuous light strips on every setback without extra boxes.
    const trim=key==='cyanTower'?new C(.04,1.55,2.9):new C(2.7,.04,1.45);
    mat.onBeforeCompile=shader=>{
     shader.uniforms.neonTrim={value:trim};
     shader.fragmentShader='uniform highp vec3 neonTrim;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 edge=min(vMapUv,1.-vMapUv);
      vec2 aa=max(fwidth(vMapUv),vec2(.0001));
      vec2 mask=1.-smoothstep(vec2(.009,.005)-aa*.5,vec2(.009,.005)+aa*.5,edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,neonTrim,max(mask.x,mask.y));`)
    };
    mat.customProgramCacheKey=()=> 'neon-facade'
   }
  }else if(key.startsWith('mile')){
   const map=texture(key,128,160,ctx=>{
    ctx.fillStyle='#f5fff9';ctx.fillRect(0,0,128,160);
    ctx.fillStyle='#125639';ctx.fillRect(4,4,120,152);
    ctx.fillStyle='#ffffff';ctx.font='bold 31px Arial';ctx.textAlign='center';ctx.fillText('MILE',64,44);
    ctx.font='bold 104px Arial';ctx.fillText(key.slice(4),64,135)
   });
   mat=new T.MeshBasicMaterial({map})
  }else if(key==='sign'){
   const map=texture(key+night,512,128,ctx=>{
    ctx.fillStyle='#0a1024';ctx.fillRect(0,0,512,128);
    ctx.font='italic 900 78px Arial';ctx.textAlign='center';
    ctx.fillStyle=night?'#ff30d1':'#ccff33';ctx.fillText('RIDGE',133,92);
    ctx.fillStyle=night?'#19faff':'#ffffff';ctx.fillText('RUSH',376,92)
   });
   mat=new T.MeshBasicMaterial({map,color:new C(3,3,3)})
  }else if(key==='glow')mat=new T.MeshBasicMaterial({color:new C(3,3,3)});
  else if(!mat)mat=new T.MeshLambertMaterial({side:key==='leaf'?T.DoubleSide:T.FrontSide});
  if(tier>=2&&(key==='leaf'||key==='pine'||key==='oak'))wind(mat,clock);
  scenery.push(sceneryBatch(scene,key,geo,mat,list))
 }
 batches.clear();
 const fogDistance=2.55/scene.fog.density;
 // Static scene graph nodes need no per-frame transform composition.
 for(const o of scene.children)if(o!==dome&&o!==light&&o!==light.target){
  o.updateMatrix();o.matrixAutoUpdate=false
 }
 function update(p,dt,focus=p,frustum){
  for(let i=0;i<scenery.length;i++)scenery[i](p,frustum,fogDistance);
  for(const batch of pools){
   const {center,radius}=batch.isInstancedMesh?batch.boundingSphere:batch.geometry.boundingSphere;
   batch.visible=center.distanceToSquared(p)<(fogDistance+radius)**2
  }
  scene.userData.eye.copy(p);clock.value+=dt;
  life(p,clock.value,frustum);
  dome.position.copy(p);
  light.target.position.copy(focus).addScaledVector(shadowRight,snap(focus,shadowRight)).addScaledVector(shadowUp,snap(focus,shadowUp));
  light.position.copy(light.target.position).addScaledVector(sun,62)
 }
 return {scene,frame,bendAt,curvatureAt,widthAt,verticalCurve,length,update,night,wet,space,factory,sheltered,samples,
  visibilitySq:6.25/scene.fog.density**2,lighting:{top,bottom,sun,night}}
}
export function dispose(root){
 const resources=new Set();
 if(root.userData.reflections)resources.add(root.userData.reflections);
 else if(root.environment)resources.add(root.environment);
 root.traverse(o=>{
  if(o.geometry)resources.add(o.geometry);
  if(o.isInstancedMesh)resources.add(o);
  if(o.shadow)resources.add(o.shadow);
  for(const m of [o.material].flat())if(m){resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v)}
 });
 resources.forEach(release);root.removeFromParent()
}
