'use strict';
// 整数窗口位移与画布余量共同表示真实路程，防止慢速行走丢失不足一像素的移动。
function advanceWalk(delta,distance,remainder=0){
 const total=Math.min(Math.abs(delta),Math.max(0,distance)+remainder);
 const step=Math.sign(delta)*Math.floor(total),rest=total-Math.abs(step);
 return {step,remainder:rest,offset:Math.sign(delta)*rest};
}

const {TURN_MS,clips}=require('./motion.js');
const STEP_MS=clips.right.duration/2;
// 新步态从一只脚经过另一只脚开始。两次承重交换相距约 68/512 个画布宽度。
const STEP_PX=40, RAMP_MS=80;
function destination(x,left,right,scale,random=Math.random){
 const options=new Set();
 for(const sign of [-1,1])for(let steps=1;steps<=4;steps++){
  const end=x+sign*Math.round(steps*STEP_PX*scale);
  if(end!==x&&end>=left&&end<=right)options.add(end);
 }
 return options.size?[...options][Math.floor(random()*options.size)]:null;
}
function planWalk(start,target,scale){
 const steps=Math.max(1,Math.round(Math.abs(target-start)/(STEP_PX*scale)));
 const gaitMs=steps*STEP_MS;
 return {start,target,gaitMs,duration:TURN_MS+gaitMs+RAMP_MS};
}
// 同一条时间曲线同时决定原生窗口的位置与迈步进度。积分首尾各 80ms 的
// 匀加减速段，最后一小段不再按“剩余距离”反复减速。
function walkAt(plan,elapsed){
 const {start,target,gaitMs,duration}=plan;
 const t=Math.min(duration,Math.max(TURN_MS,elapsed))-TURN_MS;
 const remaining=gaitMs+RAMP_MS-t;
 const phase=t<RAMP_MS?t*t/(2*RAMP_MS):remaining<RAMP_MS?gaitMs-remaining*remaining/(2*RAMP_MS):t-RAMP_MS/2;
 const rate=Math.min(1,t/RAMP_MS,remaining/RAMP_MS);
 const distance=Math.abs(target-start)*phase/gaitMs;
 const {step,offset}=advanceWalk(target-start,distance);
 return {x:start+step,offset,elapsed:phase,rate,done:elapsed>=duration};
}
module.exports={advanceWalk,planWalk,walkAt,destination};
