'use strict';
const api=window.petApi,canvas=document.querySelector('#pet'),ctx=canvas.getContext('2d');
const bubble=document.querySelector('#bubble'),motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
let state={action:'idle',started:Date.now(),until:0,message:''},settings={},pointer=null,down=null,clickTimer=null;
let lastHit=false,lastClick=0,lastFrameAt=0,lastDraw='',nextFrameAt=0;
let kinetics={vx:0,vy:0},kineticsAt=0,sway=0,stretch=0;
let lastTravel=0;
let assetsReady=false,lastPose=null,paintedHit=null;
function loadError(){bubble.textContent='角色素材无法加载，请从托盘退出后重新打开。';bubble.classList.add('visible');}
const cache=new AtlasCache(loadError);
let poseKey='',transitionFrom=null,transitionAt=0;
// 直接按显示尺寸与屏幕 DPI 绘制，避免固定 600px 画布再次被浏览器缩放。
function resizeCanvas(){
 const width=300*(settings.scale??1),pixels=Math.max(1,Math.round(width*devicePixelRatio));
 cache.choose(pixels);
 canvas.style.width=`${width}px`;canvas.style.height=`${width}px`;
 // Align the canvas edge to the physical pixel grid. Keep the subpixel part
 // of a step inside the single drawImage transform, never on a CSS layer.
 const snap=css=>Math.round(css*devicePixelRatio)/devicePixelRatio;
 canvas.style.left=snap((innerWidth-width)/2)+'px';
 canvas.style.top=snap(innerHeight-width-width*8/300)+'px';
 if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels;}
 ctx.setTransform(pixels/600,0,0,pixels/600,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';lastDraw='';
}
window.addEventListener('resize',resizeCanvas);
async function loadAssets(){
 resizeCanvas();await cache.init();
 await Promise.all([...cache.resident].map(name=>cache.ensure(name)));
 assetsReady=true;
}
loadAssets().catch(loadError);
function paint(p,alpha=1){
 const sprite=PetMotion.drawing(p,PetPoseAlignment.entries);
 const bitmap=cache.bitmap(p.atlas,sprite.frame);if(!bitmap)return;
 const px=300+p.x,py=560+p.y;
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(px,py);ctx.rotate(p.rotation);ctx.scale((p.flip?-1:1)*p.scaleX,p.scaleY);
 ctx.translate(-300+sprite.x*600,-560+sprite.y*600);ctx.rotate(sprite.angle);
 ctx.drawImage(bitmap,0,0,600,600);
 paintedHit={atlas:p.atlas,frame:sprite.frame,inverse:ctx.getTransform().inverse()};
 ctx.restore();
}
function samePose(a,b){
 return a&&a.atlas===b.atlas&&a.frame===b.frame&&a.nextFrame===b.nextFrame&&a.frameMix===b.frameMix&&
  a.blink===b.blink&&a.flip===b.flip&&a.x===b.x&&a.y===b.y&&a.rotation===b.rotation&&
  a.scaleX===b.scaleX&&a.scaleY===b.scaleY;
}
function draw(now){
 requestAnimationFrame(draw);
 const reduced=settings.reducedMotion||motionPreference.matches;
 if(document.hidden||!assetsReady){nextFrameAt=now;return;}
 if(now<nextFrameAt-1)return;
 const interval=reduced?250:1000/60;
 const frameAt=nextFrameAt&&now-nextFrameAt<interval?nextFrameAt:now;
 nextFrameAt=frameAt+interval;
 const dt=Math.min(.1,(now-lastFrameAt)/1000);lastFrameAt=now;
 const clock=Date.now();
 let elapsed=clock-state.started,offset=0;
 if(state.route){
  // 位置消息和 Windows 移窗可能错开一次刷新。按画面时钟求出鞋的桌面坐标，
  // 再减去当前可见窗口的实际位置，避免同一段路走两遍。
  elapsed=performance.timeOrigin+frameAt-state.started;
  if(elapsed>=PetMotion.TURN_MS){
   const pos=PetMotion.walkPosition(state.route,elapsed);
   elapsed=PetMotion.TURN_MS+pos.elapsed;
   offset=state.route.start+pos.travel-window.screenX;
  }
 }
 let pose=PetMotion.sample(state.action,elapsed,reduced,state.recovery);
 cache.current=pose.atlas;
 const group=cache.groups.get(pose.atlas);
 if(group?.size!==cache.size)cache.ensure(pose.atlas);
 if(!group)return;
 const identity=`${state.action}:${pose.atlas}`;
 if(identity!==poseKey){poseKey=identity;transitionFrom=lastPose;transitionAt=now;}
 // 鼠标抓取点带动身体，惯性用阻尼追随；释放后缓慢回正，不直接跳回零角度。
 const dragging=state.action==='drag',follow=1-Math.exp(-12*dt);
 if(now-kineticsAt>140)kinetics={vx:0,vy:0};
 sway+=((dragging?-kinetics.vx/4000:0)-sway)*follow;
 stretch+=((dragging?Math.min(.018,.006+Math.abs(kinetics.vy)/54000):0)-stretch)*follow;
 if(!reduced){pose.rotation+=sway;pose.scaleY+=stretch;pose.scaleX-=stretch*.5;}
 if(!reduced)pose=PetMotion.transition(transitionFrom,pose,now-transitionAt);
 // 窗口坐标只能是整数；在画布补上未满一像素的路程，使低速散步连续移动。
 const travel=pose.walking?offset*2/Math.max(.01,settings.scale??1):0;
 // 原画异步切到高分辨率后，静止姿势也需要重新绘制一次。
 if(lastDraw!==group||!samePose(lastPose,pose)||travel!==lastTravel){lastDraw=group;ctx.clearRect(0,0,600,600);
  // 每帧只绘制一个实像；动作过渡不再叠加前后两张角色，以免留下双轮廓残影。
  paint(travel?{...pose,x:pose.x+travel}:pose);lastPose=pose;lastTravel=travel;updateHit();
 }
 bubble.classList.toggle('visible',Boolean(state.message)&&Date.now()<state.until);
}
function opaqueAt(x,y){
 if(!paintedHit)return false;
 const {a,b,c,d,e,f}=paintedHit.inverse;
 return cache.hit(paintedHit.atlas,paintedHit.frame,(a*x+c*y+e)/600,(b*x+d*y+f)/600);
}
function updateHit(){
 if(!pointer||!assetsReady)return;
 const rect=canvas.getBoundingClientRect();
 const hit=Boolean(down||opaqueAt((pointer.x-rect.left)/rect.width*canvas.width,(pointer.y-rect.top)/rect.height*canvas.height));
 if(hit!==lastHit){lastHit=hit;api?.hit(hit);}
}
api?.onHitPoint(p=>{pointer={x:p.localX,y:p.localY};updateHit();});
api?.onKinetics(value=>{kinetics=value;kineticsAt=performance.now();});
api?.onState(value=>{
 state=value;bubble.textContent=value.message;lastDraw='';
 if(assetsReady){
  const first=PetMotion.sample(value.action,0,false,value.recovery);
  cache.ensure(first.atlas);
  if(value.nextAction)cache.ensure(PetMotion.sample(value.nextAction,0).atlas);
  if(value.action==='right'||value.action==='left')cache.ensure(PetMotion.clips.right.atlas);
 }
});
api?.onSettings(value=>{
 settings=value;lastDraw='';
 resizeCanvas();
 updateHit();
});
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY};
 down={id:e.pointerId,x:e.screenX,y:e.screenY,moved:false};updateHit();
});
canvas.addEventListener('pointermove',e=>{
 pointer={x:e.clientX,y:e.clientY};updateHit();
 if(!down||down.id!==e.pointerId)return;
 if(!down.moved&&Math.hypot(e.screenX-down.x,e.screenY-down.y)>5){down.moved=true;clearTimeout(clickTimer);api?.drag('start',{x:down.x,y:down.y});}
 if(down.moved)api?.drag('move',{x:e.screenX,y:e.screenY});
});
function release(cancel=false){
 if(!down)return;const moved=down.moved;down=null;
 if(moved)api?.drag('end');
 else if(!cancel){if(Date.now()-lastClick<300){clearTimeout(clickTimer);api?.open();lastClick=0;}
 else{lastClick=Date.now();clickTimer=setTimeout(()=>api?.interact('pet'),310);}}
 updateHit();
}
canvas.addEventListener('pointerup',()=>release());
canvas.addEventListener('pointercancel',()=>release(true));
canvas.addEventListener('lostpointercapture',()=>release(true));
canvas.addEventListener('contextmenu',e=>{e.preventDefault();api?.menu();});
canvas.addEventListener('keydown',e=>{if(['Enter',' ','f','F'].includes(e.key)){e.preventDefault();if(e.key==='Enter')api?.open();else api?.interact(e.key===' '?'pet':'feed');}});
requestAnimationFrame(draw);api?.ready();
