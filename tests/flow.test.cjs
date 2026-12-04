'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const root=path.join(__dirname,'..'),{clips,sample,drawing,flowPose,tracks}=require('../packages/core/motion.js');
const context={};vm.runInNewContext(fs.readFileSync(path.join(root,'assets/whale/pose-alignment.js'),'utf8'),context);const data=context.PetPoseAlignment;
test('motion fields match the current original drawings and every supported frame boundary',()=>{
 for(const [atlas,hash]of Object.entries(data.sourceHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/whale',atlas+'.png'))).digest('hex'),hash,`${atlas}: regenerate motion fields after redrawing`);
 for(const name of ['right','wave','eat','hum','sleep','wake']){
  const c=clips[name];let elapsed=name==='right'?600:0;
  for(let i=0;i<c.frames.length;i++){
   const p=sample(name,elapsed+c.times[i]*.25),next=c.frames[i+1]??(c.loop?c.frames[0]:c.frames[i]);
   if(next===c.frames[i]){assert.equal(p.nextFrame,undefined);assert.equal(p.frameMix,undefined);}
   else{assert.equal(p.nextFrame,next);assert.ok(Math.abs(p.frameMix-.25)<1e-8);const gpu=flowPose(p);assert.ok(Array.isArray(data.entries[`${c.atlas}:${gpu.frame}:${gpu.nextFrame}`]));}
   elapsed+=c.times[i];
  }
  assert.equal(sample(name,800,true).frameMix,undefined);
 }
});
test('feeding and turning interpolate original poses through fallback frame boundaries',()=>{
 for(const [action,atlas,duration] of [['eat','dense-eat',1689],['right','motion-turn',600]]){
  const {anchors,slots}=tracks[atlas],keys=anchors.map(i=>slots[i]);
  let previous=0;
  for(let ms=0;ms<duration;ms+=5){
   const p=flowPose(sample(action,ms));
   assert.equal(p.atlas,atlas);
   if(p.nextFrame===undefined)continue;
   const start=keys.indexOf(p.frame);
   assert.ok(start>=0&&p.nextFrame===keys[start+1]);
   const phase=start+p.frameMix;
   // No transition should finish in less than two 60 Hz refreshes.
   assert.ok(phase>=previous&&phase-previous<=5/(2000/60)+1e-8,'continuous progress between original drawings');
   previous=phase;
  }
 }
});

test('walking presents both swing phases and waking never flashes the skipped yawn',()=>{
 const visible=(action,ms)=>drawing(sample(action,ms),data.entries).frame;
 const gait=Array.from({length:960},(_,i)=>visible('right',600+i));
 assert.equal(new Set(gait).size,16,'a full stride should show sixteen distinct source poses');
 let held=0;
 for(let i=0;i<2*gait.length;i++){
  held=gait[i%960]===gait[(i+959)%960]?held+1:1;
  assert.ok(held<=61,'also check the hold spanning the loop seam');
 }
 const wakeDuration=clips.wake.times.reduce((a,b)=>a+b,0);
 for(let t=0;t<wakeDuration;t+=5)assert.ok(![3,5].includes(visible('wake',t)),'wake must skip the hand-to-mouth yawn');
});

test('both turns share the exact idle drawing and the first walking drawing at their seams',async()=>{
 const sharp=require('sharp');
 const cell=(name,frame,columns,mirror=false)=>{
  const tile=sharp(path.join(root,'assets/whale',name+'.png')).extract({left:frame%columns*512,top:Math.floor(frame/columns)*512,width:512,height:512});
  return tile.raw().toBuffer().then(bytes=>mirror?sharp(bytes,{raw:{width:512,height:512,channels:4}}).flop().raw().toBuffer():bytes);
 };
 const neutral=await cell('idle-front',0,2);
 for(const direction of ['right','left']){
  const p=sample(direction,0),stop=sample('stop-'+direction,0);
  assert.equal(p.flip,false);
  assert.ok((await cell(p.atlas,p.frame,4)).equals(neutral),'turn must begin with the visible idle pose');
  assert.ok((await cell(stop.atlas,stop.frame,4)).equals(await cell('inbetween-walk',0,4,direction==='left')),'turn must meet the actual gait');
 }
});
