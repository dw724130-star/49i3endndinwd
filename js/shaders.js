import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const precision='precision mediump float;\n';
const output=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function pipeline(renderer,scene,camera,tier){
 if(tier<3)return {resize(){},dispose(){},render(){renderer.render(scene,camera)}};
 const size=renderer.getSize(new T.Vector2());
 const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType});
 const composer=new EffectComposer(renderer,target);
 let lastRatio=renderer.getPixelRatio();
 composer.setSize(size.x,size.y);
 composer.addPass(new RenderPass(scene,camera));
 // UnrealBloomPass downsamples its first target by two. Limit that target
 // to 720 px on the long edge, leaving scene color and HUD at native scale.
 const bloom=new UnrealBloomPass(size.clone(),.46,.32,hdr?.94:.82);
 const resizeBloom=bloom.setSize.bind(bloom);
 bloom.setSize=(w,h)=>{
  const scale=Math.min(1,1440/Math.max(w,h));
  resizeBloom(Math.max(32,Math.floor(w*scale)),Math.max(32,Math.floor(h*scale)))
 };
 // The bloom pass creates its own half-float targets independently of the composer.
 if(!hdr){
  for(const rt of [bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical]){
   rt.texture.type=T.UnsignedByteType
  }
 }
 composer.addPass(bloom);
 let warp;
 if(tier===4){
  warp=new ShaderPass({
   uniforms:{tDiffuse:{value:null},strength:{value:0}},
   vertexShader:precision+`varying vec2 tex;
    void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:precision+`uniform sampler2D tDiffuse;uniform float strength;varying vec2 tex;
    void main(){
     vec2 d=tex-vec2(.5,.55);
     vec2 delta=d*strength*smoothstep(.12,.62,length(d));
     vec4 c=vec4(0.);
     for(int i=0;i<7;i++)c+=texture2D(tDiffuse,tex-delta*float(i)/6.);
     gl_FragColor=c/7.;
    }`
  });
  composer.addPass(warp)
 }
 composer.addPass(new OutputPass());
 return {
  resize(w,h,ratio){
   // Change the render scale only when adaptive resolution actually changes.
   if(ratio!==lastRatio){composer.setPixelRatio(ratio);lastRatio=ratio}
   if(size.x!==w||size.y!==h){size.set(w,h);composer.setSize(w,h)}
  },
  render(boost,dt){
   if(warp){
    warp.enabled=boost>.01;
    warp.uniforms.strength.value=.085*boost
   }
   composer.render(dt)
  },
  dispose(){
   for(const pass of composer.passes)pass.dispose();
   composer.dispose()
  }
 }
}

// Keep world-space calculations at high precision on mobile GPUs.
export function wind(material,clock){
 material.onBeforeCompile=shader=>{
  shader.uniforms.windTime=clock;
  shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   if(distance(instanceMatrix[3].xyz,cameraPosition)<180.){
   float phase=windTime*1.8+instanceMatrix[3].x*.34+instanceMatrix[3].z*.21;
   transformed.x+=.05*sin(phase)*(.65+position.y);
   transformed.z+=.032*cos(phase*.83)*(.65+position.y);}`)
 };
 material.customProgramCacheKey=()=> 'foliage-wind'
}
export function roadSurface(material){
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying highp vec2 lane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   lane=uv;`);
  shader.fragmentShader='varying highp vec2 lane;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   highp vec2 cell=floor(lane*48.);
   highp float grain=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
   float wear=1.-smoothstep(.08,.38,abs(abs(mod(lane.x+1.75,3.5)-1.75)-.86));
   diffuseColor.rgb*=1.+(.28*grain-.14)*(1.-smoothstep(10.,52.,length(vViewPosition)))-wear*.17;`)
   .replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=max(.12,roughnessFactor-.057*wear+.058*(grain-.5));`)
 };
 material.customProgramCacheKey=()=> 'asphalt-grain'
}
export function bodyFinish(color,roughness,metalness,tier){

 const m=new T.MeshPhysicalMaterial({color,roughness,metalness,clearcoat:roughness>.8?.14:1,clearcoatRoughness:.06,envMapIntensity:1.8});
 if(tier<3)return m;
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   outgoingLight+=vec3(.34,.47,.66)*edge*clearcoat;
   #include <opaque_fragment>`)
 };
 m.customProgramCacheKey=()=> 'clearcoat-rim';
 return m
}
export function ocean(clock,tier){
 if(tier<2)return new T.MeshStandardMaterial({color:0x12bcbf,roughness:.3,side:T.DoubleSide});
 return new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{t:clock},
  vertexShader:precision+`uniform float t;varying highp vec3 p;varying highp float shore;
   void main(){
    highp vec3 v=position;
    v.y+=.16*sin(.58*v.x+t*1.9)+.09*sin(.81*v.z-t*1.3);
    p=v;shore=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
   }`,
  fragmentShader:precision+`uniform float t;varying highp vec3 p;varying highp float shore;
   void main(){
    
    float wave=sin(p.x*.75+p.z*.6+t*2.)+sin(p.z*1.7-t*1.5);
    vec3 n=normalize(vec3(.12*cos(p.x*.58+t*1.9),1.,.14*cos(p.z*.81-t*1.3)+.08*wave));
    vec3 eye=normalize(cameraPosition-p);
    float spec=pow(max(dot(reflect(-eye,n),normalize(vec3(.55,.32,.68))),0.),52.);
    float foam=(1.-smoothstep(-2.,6.,shore)) * smoothstep(.2,.85,sin(shore*2.-t*2.+wave));
    vec3 c=mix(vec3(.028,.83,.74),vec3(.005,.19,.37),smoothstep(1.,80.,shore));
    c+=vec3(1.,.67,.41)*spec*3.+foam*.78+.045*wave;
    gl_FragColor=vec4(mix(c,vec3(1.,.64,.44),smoothstep(100.,490.,distance(p,cameraPosition))),1.);`+output
 })
}
function neonSky(clock){
 return new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{t:clock},
  vertexShader:precision+`varying highp vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`precision highp float;
   varying highp vec3 ray;uniform float t;
   float hash(float a){return fract(sin(a*73.63)*4375.32);}
   void main(){
    vec3 d=normalize(ray);
    float u=atan(d.z,d.x)/6.2831853+.5, h=max(0.,d.y);
    float mist=sin(d.x*9.+t*.08)*sin(d.z*11.-t*.14)+.42*sin(32.*h+d.z*15.);
    vec3 c=mix(vec3(.25,.032,.48),vec3(.007,.004,.061),smoothstep(.05,.75,h+.037*mist));
    c+=vec3(.01,.33,.44)*exp(-h*6.)*(.6+.4*sin(u*37.699));
    float lane=floor(u*12.), x=fract(u*12.)-.5;
    float shaft=abs(x-.34*h*sin(t*.36+lane*2.7));
    c+=mix(vec3(.09,.49,.83),vec3(.75,.045,.49),hash(lane))*exp(-shaft/(.012+.155*h))
      *(1.-smoothstep(.18,.78,h))*(.65+.21*mist);
    float id=floor(u*132.), f=abs(fract(u*132.)-.5);
    float tower=.04+hash(id)*.21+.095*step(.87,hash(id+8.));
    tower+=step(f,.21)*.024+step(f,.024)*.051;
    if(h<tower){
     float pane=step(.66,fract(h*199.))*step(.45,fract(u*1320.))*step(.64,hash(id+floor(h*199.)));
     c=mix(c,vec3(.012,.009,.055),.64)+vec3(.065,.24,.36)*pane;
     c+=vec3(.85,.05,.39)*step(f,.022)*step(tower-.01,h);
    }
    c+=vec3(.07,.014,.17)*exp(-abs(d.y)*9.);
    gl_FragColor=vec4(c,1.);`+output
 })
}
export function skyMaterial(top,bottom,sun,night,clock,wet=false){
 if(night)return neonSky(clock);
 return new T.ShaderMaterial({
  depthWrite:false,side:T.BackSide,
  uniforms:{topColor:{value:top},horizon:{value:bottom},sunDir:{value:sun},t:clock,power:{value:wet?0:1}},
  vertexShader:precision+`varying highp vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:precision+`varying highp vec3 ray;uniform vec3 topColor,horizon,sunDir;uniform float t,power;
   void main(){
    vec3 d=normalize(ray);
    float a=max(0.,dot(d,normalize(sunDir+vec3(.08*sin(t*.035),0.,0.))));
    float haze=.028*sin(t*.11+d.x*10.)+.013*sin(d.z*21.-t*.13);
    vec3 c=mix(horizon,topColor,smoothstep(-.045,.56,d.y+haze));
    c+=vec3(1.,.71,.42)*power*(.52*pow(a,12.)+1.6*pow(a,320.)+6.*smoothstep(.9991,.9995,a));
    gl_FragColor=vec4(c,1.);`+output
 })
}
// Linear HDR panorama, with an uneven skyline and a small, bright solar disc.
export function reflections(renderer,scene,{top,bottom,sun,night}){
 if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))return;
 const w=512,h=256,pixels=new Uint16Array(w*h*4),color=new T.Color(),v=new T.Vector3();
 for(let y=0;y<h;y++){
  const lat=Math.PI*((y+.5)/h-.5),height=Math.sin(lat);
  for(let x=0;x<w;x++){
   const lon=2*Math.PI*((x+.5)/w-.5),k=(y*w+x)*4;
   v.set(Math.cos(lat)*Math.cos(lon),height,Math.cos(lat)*Math.sin(lon));
   const skyline=night?.06+.28*Math.abs(Math.sin(Math.floor(x/9)*75)):.074+.034*Math.sin(lon*13)+.035*Math.cos(lon*7);
   color.copy(bottom).lerp(top,T.MathUtils.smoothstep(height,0,.72)).multiplyScalar(night?.78:1.15);
   if(height<skyline)color.setHex(night?0x121426:0x394452);
   if(night&&height>0&&height<skyline&&x%9<2)color.setHex(x%2?0xff2989:0x26edff).multiplyScalar(4);
   const shine=night?0:36*Math.pow(Math.max(0,sun.dot(v)),850);
   pixels[k]=T.DataUtils.toHalfFloat(color.r+shine);pixels[k+1]=T.DataUtils.toHalfFloat(color.g+shine*.83);
   pixels[k+2]=T.DataUtils.toHalfFloat(color.b+shine*.62);pixels[k+3]=15360
  }
 }
 const source=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);
 source.mapping=T.EquirectangularReflectionMapping;source.needsUpdate=true;
 const generator=new T.PMREMGenerator(renderer);
 try{
  const target=generator.fromEquirectangular(source);
  scene.environment=target.texture;scene.userData.reflections=target
 }finally{source.dispose();generator.dispose()}
}

