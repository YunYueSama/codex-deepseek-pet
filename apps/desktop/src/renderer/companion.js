'use strict';
const api=window.petApi, $=s=>document.querySelector(s);
let state={},currentSettings={},busy=false,attached=false,gameTimer=null,gameEnd=0,score=0;
let activeReply=null;
api?.onChatDelta(value=>{
  if(!activeReply||value.requestId!==activeReply.id||typeof value.content!=='string')return;
  const list=$('#messages'),nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<80;
  activeReply.text=value.content;activeReply.node.textContent=value.content;
  if(nearBottom)activeReply.node.scrollIntoView({block:'end'});
});
function notice(text){$('#notice').textContent=text;$('#notice').hidden=!text;}
function tab(name){
  if(name!=='play'&&gameTimer)stopGame();
  document.querySelectorAll('.page').forEach(e=>e.classList.toggle('active',e.id===name));
  document.querySelectorAll('[data-tab]').forEach(e=>{
    if(e.dataset.tab===name)e.setAttribute('aria-current','page');
    else e.removeAttribute('aria-current');
  });
  $('main').scrollTop=0;notice('');
  if(name==='chat')$('#prompt').focus({preventScroll:true});
}
api?.onTab(tab);
document.querySelectorAll('[data-tab]').forEach(e=>e.onclick=()=>tab(e.dataset.tab));
$('#start-chat').onclick=()=>tab('chat');
$('#more-actions').append(icon('next'));
$('#more-actions').onclick=()=>{tab('play');filterGallery('全部');};
$('#edit-memory').onclick=()=>{tab('settings');$('[name=memory]').focus();};
$('#connect').onclick=()=>{tab('settings');$('[name=model]').focus();};
$('#go-game').onclick=()=>{const el=gameTimer?$('#token'):$('#game-start');el.scrollIntoView({block:'center'});el.focus();};
$('#pet-portrait').onclick=()=>api?.interact('pet');
$('#feed').onclick=()=>api?.interact('feed');
async function call(fn){try{const r=await fn();if(!r.ok)throw new Error(r.error);return r.value;}catch(e){notice(e.message||'暂时无法完成，请重试。');return undefined;}}
function updateState(value){
  state=value;
  const quiet=state.mode==='quiet',focus=state.mode==='focus';
  const mode=$('#mode-label');
  mode.textContent=focus?'专注中':quiet?'安静模式':'自由活动';
  mode.dataset.mode=state.mode;
  const action=petGallery.find(([id,,time,clip=id])=>clip===state.action);
  $('#status').textContent=state.chatBusy?'在想呢':action?action[1]:
    quiet?'我小声点。':focus?'到点叫你。':state.fullness>=90?'吃不下啦。':state.fullness<35?'点心还有吗？':'在发呆';
  $('#satiety').value=state.fullness;
  $('#fullness').textContent=state.fullness+'%';
  $('#focus').textContent=focus?'结束专注':'开始专注';
  $('#minutes').disabled=focus;
  $('#quiet').textContent=quiet?'恢复活动':'安静模式';
  $('#quiet').setAttribute('aria-pressed',String(quiet));
  $('#focus-count').textContent='已完成 '+state.focusCount+' 轮';
  document.querySelectorAll('.tiles button').forEach(btn=>{
    if(btn.dataset.action===action?.[0])btn.setAttribute('aria-current','true');
    else btn.removeAttribute('aria-current');
  });
  updateClock();
}
function updateClock(){
  const hour=new Date().getHours();
  const greeting=hour<5?'还没睡呀':hour<11?'早上好':hour<14?'中午好':hour<18?'下午好':'晚上好';
  if($('#greeting').textContent!==greeting)$('#greeting').textContent=greeting;
  const remaining=state.mode==='focus'?Math.max(0,Math.ceil((state.focusUntil-Date.now())/1000)):Number($('#minutes').value)*60;
  $('#focus-clock').textContent=$('#minutes').validity.valid&&remaining>0?
    String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0'):'--:--';
}
$('#minutes').oninput=updateClock;updateClock();setInterval(updateClock,1000);
$('#focus').onclick=async()=>{
  if(state.mode!=='focus'&&!$('#minutes').reportValidity())return;
  const v=await call(()=>api.mode(state.mode==='focus'?'company':'focus',Number($('#minutes').value)));
  if(v)updateState(v);
};
$('#quiet').onclick=()=>call(()=>api.mode(state.mode==='quiet'?'company':'quiet')).then(v=>v&&updateState(v));
const emptyChat=$('.chat-empty');
function message(role,text,error=false){$('#messages .chat-empty')?.remove();const el=document.createElement('div');el.className=`message ${role}${error?' error':''}`;el.textContent=text;$('#messages').append(el);el.scrollIntoView({block:'end'});return el;}
function setBusy(value){busy=value;$('#send').disabled=value;$('#cancel').hidden=!value;$('#capture').disabled=value;$('#clear-chat').disabled=value;}
$('#chat-form').onsubmit=async e=>{e.preventDefault();if(busy||!api)return;const text=$('#prompt').value.trim();if(!text)return;
  message('user',text);const pending=message('assistant','让我想想……');setBusy(true);notice('');
  activeReply={id:crypto.randomUUID(),node:pending,text:''};
  try{const result=await api.chat({text,attach:attached,requestId:activeReply.id});if(!result.ok)throw new Error(result.error);pending.textContent=result.value;if($('#prompt').value.trim()===text)$('#prompt').value='';}
  catch(err){if(activeReply.text){pending.textContent=activeReply.text;message('assistant',err.message,true);}else{pending.textContent=err.message;pending.classList.add('error');}}
  finally{activeReply=null;setBusy(false);removeCapture();}
};
$('#prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#chat-form').requestSubmit();}};
$('#cancel').onclick=()=>api?.cancel();
$('#clear-chat').onclick=async()=>{const v=await call(()=>api.clear());if(v){$('#messages').replaceChildren(emptyChat);removeCapture();notice('对话已清空。');}};
api?.onPreview(image=>{if(busy)return;tab('chat');attached=true;$('#capture-preview').src=image;$('#attachment').hidden=false;notice('窗口画面已预览。填写消息并发送即可分享。');});
function removeCapture(){attached=false;$('#capture-preview').removeAttribute('src');$('#attachment').hidden=true;api?.discardCapture();}
$('#remove-capture').onclick=removeCapture;
$('#capture').onclick=async()=>{const image=await call(()=>api.capture());if(image){attached=true;$('#capture-preview').src=image;$('#attachment').hidden=false;}};
function fillSettings(s){currentSettings=s;const form=$('#settings-form');for(const [key,value] of Object.entries(s)){const field=form.elements.namedItem(key);if(!field)continue;if(field.type==='checkbox')field.checked=value===true;else field.value=value??'';}
  $('#size-slider').value=Math.round(s.scale*100);$('#size-output').textContent=`${Math.round(s.scale*100)}%`;
  form.elements.summarizeHistory.disabled=!s.keepHistory;form.elements.apiKey.value='';form.elements.removeKey.checked=false;$('#key-state').textContent=s.hasKey?'已保存密钥。':'未保存密钥。本机服务无需认证时可留空。';showPreferences(s);}
