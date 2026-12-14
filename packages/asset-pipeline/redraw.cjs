'use strict';
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const {normalizeFrames,balanceBlues}=require('../../scripts/story-palette.cjs');
const root=path.resolve(__dirname,'../..');
async function main(){
 const local=path.join(root,'artifacts/flow-tools/Scripts/python.exe');
 execFileSync(process.env.PET_FLOW_PYTHON||(fs.existsSync(local)?local:'python'),[path.join(__dirname,'register-art.py')],{stdio:'inherit'});
 const names=require('../core/motion.js').atlasNames();
 const sources=names.map(name=>path.join(root,'artifacts/registered-art',name+'.png'));
 const {frames}=await normalizeFrames(sources,path.join(root,'design/character-standard.png'),{perImage:true});
 // Per-sheet colour correction must not recolour shared entry/exit drawings.
 const {PNG}=require('pngjs');
 const index=name=>names.indexOf(name);
 const idle=PNG.sync.read(frames[index('idle-front')]);
 const level=balanceBlues(idle,512);
 const walk=PNG.sync.read(frames[index('inbetween-walk')]);
 balanceBlues(walk,512,level);
 frames[index('inbetween-walk')]=PNG.sync.write(walk);
 const sharp=require('sharp'),{tracks}=require('../core/motion.js');
 const small=PNG.sync.read(await sharp(frames[index('idle-front')]).extract({left:0,top:0,width:512,height:512}).resize(384).png().toBuffer());
 for(const [at,atlas] of names.entries()){
  const track=tracks[atlas];
  if(track?.loop||atlas==='idle-front')continue;
  const sheet=PNG.sync.read(frames[at]),size=sheet.width/4;
  balanceBlues(sheet,size,level);
  const neutral=track?[track.slots[track.anchors[0]]]:({actions:[0],'work-think':[0],'work-feedback':[12]})[atlas]||[];
  if(track&&!['motion-turn','motion-turn-left','inbetween-sleep'].includes(atlas))neutral.push(track.slots.at(-1));
  if(atlas==='dense-idle')neutral.push(20);
  for(const id of neutral)PNG.bitblt(size===384?small:idle,sheet,0,0,size,size,id%4*size,Math.floor(id/4)*size);
  if(track?.otherFoot!==undefined){
   // Whichever leg passes last must also start the turn back to idle.
   for(const [id,sourceY] of [[track.slots.at(-1),0],[track.otherFoot,4*512]]){
    const left=id%4*512,top=Math.floor(id/4)*512;
    if(atlas==='motion-turn')PNG.bitblt(walk,sheet,0,sourceY,512,512,left,top);
    else for(let x=0;x<512;x++)PNG.bitblt(walk,sheet,511-x,sourceY,1,512,left+x,top);
   }
  }
  frames[at]=PNG.sync.write(sheet);
 }
 names.forEach((name,i)=>fs.writeFileSync(path.join(root,'assets/whale',name+'.png'),frames[i]));
 await sharp(path.join(root,'assets/whale/idle-front.png')).extract({left:0,top:0,width:512,height:512}).png().toFile(path.join(root,'assets/whale/portrait.png'));
}
main().catch(e=>{console.error(e);process.exitCode=1});
