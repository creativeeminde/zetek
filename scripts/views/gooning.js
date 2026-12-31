
(()=>{'use strict';
const $=id=>document.getElementById(id), wall=$('gwWall'),view=$('gooningView');if(!wall)return;
let gwScope={type:'all',value:''},gwWebsiteCategory='',gwWebsiteTag='',gwPlaylists=[],gwPlaylistClips=new Map(),gwClipCategories=[];
const state={layout:'4',mode:'mixed',panels:[],selected:0,focus:false,edit:false,immersive:false,globalMute:false,presets:[],session:null};let library=[],pickerIndex=0,shuffleTimer,focusTimer,slideTimer,saveTimer,loadBusy=false;
let gwAllPaused=false,gwShuffleDeadline=0,gwShuffleRemaining=0,gwShuffleIntervalMs=0;
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modelList=()=>typeof allLoadedCards!=='undefined'&&Array.isArray(allLoadedCards)?allLoadedCards:[];
const favAPI=()=>window.StudioFavorites||window.studioFavorites||null;
function favorite(type,id){try{const api=favAPI();if(api?.isFavorite)return !!api.isFavorite(type,id);if(typeof isStudioFavorite==='function')return !!isStudioFavorite(type,id);if(typeof favIsFavorite==='function')return !!favIsFavorite(type,id)}catch(e){}return false}
function modelId(m){return String(m?.id??'')};function getModel(id){return modelList().find(m=>modelId(m)===String(id))}
function rating(m){return Number(m?.rating??m?.hotness_rating??m?.overall_rating??0)||0}
function tags(m){return Array.isArray(m?.tags)?m.tags:String(m?.tags||'').split(',').map(x=>x.trim()).filter(Boolean)}
function category(m){return String(m?.category||m?.categories||m?.site||'')}
function panel(){return {media:null,modelLock:'',volume:1,muted:true,speed:1,loop:true,fit:'contain',history:[],cursor:-1,span:1,lockedPosition:false}}
function count(){return state.layout==='custom'?state.panels.length:Number(state.layout)}
function notify(t){$('gwStatus').textContent=t;}
async function fetchLibrary(){
 const list=[];const models=modelList();
 const add=(entry)=>{if(entry.url&&typeof entry.url==='string')list.push(entry)};
 for(const m of models){const id=modelId(m),name=m.title||'Untitled';
  for(const [field,type] of [['related_images_with_tags','image'],['related_videos_with_tags','video'],['related_videos','video']]){
   for(const [i,a] of (Array.isArray(m[field])?m[field]:[]).entries()){
    const url=typeof a==='string'?a:a?.url||a?.video_url||a?.image_url||a?.src;
    add({key:type+':'+id+':'+field+':'+i,url,type,modelId:id,model:name,title:a?.title||(type==='video'?'Clip ':'Image ')+(i+1),tags:tags(m).concat(tags(a)),rating:rating(m),category:category(m),website:String(m.site_name||''),categoryIds:[],clipTags:tags(a),poster:a?.thumbnail_url||a?.thumbnail||a?.poster_url||''});
   }
  }
  if(m.main_clip_url)add({key:'mainclip:'+id,url:m.main_clip_url,type:'video',modelId:id,model:name,title:'Main clip',tags:tags(m),rating:rating(m),category:category(m),website:String(m.site_name||'')});
 }
 try{
  // The OnlyClips and Close Up tabs store clips here, sometimes linked via card_ids instead of card_id.
  const pageSize=1000;for(let offset=0;offset<10000;offset+=pageSize){
   const {data,error}=await supabaseClient.from('studiohub_global_clips').select('*').range(offset,offset+pageSize-1);
   if(error)throw error;
   for(const c of data||[]){const url=c.url||c.video_url||c.src;if(!url)continue;
    const ids=[c.card_id,...(Array.isArray(c.card_ids)?c.card_ids:[])].filter(x=>x!=null).map(String);
    if(!ids.length)ids.push('');
    for(const id of [...new Set(ids)]){const m=getModel(id);add({key:'clip:'+c.id+':'+id,url,type:'video',modelId:id,model:m?.title||c.model_name||'Clip',title:c.title||'Clip',tags:tags(m).concat(tags(c)),rating:rating(m),category:category(m),website:String(c.site_name||m?.site_name||''),categoryIds:(Array.isArray(c.category_ids)&&c.category_ids.length?c.category_ids:[c.category_id]).filter(x=>x!=null).map(String),clipTags:tags(c),source:'clip',id:c.id,poster:c.thumbnail_url||c.thumbnail||c.poster_url||c.poster||c.image_url||''})}
   }
   if(!data||data.length<pageSize)break;
  }
 }catch(e){notify('Clip library unavailable: '+e.message)}
 library=[...new Map(list.map(x=>[x.key,x])).values()];
 try{const [cats,pls,links]=await Promise.all([supabaseClient.from('studiohub_clip_categories').select('id,name'),supabaseClient.from('studiohub_playlists').select('id,name'),supabaseClient.from('studiohub_playlist_clips').select('playlist_id,clip_id').limit(10000)]);gwClipCategories=cats.data||[];gwPlaylists=pls.data||[];gwPlaylistClips=new Map();for(const link of links.data||[]){const id=String(link.playlist_id);if(!gwPlaylistClips.has(id))gwPlaylistClips.set(id,new Set());gwPlaylistClips.get(id).add(String(link.clip_id))}}catch(err){console.warn('Gooning clip filters:',err)}
 renderFilters();gwRenderScopeOptions();return library;
}
function gwMatchesScope(x){if(gwScope.type==='website'&&gwWebsiteCategory&&!(x.categoryIds||[]).includes(gwWebsiteCategory))return false;if(gwScope.type==='website'&&gwWebsiteTag&&!(x.clipTags||[]).some(t=>t.toLowerCase()===gwWebsiteTag.toLowerCase()))return false;if(gwScope.type==='all'||!gwScope.value)return true;if(x.type!=='video')return false;const v=gwScope.value;switch(gwScope.type){case 'category':return (x.categoryIds||[]).includes(v);case 'tag':return (x.clipTags||[]).some(t=>t.toLowerCase()===v.toLowerCase());case 'website':return (x.website||'').toLowerCase()===v.toLowerCase();case 'model':return String(x.modelId||'')===v;case 'playlist':return !!x.id&&!!gwPlaylistClips.get(v)?.has(String(x.id));default:return true}}
function gwRenderScopeOptions(){const type=$('gwScopeType').value,el=$('gwScopeValue'),old=gwScope.type===type?gwScope.value:'';let opts=[];if(type==='category')opts=gwClipCategories.map(c=>({id:String(c.id),name:c.name||'Unnamed'}));if(type==='tag')opts=[...new Set(library.filter(x=>x.type==='video').flatMap(x=>x.clipTags||[]))].sort().map(x=>({id:x,name:x}));if(type==='playlist')opts=gwPlaylists.map(p=>({id:String(p.id),name:p.name||'Unnamed'}));if(type==='website')opts=[...new Set(library.map(x=>x.website).filter(Boolean))].sort().map(x=>({id:x,name:x}));if(type==='model')opts=[...new Map(library.filter(x=>x.type==='video'&&x.modelId).map(x=>[String(x.modelId),{id:String(x.modelId),name:x.model||getModel(x.modelId)?.title||'Unnamed model'}])).values()].sort((a,b)=>a.name.localeCompare(b.name));el.replaceChildren(new Option('All '+(type==='all'?'clips':type+'s'),''),...opts.map(x=>new Option(x.name,x.id)));el.value=opts.some(x=>x.id===old)?old:'';gwScope={type,value:el.value};gwRenderWebsiteCategories();gwRenderWebsiteTags();gwUpdateScopeCount()}
function gwRenderWebsiteCategories(){const wrap=$('gwWebsiteCategoryWrap'),el=$('gwWebsiteCategory');wrap.style.display=gwScope.type==='website'?'inline-flex':'none';if(gwScope.type!=='website'){gwWebsiteCategory='';return;}const site=gwScope.value.toLowerCase();const clips=library.filter(x=>x.type==='video'&&(!site||(x.website||'').toLowerCase()===site));const ids=new Set(clips.flatMap(x=>x.categoryIds||[]));const opts=gwClipCategories.filter(c=>ids.has(String(c.id))).sort((a,b)=>String(a.name).localeCompare(String(b.name)));el.replaceChildren(new Option('All categories',''),...opts.map(c=>new Option(c.name||'Unnamed',String(c.id))));if(!ids.has(gwWebsiteCategory))gwWebsiteCategory='';el.value=gwWebsiteCategory;}
function gwRenderWebsiteTags(){const wrap=$('gwWebsiteTagWrap'),el=$('gwWebsiteTag');wrap.style.display=gwScope.type==='website'?'inline-flex':'none';if(gwScope.type!=='website'){gwWebsiteTag='';return;}const site=gwScope.value.toLowerCase();const clips=library.filter(x=>x.type==='video'&&(!site||(x.website||'').toLowerCase()===site)&&(!gwWebsiteCategory||(x.categoryIds||[]).includes(gwWebsiteCategory)));const tagMap=new Map();for(const clip of clips)for(const raw of clip.clipTags||[]){const t=String(raw).trim();if(t&&!tagMap.has(t.toLowerCase()))tagMap.set(t.toLowerCase(),t)}const opts=[...tagMap.values()].sort((a,b)=>a.localeCompare(b));el.replaceChildren(new Option('All tags',''),...opts.map(t=>new Option(t,t)));if(!opts.some(t=>t.toLowerCase()===gwWebsiteTag.toLowerCase()))gwWebsiteTag='';el.value=gwWebsiteTag;}
function gwApplyScope(){state.panels.forEach((p,i)=>{if(p.media&&!gwMatchesScope(resolve(p.media)||p.media))applyMedia(i,randomMedia(i));});}function gwUpdateScopeCount(){const n=library.filter(x=>x.type==='video'&&gwMatchesScope(x)).length;$('gwScopeCount').textContent=n+' matching clips';}
function available(p,extra={}){const excluded=$('gwExclude').value.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);return library.filter(x=>gwMatchesScope(x)&&(state.mode==='mixed'||x.type===state.mode)&&(!p?.modelLock||x.modelId===p.modelLock)&&(!extra.same||x.modelId===extra.same)&&(!extra.different||x.modelId!==extra.different)&&(!extra.favorites||favorite(x.type==='video'?'clip':'image',x.id||x.key)||favorite('model',x.modelId))&&(!extra.rated||x.rating>=4)&&!excluded.some(z=>x.model.toLowerCase().includes(z)||x.tags.some(t=>t.toLowerCase().includes(z))))}
function randomMedia(i,extra={}){const pool=available(state.panels[i],extra);const used=new Set(state.panels.map((p,j)=>j===i?'':p.media?.key));const unique=pool.filter(x=>!used.has(x.key));const arr=unique.length?unique:pool;return arr[Math.floor(Math.random()*arr.length)]||null}
function applyMedia(i,m,history=true){const p=state.panels[i];if(!p)return;if(m?.type==='video')gwSeenVideos.add(m.key);p.media=m;if(history&&m){p.history=p.history.slice(0,p.cursor+1);p.history.push(m.key);p.cursor=p.history.length-1}renderPanel(i);scheduleSave()}
function resolve(m){if(!m)return null;return library.find(x=>x.key===m.key)|| (m.url?m:null)}
function renderPanel(i){const p=state.panels[i],el=wall.children[i];if(!el||!p)return;gwUnloadVideos(el);el.replaceChildren();el.className='gw-panel'+(state.selected===i?' selected':'');el.draggable=state.edit&&!p.lockedPosition;el.dataset.index=i;el.style.gridColumn=state.layout==='custom'&&p.span>1?'span '+p.span:'';
const m=resolve(p.media);if(m){p.media=m;const media=document.createElement(m.type==='video'?'video':'img');media.src=m.url;media.style.objectFit=p.fit;media.preload=m.type==='video'?'auto':'metadata';if(m.type==='video'){media.controls=false;media.loop=p.loop;media.muted=p.muted||state.globalMute;media.volume=p.volume;media.playbackRate=p.speed;media.playsInline=true;media.autoplay=true;media.setAttribute('autoplay','');if(m.poster)media.poster=m.poster;media.onended=()=>{if($('gwShuffleMode').value==='completed')applyMedia(i,randomMedia(i))};media.onerror=()=>notify('Media unavailable in panel '+(i+1));}else{media.loading='lazy';media.onerror=()=>notify('Image unavailable in panel '+(i+1))}el.append(media);if(m.type==='video'){
 // Start each newly rendered clip immediately, including timer-driven shuffles.
 // Preserve the panel's sound settings and retry when media becomes playable.
 const start=()=>{if(!media.isConnected)return;media.muted=p.muted||state.globalMute;const attempt=media.play();if(attempt?.catch)attempt.catch(err=>{if(err?.name==='NotAllowedError'){console.warn('Browser requires user interaction for unmuted autoplay',err)}else if(media.isConnected&&media.readyState<3){media.addEventListener('canplay',start,{once:true})}})};
 start();
 media.addEventListener('canplay',()=>{if(media.isConnected&&media.paused)start()},{once:true});
 }}else{const empty=document.createElement('div');empty.className='gw-empty';empty.innerHTML='<div style="font-size:32px">＋</div><div>Add Media</div>';empty.onclick=()=>openPicker(i);el.append(empty);if(view.classList.contains('gw-extra-fullscreen')){empty.style.display='none';el.style.background='#000';}}
const label=document.createElement('div');label.className='gw-label';label.textContent=(i+1)+' · '+(m?m.model+' — '+m.title:'Empty');el.append(label);
const overlay=document.createElement('div');overlay.className='gw-overlay';overlay.innerHTML=`<div class="gw-toolbar"><button class="gw-btn" data-action="play">▶/Ⅱ</button><button class="gw-btn" data-action="mute">${p.muted?'🔇':'🔊'}</button><input data-action="volume" title="Volume" type="range" min="0" max="1" step="0.05" value="${p.volume}" style="width:65px"><select class="gw-select" data-action="speed">${[.5,.75,1,1.25,1.5,2].map(v=>`<option value="${v}" ${p.speed===v?'selected':''}>${v}×</option>`).join('')}</select><button class="gw-btn" data-action="loop">${p.loop?'↻':'↪'}</button><button class="gw-btn" data-action="prev">‹</button><button class="gw-btn" data-action="next">›</button><button class="gw-btn" data-action="random">⤨</button><button class="gw-btn" data-action="replace">＋</button><button class="gw-btn" data-action="remove">✕</button><button class="gw-btn" data-action="expand">⛶</button><button class="gw-btn" data-action="pip">PiP</button><select class="gw-select" data-action="fit"><option value="contain" ${p.fit==='contain'?'selected':''}>Fit</option><option value="cover" ${p.fit==='cover'?'selected':''}>Fill</option><option value="none" ${p.fit==='none'?'selected':''}>Original</option></select><button class="gw-btn" data-action="lock">${p.modelLock?'🔒':'🔓'}</button>${state.edit?`<button class="gw-btn" data-action="size">Size ${p.span}×</button><button class="gw-btn" data-action="position">${p.lockedPosition?'Unlock':'Lock position'}</button>`:''}</div>`;el.append(overlay);
const extraControls=document.createElement('div');extraControls.className='gw-extra-controls';extraControls.innerHTML=`<button type="button" data-action="prev" title="Previous video" aria-label="Previous video">‹</button><button type="button" data-action="play" title="Play or pause this video" aria-label="Play or pause this video">Ⅱ</button><button type="button" data-action="mute" title="Toggle sound" aria-label="Toggle sound">${p.muted||state.globalMute?'🔇':'🔊'}</button><button type="button" data-action="next" title="Next video" aria-label="Next video">›</button>`;overlay.append(extraControls);
if(m?.type==='video'){
 const timeline=document.createElement('div');timeline.className='gw-progress';
 const seek=document.createElement('input');seek.type='range';seek.min='0';seek.max='1000';seek.value='0';seek.step='1';seek.setAttribute('aria-label','Seek video');
 timeline.append(seek);el.append(timeline);
 const video=el.querySelector('video');
 const updateProgress=()=>{if(!video||!video.isConnected)return;const duration=video.duration;if(Number.isFinite(duration)&&duration>0){const fraction=Math.min(1,Math.max(0,video.currentTime/duration));seek.value=String(Math.round(fraction*1000));seek.style.setProperty('--gw-progress',(fraction*100)+'%')}else{seek.value='0';seek.style.setProperty('--gw-progress','0%')}};
 video.addEventListener('timeupdate',updateProgress);video.addEventListener('durationchange',updateProgress);video.addEventListener('loadedmetadata',updateProgress);
 seek.addEventListener('input',()=>{if(Number.isFinite(video.duration)&&video.duration>0){video.currentTime=(Number(seek.value)/1000)*video.duration;updateProgress()}});
 seek.addEventListener('click',e=>e.stopPropagation());
}
if(state.focus&&i===state.selected)el.style.gridColumn='span '+Math.min(2,wall.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1]||2);el.onclick=e=>{if(e.target.closest('button,select,input'))return;state.selected=i;updateSelection()};el.ondblclick=()=>{state.focus=false;layoutWall()};}
function updateSelection(){[...wall.children].forEach((el,i)=>el.classList.toggle('selected',i===state.selected));if(state.focus)layoutWall();if($('gwFocusMute').checked)wall.querySelectorAll('video').forEach((v,i)=>v.muted=state.globalMute||i!==state.selected||state.panels[i].muted)}
function gwOptimalColumns(n){
 const w=wall.clientWidth||window.innerWidth,h=wall.clientHeight||window.innerHeight;
 if(n<=1)return 1;
 let best=1,bestScore=-Infinity;
 for(let cols=1;cols<=n;cols++){
  const rows=Math.ceil(n/cols),cw=w/cols,ch=h/rows;
  // Estimate the largest uncropped media area, favoring complete rows.
  const ratios=state.panels.slice(0,n).map((p,i)=>{
   const v=wall.children[i]?.querySelector('video');
   return v?.videoWidth&&v?.videoHeight?v.videoWidth/v.videoHeight:9/16;
  });
  const area=ratios.reduce((sum,r)=>{
   const width=Math.min(cw,ch*r),height=width/r;
   return sum+width*height;
  },0);
  const score=area/(w*h)-((rows*cols-n)/(rows*cols))*0.015;
  if(score>bestScore){bestScore=score;best=cols}
 }
 return best;
}
function gwResizeWall(){
 if(!wall.isConnected||!state.panels.length)return;
 const n=state.panels.length,cols=gwOptimalColumns(n),rows=Math.ceil(n/cols);
 wall.style.gridTemplateColumns=`repeat(${cols},minmax(0,1fr))`;
 wall.style.gridTemplateRows=`repeat(${rows},minmax(0,1fr))`;
 wall.style.gap='0px';
}
const gwWallObserver=new ResizeObserver(()=>gwResizeWall());gwWallObserver.observe(wall);
wall.addEventListener('loadedmetadata',e=>{if(e.target.tagName==='VIDEO'&&!view.classList.contains('gw-extra-fullscreen'))gwResizeWall()},true);
function layoutWall(){const n=count();while(state.panels.length<n)state.panels.push(panel());while(state.panels.length>n)state.panels.pop();const cols=gwOptimalColumns(n);wall.style.gridTemplateColumns=`repeat(${cols},minmax(0,1fr))`;wall.style.gridTemplateRows=`repeat(${Math.ceil(n/cols)},minmax(0,1fr))`;wall.style.gap='0px';wall.replaceChildren(...state.panels.map(()=>document.createElement('div')));state.panels.forEach((_,i)=>renderPanel(i));if(state.focus){wall.children[state.selected]?.style.setProperty('grid-column','span '+Math.min(2,cols))}scheduleSave()}
function openPicker(i){pickerIndex=i;$('gwPicker').style.display='flex';fetchLibrary().then(renderPicker)}
function renderFilters(){const fill=(id,values,first)=>{const el=$(id),old=el.value;el.replaceChildren(new Option(first,''),...values.filter(Boolean).sort().map(x=>new Option(x,x)));el.value=old};fill('gwModelFilter',modelList().map(x=>x.title),'All models');fill('gwCategoryFilter',[...new Set(library.map(x=>x.category))],'All categories');fill('gwTagFilter',[...new Set(library.flatMap(x=>x.tags))],'All tags')}
function renderPicker(){const q=$('gwSearch').value.toLowerCase(),model=$('gwModelFilter').value,cat=$('gwCategoryFilter').value,tag=$('gwTagFilter').value,min=Number($('gwRatingFilter').value),fav=$('gwFavoritesOnly').checked;const items=available(state.panels[pickerIndex]).filter(x=>(!q||(x.model+' '+x.title+' '+x.tags.join(' ')).toLowerCase().includes(q))&&(!model||x.model===model)&&(!cat||x.category===cat)&&(!tag||x.tags.includes(tag))&&x.rating>=min&&(!fav||favorite('model',x.modelId)||favorite(x.type==='video'?'clip':'image',x.id||x.key)));const grid=$('gwMediaGrid');grid.replaceChildren();for(const m of items.slice(0,300)){const b=document.createElement('button');b.className='gw-media-item';const poster=m.poster||m.thumbnail_url||m.thumbnail||m.poster_url||getModel(m.modelId)?.main_image_url||'';
const img=document.createElement(m.type==='video'?'video':'img');
if(m.type==='video'){
 img.muted=true;img.playsInline=true;img.preload='metadata';img.src=m.url;
 if(poster)img.poster=poster;
 img.addEventListener('loadedmetadata',()=>{try{if(Number.isFinite(img.duration)&&img.duration>0)img.currentTime=Math.min(0.5,img.duration/4);else img.currentTime=0.2}catch(e){}},{once:true});
 img.addEventListener('error',()=>{if(poster){const fallback=document.createElement('img');fallback.src=poster;fallback.alt='Video thumbnail';img.replaceWith(fallback)}},{once:true});
}else{img.loading='lazy';img.src=m.url;img.alt='Image thumbnail'}
b.append(img);const label=document.createElement('span');label.textContent=(m.type==='video'?'▶ ':'▧ ')+m.model+' — '+m.title;b.append(label);b.onclick=()=>{applyMedia(pickerIndex,m);$('gwPicker').style.display='none'};grid.append(b)}if(!items.length)grid.textContent='No matching media found.'}
function next(i,delta){
 const p=state.panels[i];if(!p)return;
 // Navigate the ENTIRE currently selected filter, not the short history or current wall.
 const pool=available(p).filter(m=>m.type==='video');
 if(!pool.length){notify('No videos match the selected filters.');return;}
 const currentKey=p.media?.key;
 const currentIndex=pool.findIndex(m=>m.key===currentKey);
 const direction=delta<0?-1:1;
 // Prefer a different clip from the full filtered library, avoiding clips on other panels.
 const occupied=new Set(state.panels.filter((_,j)=>j!==i).map(q=>q.media?.key).filter(Boolean));
 let chosen=null;
 for(let step=1;step<=pool.length;step++){
  const index=((currentIndex<0?(direction>0?-1:0):currentIndex)+direction*step%pool.length+pool.length*2)%pool.length;
  const candidate=pool[index];
  if(candidate.key!==currentKey&&!occupied.has(candidate.key)){chosen=candidate;break;}
 }
 // If every other video is on screen, allow navigation without getting stuck.
 if(!chosen&&pool.length>1){const index=((currentIndex<0?0:currentIndex)+direction+pool.length)%pool.length;chosen=pool[index]}
 if(!chosen)return;
 applyMedia(i,chosen);
 const video=wall.children[i]?.querySelector('video');
 if(video){video.autoplay=true;video.play().catch(()=>{video.addEventListener('canplay',()=>video.play().catch(()=>{}),{once:true})})}
}

