'use strict';
const sharp=require('sharp');

function rgbToHsv(r,g,b){
 r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;let h=0;
 if(delta){if(max===r)h=60*(((g-b)/delta)%6);else if(max===g)h=60*((b-r)/delta+2);else h=60*((r-g)/delta+4);}
 return {h:(h+360)%360,s:max?delta/max:0,v:max};
}
function hsvToRgb(h,s,v){
 const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r=0,g=0,b=0;
 if(h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;}
 return [r+m,g+m,b+m].map(value=>Math.max(0,Math.min(255,Math.round(value*255))));
}
const quantile=(values,p)=>values[Math.min(values.length-1,Math.floor((values.length-1)*p))];
function paletteSamples(data,info){
 const hues=[],saturations=[];
 for(let y=0;y<info.height;y+=4)for(let x=0;x<info.width;x+=4){
  const i=(y*info.width+x)*4;if(data[i+3]<200)continue;
  const {h,s,v}=rgbToHsv(data[i],data[i+1],data[i+2]);
  if(h>=200&&h<360&&s>.2&&v>.16&&v<.97){hues.push(h);saturations.push(s);}
 }
 if(!hues.length)throw Error('No blue character colors found for palette normalization');
 hues.sort((a,b)=>a-b);saturations.sort((a,b)=>a-b);
 return {hues,saturations,medianHue:quantile(hues,.5),medianSaturation:quantile(saturations,.5)};
}
function makeLut(source,target,length){
 const raw=[0,.1,.25,.5,.75,.9,.95,.98,.99,.995,.999,1].map(p=>[quantile(source,p),quantile(target,p)]),points=[];
 for(const [x,y]of raw){
  const last=points.at(-1);if(last?.x===x){last.sum+=y;last.count++;last.y=last.sum/last.count;}
  else points.push({x,y,sum:y,count:1});
 }
 const lut=new Float32Array(length);let segment=0;
 for(let i=0;i<length;i++){
  while(segment<points.length-2&&i>points[segment+1].x)segment++;
  const {x:x0,y:y0}=points[segment],{x:x1,y:y1}=points[segment+1],ratio=(i-x0)/Math.max(.0001,x1-x0);
  lut[i]=Math.max(points[0].y,Math.min(points.at(-1).y,y0+(y1-y0)*ratio));
 }
 return lut;
}
async function normalizeFrames(frames,reference,{perImage=false}={}){
 const ref=await sharp(reference).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const target=paletteSamples(ref.data,ref.info),images=[];
 for(const frame of frames)images.push(await sharp(frame).ensureAlpha().raw().toBuffer({resolveWithObject:true}));
 const channels=images.map(({data,info})=>paletteSamples(data,info)),hues=channels.flatMap(x=>x.hues).sort((a,b)=>a-b),saturations=channels.flatMap(x=>x.saturations).sort((a,b)=>a-b);
 const source={medianHue:quantile(hues,.5),medianSaturation:quantile(saturations,.5)};
 const makePalette=profile=>({
  hueLut:makeLut(profile.hues,target.hues,360),
  satLut:makeLut(profile.saturations.map(x=>x*255),target.saturations.map(x=>x*255),256),
 });
 const shared=makePalette({hues,saturations}),palettes=perImage?channels.map(makePalette):images.map(()=>shared);
 const output=[];
 for(const [index,{data,info}]of images.entries()){
  const {hueLut,satLut}=palettes[index];
  for(let i=0;i<data.length;i+=4){
   if(data[i+3]<16)continue;
   const color=rgbToHsv(data[i],data[i+1],data[i+2]);
   if(color.h<200||color.s<.2||color.v<.16||color.v>.97)continue;
   let [r,g,b]=hsvToRgb(hueLut[Math.min(359,Math.floor(color.h))],satLut[Math.min(255,Math.round(color.s*255))]/255,color.v);
   // 分位映射会把极少数杂色推成亮洋红；设定图没有这种角色色，归回标准蓝相。
   if(r>180&&r>g+80&&b>g+80)[r,g,b]=hsvToRgb(target.medianHue,satLut[Math.min(255,Math.round(color.s*255))]/255,color.v);
   data[i]=r;data[i+1]=g;data[i+2]=b;
  }
  output.push(await sharp(data,{raw:info}).png().toBuffer());
 }
 return {frames:output,report:{reference:{medianHue:target.medianHue,medianSaturation:target.medianSaturation},source,frames:frames.length,perImage}};
}
// Compare the upper 200/512 of the visible figure. A white apron, food or
// an open book should not affect hair brightness when the pose changes.
function balanceBlues(sheet,size,reference){
 const {data,width,height}=sheet;
 for(let y0=0;y0<height;y0+=size)for(let x0=0;x0<width;x0+=size){
  const values=[];
  let top=size;
  for(let y=0;y<Math.min(size,top+size*200/512);y+=2)for(let x=0;x<size;x+=2){
   const p=((y+y0)*width+x+x0)*4;
   if(data[p+3]<200)continue;
   top=Math.min(top,y);
   const {h,s,v}=rgbToHsv(data[p],data[p+1],data[p+2]);
   if(h>=210&&h<260&&s>.21&&v>.165&&v<.95)values.push(v);
  }
  if(!values.length)continue;
  const level=quantile(values.sort((a,b)=>a-b),.5);
  if(reference===undefined)return level;
  const change=reference-level;
  if(Math.abs(change)<1/255)continue;
  for(let y=y0;y<y0+size;y++)for(let x=x0;x<x0+size;x++){
   const p=(y*width+x)*4;
   if(data[p+3]<16)continue;
   const {h,s,v}=rgbToHsv(data[p],data[p+1],data[p+2]);
   if(h<200||h>270||s<.12||v<=.10||v>=.97)continue;
   // Preserve black line art, catchlights and near-white trim.
   const strength=Math.min(1,(v-.10)/.32,(.97-v)/.22,(s-.12)/.18);
   const factor=1+change*strength/v;
   for(let k=0;k<3;k++)data[p+k]=Math.round(data[p+k]*factor);
  }
 }
}
module.exports={normalizeFrames,balanceBlues};
