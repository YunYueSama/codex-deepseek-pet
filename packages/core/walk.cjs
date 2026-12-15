'use strict';
// 整数窗口位移与画布余量共同表示真实路程，防止慢速行走丢失不足一像素的移动。
function advanceWalk(delta,distance,remainder=0){
 const total=Math.min(Math.abs(delta),Math.max(0,distance)+remainder);
 const step=Math.sign(delta)*Math.floor(total),rest=total-Math.abs(step);
 return {step,remainder:rest,offset:Math.sign(delta)*rest};
}

const {TURN_MS,STEP_PX,clips,walkPosition}=require('./motion.js');
const STEP_MS=clips.right.duration/2;
// 新步态从一只脚经过另一只脚开始。两次承重交换相距约 68/512 个画布宽度。
const RAMP_MS=80;
function destination(x,left,right,scale,random=Math.random){
 // Prefer a few complete steps over a turn followed immediately by a stop.
 const options=[],weights=[1,3,5,5,4,3,2,1];
 for(const sign of [-1,1])for(let steps=1;steps<=weights.length;steps++){
  const end=x+sign*Math.round(steps*STEP_PX*scale);
  if(end!==x&&end>=left&&end<=right)options.push(...Array(weights[steps-1]).fill(end));
 }
 return options.length?options[Math.floor(random()*options.length)]:null;
}
function planWalk(start,target,scale){
 const steps=Math.max(1,Math.round(Math.abs(target-start)/(STEP_PX*scale)));
 const gaitMs=steps*STEP_MS;
 return {start,target,gaitMs,duration:TURN_MS+gaitMs+RAMP_MS};
}
function walkAt(plan,elapsed){
 const pos=walkPosition(plan,elapsed);
 const {step,offset}=advanceWalk(plan.target-plan.start,Math.abs(pos.travel));
 return {x:plan.start+step,offset,elapsed:pos.elapsed,done:elapsed>=plan.duration};
}
module.exports={advanceWalk,planWalk,walkAt,destination};
