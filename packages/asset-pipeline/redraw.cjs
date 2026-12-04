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
 files.forEach((f,i)=>fs.writeFileSync(f,frames[i]));
 const sharp=require('sharp');await sharp(path.join(root,'assets/whale/idle-front.png')).extract({left:0,top:0,width:512,height:512}).png().toFile(path.join(root,'assets/whale/portrait.png'));
}
main().catch(e=>{console.error(e);process.exitCode=1});
