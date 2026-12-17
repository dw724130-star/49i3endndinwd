import * as T from 'three';

// Only finite model, surface and sprite keys belong here. No scene references.
const assets=new Map(),pinned=new WeakSet();
export function shared(key,create){
 let value=assets.get(key);
 if(!value){
  value=create();assets.set(key,value);pinned.add(value)
 }
 return value
}
export function release(resource){
 if(!pinned.has(resource))resource.dispose()
}
export function clearAssets(){
 for(const asset of assets.values()){
  pinned.delete(asset);asset.dispose?.()
 }
 assets.clear()
}
export function canvasMap(key,width,height,draw,repeat=false){
 return shared('tex/'+key,()=>{
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
  if(width<=128&&!repeat){map.generateMipmaps=false;map.minFilter=T.LinearFilter}
  return map
 })
}

// Three clears the range list after upload. Reuse its single descriptor.
export function stream(attribute){
 attribute.uploadSpan={start:0,count:0};
 return attribute.setUsage(T.DynamicDrawUsage)
}
export function upload(attribute,count,start=0){
 if(!count)return;
 const span=attribute.uploadSpan;
 span.start=start*attribute.itemSize;span.count=count*attribute.itemSize;
 attribute.updateRanges[0]=span;
 attribute.needsUpdate=true
}
