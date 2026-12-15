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
 const files=fs.readdirSync(atlasDir).filter(name=>name.endsWith('.png')).sort();
 for(const name of files){const actual=await profile(path.join(atlasDir,name));
  assert.ok(Math.abs(actual.hue-reference.hue)<=3,`${name} hue ${actual.hue.toFixed(1)}° vs standard ${reference.hue.toFixed(1)}°`);
  assert.ok(Math.abs(actual.saturation-reference.saturation)<=.04,`${name} saturation ${actual.saturation.toFixed(3)} vs standard ${reference.saturation.toFixed(3)}`);
  assert.ok(Math.abs(actual.purpleShare-reference.purpleShare)<=.006,`${name} saturated purple share ${(actual.purpleShare*100).toFixed(2)}% vs standard ${(reference.purpleShare*100).toFixed(2)}%`);
 }
});

test('every packaged pose matches idle hair brightness, with stable height for standing actions',async()=>{
 const manifest=require('../assets/whale/v4/manifest.v4.json');
 let idle;
 const standing=new Set(['idle-front','motion-turn','motion-turn-left','inbetween-walk','dense-idle','dense-eat','dense-wave','dense-sneak','dense-dance','work-think','work-feedback','story-meal','story-hum','story-tail','story-token','actions']);
 for(const name of ['idle-front',...Object.keys(manifest.atlases).filter(a=>a!=='idle-front')]){
  const {columns,frames}=manifest.atlases[name],size=256;
  const {data,info}=await sharp(path.join(atlasDir,'v4',name+'-256.webp')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(const [i,frame] of frames.entries()){
   let top=size,base=0;const blue=[];
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const p=((Math.floor(i/columns)*size+y)*info.width+i%columns*size+x)*4;
    if(data[p+3]<180)continue;
    top=Math.min(top,y);base=y;
    if(y>=top+100)continue;
    const c=hsv(data[p],data[p+1],data[p+2]);
    if(c.h>=210&&c.h<260&&c.s>.21&&c.v>.165&&c.v<.95)blue.push(c.v);
   }
   const id=name+'/'+frame,height=base-top+1;
   assert.ok(blue.length>1000,id+' needs a visible head');
   const value=blue.sort((a,b)=>a-b)[Math.floor(blue.length/2)];
   idle??={value,height};
   assert.ok(Math.abs(value-idle.value)<=.035,id+' hair brightness drift '+(value-idle.value).toFixed(3));
   // The apology bow and curtsy lower the head while both shoes stay planted.
   if(name==='reactions'||name==='relax')assert.ok(Math.abs(base-235)<=2,id+' moved off the floor');
   if(standing.has(name)||(name==='reactions'&&frame!==15)||(name==='relax'&&frame<12)){
    assert.ok(Math.abs(height-idle.height)<=5,id+' standing height '+height+' vs '+idle.height);
    assert.ok(Math.abs(base-235)<=2,id+' moved off the floor');
   }
  }
 }
});
