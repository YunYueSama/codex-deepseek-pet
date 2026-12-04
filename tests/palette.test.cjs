'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const atlasDir=path.join(__dirname,'../assets/whale');
function hsv(r,g,b){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;let h=0;
 if(delta){if(max===r)h=60*(((g-b)/delta)%6);else if(max===g)h=60*((b-r)/delta+2);else h=60*((r-g)/delta+4);}
 return{h:(h+360)%360,s:max?delta/max:0,v:max};
}
async function profile(file){
 const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true}),hues=[],saturations=[];let purple=0;
 for(let y=0;y<info.height;y+=4)for(let x=0;x<info.width;x+=4){const i=(y*info.width+x)*4;if(data[i+3]<200)continue;const c=hsv(data[i],data[i+1],data[i+2]);
  if(c.h>=200&&c.h<360&&c.s>.2&&c.v>.16&&c.v<.97){hues.push(c.h);saturations.push(c.s);if(c.h>270)purple++;}}
 const median=values=>{values.sort((a,b)=>a-b);return values[Math.floor(values.length/2)];};
 assert.ok(hues.length>100,`${path.basename(file)} has no measurable blue character color`);
 return{hue:median(hues),saturation:median(saturations),purpleShare:purple/hues.length,pixels:hues.length,width:info.width,height:info.height};
}
test('runtime and Codex action sheets stay within the standard blue palette',async()=>{
 const reference=await profile(path.join(__dirname,'../design/character-standard.png'));
 const files=fs.readdirSync(atlasDir).filter(name=>name.endsWith('.png')&&name!=='motion-flow.png').sort();
 for(const name of files){const actual=await profile(path.join(atlasDir,name));
  assert.ok(Math.abs(actual.hue-reference.hue)<=3,`${name} hue ${actual.hue.toFixed(1)}° vs standard ${reference.hue.toFixed(1)}°`);
  assert.ok(Math.abs(actual.saturation-reference.saturation)<=.04,`${name} saturation ${actual.saturation.toFixed(3)} vs standard ${reference.saturation.toFixed(3)}`);
  assert.ok(Math.abs(actual.purpleShare-reference.purpleShare)<=.006,`${name} saturated purple share ${(actual.purpleShare*100).toFixed(2)}% vs standard ${(reference.purpleShare*100).toFixed(2)}%`);
 }
});
