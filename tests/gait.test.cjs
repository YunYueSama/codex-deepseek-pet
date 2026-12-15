'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const sharp=require('sharp');
const {TURN_MS,clips,sample,drawing,stopClip}=require('../packages/core/motion.js');
const {planWalk,walkAt}=require('../packages/core/walk.cjs');
require('../assets/whale/pose-alignment.js');

// Follow the ink below the skirt in the shipped atlas, independent of frame IDs.
// A new bitmap can still have two frozen legs, or two shoes that slide together.
async function feet(name){
 const {columns,frames}=require('../assets/whale/v4/manifest.v4.json').atlases[name];
 const {data,info}=await sharp(path.join(__dirname,'../assets/whale/v4',name+'-512.webp')).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
 const traces=new Map();
 for(const [index,id] of frames.entries()){
  const edges=[];
  for(let y=419;y<485;y++){
   const start=(Math.floor(index/columns)*512+y)*info.width+(index%columns)*512;
   let left=512,right=-1;
   for(let x=145;x<366;x++)if(data[start+x]>=128){left=Math.min(left,x);right=x;}
   if(right>=left)edges.push([left,right,y]);
  }
  traces.set(id,edges);
 }
 return pose=>{
  const ink=drawing(pose,PetPoseAlignment.entries);
  const {angle,x,y}=ink,dx=Math.cos(angle),dy=Math.sin(angle),sign=pose.flip?-1:1;
  let lo=Infinity,hi=-Infinity,toe=-Infinity,heel=Infinity;
  for(const [a,b,row]of traces.get(ink.frame)){
   for(const col of [a,b]){
    const px=sign*((x-.5)*300+(col*dx-row*dy)*300/512);
    const py=y*300+(col*dy+row*dx)*300/512+pose.y/2;
    lo=Math.min(lo,px);hi=Math.max(hi,px);
    if(py>=274){toe=Math.max(toe,px);heel=Math.min(heel,px);}
   }
  }
  return {lo,hi,contact:(heel+toe)/2};
 };
}

const read=feet(clips.right.atlas);
test('the shoe silhouettes advance without popping or freezing at the stride seam',async()=>{
 const measure=await read;
 for(const dir of ['left','right']){
  let jump=0,at=0,still=0,held=0,previous;
  for(let t=0;t<2*clips.right.duration;t+=1000/60){
   const current=measure(sample(dir,TURN_MS+t));
   if(previous){
    const delta=Math.max(Math.abs(current.lo-previous.lo),Math.abs(current.hi-previous.hi));
    if(delta>jump){jump=delta;at=t;}
    still=delta<.35?still+1:0;held=Math.max(held,still);
   }
   previous=current;
  }
  assert.ok(jump<5,`${dir} shoe jumped ${jump.toFixed(1)} px in one refresh at ${Math.round(at)} ms`);
  assert.ok(held<=2,`${dir} legs stayed together for ${held} refreshes`);
 }
});
test('the planted sole stays on the same desktop point while the other foot swings past it',async()=>{
 const measure=await read;
 for(const dir of ['left','right']){
  const plan=planWalk(0,dir==='right'?240:-240,1);
  for(let step=1;step<=5;step++){
   const ground=[];
   for(let t=0;t<plan.duration;t+=1000/60){
    const pos=walkAt(plan,t);
    if(Math.abs(pos.elapsed-step*500)>135)continue;
    const {contact}=measure(sample(dir,TURN_MS+pos.elapsed));
    assert.ok(Number.isFinite(contact),'one shoe must always touch the floor');
    ground.push(pos.x+pos.offset+contact);
   }
   const drift=Math.max(...ground)-Math.min(...ground);
   assert.ok(drift<1.5,`${dir} step ${step} slides ${drift.toFixed(1)} px on the floor`);
  }
 }
});
test('the shoes close up smoothly through the turn into walking and both stopping poses',async()=>{
 const walking=await read;
 for(const dir of ['left','right']){
  const turn=await feet(clips['stop-'+dir].atlas);
  const runs=[t=>sample(dir,TURN_MS+t)];
  for(const gait of [500,1000]){
   const stop=stopClip(dir,TURN_MS+gait);
   runs.push(t=>t<=0?sample(dir,TURN_MS+gait+t):sample('stop-'+dir,t,false,stop));
  }
  for(const [i,play] of runs.entries()){
   let last;
   for(let tick=i?-2:-12;tick<=(i?9:2);tick++){
    const pose=play(tick*1000/60);
    const current=pose.walking?walking(pose):turn(pose);
    if(last){
     const jump=Math.max(Math.abs(last.lo-current.lo),Math.abs(last.hi-current.hi));
     assert.ok(jump<7,`${dir} ${i?'stop '+i:'start'} shoe jumped ${jump.toFixed(1)} px at tick ${tick}`);
    }
    last=current;
   }
  }
 }
});
