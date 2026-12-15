'use strict';
const menu=document.querySelector('main');
window.menuApi.onItems(({items,mode})=>{
 document.querySelector('#mode').textContent={company:'自由活动',quiet:'安静模式',focus:'专注中'}[mode];
 document.querySelector('#open').append(icon('next'));
 for(const {id,label,type,checked} of items){
  if(id==='company')continue;
  if(type==='separator'){menu.append(document.createElement('hr'));continue;}
  const button=document.createElement('button');
  button.dataset.id=id;button.append(icon(id),label);
  button.setAttribute('role',type==='checkbox'?'menuitemcheckbox':'menuitem');
  if(id==='through'){
   const shortcut=document.createElement('small');shortcut.textContent='Ctrl+Alt+P';button.append(shortcut);
  }
  if(type==='checkbox')button.setAttribute('aria-checked',String(checked));
  (['play','chat','feed'].includes(id)?menu.querySelector('.shortcuts'):menu).append(button);
 }
 document.querySelector('#open').focus({preventScroll:true});
});
menu.addEventListener('click',e=>{
 const item=e.target.closest('button');
 if(item)window.menuApi.choose(item.dataset.id);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();window.menuApi.choose('close');return;}
 const entries=[...menu.querySelectorAll('button')];
 const index=entries.indexOf(document.activeElement),n=entries.length;
 const target={Home:0,End:n-1,ArrowUp:(index+n-1)%n,ArrowLeft:(index+n-1)%n,ArrowDown:(index+1)%n,ArrowRight:(index+1)%n}[e.key];
 if(target!==undefined){e.preventDefault();entries[target].focus();}
});