export function orbitalSky(clock){
 return new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{clock},
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;uniform float clock;
   float hash(vec3 p){
    p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
   }
   void main(){
    vec3 d=normalize(ray);
    float band=d.y+.31*d.x+.14*sin(d.z*7.);
    float dust=sin(d.x*25.+sin(d.z*13.))+sin(d.y*32.+d.z*12.);
    vec3 color=vec3(.004,.003,.03)+mix(vec3(.3,.02,.49),vec3(.012,.24,.59),.5+.5*d.x)
      *exp(-abs(band+.035*dust)*6.)*(.65+.17*dust);
    for(int i=0;i<2;i++){
     vec3 p=d*(95.+float(i)*101.);
     float h=hash(floor(p));
     float star=1.-smoothstep(.02,.22,length(fract(p)-.5));
     color+=step(.89,h)*star*(1.6+.45*sin(h*99.+clock*2.))*vec3(.87,.94,1.);
    }
    gl_FragColor=vec4(color,1.);
   `+output
 })
}
export function prismRoad(clock,density){
 return new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{clock,density:{value:density}},
  vertexShader:`varying vec2 lane;varying float depth;
   void main(){lane=uv;vec4 v=modelViewMatrix*vec4(position,1.);depth=-v.z;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform float clock,density;varying vec2 lane;varying float depth;
   void main(){
    float hue=lane.x*.179+sin(lane.y*.017-clock*.65)+clock*.29;
    vec3 rgb=.5+.5*cos(hue+vec3(0.,4.189,2.094));
    vec2 cell=lane/vec2(4.25,6.);
    vec2 line=abs(fract(cell+.5)-.5)/max(fwidth(cell),vec2(.006));
    float grid=(1.-smoothstep(.28,1.18,min(line.x,line.y)))*(1.-smoothstep(60.,220.,depth));
    float pulse=pow(.5+.5*cos(.22*lane.y-clock*4.),18.);
    vec3 color=.028+rgb*rgb*(.68+.24*pulse)+grid*vec3(.35,.42,.62);
    gl_FragColor=vec4(mix(vec3(.008,.005,.04),color,exp(-density*density*depth*depth)),1.);
   `+output
 })
}

export function gasGiant(){
 return new T.ShaderMaterial({
  vertexShader:`varying vec3 n,eye,normalView;
   void main(){
    n=normal;normalView=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 n,eye,normalView;
   void main(){
    vec3 p=normalize(n);
    float y=p.y+.019*sin(p.x*17.+p.y*3.)+.006*sin(p.z*43.+p.y*19.);
    float bands=.48+.24*sin(y*22.)+.17*sin(y*45.)+.09*cos(y*164.);
    vec3 col=mix(vec3(.24,.09,.56),vec3(1.,.57,.32),bands);
    float rim=pow(1.-clamp(dot(normalize(normalView),normalize(eye)),0.,1.),3.);
    col*=.12+max(0.,dot(p,normalize(vec3(.75,.68,-.4))));
    gl_FragColor=vec4(col+rim*vec3(.56,.61,1.4),1.);
   `+output
 })
}
export function iceBands(){
 return new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  vertexShader:`varying vec2 plane;
   void main(){plane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 plane;
   void main(){
    float r=length(plane);
    float fade=smoothstep(198.,220.,r)*(1.-smoothstep(272.,302.,r));
    float dust=.56+.13*cos(r*.46)+.09*cos(r*1.29)+.08*sin(r*3.);
    vec3 ice=mix(vec3(.32,.25,.62),vec3(1.,.72,.39),.5+.5*cos(r*.1));
    gl_FragColor=vec4(ice,fade*dust);
   `+output
 })
}

// Rotate local vertices and their normals together. Instance transforms stay static.
export function tumble(material,clock){
 material.onBeforeCompile=shader=>{
  shader.uniforms.orbitTime=clock;
  shader.vertexShader='uniform float orbitTime;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    float angle=orbitTime*(.035+.11*fract(instanceMatrix[3].x*.37));
    mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    objectNormal.xz=spin*objectNormal.xz;`)
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.xz=spin*transformed.xz;`)
 };
 material.customProgramCacheKey=()=> 'tumbling-stone'
}
