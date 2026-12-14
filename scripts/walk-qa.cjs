'use strict';
const path=require('path'),fs=require('fs');const out=path.join(__dirname,'../artifacts/walk-qa-v9');fs.mkdirSync(out,{recursive:true});
if(!process.versions.electron){const child=require('child_process').spawn(require('electron'),[__filename,`--test-user-data=${path.join(out,'profile')}`],{stdio:'inherit',windowsHide:true});const timer=setTimeout(()=>child.kill(),60000);child.on('exit',code=>{clearTimeout(timer);process.exitCode=code??1;});}
else{
 const {app,BrowserWindow,screen}=require('electron'),assert=require('assert/strict'),main=require('../apps/desktop/src/main/main.cjs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 app.whenReady().then(async()=>{try{
  let pet;for(let i=0;i<200;i++){pet=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('index.html'));if(pet&&await pet.webContents.executeJavaScript('assetsReady'))break;await sleep(100);}
  const area=screen.getDisplayMatching(pet.getBounds()).workArea,position={x:area.x+Math.round(area.width/2)-150,y:area.y+area.height-360},report=[];
  for(const distance of [90,-128,40,-160]){
   const direction=Math.sign(distance),steps=Math.round(Math.abs(distance)/40);
   const testWalk=main.startTestWalk(position,distance);const samples=[];let previous=testWalk.startX,previousPhase=0;
   for(let i=0;i<300;i++){
    await sleep(30);const state=main.walkState(),render=await pet.webContents.executeJavaScript(`(()=>{
     const p=PetMotion.flowPose(PetMotion.sample('right',600));
     return {elapsed:walkClock?.elapsed??null,offset:walkOffset,action:state.action,frame:paintedHit?.frame,atlas:paintedHit?.atlas,alignment:!!PetPoseAlignment.entries[[p.atlas,p.frame,p.nextFrame].join(':')]};
    })()`);
    assert.ok((state.bounds.x-previous)*direction>=0,'native position must not jump backward');previous=state.bounds.x;
    if(state.target!==null&&render.elapsed!==null){assert.ok(render.elapsed>=previousPhase);previousPhase=render.elapsed;assert.ok(Math.abs(render.elapsed-state.travel/Math.abs(distance)*steps*480)<55,'gait phase must follow travelled distance');}
    samples.push({...state,render,at:Date.now()});if(state.target===null)break;
   }
   assert.equal(main.walkState().target,null,'walk must reach endpoint');assert.equal(pet.getBounds().x,testWalk.target);
   assert.ok(samples.some(s=>s.travel>0&&s.render.alignment),'real movement must use enabled interpolation');
   const cadence=samples.filter(s=>s.render.atlas==='inbetween-walk'&&s.render.elapsed!==null);
   assert.ok(new Set(cadence.map(s=>s.render.frame)).size>=Math.min(7,steps*6),'legs must move throughout the route');
   const lastPhase=cadence.at(-1).render.elapsed;
   assert.ok(lastPhase>steps*480-100,`finish the last step before turning: ${lastPhase} of ${steps*480} ms`);
   // IPC may already contain the first fractional offset before the next paint.
   // The observable invariant is the native window remains still during the turn.
   const turning=samples.filter(s=>s.render.action===(direction===1?'right':'left')&&s.render.atlas?.startsWith('motion-turn'));
   assert.ok(turning.length>0&&turning.every(s=>s.bounds.x===testWalk.startX),'turn in place');
   await sleep(100);assert.equal(await pet.webContents.executeJavaScript('walkClock'),null,'stop must reset walking phase');
   assert.equal(main.walkState().action,direction===1?'stop-right':'stop-left');
   await sleep(400);
   assert.equal(await pet.webContents.executeJavaScript('paintedHit.atlas'),'idle-front');
   assert.equal(pet.getBounds().x,testWalk.target,'settling must not move the window');
   report.push({distance,samples});
  }
  main.startTestWalk(position,160);await sleep(865);
  await pet.webContents.executeJavaScript("api.interact('pet');true");
  await sleep(65);
  assert.equal(main.walkState().action,'stop-right');
  const stoppedAt=pet.getBounds().x;
  await sleep(640);
  assert.equal(main.walkState().action,'happy');
  assert.equal(pet.getBounds().x,stoppedAt);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log('Actual left/right walking, monotonic displacement, distance-driven gait and stop reset passed');
 }catch(e){console.error(e);process.exitCode=1;}finally{app.once('will-quit',()=>app.exit(process.exitCode||0));app.quit();}});
}
