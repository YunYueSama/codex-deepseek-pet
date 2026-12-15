'use strict';

// The upper cels carry the original hair, sleeve and skirt animation. Draw both
// legs behind their hem at build time. The player still paints one intact cel.
const sharp=require('sharp');
const {PNG}=require('pngjs');
const {STEP_PX,clips}=require('../core/motion.js');
const cell=512,floor=472,travel=2*STEP_PX*cell/300;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const curve=(t,a,b)=>smooth((t-a)/(b-a));

// Phase zero is heel strike. The sole moves backwards at precisely the speed
// of the window until push-off. Transfer the footprint by one full stride only
// while airborne, with matching position and velocity at both ground contacts.
function shoe(phase,hip){
 const swing=curve(phase,.55,.955);
 const advance=travel*(.25-phase+swing);
 const lift=curve(phase,.55,.68)*(1-curve(phase,.74,.955));
 const angle=32*curve(phase,.444,.638)-46*curve(phase,.638,.893)+14*curve(phase,.893,1.048)
  -14*(1-curve(phase+1,.893,1.048));
 const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
 // Roll over the toe at push-off, then over the heel on contact.
 const pivot=angle>0?27:-16;
 return {x:hip+advance+pivot*(1-cos),y:floor-pivot*sin-lift*13,angle,cos,sin,lift};
}

