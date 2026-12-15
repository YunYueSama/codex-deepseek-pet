'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),{STEP_PX,clips,tracks,recoveryClip}=require('../packages/core/motion.js');
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
const inputs=Object.values(clips).filter(c=>c.atlas!=='legacy'&&c.frames.length>1&&(!tracks[c.atlas]||c.atlas==='inbetween-sleep'));
for(const [id,c] of Object.entries(clips)){
 if(!c.hold||!recoveryClip(id,0))continue;
 let at=0;
 for(const ms of c.times){inputs.push(recoveryClip(id,at));at+=ms;}
}
for(const [atlas,{anchors,slots,otherFoot}] of Object.entries(tracks)){
 const frames=anchors.map(i=>slots[i%slots.length]);
 // Walking follows a known stride. Tracking the face here would make the
 // supporting shoe slide between cels, especially at the loop boundary.
 const group={atlas,frames,loop:false};
 if(atlas===clips.right.atlas)group.travel=2*STEP_PX/300/slots.length;
 inputs.push(group);
 if(otherFoot!==undefined)inputs.push({atlas,frames:[frames.at(-2),otherFoot],loop:false});
}
for(const c of Object.values(clips)){
 if(c.atlas!=='legacy')continue;
 for(let i=0;i<c.frames.length-1;i++){
  const a=c.frames[i],b=c.frames[i+1],atlas=a>=16?'expressions':'actions';
  if((b>=16?'expressions':'actions')===atlas)inputs.push({atlas,frames:[a%16,b%16],loop:false});
 }
}
fs.writeFileSync(path.join(root,'artifacts/flow-input.json'),JSON.stringify(inputs));
const localPython=path.join(root,'artifacts/flow-tools/Scripts/python.exe');
const python=process.env.PET_FLOW_PYTHON||(fs.existsSync(localPython)?localPython:'python');
execFileSync(python,[path.join(__dirname,'analyze-motion-flow.py')],{stdio:'inherit',windowsHide:true});
