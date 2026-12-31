
/* Favorites Hub: stable media references, stored independently of source records. */
const FAV_KEY='studiohub_favorites_v1';
let favFilter='all';
function favRead(){try {const a=JSON.parse(localStorage.getItem(FAV_KEY)||'[]');return Array.isArray(a)?a:[]}catch(e){return []}}
function favKey(type,id){return type+':'+String(id)}
function favEscape(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function favHeart(type,id,name,url,modelId){const active=favRead().some(f=>f.key===favKey(type,id));return `<button type="button" class="fav-heart ${active?'is-fav':''}" data-fav-type="${favEscape(type)}" data-fav-id="${favEscape(id)}" data-fav-name="${favEscape(name)}" data-fav-url="${favEscape(url)}" data-fav-model="${favEscape(modelId)}" title="${active?'Remove from':'Add to'} favorites" aria-label="Toggle favorite" onclick="event.preventDefault();event.stopPropagation();favToggle(this)">${active?'♥':'♡'}</button>`}
function favToggle(btn){
 const type=btn.dataset.favType,id=btn.dataset.favId,key=favKey(type,id);
 let a=favRead();const existed=a.some(f=>f.key===key);
 if(existed)a=a.filter(f=>f.key!==key);
 else a.push({key,type,id,name:btn.dataset.favName,url:btn.dataset.favUrl,modelId:btn.dataset.favModel,added:Date.now()});
 try{localStorage.setItem(FAV_KEY,JSON.stringify(a))}catch(e){alert('Favorites could not be saved. Check browser storage.');return}
 favSync();favRender();favCloudWrite(key,existed?null:a.find(f=>f.key===key));
}
function favSync(){document.querySelectorAll('.fav-heart[data-fav-type]').forEach(b=>{const active=favRead().some(f=>f.key===favKey(b.dataset.favType,b.dataset.favId));b.classList.toggle('is-fav',active);b.textContent=active?'♥':'♡';b.title=active?'Remove from favorites':'Add to favorites'})}
function favRender(){const grid=document.getElementById('favGrid');if(!grid)return;const all=favRead();let items=all.filter(f=>favFilter==='all'||f.type===favFilter.slice(0,-1));const sort=document.getElementById('favSort')?.value||'recent';items.sort((a,b)=>sort==='name'?String(a.name).localeCompare(String(b.name)):sort==='old'?a.added-b.added:b.added-a.added);document.getElementById('favCount').textContent=all.length+' saved items';document.getElementById('favFilters').innerHTML=['all','models','images','clips'].map(f=>`<button class="fav-filter ${favFilter===f?'selected':''}" onclick="favFilter='${f}';favRender()">${f[0].toUpperCase()+f.slice(1)} <span class="opacity-60">${f==='all'?all.length:all.filter(x=>x.type===f.slice(0,-1)).length}</span></button>`).join('');document.getElementById('favEmpty').classList.toggle('hidden',items.length>0);document.getElementById('favEmpty').textContent=all.length===0?'No favorites yet.':`No favorite ${favFilter==='all'?'items':favFilter} yet.`;grid.innerHTML=items.map(f=>{const model=(typeof allLoadedCards!=='undefined'?allLoadedCards:[]).find(m=>String(m.id)===String(f.modelId));const name=f.name||model?.title||'Untitled';const url=f.type==='model'?(model?.main_image_url||f.url):f.url;const media=f.type==='clip'?`<video src="${favEscape(url)}" controls playsinline preload="metadata" class="w-full h-full object-cover"></video>`:`<img src="${favEscape(url)}" loading="lazy" class="w-full h-full object-cover">`;return `<article class="fav-card bg-white dark:bg-slate-800 rounded-2xl overflow-hidden shadow-sm"><div class="relative aspect-[4/5] bg-slate-100 dark:bg-slate-900">${media}${favHeart(f.type,f.id,name,url,f.modelId)}${f.type==='model'?`<button class="absolute inset-0" style="right:48px" aria-label="Open model" onclick="openModelById(${Number(f.modelId)||0})"></button>`:f.type==='image'?`<button class="absolute inset-0" style="right:48px" aria-label="View image" onclick="favPreview(this)" data-image="${favEscape(url)}"></button>`:''}</div><div class="p-3"><div class="text-xs uppercase text-slate-400 font-bold">${favEscape(f.type)}${model&&f.type!=='model'?' · '+favEscape(model.title):''}</div><div class="font-bold text-sm dark:text-white truncate mt-1">${favEscape(name)}</div></div></article>`}).join('');favSync()}
/* Supabase Favorites: shared across devices on the same project (no user login). */
const FAV_CLOUD_TABLE='studiohub_favorites';
let favCloudBusy=false,favCloudLoaded=false;
const favCloudDB=()=>{try{return typeof supabaseClient!=='undefined'&&supabaseClient?supabaseClient:null}catch(e){return null}};
function favCloudStatus(message,error=false){const el=document.getElementById('favCloudStatus');if(el){el.textContent=message;el.classList.toggle('text-red-500',error)}}
function favNormalize(item){if(!item||!['model','image','clip'].includes(item.type)||item.id==null)return null;return {key:favKey(item.type,item.id),type:item.type,id:String(item.id),name:String(item.name||''),url:String(item.url||''),modelId:String(item.modelId||''),added:Number(item.added)||Date.now()}}
function favMerge(remote,local){const map=new Map();remote.forEach(x=>{const f=favNormalize(x);if(f)map.set(f.key,f)});local.forEach(x=>{const f=favNormalize(x);if(f&&!map.has(f.key))map.set(f.key,f)});return [...map.values()]}
async function favCloudRefresh(){
 if(favCloudBusy)return false;const db=favCloudDB();if(!db){favCloudStatus('Waiting for Supabase connection…',true);return false}
 favCloudBusy=true;favCloudStatus('Syncing favorites with Supabase…');
 try{
  const {data,error}=await db.from(FAV_CLOUD_TABLE).select('favorite_key,type,media_id,name,url,model_id,added_at');if(error)throw error;
  const remote=(data||[]).map(r=>({key:r.favorite_key,type:r.type,id:r.media_id,name:r.name,url:r.url,modelId:r.model_id,added:Date.parse(r.added_at)||Date.now()}));
  const local=favRead();const remoteKeys=new Set(remote.map(x=>x.key));
  // Only migrate local items on first successful connection in this browser.
  // Later refreshes follow the cloud, including deletions made on other devices.
  const migrated=localStorage.getItem('studiohub_favorites_cloud_initialized_v1')==='true';
  const merged=migrated?remote:favMerge(remote,local);
  if(!migrated){
   const missing=merged.filter(x=>!remoteKeys.has(x.key));
   if(missing.length){const {error:uploadError}=await db.from(FAV_CLOUD_TABLE).upsert(missing.map(f=>favCloudRow(f)),{onConflict:'favorite_key'});if(uploadError)throw uploadError}
   localStorage.setItem('studiohub_favorites_cloud_initialized_v1','true');
  }
  localStorage.setItem(FAV_KEY,JSON.stringify(merged));favCloudLoaded=true;favSync();favRender();
  favCloudStatus('Synced with Supabase · '+merged.length+' favorites');return true;
 }catch(e){favCloudStatus('Favorites cloud sync failed: '+(e.message||String(e)),true);return false}
 finally{favCloudBusy=false}
}
function favCloudRow(f){let iso;try{iso=new Date(f.added).toISOString()}catch{iso=new Date().toISOString()}return {favorite_key:f.key,type:f.type,media_id:String(f.id),name:f.name||'',url:f.url||'',model_id:f.modelId||'',added_at:iso}}
async function favCloudWrite(key,item){
 const db=favCloudDB();if(!db){favCloudStatus('Saved locally; Supabase is unavailable. Use Sync to retry.',true);return}
 try{
  // Ensure initial migration has completed before writing to avoid lost local favorites.
  if(!favCloudLoaded){await favCloudRefresh();}
  const result=item?await db.from(FAV_CLOUD_TABLE).upsert(favCloudRow(item),{onConflict:'favorite_key'}):await db.from(FAV_CLOUD_TABLE).delete().eq('favorite_key',key);
  if(result.error)throw result.error;
  favCloudStatus('Saved to Supabase');
 }catch(e){favCloudStatus('Cloud save failed: '+(e.message||String(e))+' · local copy kept',true)}
}
function favPreview(btn){const img=document.createElement('div');img.className='fav-lightbox';img.innerHTML='<button aria-label="Close">✕</button><img alt="Full-size favorite">';img.querySelector('img').src=btn.dataset.image;img.onclick=()=>img.remove();document.body.appendChild(img)}
document.addEventListener('DOMContentLoaded',()=>{document.getElementById('favSort')?.addEventListener('change',favRender);document.querySelector('[data-target="favoritesView"]')?.addEventListener('click',()=>{setTimeout(favRender,0);favCloudRefresh()});document.getElementById('favCloudRefresh')?.addEventListener('click',favCloudRefresh);new MutationObserver(()=>{if(!document.getElementById('favoritesView')?.classList.contains('hidden'))favSync()}).observe(document.getElementById('favGrid'),{childList:true});window.addEventListener('storage',e=>{if(e.key===FAV_KEY){favSync();favRender()}});favRender();setTimeout(favCloudRefresh,1200)});