function leg(phase,near,turn){
 const hip=near?251:261;
 // During the last part of the turn the shoes rotate into profile and the
 // feet close. The sideways stride only starts once the window starts moving.
 const closing=turn!==undefined;
 const width=closing ? .74+.26*turn : 1;
 const {x,y,angle,cos,sin,lift}=closing
  ?shoe(.25,hip+(near?-29:2)*(1-turn))
  :shoe(phase,hip);
 const ax=x+16*sin,ay=y-16*cos;
 // The knee leads the swing. Its upper contour is always hidden by the
 // petticoat. The ankle and strap overlap inside the shoe, even at toe-off.
 const knee=hip+(x-hip)*.16+lift*9;
 const slope=Math.atan2(knee-ax,ay-378)*180/Math.PI;
 const hem=-34+lift*3;
 const ink=near?'#211d34':'#262039';
 return `<g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.65">
  <g transform="translate(${ax},${ay}) rotate(${slope})">
   <path fill="${near?'#f2c6b9':'#cf9f9a'}" d="M-18 -72 Q-20 -51 -18 -22 L18 -22 Q20 -47 18 -72Z"/>
   <path fill="${near?'#d29a94':'#af7b80'}" stroke="none" d="M-17 -70H17V-45Q3 -47 -16 -41Z"/>
   <path fill="url(#${near?'stocking':'shade'})" d="M-18 ${hem} Q-17 -24 -17 -14 Q-17 4 -13 9L14 9Q18 -9 18 ${hem}Z"/>
   <path stroke="none" fill="#a7a0ba" opacity=".46" d="M-17 ${hem+2}Q-17 -12 -14 4L-7 5Q-13 -12 -10 ${hem+5}Z"/>
   <path stroke="#a495ac" stroke-width="1.3" fill="${near?'#fffaf7':'#e4deea'}" d="M-18 ${hem-3}q4 -3 8 0q4 3 8 0q4 -2 8 0q5 2 12 -1l0 6q-5 4 -9 1q-4 3 -9 0q-5 3 -9 0q-5 3 -9 0Z"/>
   <path stroke="none" fill="#ceb8c0" opacity=".52" d="M-17 ${hem+3}q5 3 9 0q4 3 8 0q6 2 10 0q5 3 7 -1v4q-18 5 -34 0Z"/>
  </g>
  <g transform="translate(${x},${y}) rotate(${angle}) scale(${width} 1)">
   <path fill="url(#${near?'shoe':'farShoe'})" d="M-18 -25Q-9 -20 5 -21Q16 -28 25 -25Q35 -22 34 -11Q34 -3 23 -2L-14 -2Q-20 -3 -20 -9Q-21 -19 -18 -25Z"/>
   <path d="M-19 -9Q-5 -5 18 -7Q30 -7 34 -12Q34 -5 29 -3Q24 -1.3 13 -1.3L-13 -1.3Q-20 -1 -19 -9Z" fill="#191f3c" stroke-width="2.3"/>
   <path d="M4 -21Q14 -32 23 -25Q18 -18 4 -21Z" stroke-width="1.8" fill="${near?'#fff4e7':'#dfdae0'}"/>
   <path d="M3 -22Q7 -30 15 -28L18 -26Q10 -26 8 -20Z" fill="#434978" stroke-width="1.6"/>
   <circle cx="7" cy="-23" r="1.6" fill="#edc487" stroke="none"/>
   <path d="M23 -22Q29 -22 30 -18Q26 -20 22 -19Z" fill="#8289ac" opacity=".82" stroke="none"/>
  </g>
 </g>`;
}
function legs(t,turn){
 return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
  <defs>
   <linearGradient id="stocking"><stop stop-color="#c2b9cc"/><stop offset=".49" stop-color="#f5f2f2"/><stop offset="1" stop-color="#fffaf7"/></linearGradient>
   <linearGradient id="shade"><stop stop-color="#a49bb1"/><stop offset=".58" stop-color="#d7d1dc"/><stop offset="1" stop-color="#e9e4e9"/></linearGradient>
   <linearGradient id="shoe"><stop stop-color="#282846"/><stop offset=".6" stop-color="#393f70"/><stop offset="1" stop-color="#30345a"/></linearGradient>
   <linearGradient id="farShoe"><stop stop-color="#212039"/><stop offset="1" stop-color="#35385d"/></linearGradient>
  </defs>
  ${leg((t+.75)%1,false,turn)}${leg((t+.25)%1,true,turn)}</svg>`);
}

// Lower edge of the white petticoat at the centre of each source drawing.
// Trace the actual dark hem just below the lace, including its scallops.
// Hair extends farther down on the left and must remain in the silhouette.
const centre=[414,411,408,408,411,412,410,412,411,409,408,409,410,408,409,409,411,411,411,411,412,412,409,409,409,408,408,408];
const eye=[257,255,252,253,256,256,253,252,252,252,252,251,253,252,253,253,255,255,254,255,257,257,254,253,252,253,253,253];
function upperCel(sheet,index,turn){
 const {seam=centre[index],left=false}=turn||{};
 const tile=new PNG({width:cell,height:cell});
 const sx=index%4*cell,sy=Math.floor(index/4)*cell;
 if(left)for(let x=0;x<cell;x++)PNG.bitblt(sheet,tile,sx+cell-1-x,sy,1,cell,x,0);
 else PNG.bitblt(sheet,tile,sx,sy,cell,cell,0,0);
 for(let x=166;x<361;x++){
  const g=y=>{
   const i=(y*cell+x)*4;
   return tile.data[i+3]<65?255:tile.data[i+1];
  };
  const estimate=seam-(x<274 ? .0025 : .0032)*(x-274)**2;
  let edge=Math.round(estimate),score=-Infinity;
  for(let y=edge-6,end=edge+6;y<=end;y++){
   const contrast=(g(y-3)+g(y-2))*.5-g(y);
   const s=contrast-5*Math.abs(estimate-y);
   if(g(y)<112&&s>score){edge=y;score=s;}
  }
  // At the two corners the lace parts from the hair. Stop at the first
  // transparent gap so no detached fragments of the old shoe can remain.
  let last=x>=332?411:edge+1;
  if(x<(turn?207:197))last=turn?421:411;
  for(let y=388;y<=last;y++){
   if(tile.data[(y*cell+x)*4+3]<20){last=y-1;break;}
  }
  tile.data[(last*cell+x)*4+3]*=.7;
  for(let y=last+1;y<cell;y++)tile.data[(y*cell+x)*4+3]=0;
 }
 return tile;
}
async function compose(body,t,turn){
 const data=await sharp(legs(t,turn),{density:216}).resize(cell,cell)
  .composite([{input:body.data,raw:{width:cell,height:cell,channels:4}}])
  .raw().toBuffer();
 return {width:cell,height:cell,data};
}
async function turnCels(sheet,left){
 // Source drawing, height of the lace, progress towards the profile pose.
 const poses=[[28,406,.38],[30,401,.72]];
 for(const [index,seam,turn] of poses){
  const tile=await compose(upperCel(sheet,index,{seam,left}),0,turn);
  const dx=index%4*cell,dy=Math.floor(index/4)*cell;
  if(left)for(let x=0;x<cell;x++)PNG.bitblt(tile,sheet,cell-1-x,0,1,cell,dx+x,dy);
  else PNG.bitblt(tile,sheet,0,0,cell,cell,dx,dy);
 }
}
// The near hand comes forward with the far shoe. Give the arm more time to
// pass the apron and less time at the ends of the swing.
const beats=[0,3,6,8,10,12,13,14,15,16,17,18,21,25,28,30,33,35,37,39,41,43,45,47,49,51,53,56];
async function walkCels(sheet){
 const count=clips.right.frames.length;
 const output=new PNG({width:4*cell,height:Math.ceil(count/4)*cell});
 const upper=beats.map((_,i)=>upperCel(sheet,i));
 for(let i=0;i<count;i++){
  // Pose 1 has the arm hanging at mid-stance. Pose 0 leads into it at the seam.
  const t=i/count,k=(beats.findLastIndex(at=>at<=i)+1)%beats.length;
  const torso=upper[k];
  const dy=Math.round(254-2.5*Math.cos(4*Math.PI*t)-eye[k]);
  const body=new PNG({width:cell,height:cell});
  PNG.bitblt(torso,body,0,Math.max(0,-dy),cell,cell-Math.abs(dy),0,Math.max(0,dy));
  PNG.bitblt(await compose(body,t),output,0,0,cell,cell,i%4*cell,Math.floor(i/4)*cell);
 }
 return output;
}
module.exports={walkCels,turnCels};
