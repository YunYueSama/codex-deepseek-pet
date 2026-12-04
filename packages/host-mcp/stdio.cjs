#!/usr/bin/env node
'use strict';
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),readline=require('node:readline');
const states=['thinking','tool_call','test_running','succeeded','failed'];
const definitions=[
 {name:'pet_notify_state',description:'Report the actual current task state to the local pet.',inputSchema:{type:'object',properties:{state:{type:'string',enum:states}},required:['state'],additionalProperties:false}},
 {name:'pet_say',description:'Display a short message on the local pet.',inputSchema:{type:'object',properties:{text:{type:'string',maxLength:110}},required:['text'],additionalProperties:false}}
];
async function dispatch(m){
 if(m.method==='initialize')return {protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'whale-pet',version:'2.0.4'}};
 if(m.method==='ping')return {};
 if(m.method==='tools/list')return {tools:definitions};
 if(m.method!=='tools/call')throw {code:-32601,message:'Unknown method'};
 const {name,arguments:args}=m.params||{};
 const event=name==='pet_notify_state'&&states.includes(args?.state)?{type:'task.'+args.state}:
  name==='pet_say'&&typeof args?.text==='string'&&args.text.trim()&&args.text.length<=110?{type:'pet.say',text:args.text}:null;
 if(!event)throw {code:-32602,message:'Invalid tool or arguments'};
 try{
  const info=JSON.parse(await fs.readFile(path.join(os.homedir(),'.codex-deepseek-pet/bridge.json'),'utf8'));
  if(!Number.isInteger(info.port)||info.port<1||info.port>65535)throw Error();
  const response=await fetch('http://127.0.0.1:'+info.port+'/events',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+info.token},body:JSON.stringify(event)});
  if(!response.ok)throw Error();
  const receipt=await response.json();
  return {content:[{type:'text',text:receipt.displayed?'桌宠已接受动作。':'桌宠已收到，目前保持安静。'}]};
 }catch{return {isError:true,content:[{type:'text',text:'无法连接桌宠，请先运行大肥鱼。'}]};}
}
(async()=>{
 for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
  let id=null;try{
   const m=JSON.parse(line);if(!Object.hasOwn(m,'id'))continue;id=m.id;
   const result=await dispatch(m);console.log(JSON.stringify({jsonrpc:'2.0',id,result}));
  }catch(e){console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:e.code||-32700,message:e.code?e.message:'Invalid JSON'}}));}
 }
})();
