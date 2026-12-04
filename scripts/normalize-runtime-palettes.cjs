'use strict';
const fs=require('node:fs'),path=require('node:path');
const {normalizeFrames}=require('./story-palette.cjs');

const root=path.join(__dirname,'..'),atlasDir=path.join(root,'assets/whale');
const reference=path.join(root,'design/character-standard.png');
async function main(){
  // 待机与所有动作都使用同一角色蓝色；运动场图是灰度数据，不参加调色。
  const files=process.argv.includes('--portrait-only')?['portrait.png']:
    fs.readdirSync(atlasDir).filter(name=>name.endsWith('.png')&&name!=='motion-flow.png').sort();
  const normalized=await normalizeFrames(files.map(name=>path.join(atlasDir,name)),reference,{perImage:true});
  for(let i=0;i<files.length;i++){
    const target=path.join(atlasDir,files[i]),temporary=`${target}.${process.pid}.tmp`;
    await fs.promises.writeFile(temporary,normalized.frames[i]);
    await fs.promises.rename(temporary,target);
  }
  console.log(`统一 ${files.length} 张角色动作图集的蓝紫色相与饱和度：${JSON.stringify(normalized.report)}`);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
