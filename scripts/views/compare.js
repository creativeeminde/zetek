
(()=>{'use strict';
const KEY='studiohub_compare_models_v1',byId=id=>document.getElementById(id);
let pinned=new Set(),replaceTarget=null,draggedId=null;
try{pinned=new Set(JSON.parse(localStorage.getItem('studiohub_compare_pinned_v1')||'[]').map(String))}catch{}
let ids=[],mainMode='images',galleryMode='images',query='';
let compactMode=localStorage.getItem('studiohub_compare_compact_v1')==='true';
const SESSIONS_KEY='studiohub_compare_sessions_v1';
function readSessions(){try{const v=JSON.parse(localStorage.getItem(SESSIONS_KEY)||'[]');return Array.isArray(v)?v.filter(x=>x&&Array.isArray(x.ids)):[]}catch{return []}}
function writeSessions(sessions){try{localStorage.setItem(SESSIONS_KEY,JSON.stringify(sessions));return true}catch(e){alert('Could not save sessions in this browser: '+e.message);return false}}
function captureSession(label){
 const media={};
 [...byId('cmpGrid').children].forEach(col=>{const id=col.dataset.modelId;if(!id)return;const overlay=col.querySelector('.cmp-local-video-overlay');const player=overlay?.querySelector('video');const imageOverlay=col.querySelector('.cmp-local-image-overlay');if(player)media[id]={kind:'video',url:player.currentSrc||player.src,time:Number.isFinite(player.currentTime)?player.currentTime:0,paused:player.paused};else if(imageOverlay){const img=imageOverlay.querySelector('img');if(img)media[id]={kind:'image',url:img.src}}});
 return {key:String(Date.now())+'_'+Math.random().toString(36).slice(2,8),label,ids:[...ids],pinned:[...pinned],mainMode,galleryMode,compactMode,media,created:new Date().toISOString()};
}
let restorePending=null;
function restoreSessionMedia(snapshot){
 if(!snapshot||!snapshot.media)return;
 let attempts=0;
 const run=()=>{
  if(restorePending!==snapshot)return;
  let remaining=0;
  for(const [id,media] of Object.entries(snapshot.media)){
   const col=[...byId('cmpGrid').children].find(x=>x.dataset.modelId===id);
   if(!col||!media?.url)continue;
   if(media.kind==='video'){
    if(col.querySelector('.cmp-local-video-overlay'))continue;
    const cards=[...col.querySelectorAll('.cmp-video-card')];
    const card=cards.find(c=>{const v=c.querySelector('video');return v&&(v.src===media.url||v.currentSrc===media.url)});
    if(card){card.click();const player=col.querySelector('.cmp-local-video-overlay video');if(player){player.addEventListener('loadedmetadata',()=>{if(media.time>0)try{player.currentTime=media.time}catch{};if(media.paused)player.pause()},{once:true})}}
    else remaining++;
   }else if(media.kind==='image'){
    const thumb=[...col.querySelectorAll('.cmp-mini')].find(x=>x.src===media.url);
    if(thumb)thumb.click();else remaining++;
   }
  }
  if(remaining&&attempts++<25)setTimeout(run,300);
  else restorePending=null;
 };
 setTimeout(run,100);
}
function loadSession(session){
 if(!session)return;
 if(quickSwapPopup)closeQuickSwap();
 ids=[...new Set(session.ids.map(String))].slice(0,4);
 pinned=new Set((session.pinned||[]).map(String).filter(x=>ids.includes(x)));
 mainMode=session.mainMode==='clips'?'clips':'images';
 galleryMode=session.galleryMode==='clips'?'clips':'images';
 compactMode=!!session.compactMode;try{localStorage.setItem('studiohub_compare_compact_v1',String(compactMode))}catch{}
 replaceTarget=null;query='';byId('cmpSearch').value='';
 save();setCompact(compactMode);render();
 restorePending=session;restoreSessionMedia(session);
}
// Cloud sessions are shared by all clients using this StudioHub Supabase project.
const CLOUD_TABLE='studiohub_compare_sessions';
let cloudSessions=[],cloudLoaded=false,cloudBusy=false;
const cloud=()=>{try{return typeof supabaseClient!=='undefined'&&supabaseClient?supabaseClient:null}catch{return null}};
function cloudStatus(message,error=false){const el=byId('cmpCloudStatus');if(el){el.textContent=message;el.classList.toggle('text-red-500',error);el.classList.toggle('text-slate-500',!error)}}
async function fetchCloudSessions(){
 const db=cloud();if(!db){cloudStatus('Supabase is not connected yet. Try again after StudioHub finishes loading.',true);return false}
 try{
  const {data,error}=await db.from(CLOUD_TABLE).select('session_key,label,snapshot,created_at').order('created_at',{ascending:false});
  if(error)throw error;
  cloudSessions=(data||[]).map(r=>({...r.snapshot,key:r.session_key,label:r.label,created:r.created_at}));cloudLoaded=true;
  cloudStatus('Synced with Supabase · '+cloudSessions.length+' saved session'+(cloudSessions.length===1?'':'s'));
  renderSessions();return true;
 }catch(e){cloudStatus('Supabase sync failed: '+(e.message||String(e))+'. Run the provided SQL and retry.',true);return false}
}
async function saveCloudSession(session){
 const db=cloud();if(!db){cloudStatus('Supabase is not connected.',true);return false}
 const {key,label,...snapshot}=session;
 try{const {error}=await db.from(CLOUD_TABLE).upsert({session_key:key,label,snapshot},{onConflict:'session_key'});if(error)throw error;await fetchCloudSessions();return true}
 catch(e){cloudStatus('Could not save to Supabase: '+(e.message||e),true);return false}
}
async function deleteCloudSession(key){
 const db=cloud();if(!db)return false;
 try{const {error}=await db.from(CLOUD_TABLE).delete().eq('session_key',key);if(error)throw error;await fetchCloudSessions();return true}
 catch(e){cloudStatus('Could not delete session: '+(e.message||e),true);return false}
}
async function migrateLocalSessions(){
 if(!cloudLoaded){if(!await fetchCloudSessions())return}
 const local=readSessions();if(!local.length){cloudStatus('No local sessions to import.');return}
 if(!confirm('Import '+local.length+' browser-saved comparison session(s) into Supabase?'))return;
 let imported=0;for(const session of local){if(await saveCloudSession(session))imported++;else break}
 if(imported===local.length){cloudStatus('Imported '+imported+' local session(s). They are now available across devices.');}
 else cloudStatus('Imported '+imported+' of '+local.length+' sessions. Local copies were preserved.',true);
}
function renderSessions(){
 const list=byId('cmpSessionsList');list.replaceChildren();
 if(!cloudLoaded){list.append(n('div','text-sm text-slate-500','Select Refresh to load saved sessions from Supabase.'));return}
 if(!cloudSessions.length){list.append(n('div','text-sm text-slate-500','No cloud sessions yet. Save a comparison to sync it across devices.'));return}
 cloudSessions.forEach(session=>{
  const row=n('div','flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-3');
  const info=n('div','flex-1 min-w-[150px]');info.append(n('div','font-bold dark:text-white',session.label),n('div','text-xs text-slate-500',session.ids.length+' models · '+(session.created?new Date(session.created).toLocaleString():'')));
  const open=n('button','rounded-lg bg-lime-400 text-slate-900 font-bold px-3 py-2 text-sm','Open');open.onclick=()=>{loadSession(session);byId('cmpSessionsPanel').classList.add('hidden')};
  const rename=n('button','rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm dark:text-white','Rename');rename.onclick=async()=>{const label=prompt('Session name:',session.label);if(label===null||!label.trim())return;rename.disabled=true;await saveCloudSession({...session,label:label.trim()});rename.disabled=false};
  const del=n('button','rounded-lg border border-red-300 text-red-500 px-3 py-2 text-sm','Delete');del.onclick=async()=>{if(confirm('Delete session "'+session.label+'" from Supabase on all devices?')){del.disabled=true;await deleteCloudSession(session.key);del.disabled=false}};
  row.append(info,open,rename,del);list.append(row);
 });
}

try{const saved=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(saved))ids=[...new Set(saved.map(String))].slice(0,4)}catch{}
const models=()=>{try{return typeof allLoadedCards!=='undefined'?allLoadedCards:[]}catch{return []}};
const clips=()=>{try{return typeof ytGlobalClips!=='undefined'?ytGlobalClips:[]}catch{return []}};
const find=id=>models().find(m=>String(m.id)===String(id));
const image=m=>m?.main_image_url||m?.image_url||m?.image||'';
const name=m=>m?.title||m?.name||'Untitled model';
const safeUrl=u=>{try{const x=new URL(u,document.baseURI);return ['https:','http:','blob:'].includes(x.protocol)?x.href:''}catch{return ''}};
const n=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=String(txt);return x};
function save(){try{localStorage.setItem(KEY,JSON.stringify(ids));localStorage.setItem('studiohub_compare_pinned_v1',JSON.stringify([...pinned]))}catch{}}
let compareReorderPending=false;
function add(id){id=String(id);if(ids.includes(id))return;
if(replaceTarget!==null){const i=ids.indexOf(replaceTarget);if(i>=0&&!pinned.has(replaceTarget))ids[i]=id;replaceTarget=null}
else if(ids.length<4)ids.push(id);else return;
save();render()}
function remove(id){id=String(id);if(pinned.has(id))return;if(quickSwapPopup?.dataset.sourceId===id)closeQuickSwap();ids=ids.filter(x=>x!==id);if(replaceTarget===id)replaceTarget=null;save();render()}
function swap(i,delta){compareReorderPending=true;const j=i+delta;if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];save();render()}
function move(id,target){compareReorderPending=true;const a=ids.indexOf(String(id)),b=ids.indexOf(String(target));if(a<0||b<0||a===b)return;ids.splice(a,1);ids.splice(b,0,String(id));save();render()}
function togglePin(id){id=String(id);if(quickSwapPopup?.dataset.sourceId===id)closeQuickSwap();pinned.has(id)?pinned.delete(id):pinned.add(id);save();const col=[...byId('cmpGrid').children].find(el=>el.dataset.modelId===id);if(col){const btn=col.querySelector('.cmp-pin-button');if(btn){btn.textContent=pinned.has(id)?'📌':'♧';btn.classList.toggle('cmp-pinned',pinned.has(id));btn.title=pinned.has(id)?'Unpin model':'Pin model to protect from replacement';btn.setAttribute('aria-pressed',String(pinned.has(id)))}col.querySelectorAll('.cmp-replace-button,.cmp-remove-button,.cmp-next-model-button').forEach(b=>b.disabled=pinned.has(id))}}
let quickSwapPopup=null;
function closeQuickSwap(){if(quickSwapPopup){quickSwapPopup.remove();quickSwapPopup=null}}
function quickSwap(id){
 id=String(id);if(pinned.has(id))return;
 const col=[...byId('cmpGrid').children].find(x=>x.dataset.modelId===id);
 if(!col)return;
 if(quickSwapPopup?.dataset.sourceId===id){closeQuickSwap();return}
 closeQuickSwap();
 const header=col.querySelector('.cmp-row');
 header.style.position='relative';
 const popup=n('div','cmp-quick-swap');popup.dataset.sourceId=id;
 const title=n('div','cmp-quick-swap-title','Swap '+name(find(id)));
 const search=n('input','cmp-quick-swap-input');search.type='search';search.placeholder='Search models…';search.autocomplete='off';search.setAttribute('aria-label','Search replacement models');
 const list=n('div','cmp-quick-swap-list');
 const fill=()=>{
  list.replaceChildren();const term=search.value.trim().toLowerCase();
  const found=models().filter(m=>!ids.includes(String(m.id))&&(!term||name(m).toLowerCase().includes(term))).slice(0,35);
  if(!found.length){list.append(n('div','cmp-quick-swap-empty','No matching models'));return}
  found.forEach(m=>{
   const option=n('button','cmp-quick-swap-option');option.type='button';
   const avatar=n('img','cmp-quick-swap-avatar');avatar.src=safeUrl(image(m));avatar.alt='';avatar.loading='lazy';
   option.append(avatar,n('span','cmp-quick-swap-name',name(m)));
   option.onclick=e=>{e.stopPropagation();if(pinned.has(id)||!ids.includes(id))return;closeQuickSwap();replaceTarget=id;add(m.id)};
   list.append(option);
  });
 };
 search.addEventListener('input',fill);
 popup.addEventListener('click',e=>e.stopPropagation());
 popup.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeQuickSwap()}});
 popup.append(title,search,list);header.append(popup);quickSwapPopup=popup;fill();search.focus();
}
function stepModel(id,direction){
 id=String(id);
 if(pinned.has(id)||!ids.includes(id))return;
 // Always navigate the complete model catalog in alphabetical name order.
 const ordered=[...models()].filter(m=>m&&m.id!=null).sort((a,b)=>name(a).localeCompare(name(b),undefined,{sensitivity:'base',numeric:true})||String(a.id).localeCompare(String(b.id)));
 const list=[...new Set(ordered.map(m=>String(m.id)))];
 if(list.length<2)return;
 const current=list.indexOf(id);
 if(current<0)return;
 for(let step=1;step<list.length;step++){
  const candidate=list[(current+direction*step+list.length*step)%list.length];
  if(!ids.includes(candidate)){
   if(quickSwapPopup?.dataset.sourceId===id)closeQuickSwap();
   replaceTarget=id;add(candidate);return;
  }
 }
}
function randomModel(id){
 id=String(id);if(pinned.has(id)||!ids.includes(id))return;
 const pool=models().filter(m=>m&&m.id!=null&&!ids.includes(String(m.id)));
 if(!pool.length){alert('No other models are available to swap.');return}
 const choice=pool[Math.floor(Math.random()*pool.length)];
 if(quickSwapPopup?.dataset.sourceId===id)closeQuickSwap();
 replaceTarget=id;add(choice.id);
}
function modelCategories(m){
 const raw=[m.category,m.category_name,m.categories,m.model_categories].flatMap(v=>Array.isArray(v)?v:[v]);
 return new Set(raw.filter(Boolean).flatMap(v=>typeof v==='string'?v.split(','):[v]).map(v=>String(typeof v==='object'?(v.name||v.title||''):v).trim().toLowerCase()).filter(Boolean));
}
function smartPair(mode){
 const catalog=[...new Map(models().filter(m=>m&&m.id!=null).map(m=>[String(m.id),m])).values()];
 if(catalog.length<2){alert('At least two models are required.');return}
 let pairs=[];
 for(let i=0;i<catalog.length;i++)for(let j=i+1;j<catalog.length;j++){
  const a=catalog[i],b=catalog[j];
  if(mode==='rating'){
   const ra=rating(a)?.number,rb=rating(b)?.number;
   if(!Number.isFinite(ra)||!Number.isFinite(rb))continue;
   pairs.push({a,b,score:Math.abs(ra-rb)});
  }else{
   const ac=modelCategories(a),bc=modelCategories(b);
   const overlap=[...ac].filter(c=>bc.has(c)).length;
   if(overlap)pairs.push({a,b,score:-overlap});
  }
 }
 if(!pairs.length){alert(mode==='rating'?'No pair with valid ratings was found.':'No models share a category.');return}
 pairs.sort((a,b)=>a.score-b.score);
 const best=pairs.filter(p=>p.score===pairs[0].score);
 const selected=best[Math.floor(Math.random()*best.length)];
 if(quickSwapPopup)closeQuickSwap();
 ids=[String(selected.a.id),String(selected.b.id)];pinned.clear();replaceTarget=null;
 save();render();
}
function setCompact(enabled){
 compactMode=!!enabled;try{localStorage.setItem('studiohub_compare_compact_v1',String(compactMode))}catch{}
 const view=byId('compareView');view.classList.toggle('cmp-compact',compactMode);
 const button=byId('cmpCompact');if(button){button.classList.toggle('cmp-compact-active',compactMode);button.setAttribute('aria-pressed',String(compactMode));button.textContent=compactMode?'Compact: On':'Compact: Off'}
 window.dispatchEvent(new Event('resize'));
}
function nextModel(id){stepModel(id,1)}
function previousModel(id){stepModel(id,-1)}
function chooseReplacement(id){quickSwap(id)}

