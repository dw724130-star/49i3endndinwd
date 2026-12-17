// Draw the circuit once per size, then composite moving racers in CSS pixels.
export function minimap(canvas,points){
 const ctx=canvas.getContext('2d'),base=document.createElement('canvas');
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 const x0=Math.min(...xs),z0=Math.min(...zs);
 const dx=Math.max(...xs)-x0,dz=Math.max(...zs)-z0;
 let width,height,dpr,scale;
 function project(p){
  return [(p.x-x0-dx/2)*scale+width/2,(p.z-z0-dz/2)*scale+height/2]
 }
 function layout(w,h,ratio){
  width=w;height=h;dpr=ratio;
  const pad=Math.max(14,w*.095);
  scale=Math.min((w-2*pad)/dx,(h-2*pad)/dz);
  canvas.width=base.width=Math.round(w*dpr);
  canvas.height=base.height=Math.round(h*dpr);
  const g=base.getContext('2d');
  g.scale(base.width/w,base.height/h);
  g.lineJoin='round';g.lineCap='round';
  const color=g.createLinearGradient(0,0,w*.45,h);
  color.addColorStop(0,'#fff190');color.addColorStop(.52,'#ff96bf');color.addColorStop(1,'#769eff');
  const road=Math.max(5,w*.048);
  g.beginPath();
  points.forEach((p,i)=>{const [x,y]=project(p);if(i)g.lineTo(x,y);else g.moveTo(x,y)});
  g.closePath();
  for(const [stroke,size] of [['#020914',road+3],['#fff9',road+1], [color,road],['#fff6',1]]){
   g.lineWidth=size;g.strokeStyle=stroke;g.stroke()
  }
  const [x,y]=project(points[0]),[nx,ny]=project(points[1]);
  g.translate(x,y);g.rotate(Math.atan2(ny-y,nx-x));
  const unit=(road+5)/4;
  for(let i=-1;i<=1;i++)for(let j=-2;j<2;j++){
   g.fillStyle=(i+j)%2?'#fff':'#091019';
   g.fillRect((i-.5)*unit,j*unit,unit+.2,unit+.2)
  }
 }
 const placed=new Float32Array(24),markers=[];
 function overlaps(x,y,count,size){
  const gap=2*size+1;
  for(let i=0;i<count;i+=2){
   const dx=x-placed[i],dy=y-placed[i+1];
   if(dx*dx+dy*dy<gap*gap)return true
  }
  return false
 }
 function circle(x,y,r,color,border){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
  if(border){ctx.strokeStyle=border;ctx.lineWidth=1.45;ctx.stroke()}
 }
 return (cars,time)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=window.devicePixelRatio||1;
  if(!w||!h)return;
  if(w!==width||h!==height||dpr!==ratio)layout(w,h,ratio);
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  ctx.clearRect(0,0,w,h);ctx.drawImage(base,0,0,w,h);
  const size=Math.max(2.7,w*.022),player=cars[0];
  const ox=w/2-(x0+dx/2)*scale,oy=h/2-(z0+dz/2)*scale;
  const x=ox+player.root.position.x*scale,y=oy+player.root.position.z*scale;
  placed[0]=x;placed[1]=y;let count=2;
  for(let j=1;j<cars.length;j++){
   const c=cars[j];
   if(c.out)continue;
   const px=ox+c.root.position.x*scale,py=oy+c.root.position.z*scale;
   let ax=px,ay=py;
   // Fan out only overlapping dots, retaining their link to the projected car.
   for(let i=1;i<=168&&overlaps(ax,ay,count,size);i++){
    const r=Math.sqrt(i)*size*.99;
    ax=Math.max(size+1,Math.min(w-size-1,px+r*Math.cos(i*2.4)));
    ay=Math.max(size+1,Math.min(h-size-1,py+r*Math.sin(i*2.4)))
   }
   placed[count++]=ax;placed[count++]=ay;
   ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(ax,ay);ctx.lineWidth=1;ctx.strokeStyle='#fff8';ctx.stroke();
   circle(ax,ay,size,markers[j]??=('#'+c.color.toString(16).padStart(6,'0')),c.finished?'#fff':'#08111b')
  }
  const m=player.root.matrixWorld.elements;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(m[10],m[8])+Math.PI/2);
  circle(0,0,size*(2.35+.34*Math.sin(time*5)),'#ceff363f');
  ctx.scale(size/5,size/5);ctx.beginPath();ctx.moveTo(0,-10);
  ctx.lineTo(7.3,7.5);ctx.lineTo(0,4);ctx.lineTo(-7.3,7.5);ctx.closePath();
  ctx.fillStyle='#d4ff38';ctx.lineJoin='round';ctx.strokeStyle='#09121a';ctx.lineWidth=2;ctx.stroke();ctx.fill();ctx.restore()
 }
}
