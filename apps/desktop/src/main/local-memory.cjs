'use strict';
const fs=require('node:fs'),path=require('node:path');
function memoryStore(userData){
 const directory=path.join(userData,'memory'),file=path.join(directory,'chat.jsonl');
 const notesFile=path.join(directory,'notes.json');
 return {
  notes(){try{return JSON.parse(fs.readFileSync(notesFile,'utf8'));}catch(error){if(error.code==='ENOENT')return '';throw error;}},
  saveNotes(notes){fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(notesFile+'.tmp',JSON.stringify(notes),{mode:0o600});fs.renameSync(notesFile+'.tmp',notesFile);},
  clearNotes(){fs.rmSync(notesFile,{force:true});fs.rmSync(notesFile+'.tmp',{force:true});},
  load(){
   try{
    const rows=fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line));
    return rows.filter(m=>['assistant','user'].includes(m.role)&&typeof m.content==='string').slice(-20).map(({role,content})=>({role,content}));
   }catch(error){if(error.code==='ENOENT')return [];throw error;}
  },
  save(history){
   fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(file+'.tmp',history.slice(-20).map(m=>JSON.stringify({role:m.role,content:m.content})).join('\n'),{mode:0o600});
   fs.renameSync(file+'.tmp',file);
  },
  clear(){this.clearNotes();fs.rmSync(file,{force:true});fs.rmSync(file+'.tmp',{force:true});}
 };
}
module.exports={memoryStore};
