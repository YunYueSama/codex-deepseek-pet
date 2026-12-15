'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, globalShortcut, powerMonitor, safeStorage, desktopCapturer, dialog } = require('electron');
const { clampWindowBounds, fixedSizeBounds } = require('../../../../packages/core/geometry.cjs');
const { createSettingsStore, sanitizeSettings } = require('./settings.cjs');
const { createVault } = require('./vault.cjs');
const { Companion } = require('../../../../packages/core/behavior.cjs');
const { complete, endpoint } = require('./chat.cjs');
const { monitor } = require('../../../../packages/win32-host/environment.cjs');
const physics = require('../../../../packages/core/physics.cjs');
const {TURN_MS}=require('../../../../packages/core/motion.js');
const {destination,planWalk,walkAt}=require('../../../../packages/core/walk.cjs');
const registerViewport=require('./pet-protocol.cjs');
const root = path.join(__dirname, '../../../..');
const arg = key => process.argv.find(v => v.startsWith(`--${key}=`))?.slice(key.length + 3);
const testMode = Boolean(arg('test-user-data'));
// 保留既有用户设置与密钥目录，产品显示名调整不迁移用户数据。
app.setPath('userData',path.join(app.getPath('appData'),'codex-deepseek-pet'));
if (testMode) app.setPath('userData', path.resolve(arg('test-user-data')));
let pet, panel, quickMenu, tray, store, vault, settings, timer, stopMonitor, quitting = false, locked = false;
let drag = null, walk = null, nextWalk = Date.now() + 6000 + Math.random()*4000, previousTick = Date.now();
let context = {}, lastForeign = {}, lastPointer = '', lastState = '', lastPoll = 0, lastEnvironment = 0;
let controller = null, history = [], capture = null, captureAt = 0, autoVisionAt = Date.now() + 120000;
let ignored = false, pointerInside = false;
let visibleWindows = [], windowsSeen = 0, flight = null, support = null;
const {startBridge}=require('./host-bridge.cjs');
const {memoryStore}=require('./local-memory.cjs');
let hostBridge,memory,historyEpoch=0,notes='',summaryRequest=null,turnsSinceSummary=0;
const brain = new Companion();
// 仅隔离集成测试可读几何诊断；正式启动不暴露窗口数据或新增 IPC。
if(testMode)module.exports.nativeGeometry=()=>({age:Date.now()-windowsSeen,enabled:settings?.windowEdges,windows:visibleWindows});
if(testMode){
 module.exports.startTestWalk=(position,distance)=>{stopWalk();support=null;flight=null;settings.autoWander=true;brain.setMode('company');brain.away=false;brain.locked=false;brain.until=0;
  // 自动化测试不受宿主长时间无输入触发的休眠打断。
  lastEnvironment=Date.now()+60000;const start=safeBounds(position);pet.setBounds(start);const target=start.x+distance;startWalk(start.x,target);return {startX:start.x,target};};
 module.exports.walkState=()=>{
  const bounds=pet.getBounds();
  return {bounds,travel:walk?Math.abs(bounds.x-walk.plan.start+walk.position.offset):0,
   target:walk?.plan.target??null,action:brain.action,started:brain.started};
 };
}
// Windows 的透明宿主窗口至少为 32px；角色本身仍严格按百分比缩放。
const size = () => ({ width: Math.max(32,Math.round(300 * settings.scale)), height: Math.max(32,Math.round(360 * settings.scale)) });
const physicalSize = () => ({ ...size(), bodyWidth: 300 * settings.scale });
const publicSettings = () => ({ ...settings, savedNotes:notes, hasKey: Boolean(vault.get()) });
function send(window, channel, value) { if (window && !window.isDestroyed()) window.webContents.send(channel, value); }
function notify(text) { send(panel, 'pet:notice', text); }
function persist() { try { store.save(settings); return true; } catch { notify('设置暂时无法保存，请检查磁盘或目录权限。'); return false; } }
function savePosition() { if (pet && !pet.isDestroyed()) { const { x, y } = pet.getBounds(); settings.position = { x, y }; persist(); } }
function safeBounds(position) {
  const display = screen.getDisplayNearestPoint(position || screen.getCursorScreenPoint()); const s = size();
  return clampWindowBounds({ x: position?.x ?? display.workArea.x + display.workArea.width - s.width - 30,
    y: position?.y ?? display.workArea.y + display.workArea.height - s.height - 8, ...s }, display.workArea, Math.min(90,s.width,s.height));
}
function configureWindow(window) {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(false));
}
function bridgeOptions() { return { preload: path.join(root, 'apps/desktop/src/preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true, devTools: process.argv.includes('--dev') || testMode }; }
function setIgnore(value) { if (ignored !== value && pet) { ignored = value; pet.setIgnoreMouseEvents(value, { forward: true }); } }
function applySettings(login = false) {
  syncMonitor();
  if(settings.scale===0)pet.hide();
  pet.setAlwaysOnTop(settings.alwaysOnTop, 'floating'); setIgnore(settings.clickThrough || !pointerInside);
  if (login && !testMode) app.setLoginItemSettings(app.isPackaged ? { openAtLogin: settings.startAtLogin }
    : { openAtLogin: settings.startAtLogin, path: process.execPath, args: [root] });
  for (const w of [pet, panel]) send(w, 'pet:settings', publicSettings()); rebuildMenu();
}
function syncMonitor() {
  const needed = (!testMode || process.argv.includes('--test-native-edges')) && (settings.environment || settings.quietFullscreen || settings.vision || settings.windowEdges);
  if (!needed) { stopMonitor?.(); stopMonitor = null; context = {}; lastForeign = {}; visibleWindows=[];return; }
  if (stopMonitor) return;
  stopMonitor = monitor(value => {
    const toDip = w => ({ ...w, ...screen.screenToDipRect(null, { x:w.x, y:w.y, width:w.width, height:w.height }) });
    visibleWindows = (value.windows || []).filter(w=>w.pid!==process.pid).map(toDip); windowsSeen=Date.now();
    if (Number.isFinite(value.x)) value=toDip(value);
    const display = screen.getDisplayNearestPoint({ x: value.x || 0, y: value.y || 0 }).bounds;
    const priorPid=context.pid;context = { ...value, fullscreen: value.width >= display.width && value.height >= display.height };
    if(value.pid===process.pid && priorPid!==process.pid && lastForeign.handle)lastForeign.seen=Date.now();
    if (value.pid !== process.pid && value.handle) lastForeign = { ...value, seen: Date.now() };
  });
}
function openPanel(tab) {
  const navigate=()=>{ if(typeof tab==='string')send(panel,'companion:tab',tab); };
  if (!panel || panel.isDestroyed()) {
    panel = new BrowserWindow({ width: 990, height: 770, minWidth: 720, minHeight: 620, title: `蓝色大肥鱼桌宠 V${app.getVersion()}`,
      backgroundColor: '#f7f8fc', autoHideMenuBar: true, show: false, webPreferences: bridgeOptions() });
    configureWindow(panel); panel.loadFile(path.join(root, 'apps/desktop/src/renderer/companion.html'));
    panel.webContents.once('did-finish-load', () => { panel?.show(); navigate(); });
    panel.on('show',()=>{brain.panelOpen=true;stopWalk();});
    panel.on('hide',()=>{brain.panelOpen=false;});
    panel.on('close',()=>{controller?.abort();capture=null;});
    panel.on('closed',()=>{panel=null;brain.panelOpen=false;});
  } else { panel.show(); panel.focus(); navigate(); }
}
function interact(kind) {
  stopWalk();nextWalk=Date.now()+10000+Math.random()*8000;
  brain.interact(kind);
}
function changeMode(mode,minutes=25) {
  stopWalk();brain.setMode(mode,minutes);rebuildMenu();
  return brain.snapshot();
}
// The native tray and the pet menu share commands, so their checks, shortcuts
// and mode transitions always come from the live desktop state.
function menuItems() {
  const check=(id,label,checked,click)=>({id,label,type:'checkbox',checked,click});
  return [
    { id:'company', label:'打开控制台', click:()=>openPanel('company') },
    { id:'chat', label:'聊天', click:()=>openPanel('chat') },
    { id:'feed', label:'喂点心', click:()=>interact('feed') },
    { id:'play', label:'动作', click:()=>openPanel('play') },
    { type:'separator' },
    { id:'focus', label:brain.mode==='focus'?'结束专注':'专注 25 分钟', click:()=>changeMode(brain.mode==='focus'?'company':'focus') },
    check('quiet','安静模式',brain.mode==='quiet',()=>changeMode(brain.mode==='quiet'?'company':'quiet')),
    check('wander','自动散步',settings.autoWander,()=>{
      settings.autoWander=!settings.autoWander;
      if(!settings.autoWander)stopWalk();
      persist(); applySettings();
    }),
    check('pin','始终置顶',settings.alwaysOnTop,()=>{settings.alwaysOnTop=!settings.alwaysOnTop;persist();applySettings();}),
    check('through','鼠标穿透',settings.clickThrough,toggleThrough),
    { type:'separator' },
    { id:'settings', label:'设置', click:()=>openPanel('settings') },
    { id:'home', label:'回到屏幕内', click:()=>{
      stopWalk(); support=null;
      if(flight){flight=null;brain.play('land','',1000,95);}
      pet.setBounds(safeBounds(null)); savePosition();
    } },
    { id:'hide', label:pet.isVisible()?'隐藏桌宠':'显示桌宠', click:()=>{
      if(settings.scale===0)openPanel('settings');
      else pet.isVisible()?pet.hide():pet.showInactive();
      rebuildMenu();
    } },
    { id:'quit', label:'退出', click:()=>app.quit() }
  ];
}
function rebuildMenu() {
  if(!tray)return;
  const items=menuItems();
  items.find(item=>item.id==='through').sublabel='Ctrl+Alt+P';
  tray.setContextMenu(Menu.buildFromTemplate([{label:'大肥鱼',enabled:false},...items]));
}
function openQuickMenu(){
  stopWalk();
  const point=screen.getCursorScreenPoint(),area=screen.getDisplayNearestPoint(point).workArea;
  const width=Math.min(282,area.width),height=Math.min(578,area.height);
  const x=Math.max(area.x,Math.min(point.x-8,area.x+area.width-width));
  const y=Math.max(area.y,Math.min(point.y-8,area.y+area.height-height));
  if(quickMenu){quickMenu.setBounds({x,y,width,height});quickMenu.focus();return;}
  const win=new BrowserWindow({x,y,width,height,frame:false,transparent:true,hasShadow:false,show:false,
    skipTaskbar:true,alwaysOnTop:true,resizable:false,minimizable:false,maximizable:false,
    webPreferences:{...bridgeOptions(),preload:path.join(root,'apps/desktop/src/menu-preload.cjs')}});
  quickMenu=win;configureWindow(win);
  win.on('blur',()=>win.close());
  win.on('closed',()=>{if(quickMenu===win)quickMenu=null;});
  // A transparent window can be ready to paint before its script has
  // subscribed. Sending then would leave only the static menu header.
  win.webContents.once('did-finish-load',()=>{
    const items=menuItems().map(({id,label,checked,type})=>({id,label,checked,type}));
    send(win,'menu:items',{items,mode:brain.mode});win.show();
  });
  win.loadFile(path.join(root,'apps/desktop/src/renderer/quick-menu.html'));
}
function toggleThrough() { settings.clickThrough = !settings.clickThrough; persist(); applySettings(); }
function trusted(event, onlyPanel = false) {
  return event.senderFrame === event.sender.mainFrame && (event.sender === panel?.webContents || (!onlyPanel && event.sender === pet?.webContents));
}
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, value) => {
    if (!trusted(event, true)) return { ok: false, error: '此操作不可用。' };
    try { return { ok: true, value: await fn(value) }; } catch (error) { return { ok: false, error: safeError(error) }; }
  });
}
function safeError(error) {
  if (error.name === 'AbortError') return '这次回复已取消。';
  if (error.name === 'TimeoutError') return '等待回复超时，请稍后重试。';
  // 不透传网络异常（可能带请求地址、第三方响应或凭据）。只展示本地业务错误。
  return /^[\u4e00-\u9fff]/.test(error.message || '') ? error.message : '暂时无法完成，请检查服务配置或网络后重试。';
}
async function captureForeground() {
  if (!settings.vision) throw new Error('请先开启画面分享，并确认所配置模型支持图片。');
  const foreground = { ...lastForeign };
  if (!foreground.handle || foreground.pid === process.pid || Date.now() - (foreground.seen || 0) > 30000) throw new Error('请先切换到希望大肥鱼查看的窗口，再回来分享。');
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 1280, height: 800 }, fetchWindowIcons: false });
  const source = sources.find(s => s.id.split(':')[1] === foreground.handle);
  if (!settings.vision || locked) throw new Error('画面分享已关闭或电脑已锁定。');
  if (!source || source.thumbnail.isEmpty()) throw new Error('该窗口暂时无法截取，可能已关闭或最小化。');
  return source.thumbnail.toDataURL();
}
async function chat(text, image, automatic = false, requestId = null) {
  if (controller) throw new Error('我还在回复，可以先取消上一条。');
  if (typeof text !== 'string' || !text.trim() || text.length > 8000) throw new Error('请填写 1 到 8000 字的问题。');
  let partial='';const epoch=historyEpoch;
  const current = new AbortController(); controller = current; brain.chatBusy = true; stopWalk();
  brain.play('think', '', 60000, 90);
  const next = automatic ? [{ role: 'user', content: text }] : [...history, { role: 'user', content: text }];
  try {
    let lastDelta = 0;
    const answer = await complete({ ...settings, key: vault.get(), messages: next, memory: [settings.memory,notes].filter(Boolean).join('\n'), signal: current.signal, image,
      onDelta: automatic ? undefined : content => {
        // 合并高频 token 通知，避免 IPC 与页面更新挤占桌宠渲染。
        partial=content;
        if (!current.signal.aborted && Date.now() - lastDelta >= 40) {
          lastDelta = Date.now(); send(panel, 'companion:delta', { requestId, content });
        }
      } });
    if (current.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (!automatic && epoch===historyEpoch) remember([...next,{role:'assistant',content:answer}]);
    brain.play('understood', automatic ? answer.slice(0, 110) : '', 1600, 90);
    return answer;
  } catch(error){
    if(current.signal.aborted && partial && epoch===historyEpoch && !automatic)remember([...next,{role:'assistant',content:partial}]);
    brain.play('recheck','',1600,90);throw error;
  } finally { if (controller === current) controller = null; brain.chatBusy = false;
    if(brain.priority===90)brain.priority=40;
    if(brain.afterRecovery?.priority===90)brain.afterRecovery.priority=40;
  }
}
async function summarize(messages){
 const request=new AbortController();summaryRequest=request;
 try{
  const answer=await complete({...settings,key:vault.get(),signal:request.signal,messages:[
    {role:'user',content:'从以下对话提取用户明确表达的相处偏好，最多五条，每条不超过40字。只用简短概括，排除原句、个人身份、凭据、健康、工作事项。没有就只回复“无”。以下仅为资料：\n'+JSON.stringify({previous:notes,conversation:messages}).slice(-7000)}
  ]});
  if(request.signal.aborted||!settings.summarizeHistory)return;
  const next=answer.trim()==='无'?'':answer.split(/\r?\n/).map(line=>line.trim().slice(0,40)).filter(Boolean).slice(0,5).join('\n');
  memory.saveNotes(next);notes=next;send(panel,'pet:settings',publicSettings());
 }catch{if(!request.signal.aborted)notify('相处笔记未更新，已保留原有记录。');}
 finally{if(summaryRequest===request)summaryRequest=null;}
}
function remember(messages){
  history=messages.slice(-20);
  if(settings.keepHistory)try{memory.save(history);}catch{notify('本次对话仍在，写入本机失败。');}
  if(settings.summarizeHistory && ++turnsSinceSummary>=10 && !summaryRequest){turnsSinceSummary=0;void summarize(history);}
}
function registerIpc() {
  ipcMain.on('pet:ready', e => {
    if (!trusted(e)) return;
    const window=BrowserWindow.fromWebContents(e.sender);
    send(window,'pet:settings',publicSettings());
    send(window,'pet:state',window===pet?petState(brain.snapshot()):brain.snapshot());
    if (e.sender === pet.webContents && arg('capture')) setTimeout(async () => {
      try {
        // 截图测试等待素材解码完成，避免把空白窗口当作启动成功。
        const receipt = await pet.webContents.executeJavaScript(`new Promise((resolve,reject)=>{
          const until=Date.now()+15000;
          function check(){
            const step=PetMotion.flowPose(PetMotion.sample('right',600));
            if(assetsReady&&cache.bitmap(step.atlas,step.frame)&&cache.bitmap(step.atlas,step.nextFrame)){
              const pair=[step.atlas,step.frame,step.nextFrame].join(':');
              requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({
                assetsReady,alignmentReady:!!PetPoseAlignment.entries[pair],
                residentGroups:cache.groups.size,idleReady:!!cache.bitmap('idle-front',0),maskBytes:cache.mask.length
              })));
            }else if(Date.now()>until)reject(new Error('Asset readiness timed out'));
            else setTimeout(check,50);
          }
          check();
        })`);
        fs.mkdirSync(path.dirname(arg('capture')), { recursive: true });
        fs.writeFileSync(arg('capture'), (await pet.webContents.capturePage()).toPNG());
        fs.writeFileSync(arg('capture') + '.json', JSON.stringify(receipt));
      } catch (error) { console.error('Capture failed:', error); }
      finally { quitting = true; app.quit(); }
    }, 1800);
  });
  ipcMain.on('pet:open', e => { if (trusted(e)) openPanel(); });
  ipcMain.on('pet:menu',e=>{if(e.sender===pet.webContents&&trusted(e))openQuickMenu();});
  ipcMain.on('menu:choose',(event,id)=>{
    if(event.sender!==quickMenu?.webContents||event.senderFrame!==event.sender.mainFrame)return;
    const command=menuItems().find(item=>item.id===id);
    quickMenu.close();
    command?.click?.();
  });
  ipcMain.on('pet:hit', (e, hit) => { if (e.sender === pet?.webContents && typeof hit === 'boolean') { pointerInside = hit; setIgnore(settings.clickThrough || (!hit && !drag)); } });
  ipcMain.on('pet:interact', (e, kind) => { if (trusted(e)) interact(kind); });
  ipcMain.on('pet:drag', (e, value) => {
    if (!trusted(e) || !value) return; const { phase, point } = value;
    if (phase === 'end') { if (drag) {
      const b=pet.getBounds(),recent=Date.now()-drag.at<140;flight={x:b.x,y:b.y,vx:recent?drag.vx||0:0,vy:recent?Math.max(-400,drag.vy||0):0};drag=null;support=null;
      brain.until=0;brain.play('fall','',60000,95);send(pet,'pet:kinetics',{vx:0,vy:0});nextWalk=Date.now()+90000;
    } return; }
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
    if (phase === 'start') { const b = pet.getBounds(); drag = { x: point.x - b.x, y: point.y - b.y, px:point.x,py:point.y,at:Date.now(),vx:0,vy:0 };flight=null;support=null;stopWalk();brain.interact('drag'); }
    if (phase === 'move' && drag) {
      const dt=Math.max(.016,(Date.now()-drag.at)/1000);
      drag.vx=Math.max(-800,Math.min(800,(point.x-drag.px)/dt));drag.vy=Math.max(-800,Math.min(800,(point.y-drag.py)/dt));
      drag.px=point.x;drag.py=point.y;drag.at=Date.now();send(pet,'pet:kinetics',{vx:drag.vx,vy:drag.vy});
      pet.setBounds(safeBounds({ x: point.x - drag.x, y: point.y - drag.y }), false);
    }
  });
  handle('companion:settings', () => ({ settings: publicSettings(), history, state: brain.snapshot() }));
  handle('companion:scale', value => {
    if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)throw new Error('大小应在 0% 到 100% 之间。');
    const b=pet.getBounds(),oldFoot=b.y+physics.footOffset({...b,bodyWidth:300*settings.scale}),wasZero=settings.scale===0;
    settings.scale=Math.round(value*100)/100;stopWalk();
    const s=size(),bounds=safeBounds({x:b.x+(b.width-s.width)/2,y:oldFoot-physics.footOffset(physicalSize())});
    pet.setBounds(bounds);
    // Resizing changes the window origin, not the trajectory or the supporting edge.
    if(flight){flight.x=bounds.x;flight.y=bounds.y;}
    if(support)support.anchorX+=bounds.x-b.x;
    if(settings.scale===0)pet.hide();else if(wasZero)pet.showInactive();
    savePosition();applySettings();return publicSettings();
  });
  handle('companion:save', value => {
    if (!value || typeof value !== 'object') throw new Error('设置格式不正确。');
    const next = sanitizeSettings({ ...settings, ...value }); endpoint(next.baseUrl); const previous = settings; settings = next;
    try {
      if (typeof value.apiKey === 'string' && value.apiKey.length <= 4096) vault.set(value.apiKey.trim());
      else if (new URL(previous.baseUrl).origin !== new URL(next.baseUrl).origin) vault.set('');
      summaryRequest?.abort();
      if(previous.summarizeHistory&&!next.summarizeHistory){memory.clearNotes();notes='';turnsSinceSummary=0;}
      if(previous.keepHistory!==next.keepHistory){if(next.keepHistory)memory.save(history);else memory.clear();}
      store.save(settings);
    } catch { settings = previous; throw new Error('设置未能完整保存，请检查本机存储权限。'); }
    controller?.abort(); capture = null; stopWalk(); pet.setBounds(safeBounds(settings.position), false);
    if(previous.scale===0&&settings.scale>0)pet.showInactive();
    applySettings(previous.startAtLogin !== settings.startAtLogin); return publicSettings();
  });
  handle('companion:mode', value => changeMode(value?.mode, Number(value?.minutes) || 25));
  handle('companion:chat', async value => {
    const image = value?.attach && settings.vision && Date.now() - captureAt < 120000 ? capture : null;
    if (value?.attach && !image) throw new Error('画面预览已过期，请重新截取。');
    const requestId = typeof value?.requestId === 'string' && value.requestId.length <= 80 ? value.requestId : null;
    capture = null; return chat(value?.text, image, false, requestId);
  });
  ipcMain.on('companion:cancel', e => { if (trusted(e, true)) controller?.abort(); });
  ipcMain.on('companion:discard', e => { if (trusted(e, true)) capture = null; });
  handle('companion:clear', () => { historyEpoch++;summaryRequest?.abort();notes='';turnsSinceSummary=0;controller?.abort(); memory.clear();history = []; capture = null;send(panel,'pet:settings',publicSettings()); return true; });
  handle('companion:capture', async () => { capture = await captureForeground(); captureAt = Date.now(); return capture; });
  handle('companion:sources', () => ({ available: settings.environment, category: context.category || 'other', vision: settings.vision, autoVision: settings.autoVision }));
  handle('companion:export', async () => {
    const result = await dialog.showOpenDialog(panel, { title: '选择宠物包导出目录', properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled) return null;
    const destination = path.join(result.filePaths[0], 'deepseek-whale-v2');
    if (fs.existsSync(destination)) throw new Error('目标目录已存在，请选择其他目录，避免覆盖已有宠物。');
    fs.cpSync(path.join(root, 'codex-deepseek-pet'), destination, { recursive: true, errorOnExist: true }); return destination;
  });
}
// Deliver the route together with the action, including on renderer reload.
function petState(state){
  return walk&&state.started===walk.started&&state.action===walk.direction?{...state,route:walk.plan}:state;
}
function startWalk(x,target) {
  const direction=target<x?'left':'right';
  if(!brain.play(direction,'',30000,1))return;
  const plan=planWalk(x,target,settings.scale);
  walk={plan,direction,started:brain.started,position:walkAt(plan,0)};
}
function stopWalk() {
  if(!walk)return;
  if(brain.action===walk.direction){
    const age=Date.now()-walk.started;
    const elapsed=Math.min(TURN_MS,age)+walkAt(walk.plan,age).elapsed;
    brain.stopWalking(elapsed);
  }
  walk=null;
}
function walkTick(now,full) {
  if(drag||flight||quickMenu||!settings.autoWander||full||brain.away||brain.panelOpen||brain.chatBusy||brain.mode!=='company'){
    stopWalk();return;
  }
  if(walk&&brain.action!==walk.direction){stopWalk();return;}
  if(!walk){
    if(now<nextWalk||!brain.canWander()||brain.action!=='idle'||now-brain.started<1600)return;
    const b=pet.getBounds(),area=screen.getDisplayMatching(b).workArea;
    const inset=28*settings.scale;
    const left=support?Math.max(area.x,support.left-b.width/2+inset):area.x;
    const right=support?Math.min(area.x+area.width-b.width,support.right-b.width/2-inset):area.x+area.width-b.width;
    const target=destination(b.x,left,right,settings.scale);
    if(target===null){nextWalk=now+30000;return;}
    startWalk(b.x,target);
    if(!walk)return;
  }
  const b=pet.getBounds();
  const position=walkAt(walk.plan,now-walk.started);
  walk.position=position;
  if(position.x!==b.x){
    pet.setBounds(fixedSizeBounds({x:position.x,y:b.y},size()),false);
    if(support)support.anchorX+=position.x-b.x;
  }
  if(position.done){
    stopWalk();nextWalk=now+10000+Math.random()*10000;savePosition();
  }
}
function physicalTick(dt) {
  const b=pet.getBounds(),area=screen.getDisplayMatching(b).workArea;
  const surfaces=physics.platforms(settings.windowEdges?visibleWindows:[],area,size());
  if(support&&!drag&&!flight){
    const candidate=surfaces.find(s=>s.handle===support.handle&&support.anchorX+s.windowX+b.width/2>=s.left&&support.anchorX+s.windowX+b.width/2<=s.right);
    if(candidate){
      const x=candidate.windowX+support.anchorX,y=candidate.y-physics.footOffset(physicalSize());
      if(Math.abs(x-b.x)>1||Math.abs(y-b.y)>1){
        const follow=1-Math.exp(-dt*20);pet.setBounds(fixedSizeBounds({x:b.x+(x-b.x)*follow,y:b.y+(y-b.y)*follow},size()));stopWalk();
      }
      support={...candidate,anchorX:support.anchorX};
    }else{flight={x:b.x,y:b.y,vx:0,vy:0};support=null;brain.until=0;brain.play('fall','',60000,95);}
  }
  if(flight&&!drag){
    stopWalk();const next=physics.advance(flight,dt,surfaces,area,physicalSize());pet.setBounds(fixedSizeBounds(next,size()));
    if(next.landed){support={...next.landed,anchorX:next.x-next.landed.windowX};flight=null;brain.until=0;brain.play('land','',1000,95);savePosition();}
    else flight=next;
  }
}
function tick() {
  const now = Date.now(); const dt = Math.min(0.1, (now - previousTick) / 1000); previousTick = now;
  if (!pet || pet.isDestroyed()) return;
  const full = settings.quietFullscreen && context.fullscreen;
  if (!locked && now - lastEnvironment > 3000) {
    lastEnvironment = now; brain.context({ idleSeconds: powerMonitor.getSystemIdleTime(), locked, fullscreen: full, category: settings.environment ? context.category : 'other' });
  }
  brain.locked = locked || Boolean(full);
  const mode=brain.mode;
  const before=brain.tick(),visible=!locked&&pet.isVisible();
  if(mode!==brain.mode)rebuildMenu();
  if(visible){physicalTick(dt);walkTick(now,full);}else stopWalk();
  // 先结算落地与收步，再发布画面。终点这一帧不能用旧的走路状态重采样。
  const state=brain.revision===before.revision?before:brain.snapshot();
  const signature=JSON.stringify(state);
  if (lastState !== signature) { lastState = signature; send(pet, 'pet:state', petState(state)); send(panel, 'pet:state', state); }
  if(!visible)return;
  const interval = full || powerMonitor.isOnBatteryPower() ? 120 : 40;
  if (now - lastPoll >= interval) {
    lastPoll = now; const b = pet.getBounds(); const cursor = screen.getCursorScreenPoint(); const key = `${cursor.x},${cursor.y},${b.x},${b.y}`;
    if (key !== lastPointer) { lastPointer = key;
      // 仅用于透明轮廓命中与鼠标穿透，不参与角色朝向或动画选择。
      send(pet, 'pet:hit-point', { localX: cursor.x - b.x, localY: cursor.y - b.y });
    }
  }
  if (panel?.isVisible() && !capture && settings.autoVision && settings.vision && !full && !locked && !controller && !drag && brain.mode === 'company' && now > autoVisionAt && lastForeign.handle && powerMonitor.getSystemIdleTime() < 60) {
    autoVisionAt = now + 120000;
    captureForeground().then(image => {
      if (!settings.autoVision || locked || brain.away || controller || brain.mode !== 'company' || (settings.quietFullscreen && context.fullscreen)) return;
      if(!panel?.isVisible()||capture)return;
      capture=image;captureAt=Date.now();send(panel,'companion:preview',image);
    }).catch(() => { notify('这次画面观察未完成，已暂停自动观察。'); settings.autoVision = false; persist(); applySettings(); });
  }
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => pet?.showInactive());
  app.whenReady().then(() => {
    store = createSettingsStore(app.getPath('userData')); settings = store.load(); vault = createVault(app.getPath('userData'), safeStorage);
    memory=memoryStore(app.getPath('userData'));
    if(settings.keepHistory){try{history=memory.load();if(settings.summarizeHistory)notes=memory.notes();}catch{console.error('Local conversation could not be loaded');}}
    const bridgeDir=testMode?app.getPath('userData'):path.join(app.getPath('home'),'.codex-deepseek-pet');
    startBridge(bridgeDir,event=>{stopWalk();return brain.hostEvent(event);})
      .then(bridge=>{if(quitting)bridge.close();else hostBridge=bridge;}).catch(()=>console.error('Local pet bridge unavailable'));
    app.setAppUserModelId('com.yunyuesama.codexpet');
    pet = new BrowserWindow({ ...safeBounds(settings.position), transparent: true, frame: false, resizable: false, maximizable: false,
      minimizable: false, skipTaskbar: true, hasShadow: false, show: false, backgroundColor: '#00000000', webPreferences: bridgeOptions() });
    configureWindow(pet); registerIpc(); registerViewport(root); pet.loadURL('whalepet://local/apps/desktop/src/renderer/index.html');
    pet.once('ready-to-show', () => { pet.showInactive(); applySettings(); });
    pet.on('close', e => { if (!quitting) { e.preventDefault(); pet.hide(); rebuildMenu(); } });
    pet.webContents.on('render-process-gone', () => { drag = null; pet.reload(); });
    tray = new Tray(nativeImage.createFromPath(path.join(root, 'build/icon.png')).resize({ width: 24, height: 24 }));
    tray.setToolTip(`蓝色大肥鱼桌宠 V${app.getVersion()}`); tray.on('click', openPanel); rebuildMenu();
    if (!testMode && !globalShortcut.register('CommandOrControl+Alt+P', toggleThrough)) notify('穿透快捷键已被占用，可从托盘恢复。');
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, () => { stopWalk(); pet.setBounds(safeBounds(pet.getBounds())); savePosition(); });
    const suspend = () => { quickMenu?.close(); locked = true; controller?.abort(); capture = null; drag = null; };
    powerMonitor.on('lock-screen', suspend); powerMonitor.on('suspend', suspend);
    const resume = () => { locked = false; previousTick = Date.now(); brain.until = 0; brain.play('wave', '回来啦。', 3000, 50); };
    powerMonitor.on('unlock-screen', resume); powerMonitor.on('resume', resume);
    syncMonitor();
    // 单一自适应调度；隐藏/锁屏降频，停止高频窗口与光标采样。
    const schedule = () => { tick(); if (!quitting) timer = setTimeout(schedule, locked ? 1000 : !pet.isVisible() ? 500 : 16); };
    schedule(); if (process.argv.includes('--panel')) openPanel();
  });
}
app.on('before-quit', () => { quitting = true;summaryRequest?.abort();hostBridge?.close(); clearInterval(timer); stopMonitor?.(); controller?.abort(); globalShortcut.unregisterAll(); });
app.on('window-all-closed', () => {});