// Video identities are remembered for the entire wall session, including initial selections.
const gwSeenVideos=new Set();
let gwShuffleGeneration=0;
let gwShuffleInProgress=false;
const gwShufflePlaybackControllers=new WeakMap();
function gwUnloadVideos(root){
 if(!root)return;
 root.querySelectorAll('video').forEach(v=>{
  const controller=gwShufflePlaybackControllers.get(v);
  if(controller){controller.abort();gwShufflePlaybackControllers.delete(v)}
  const jumpController=gwRandomJumpControllers.get(v);if(jumpController){jumpController.abort();gwRandomJumpControllers.delete(v)}
  try{v.pause()}catch(e){}
  // Detach before resetting the resource, so the retired decoder cannot paint again.
  v.remove();
  v.onended=null;v.onerror=null;v.onloadeddata=null;v.oncanplay=null;
  v.removeAttribute('autoplay');v.removeAttribute('src');
  v.querySelectorAll('source').forEach(source=>source.removeAttribute('src'));
  try{v.load()}catch(e){}
 });
}
function gwShuffleUniqueVideos(){
 // Build the pool from the SAME website/category and panel restrictions used by playback.
 // Previously the session-wide seen set could exhaust this smaller pool and silently
 // replace every panel with null, creating an entirely black fullscreen wall.
 const previousKeys=new Set(state.panels.map(p=>p.media?.key).filter(Boolean));
 previousKeys.forEach(k=>gwSeenVideos.add(k));
 const eligible=state.panels.map(p=>available(p).filter(m=>m.type==='video'));
 const allKeys=new Set(eligible.flat().map(m=>m.key));
 if(!allKeys.size){notify('No clips match the current website and category.');return false;}
 let fresh=new Set([...allKeys].filter(k=>!gwSeenVideos.has(k)));
 if(!fresh.size){
  // All matching clips have been shown. Start a fresh rotation rather than blanking the wall.
  gwSeenVideos.clear();
  fresh=new Set(allKeys);
 }
 const selected=new Set();
 const nextMedia=eligible.map((pool,i)=>{
  const shuffled=pool.slice().sort(()=>Math.random()-.5);
  // Prefer unseen clips, then clips not already on the wall, then any distinct clip.
  const choice=shuffled.find(m=>fresh.has(m.key)&&!selected.has(m.key)&&!previousKeys.has(m.key))
   ||shuffled.find(m=>fresh.has(m.key)&&!selected.has(m.key))
   ||shuffled.find(m=>!selected.has(m.key)&&!previousKeys.has(m.key))
   ||shuffled.find(m=>!selected.has(m.key))
   ||null;
  if(choice)selected.add(choice.key);
  return choice;
 });
 // Do not discard an existing video merely because the filtered pool is smaller
 // than the grid. Preserve its playback instead of turning the panel black.
 const finalMedia=nextMedia.map((m,i)=>m||state.panels[i].media||null);
 if(!finalMedia.some(Boolean))return false;
 Array.from(wall.children).forEach(gwUnloadVideos);
 state.panels.forEach((p,i)=>{
  const media=finalMedia[i];p.media=media;
  if(media){gwSeenVideos.add(media.key);p.history.push(media.key);p.cursor=p.history.length-1;}
 });
 state.panels.forEach((_,i)=>renderPanel(i));
 scheduleSave();
 return true;
}
function shuffle(mode='all'){if(gwAllPaused)return;if(!library.length){fetchLibrary().then(()=>{if(!gwAllPaused)shuffle(mode)});return}let indices=state.panels.map((_,i)=>i);if(mode==='one')indices=[Math.floor(Math.random()*indices.length)];if(mode==='completed')indices=indices.filter(i=>!wall.children[i]?.querySelector('video')||wall.children[i].querySelector('video').ended);for(const i of indices){const p=state.panels[i],extra=mode==='same'?{same:p.media?.modelId}:mode==='different'?{different:p.media?.modelId}:mode==='favorites'?{favorites:true}:mode==='rated'?{rated:true}:{};applyMedia(i,randomMedia(i,extra))}}
function gwShuffleFullscreen(){
 // No awaits: the whole transition is committed in the originating click gesture.
 const generation=++gwShuffleGeneration;
 if(gwShuffleInProgress)return;
 gwShuffleInProgress=true;
 try{
  // Preserve the sound settings selected before entering Extra Fullscreen.
  state.panels.forEach(p=>{p.loop=true;});
  if(!library.length){notify('Videos are still loading. Try Shuffle again when the library is ready.');fetchLibrary();return;}
  if(!gwShuffleUniqueVideos())return;
  // One play request per new element; do not register repeated canplay retries.
  for(const v of allVideos()){
   if(generation!==gwShuffleGeneration)break;
   const controller=new AbortController();
   gwShufflePlaybackControllers.set(v,controller);
   v.loop=true;v.autoplay=true;v.playsInline=true;
   const panel=state.panels[Number(v.closest('.gw-panel')?.dataset.index)];
   const shouldMute=state.globalMute || (panel?.muted ?? true);
   v.defaultMuted=shouldMute;v.muted=shouldMute;
   v.volume=panel?.volume ?? 1;
   const attempt=v.play();
   attempt?.catch?.(err=>{
    if(controller.signal.aborted||generation!==gwShuffleGeneration||!v.isConnected)return;
    if(err?.name==='NotAllowedError')notify('Browser blocked sound autoplay. Allow autoplay with sound for this site.');
   });
  }
  scheduleSave();
 }finally{gwShuffleInProgress=false;}
}
// Random Jump is independent of Shuffle: it reuses the existing filtered selection
// and then seeks every selected video independently after metadata becomes available.
let gwRandomJumpGeneration=0;
const gwRandomJumpControllers=new WeakMap();
function gwRandomJumpSeek(video,generation){
 const controller=new AbortController();
 gwRandomJumpControllers.set(video,controller);
 const signal=controller.signal;
 const valid=()=>!signal.aborted&&generation===gwRandomJumpGeneration&&video.isConnected;
 const cleanup=()=>{controller.abort();gwRandomJumpControllers.delete(video)};
 const play=()=>{if(!signal.aborted&&generation===gwRandomJumpGeneration&&video.isConnected){video.autoplay=true;video.play().catch(err=>{if(err?.name==='NotAllowedError')notify('Browser blocked autoplay with sound. Allow autoplay for this site.');});}};
 const attempt=()=>{
  if(!valid()){cleanup();return}
  const d=video.duration;
  if(!Number.isFinite(d)||d<=0){play();cleanup();return}
  const low=d<3?0.05:0.10, high=d<3?0.65:0.85;
  const target=Math.min(Math.max(d*(low+Math.random()*(high-low)),0),Math.max(0,d-0.15));
  try{
   if(video.seekable.length){
    let seekTo=target;let found=false;
    for(let j=0;j<video.seekable.length;j++){const a=video.seekable.start(j),b=video.seekable.end(j);if(target>=a&&target<=b){found=true;break}if(!found&&b>a){seekTo=Math.min(Math.max(target,a),b-0.05);found=true}}
    if(found)video.currentTime=Math.max(0,seekTo);else video.currentTime=target;
   }else video.currentTime=target;
  }catch(e){try{video.currentTime=0}catch(_){} }
  play();cleanup();
 };
 if(video.readyState>=1)attempt();
 else{
  video.addEventListener('loadedmetadata',attempt,{once:true,signal});
  video.addEventListener('error',()=>{play();cleanup()},{once:true,signal});
  video.addEventListener('emptied',()=>{if(valid())play()},{once:true,signal});
 }
}
function gwRandomJump(){
 const generation=++gwRandomJumpGeneration;
 // The existing filtered Shuffle picker already handles pool exhaustion and duplicates.
 if(!library.length){notify('Videos are still loading.');fetchLibrary();return}
 if(!gwShuffleUniqueVideos())return;
 allVideos().forEach(v=>{
  const old=gwRandomJumpControllers.get(v);if(old)old.abort();
  const p=state.panels[Number(v.closest('.gw-panel')?.dataset.index)];
  v.muted=state.globalMute||(p?.muted??true);v.volume=p?.volume??1;
  v.loop=p?.loop??true;v.playsInline=true;v.autoplay=true;
  gwRandomJumpSeek(v,generation);
 });
 scheduleSave();
}
const gwCenterRandomJump=document.getElementById('gwCenterRandomJump');
const gwCenterShuffle=document.getElementById('gwCenterShuffle');
let gwCenterShuffleHideTimer=null;
function gwCenterShuffleShow(){
 if(!view.classList.contains('gw-extra-fullscreen'))return;
 clearTimeout(gwCenterShuffleHideTimer);
 gwCenterShuffle.classList.add('gw-shuffle-visible');gwCenterRandomJump.classList.add('gw-shuffle-visible');
 gwCenterShuffleHideTimer=setTimeout(()=>{
  gwCenterShuffle.classList.remove('gw-shuffle-visible');gwCenterRandomJump.classList.remove('gw-shuffle-visible');
  gwCenterShuffleHideTimer=null;
 },1000);
}
function gwCenterShuffleHide(){
 clearTimeout(gwCenterShuffleHideTimer);
 gwCenterShuffleHideTimer=setTimeout(()=>{
  gwCenterShuffle.classList.remove('gw-shuffle-visible');gwCenterRandomJump.classList.remove('gw-shuffle-visible');
  gwCenterShuffleHideTimer=null;
 },1000);
}
gwCenterShuffle.addEventListener('click',e=>{e.stopPropagation();gwShuffleFullscreen();gwCenterShuffleShow()});
gwCenterRandomJump.addEventListener('click',e=>{e.stopPropagation();gwRandomJump();gwCenterShuffleShow()});
view.addEventListener('pointermove',e=>{
 if(!view.classList.contains('gw-extra-fullscreen'))return;
 const r=gwCenterShuffle.getBoundingClientRect();
 const near=Math.abs(e.clientX-(r.left+r.width/2))<Math.max(85,r.width)&&Math.abs(e.clientY-(r.top+r.height/2))<Math.max(85,r.height);
 if(near)gwCenterShuffleShow();
},{passive:true});
function allVideos(){return [...wall.querySelectorAll('video')]};
function pauseAll(){
 gwAllPaused=true;
 if(gwShuffleIntervalMs){gwShuffleRemaining=gwShuffleDeadline?Math.max(0,gwShuffleDeadline-performance.now()):gwShuffleIntervalMs;}
 clearTimeout(shuffleTimer);shuffleTimer=null;
 allVideos().forEach(v=>v.pause());
}
function playAll(){
 gwAllPaused=false;
 const videos=allVideos();
 // Start all media in the same event turn, without sequential awaits.
 videos.forEach(v=>{const index=Number(v.closest('.gw-panel')?.dataset.index);const p=state.panels[index];if(p){v.muted=state.globalMute||p.muted;v.volume=p.volume??1;}v.play().catch(()=>notify('Browser blocked autoplay. Click Play again to start videos.'));});
 if(gwShuffleIntervalMs&&!shuffleTimer)gwScheduleAutoShuffle(gwShuffleRemaining||gwShuffleIntervalMs);
}
function gwScheduleAutoShuffle(delay){
 clearTimeout(shuffleTimer);shuffleTimer=null;
 if(!gwShuffleIntervalMs||gwAllPaused)return;
 const wait=Math.max(0,delay);
 gwShuffleDeadline=performance.now()+wait;
 shuffleTimer=setTimeout(()=>{
  shuffleTimer=null;
  if(gwAllPaused)return;
  if(!view.classList.contains('hidden'))shuffle($('gwShuffleMode').value);
  gwShuffleRemaining=gwShuffleIntervalMs;
  gwScheduleAutoShuffle(gwShuffleIntervalMs);
 },wait);
}
function snapshot(){return {layout:state.layout,mode:state.mode,panels:state.panels.map(p=>({...p,media:null,history:[],cursor:-1})),shuffleTime:$('gwShuffleTime').value,scopeType:gwScope.type,scopeValue:gwScope.value,websiteCategory:gwWebsiteCategory,websiteTag:gwWebsiteTag,shuffleMode:$('gwShuffleMode').value,slideTime:$('gwSlideTime').value,transition:$('gwTransition').value,focusInterval:$('gwFocusInterval').value,autoFocus:$('gwAutoFocus').checked,focusMute:$('gwFocusMute').checked,exclude:$('gwExclude').value}}
function restore(x){if(!x)return;state.layout=x.layout||'4';state.mode=x.mode||'mixed';state.panels=(x.panels||[]).map(p=>({...panel(),...p,media:null,history:[],cursor:-1}));$('gwLayout').value=state.layout;$('gwMode').value=state.mode;for(const [id,key] of [['gwShuffleTime','shuffleTime'],['gwShuffleMode','shuffleMode'],['gwSlideTime','slideTime'],['gwTransition','transition'],['gwFocusInterval','focusInterval'],['gwExclude','exclude']])if(x[key]!=null)$(id).value=x[key];$('gwScopeType').value=x.scopeType||'all';gwScope={type:$('gwScopeType').value,value:x.scopeValue||''};gwWebsiteCategory=x.websiteCategory||'';gwWebsiteTag=x.websiteTag||'';gwRenderScopeOptions();$('gwAutoFocus').checked=!!x.autoFocus;$('gwFocusMute').checked=!!x.focusMute;layoutWall();startTimers()}
async function authId(){try{const {data}=await supabaseClient.auth.getUser();return data?.user?.id||null}catch(e){return null}}
const GW_LOCAL_SESSIONS='studiohub_gooning_saved_sessions_v2';
function localPresets(){try{return JSON.parse(localStorage.getItem(GW_LOCAL_SESSIONS))||[]}catch{return []}}
function putLocalPresets(rows){localStorage.setItem(GW_LOCAL_SESSIONS,JSON.stringify(rows))}
async function listPresets(){
 const local=localPresets();let remote=[];const uid=await authId();
 if(uid){try{const {data,error}=await supabaseClient.from('studiohub_gooning_sessions').select('*').eq('user_id',uid).order('updated_at',{ascending:false});if(error){console.warn('Gooning cloud sessions:',error.message)}else remote=data||[]}catch(e){console.warn(e)}}
 const seen=new Set();state.presets=[...remote,...local].filter(p=>{if(seen.has(p.id))return false;seen.add(p.id);return true}).sort((a,b)=>new Date(b.updated_at||0)-new Date(a.updated_at||0));
 renderPresets();
}
function renderPresets(){const bar=$('gwPresets');bar.replaceChildren();if(!state.presets.length){const empty=document.createElement('div');empty.className='gw-session-empty';empty.textContent='No saved sessions yet. Arrange your videos and click Save session.';bar.append(empty);return}for(const s of state.presets){const box=document.createElement('div');box.className='gw-session-card';const title=document.createElement('button');title.type='button';title.className='gw-btn gw-session-open';const name=document.createElement('strong');name.textContent='▦ '+s.name;const detail=document.createElement('small');detail.textContent=(s.config?.panels?.filter(p=>p.media).length||0)+' media · '+(s.config?.panels?.length||0)+' panels';title.append(name,detail);title.onclick=async()=>{try{await fetchLibrary();state.session=s.id;restore(s.config);notify('Loaded '+s.name)}catch(err){notify('Could not load session: '+err.message)}};box.append(title);const actions=document.createElement('div');actions.className='gw-session-actions';for(const [txt,label,fn] of [['✎','Rename',async()=>{const name=prompt('Rename session',s.name);if(name?.trim())await mutate('update',{name:name.trim()},s.id)}],['⧉','Duplicate',async()=>{await mutate('insert',{name:s.name+' Copy',config:s.config})}],['✕','Delete',async()=>{if(confirm('Delete '+s.name+'?'))await mutate('delete',{},s.id)}]]){const b=document.createElement('button');b.type='button';b.className='gw-btn';b.title=label;b.setAttribute('aria-label',label+' '+s.name);b.textContent=txt;b.onclick=fn;actions.append(b)}box.append(actions);bar.append(box)}}

