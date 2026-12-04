'use strict';
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const {normalizeFrames}=require('../../scripts/story-palette.cjs');
const root=path.resolve(__dirname,'../..');
async function main(){
 const local=path.join(root,'artifacts/flow-tools/Scripts/python.exe');
 execFileSync(process.env.PET_FLOW_PYTHON||(fs.existsSync(local)?local:'python'),[path.join(__dirname,'register-art.py')],{stdio:'inherit'});
 const files=require('../../packages/core/motion.js').atlasNames().map(s=>path.join(root,'assets/whale',s+'.png'));
 const {frames}=await normalizeFrames(files,path.join(root,'design/character-standard.png'),{perImage:true});
 // Per-sheet colour correction must not recolour shared entry/exit drawings.
 const {PNG}=require('pngjs');
 const index=name=>files.indexOf(path.join(root,'assets/whale',name+'.png'));
 const idle=PNG.sync.read(frames[index('idle-front')]),walk=PNG.sync.read(frames[index('inbetween-walk')]);
 for(const atlas of ['motion-turn','motion-turn-left','inbetween-sleep']){
  const at=index(atlas),sheet=PNG.sync.read(frames[at]);
  const first=require('../core/motion.js').tracks[atlas].slots[0];
  PNG.bitblt(idle,sheet,0,0,512,512,first%4*512,Math.floor(first/4)*512);
  if(atlas==='motion-turn')PNG.bitblt(walk,sheet,0,0,512,512,0,1024);
  if(atlas==='motion-turn-left')for(let x=0;x<512;x++)PNG.bitblt(walk,sheet,511-x,0,1,512,x,1024);
  frames[at]=PNG.sync.write(sheet);
 }
 files.forEach((f,i)=>fs.writeFileSync(f,frames[i]));
 const sharp=require('sharp');await sharp(path.join(root,'assets/whale/idle-front.png')).extract({left:0,top:0,width:512,height:512}).png().toFile(path.join(root,'assets/whale/portrait.png'));
}
main().catch(e=>{console.error(e);process.exitCode=1});
