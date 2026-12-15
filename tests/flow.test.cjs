'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const root=path.join(__dirname,'..'),{clips,sample,drawing,flowPose,tracks,stopClip}=require('../packages/core/motion.js');
const context={};vm.runInNewContext(fs.readFileSync(path.join(root,'assets/whale/pose-alignment.js'),'utf8'),context);const data=context.PetPoseAlignment;
const { Companion }=require('../packages/core/behavior.cjs');
test('interruptions begin on the actual displayed drawing, even between timeline slots',()=>{
 for(const action of ['stretch','curtsy','proud','pout','protest','sad','surprise','sorry','shock','dictionary','waiting','think','review','recheck','hum','meal-break','token-game','eat','sneak','wave','dance','tail-sway','sleep','curl']){
  const duration=clips[action].times.reduce((a,b)=>a+b,0);
  for(let at=0;at<duration;at+=5){
   let now=0;
   const brain=new Companion({now:()=>now});
   if(action==='sleep')brain.context({idleSeconds:200});
   else brain.play(action,'',5000,10);
   now=at;
   const visible=()=>{
    const state=brain.snapshot(),p=sample(state.action,now-state.started,false,state.recovery);
    const d=drawing(p,data.entries);
    return {atlas:p.atlas,frame:d.frame,x:d.x||0,y:d.y||0,angle:d.angle||0};
   };
   const before=visible();
   if(action==='sleep')brain.context({idleSeconds:0});
   else brain.interact('pet');
   assert.deepEqual(visible(),before,`${action} interrupted at ${at} ms`);
  }
 }
});
test('an unattended work action puts away its props before returning to idle',()=>{
 for(const action of ['think','dictionary','waiting','review','recheck']){
  let now=0;const brain=new Companion({now:()=>now});
  brain.play(action,'',5000,85);now=5000;
  const state=brain.tick();
  const p=sample(state.action,0,false,state.recovery);
  assert.equal(p.atlas,clips[action].atlas);assert.equal(p.frame,clips[action].frames.at(-1));
  now=state.until;assert.equal(brain.tick().action,'idle');
 }
});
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
 const gait=Array.from({length:clips.right.duration},(_,i)=>visible('right',600+i));
 assert.equal(new Set(gait).size,60,'a full stride needs thirty distinct leg positions per step');
 let held=0;
 for(let i=0;i<2*gait.length;i++){
  held=gait[i%gait.length]===gait[(i+gait.length-1)%gait.length]?held+1:1;
  assert.ok(held<=17,'also check the hold spanning the loop seam');
 }
 const wakeDuration=clips.wake.times.reduce((a,b)=>a+b,0);
 for(let t=0;t<wakeDuration;t+=5)assert.ok(![3,5].includes(visible('wake',t)),'wake must skip the hand-to-mouth yawn');
});

test('a 60 Hz display visits each walking pose once regardless of the starting refresh',()=>{
 for(const offset of [0,1.5,8.2,8.45,10.5,16]){
  let prev;
  for(let i=0;i<121;i++){
   const frame=drawing(sample('right',600+offset+i*1000/60),data.entries).frame;
   if(i)assert.equal(frame,(prev+1)%60,`offset ${offset} ms at refresh ${i}`);
   prev=frame;
  }
 }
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
  const odd=sample('stop-'+direction,0,false,stopClip(direction,600+500));
  const passing=drawing(sample(direction,600+500),data.entries);
  assert.ok((await cell(odd.atlas,drawing(odd,data.entries).frame,4)).equals(await cell('inbetween-walk',passing.frame,4,direction==='left')),'the last planted foot must not switch on odd routes');
 }
});
