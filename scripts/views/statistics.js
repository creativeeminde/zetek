
(function(){'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const models=()=>typeof allLoadedCards!=='undefined'&&Array.isArray(allLoadedCards)?allLoadedCards:[];
const media=a=>Array.isArray(a)?a:[];
const num=x=>Number.isFinite(Number(x))?Number(x):0;
const image=m=>{const a=media(m.related_images_with_tags);const face=a.find(x=>String((x.tags||'')).toLowerCase().includes('face'));return (face&&(face.url||face.image_url||face.src))||m.main_image_url||m.image_url||''};
const viewsKey='studiohub_stats_model_views_v1';
const readViews=()=>{try{return JSON.parse(localStorage.getItem(viewsKey)||'{}')||{}}catch{return {}}};
window.studioStatsRecordView=function(id){if(id==null)return;const v=readViews();v[String(id)]=(num(v[String(id)])+1);try{localStorage.setItem(viewsKey,JSON.stringify(v))}catch{}};
const fmt=n=>Number(n||0).toLocaleString();
function item(m,detail,value){const id=String(m.id);const src=image(m);const row=document.createElement('div');row.className='stats-list-row';row.innerHTML='<img alt="" loading="lazy" src="'+esc(/^https?:\/\//.test(src)?src:'')+'"><div class="min-w-0 flex-1"><div class="name truncate">'+esc(m.title||m.name||'Untitled model')+'</div><div class="detail">'+esc(detail)+'</div></div><span class="number">'+esc(value)+'</span>';row.addEventListener('click',()=>{const b=document.querySelector('.nav-item[data-target="modelsView"]');if(b)b.click();const card=document.querySelector('[data-id="'+CSS.escape(id)+'"]');if(card)card.scrollIntoView({block:'center',behavior:'smooth'})});return row}
function fill(id,list,render){const el=document.getElementById(id);if(!el)return;el.replaceChildren();if(!list.length){el.innerHTML='<p class="text-sm text-slate-400 py-6">No data available yet.</p>';return}list.forEach(m=>el.append(render(m)))}
let statsRefreshInFlight=null;
window.refreshStudioStatistics=function(){
 if(statsRefreshInFlight)return statsRefreshInFlight;
 statsRefreshInFlight=(async()=>{
 const db=typeof supabaseClient!=='undefined'?supabaseClient:null;
 const targets=['statsMostViewed','statsHighestRated','statsRecent','statsBreakdown'];
 targets.forEach(id=>{const el=document.getElementById(id);if(el&&!el.children.length)el.innerHTML='<p class="text-sm text-slate-400 py-4">Loading statistics…</p>'});
 if(!db){targets.forEach(id=>{const el=document.getElementById(id);if(el)el.textContent='Supabase is not connected.'});return}
 const errors=[];
 async function rows(table,columns='*',max=5000){let result=[];for(let start=0;start<max;start+=500){const {data,error}=await db.from(table).select(columns).range(start,Math.min(start+499,max-1));if(error){errors.push(table+': '+error.message);return null}result.push(...(data||[]));if(!data||data.length<500)break}return result}
 const [dbModels,clips,poses,poseImages]=await Promise.all([
 rows('studiohub_models','*'),rows('studiohub_global_clips','id,card_id,card_ids,url,created_at,title',5000),
 rows('studiohub_poses','*',3000),rows('studiohub_pose_images','*',5000)
 ]);
 const all=dbModels||models();const clipRows=clips||[];const poseRows=poses||[];const poseImageRows=poseImages||[];
 const fmt=n=>Number(n||0).toLocaleString();
 const uniq=(arr)=>new Set(arr.filter(Boolean)).size;
 const urls=[];const embeddedVideos=[];
 all.forEach(m=>{if(m.main_image_url)urls.push(m.main_image_url);media(m.related_images_with_tags).forEach(x=>urls.push(typeof x==='string'?x:x?.url||x?.image_url||x?.src));if(m.main_clip_url)embeddedVideos.push(m.main_clip_url);media(m.related_videos_with_tags).forEach(x=>embeddedVideos.push(typeof x==='string'?x:x?.url||x?.video_url||x?.src))});
 const totalImages=uniq(urls),totalClips=uniq([...embeddedVideos,...clipRows.map(c=>c.url)]),totalPoses=poseImageRows.length;
 const tile=(label,value,note)=>'<div class="stats-tile"><div class="label">'+esc(label)+'</div><div class="value">'+esc(value)+'</div><div class="text-xs text-slate-400 mt-2">'+esc(note)+'</div></div>';
 document.getElementById('statsSummary').innerHTML=tile('TOTAL MODELS',fmt(all.length),'Supabase model profiles')+tile('TOTAL IMAGES',fmt(totalImages),'Unique model image URLs')+tile('TOTAL CLIPS',fmt(totalClips),'Unique clip URLs')+tile('POSE IMAGES',poseImages?fmt(totalPoses):'—','Supabase pose images');
 const views=readViews();const ranked=all.map(m=>({m,count:num(views[String(m.id)])})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count).slice(0,8);
 fill('statsMostViewed',ranked,x=>item(x.m,'Views recorded in this browser',fmt(x.count)+' views'));
 if(!ranked.length)document.getElementById('statsMostViewed').innerHTML='<p class="text-sm text-slate-400 py-5">No recorded model views in this browser yet. Historical views from other browsers are unavailable.</p>';
 const rated=all.map(m=>({m,score:num(m.rating_hotness??m.hotness_rating??m.overall_rating??m.rating??m.hotness)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,8);
 fill('statsHighestRated',rated,x=>item(x.m,'Overall model rating',x.score.toFixed(1)+' ★'));
 const activity=[];
 all.forEach(m=>{if(m.created_at)activity.push({type:'Model',date:m.created_at,label:m.title||m.name||'New model',model:m})});
 clipRows.forEach(c=>{if(c.created_at)activity.push({type:'Clip',date:c.created_at,label:c.title||'New clip'})});
 poseRows.forEach(p=>{if(p.created_at)activity.push({type:'Pose',date:p.created_at,label:p.name||p.title||'New pose'})});
 poseImageRows.forEach(p=>{if(p.created_at)activity.push({type:'Pose image',date:p.created_at,label:'New pose image'})});
 activity.sort((a,b)=>new Date(b.date)-new Date(a.date));
 const recentEl=document.getElementById('statsRecent');recentEl.replaceChildren();
 if(!activity.length)recentEl.innerHTML='<p class="text-sm text-slate-400 py-5">No timestamped additions available.</p>';
 for(const entry of activity.slice(0,8)){
 const row=document.createElement('div');row.className='stats-list-row';row.style.cursor=entry.model?'pointer':'default';
 const d=new Date(entry.date);row.innerHTML='<div class="min-w-0 flex-1"><div class="name truncate">'+esc(entry.label)+'</div><div class="detail">'+esc(entry.type)+' · '+esc(Number.isFinite(d.getTime())?d.toLocaleString():'Date unavailable')+'</div></div>';
 if(entry.model)row.onclick=()=>{document.querySelector('.nav-item[data-target="modelsView"]')?.click();document.querySelector('[data-id="'+CSS.escape(String(entry.model.id))+'"]')?.scrollIntoView({block:'center',behavior:'smooth'})};recentEl.append(row)
 }
 const breakdown=[['Model images',totalImages],['Clips',totalClips],['Pose images',totalPoses]];const total=breakdown.reduce((n,x)=>n+x[1],0);
 document.getElementById('statsBreakdown').innerHTML=breakdown.map(([name,count])=>'<div class="mt-5"><div class="flex justify-between text-sm font-bold text-slate-700 dark:text-slate-200"><span>'+esc(name)+'</span><span>'+fmt(count)+'</span></div><div class="stats-bar"><div style="width:'+(total?count/total*100:0)+'%"></div></div></div>').join('');
 document.getElementById('statsStorageNote').textContent='Counts reflect available Supabase records and unique model media URLs. Browser-only views are not shared across devices.'+(errors.length?' Some sources could not be read: '+errors.join(' | '):'');
 })().catch(e=>{console.error('Statistics load failed',e);for(const id of ['statsMostViewed','statsHighestRated','statsRecent','statsBreakdown']){const el=document.getElementById(id);if(el)el.textContent='Could not load statistics: '+e.message}}).finally(()=>{statsRefreshInFlight=null});return statsRefreshInFlight;
};
const initStats=()=>{const nav=document.querySelector('[data-target="statisticsView"]');if(nav)nav.addEventListener('click',()=>setTimeout(()=>window.refreshStudioStatistics(),80));if(document.getElementById('statisticsView')&&!document.getElementById('statisticsView').classList.contains('hidden'))window.refreshStudioStatistics()};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initStats);else initStats();
// Track actual model-opening actions; never count a mere list rendering as a view.
const bind=()=>{if(typeof window.openCloseUpPage==='function'&&!window.openCloseUpPage.__statsWrapped){const original=window.openCloseUpPage;window.openCloseUpPage=function(card,...args){if(card&&card.id!=null)window.studioStatsRecordView(card.id);return original.call(this,card,...args)};window.openCloseUpPage.__statsWrapped=true}};
bind();
})();
