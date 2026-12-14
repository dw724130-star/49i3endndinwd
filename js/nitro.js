import * as T from 'three';

const themes=[
 // casing, luminous core, radius, facets, ribs, collars
 [0x8eacc2,0x17edff,.32,24,4,2],
 [0x162448,0xd23aff,.35,6,6,3],
 [0xffae16,0xfff4a2,.39,32,3,2],
 [0xc6fafb,0x19adff,.305,12,0,5],
 [0x30213f,0xff147e,.38,8,4,4]
];

// Bake the cylinder, valve, cage and luminous bands into one draw per pool.
export function canisters(skin,count){
 const [metal,glow,r,n,ribs,bands]=themes[skin];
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
  if(skin===4)ring.rotateZ(i%2?.48:-.48);
  add(ring.translate(0,y,0),metal)
 }
 for(let i=0;i<ribs;i++){
  const a=i*Math.PI*2/ribs;
  add(new T.CylinderGeometry(.042,.042,.88,6).translate(r*.94*Math.cos(a),0,r*.94*Math.sin(a)),metal)
 }
 if(skin===4)add(new T.TorusGeometry(.526,.027,6,24).rotateX(1.15),glow,2);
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
export function mounts(shell,skin){
 const pair=canisters(skin,2),dummy=new T.Object3D();
 for(let i=0;i<2;i++){
  const s=i*2-1;
  dummy.position.set(s*.63,.55,-2.447);dummy.rotation.z=Math.PI/2;
  dummy.scale.setScalar(.228);dummy.updateMatrix();pair.setMatrixAt(i,dummy.matrix)
 }
 pair.instanceMatrix.needsUpdate=true;pair.computeBoundingSphere();pair.frustumCulled=true;shell.add(pair)
}
export function supply(world,skin){
 const rows=Math.floor(world.length/117),cells=[];
 for(let i=0;i<rows;i++){
  const s=world.length*(i+.69)/rows,r=world.frame(s),side=Math.sign(r.bend)||1;
  const lanes=Math.abs(r.bend)>.105?[side*3,-side*11]:[i%2?0:3.6,(i%3?-1:1)*8];
  for(const x of lanes)cells.push({s,x,p:r.at(x,1.24),delay:0})
 }
 const tanks=canisters(skin,cells.length),dummy=new T.Object3D();
 tanks.count=0;world.scene.add(tanks);
 // Ordered pairs let the AI and collision code search just the upcoming rows.
 const spacing=world.length/rows;
 function target(c){
  const start=Math.floor(c.s/spacing-.69);
  let best=null,cost=Infinity;
  for(let j=1;j<=2;j++){
   const row=start+j,distance=(row+.69)*spacing-c.s;
   if(distance>151)break;
   for(let k=0;k<2;k++){
    const cell=cells[((row%rows+rows)%rows)*2+k];
    const lateral=Math.abs(cell.x-c.x);
    if(cell.delay>0||lateral>2.2+distance*10/Math.max(20,c.v))continue;
    const score=distance+lateral*3+(c.index%2===k?0:7);
    if(score<cost){cost=score;best=cell}
   }
  }
  return best
 }
 function collect(cars,dt,burst){
  for(const cell of cells)if(cell.delay>0)cell.delay=Math.max(0,cell.delay-dt);
  for(const c of cars){
   if(c.finished||c.out||c.fuel>=100)continue;
   const row=Math.round(c.s/spacing-.69);
   if(Math.abs((row+.69)*spacing-c.s)>2.12)continue;
   const start=((row%rows+rows)%rows)*2;
   for(let i=start;i<start+2;i++){
    const cell=cells[i];
    if(cell.delay||Math.abs(c.x-cell.x)>2.18)continue;
    cell.delay=4;c.fuel=Math.min(100,c.fuel+36);
    if(burst)burst(cell.p,c,themes[skin][1])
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
  tanks.count=n;tanks.instanceMatrix.needsUpdate=true
 }
 return {cells,target,collect,draw}
}
