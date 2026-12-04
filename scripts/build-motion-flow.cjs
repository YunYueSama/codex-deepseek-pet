'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),{clips,tracks,recoveryClip}=require('../packages/core/motion.js');
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
const names=['think','dictionary','waiting','understood','recheck','right','wave','eat','hum','jump','land','sleep','wake','dance','sneak','meal-break','token-game','tail-sway','shift','settle','stretch','hungry','proud','protest','sad','surprise'];
const inputs=names.map(k=>clips[k]).filter(c=>!tracks[c.atlas]||c.atlas==='inbetween-sleep');
for(const id of ['dictionary','think','waiting']){
 let at=0;
 for(const ms of clips[id].times){inputs.push(recoveryClip(id,at));at+=ms;}
}
for(const [atlas,{anchors,slots}] of Object.entries(tracks)){
 const frames=anchors.map(i=>slots[i%slots.length]);
 inputs.push({atlas,frames,loop:false});
}
const turn=Array.from({length:9},(_,i)=>i);
inputs.push({atlas:'motion-turn',frames:turn,loop:false},{atlas:'motion-turn',frames:turn.slice().reverse(),loop:false});
for(const name of ['review','peek','shock','pout','sorry']){
 const c=clips[name];
 for(let i=0;i<c.frames.length-1;i++){
  const a=c.frames[i],b=c.frames[i+1],atlas=a>=16?'expressions':'actions';
  if((b>=16?'expressions':'actions')===atlas)inputs.push({atlas,frames:[a%16,b%16],loop:false});
 }
}
fs.writeFileSync(path.join(root,'artifacts/flow-input.json'),JSON.stringify(inputs));
const localPython=path.join(root,'artifacts/flow-tools/Scripts/python.exe');
const python=process.env.PET_FLOW_PYTHON||(fs.existsSync(localPython)?localPython:'python');
execFileSync(python,[path.join(__dirname,'analyze-motion-flow.py')],{stdio:'inherit',windowsHide:true});
