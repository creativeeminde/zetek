
(function(){'use strict';
const KEY='studiohub_history_v1',LIMIT=600;let filter='all',pending=false;const recentPlays=new Map();
const el=id=>document.getElementById(id);
function read(){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?normalized(a.filter(x=>x&&typeof x==='object')):[]}catch{return []}}
function clipInfo(item){
 let clips=[];try{clips=typeof ytGlobalClips!=='undefined'?ytGlobalClips:[]}catch{}
 return clips.find(c=>String(c.id)===String(item.id))||
        clips.find(c=>c.url&&(c.url===item.url||c.url===item.id))||null;
}
function normalized(a){
 const result=new Map();
 for(const x of a){
  const clip=x.type==='clip'?clipInfo(x):null;
  const url=clip?.url||x.url||'';
  const key=x.type==='clip'&&url?'clip:url:'+url:x.key;
  const prev=result.get(key);
  const updated={...x,key,id:clip?.id??x.id,url,
   name:clip?.title||x.name||'Video clip',
   modelId:clip?.model_id||clip?.card_id||clip?.cards?.id||x.modelId||'',
   poster:clip?.thumbnail_url||clip?.thumbnail||clip?.poster_url||clip?.cards?.main_image_url||x.poster||''};
  if(prev){updated.views=(Number(prev.views)||0)+(Number(updated.views)||0);
   if(prev.last>updated.last){updated.last=prev.last;updated.name=prev.name||updated.name}
  }
  result.set(key,updated);
 }
 return [...result.values()].sort((a,b)=>b.last-a.last);
}
function save(a){try{localStorage.setItem(KEY,JSON.stringify(a.slice(0,LIMIT)))}catch(err){console.warn('History storage unavailable',err)}}
function record(type,id,name,url,modelId){if(!['model','image','clip'].includes(type)||id===undefined||id===null||id==='')return;const key=type==='clip'&&url?'clip:url:'+String(url):type+':'+String(id),now=Date.now(),a=read(),index=a.findIndex(x=>x.key===key);let item=index>=0?a.splice(index,1)[0]:{key,type,id:String(id),views:0};item.last=now;item.views=(Number(item.views)||0)+1;item.name=String(name||item.name||'Untitled');item.url=String(url||item.url||'');item.modelId=String(modelId||item.modelId||'');a.unshift(item);save(normalized(a));schedule()}
window.studioHistoryRecord=record;
function findModel(id){try{return (typeof allLoadedCards!=='undefined'?allLoadedCards:[]).find(m=>String(m.id)===String(id))}catch{return null}}
function selectedModel(){try{return typeof currentCardData!=='undefined'?currentCardData:null}catch{return null}}
function modelName(m){return m?.title||m?.name||'Model'}
function modelImage(m){return m?.main_image_url||m?.image_url||m?.image||''}
function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;if(el('historyView')&&!el('historyView').classList.contains('hidden'))render()})}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n}
function validMedia(url){try{const u=new URL(url,document.baseURI);return ['http:','https:','blob:'].includes(u.protocol)?u.href:''}catch{return ''}}
function dateGroup(t){const today=new Date();today.setHours(0,0,0,0);const start=today.getTime();return t>=start?'Today':t>=start-86400000?'Yesterday':'Earlier'}
function openItem(item){const m=findModel(item.modelId||item.id);if(item.type==='model'&&m&&typeof openModelById==='function'){openModelById(m.id);return}if(item.type==='clip'){const clip=clipInfo(item);if(clip&&typeof openYTPlayer==='function'){openYTPlayer(clip.id);return}}if(m&&typeof openModelById==='function')openModelById(m.id);const url=validMedia(item.url);if(item.type!=='model'&&url)preview(url,item.type)}
function preview(url,type){const overlay=node('div');overlay.style.cssText='position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,.93);display:flex;align-items:center;justify-content:center;padding:40px';const close=node('button','','✕');close.setAttribute('aria-label','Close preview');close.style.cssText='position:absolute;right:22px;top:16px;color:white;font-size:30px';overlay.append(close);const media=node(type==='clip'?'video':'img');media.src=url;media.style.cssText='max-width:100%;max-height:90vh;object-fit:contain';if(type==='clip'){media.controls=true;media.autoplay=true;media.playsInline=true}overlay.append(media);function dismiss(){if(type==='clip')media.pause();overlay.remove()}overlay.addEventListener('click',e=>{if(e.target===overlay||e.target===close)dismiss()});document.body.append(overlay)}
function card(item){const clip=item.type==='clip'?clipInfo(item):null,m=findModel(item.modelId||clip?.model_id||clip?.card_id||clip?.cards?.id),article=node('article','hist-card'),thumb=node('div','hist-thumb'),url=validMedia(clip?.url||item.url||modelImage(m));if(url){const media=node(item.type==='clip'?'video':'img');media.src=url;if(item.type==='clip'){media.preload='metadata';media.muted=true;media.playsInline=true;const poster=validMedia(clip?.thumbnail_url||clip?.thumbnail||clip?.poster_url||clip?.cards?.main_image_url||item.poster||modelImage(m));if(poster)media.poster=poster;media.addEventListener('loadedmetadata',()=>{try{if(media.duration>0)media.currentTime=Math.min(0.25,media.duration/3)}catch{}})}else{media.loading='lazy';media.alt=item.name||''}thumb.append(media)}thumb.addEventListener('click',()=>openItem(item));const del=node('button','hist-delete','✕');del.title='Remove from history';del.setAttribute('aria-label','Remove from history');del.addEventListener('click',e=>{e.stopPropagation();save(read().filter(x=>x.key!==item.key));render()});thumb.append(del);article.append(thumb);const info=node('div','p-3');info.append(node('div','text-xs uppercase font-bold text-slate-400',item.type+(m&&item.type!=='model'?' · '+modelName(m):'')),node('div','font-bold text-sm dark:text-white truncate mt-1',item.name||'Untitled'),node('div','text-xs text-slate-500 mt-1',new Date(item.last).toLocaleString()+' · '+item.views+' view'+(item.views===1?'':'s')));info.style.cursor='pointer';info.addEventListener('click',()=>openItem(item));article.append(info);return article}
function grid(items){const g=node('div','hist-cards');items.forEach(x=>g.append(card(x)));return g}
function render(){if(!el('histGrid'))return;const all=read(),items=all.filter(x=>filter==='all'||x.type===filter.slice(0,-1)),sort=el('histSort').value;items.sort((a,b)=>sort==='views'?b.views-a.views||b.last-a.last:sort==='old'?a.last-b.last:b.last-a.last);el('histCount').textContent=all.length+' recently viewed items';const filters=el('histFilters');filters.replaceChildren();['all','models','images','clips'].forEach(f=>{const count=f==='all'?all.length:all.filter(x=>x.type===f.slice(0,-1)).length,b=node('button','hist-pill'+(filter===f?' selected':''),f[0].toUpperCase()+f.slice(1)+' '+count);b.addEventListener('click',()=>{filter=f;render()});filters.append(b)});el('histEmpty').classList.toggle('hidden',items.length>0);el('histEmpty').textContent=all.length?'No viewed '+(filter==='all'?'items':filter)+' yet.':'No browsing history yet.';const recent=el('histContinue');recent.replaceChildren();if(all.length){recent.append(node('h3','text-lg font-extrabold dark:text-white mb-3','Continue Browsing'),grid([...all].sort((a,b)=>b.last-a.last).slice(0,5)))}const main=el('histGrid');main.replaceChildren();const groups=new Map();items.forEach(x=>{const k=dateGroup(x.last);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)});for(const [name,group] of groups){const s=node('section','mb-8');s.append(node('h3','text-lg font-extrabold dark:text-white mb-3',name),grid(group));main.append(s)}}
function wrap(name,callback){const original=window[name];if(typeof original!=='function'||original.__histSafe)return;function wrapped(...args){const result=original.apply(this,args);try{callback(args)}catch(err){console.warn('History tracking issue',err)}return result}wrapped.__histSafe=true;window[name]=wrapped}
function install(){el('histSort')?.addEventListener('change',render);el('histClear')?.addEventListener('click',()=>{if(confirm('Clear all browsing history? Original media will not be deleted.')){save([]);render()}});document.querySelector('[data-target="historyView"]')?.addEventListener('click',()=>setTimeout(render,0));window.addEventListener('storage',e=>{if(e.key===KEY)schedule()});
wrap('openCloseUpPage',args=>{const m=args[0];if(m?.id)record('model',m.id,modelName(m),modelImage(m),m.id)});
wrap('openModelById',args=>{const m=findModel(args[0]);if(m)record('model',m.id,modelName(m),modelImage(m),m.id)});
wrap('setMainImage',args=>{const url=args[0],m=selectedModel();if(url)record('image',url,'Image · '+modelName(m),url,m?.id)});
wrap('openYTPlayer',args=>{const id=args[0];if(id===undefined)return;let clip;try{clip=typeof ytGlobalClips!=='undefined'?ytGlobalClips.find(c=>String(c.id)===String(id)):null}catch{}if(clip)record('clip',clip.id,clip.title||'Video clip',clip.url||clip.video_url||'',clip.model_id||clip.card_id||clip.cards?.id||selectedModel()?.id)});
document.addEventListener('play',e=>{const v=e.target;if(v.tagName!=='VIDEO'||v.closest('#historyView'))return;if(v.id==='ytPlayerVideo')return;const url=v.currentSrc||v.src||v.querySelector('source')?.src;if(!url)return;const m=selectedModel(),owner=v.closest('[data-model-id]');const clip=clipInfo({type:'clip',id:v.closest('[data-clip-id]')?.dataset.clipId||url,url});const id=clip?.id||v.closest('[data-clip-id]')?.dataset.clipId||url;const last=recentPlays.get(url)||0;if(Date.now()-last<1800)return;recentPlays.set(url,Date.now());record('clip',id,clip?.title||v.title||'Video clip',url,clip?.model_id||clip?.card_id||clip?.cards?.id||owner?.dataset.modelId||m?.id)},true);
document.addEventListener('click',e=>{if(e.target.closest('#historyView,.fav-heart'))return;const img=e.target.closest('img');if(!img)return;const card=img.closest('.gallery-model-card');if(card){const m=findModel(card.dataset.modelId||card.dataset.id);if(m)record('model',m.id,modelName(m),modelImage(m),m.id)}else if(img.closest('.modal,.lightbox')||img.closest('[onclick*="Lightbox"],[onclick*="lightbox"]')){const url=img.currentSrc||img.src,m=selectedModel();if(url)record('image',url,img.alt||'Image',url,m?.id)}},true);render()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