$('#settings-form').elements.keepHistory.onchange=e=>{
 const toggle=$('#settings-form').elements.summarizeHistory;toggle.disabled=!e.target.checked;if(toggle.disabled)toggle.checked=false;
};
$('#settings-form').onsubmit=async e=>{e.preventDefault();$('#save-settings').disabled=true;const form=e.currentTarget;const values={};
  for(const field of form.elements){if(!field.name||['apiKey','removeKey'].includes(field.name))continue;values[field.name]=field.type==='checkbox'?field.checked:field.name==='scale'?Number(field.value):field.value;}
  values.scale=Number($('#size-slider').value)/100;delete values.scalePercent;
  if(form.elements.apiKey.value)values.apiKey=form.elements.apiKey.value;if(form.elements.removeKey.checked)values.apiKey='';
  const result=await call(()=>api.save(values));if(result){fillSettings(result);notice('设置已保存。');}$('#save-settings').disabled=false;
};
$('#export').onclick=async()=>{const dest=await call(()=>api.exportPet());if(dest)notice(`宠物包已导出到：${dest}`);};
let sizeTimer=null;
$('#size-slider').oninput=()=>{const percent=Number($('#size-slider').value);$('#size-output').textContent=`${percent}%`;clearTimeout(sizeTimer);sizeTimer=setTimeout(()=>call(()=>api.scale(percent/100)),60);};
function showPreferences(s){
  $('#memory-summary').textContent=[s.memory,s.savedNotes].filter(Boolean).join('\n')||'想让她怎么称呼你？';
  // The empty view is detached while a conversation is visible and reused on clear.
  emptyChat.querySelector('#chat-title').textContent=s.model?'今天有什么好玩的？':'先选一个聊天服务';
  emptyChat.querySelector('#connect').textContent=s.model?'更换聊天服务':'去设置';
}
const categories={'日常':['stretch','curtsy','hum','wave','dance','celebrate','peek','tail-sway','curl'],
 '表情':['proud','pout','surprise','sorry','shock','sad','protest'],
 '工作':['think','dictionary','review'],
 '吃东西':['sneak','feed','meal-break','token-game','satisfied']};
