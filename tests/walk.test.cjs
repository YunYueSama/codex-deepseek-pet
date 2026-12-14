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
  if(scale>=.25)assert.equal(last.elapsed,480*distance);
 }
});
test('automatic wandering only picks complete steps with space to land',()=>{
 assert.equal(destination(10,0,20,1),null);
 for(const random of [0,.25,.5,.999]){
  assert.equal(destination(10,0,50,1,()=>random),50);
  const end=destination(110,60,220,.5,()=>random);
  assert.ok(end>=60&&end<=220&&end!==110);
  assert.equal(Math.abs(end-110)%20,0);
 }
});
test('interrupting a turn or step keeps its actual drawing, then honours the queued interaction',()=>{
 for(const direction of ['left','right'])for(const at of [70,285,469,582,669,753,955,1100,1324]){
  let now=0;const brain=new Companion({now:()=>now});
  brain.play(direction,'',30000,1);now=at;
  const p=sample(direction,at);
  brain.stopWalking(at);brain.interact('feed');
  const state=brain.snapshot(),q=sample(state.action,0,false,state.recovery);
  assert.equal(state.action,'stop-'+direction);assert.equal(q.atlas,p.atlas);
  assert.deepEqual(drawing(q,PetPoseAlignment.entries),drawing(p,PetPoseAlignment.entries));
  now=state.until;
  assert.equal(brain.tick().action,'eat');
 }
});
