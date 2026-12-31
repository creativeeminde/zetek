
let miPreviewMode='image';
let miSelectedId=null,miMode='models',miSort='name-asc',miSelectedTags=new Set();
const miSortOptions=[['name-asc','Name (A–Z)'],['name-desc','Name (Z–A)'],['newest','Newest First'],['oldest','Oldest First'],['most-images','Most Images'],['least-images','Least Images'],['updated','Recently Updated']];
function miModels(){return typeof allLoadedCards!=='undefined'&&Array.isArray(allLoadedCards)?allLoadedCards:[]}
function miTokens(value){if(value==null)return [];if(Array.isArray(value))return value.flatMap(miTokens);if(typeof value==='object')return miTokens(value.name||value.tags||value.label||'');return String(value).split(',').map(t=>t.trim()).filter(Boolean)}
function miTags(m){return [...new Set(['tags','model_tags','class_tags','amazing_at_tags'].flatMap(k=>miTokens(m[k])).map(x=>x.toLowerCase()))]}
function miImageCount(m){const seen=new Set();if(m.main_image_url)seen.add(m.main_image_url);for(const key of ['related_images_with_tags','related_images','images'])for(const item of (Array.isArray(m[key])?m[key]:[])){const url=typeof item==='string'?item:item?.url||item?.image_url||item?.src;if(url)seen.add(url)}return seen.size}
function miDate(m,kind){const fields=kind==='updated'?['updated_at','modified_at','created_at']:['created_at','date_added','added_at'];for(const key of fields){const time=Date.parse(m[key]);if(Number.isFinite(time))return time}return 0}
function miFiltered(){let rows=miModels().filter(m=>{const tags=miTags(m);return [...miSelectedTags].every(t=>tags.includes(t))});const search=(document.getElementById('modelSearchInput')?.value||'').trim().toLowerCase();if(search)rows=rows.filter(m=>String(m.title||m.name||'').toLowerCase().includes(search));const name=(a,b)=>String(a.title||a.name||'').localeCompare(String(b.title||b.name||''),undefined,{sensitivity:'base'});rows.sort((a,b)=>{let diff=0;switch(miSort){case 'name-desc':diff=-name(a,b);break;case 'newest':diff=miDate(b)-miDate(a);break;case 'oldest':diff=miDate(a)-miDate(b);break;case 'most-images':diff=miImageCount(b)-miImageCount(a);break;case 'least-images':diff=miImageCount(a)-miImageCount(b);break;case 'updated':diff=miDate(b,'updated')-miDate(a,'updated');break;default:diff=name(a,b)}return diff||name(a,b)});return rows}
function miSetMode(mode){
 if(!['models','sorts','tags'].includes(mode))return;
 const next=mode==='models'?'models':miMode===mode?'models':mode;
 miMode=next;
 for(const key of ['sorts','tags']){
  const open=next===key;
  const panel=document.getElementById(key==='sorts'?'miSortPanel':'miTagsPanel');
  const tab=document.getElementById(key==='sorts'?'miSortTab':'miTagsTab');
  if(panel)panel.hidden=!open;
  if(tab){tab.classList.toggle('menu-open',open);tab.setAttribute('aria-expanded',String(open));}
 }
 document.getElementById('miModelsTab')?.classList.add('active');
 if(next==='sorts')miRenderSorts();
 if(next==='tags')miRenderTags();
}
function miRenderSorts(){const panel=document.getElementById('miSortPanel');panel.replaceChildren();for(const [key,label] of miSortOptions){const btn=document.createElement('button');btn.type='button';btn.className='mi-option'+(miSort===key?' active':'');btn.textContent=label;btn.setAttribute('aria-pressed',String(miSort===key));btn.onclick=()=>{miSort=key;miRender();miSetMode('models')};panel.append(btn)}}
function miRenderTags(){
 const list=document.getElementById('miTagList');if(!list)return;
 const models=miModels(),counts=new Map();
 for(const model of models)for(const tag of miTags(model))counts.set(tag,(counts.get(tag)||0)+1);
 const q=(document.getElementById('miTagSearch')?.value||'').trim().toLowerCase();
 list.replaceChildren();
 const add=(name,count,active,click)=>{
  const btn=document.createElement('button');btn.type='button';btn.className='mi-option'+(active?' active':'');btn.setAttribute('aria-pressed',String(active));
  const label=document.createElement('span');label.textContent=(active?'✓  ':'')+name;
  const number=document.createElement('span');number.className='mi-count';number.textContent=count;
  btn.append(label,number);btn.onclick=click;list.append(btn);
 };
 if(!q)add('All Tags',models.length,!miSelectedTags.size,()=>{miSelectedTags.clear();miRenderTags();miRender()});
 for(const [tag,count] of [...counts].sort((a,b)=>a[0].localeCompare(b[0]))){
  if(q&&!tag.includes(q))continue;
  add(tag,count,miSelectedTags.has(tag),()=>{miSelectedTags.has(tag)?miSelectedTags.delete(tag):miSelectedTags.add(tag);miRenderTags();miRender()});
 }
 if(!list.children.length){const el=document.createElement('div');el.className='mi-empty';el.textContent='No matching tags';list.append(el)}
 document.getElementById('miClearTags').disabled=!miSelectedTags.size;
}
function miSetPreviewMode(mode){
 if(mode!=='image'&&mode!=='clip')return;
 miPreviewMode=mode;
 for(const [type,id] of [['image','miImageMode'],['clip','miClipMode']]){
  const button=document.getElementById(id);button.classList.toggle('active',type===mode);button.setAttribute('aria-pressed',String(type===mode));
 }
 if(miSelectedId!=null)miSelect(miSelectedId);
 document.getElementById('miFullscreenLaunch').hidden=mode!=='clip';
 if(mode!=='clip')miExitFullscreen();
}
function miSelect(id){const model=miModels().find(m=>String(m.id)===String(id));if(!model)return;miSelectedId=id;const img=document.getElementById('miMainImage'),video=document.getElementById('miMainClip'),placeholder=document.getElementById('miPlaceholder');
 const isClip=miPreviewMode==='clip';const url=isClip?String(model.main_clip_url||'').trim():(model.main_image_url||getAvatarUrl(model));
 if(!isClip){video.pause();video.hidden=true;video.style.display='none';if(video.getAttribute('src')){video.removeAttribute('src');video.load()}}
 img.hidden=isClip||!url;img.style.display=!isClip&&url?'block':'none';
 if(isClip){if(url){if(video.getAttribute('src')!==url){video.pause();video.src=url;video.load()}video.hidden=false;video.style.display='block';video.controls=false;video.muted=true;video.autoplay=true;video.loop=true;const playPromise=video.play();if(playPromise&&typeof playPromise.catch==='function')playPromise.catch(()=>{});miSyncFullscreenClip(url);}else{video.pause();video.hidden=true;video.style.display='none';miSyncFullscreenClip('')}}
 else if(url&&img.getAttribute('src')!==url)img.src=url;
 placeholder.textContent=isClip?'No main clip available':'No model images available';placeholder.hidden=!!url;document.getElementById('miModelName').textContent=model.title||model.name||'';document.querySelectorAll('#miAvatarGrid .mi-avatar').forEach(el=>el.classList.toggle('selected',el.dataset.id===String(id)))}
