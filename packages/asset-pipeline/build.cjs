'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const { clips, atlasNames, tracks, flowPose, sample, drawing } = require('../../packages/core/motion.js');
const gallery = require('../core/gallery.js');
const root = path.resolve(__dirname, '../..'), dir = path.join(root,'assets/whale'), out = path.join(dir,'v4');
const sizes = [192,256,512];
function original(atlas, frame) {
  if(atlas==='legacy')return [frame >= 16 ? 'expressions' : 'actions', frame % 16];
  // Timeline slots between two drawings use the same originals as the runtime.
  // Do not pack a full decoded bitmap for each offline fallback slot.
  return [atlas,flowPose({atlas,frame}).frame];
}
function metrics(data, size) {
  const mask=Buffer.alloc(512);
  let samples=0,sum=0,squares=0,foot=-1,mass=0,moment=0;
  const lum=i=>(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)*data[i+3]/255;
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const i=(y*size+x)*4;if(data[i+3]<64)continue;
    mass++;moment+=x;foot=y;
    const center=lum(i),neighbors=[lum(i-4),lum(i+4),lum(i-size*4),lum(i+size*4)];
    if(Math.max(...neighbors)-Math.min(...neighbors)<18)continue;
    const lap=neighbors.reduce((a,b)=>a+b,0)-4*center;samples++;sum+=lap;squares+=lap*lap;
  }
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=(Math.floor((y+.5)*size/64)*size+Math.floor((x+.5)*size/64))*4;
    const bit=y*64+x;if(data[i+3]>40)mask[bit>>3]|=1<<(bit&7);
  }
  if(!mass||!samples)throw Error('空角色帧');
  return {mask,quality:{sharpness:Math.round(squares/samples-(sum/samples)**2),foot,centerX:Math.round(moment/mass)}};
}
async function buildGallery(manifest){
  require('../../assets/whale/pose-alignment.js');
  const size=192,parts=[];
  for(const [index,[command,,time,action=command]] of gallery.entries()){
    const pose=sample(action,time),{frame}=drawing(pose,globalThis.PetPoseAlignment.entries);
    const {columns,frames}=manifest.atlases[pose.atlas],i=frames.indexOf(frame);
    if(i<0)throw Error('Missing gallery pose: '+command);
    const input=await sharp(path.join(out,pose.atlas+'-192.webp'))
      .extract({left:i%columns*size,top:Math.floor(i/columns)*size,width:size,height:size}).png().toBuffer();
    parts.push({input,left:index*size,top:0});
  }
  await sharp({create:{width:size*parts.length,height:size,channels:4,background:'#00000000'}})
    .composite(parts).webp({lossless:true}).toFile(path.join(out,'gallery.webp'));
}
async function build(){
  await fs.mkdir(out,{recursive:true});
  const manifest={version:4,cellSizes:sizes,hitmaskResolution:64,atlases:{},clips:{}};
  const report={},masks=[];
  for(const atlas of atlasNames()){
    const ids=new Set();
    for(const c of Object.values(clips))for(const f of c.frames){const [a,id]=original(c.atlas,f);if(a===atlas)ids.add(id);}
    if(atlas==='work-think'){ids.add(6);ids.add(7);}
    if(atlas==='work-feedback')ids.add(3);
    if(atlas==='idle-front'){ids.add(1);ids.add(2);}
    const track=tracks[atlas];
    if(track?.otherFoot!==undefined)ids.add(track.otherFoot);
    if(track)for(const index of track.anchors)ids.add(track.slots[index % track.slots.length]);
    const frames=[...ids].sort((a,b)=>a-b);
    const columns= atlas==='idle-front'?2:['motion-extra','motion-basic'].includes(atlas)?8:4;
    const file=path.join(dir,atlas+'.png'),sourceSize=(await sharp(file).metadata()).width/columns;
    const meta=manifest.atlases[atlas]={frames,columns:Math.min(4,frames.length),offset:masks.length};
    report[atlas]=[];
    const tiles=[];
    for(const f of frames){
      const tile=await sharp(file).extract({left:f%columns*sourceSize,top:Math.floor(f/columns)*sourceSize,width:sourceSize,height:sourceSize}).resize(512,512).ensureAlpha().raw().toBuffer();
      const {mask,quality}=metrics(tile,512);masks.push(mask);report[atlas].push({frame:f,...quality});
      tiles.push(await sharp(tile,{raw:{width:512,height:512,channels:4}}).png().toBuffer());
    }
    const ranks=report[atlas].map(f=>f.sharpness).sort((a,b)=>a-b),threshold=.72*ranks[Math.floor(ranks.length/2)];
    for(const frame of report[atlas])if(frame.sharpness<threshold)frame.review='锐度低于组内中位数的 72%';
    for(const size of sizes){
      const parts=await Promise.all(tiles.map(async(t,i)=>({input:await sharp(t).resize(size,size).png().toBuffer(),left:i%meta.columns*size,top:Math.floor(i/meta.columns)*size})));
      await sharp({create:{width:meta.columns*size,height:Math.ceil(frames.length/meta.columns)*size,channels:4,background:'#00000000'}}).composite(parts).webp({lossless:true,effort:2}).toFile(path.join(out,atlas+'-'+size+'.webp'));
    }
  }
  for(const [id,c] of Object.entries(clips)){
    manifest.clips[id]={frames:c.frames.map(f=>original(c.atlas,f)),times:c.times,loop:c.loop,hold:c.hold,stages:c.stages||[]};
  }
  await buildGallery(manifest);
  await fs.writeFile(path.join(out,'hitmasks.bin'),Buffer.concat(masks));
  await fs.writeFile(path.join(out,'manifest.v4.json'),JSON.stringify(manifest));
  await fs.mkdir(path.join(root,'artifacts'),{recursive:true});
  await fs.writeFile(path.join(root,'artifacts/art-quality-v4.json'),JSON.stringify(report,null,2));
  console.log(masks.length+' frames, '+masks.length*512+' mask bytes');
}
build().catch(e=>{console.error(e);process.exitCode=1;});
