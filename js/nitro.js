import * as T from 'three';

const glow=0x17edff;
function canisters(count){
 const metal=0x8eacc2,r=.32,n=24,ribs=4,bands=2;
 const positions=[],normals=[],colors=[];
 function add(g,color,emission=0){
  const c=new T.Color(color).multiplyScalar(1+emission);
  const {position:p,normal:a}=g.attributes;
  for(let j=0;j<g.index.count;j++){
   const i=g.index.getX(j);
   positions.push(p.getX(i),p.getY(i),p.getZ(i));
   normals.push(a.getX(i),a.getY(i),a.getZ(i));colors.push(c.r,c.g,c.b)
  }
  g.dispose()
 }
 function cylinder(y,top,base,h,color,lit=0){
  add(new T.CylinderGeometry(top,base,h,n).translate(0,y,0),color,lit)
 }
 cylinder(0,r*.84,r*.84,.96,glow,2);
 for(const s of [-1,1]){
  cylinder(s*.48,r,r,.18,metal);
  cylinder(s*.59,r*(s===1?.68:1),r*(s===1?1:.68),.08,0x222b42);
  cylinder(s*.52,r+.007,r+.007,.038,glow,3)
 }
 cylinder(.67,.105,.124,.12,metal);cylinder(.754,.159,.159,.064,glow,2);
 for(let i=0;i<bands;i++){
  const y=.72*(i/(bands-1)-.5);
  const ring=new T.TorusGeometry(r,.029,5,n).rotateX(Math.PI/2);
  add(ring.translate(0,y,0),metal)
 }
 for(let i=0;i<ribs;i++){
  const a=i*Math.PI*2/ribs;
  add(new T.CylinderGeometry(.042,.042,.88,6).translate(r*.94*Math.cos(a),0,r*.94*Math.sin(a)),metal)
 }
 const g=new T.BufferGeometry();
 for(const [k,array] of Object.entries({position:positions,normal:normals,color:colors}))
  g.setAttribute(k,new T.Float32BufferAttribute(array,3));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.61});
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
   '#include <emissivemap_fragment>\n totalEmissiveRadiance+=max(vColor.rgb-vec3(1.),vec3(0.));')
 };
 const mesh=new T.InstancedMesh(g,mat,count);
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 return mesh
}
export function supply(world){
 // Reserve a single bottle at a corner exit in each sector.
 const cells=[.07,.32,.56,.81].map((u,i)=>{
  let s=u*world.length,best=-Infinity;
  for(let offset=0;offset<world.length*.10;offset+=6){
   const at=u*world.length+offset;
   const score=Math.abs(world.bendAt(at-32))-Math.abs(world.bendAt(at+25))*1.8;
   if(score>best){s=at;best=score}
  }
  const r=world.frame(s),x=(i%2?-1:1)*[3,6,4,7][i];
  return {s,x,p:r.at(x,1.24),delay:0}
 });
 const tanks=canisters(cells.length),dummy=new T.Object3D();
 tanks.count=0;world.scene.add(tanks);
 function target(c){
  for(const cell of cells){
   const d=T.MathUtils.euclideanModulo(cell.s-c.s,world.length);
   const expert=c.driver?.tier.expert;
   if(!cell.delay&&d<(expert?230:151)&&Math.abs(cell.x-c.x)<2.2+d*(expert?18:12)/Math.max(20,c.v))return cell
  }
  return null
 }
 function collect(cars,dt,burst){
  for(const cell of cells){
   cell.delay=Math.max(0,cell.delay-dt);
   if(cell.delay)continue;
   for(const c of cars){
    if(c.finished||c.out||c.fuel>=100||Math.abs(c.s%world.length-cell.s)>2.12||Math.abs(c.x-cell.x)>2.18)continue;
    cell.delay=14;c.fuel=100;
    if(burst)burst(cell.p,c,glow);
    break
   }
  }
 }
 function draw(t,eye){
  let n=0;
  for(const cell of cells){
   const d=eye.distanceToSquared(cell.p);
   if(cell.delay||d>310*310)continue;
   dummy.position.copy(cell.p);dummy.position.y+=.14*Math.sin(t*3+cell.s);
   dummy.rotation.set(.14,t*2.55+cell.s,.23);
   dummy.scale.setScalar(1.13*(1-T.MathUtils.smoothstep(d,240*240,310*310)));
   dummy.updateMatrix();tanks.setMatrixAt(n++,dummy.matrix)
  }
  tanks.count=n;if(n)tanks.instanceMatrix.needsUpdate=true
 }
 return {cells,target,collect,draw}
}
