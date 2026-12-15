'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{advanceWalk,destination,planWalk,walkAt}=require('../packages/core/walk.cjs');
test('fractional walking preserves distance at tiny scales in both directions',()=>{
 for(const direction of [-1,1])for(const scale of [.01,.25,1]){
  let x=0,remainder=0;
  for(let i=1;i<=600;i++){
   const result=advanceWalk(direction*1000,55*scale/60,remainder);x+=result.step;remainder=result.remainder;
   assert.ok(Number.isInteger(x));assert.ok(remainder>=0&&remainder<1);
   assert.ok(Math.abs(x+result.offset-direction*i*55*scale/60)<1e-8);
  }
 }
});
test('walking never overshoots its final native pixel',()=>{
 assert.deepEqual(advanceWalk(-1,9,.8),{step:-1,remainder:0,offset:-0});
 assert.deepEqual(advanceWalk(0,9,.8),{step:0,remainder:0,offset:0});
});

const {TURN_MS,clips,sample,drawing}=require('../packages/core/motion.js');
const {Companion}=require('../packages/core/behavior.cjs');
require('../assets/whale/pose-alignment.js');
test('short and long routes keep the same cadence, start still and stop on a passing foot',()=>{
 for(const direction of [-1,1])for(const scale of [.01,.25,.42,1])for(const distance of [1,2,3,4]){
  const start=-400,end=start+direction*Math.max(1,Math.round(40*scale*distance));
  const route=planWalk(start,end,scale);
  let previous=start,phase=0;
  for(let t=0;t<route.duration;t+=7){
   const p=walkAt(route,t),x=p.x+p.offset;
   assert.ok(Number.isInteger(p.x)&&Math.abs(p.offset)<1);
   assert.ok((x-previous)*direction>=0&&(end-x)*direction>=0);
   if(t<=TURN_MS)assert.equal(x,start);
   if(t>TURN_MS+90&&t<route.duration-80)assert.ok(Math.abs(p.elapsed-phase-7)<.001,'steady cadence');
   previous=x;phase=p.elapsed;
  }
  const last=walkAt(route,route.duration+500);
  assert.equal(last.x,end);assert.equal(Math.abs(last.offset),0);
  assert.equal(last.elapsed%(clips.right.duration/2),0);
  if(scale>=.25)assert.equal(last.elapsed,500*distance);
 }
});
test('automatic wandering only picks complete steps with space to land',()=>{
 assert.equal(destination(0,0,350,1,()=>.999),320);
 assert.equal(destination(0,-350,0,1,()=>.999),-320);
 assert.equal(destination(10,0,20,1),null);
 for(const random of [0,.25,.5,.999]){
  assert.equal(destination(10,0,50,1,()=>random),50);
  const end=destination(110,60,220,.5,()=>random);
  assert.ok(end>=60&&end<=220&&end!==110);
  assert.equal(Math.abs(end-110)%20,0);
 }
});
// An interruption exactly on a passing foot uses the identical pose stored
// in the turn atlas. Compare the visible side and ink across that hand-off.
async function pixels(pose,frame){
 const sharp=require('sharp');
 const {columns,frames}=require('../assets/whale/v4/manifest.v4.json').atlases[pose.atlas];
 const index=frames.indexOf(frame);
 const image=sharp(require('node:path').join(__dirname,'../assets/whale/v4',pose.atlas+'-512.webp'))
  .extract({left:index%columns*512,top:Math.floor(index/columns)*512,width:512,height:512});
 const raw=await image.ensureAlpha().raw().toBuffer();
 // WebP can freely replace RGB under fully transparent pixels.
 for(let i=0;i<raw.length;i+=4)if(raw[i+3]===0)raw[i]=raw[i+1]=raw[i+2]=0;
 return pose.flip?sharp(raw,{raw:{width:512,height:512,channels:4}}).flop().raw().toBuffer():raw;
}
test('interrupting a turn or step keeps its actual drawing, then honours the queued interaction',async()=>{
 for(const direction of ['left','right'])for(const at of [70,285,469,582,600,669,753,955,1099,1100,1101,1324,1600]){
  let now=0;const brain=new Companion({now:()=>now});
  brain.play(direction,'',30000,1);now=at;
  const p=sample(direction,at);
  brain.stopWalking(at);brain.interact('feed');
  const state=brain.snapshot(),q=sample(state.action,0,false,state.recovery);
  assert.equal(state.action,'stop-'+direction);
  const before=drawing(p,PetPoseAlignment.entries),after=drawing(q,PetPoseAlignment.entries);
  assert.ok(before.x===after.x&&before.y===after.y&&before.angle===after.angle,'unchanged placement');
  if(q.atlas===p.atlas){
   assert.equal(q.flip,p.flip);
   assert.equal(after.frame,before.frame);
  }else{
   const from=await pixels(p,before.frame),to=await pixels(q,after.frame);
   assert.ok(from.equals(to),`${direction} changes its stance when interrupted at ${at} ms`);
  }
  now=state.until;
  assert.equal(brain.tick().action,'eat');
 }
});
