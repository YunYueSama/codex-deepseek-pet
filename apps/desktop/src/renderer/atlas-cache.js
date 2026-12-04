'use strict';
class AtlasCache {
 constructor(onRelease,onError){
  this.release=onRelease;this.onError=onError;this.groups=new Map();this.pending=new Map();
  this.failures=new Set();this.size=512;
  this.resident=new Set(['idle-front','inbetween-walk','motion-turn','inbetween-jump','dense-wave']);
 }
 async init(){
  const base='../../../../assets/whale/v4/';
  const [manifest,masks]=await Promise.all([fetch(base+'manifest.v4.json').then(r=>r.json()),fetch(base+'hitmasks.bin').then(r=>r.arrayBuffer())]);
  this.meta=manifest.atlases;this.mask=new Uint8Array(masks);
  this.worker=new Worker('decode-worker.js');
  this.worker.onmessage=({data})=>this.finish(data);
  this.worker.onerror=()=>{for(const [key,entry] of this.pending){this.failures.add(key);entry.resolve(false);}this.pending.clear();this.onError();};
  await this.ensure('idle-front');
  if(!this.groups.has('idle-front'))throw Error('Idle atlas unavailable');
 }
 ensure(name){
  const old=this.groups.get(name);
  if(old?.size===this.size){this.groups.delete(name);this.groups.set(name,old);return Promise.resolve(true);}
  const key=name+':'+this.size;
  if(this.failures.has(key))return Promise.resolve(false);
  if(this.pending.has(key))return this.pending.get(key).promise;
  let done;const promise=new Promise(resolve=>{done=resolve;});
  this.pending.set(key,{promise,resolve:done});this.worker.postMessage({name,size:this.size,meta:this.meta[name]});return promise;
 }
 finish({name,size,frames,error}){
  const key=name+':'+size,done=this.pending.get(key)?.resolve;this.pending.delete(key);
  if(error){this.failures.add(key);this.onError();done?.(false);return;}
  if(size!==this.size){frames.forEach(f=>f.close());done?.(false);return;}
  const old=this.groups.get(name);if(old)this.drop(name);
  this.groups.set(name,{size,frames:new Map(this.meta[name].frames.map((f,i)=>[f,frames[i]]))});
  const cold=[...this.groups.keys()].filter(n=>!this.resident.has(n));
  if(cold.length>5)this.drop(cold.find(n=>n!==this.current&&n!==name));
  done?.(true);
 }
 drop(name){
  const group=this.groups.get(name);if(!group)return;
  this.release(name);group.frames.forEach(frame=>frame.close());this.groups.delete(name);
 }
 choose(pixels){
  this.size=pixels<=192?192:pixels<=256?256:512;
 }
 bitmap(name,frame){return this.groups.get(name)?.frames.get(frame);}
 hit(name,frame,u,v){
  if(u<0||v<0||u>=1||v>=1)return false;
  const meta=this.meta[name],index=meta.frames.indexOf(frame);if(index<0)return false;
  const bit=Math.floor(v*64)*64+Math.floor(u*64);
  return Boolean(this.mask[(meta.offset+index)*512+(bit>>3)]&(1<<(bit&7)));
 }
}
