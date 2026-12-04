'use strict';
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const types=['task.thinking','task.tool_call','task.test_running','task.succeeded','task.failed','pet.say'];
function validate(value){
 if(!types.includes(value?.type))return null;
 if(value.type!=='pet.say')return {type:value.type};
 if(typeof value.text!=='string'||!value.text.trim()||value.text.length>110)return null;
 return {type:'pet.say',text:value.text.trim()};
}
async function startBridge(directory,notify){
 const token=crypto.randomBytes(32).toString('hex'),subscribers=new Set();
 const server=http.createServer(async(req,res)=>{
  function end(code,body){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
  if(req.headers.origin||req.headers.host!=='127.0.0.1:'+server.address().port||req.headers.authorization!=='Bearer '+token)return end(403,{error:'forbidden'});
  if(req.url!=='/events')return end(404,{error:'unknown path'});
  if(req.method==='GET'){
   if(subscribers.size>=8)return end(503,{error:'too many subscribers'});
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});res.write(': connected\n\n');
   subscribers.add(res);res.on('close',()=>subscribers.delete(res));return;
  }
  if(req.method!=='POST')return end(405,{error:'expected POST or GET'});
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return end(415,{error:'expected JSON'});
  const chunks=[];let bytes=0;
  try{
   for await(const chunk of req){bytes+=chunk.length;if(bytes>2048)return end(413,{error:'event too large'});chunks.push(chunk);}
   const event=validate(JSON.parse(Buffer.concat(chunks).toString('utf8')));
   if(!event)return end(400,{error:'invalid event'});
   const displayed=Boolean(notify(event));const receipt={type:event.type,displayed};
   for(const client of subscribers)if(!client.write('data: '+JSON.stringify(receipt)+'\n\n'))client.destroy();
   end(200,receipt);
  }catch{if(!res.headersSent)end(400,{error:'invalid request'});}
 });
 server.requestTimeout=5000;
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const file=path.join(directory,'bridge.json'),port=server.address().port;
 try{
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  fs.writeFileSync(file+'.tmp',JSON.stringify({port,token}),{mode:0o600});fs.renameSync(file+'.tmp',file);
 }catch(e){server.close();throw e;}
 return {port,close(){for(const client of subscribers)client.end();server.close();server.closeAllConnections();fs.rmSync(file,{force:true});}};
}
module.exports={startBridge,types,validate};
