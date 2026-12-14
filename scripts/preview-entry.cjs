'use strict';
// 展示图直接使用桌宠绘制函数，避免离线拼图与实际局部眨眼、步态表现不一致。
const {app,BrowserWindow}=require('electron'),path=require('node:path'),sharp=require('sharp');
const registerViewport=require('../apps/desktop/src/main/pet-protocol.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const window=new BrowserWindow({width:300,height:360,show:false,webPreferences:{contextIsolation:true,sandbox:true}});
 try{
  registerViewport(path.join(__dirname,'..'));await window.loadURL('whalepet://local/apps/desktop/src/renderer/index.html');
  for(let i=0;i<100;i++){if(await window.webContents.executeJavaScript('assetsReady'))break;await sleep(50);}
  if(!await window.webContents.executeJavaScript('assetsReady'))throw Error('Sprite loading timed out');
  const capture=async(action,time,recovery=null,offset=0)=>{
   const data=await window.webContents.executeJavaScript(`(async()=>{const p=PetMotion.sample(${JSON.stringify(action)},${time},false,${JSON.stringify(recovery)});p.x+=${offset}*2;await cache.ensure(p.atlas);ctx.clearRect(0,0,600,600);paint(p);return canvas.toDataURL()})()`);
   return Buffer.from(data.split(',')[1],'base64');
  };
  const names=['idle','right','eat','wave','jump','dance','sneak','sleep'],frames=[];
  const motion=require('../packages/core/motion.js');
  const duration=clip=>clip.duration;
  const {planWalk,walkAt}=require('../packages/core/walk.cjs');
  // Render both directions against a fixed viewport, using the desktop route
  // and the same integer window / fractional canvas split as the native pet.
  async function preview(file,width,height,ms,compose){
   const pages=[],delay=[],count=Math.round(ms*.03);
   for(let i=0;i<count;i++){
    const t=Math.round(i*ms/count);
    const parts=await compose(t);
    pages.push(await sharp({create:{width,height,channels:4,background:'#edf1f8'}}).composite(parts).raw().toBuffer());
    delay.push(Math.round((i+1)*ms/count)-t);
   }
   const output=path.join(__dirname,'../design',file+'.webp');
   await sharp(Buffer.concat(pages),{raw:{width,height:height*count,channels:4,pageHeight:height}})
    .webp({quality:91,smartSubsample:true,effort:4,loop:0,delay}).toFile(output);
   const meta=await sharp(output,{animated:true}).metadata();
   if(meta.delay.reduce((a,b)=>a+b,0)!==ms)throw Error(file+' duration mismatch');
  }
  const right=planWalk(0,120,1),left=planWalk(120,0,1);
  const leg=right.duration+motion.clips['stop-right'].duration+360;
  await preview('walk-preview',420,300,leg*2,async time=>{
   const route=time<leg?right:left,direction=time<leg?'right':'left',elapsed=time%leg;
   const pos=walkAt(route,elapsed);
   const sprite=pos.done
    ?await capture('stop-'+direction,elapsed-route.duration,motion.stopClip(direction,motion.TURN_MS+route.gaitMs))
    :await capture(direction,elapsed<motion.TURN_MS?elapsed:motion.TURN_MS+pos.elapsed,null,pos.offset);
   return [{input:await sharp(sprite).resize(300).png().toBuffer(),left:pos.x,top:0}];
  });
  const showcase=['hum','eat','dance','dictionary','jump','sleep'];
  await preview('actions-preview',600,400,4380,async time=>{
   const parts=[];
   for(const [i,action] of showcase.entries()){
    const t=Math.max(0,time-[0,330,620,250,810,0][i]);
    let image;
    if(action==='dictionary'&&t>1600){
     image=await capture('story-recover',t-1600,motion.recoveryClip(action,1600));
    }else if(action==='sleep'&&t>2810)image=await capture('wake',t-2810);
    else image=await capture(action,t);
    parts.push({input:await sharp(image).resize(200).png().toBuffer(),left:i%3*200,top:Math.floor(i/3)*200});
   }
   return parts;
  });
  const segments=[];
  function add(action,ms=duration(motion.clips[action])){
   segments.push({action,ms});
   if(['dictionary','think','waiting'].includes(action)){
    const recovery=motion.recoveryClip(action,ms-1);
    segments.push({action:'story-recover',ms:duration(recovery),recovery});
   }
  }
  add('idle',500);
  add('right',600+duration(motion.clips.right));add('stop-right');add('idle',220);
  for(const id of ['hum','meal-break','eat','token-game','dictionary','waiting','think','understood'])add(id);
  add('curl',duration(motion.clips.curl)+450);add('wake');add('idle',450);
  require('node:fs').mkdirSync(path.join(__dirname,'../docs'),{recursive:true});
  const animation=[],delays=[];
  for(const {action,ms,recovery} of segments){
   const count=Math.ceil(ms*30/1000);
   for(let n=0;n<count;n++){
    const t=Math.round(n*ms/count);
    delays.push(Math.round((n+1)*ms/count)-t);
    animation.push(await sharp(await capture(action,t,recovery)).resize(280,280).flatten({background:'#edf1f8'}).ensureAlpha().raw().toBuffer());
   }
  }
  const hero=path.join(__dirname,'../docs/desktop-actions.webp');
  await sharp(Buffer.concat(animation),{raw:{width:280,height:280*animation.length,channels:4,pageHeight:280}}).webp({quality:90,smartSubsample:true,effort:4,loop:0,delay:delays}).toFile(hero);
  const meta=await sharp(hero,{animated:true}).metadata(),total=segments.reduce((sum,s)=>sum+s.ms,0);
  if(meta.delay.reduce((sum,ms)=>sum+ms,0)!==total)throw Error('Exported README timing differs from the desktop timeline');
  console.log('README playback:',meta.pages,'encoded frames,',total,'ms');

  const captures=Array.from({length:64},()=>[]);
  for(let i=0;i<names.length;i++)for(let n=0;n<64;n++)captures[n].push({input:await sharp(await capture(names[i],n*50)).resize(192,192).png().toBuffer(),left:i%4*192,top:Math.floor(i/4)*192});
  for(const tiles of captures)frames.push(await sharp({create:{width:768,height:384,channels:4,background:'#edf1f8'}}).composite(tiles).raw().toBuffer());
  await sharp(Buffer.concat(frames),{raw:{width:768,height:384*frames.length,channels:4,pageHeight:384}}).webp({quality:90,loop:0,delay:frames.map(()=>50)}).toFile(path.join(__dirname,'../docs/motion-preview.webp'));
  const labels=Object.keys(require('../packages/core/motion.js').clips).filter(k=>k!=='story-recover');
  const tiles=[];for(const [i,id] of labels.entries()){
   const c=require('../packages/core/motion.js').clips[id];const t=(id==='left'||id==='right'?600:0)+Math.floor(c.times.reduce((a,b)=>a+b,0)*.57);
   tiles.push({input:await sharp(await capture(id,t)).resize(156,156).png().toBuffer(),left:i%7*156,top:Math.floor(i/7)*176});
   const label=Buffer.from('<svg width="156" height="20"><text x="78" y="15" text-anchor="middle" fill="#29385a" font-family="sans-serif" font-size="13">'+id+'</text></svg>');
   tiles.push({input:label,left:i%7*156,top:Math.floor(i/7)*176+156});
  }
  await sharp({create:{width:7*156,height:Math.ceil(labels.length/7)*176,channels:4,background:'#edf1f8'}}).composite(tiles).png().toFile(path.join(__dirname,'../docs/v4-actions.png'));
  const blink=[];
  for(const [i,t]of [0,5035,5080,5140,5210].entries())blink.push({input:await sharp(await capture('idle',t)).resize(300,300).png().toBuffer(),left:i*300,top:0});
  await sharp({create:{width:1500,height:300,channels:4,background:'#edf1f8'}}).composite(blink).png().toFile(path.join(__dirname,'../artifacts/blink-contact.png'));
  for(const name of [...names,'stop-right','wake']){
   const c=motion.clips[name],duration=c.times.reduce((a,b)=>a+b,0),tiles=[],count=name==='right'?32:16;
   for(let i=0;i<count;i++)tiles.push({input:await sharp(await capture(name,(name==='right'?600:0)+duration*i/count)).resize(192,192).png().toBuffer(),left:i%8*192,top:Math.floor(i/8)*192});
   await sharp({create:{width:1536,height:Math.ceil(count/8)*192,channels:4,background:'#edf1f8'}}).composite(tiles).png().toFile(path.join(__dirname,`../artifacts/${name}-runtime-contact.png`));
  }
  console.log('Runtime animation preview and blink contact generated.');
 }catch(e){console.error(e);process.exitCode=1;}finally{window.destroy();app.exit(process.exitCode||0);}
});
