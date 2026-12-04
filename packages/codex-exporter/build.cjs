'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),sharp=require('sharp');
const root=path.resolve(__dirname,'../..'),source=path.join(root,'assets/whale/v4'),dest=path.join(root,'codex-deepseek-pet');
async function build(){
 const manifest=JSON.parse(await fs.readFile(path.join(source,'manifest.v4.json'),'utf8'));
 const tiles=[];
 async function place(name,frame,col,row,flip=false){
  const meta=manifest.atlases[name],i=meta.frames.indexOf(frame);
  if(i<0)throw Error('Unregistered Codex frame: '+name+'/'+frame);
  const crop=await sharp(path.join(source,name+'-192.webp')).extract({left:i%meta.columns*192,top:Math.floor(i/meta.columns)*192,width:192,height:192}).png().toBuffer();
  tiles.push({input:flip?await sharp(crop).flop().png().toBuffer():crop,left:col*192,top:row*208+16});
 }
 for(const [row,[id,length]] of [['idle',6],['right',8],['left',8],['wave',4],['jump',5],['sorry',8],['think',6],['dictionary',6],['understood',6]].entries()){
  const sequence=manifest.clips[id].frames;
  for(let col=0;col<length;col++){
   const [name,f]=sequence[Math.min(sequence.length-1,Math.floor(col*sequence.length/length))];
   await place(name,id==='idle'&&col===4?1:f,col,row,id==='left');
  }
 }
 const save=(rows,name)=>sharp({create:{width:1536,height:rows*208,channels:4,background:'#00000000'}}).composite(tiles).webp({lossless:true}).toFile(path.join(dest,name));
 await save(9,'spritesheet-web.webp');
 for(let i=0;i<16;i++)await place('idle-front',0,i%8,9+Math.floor(i/8));
 await save(11,'spritesheet.webp');
}
build().catch(e=>{console.error(e);process.exitCode=1;});
