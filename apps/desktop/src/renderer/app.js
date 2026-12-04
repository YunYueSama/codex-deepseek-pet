'use strict';
const api=window.petApi,canvas=document.querySelector('#pet'),ctx=canvas.getContext('2d');
const bubble=document.querySelector('#bubble'),motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
let state={action:'idle',started:Date.now(),until:0,message:''},settings={},pointer=null,down=null,clickTimer=null;
let lastHit=false,lastClick=0,lastFrameAt=0,lastDraw='',nextFrameAt=0;
let kinetics={vx:0,vy:0},kineticsAt=0,sway=0,stretch=0;
let walkOffset=0,walkClock=null;
let assetsReady=false,lastPose=null,flowRenderer=null;
function loadError(){bubble.textContent='角色素材无法加载，请从托盘退出后重新打开。';bubble.classList.add('visible');}
const cache=new AtlasCache(name=>flowRenderer?.release(name),loadError);
let poseKey='',transitionFrom=null,transitionAt=0;
// 直接按显示尺寸与屏幕 DPI 绘制，避免固定 600px 画布再次被浏览器缩放。
function resizeCanvas(){
 const width=300*(settings.scale??1),pixels=Math.max(1,Math.round(width*devicePixelRatio));
 cache.choose(pixels);
 canvas.style.width=`${width}px`;canvas.style.height=`${width}px`;canvas.style.bottom=`${width*8/300}px`;
 if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels;}
 ctx.setTransform(pixels/600,0,0,pixels/600,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';lastDraw='';
}
window.addEventListener('resize',resizeCanvas);
async function loadAssets(){
 resizeCanvas();await cache.init();assetsReady=true;
 flowRenderer=new PetFlow();
 try{await flowRenderer.init((name,frame)=>cache.bitmap(name,frame));}catch{flowRenderer=null;}
 for(const name of cache.resident)await cache.ensure(name);
}
loadAssets().catch(loadError);
function paint(p,alpha=1){
 const frame=p.blink>.35?1:p.frame,bitmap=cache.bitmap(p.atlas,frame);if(!bitmap)return;
 const img=flowRenderer?.render(PetMotion.flowPose(p))||bitmap;
 const grid=canvas.width/600;
 const px=Math.round(300*grid)/grid+p.x,py=Math.round(560*grid)/grid+p.y;
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(px,py);ctx.rotate(p.rotation);ctx.scale((p.flip?-1:1)*p.scaleX,p.scaleY);
 ctx.drawImage(img,-300,-560,600,600);ctx.restore();
}
function draw(now){
 requestAnimationFrame(draw);
 const reduced=settings.reducedMotion||motionPreference.matches;
 if(document.hidden||!assetsReady){nextFrameAt=now;return;}
 if(now<nextFrameAt-1)return;
 const interval=reduced?250:1000/60;
 nextFrameAt+=interval;if(nextFrameAt<now-interval)nextFrameAt=now+interval;
 const dt=Math.min(.1,(now-lastFrameAt)/1000);lastFrameAt=now;
 const clock=Date.now();
 let elapsed=clock-state.started;
 if(['left','right'].includes(state.action)&&elapsed>=600&&walkClock){
  // Native movement and drawing run on separate clocks. Advance between two
  // geometry messages at the measured gait rate, capped if the window stalls.
  elapsed=600+walkClock.elapsed+Math.max(0,Math.min(32,clock-walkClock.at))*walkClock.rate;
 }
 let pose=PetMotion.sample(state.action,elapsed,reduced,state.recovery);
 cache.current=pose.atlas;
 if(cache.groups.get(pose.atlas)?.size!==cache.size)cache.ensure(pose.atlas);
 if(!cache.bitmap(pose.atlas,pose.frame))return;
 const identity=`${state.action}:${pose.atlas}`;
 if(identity!==poseKey){poseKey=identity;transitionFrom=lastPose;transitionAt=now;}
 // 鼠标抓取点带动身体，惯性用阻尼追随；释放后缓慢回正，不直接跳回零角度。
 const dragging=state.action==='drag',follow=1-Math.exp(-12*dt);
 if(now-kineticsAt>140)kinetics={vx:0,vy:0};
 sway+=((dragging?-kinetics.vx/4000:0)-sway)*follow;
 stretch+=((dragging?.045+Math.abs(kinetics.vy)/16000:0)-stretch)*follow;
 if(!reduced){pose.rotation+=sway;pose.scaleY+=stretch;pose.scaleX-=stretch*.5;}
 if(!reduced)pose=PetMotion.transition(transitionFrom,pose,now-transitionAt);
 // 窗口坐标只能是整数；在画布补上未满一像素的路程，使低速散步连续移动。
 if(pose.walking)pose.x+=walkOffset*2/Math.max(.01,settings.scale??1);
 const key=JSON.stringify(pose);
 if(key!==lastDraw){lastDraw=key;ctx.clearRect(0,0,600,600);
  // 每帧只绘制一个实像；动作过渡不再叠加前后两张角色，以免留下双轮廓残影。
  paint(pose);lastPose=pose;updateHit();
 }
 bubble.classList.toggle('visible',Boolean(state.message)&&Date.now()<state.until);
}
function updateHit(){
 if(!pointer||!assetsReady)return;
 const rect=canvas.getBoundingClientRect(),x=Math.floor((pointer.x-rect.left)/rect.width*600),y=Math.floor((pointer.y-rect.top)/rect.height*600);
 // 从预载 alpha 掩码做逆变换命中，不每帧回读正在绘制的 GPU Canvas。
 let opaque=false;
 if(lastPose){const p=lastPose,dx=x-300-p.x,dy=y-560-p.y,c=Math.cos(p.rotation),s=Math.sin(p.rotation);
  let sx=(c*dx+s*dy)/((p.flip?-1:1)*p.scaleX)+300,sy=(-s*dx+c*dy)/p.scaleY+560;
  const mapped=flowRenderer?.ready?flowRenderer.mapPoint(PetMotion.flowPose(p),sx/600,sy/600):null;if(mapped){sx=mapped.x*600;sy=mapped.y*600;}
  if(sx>=0&&sx<600&&sy>=0&&sy<600){const hitFrame=p.blink>.35?1:(mapped?.frame??p.frame);
   opaque=cache.hit(p.atlas,hitFrame,sx/600,sy/600);}
 }
 const hit=Boolean(down||opaque);
 if(hit!==lastHit){lastHit=hit;api?.hit(hit);}
}
api?.onHitPoint(p=>{pointer={x:p.localX,y:p.localY};updateHit();});
api?.onKinetics(value=>{kinetics=value;kineticsAt=performance.now();});
api?.onWalkOffset(value=>{walkOffset=value.offset;walkClock=Number.isFinite(value.elapsed)?value:null;});
api?.onState(value=>{
 state=value;bubble.textContent=value.message;lastDraw='';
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