function miStepModel(direction){
 const rows=miFiltered().filter(model=>Boolean(getAvatarUrl(model)));
 if(!rows.length)return;
 const current=rows.findIndex(model=>String(model.id)===String(miSelectedId));
 const next=current<0?0:(current+direction+rows.length)%rows.length;
 miSelect(rows[next].id);
 const selected=document.querySelector('#miAvatarGrid .mi-avatar[data-id="'+CSS.escape(String(rows[next].id))+'"]');
 selected?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
}
let miVisibleLimit=60;
function miRender(){const grid=document.getElementById('miAvatarGrid');if(!grid)return;const rows=miFiltered();const fragment=document.createDocumentFragment();let rendered=0;for(const model of rows){if(rendered>=miVisibleLimit)break;const src=getAvatarUrl(model);if(!src)continue;rendered++;const btn=document.createElement('button');btn.type='button';btn.className='mi-avatar';btn.dataset.id=String(model.id);btn.title=model.title||'Model';btn.setAttribute('aria-label','Select '+(model.title||'model'));const img=document.createElement('img');img.src=src;img.alt=model.title||'Model avatar';img.loading='lazy';img.decoding='async';img.fetchPriority='low';btn.append(img);btn.onclick=()=>miSelect(model.id);fragment.append(btn)}grid.replaceChildren(fragment);if(rendered>=miVisibleLimit && rows.length>rendered){const more=document.createElement('button');more.type='button';more.className='mi-load-more';more.textContent='Load more models ('+rendered+' / '+rows.length+')';more.onclick=()=>{miVisibleLimit+=60;miRender()};grid.append(more)}if(!grid.children.length){const empty=document.createElement('div');empty.className='mi-empty';empty.textContent=rows.length?'No avatar images available':'No models match the selected tags';grid.append(empty)}const chosen=rows.find(m=>String(m.id)===String(miSelectedId));if(chosen)miSelect(chosen.id);else if(rows.length)miSelect(rows[0].id);else if(!rows.length){document.getElementById('miMainImage').style.display='none';document.getElementById('miPlaceholder').hidden=false;document.getElementById('miModelName').textContent=''}}
function toggleModelsInterface(force){const overlay=document.getElementById('modelsInterface');const on=typeof force==='boolean'?force:!overlay.classList.contains('active');overlay.classList.toggle('active',on);document.getElementById('interfaceToggleBtn')?.classList.toggle('active',on);document.getElementById('interfaceToggleBtn')?.setAttribute('aria-pressed',String(on));document.body.style.overflow=on?'hidden':'';if(!on){miExitFullscreen();const video=document.getElementById('miMainClip');if(video)video.pause()}if(on){miVisibleLimit=60;miMode='models';miRender();miSetMode('models')}}
document.getElementById('miTagSearch')?.addEventListener('input',miRenderTags);
document.addEventListener('pointerdown',e=>{if(miMode!=='models'&&!e.target.closest('#modelsInterface .mi-menu-anchor'))miSetMode('models');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&miFullscreenActive())return; if(e.key==='Escape'&&document.getElementById('modelsInterface')?.classList.contains('active')){e.stopImmediatePropagation();if(miMode!=='models')miSetMode('models');else toggleModelsInterface(false);}},true);