function preview(url,isVideo=false){url=safeUrl(url);if(!url)return;const overlay=n('div');overlay.style.cssText='position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,.94);display:flex;align-items:center;justify-content:center;padding:48px';const media=n(isVideo?'video':'img');media.src=url;media.style.cssText='max-width:100%;max-height:100%;object-fit:contain';if(isVideo){media.controls=true;media.autoplay=true;media.playsInline=true}const close=n('button','','✕');close.style.cssText='position:absolute;right:20px;top:16px;color:white;font-size:28px';close.onclick=()=>overlay.remove();overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};overlay.append(media,close);document.body.append(overlay)}
function row(col,label,content){const r=n('div','cmp-row');r.append(n('div','cmp-label',label));if(content instanceof Node)r.append(content);else r.append(n('div','text-sm text-slate-700 dark:text-slate-200 break-words',content??'—'));col.append(r)}
const cmpClipCache=new Map(),cmpClipLoading=new Set();
function associatedClips(m){
 const matches=c=>String(c.card_id||c.model_id)===String(m.id)||(Array.isArray(c.card_ids)&&c.card_ids.some(id=>String(id)===String(m.id)));
 const legacy=Array.isArray(m.related_videos_with_tags)?m.related_videos_with_tags:[];
 const stored=Array.isArray(m.combined_clips)?m.combined_clips:[];
 return [...(cmpClipCache.get(String(m.id))||[]),...clips().filter(matches),...stored,...legacy];
}
async function fetchCompareClips(m){
 const id=String(m.id);
 if(cmpClipLoading.has(id)||cmpClipCache.has(id))return;
 cmpClipLoading.add(id);
 try{
   if(typeof supabaseClient==='undefined')return;
   let result=await supabaseClient.from('studiohub_global_clips').select('*').or(`card_id.eq.${id},card_ids.cs.{${id}}`).order('created_at',{ascending:false});
   if(result.error){
     const [primary,additional]=await Promise.all([
       supabaseClient.from('studiohub_global_clips').select('*').eq('card_id',id),
       supabaseClient.from('studiohub_global_clips').select('*').contains('card_ids',[Number(id)])
     ]);
     if(!primary.error||!additional.error){
       const combined=[...(primary.data||[]),...(additional.data||[])];
       result={data:[...new Map(combined.map(c=>[String(c.id||c.url),c])).values()],error:null};
     }else result=primary;
   }
   if(!result.error){
     cmpClipCache.set(id,result.data||[]);
     if(!byId('compareView').classList.contains('hidden'))refreshCompareMedia(id);
   }
 }catch(e){console.warn('Compare clips fetch failed',e)}
 finally{cmpClipLoading.delete(id)}
}
function mediaFor(m){const a=(m.related_images_with_tags||[]).map(x=>typeof x==='string'?x:x.url||x.image_url).filter(Boolean);
const c=associatedClips(m);
return {images:[...new Set([image(m),...a].filter(Boolean))],clips:[...new Map(c.map(x=>{const url=typeof x==='string'?x:x.url||x.video_url||x.src;return [url,url]}).filter(x=>x[0])).values()]}}
function rating(m){const v=m.rating_hotness;if(v===undefined||v===null||v==='')return null;return {key:'rating_hotness',value:String(v)+'%',number:Number(v)}}
function tags(m){const v=m.tags||m.model_tags||[];return (Array.isArray(v)?v:String(v).split(',')).map(x=>String(x).trim()).filter(Boolean)}
function openColumnImage(col,src,label){
 src=safeUrl(src);if(!src)return;
 col.querySelectorAll('.cmp-local-image-overlay').forEach(el=>{if(el._cleanup)el._cleanup();el.remove()});
 const controller=new AbortController();
 const overlay=n('div','cmp-local-image-overlay');overlay._cleanup=()=>controller.abort();
 const toolbar=n('div','cmp-image-toolbar');
 const heading=n('span','cmp-image-title',label||'Model image');
 const expand=n('button','cmp-image-button','⛶ Full screen');expand.type='button';expand.title='View image full screen';
 const close=n('button','cmp-image-button','✕ Close');close.type='button';
 const picture=n('img','cmp-local-image');picture.src=src;picture.alt=label||'Model image';
 const dismiss=()=>{overlay._cleanup();overlay.remove()};
 close.onclick=dismiss;
 expand.onclick=()=>{preview(src,false)};
 toolbar.append(heading,expand,close);overlay.append(toolbar,picture);col.append(overlay);
 const position=()=>{if(!overlay.isConnected)return;const rect=col.getBoundingClientRect();overlay.style.left=rect.left+'px';overlay.style.width=rect.width+'px';const header=col.querySelector('.cmp-row');const headerRect=header?header.getBoundingClientRect():null;const baseTop=Math.max(72,Math.min(110,window.innerHeight*.12));overlay.style.top=Math.max(baseTop,headerRect&&headerRect.bottom>baseTop&&headerRect.top<window.innerHeight?headerRect.bottom+8:baseTop)+'px';overlay.style.visibility=rect.right<0||rect.left>window.innerWidth?'hidden':'visible'};
 position();
 window.addEventListener('scroll',position,{passive:true,signal:controller.signal});
 window.addEventListener('resize',position,{passive:true,signal:controller.signal});
 byId('cmpScroll').addEventListener('scroll',position,{passive:true,signal:controller.signal});
}
function makeColumn(m,i,shared,maxRating,mediaHost){const col=n('div','cmp-col dark:text-white');const header=n('div','cmp-row flex items-center justify-between gap-2');const heading=n('div','font-extrabold text-base truncate',name(m));header.append(heading);const controls=n('div','flex gap-1 shrink-0');
const handle=n('span','cmp-drag-handle','⠿');handle.draggable=true;handle.title='Drag to reorder models';handle.setAttribute('aria-label','Drag to reorder');
handle.addEventListener('dragstart',e=>{draggedId=String(m.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',draggedId);col.classList.add('cmp-dragging')});
handle.addEventListener('dragend',()=>{draggedId=null;col.classList.remove('cmp-dragging')});controls.append(handle);
const pin=n('button','cmp-action'+(pinned.has(String(m.id))?' cmp-pinned':''),pinned.has(String(m.id))?'📌':'♧');pin.classList.add('cmp-pin-button');pin.title=pinned.has(String(m.id))?'Unpin model':'Pin model to protect from replacement';pin.setAttribute('aria-pressed',String(pinned.has(String(m.id))));pin.onclick=()=>togglePin(m.id);controls.append(pin);
const replace=n('button','cmp-action','⇄');replace.classList.add('cmp-replace-button');replace.title='Quick swap model (search in this column)';replace.disabled=pinned.has(String(m.id));replace.onclick=()=>chooseReplacement(m.id);controls.append(replace);
const random=n('button','cmp-action','R');random.classList.add('cmp-next-model-button');random.title='Random model from your library';random.setAttribute('aria-label','Random model');random.disabled=pinned.has(String(m.id));random.onclick=()=>randomModel(m.id);controls.append(random);
const previous=n('button','cmp-action','P');previous.classList.add('cmp-next-model-button');previous.title='Previous model alphabetically';previous.setAttribute('aria-label','Previous model alphabetically');previous.disabled=pinned.has(String(m.id));previous.onclick=()=>previousModel(m.id);controls.append(previous);
const next=n('button','cmp-action','N');next.classList.add('cmp-next-model-button');next.title='Next model alphabetically';next.setAttribute('aria-label','Next model alphabetically');next.disabled=pinned.has(String(m.id));next.onclick=()=>nextModel(m.id);controls.append(next);
[['←',()=>swap(ids.indexOf(String(m.id)),-1)],['→',()=>swap(ids.indexOf(String(m.id)),1)],['✕',()=>remove(m.id)]].forEach(([txt,fn])=>{const b=n('button','cmp-action',txt);b.title=txt==='✕'?'Remove model':'Move model';if(txt==='✕'){b.classList.add('cmp-remove-button');b.disabled=pinned.has(String(m.id))}b.onclick=fn;controls.append(b)});
header.append(controls);col.append(header);
col.dataset.modelId=String(m.id);
col.addEventListener('dragover',e=>{if(!draggedId)return;e.preventDefault();e.dataTransfer.dropEffect='move';col.classList.add('cmp-drop-target')});
col.addEventListener('dragleave',e=>{if(!col.contains(e.relatedTarget))col.classList.remove('cmp-drop-target')});
col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('cmp-drop-target');const source=draggedId||e.dataTransfer.getData('text/plain');draggedId=null;move(source,m.id)});

const hero=n('div','cmp-row');if(mainMode==='clips'){const u=safeUrl(m.main_clip_url);if(u){const v=n('video','cmp-media');v.src=u;v.controls=true;v.preload='metadata';v.playsInline=true;v.poster=safeUrl(image(m));hero.append(v)}else hero.append(n('div','cmp-media flex items-center justify-center text-slate-500 text-sm','No main clip available'))}else{const im=n('img','cmp-media');im.src=safeUrl(image(m));im.alt=name(m);im.onclick=()=>openColumnImage(col,im.src,name(m));hero.append(im)}col.append(hero);
row(col,'Name',name(m));
const rt=rating(m),ratingBox=n('div','font-bold text-sm',rt?String(rt.value):'—');if(rt&&Number.isFinite(rt.number)&&rt.number===maxRating){ratingBox.style.color='#65a30d';ratingBox.append(n('span','ml-2 text-xs','★ Highest'))}row(col,'Rating',ratingBox);
const tbox=n('div');tags(m).forEach(t=>{const chip=n('span','cmp-chip'+(shared.has(t.toLowerCase())?' shared':''),t);tbox.append(chip)});if(!tbox.childNodes.length)tbox.textContent='—';row(col,'Tags · green = shared',tbox);
const known=new Set(['id','title','name','description','bio','category','category_name','rating','hotness','hotness_rating','rating_hotness','overall_rating','score','tags','model_tags','main_image_url','image_url','image','main_clip_url','related_images_with_tags','related_videos_with_tags','created_at','updated_at']);
const details=n('div','cmp-stats');Object.entries(m).filter(([k,v])=>!known.has(k)&&v!==null&&v!==''&&['string','number','boolean'].includes(typeof v)&&!(/url|token|key|password|secret|uuid|path/i.test(k))).slice(0,35).forEach(([k,v])=>{const label=({rating_chest:'Face',rating_biceps:'Chest',rating_glutes:'Glutes',rating_shoulders:'Puss'})[k]||k.replace(/^(rating|skill)_/,'').replace(/_/g,' ');const value=Number(v);const numeric=Number.isFinite(value)&&typeof v!=='boolean';const stat=n('div','cmp-stat');const top=n('div','cmp-stat-head');const title=n('span','cmp-stat-name',label);const score=n('span','cmp-stat-score',numeric?String(v)+(value>=0&&value<=100?'%':''):String(v));top.append(title,score);stat.append(top);if(numeric&&value>=0&&value<=100){const track=n('div','cmp-stat-track');const fill=n('div','cmp-stat-fill');fill.style.width=Math.max(0,Math.min(100,value))+'%';if(value>=80)fill.classList.add('cmp-stat-high');else if(value>=60)fill.classList.add('cmp-stat-mid');track.append(fill);stat.append(track)}details.append(stat)});row(col,'Ratings & skills',details.childNodes.length?details:'—');
const popupHost=mediaHost||col;const data=mediaFor(m),items=data[galleryMode],box=n('div','flex flex-wrap gap-2');items.forEach(u=>{const src=safeUrl(u);if(!src)return;const item=n(galleryMode==='clips'?'video':'img','cmp-mini');item.src=src;if(galleryMode==='clips'){item.preload='metadata';item.muted=true;item.playsInline=true;item.poster=safeUrl(image(m))}item.onclick=()=>galleryMode==='clips'?preview(src,true):openColumnImage(popupHost,src,name(m));box.append(item)});row(col,galleryMode==='clips'?'Saved Clips':'Images',box.childNodes.length?box:'No '+galleryMode+' available');
// Dedicated saved videos section below the images, independent of the gallery toggle.
const videoSection=n('div','cmp-row');videoSection.append(n('div','cmp-label','Model Videos'));
const videoGrid=n('div','cmp-video-grid');
const associated=associatedClips(m);
const seenVideos=new Set();
associated.forEach(c=>{
 const raw=typeof c==='string'?c:c.url||c.video_url||c.src||'';
 const src=safeUrl(raw);if(!src||seenVideos.has(src))return;seenVideos.add(src);
 const card=n('div','cmp-video-card');card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Open video in this model column');const vid=n('video','cmp-video-player');
 vid.src=src;vid.preload='metadata';vid.playsInline=true;vid.controls=false;vid.muted=true;
 const poster=safeUrl((typeof c==='object'&&(c.thumbnail_url||c.thumbnail||c.poster_url||c.poster))||'');if(poster)vid.poster=poster;
 const caption=n('div','cmp-video-caption',typeof c==='object'?(c.title||'Saved clip'):'Saved clip');
 card.append(vid,caption);
 const openLocal=()=>{
   popupHost.querySelectorAll('.cmp-local-video-overlay').forEach(el=>{const oldPlayer=el.querySelector('video');if(oldPlayer){oldPlayer.pause();oldPlayer.removeAttribute('src');oldPlayer.load()}if(el._cleanup)el._cleanup();el.remove()});
   const videoPopupController=new AbortController();
   const overlay=n('div','cmp-local-video-overlay');overlay._cleanup=()=>videoPopupController.abort();
   const close=n('button','cmp-local-video-close','✕ Close');close.type='button';
   const player=n('video');player.src=src;player.controls=true;player.autoplay=true;player.playsInline=true;
   if(poster)player.poster=poster;
   const label=n('div','text-white text-sm font-semibold mb-3',typeof c==='object'?(c.title||'Saved clip'):'Saved clip');
   const dismiss=()=>{player.pause();player.removeAttribute('src');player.load();overlay._cleanup();overlay.remove()};
   close.onclick=dismiss;overlay.append(close,label,player);popupHost.append(overlay);
   // Pin each model's player in the visible viewport, aligned with its own
   // comparison column. All players can remain visible and play together.
   const positionPlayer=()=>{
     if(!overlay.isConnected)return;
     const rect=popupHost.getBoundingClientRect();
     overlay.style.left=rect.left+'px';
     overlay.style.width=rect.width+'px';
     const header=popupHost.querySelector('.cmp-row');const headerRect=header?header.getBoundingClientRect():null;const baseTop=Math.max(72,Math.min(110,window.innerHeight*.12));overlay.style.top=Math.max(baseTop,headerRect&&headerRect.bottom>baseTop&&headerRect.top<window.innerHeight?headerRect.bottom+8:baseTop)+'px';
     overlay.style.visibility=rect.right<0||rect.left>window.innerWidth?'hidden':'visible';
   };
   positionPlayer();
   window.addEventListener('scroll',positionPlayer,{passive:true,signal:videoPopupController.signal});
   window.addEventListener('resize',positionPlayer,{passive:true,signal:videoPopupController.signal});
   byId('cmpScroll').addEventListener('scroll',positionPlayer,{passive:true,signal:videoPopupController.signal});
   player.play().catch(()=>{});
 };
 card.onclick=openLocal;card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLocal()}};
 videoGrid.append(card);
});
if(!videoGrid.childNodes.length)videoSection.append(n('div','text-sm text-slate-400','No saved videos for this model.'));
else videoSection.append(videoGrid);
col.append(videoSection);return col}
// Refresh only the media rows when asynchronous clips arrive. Rebuilding a whole
// column would destroy its active video player and interrupt comparisons.
function refreshCompareMedia(id){
 const col=[...byId('cmpGrid').children].find(el=>el.dataset.modelId===String(id));
 const m=find(id);if(!col||!m)return;
 const tmp=makeColumn(m,ids.indexOf(String(id)),new Set(),NaN,col);
 const isMediaRow=el=>el.classList.contains('cmp-row')&&['Images','Saved Clips','Model Videos'].includes(el.querySelector('.cmp-label')?.textContent?.trim());
 const oldRows=[...col.children].filter(isMediaRow);
 const newRows=[...tmp.children].filter(isMediaRow);
 // Keep any active sticky image/video popup and its playback untouched.
 if(oldRows.length&&newRows.length){
   oldRows.forEach((old,i)=>{if(newRows[i])old.replaceWith(newRows[i])});
 }else if(newRows.length){newRows.forEach(el=>col.append(el))}
}
function results(){const box=byId('cmpResults');if(!box)return;box.replaceChildren();if(!query.trim()||(ids.length>=4&&replaceTarget===null)){box.classList.add('hidden');return}const found=models().filter(m=>!ids.includes(String(m.id))&&name(m).toLowerCase().includes(query.toLowerCase())).slice(0,25);found.forEach(m=>{const b=n('button','cmp-result');const im=n('img','w-10 h-10 object-cover rounded-lg');im.src=safeUrl(image(m));b.append(im,n('span','font-semibold text-sm',name(m)));b.onclick=()=>{add(m.id);query='';byId('cmpSearch').value='';byId('cmpSearch').placeholder='Search models to add…';results()};box.append(b)});if(!found.length)box.append(n('div','p-3 text-sm text-slate-500','No matching models'));box.classList.remove('hidden')}
function render(){if(quickSwapPopup&&!ids.includes(quickSwapPopup.dataset.sourceId))closeQuickSwap();const ms=ids.map(find).filter(Boolean);if(ms.length!==ids.length){ids=ms.map(m=>String(m.id));save()}pinned=new Set([...pinned].filter(id=>ids.includes(id)));byId('cmpEmpty').classList.toggle('hidden',ms.length>=2);byId('cmpScroll').classList.toggle('hidden',ms.length<2);const grid=byId('cmpGrid');const oldCols=new Map([...grid.children].filter(el=>el.dataset.modelId).map(el=>[el.dataset.modelId,el]));const sameModes=grid.dataset.mainMode===mainMode&&grid.dataset.galleryMode===galleryMode;
// Keep the actual DOM nodes (and HTMLVideoElements) of every surviving model.
// Clearing/rebuilding the grid destroys their active popup players.
if(!sameModes){grid.replaceChildren();oldCols.clear()}
else for(const [id,col] of oldCols){if(!ms.some(m=>String(m.id)===id))col.remove()}
const canReuse=sameModes;grid.dataset.mainMode=mainMode;grid.dataset.galleryMode=galleryMode;grid.style.gridTemplateColumns=`repeat(${ms.length}, minmax(${compactMode?215:245}px,1fr))`;grid.style.minWidth=ms.length*(compactMode?225:260)+'px';
const counts=new Map();ms.forEach(m=>new Set(tags(m).map(t=>t.toLowerCase())).forEach(t=>counts.set(t,(counts.get(t)||0)+1)));const shared=new Set([...counts].filter(([,c])=>c>1).map(([t])=>t));
const nums=ms.map(rating).filter(x=>x&&Number.isFinite(x.number)).map(x=>x.number),max=nums.length?Math.max(...nums):NaN;ms.forEach((m,i)=>{
 const existing=canReuse?oldCols.get(String(m.id)):null;
 if(!existing){
   const col=makeColumn(m,i,shared,max);
   const next=ms.slice(i+1).map(x=>oldCols.get(String(x.id))).find(el=>el&&el.parentNode===grid);
   grid.insertBefore(col,next||null);
 }
 if(!cmpClipCache.has(String(m.id))&&!cmpClipLoading.has(String(m.id)))fetchCompareClips(m)
});
// Reorder only if explicitly requested. Adding/removing models never detaches
// surviving video elements, so playback and sticky popups remain active.
if(compareReorderPending){
 ms.forEach((m,i)=>{const el=[...grid.children].find(x=>x.dataset.modelId===String(m.id));
 if(el&&grid.children[i]!==el)grid.insertBefore(el,grid.children[i]||null)});
 compareReorderPending=false;
}window.dispatchEvent(new Event('resize'));
document.querySelectorAll('#cmpMainMode button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mainMode));document.querySelectorAll('#cmpMediaMode button').forEach(b=>b.classList.toggle('active',b.dataset.mode===galleryMode));results()}
function init(){
 byId('cmpSmartRatings').onclick=()=>smartPair('rating');
 byId('cmpSmartCategory').onclick=()=>smartPair('category');
 byId('cmpCompact').onclick=()=>setCompact(!compactMode);setCompact(compactMode);
 byId('cmpSaveSession').onclick=async()=>{if(ids.length<2){alert('Select at least two models before saving a comparison.');return}const label=prompt('Name this comparison session:','Comparison '+new Date().toLocaleDateString());if(label===null||!label.trim())return;const btn=byId('cmpSaveSession');btn.disabled=true;const ok=await saveCloudSession(captureSession(label.trim()));btn.disabled=false;if(ok)byId('cmpSessionsPanel').classList.remove('hidden')};
 byId('cmpSessions').onclick=async()=>{const panel=byId('cmpSessionsPanel');panel.classList.toggle('hidden');if(!panel.classList.contains('hidden'))await fetchCloudSessions()};
 byId('cmpCloudRefresh').onclick=fetchCloudSessions;
 byId('cmpCloudImport').onclick=migrateLocalSessions;
 byId('cmpSessionsClose').onclick=()=>byId('cmpSessionsPanel').classList.add('hidden');
 byId('cmpSearch').addEventListener('input',e=>{query=e.target.value;results()});byId('cmpSearch').addEventListener('focus',results);document.addEventListener('click',e=>{if(quickSwapPopup&&!e.target.closest('.cmp-quick-swap,.cmp-replace-button'))closeQuickSwap();if(!e.target.closest('#cmpSearch,#cmpResults'))byId('cmpResults').classList.add('hidden')});byId('cmpClear').onclick=()=>{ids=[];pinned.clear();replaceTarget=null;byId('cmpSearch').placeholder='Search models to add…';save();render()};byId('cmpMainMode').onclick=e=>{const b=e.target.closest('[data-mode]');if(b){mainMode=b.dataset.mode;render()}};byId('cmpMediaMode').onclick=e=>{const b=e.target.closest('[data-mode]');if(b){galleryMode=b.dataset.mode;render()}};document.querySelector('[data-target="compareView"]').addEventListener('click',()=>{setTimeout(render,0);if(!byId('cmpSessionsPanel').classList.contains('hidden'))fetchCloudSessions()});window.addEventListener('storage',e=>{if(e.key===KEY){try{ids=JSON.parse(e.newValue||'[]')}catch{ids=[]}render()}});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!byId('compareView').classList.contains('hidden'))render()});render()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
