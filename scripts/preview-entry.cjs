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
  const capture=async(action,time)=>{
   const data=await window.webContents.executeJavaScript(`(async()=>{const p=PetMotion.sample(${JSON.stringify(action)},${time});await cache.ensure(p.atlas);ctx.clearRect(0,0,600,600);paint(p);return canvas.toDataURL()})()`);
   return Buffer.from(data.split(',')[1],'base64');
  };
  const names=['idle','right','eat','wave','jump','dance','sneak','sleep'],frames=[];
  const sequence=['idle','stop-left','right','hum','meal-break','token-game','dictionary','waiting','think','understood','curl','wake'];
  const durations=[800,420,1560,2350,2340,2400,1200,1200,1400,870,2400,1400];
  const animation=[];for(let i=0;i<sequence.length;i++){
   for(let ms=0;ms<durations[i];ms+=50)animation.push(await sharp(await capture(sequence[i],ms)).resize(250,250).flatten({background:'#edf1f8'}).ensureAlpha().raw().toBuffer());
  }
  await sharp(Buffer.concat(animation),{raw:{width:250,height:250*animation.length,channels:4,pageHeight:250}}).webp({quality:88,loop:0,delay:50}).toFile(path.join(__dirname,'../docs/v4-transitions.webp'));

  const captures=Array.from({length:64},()=>[]);
  for(let i=0;i<names.length;i++)for(let n=0;n<64;n++)captures[n].push({input:await sharp(await capture(names[i],n*50)).resize(192,192).png().toBuffer(),left:i%4*192,top:Math.floor(i/4)*192});
  for(const tiles of captures)frames.push(await sharp({create:{width:768,height:384,channels:4,background:'#edf1f8'}}).composite(tiles).raw().toBuffer());
  await sharp(Buffer.concat(frames),{raw:{width:768,height:384*frames.length,channels:4,pageHeight:384}}).webp({quality:90,loop:0,delay:50}).toFile(path.join(__dirname,'../docs/motion-preview.webp'));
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
  const motion=require('../packages/core/motion.js');
  for(const name of [...names,'stop-right','wake']){
   const c=motion.clips[name],duration=c.times.reduce((a,b)=>a+b,0),tiles=[],count=name==='right'?32:16;
   for(let i=0;i<count;i++)tiles.push({input:await sharp(await capture(name,(name==='right'?600:0)+duration*i/count)).resize(192,192).png().toBuffer(),left:i%8*192,top:Math.floor(i/8)*192});
   await sharp({create:{width:1536,height:Math.ceil(count/8)*192,channels:4,background:'#edf1f8'}}).composite(tiles).png().toFile(path.join(__dirname,`../artifacts/${name}-runtime-contact.png`));
  }
  console.log('Runtime animation preview and blink contact generated.');
 }catch(e){console.error(e);process.exitCode=1;}finally{window.destroy();app.exit(process.exitCode||0);}
});