async function mutate(op,values,id){
 const uid=await authId();const existing=state.presets.find(x=>x.id===id);const isLocal=!uid||String(id||'').startsWith('local-')||!existing?.user_id;
 if(isLocal){let rows=localPresets();let record;
  if(op==='insert'){record={id:'local-'+(crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)),name:values.name,config:values.config,created_at:new Date().toISOString(),updated_at:new Date().toISOString()};rows.unshift(record);state.session=record.id}
  else if(op==='update'){rows=rows.map(x=>x.id===id?{...x,...values,updated_at:new Date().toISOString()}:x)}
  else if(op==='delete'){rows=rows.filter(x=>x.id!==id);if(state.session===id)state.session=null}
  try{putLocalPresets(rows);await listPresets();notify(op==='delete'?'Session deleted':op==='update'?'Session updated':'Session saved on this device')}catch(e){notify('Could not save locally: '+e.message)}return;
 }
 try{let q=supabaseClient.from('studiohub_gooning_sessions');let result;
 if(op==='insert')result=await q.insert({...values,user_id:uid}).select().single();
 else if(op==='update')result=await q.update({...values,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',uid).select().single();
 else result=await q.delete().eq('id',id).eq('user_id',uid);
 if(result.error){notify('Cloud save failed: '+result.error.message);return}
 if(op==='insert')state.session=result.data.id;
 if(op==='delete'&&state.session===id)state.session=null;
 notify(op==='delete'?'Session deleted':'Session saved');await listPresets();
 }catch(e){notify('Cloud operation failed: '+e.message)}
}
async function saveSession(){const existing=state.presets.find(x=>x.id===state.session);const name=prompt('Session name',existing?.name||'My Media Wall');if(!name?.trim())return;if(existing)await mutate('update',{name:name.trim(),config:snapshot()},existing.id);else await mutate('insert',{name:name.trim(),config:snapshot()})}
function scheduleSave(){if(loadBusy)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem('studiohub_gooning_draft_v1',JSON.stringify(snapshot()))}catch(e){}},350)}
function startTimers(){clearTimeout(shuffleTimer);shuffleTimer=null;clearInterval(focusTimer);clearInterval(slideTimer);let t=$('gwShuffleTime').value;if(t==='custom'){t=prompt('Shuffle interval in seconds (minimum 5)','45');if(!t||!Number.isFinite(+t)||+t<5){$('gwShuffleTime').value='0';t=0}}gwShuffleIntervalMs=+t>0?+t*1000:0;gwShuffleRemaining=gwShuffleIntervalMs;if(gwShuffleIntervalMs&&!gwAllPaused&&!view.classList.contains('hidden'))gwScheduleAutoShuffle(gwShuffleIntervalMs);if(!view.classList.contains('hidden')&&$('gwAutoFocus').checked)focusTimer=setInterval(()=>{state.selected=(state.selected+1)%state.panels.length;state.focus=true;layoutWall()},Number($('gwFocusInterval').value)*1000);if(!view.classList.contains('hidden')&&+$('gwSlideTime').value)slideTimer=setInterval(()=>{if(!view.classList.contains('hidden'))state.panels.forEach((p,i)=>{if(p.media?.type==='image'){const m=randomMedia(i);if(m?.type==='image')applyMedia(i,m)}})},Number($('gwSlideTime').value)*1000);scheduleSave()}
let gwExtraPreviousOverflow='';
let gwPointerIdleTimer=null;
function gwWakePointer(){if(!view.classList.contains('gw-extra-fullscreen'))return;view.classList.remove('gw-pointer-idle');clearTimeout(gwPointerIdleTimer);gwPointerIdleTimer=setTimeout(()=>{if(view.classList.contains('gw-extra-fullscreen'))view.classList.add('gw-pointer-idle')},5000)}
view.addEventListener('pointermove',gwWakePointer,{passive:true});
view.addEventListener('pointerdown',gwWakePointer,{passive:true});

