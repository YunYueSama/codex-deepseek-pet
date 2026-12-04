'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startBridge}=require('../apps/desktop/src/main/host-bridge.cjs'),{memoryStore}=require('../apps/desktop/src/main/local-memory.cjs');
const {Companion}=require('../packages/core/behavior.cjs');
test('real tool and failure events close the dictionary without playing an obsolete success',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'whale-v4-'));let now=0;
 const brain=new Companion({now:()=>now});
 const bridge=await startBridge(dir,e=>brain.hostEvent(e));
 t.after(()=>{bridge.close();fs.rmSync(dir,{recursive:true,force:true});});
 const {port,token}=JSON.parse(fs.readFileSync(path.join(dir,'bridge.json')));
 const post=(type,auth=token)=>fetch('http://127.0.0.1:'+port+'/events',{method:'POST',headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},body:JSON.stringify({type})});
 assert.equal((await post('task.tool_call','invalid')).status,403);
 assert.equal((await (await post('task.tool_call')).json()).displayed,true);assert.equal(brain.action,'dictionary');
 now=350;await post('task.succeeded');assert.equal(brain.action,'story-recover');assert.ok(brain.until-now<=1800);
 await post('task.failed');now=brain.until;brain.tick();assert.equal(brain.action,'recheck');
 brain.panelOpen=true;assert.equal((await (await post('task.succeeded')).json()).displayed,false);
});
test('reopening local history keeps only the recent text and clearing also removes notes',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'whale-history-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const store=memoryStore(dir),turns=Array.from({length:22},(_,i)=>({role:i%2?'assistant':'user',content:String(i)}));
 store.save(turns);store.saveNotes('喜欢安静');const reopened=memoryStore(dir);
 assert.deepEqual(reopened.load(),turns.slice(-20));assert.equal(reopened.notes(),'喜欢安静');
 reopened.clear();assert.deepEqual(store.load(),[]);assert.equal(store.notes(),'');
});
