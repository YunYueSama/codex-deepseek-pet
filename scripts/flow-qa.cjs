'use strict';
const fs=require('fs'),path=require('path');
const out=path.join(__dirname,'../artifacts/flow-qa');fs.mkdirSync(out,{recursive:true});
if(!process.versions.electron){const child=require('child_process').spawn(require('electron'),[__filename,`--test-user-data=${path.join(out,'profile')}`],{stdio:'inherit',windowsHide:true});const timer=setTimeout(()=>child.kill(),60000);child.on('exit',code=>{clearTimeout(timer);process.exitCode=code??1;});}
else{
 const {app,BrowserWindow}=require('electron'),assert=require('assert/strict'),sharp=require('sharp');require('../apps/desktop/src/main/main.cjs');
 app.whenReady().then(async()=>{try{
  let pet;for(let i=0;i<200;i++){pet=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('index.html'));if(pet&&await pet.webContents.executeJavaScript('assetsReady'))break;await new Promise(r=>setTimeout(r,100));}
  await pet.webContents.executeJavaScript("cache.ensure('inbetween-walk')");
  const state=await pet.webContents.executeJavaScript('({ready:assetsReady,alignments:Object.keys(PetPoseAlignment.entries).length})');assert.equal(state.ready,true);console.log(state);
  const parts=[];for(const [row,start]of [600,780,1500].entries())for(const [col,progress]of [0,.25,.49,.51,.75,.999].entries()){
   const data=await pet.webContents.executeJavaScript(`(()=>{const p=PetMotion.sample('right',${start+progress*60});p.scaleY=1;p.y=0;ctx.clearRect(0,0,600,600);paint(p);return canvas.toDataURL();})()`);
   parts.push({input:await sharp(Buffer.from(data.split(',')[1],'base64')).resize(300,300).png().toBuffer(),left:col*300,top:row*300});
  }
  await sharp({create:{width:1800,height:900,channels:4,background:'#edf1f8'}}).composite(parts).png().toFile(path.join(out,'walk-transitions.png'));
  const continuity=await pet.webContents.executeJavaScript(`(()=>{
   const result={};for(const smooth of [false,true]){let previous=null;const changes=[];
    // Start at the turn. Only the turn still has fewer drawings than
    // refreshes. Check steady walking independently across two full loops.
    for(let i=0;i<156;i++){
     const p=PetMotion.sample('right',i*1000/60);p.scaleX=p.scaleY=1;p.y=0;
     if(!smooth){const q=PetMotion.flowPose(p);p.frame=q.frameMix>=.5?q.nextFrame:q.frame;delete p.nextFrame;delete p.frameMix;}
     ctx.clearRect(0,0,600,600);paint(p);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
     if(previous){let difference=0;for(let k=0;k<pixels.length;k+=4)for(let c=0;c<3;c++)difference+=Math.abs(pixels[k+c]*pixels[k+3]/255-previous[k+c]*previous[k+3]/255);changes.push(difference/(pixels.length/4*3));}previous=pixels;
    }
    const sorted=changes.slice().sort((a,b)=>a-b);result[smooth?'interpolated':'original']={changes,held:changes.filter(v=>v<.001).length,p95:sorted[Math.floor(sorted.length*.95)],max:sorted.at(-1)};
   }return result;
  })()`);
  assert.ok(continuity.interpolated.held<continuity.original.held,'interpolation must replace held pictures with intermediate motion');
  assert.ok(continuity.interpolated.p95<continuity.original.p95,'interpolation must reduce high frame-to-frame jumps');
  const walking=continuity.interpolated.changes.slice(36);
  assert.equal(walking.length,119);
  assert.ok(walking.every(v=>v>.001),'no frozen 60 Hz gait frames including the loop boundary');
  const soles=await pet.webContents.executeJavaScript(`(()=>{
   const result=[];
   for(const direction of ['left','right']){
    for(const mid of [500,1000]){
     const foot=[];
     for(let t=mid-130;t<=mid+130;t+=1000/120){
      const p=PetMotion.sample(direction,PetMotion.TURN_MS+t);
      p.x+=(direction==='right'?1:-1)*(t-mid)*PetMotion.STEP_PX*2/500;
      ctx.clearRect(0,0,600,600);paint(p);
      const w=canvas.width,d=ctx.getImageData(0,Math.floor(w*469/512),w,Math.ceil(w*4/512)).data;
      let ink=0,moment=0;
      for(let j=3;j<d.length;j+=4){ink+=d[j];moment+=d[j]*(Math.floor(j/4)%w);}
      if(!ink)throw Error('Sole lost contact on '+direction);
      foot.push(moment/ink*300/w);
     }
     result.push({direction,mid,drift:Math.max(...foot)-Math.min(...foot)});
    }
   }
   return result;
  })()`);
  assert.ok(soles.every(f=>f.drift<2),'visible sole must stay planted: '+JSON.stringify(soles));
  const hit=await pet.webContents.executeJavaScript(`(()=>{
   let checked=0,mismatched=0;for(const action of ['right','left'])for(const at of [795,825]){
    const p=PetMotion.sample(action,at);p.scaleX=p.scaleY=1;p.y=0;ctx.clearRect(0,0,600,600);paint(p);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    for(let y=0;y<canvas.height;y+=3)for(let x=0;x<canvas.width;x+=3){const alpha=pixels[(y*canvas.width+x)*4+3];if(alpha>5&&alpha<240)continue;
     const predicted=opaqueAt(x+.5,y+.5);
     checked++;if(predicted!==(alpha>=240))mismatched++;
    }
   }return {checked,mismatched,ratio:mismatched/checked};
  })()`);
  assert.ok(hit.ratio<.02,'deformed silhouette and pointer hit mask must agree away from antialiasing edges');
  const integrity=await pet.webContents.executeJavaScript(`(async()=>{
   const reference=document.createElement('canvas');reference.width=canvas.width;reference.height=canvas.height;
   const ref=reference.getContext('2d',{willReadFrequently:true});ref.imageSmoothingQuality=ctx.imageSmoothingQuality;
   let samples=0,maxStretch=0,mismatches=0,landingStretch=0;
   const actions=Object.keys(PetMotion.clips).filter(id=>id!=='story-recover');
   for(const id of actions){
    const clip=PetMotion.clips[id],ms=clip.times.reduce((a,b)=>a+b,0)+(['left','right'].includes(id)?600:0);
    for(let t=0;t<ms;t+=87){
     const p=PetMotion.sample(id,t);await cache.ensure(p.atlas);
     ctx.clearRect(0,0,600,600);paint(p);
     const transform=paintedHit.inverse.inverse(),s=canvas.width/600;
     const stretch=Math.max(Math.abs(Math.hypot(transform.a,transform.b)/s-1),Math.abs(Math.hypot(transform.c,transform.d)/s-1));
     if(id==='land')landingStretch=Math.max(landingStretch,stretch);else maxStretch=Math.max(maxStretch,stretch);
     ref.resetTransform();ref.clearRect(0,0,reference.width,reference.height);
     ref.setTransform(transform);
     ref.drawImage(cache.bitmap(p.atlas,paintedHit.frame),0,0,600,600);
     const actual=ctx.getImageData(0,0,canvas.width,canvas.height).data,expected=ref.getImageData(0,0,canvas.width,canvas.height).data;
     let bad=0;
     for(let i=0;i<actual.length;i+=4){
      if(Math.abs(actual[i+3]-expected[i+3])>8||Math.abs(actual[i]*actual[i+3]-expected[i]*expected[i+3])>8*255)bad++;
     }
     if(bad>canvas.width*canvas.height*.001)mismatches++;
     samples++;
    }
   }
   return {actions:actions.length,samples,maxStretch,mismatches,landingStretch};
  })()`);
  assert.ok(integrity.landingStretch<=.025,'landing should only compress slightly');
  assert.ok(integrity.maxStretch<.00001,'showcase poses retain their original dimensions');
  assert.equal(integrity.mismatches,0,'rendered ink must match a rigid copy of the original drawing');
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({...state,continuity,soles,hit,integrity},null,2));console.log({continuity:Object.fromEntries(Object.entries(continuity).map(([name,v])=>[name,{held:v.held,p95:v.p95,max:v.max}])),soles,hit,integrity});
 }catch(e){console.error(e);process.exitCode=1;}finally{app.once('will-quit',()=>app.exit(process.exitCode||0));app.quit();}});
}
