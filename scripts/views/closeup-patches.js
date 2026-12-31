
/* Rearrange existing live components, without replacing data sources or listeners. */
(function(){
 function integrateCloseUp(){
  const view=document.getElementById('closeUpView');
  if(!view||view.querySelector('.cu-shell'))return;
  const image=document.getElementById('closeUpImageColumn');
  const thumbs=document.getElementById('quickTagThumbnails');
  const title=document.getElementById('closeUpModelName');
  const opinion=document.getElementById('hotness-display-value')?.closest('.bg-white');
  const balance=document.getElementById('slider-input-chest')?.closest('.bg-white');
  const skills=document.getElementById('skill-input-bj')?.closest('.bg-white');
  const clips=document.getElementById('closeUpClipsGrid')?.parentElement;
  const assets=document.getElementById('closeUpAssetsGrid')?.parentElement;
  const audio=[...view.querySelectorAll('h2')].find(x=>x.textContent.trim()==='Moaning Vibes')?.closest('.pt-2');
  const nav=[...view.querySelectorAll('button')].find(x=>x.textContent.includes('Back to Gallery'));
  if(![image,thumbs,title,opinion,balance,skills,clips,assets,audio,nav].every(Boolean))return;
  const shell=document.createElement('div');shell.className='cu-shell';
  const left=document.createElement('div');left.className='cu-left';
  const right=document.createElement('div');right.className='cu-right';
  const header=document.createElement('div');header.className='cu-nav';
  const content=document.createElement('div');content.className='cu-content';
  const stats=document.createElement('div');stats.className='cu-stats';
  const statleft=document.createElement('div');statleft.className='cu-statleft';
  const bottom=document.createElement('div');bottom.className='cu-bottom';
  const extra=document.createElement('div');extra.className='cu-extra';
  // Keep the remaining existing features accessible beneath the reference layout.
  const oldRoot=view.firstElementChild;
  const avatarBar=document.createElement('div');avatarBar.className='cu-avatar-bar';
  view.append(shell);shell.append(left,right);right.append(avatarBar);
  left.append(image,title,thumbs);
  left.append(nav);right.append(header,content);
  content.append(stats,assets,clips,bottom,extra);
  stats.append(statleft,skills);statleft.append(opinion,balance);
  bottom.append(audio);
  opinion.classList.add('cu-card');balance.classList.add('cu-card');skills.classList.add('cu-card','cu-skills');
  clips.classList.add('cu-clips');assets.classList.add('cu-assets');audio.classList.add('cu-audio');
  // Preserve all secondary Close Up sections, including Class Section and Similar Models.
  const classGrid=document.getElementById('closeUpClassSectionGrid');
  if(classGrid){const section=classGrid.parentElement;extra.append(section);}
  const similar=document.getElementById('similarModelsPanel');if(similar)extra.append(similar);
  // Model avatar selector sits horizontally above both Close Up columns.
  const avatar=document.getElementById('closeUpAvatarColumn');
  if(avatar){avatar.classList.remove('hidden','lg:flex','flex-col');avatarBar.append(avatar);}
  if(oldRoot && oldRoot!==shell)oldRoot.remove();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',integrateCloseUp);else integrateCloseUp();
})();

;

(function(){
function setup(){
 const header=document.querySelector('body > header');if(!header)return;
 const nav=header.querySelector('nav');if(!nav)return;
 const actions=header.querySelector('div.justify-self-end');if(!actions)return;
 const menu=document.createElement('button');menu.id='cuMenuButton';menu.type='button';menu.setAttribute('aria-label','Open navigation');menu.setAttribute('aria-expanded','false');menu.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';
 actions.prepend(menu);
 const popup=document.createElement('div');popup.id='cuNavPopup';popup.setAttribute('role','menu');
 nav.querySelectorAll('button[data-target]').forEach(original=>{const b=document.createElement('button');b.type='button';b.textContent=original.textContent;b.onclick=()=>{original.click();close()};popup.append(b)});
 header.append(popup);
 function close(){popup.classList.remove('open');menu.setAttribute('aria-expanded','false')}
 menu.addEventListener('click',e=>{e.stopPropagation();const open=popup.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});
 document.addEventListener('click',e=>{if(!popup.contains(e.target)&&e.target!==menu&&!menu.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 const view=document.getElementById('closeUpView');
 function sync(){document.body.classList.toggle('cu-active',!!view&&!view.classList.contains('hidden')&&getComputedStyle(view).display!=='none')}
 if(view){new MutationObserver(sync).observe(view,{attributes:true,attributeFilter:['class','style']});sync()}
 const back=[...view.querySelectorAll('button')].find(x=>x.textContent.includes('Back to Gallery'));
 if(back){back.classList.add('cu-back-button');back.setAttribute('aria-label','Back to Gallery');back.title='Back to Gallery';}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

;

(function(){
 function init(){
  const menu=document.getElementById('cuMenuButton');
  const popup=document.getElementById('cuNavPopup');
  const header=document.querySelector('body > header');
  if(!menu||!popup||!header)return;
  // Keep popup outside the header's restricted-height layout.
  document.body.appendChild(popup);
  const originalNav=header.querySelector('nav');
  function populate(){
   if(!originalNav)return;
   popup.replaceChildren();
   originalNav.querySelectorAll('button[data-target]').forEach(original=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=original.textContent.trim();
    button.setAttribute('role','menuitem');
    button.addEventListener('click',()=>{original.click();hide();});
    popup.appendChild(button);
   });
  }
  function hide(){popup.classList.remove('open');menu.setAttribute('aria-expanded','false');}
  populate();hide();
  // Capture clicks before any earlier handlers can interfere with the toggle.
  menu.addEventListener('click',e=>{
   e.preventDefault();e.stopImmediatePropagation();
   const next=!popup.classList.contains('open');
   popup.classList.toggle('open',next);
   menu.setAttribute('aria-expanded',String(next));
  },true);
  document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target)&&!menu.contains(e.target))hide();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
  const view=document.getElementById('closeUpView');
  if(view)new MutationObserver(()=>{if(view.classList.contains('hidden'))hide();}).observe(view,{attributes:true,attributeFilter:['class','style']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