// Independent, stable Interface fullscreen stage: the video element is never replaced.
const miFsState={zoom:1,x:0,y:0,dragging:false,pointerId:null,startX:0,startY:0,originX:0,originY:0};
function miFullscreenActive(){const stage=document.getElementById('miFullscreenStage');return document.fullscreenElement===stage||stage.classList.contains('mi-fs-fallback')}
function miApplyZoom(){const s=miFsState,video=document.getElementById('miFullscreenVideo');video.style.transform=`translate3d(${s.x}px,${s.y}px,0) scale(${s.zoom})`;document.getElementById('miFullscreenZoomLabel').textContent=Math.round(s.zoom*100)+'%';document.getElementById('miFullscreenViewport').classList.toggle('mi-pannable',s.zoom>1)}
function miChangeZoom(delta){miFsState.zoom=Math.min(5,Math.max(1,Math.round((miFsState.zoom+delta)*100)/100));miApplyZoom()}
function miResetZoom(){miFsState.zoom=1;miFsState.x=0;miFsState.y=0;miApplyZoom()}
function miSyncFullscreenClip(url){if(!miFullscreenActive())return;const video=document.getElementById('miFullscreenVideo');if(!url){video.pause();video.removeAttribute('src');return}if(video.getAttribute('src')!==url){video.src=url;video.load()}video.play().catch(()=>{});miApplyZoom()}
async function miOpenFullscreen(){if(miPreviewMode!=='clip')return;const stage=document.getElementById('miFullscreenStage');if(miFullscreenActive())return;stage.style.display='block';try{if(!stage.requestFullscreen)throw Error('Fullscreen unsupported');await stage.requestFullscreen()}catch(err){stage.classList.add('mi-fs-fallback')}miSyncFullscreenClip(document.getElementById('miMainClip').getAttribute('src'));miApplyZoom()}
function miExitFullscreen(){const stage=document.getElementById('miFullscreenStage');if(!stage)return;stage.classList.remove('mi-fs-fallback');if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});stage.style.display='none';document.getElementById('miFullscreenVideo').pause()}
document.addEventListener('fullscreenchange',()=>{const stage=document.getElementById('miFullscreenStage');if(document.fullscreenElement!==stage&&!stage.classList.contains('mi-fs-fallback')){stage.style.display='none';document.getElementById('miFullscreenVideo').pause()}});
const miFsViewport=document.getElementById('miFullscreenViewport');
miFsViewport.addEventListener('wheel',e=>{if(!miFullscreenActive())return;e.preventDefault();miChangeZoom(e.deltaY<0?.1:-.1)},{passive:false});
miFsViewport.addEventListener('pointerdown',e=>{if(!miFullscreenActive()||miFsState.zoom<=1)return;const s=miFsState;s.dragging=true;s.pointerId=e.pointerId;s.startX=e.clientX;s.startY=e.clientY;s.originX=s.x;s.originY=s.y;miFsViewport.setPointerCapture(e.pointerId);miFsViewport.classList.add('mi-dragging');document.getElementById('miFullscreenStage').classList.add('mi-dragging')});
miFsViewport.addEventListener('pointermove',e=>{const s=miFsState;if(!s.dragging||s.pointerId!==e.pointerId)return;s.x=s.originX+e.clientX-s.startX;s.y=s.originY+e.clientY-s.startY;miApplyZoom()});
function miStopDrag(){miFsState.dragging=false;miFsState.pointerId=null;miFsViewport.classList.remove('mi-dragging');document.getElementById('miFullscreenStage').classList.remove('mi-dragging')}
miFsViewport.addEventListener('pointerup',miStopDrag);miFsViewport.addEventListener('pointercancel',miStopDrag);miFsViewport.addEventListener('lostpointercapture',miStopDrag);
document.addEventListener('keydown',e=>{if(!miFullscreenActive())return;const tag=document.activeElement?.tagName;if(['INPUT','TEXTAREA','SELECT'].includes(tag))return;switch(e.key){case 'ArrowRight':miStepModel(1);break;case 'ArrowLeft':miStepModel(-1);break;case '+':case '=':miChangeZoom(.25);break;case '-':case '_':miChangeZoom(-.25);break;case '0':miResetZoom();break;case 'Escape':miExitFullscreen();break;default:return}e.preventDefault();e.stopImmediatePropagation()},true);
