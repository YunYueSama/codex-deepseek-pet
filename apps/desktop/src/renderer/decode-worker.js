'use strict';
self.onmessage=async({data:{name,size,meta}})=>{
 let sheet;const frames=[];
 try{
  const response=await fetch('../../../../assets/whale/v4/'+name+'-'+size+'.webp');
  if(!response.ok)throw Error('Missing atlas');
  sheet=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none'});
  for(let i=0;i<meta.frames.length;i++)frames.push(await createImageBitmap(sheet,i%meta.columns*size,Math.floor(i/meta.columns)*size,size,size,{premultiplyAlpha:'none'}));
  self.postMessage({name,size,frames},frames);
 }catch{frames.forEach(f=>f.close());self.postMessage({name,size,error:true});}
 finally{sheet?.close();}
};
