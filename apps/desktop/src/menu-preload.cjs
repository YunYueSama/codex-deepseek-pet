'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('menuApi',{
  onItems:callback=>{ipcRenderer.once('menu:items',(_event,items)=>callback(items));},
  choose:id=>ipcRenderer.send('menu:choose',id)
});
