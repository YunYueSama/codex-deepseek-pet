'use strict';
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {protocol,net}=require('electron');
protocol.registerSchemesAsPrivileged([{scheme:'whalepet',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
module.exports=function register(root){
 const resources=new Set(['index.html','styles.css','fonts.css','app.js','flow.js','atlas-cache.js','decode-worker.js','motion.js']);
 protocol.handle('whalepet',request=>{
  const url=new URL(request.url),p=url.pathname;
  const allowed=p==='/packages/core/motion.js'||(p.startsWith('/apps/desktop/src/renderer/')&&resources.has(path.posix.basename(p)))||
    /^\/assets\/whale\/(motion-flow\.(png|js)|v4\/(manifest\.v4\.json|hitmasks\.bin|[a-z0-9-]+\.webp))$/.test(p)||
    /^\/assets\/fonts\/[a-zA-Z0-9._-]+\.woff2$/.test(p);
  if(url.host!=='local'||request.method!=='GET'||!allowed)return new Response(null,{status:404});
  return net.fetch(pathToFileURL(path.join(root,p)).href);
 });
};