// Extra Fullscreen: controls time out even while the pointer remains over them.
const gwControlsTimers = new WeakMap();
function gwShowTimedControls(panel){
 if(!view.classList.contains('gw-extra-fullscreen')||!panel)return;
 clearTimeout(gwControlsTimers.get(panel));
 panel.classList.add('gw-controls-visible');
 gwControlsTimers.set(panel,setTimeout(()=>{
  panel.classList.remove('gw-controls-visible');
  gwControlsTimers.delete(panel);
 },2000));
}
wall.addEventListener('pointerover',e=>{
 const panel=e.target.closest('.gw-panel');
 if(panel&&!panel.contains(e.relatedTarget))gwShowTimedControls(panel);
},{passive:true});
wall.addEventListener('pointermove',e=>{
 const panel=e.target.closest('.gw-panel');
 if(panel)gwShowTimedControls(panel);
},{passive:true});
function toggleExtraFullscreen(force){const enable=typeof force==='boolean'?force:!view.classList.contains('gw-extra-fullscreen');if(enable){gwExtraPreviousOverflow=document.body.style.overflow;view.classList.add('gw-extra-fullscreen');document.body.style.overflow='hidden';gwWakePointer();view.requestFullscreen?.().catch(()=>{});}else{view.classList.remove('gw-extra-fullscreen','gw-pointer-idle');gwCenterShuffle.classList.remove('gw-shuffle-visible');gwCenterRandomJump.classList.remove('gw-shuffle-visible');clearTimeout(gwCenterShuffleHideTimer);clearTimeout(gwPointerIdleTimer);document.body.style.overflow=gwExtraPreviousOverflow;if(document.fullscreenElement===view)document.exitFullscreen?.().catch(()=>{});} }
document.addEventListener('fullscreenchange',()=>{if(view.classList.contains('gw-extra-fullscreen')&&!document.fullscreenElement)toggleExtraFullscreen(false)});
function immersive(){state.immersive=!state.immersive;view.classList.toggle('gw-immersive',state.immersive);document.querySelector('header')?.classList.toggle('hidden',state.immersive);document.body.style.overflow=state.immersive?'hidden':''}
wall.addEventListener('play',e=>{if(e.target.tagName==='VIDEO'){const b=e.target.closest('.gw-panel')?.querySelector('.gw-extra-controls [data-action=play]');if(b)b.textContent='Ⅱ'}},true);
wall.addEventListener('pause',e=>{if(e.target.tagName==='VIDEO'){const b=e.target.closest('.gw-panel')?.querySelector('.gw-extra-controls [data-action=play]');if(b)b.textContent='▶'}},true);
wall.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;e.stopPropagation();const i=Number(b.closest('.gw-panel').dataset.index),p=state.panels[i],v=wall.children[i].querySelector('video');switch(b.dataset.action){case'play':if(v){if(v.paused)v.play().catch(()=>notify('Playback blocked'));else v.pause();const playButton=b.closest('.gw-panel')?.querySelector('.gw-extra-controls [data-action="play"]');if(playButton)playButton.textContent=v.paused?'▶':'Ⅱ'}break;case'mute':p.muted=!p.muted;if(v)v.muted=p.muted||state.globalMute;wall.children[i].querySelectorAll('[data-action="mute"]').forEach(btn=>btn.textContent=p.muted||state.globalMute?'🔇':'🔊');scheduleSave();break;case'loop':p.loop=!p.loop;if(v)v.loop=p.loop;renderPanel(i);break;case'prev':next(i,-1);break;case'next':next(i,1);break;case'random':applyMedia(i,randomMedia(i));break;case'replace':openPicker(i);break;case'remove':applyMedia(i,null);break;case'expand':wall.children[i].requestFullscreen?.();break;case'pip':if(v&&document.pictureInPictureEnabled)try{await v.requestPictureInPicture()}catch(e){notify(e.message)}break;case'lock':if(p.modelLock)p.modelLock='';else if(p.media?.modelId)p.modelLock=p.media.modelId;else{const name=prompt('Model name to lock');p.modelLock=modelList().find(m=>m.title?.toLowerCase()===name?.toLowerCase())?.id||''}renderPanel(i);break;case'size':p.span=p.span%4+1;state.layout='custom';$('gwLayout').value='custom';layoutWall();break;case'position':p.lockedPosition=!p.lockedPosition;renderPanel(i);break}});
wall.addEventListener('input',e=>{const action=e.target.dataset.action;if(!action)return;const i=Number(e.target.closest('.gw-panel').dataset.index),p=state.panels[i],v=wall.children[i].querySelector('video');if(action==='volume'){p.volume=+e.target.value;if(v)v.volume=p.volume}else if(action==='speed'){p.speed=+e.target.value;if(v)v.playbackRate=p.speed}else if(action==='fit'){p.fit=e.target.value;const m=wall.children[i].querySelector('video,img');if(m)m.style.objectFit=p.fit}scheduleSave()});
let dragIndex=null;wall.addEventListener('dragstart',e=>{const el=e.target.closest('.gw-panel');if(!el||!state.edit)return;dragIndex=+el.dataset.index;el.classList.add('dragging')});wall.addEventListener('dragover',e=>{if(state.edit)e.preventDefault()});wall.addEventListener('drop',e=>{e.preventDefault();const el=e.target.closest('.gw-panel');if(el&&dragIndex!==null&&!state.panels[+el.dataset.index].lockedPosition){const j=+el.dataset.index;[state.panels[dragIndex],state.panels[j]]=[state.panels[j],state.panels[dragIndex]];layoutWall()}dragIndex=null});
view.addEventListener('click',async e=>{const b=e.target.closest('[data-gw]');if(!b)return;const action=b.dataset.gw;switch(action){case'play':playAll();break;case'pause':pauseAll();break;case'mute':state.globalMute=true;allVideos().forEach(v=>v.muted=true);break;case'unmute':state.globalMute=false;state.panels.forEach(p=>p.muted=false);allVideos().forEach(v=>{v.muted=false;if(v.volume===0)v.volume=1});scheduleSave();break;case'loop':state.panels.forEach(p=>p.loop=!p.loop);allVideos().forEach((v,i)=>v.loop=state.panels[i]?.loop);break;case'shuffle':shuffle();break;case'randomjump':gwRandomJump();break;case'sync':allVideos().forEach(v=>{v.currentTime=0;v.play().catch(()=>{})});break;case'fullscreen':if(document.fullscreenElement)document.exitFullscreen();else view.requestFullscreen?.();break;case'extraFullscreen':toggleExtraFullscreen();break;case'reset':if(confirm('Clear media wall?')){gwSeenVideos.clear();Array.from(wall.children).forEach(gwUnloadVideos);state.panels=Array.from({length:count()},panel);layoutWall()}break;case'immersive':immersive();break;case'tight':view.classList.toggle('tight');break;case'focus':state.focus=!state.focus;layoutWall();break;case'edit':state.edit=!state.edit;b.classList.toggle('active',state.edit);layoutWall();break;case'equal':state.panels.forEach(p=>p.span=1);layoutWall();break;case'save':await saveSession();break;case'refreshsessions':await listPresets();break;case'closepicker':$('gwPicker').style.display='none';break;case'pickrandom':applyMedia(pickerIndex,randomMedia(pickerIndex));$('gwPicker').style.display='none';break;case'addurl':{const url=$('gwDirect').value.trim();if(!/^https?:\/\//i.test(url)){notify('Enter a valid HTTPS or HTTP URL');break}const type=$('gwDirectType').value;applyMedia(pickerIndex,{key:'url:'+url,url,type,model:'Direct URL',title:url.split('/').pop(),modelId:'',source:'url'});$('gwPicker').style.display='none';break}case'favclips':shuffle('favorites');break;case'favmodels':shuffle('favorites');break;case'similar':shuffle('rated');break;case'category':{const m=state.panels[state.selected]?.media,cat=m?.category;state.panels.forEach((p,i)=>{const pool=available(p).filter(x=>x.category===cat);if(pool.length)applyMedia(i,pool[Math.floor(Math.random()*pool.length)])});break}}});
$('gwScopeType').addEventListener('change',()=>{gwRenderScopeOptions();gwApplyScope();scheduleSave()});$('gwScopeValue').addEventListener('change',e=>{gwScope.value=e.target.value;gwRenderWebsiteCategories();gwRenderWebsiteTags();gwUpdateScopeCount();gwApplyScope();scheduleSave()});
$('gwWebsiteCategory').addEventListener('change',e=>{gwWebsiteCategory=e.target.value;gwRenderWebsiteTags();gwUpdateScopeCount();gwApplyScope();scheduleSave()});$('gwWebsiteTag').addEventListener('change',e=>{gwWebsiteTag=e.target.value;gwUpdateScopeCount();gwApplyScope();scheduleSave()});
$('gwLayout').onchange=e=>{state.layout=e.target.value;if(state.layout==='custom'){const n=Number(prompt('Number of custom panels (1–16)',state.panels.length));if(Number.isInteger(n)&&n>=1&&n<=16){while(state.panels.length<n)state.panels.push(panel());while(state.panels.length>n)state.panels.pop();}else{state.layout=String(state.panels.length||4);}}layoutWall()};$('gwMode').onchange=e=>{state.mode=e.target.value;state.panels.forEach((p,i)=>{if(p.media&&state.mode!=='mixed'&&p.media.type!==state.mode)applyMedia(i,null)});layoutWall()};for(const id of ['gwSearch','gwModelFilter','gwCategoryFilter','gwTagFilter','gwRatingFilter','gwFavoritesOnly'])$(id).addEventListener('input',renderPicker);for(const id of ['gwShuffleTime','gwShuffleMode','gwSlideTime','gwFocusInterval','gwAutoFocus','gwFocusMute','gwExclude'])$(id).addEventListener('change',startTimers);
document.addEventListener('keydown',e=>{if(view.classList.contains('hidden')||e.target.closest('input,textarea,select,[contenteditable]'))return;const key=e.key.toLowerCase();if([' ','m','r','f','g','l','arrowright','arrowleft','escape'].includes(key)||/^[1-9]$/.test(key))e.preventDefault();if(key===' '){allVideos().some(v=>!v.paused)?pauseAll():playAll()}else if(key==='m'){state.globalMute=!state.globalMute;if(!state.globalMute)state.panels.forEach(p=>p.muted=false);allVideos().forEach(v=>{v.muted=state.globalMute;if(!state.globalMute&&v.volume===0)v.volume=1});scheduleSave()}else if(key==='r')shuffle();else if(key==='f'){document.fullscreenElement?document.exitFullscreen():view.requestFullscreen?.()}else if(key==='g')immersive();else if(key==='l')state.panels.forEach((p,i)=>{p.loop=!p.loop;const v=wall.children[i]?.querySelector('video');if(v)v.loop=p.loop});else if(/^[1-9]$/.test(key)){state.selected=+key-1;if(state.selected>=state.panels.length)state.selected=0;updateSelection()}else if(key==='arrowright')next(state.selected,1);else if(key==='arrowleft')next(state.selected,-1);else if(key==='escape'){if(view.classList.contains('gw-extra-fullscreen'))toggleExtraFullscreen(false);else if(state.immersive)immersive();else if(state.focus){state.focus=false;layoutWall()}else $('gwPicker').style.display='none'}});
let gwInitialized=false,gwOpening=null;
function gwReleaseSession(){
 clearTimeout(shuffleTimer);shuffleTimer=null;clearInterval(focusTimer);clearInterval(slideTimer);
 clearTimeout(saveTimer);
 if(gwShuffleIntervalMs)gwShuffleRemaining=gwShuffleIntervalMs;
 state.panels.forEach(p=>{p.media=null;p.history=[];p.cursor=-1});
 wall.querySelectorAll('video').forEach(v=>{try{v.pause();v.removeAttribute('src');v.querySelectorAll('source').forEach(x=>x.removeAttribute('src'));v.load()}catch(e){}});
 wall.replaceChildren();gwSeenVideos.clear();gwAllPaused=false;
 if(state.immersive)immersive();
 if(view.classList.contains('gw-extra-fullscreen'))toggleExtraFullscreen(false);
}
function init(){
 // Restore preferences only: active clips and video history are deliberately session-only.
 loadBusy=true;
 try{const draft=JSON.parse(localStorage.getItem('studiohub_gooning_draft_v1'));if(draft)restore(draft);else layoutWall()}catch(e){layoutWall()}
 loadBusy=false;gwInitialized=true;
 // Do not fetch the Gooning clip library, create media, or start timers on startup.
 clearTimeout(shuffleTimer);clearInterval(focusTimer);clearInterval(slideTimer);
}
async function gwOpen(){
 if(!gwInitialized)init();
 if(gwOpening)return gwOpening;
 gwOpening=(async()=>{
  await fetchLibrary();
  if(view.classList.contains('hidden'))return;
  layoutWall();listPresets();startTimers();
 })().finally(()=>{gwOpening=null});
 return gwOpening;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
document.querySelector('.nav-item[data-target="gooningView"]')?.addEventListener('click',()=>{setTimeout(()=>{if(!view.classList.contains('hidden'))gwOpen()},0)});
document.querySelectorAll('.nav-item:not([data-target="gooningView"])').forEach(b=>b.addEventListener('click',()=>{gwReleaseSession()}));
window.addEventListener('pagehide',gwReleaseSession);

})();

