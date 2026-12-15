/* 动画采样与渲染时间解耦：掉帧时按时间定位，不堆积定时器；同一函数用于预览与测试。 */
(function(root,factory){const value=factory();if(typeof module==='object')module.exports=value;else root.PetMotion=value;})(globalThis,function(){
 'use strict';
 const seq=(start,count=8)=>Array.from({length:count},(_,i)=>start+i);
 const TURN_MS=600,STEP_PX=40;
 function clip(atlas,frames,ms,loop=false,hold=false){
  const times=Array.isArray(ms)?ms:frames.map(()=>ms);
  return {atlas,frames,times,duration:times.reduce((sum,value)=>sum+value,0),loop,hold};
 }
 // Arm and skirt source drawings. The build draws both feet at every gait sample.
 const run=(sheet,...indices)=>indices.map(index=>[sheet,index]);
 const stride=[
  ...run('transfer',9,10,11,12),...run('rolling',8,9,10,11,12,13,14,15),...run('transfer',0,1),
  ...run('transfer',2,3,4,5,6,7),...run('rolling',0,1,2,3,4,5,6,7)
 ];
 // Fractional boundaries keep all 60 poses equally spaced, even when a
 // refresh lands close to the midpoint of two drawings.
 const gaitFrames=seq(0,60);
 const gaitTimes=gaitFrames.map(i=>(i+1)*1000/60-i*1000/60);
 const react=(frames,times)=>clip('reactions',frames,times);
 const clips={
  idle:clip('idle-front',[0],1000,true),
  right:clip('inbetween-walk',gaitFrames,gaitTimes,true),
  'stop-right':clip('motion-turn',seq(0,9).reverse(),[48,48,48,48,48,48,48,42,42]),
  'stop-left':clip('motion-turn-left',seq(0,9).reverse(),[48,48,48,48,48,48,48,42,42]),
  drag:clip('inbetween-jump',[13],100,false,true),
  fall:clip('inbetween-jump',[19],100,false,true),
  shift:clip('dense-idle',[0,3,6,8,6,3,0],[95,95,110,145,115,95,80]),
  settle:clip('dense-idle',[0,3,6,3,0],[110,135,165,105,95]),
  breathe:clip('idle-front',[0],1100),
  stretch:clip('relax',seq(0,8),[65,130,105,350,135,110,165,90]),
  curtsy:clip('relax',[0,8,9,10,11,12,13,14,15,0],[60,95,150,100,120,100,210,120,145,75]),
  hungry:clip('actions',[0,6,6,0],240),
  'story-recover':clip('idle-front',[0],100),
  review:clip('work-feedback',[12,11,8,9,8],[110,150,265,300,220],false,true),
  proud:react([0,1,2,3,3,2,1,0],[65,120,105,290,150,100,110,70]),
  protest:react([0,5,6,7,6,5,0],[65,110,90,210,100,110,70]),
  sad:react([0,12,13,14,14,13,12,0],[65,125,170,260,180,145,125,75]),
  surprise:react([0,8,9,10,11,11,10,9,8,0],[55,75,85,95,180,140,95,110,100,65]),
  peek:clip('legacy',[16,17,17,18,19,0],[180,220,350,180,220,180]),
  shock:react([0,8,9,10,10,9,8,0],[55,70,70,160,135,100,120,80]),
  pout:react([0,4,5,6,7,7,6,5,4,0],[60,90,100,95,220,170,115,100,85,60]),
  sorry:react([0,12,13,14,15,15,14,13,12,0],[60,75,110,115,220,140,110,100,80,55]),
 };
 clips.left=clips.right;
 // 每个阶段同时定义姿势与停留时间；不再把两个批次按奇偶机械交错。
 const odds=(start,count)=>seq(start,count).map(i=>i*2+1);
 function timeline(atlas,stages,hold=false){
  const c=clip(atlas,[],[],false,hold);c.stages=[];let at=0;
  for(const [name,frames,ms]of stages){const times=Array.isArray(ms)?ms:frames.map(()=>ms);if(times.length!==frames.length)throw Error('动作阶段时长不匹配');
   c.stages.push({name,start:at,end:at+times.reduce((a,b)=>a+b,0)});at=c.stages.at(-1).end;c.frames.push(...frames);c.times.push(...times);
  }
  c.duration=at;return c;
 }
 clips.wave=timeline('dense-wave',[
  ['raise',[1,3,5,7],[80,70,65,65]],['greet',[9,11,13,15,17,19],[70,65,65,65,65,70]],['lower',[21,23,25,27,29,31],[65,65,70,75,80,100]]]);
 clips.happy=clips.wave;
 clips.eat=timeline('dense-eat',[
  ['reach',seq(0,6),42],['lift',seq(6,8),48],['taste',seq(14,9),65],['put-away',seq(23,9),52]]);
 clips.satisfied=clip('dense-eat',[31,28,25,27,29,31],[100,100,140,110,100,120]);
 clips.sneak=timeline('dense-sneak',[
  ['reach',seq(0,10),50],['eat',seq(10,16),50],['recover',seq(26,6),55]]);
 clips.dance=timeline('dense-dance',[
  ['prepare',[1,3,5],80],['sway',odds(3,10),85],['recover',[27,29,31],[90,100,140]]]);
 clips.sleep=timeline('inbetween-sleep',[
  ['yawn',[1,3,5,7],[130,155,195,135]],['sit',[9,11,13],[125,135,165]],
  ['close-eyes',[15],145],['lie-down',[17,19,21,23,25,27,29],[130,115,110,110,110,115,140]],['settle',[31],395]],true);
 clips.curl=clips.sleep;
 // 起身使用明确方向，不倒放打哈欠，也不在已经闭眼后插回睁眼姿势。
 clips.wake=timeline('inbetween-sleep',[
  ['push-up',[31,29,27,25,23,21,19,17],[80,85,90,90,90,95,95,100]],
  ['rise',[15,13,11,9,7,1],[100,105,110,130,135,150]]]);
 // 起跳、收腿、伸腿与触地各自有独立原画。落地和拖拽也复用同一组姿势。
 clips.jump=timeline('inbetween-jump',[
  ['prepare',[0,1,3,34],[65,85,45,45]],
  ['airborne',[5,35,7,36,9,11,13,15,17,19],[40,40,40,40,50,65,65,50,45,45]],
  ['land',[21,23],[65,70]],['recover',[25,45,27,46,29,47,31],[40,40,40,40,40,40,100]]]);
 clips.land=timeline('inbetween-jump',[
  ['compress',[21,23],[75,85]],['recover',[25,45,27,46,29,47,31],[40,40,42.5,42.5,50,50,180]]]);
 const air=clips.jump.stages.find(s=>s.name==='airborne');
 // 小剧情只取同批补绘画面，并按道具/表情阶段重排，剔除跨侧尾巴姿势。
 clips.hum=timeline('story-hum',[
  ['prepare',seq(0,7),70],['hum',seq(7,13),85],
  ['notice',seq(20,4),75],['recover',seq(24,8),75]]);
 clips['meal-break']=timeline('story-meal',[
  ['prepare',seq(0,8),75],['meal',seq(8,16),90],['recover',seq(24,8),75]]);
 clips['token-game']=timeline('story-token',[
  ['prepare',seq(0,12),80],['puzzle',seq(12,12),85],['recover',seq(24,8),75]]);
 clips['tail-sway']=timeline('story-tail',[
  ['out',odds(0,8),70],['return',odds(8,8),80]]);
 clips.think=clip('work-think',[0,1,2,3,4,5],[100,110,140,300,95,220],false,true);
 clips.dictionary=clip('work-feedback',[12,0,1,2],[80,140,160,240],false,true);
 clips.waiting=clip('work-feedback',[12,4,5,6,7],[90,210,240,380,220],false,true);
 clips.understood=clip('work-feedback',[12,8,9,10,11,12],[90,130,180,380,180,100]);
 clips.recheck=clip('work-feedback',[12,8,9,8],[95,180,280,260],false,true);
 // 不等长的间隔避免像节拍器一样眨眼；一次闭合/张开约 200ms。
 function blinkAt(elapsed){
  const intervals=[5200,7100,4300,8600,6100],period=intervals.reduce((a,b)=>a+b,0);
  let t=Math.max(0,elapsed)%period;
  for(const span of intervals){if(t<span){const b=t-(span-200);return b<0?0:b<65?b/65:b<105?1:Math.max(0,1-(b-105)/95);}t-=span;}
  return 0;
 }
 // 保留被打断时相邻两张画之间的进度。回撤先走完当前这一小段，
 // 否则仅复制时间格编号会在松手时闪回上一张画。
 const workEnd={think:[6,7,0],dictionary:[3,0,12],waiting:[5,4,12],recheck:[11,12],review:[11,12]};
 const gestures=new Set(['hum','meal-break','token-game','eat','sneak','satisfied','wave','happy','dance','tail-sway','shift','settle','stretch','curtsy','understood','proud','protest','sad','surprise','shock','pout','sorry']);
 function recoveryClip(action,elapsed){
  const c=clips[action],sleeping=action==='sleep'||action==='curl';
  if(!sleeping&&!workEnd[action]&&!gestures.has(action))return null;
  if(!c.hold&&elapsed>=c.duration)return null;
  const pose=sample(action,elapsed),i=pose.index;
  let frames,times,reverse=true;
  if(sleeping&&pose.frame>=7){
   // 只从已经坐下或躺下的高度起身，不补播尚未发生的入睡动作。
   const start=clips.wake.frames.indexOf(pose.frame);
   frames=clips.wake.frames.slice(start);times=clips.wake.times.slice(start);
  }else if(workEnd[action]&&i===c.frames.length-1){
   frames=[pose.frame,...workEnd[action]];times=frames.map(()=>110);
  }else{
   reverse=sleeping||!!workEnd[action]||(action!=='satisfied'&&i<c.frames.length/2);
   frames=reverse?c.frames.slice(0,i+1).reverse():c.frames.slice(i);
   times=reverse?c.times.slice(0,i+1).reverse():c.times.slice(i);
   times=times.map(ms=>Math.min(ms,85));
  }
  // 收势末张已经是下一段的起始站姿，仅保留一帧交接，
  // 避免把原片尾停顿和下一段的起势停顿连续播放两次。
  times[times.length-1]=Math.min(times.at(-1),17);
  let lead;
  if(pose.nextFrame!==undefined){
   lead={nextFrame:pose.nextFrame,mix:pose.frameMix,reverse};
   if(reverse){
    frames.unshift(pose.frame);times.unshift(Math.max(1,Math.min(95,c.times[i])*pose.frameMix));
   }else times[0]*=1-pose.frameMix;
  }
  return {...clip(c.atlas,frames,times),lead};
 }
 // 收步中途收到交互时，先从当前转角或步态回到最近的并脚姿势。
 function stopClip(direction,elapsed){
  const c=clips['stop-'+direction];
  if(elapsed<TURN_MS){
   const partial=Math.max(0,elapsed);
   return {...c,turnFrom:partial,duration:Math.max(1,partial*c.duration/TURN_MS)};
  }
  const gait=elapsed-TURN_MS,step=clips.right.duration/2;
  const to=Math.round(gait/step)*step,settle=Math.abs(to-gait)*.75;
  return {...c,gait,to,settle,duration:c.duration+settle};
 }
 // Native bounds and the canvas must use the same easing curve. During
 // the turn the window is stationary. Then speed ramps up and down linearly.
 function walkPosition({start,target,gaitMs,duration},elapsed){
  const ramp=duration-TURN_MS-gaitMs;
  const t=Math.min(duration,Math.max(TURN_MS,elapsed))-TURN_MS;
  const remaining=gaitMs+ramp-t;
  const phase=t<ramp?t*t/(2*ramp):remaining<ramp?gaitMs-remaining*remaining/(2*ramp):t-ramp/2;
  return {elapsed:phase,travel:(target-start)*phase/gaitMs};
 }
 function sample(action,elapsed,reduced=false,recovery=null){
  const walking=action==='left'||action==='right';
  const stopping=action==='stop-left'||action==='stop-right';
  const c=(recovery&&(action==='story-recover'||action==='wake'||stopping)?recovery:clips[action])||clips.idle;
  if(stopping&&!reduced){
   if(elapsed>=c.duration)return sample('idle',elapsed-c.duration);
   const direction=action.slice(5);
   if(c.turnFrom!==undefined)return sample(direction,c.turnFrom*(1-Math.max(0,elapsed)/c.duration));
   if(elapsed<c.settle){
    const phase=c.gait+(c.to-c.gait)*Math.max(0,elapsed)/c.settle;
    return {...sample(direction,TURN_MS+phase),walking:false};
   }
   elapsed-=c.settle||0;
  }
  if(walking&&!reduced&&elapsed<TURN_MS){
   const slots=tracks['motion-turn'].slots;
   const step=Math.max(0,elapsed)*(slots.length-1)/TURN_MS,index=Math.floor(step);
   return {...sample('idle',0,true),atlas:action==='left'?'motion-turn-left':'motion-turn',columns:4,frame:slots[index],nextFrame:slots[index+1],frameMix:step-index};
  }
  if(walking&&!reduced)elapsed=Math.max(0,elapsed-TURN_MS);
  const duration=stopping?clips[action].duration:c.duration;
  let t=Math.max(0,Number.isFinite(elapsed)?elapsed:0);
  if(!c.loop&&!c.hold&&t>=duration)return sample('idle',t-duration,reduced);
  if(reduced)t=0;else if(c.loop)t%=duration;else t=Math.min(t,duration-1);
  let index=0,start=0;
  while(index<c.times.length-1&&t>=start+c.times[index])start+=c.times[index++];
  t-=start;
  const rawAtlas=c.atlas,rawFrame=c.frames[index],rawNext=c.frames[index+1]??(c.loop?c.frames[0]:rawFrame);
  let atlas=rawAtlas,frame=rawFrame,nextAtlas=rawAtlas,nextFrame=rawNext;
  if(rawAtlas==='legacy'){
   atlas=rawFrame>=16?'expressions':'actions';frame=rawFrame%16;
   nextAtlas=rawNext>=16?'expressions':'actions';nextFrame=rawNext%16;
  }
  let flow=!reduced&&nextAtlas===atlas&&nextFrame!==frame?{nextFrame,frameMix:t/c.times[index]}:{};
  if(!reduced&&index===0&&c.lead){
   const {nextFrame,mix,reverse}=c.lead;
   flow={nextFrame,frameMix:mix+((reverse?0:1)-mix)*t/c.times[0]};
  }
  const phase=elapsed/1000;
  // 逐帧肢体是主要运动；小幅呼吸和重心曲线提供帧间连续性，脚底保持锚定。
  // 静止待机保持原尺寸，避免每帧微缩放使细线在相邻像素间变软；呼吸仍有专用动作。
  const spring=reduced?0:Math.exp(-phase*5)*Math.cos(phase*22);
  const squash=action==='land'?.024*spring:0;
  const jumpPhase=Math.max(0,Math.min(1,(elapsed-air.start)/(air.end-air.start)));
  const breath=!reduced&&action==='breathe'?Math.sin(Math.PI*Math.min(1,Math.max(0,elapsed/duration)))**2:0;
  return {atlas,frame,...flow,...(stopping&&c.to%clips.right.duration>0?{otherFoot:true}:{}),columns:atlas==='idle-front'?2:['motion-basic','motion-extra'].includes(atlas)?8:4,flip:action==='left',walking,blink:!reduced&&atlas==='idle-front'?blinkAt(elapsed):0,
   x:0,y:reduced?0:action==='jump'?(jumpPhase>0&&jumpPhase<1?-Math.sin(jumpPhase*Math.PI)*42:0):breath?-1.2*breath:0,
   scaleX:1+squash,scaleY:1-squash,rotation:0,index,duration};
 }
 // 只衔接重心、倾角和形变；原画保持单层实像，避免交叉淡化造成双轮廓。
 function transition(from,to,elapsed,duration=180){
  if(!from||elapsed>=duration)return to;
  const t=Math.max(0,elapsed/duration),weight=t*t*(3-2*t),result={...to};
  for(const key of ['x','y','scaleX','scaleY','rotation'])result[key]=from[key]+(to[key]-from[key])*weight;
  return result;
 }
 function atlasNames(){
  const names=new Set(['motion-turn']);
  for(const c of Object.values(clips)){
   if(c.atlas==='legacy'){names.add('actions');names.add('expressions');}
   else names.add(c.atlas);
  }
  return [...names];
 }
 // Exports can use baked frames. The desktop always reads original
 // drawings, even halfway between two fallback slots or when playing backwards.
 function track(slots,count,loop=false){
  const end=loop?slots.length:slots.length-1,segments=loop?count:count-1;
  const anchors=Array.from({length:segments+1},(_,i)=>Math.round(i*end/segments));
  return {slots,anchors,loop};
 }
 const tracks={};
 for(const [atlas,count] of Object.entries({'dense-wave':12,'dense-eat':10,'dense-sneak':8,'dense-dance':13,'dense-idle':12,'story-hum':15,'story-tail':8,'story-meal':14,'story-token':7})){
  tracks[atlas]=track(seq(0,32),count);
 }
 // 部分旧编号从 1 开始，首姿仍需准确落在共用站姿上。
 for(const name of ['dense-wave','dense-dance','story-tail'])tracks[name].anchors[0]=1;
 tracks['inbetween-walk']={...track(gaitFrames,gaitFrames.length,true),stride};
 const turnSlots=seq(0,33).map(i=>i%4===0?i/4:9+Math.floor(i/4)*3+i%4-1);
 for(const name of ['motion-turn','motion-turn-left']){
  tracks[name]={...track(turnSlots,11),otherFoot:turnSlots.length};
 }
 tracks['inbetween-jump']={slots:clips.jump.frames,anchors:[0,1,2,3,4,5,6,8,9,10,12,13,14,15,18,22],loop:false};
 tracks['inbetween-sleep']=track(clips.sleep.frames,clips.sleep.frames.length);
 function flowPose(p){
  const track=tracks[p.atlas];
  if(!track)return p;
  // This sheet contains only authored poses. A direct wake cut skips the yawn.
  if(!track.loop&&track.anchors.length===track.slots.length)return p;
  const {slots,anchors,loop}=track;
  const from=slots.indexOf(p.frame),to=p.nextFrame===undefined?from:slots.indexOf(p.nextFrame);
  if(from<0||to<0)return p;
  const end=loop&&from===slots.length-1&&to===0?slots.length:to;
  const position=from+(end-from)*(p.frameMix??0);
  let k=1;
  while(k<anchors.length-1&&position>=anchors[k])k++;
  const start=anchors[k-1],stop=anchors[k];
  const frameMix=Math.max(0,(position-start)/(stop-start));
  if(p.nextFrame===undefined)return {...p,frame:slots[(frameMix>=.5?stop:start)%slots.length]};
  const nextFrame=p.otherFoot&&stop===slots.length-1?track.otherFoot:slots[stop%slots.length];
  return {...p,frame:slots[start],nextFrame,frameMix};
 }
 // Rotation and translation in normalized cell coordinates. Both endpoints
 // meet in the same coordinate system when the displayed drawing changes.
 function drawing(p,alignments){
  const q=flowPose(p);
  const pair=alignments[q.atlas+':'+q.frame+':'+q.nextFrame];
  if(!pair)return {frame:p.blink>.75?1:p.blink>.18?2:q.frame,x:0,y:0,angle:0};
  const [dx,dy,turn]=pair,t=q.frameMix,later=t>=.5?1:0;
  const angle=(t-later)*turn,c=Math.cos(angle),s=Math.sin(angle);
  const x=.5+later*dx,y=.5+later*dy;
  return {frame:later?q.nextFrame:q.frame,angle,
   x:.5+t*dx-(c*x-s*y),y:.5+t*dy-(s*x+c*y)};
 }
 return {TURN_MS,STEP_PX,clips,walkPosition,sample,blinkAt,transition,recoveryClip,stopClip,atlasNames,tracks,flowPose,drawing};
});
