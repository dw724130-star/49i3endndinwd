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
 const bloom=new UnrealBloomPass(size.clone(),.46,.32,hdr?.94:.82);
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
    warp.enabled=boost>0;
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
   float phase=windTime*1.8+instanceMatrix[3].x*.34+instanceMatrix[3].z*.21;
   transformed.x+=.05*sin(phase)*(.65+position.y);
   transformed.z+=.032*cos(phase*.83)*(.65+position.y);`)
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
 if(tier<3)return new T.MeshStandardMaterial({color,roughness,metalness});
 const m=new T.MeshPhysicalMaterial({color,roughness,metalness,clearcoat:roughness>.8?.14:1,clearcoatRoughness:.16});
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
export function skyMaterial(top,bottom,sun,night,clock){
 return new T.ShaderMaterial({
  depthWrite:false,side:T.BackSide,
  uniforms:{topColor:{value:top},horizon:{value:bottom},sunDir:{value:sun},t:clock,power:{value:night?.08:1}},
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