function filterGallery(label){
  for(const item of $('#expression-gallery').children)item.hidden=label!=='全部'&&!categories[label].includes(item.dataset.action);
  for(const button of $('.filters').children)button.setAttribute('aria-pressed',String(button.textContent===label));
}
for(const label of ['全部',...Object.keys(categories)]){
 const button=document.createElement('button');button.textContent=label;
 button.onclick=()=>filterGallery(label);$('.filters').append(button);
}
function tile(index){
 const [command,name]=petGallery[index];
 const button=document.createElement('button'),image=document.createElement('span');
 image.className='thumb';image.setAttribute('aria-hidden','true');
 image.style.backgroundSize=petGallery.length*100+'% 100%';
 image.style.backgroundPosition=index*100/(petGallery.length-1)+'% 0';
 button.append(image,name);button.dataset.action=command;
 button.onclick=()=>api?.interact(command);
 return button;
}
petGallery.forEach((_,i)=>$('#expression-gallery').append(tile(i)));
for(let i=0;i<6;i++)$('#favorites').append(tile(i));
filterGallery('全部');
function moveToken(){const board=$('#game-board');const token=$('#token');token.style.left=`${12+Math.random()*Math.max(1,board.clientWidth-72)}px`;token.style.top=`${12+Math.random()*Math.max(1,board.clientHeight-72)}px`;}
function stopGame(){clearInterval(gameTimer);gameTimer=null;$('#token').hidden=true;$('#game-start').disabled=false;$('#score').textContent=`接到 ${score} 颗星星`;}
$('#game-start').onclick=()=>{score=0;gameEnd=Date.now()+30000;$('#token').hidden=false;$('#game-start').disabled=true;moveToken();$('#token').focus();gameTimer=setInterval(()=>{const left=Math.max(0,Math.ceil((gameEnd-Date.now())/1000));$('#score').textContent=`${score} 颗 · 剩余 ${left} 秒`;if(!left){stopGame();api?.interact(score>5?'celebrate':'wave');}},200);};
$('#token').onclick=()=>{if(!gameTimer)return;score++;moveToken();};
window.addEventListener('beforeunload',()=>clearInterval(gameTimer));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gameTimer)stopGame();});
api?.onState(updateState);api?.onNotice(notice);
api?.onSettings(s=>{
 const fields=$('#settings-form').elements;
 for(const key of ['autoVision','autoWander','alwaysOnTop']){
  if(s[key]!==currentSettings[key])fields[key].checked=s[key];
 }
 currentSettings=s;showPreferences(s);
});
if(api){call(()=>api.settings()).then(data=>{if(!data)return;fillSettings(data.settings);updateState(data.state);for(const m of data.history)message(m.role,m.content);});api.ready();}
