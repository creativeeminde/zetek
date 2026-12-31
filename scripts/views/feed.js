
/* StudioHub Feed: existing Supabase rows; no duplicated media. */
(()=>{
const sources=[['Models','studiohub_models','modelsView'],['Clips','studiohub_global_clips','clipsView'],['Poses','studiohub_pose_images','posesView'],['Poses','studiohub_poses','posesView'],['Tournaments','studiohub_tournaments','tournamentView'],['Playlists','studiohub_playlists','clipsView'],['Categories','studiohub_clip_categories','clipsView'],['Favorites','studiohub_favorites','favoritesView'],['Images','studiohub_infinite_canvas','infiniteView'],['Clips','studiohub_waves','wavesView'],['Playlists','studiohub_playlist_clips','clipsView']];
const $=id=>document.getElementById(id), state={rows:[],shown:0,type:'All',busy:false,ready:false,light:-1,scroll:0,known:new Set(),errors:[],categoryMap:new Map()};
const val=(r,...keys)=>keys.map(k=>r?.[k]).find(x=>x!==undefined&&x!==null&&x!=='')||'';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=r=>val(r,'created_at','createdAt','uploaded_at','added_at','date_created','timestamp','updated_at')||null;
const age=d=>{if(!d)return 'Date unavailable';let t=Date.now()-new Date(d).getTime();if(!Number.isFinite(t))return 'Date unavailable';if(t<60000)return 'Just now';if(t<3600000)return Math.floor(t/60000)+' minutes ago';if(t<86400000)return Math.floor(t/3600000)+' hours ago';if(t<172800000)return 'Yesterday';return new Date(d).toLocaleDateString()};
function media(r,type){let url=val(r,'video_url','clip_url','url','media_url','image_url','main_image_url','thumbnail_url','pose_image_url','src');if(type==='Models')url=val(r,'main_image_url','image_url','url');const video=/\.(mp4|webm|mov)(\?|$)/i.test(url)||type==='Clips'||(type==='Runway'&&/video/i.test(String(val(r,'type','media_type'))));return {url:typeof url==='string'?url:'',video,poster:val(r,'thumbnail_url','thumbnail','poster_url','poster','cover_url','cover_image')};}
const tokens=v=>{if(Array.isArray(v))return [...new Set(v.flatMap(tokens))];if(v&&typeof v==='object')return tokens(v.name||v.label||v.title||'');if(!v)return [];return [...new Set(String(v).split(',').map(z=>z.trim()).filter(Boolean))]};
const favicon=()=>document.querySelector('link[rel~="icon"]')?.href||'';
function categories(r){const out=tokens(r.category_name||r.category);const ids=[...tokens(r.category_id),...tokens(r.category_ids)];for(const id of ids){const name=state.categoryMap.get(String(id));if(name)out.push(name)}return [...new Set(out)]}
function enrich(x){const r=x.row||{};x.tags=tokens(r.tags||r.tag_names||r.image_tags||r.clip_tags||r.pose_tags||r.tag);x.categories=categories(r);x.category=x.categories[0]||'';return x}
function normalize(r,source){const [type,table,tab]=source;const m=media(r,type);const name=val(r,'title','name','model_name','pose_name','label', 'poses')||(type==='Clips'?'New clip':type==='Poses'?'New pose':type);return enrich({id:table+':'+r.id,type,tab,table,row:r,name:String(typeof name==='object'?(name.name||type):name),model:String(val(r,'model_name','model','card_title')||''),category:String(val(r,'category','category_name')||''),tags:val(r,'tags','tag_names')||[],created:date(r),...m});}
async function fetchAll(){if(state.busy)return;if(typeof supabaseClient==='undefined'||!supabaseClient){$('feedStatus').textContent='Database is still connecting. Please try Refresh.';return;}state.busy=true;state.errors=[];try{const {data}=await supabaseClient.from('studiohub_clip_categories').select('id,name').limit(10000);state.categoryMap=new Map((data||[]).map(c=>[String(c.id),c.name]));}catch(e){console.warn('Feed category lookup',e)}$('feedStatus').textContent='Loading feed…';const result=await Promise.all(sources.map(async source=>{try{let all=[];for(let offset=0;offset<5000;offset+=500){const {data,error}=await supabaseClient.from(source[1]).select('*').range(offset,offset+499);if(error)throw error;all.push(...(data||[]));if(!data||data.length<500)break;}return all.map(r=>normalize(r,source))}catch(e){console.warn('Feed source failed',source[1],e);state.errors.push(source[1]+': '+e.message);return []}}));state.rows=result.flat().filter(x=>x.row.id!==undefined);
// Pose categories are stored as names in studiohub_poses and linked by pose_id,
// not in the pose image's category/category_id fields.
const poseNames=new Map(state.rows.filter(x=>x.table==='studiohub_poses').map(x=>[String(x.row.id),String(x.row.name||'').trim()]));
for(const pose of state.rows.filter(x=>x.table==='studiohub_pose_images')){
  const categoryName=poseNames.get(String(pose.row.pose_id));
  if(categoryName){pose.categories=[...new Set([...(pose.categories||[]),categoryName])];pose.category=pose.categories[0]||'';}
}
// Resolve pose post avatars from the same category-cover settings used in Poses.
// A missing override falls back to the oldest surviving image in that category.
const poseCategoryRows=state.rows.filter(x=>x.table==='studiohub_poses');
const poseImageRows=state.rows.filter(x=>x.table==='studiohub_pose_images');
const poseOldest=new Map();
for(const item of poseImageRows){
 const id=String(item.row.pose_id??''); if(!id)continue;
 const previous=poseOldest.get(id);
 const stamp=v=>{const t=Date.parse(v.row.created_at||'');return Number.isFinite(t)?t:Infinity};
 if(!previous||stamp(item)<stamp(previous)||(stamp(item)===stamp(previous)&&String(item.row.id).localeCompare(String(previous.row.id),undefined,{numeric:true})<0))poseOldest.set(id,item);
}
const poseCoverMap=new Map([...poseOldest].map(([id,item])=>[id,item.row.image_url||item.url||'']));
try{
 const {data,error}=await supabaseClient.from('studiohub_pose_category_covers').select('pose_id,image_url');
 if(error)console.warn('Feed pose cover overrides unavailable:',error.message);
 else for(const item of data||[])if(item.image_url)poseCoverMap.set(String(item.pose_id),item.image_url);
}catch(error){console.warn('Feed pose cover lookup:',error)}
for(const item of poseImageRows){item.avatar=poseCoverMap.get(String(item.row.pose_id??''))||'';}
for(const item of poseCategoryRows){item.avatar=poseCoverMap.get(String(item.row.id))||'';}
const feedModels=new Map(state.rows.filter(x=>x.type==='Models').map(x=>[String(x.row.id),x]));for(const clip of state.rows.filter(x=>x.type==='Clips')){const model=feedModels.get(String(clip.row.card_id||clip.row.model_id||''))||((Array.isArray(clip.row.card_ids)?clip.row.card_ids:[]).map(id=>feedModels.get(String(id))).find(Boolean));if(model){clip.model=clip.model||model.name;clip.poster=clip.poster||'';clip.avatar=model.row.main_image_url||'';}}for(const x of state.rows.filter(y=>y.type==='Models'))x.avatar=x.row.main_image_url||'';for(const x of [...state.rows]){if(x.type!=='Models')continue;const r=x.row;for(const [field,kind] of [['related_images_with_tags','Images'],['related_videos_with_tags','Clips'],['audio_clips','Clips']]){let arr=r[field];if(typeof arr==='string'){try{arr=JSON.parse(arr)}catch{arr=[]}}if(!Array.isArray(arr))continue;for(let i=0;i<arr.length;i++){const item=arr[i],url=typeof item==='string'?item:(item?.url||item?.image_url||item?.video_url||item?.src);if(!url)continue;state.rows.push({...x,id:'model-media:'+r.id+':'+field+':'+url,type:kind,tab:'modelsView',name:x.name+' — '+kind.slice(0,-1),model:x.name,avatar:r.main_image_url||'',url,video:kind==='Clips',poster:kind==='Clips'?'':r.main_image_url||'',tags:tokens(item?.tags||item?.image_tags||item?.clip_tags),categories:categories(item||{}),category:categories(item||{})[0]||'',created:item?.created_at||item?.added_at||r.created_at||null});}}}state.rows=Array.from(new Map(state.rows.map(x=>[x.id,x])).values());state.known=new Set(state.rows.map(x=>x.id));state.ready=true;state.busy=false;fillFilters();render(true);if(state.errors.length){$('feedStatus').textContent+=' · Some sources could not load: '+state.errors.join(' | ');}}
function options(id,values,label){let el=$(id),old=el.value;el.innerHTML='<option value="">'+label+'</option>'+[...new Set(values.filter(Boolean))].sort().map(v=>'<option value="'+escape(v)+'">'+escape(v)+'</option>').join('');el.value=old;}
function renderFeedModelsRail(){
 const list=$('feedModelsList');if(!list)return;
 const models=state.rows.filter(x=>x.type==='Models').sort((a,b)=>a.name.localeCompare(b.name));
 const selected=$('feedModel').value;
 list.replaceChildren();
 for(const m of models){
  const btn=document.createElement('button');btn.type='button';btn.className='feed-model-option'+(selected===m.name?' active':'');btn.dataset.modelId=String(m.row.id);btn.title='Show posts for '+m.name;btn.setAttribute('aria-pressed',String(selected===m.name));
  const img=document.createElement('img');img.loading='lazy';img.alt='';
  // Match OnlyClips: prefer the model image explicitly tagged Avatar.
  let assets=m.row.related_images_with_tags||[];
  if(typeof assets==='string'){try{assets=JSON.parse(assets)}catch{assets=[]}}
  const avatarAsset=Array.isArray(assets)?assets.find(a=>a&&typeof a==='object'&&tokens(a.tags||a.image_tags).some(t=>t.toLowerCase()==='avatar')):null;
  img.src=(avatarAsset&&(avatarAsset.url||avatarAsset.image_url||avatarAsset.src))||m.row.main_image_url||m.row.image_url||m.avatar||favicon();
  img.onerror=()=>{img.onerror=null;img.src=m.row.main_image_url||m.row.image_url||favicon()};
  const label=document.createElement('span');label.textContent=m.name;btn.append(img,label);
  btn.onclick=()=>{const select=$('feedModel');select.value=select.value===m.name?'':m.name;state.type='All';$('feedTypes').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.type==='All'));render(true);window.scrollTo({top:Math.max(0,$('feedView').getBoundingClientRect().top+window.scrollY-75),behavior:'smooth'});};
  list.appendChild(btn);
 }
 $('feedModelsClear').disabled=!selected;
}

// Feed clip tag gallery: shares the Models tag vocabulary and image URLs.
let feedTagImageUrls={};
async function loadFeedTagImages(){
 try{const {data,error}=await supabaseClient.from('studiohub_model_tag_images').select('tag_name,image_url');if(error)throw error;feedTagImageUrls=Object.fromEntries((data||[]).map(x=>[x.tag_name,x.image_url]));}
 catch(e){console.warn('Feed tag images:',e.message)}
 renderFeedImageTags();
}
function renderFeedImageTags(){
 const wrap=$('feedImageTags'),selected=$('feedTag')?.value||'';
 if(!wrap)return;
 const modelTags=new Set();
 // Use the exact vocabulary shown in the Models tab, not unrelated feed tags.
 const modelSelect=document.getElementById('tagFilter');
 if(modelSelect)for(const o of modelSelect.options)if(o.value&&o.value!=='all')modelTags.add(o.value);
 for(const m of state.rows.filter(x=>x.type==='Models'))for(const t of [...tokens(m.row.class_tags),...tokens(m.row.amazing_at_tags),...tokens(m.row.tags)])modelTags.add(t);
 const clips=state.rows.filter(x=>x.type==='Clips');
 wrap.replaceChildren();
 for(const tag of ['',...[...modelTags].sort((a,b)=>a.localeCompare(b))]){
  const matching=tag?clips.filter(c=>tokens(c.tags).includes(tag)):clips;
  const item=document.createElement('button');item.type='button';item.className='models-image-tag'+(selected===tag?' active':'');item.title=tag?'Show clips tagged '+tag:'Show all Feed content';item.setAttribute('aria-pressed',String(selected===tag));
  const photo=document.createElement('span');photo.className='mit-photo';
  const fallback=matching.find(c=>c.poster||c.avatar||c.url);
  const url=feedTagImageUrls[tag]||(typeof modelsTagImageUrls!=='undefined'?modelsTagImageUrls[tag]:null)||(fallback&&(fallback.poster||fallback.avatar||(!fallback.video?fallback.url:'')));
  if(url){const img=document.createElement('img');img.src=url;img.alt='';img.loading='lazy';img.onerror=()=>{img.remove();photo.textContent='▧'};photo.appendChild(img)}else photo.textContent='▧';
  const meta=document.createElement('span');meta.className='mit-meta';const name=document.createElement('span');name.className='mit-name';name.textContent=tag||'All';const count=document.createElement('span');count.className='mit-count';count.textContent=matching.length.toLocaleString();meta.append(name,count);item.append(photo,meta);
  item.onclick=()=>{if(tag&&!Array.from($('feedTag').options).some(o=>o.value===tag))$('feedTag').add(new Option(tag,tag));$('feedTag').value=tag;if(tag){state.type='Clips';$('feedTypes').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.type==='Clips'))}render(true)};
  wrap.appendChild(item);
 }
}
function fillFilters(){options('feedModel',state.rows.map(x=>x.model|| (x.type==='Models'?x.name:'')),'All models');renderFeedModelsRail();options('feedCategory',state.rows.flatMap(x=>x.categories||[]),'All categories');options('feedTag',state.rows.flatMap(x=>Array.isArray(x.tags)?x.tags:typeof x.tags==='string'?x.tags.split(','):[]),'All tags');renderFeedImageTags();}
function filtered(){let now=new Date(),day=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();return state.rows.filter(x=>{if($('feedTag').value&&x.type!=='Clips')return false;if(state.type!=='All'&&x.type!==state.type&&!(!!$('feedTag').value&&state.type==='All'))return false;if($('feedModel').value&&!(x.model===$('feedModel').value||(x.type==='Models'&&x.name===$('feedModel').value)))return false;if($('feedCategory').value&&!(x.categories||[]).includes($('feedCategory').value))return false;if($('feedTag').value&&!(Array.isArray(x.tags)?x.tags:typeof x.tags==='string'?x.tags.split(','):[]).map(String).map(s=>s.trim()).includes($('feedTag').value))return false;let d=x.created?new Date(x.created).getTime():NaN,mode=$('feedDate').value;if(mode==='today'&&!(d>=day))return false;if(mode==='yesterday'&&!(d>=day-86400000&&d<day))return false;if(mode==='week'&&!(d>=day-6*86400000))return false;if(mode==='month'&&!(d>=new Date(now.getFullYear(),now.getMonth(),1).getTime()))return false;return true}).sort((a,b)=>{let da=a.created?new Date(a.created).getTime():0,db=b.created?new Date(b.created).getTime():0;return $('feedSort').value==='old'?da-db:db-da});}
function updateActive(){const el=$('feedActiveFilters');if(!el)return;el.replaceChildren();for(const [id,label] of [['feedTag','Tag'],['feedCategory','Category']]){const value=$(id).value;if(!value)continue;const b=document.createElement('button');b.className='feed-active-pill';b.textContent=label+': '+value+'  ×';b.onclick=()=>{$(id).value='';render(true)};el.appendChild(b)}}
let visible=[];function render(reset){renderFeedModelsRail();renderFeedImageTags();updateActive();if(reset){state.shown=0;$('feedPosts').replaceChildren();}visible=filtered();loadMore();}
function post(x,i){const article=document.createElement('article');article.className='feed-post';article.dataset.index=i;const m=x.url?(x.video?'<div class="feed-media"><video controls playsinline preload="metadata" '+''+' src="'+escape(x.url)+'" data-src="'+escape(x.url)+'"></video></div>':'<div class="feed-media" data-open="'+i+'"><img loading="lazy" src="'+escape(x.url)+'" alt="'+escape(x.name)+'"></div>'):'<div class="feed-media" style="min-height:90px;color:#94a3b8">'+escape(x.type)+' added</div>';article.innerHTML='<div class="feed-post-head"><img class="feed-avatar" loading="lazy" src="'+escape(x.avatar||favicon())+'" data-favicon="'+escape(favicon())+'" alt=""><div class="feed-meta"><strong data-go="'+escape(x.tab)+'">'+escape(x.model||x.name)+'</strong><small>'+escape(x.type)+' · '+escape(x.tab.replace('View',''))+' · '+escape(age(x.created))+'</small><div class="feed-labels">'+(x.categories||[]).map(t=>'<button type="button" class="feed-label" data-feed-category="'+escape(t)+'">'+escape(t)+'</button>').join('')+(tokens(x.tags)).map(t=>'<button type="button" class="feed-label" data-feed-tag="'+escape(t)+'">#'+escape(t)+'</button>').join('')+'</div></div></div>'+m+'<div class="feed-actions"><button data-open="'+i+'">⛶ View</button><button data-go="'+escape(x.tab)+'">Open in '+escape(x.tab.replace('View',''))+'</button>'+(x.type==='Poses'&&x.table==='studiohub_pose_images'?'<button type="button" class="feed-delete-pose" data-delete-pose="'+escape(String(x.row.id))+'" style="margin-left:auto;color:#dc2626" title="Delete this pose permanently">🗑 Delete</button>':'')+'</div>';article.querySelector('.feed-avatar')?.addEventListener('error',e=>{const img=e.currentTarget;if(img.src!==img.dataset.favicon)img.src=img.dataset.favicon;else img.style.visibility='hidden'});return article;}
let observer;function observeVideos(){if(observer)observer.disconnect();observer=new IntersectionObserver(entries=>{entries.forEach(e=>{const v=e.target;if(!e.isIntersecting){v.pause();if(v.getAttribute('src')){v.removeAttribute('src');v.load();}}else if(!v.getAttribute('src')&&v.dataset.src){v.src=v.dataset.src;v.load();} /* Playback stays user-initiated. */});},{rootMargin:'150px'});$('feedPosts').querySelectorAll('video').forEach(v=>{observer.observe(v);// No model-image poster: decode the video's own opening frame while paused.
 v.removeAttribute('poster');
 v.addEventListener('loadedmetadata',()=>{if(v.dataset.feedFrameReady==='1')return;v.dataset.feedFrameReady='1';if(v.seekable.length&&v.duration>0){try{v.currentTime=Math.min(0.08,v.duration/4)}catch(e){}}});
 v.addEventListener('emptied',()=>{delete v.dataset.feedFrameReady});
 v.addEventListener('play',()=>{$('feedPosts').querySelectorAll('video').forEach(other=>{if(other!==v)other.pause()})});v.addEventListener('play',()=>{if(!v.getAttribute('src')&&v.dataset.src){v.src=v.dataset.src;v.load();v.play().catch(()=>{});}});v.addEventListener('click',()=>{if(!v.getAttribute('src')&&v.dataset.src){v.src=v.dataset.src;v.load();v.play().catch(()=>{});}});});}
function loadMore(){if(state.shown>=visible.length){$('feedStatus').textContent=visible.length?'End of feed':(state.errors.length?'Unable to load feed sources: '+state.errors.join(' | '):'No matching content found');return;}const end=Math.min(state.shown+20,visible.length),frag=document.createDocumentFragment();for(let i=state.shown;i<end;i++)frag.appendChild(post(visible[i],i));$('feedPosts').appendChild(frag);state.shown=end;$('feedStatus').textContent=state.shown+' of '+visible.length+' posts';observeVideos();}
function light(i){if(i<0||i>=visible.length)return;state.light=i;let x=visible[i];$('feedLightboxMedia').innerHTML=x.url?(x.video?'<video controls autoplay playsinline src="'+escape(x.url)+'"></video>':'<img src="'+escape(x.url)+'" alt="">'):'<div style="color:white">No media preview</div>';$('feedLightbox').hidden=false;}
function close(){const v=$('feedLightboxMedia').querySelector('video');if(v){v.pause();v.removeAttribute('src');v.load()}$('feedLightboxMedia').replaceChildren();$('feedLightbox').hidden=true;}
function setup(){if(!$('feedView'))return;const types=['All','Models','Clips','Poses','Images','Favorites','Tournaments','Playlists','Categories'];const icons={'All':'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>','Models':'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>','Clips':'<rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-4v12l-6-4"/>','Poses':'<path d="m12 2 3.1 6.4 7.1 1-5.1 5 .9 7.1-6-3.3-6 3.3.9-7.1-5.1-5 7.1-1z"/>','Images':'<rect x="2" y="3" width="20" height="18" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m2 18 6-6 4 4 3-3 7 6"/>','Favorites':'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>','Tournaments':'<path d="M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 16v5m-5 0h10"/>','Playlists':'<path d="M9 5h12M9 10h12M9 15h7M3 5h1M3 10h1M3 15h1m7 3 6 3-6 3z"/>','Categories':'<path d="M20 12 12 20a2 2 0 0 1-3 0l-6-6a2 2 0 0 1 0-3l8-8h9z"/><circle cx="16" cy="8" r="1"/>'};$('feedTypes').innerHTML=types.map(t=>'<button type="button" data-type="'+t+'" aria-label="'+t+'" title="'+t+'" class="'+(t==='All'?'active':'')+'"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[t]+'</svg><span>'+t+'</span></button>').join('');$('feedMobileToggle').onclick=()=>{const sidebar=$('feedView').querySelector('.feed-sidebar');const expanded=sidebar.classList.toggle('expanded');$('feedMobileToggle').setAttribute('aria-expanded',String(expanded));};$('feedTypes').addEventListener('click',e=>{let b=e.target.closest('[data-type]');if(!b)return;state.type=b.dataset.type;if(window.innerWidth<=640){$('feedView').querySelector('.feed-sidebar').classList.remove('expanded');$('feedMobileToggle').setAttribute('aria-expanded','false');}if(state.type==='Categories'){$('feedCategory').focus();} $('feedTypes').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render(true)});['feedSort','feedModel','feedCategory','feedTag','feedDate'].forEach(id=>$(id).addEventListener('change',()=>render(true)));$('feedModelsClear').onclick=()=>{$('feedModel').value='';render(true)};$('feedRefresh').onclick=()=>{window.scrollTo(0,0);fetchAll()};$('feedNew').onclick=()=>{$('feedNew').hidden=true;fetchAll();window.scrollTo(0,0)};$('feedPosts').addEventListener('click',async e=>{let tag=e.target.closest('[data-feed-tag]'),cat=e.target.closest('[data-feed-category]');if(tag||cat){const id=tag?'feedTag':'feedCategory',value=(tag||cat).dataset[tag?'feedTag':'feedCategory'];if(![...$(id).options].some(o=>o.value===value))$(id).add(new Option(value,value));$(id).value=value;state.type='All';$('feedTypes').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.type==='All'));render(true);window.scrollTo(0,0);return}let del=e.target.closest('[data-delete-pose]');if(del){e.preventDefault();e.stopPropagation();const id=del.dataset.deletePose;const entry=state.rows.find(x=>x.table==='studiohub_pose_images'&&String(x.row.id)===id);if(!entry||!confirm('Permanently delete this pose image from Supabase?'))return;del.disabled=true;del.textContent='Deleting…';try{const {data,error}=await supabaseClient.from('studiohub_pose_images').delete().eq('id',id).select('id');if(error)throw error;if(!data?.length)throw new Error('Deletion was not permitted by database policies.');state.rows=state.rows.filter(x=>!(x.table==='studiohub_pose_images'&&String(x.row.id)===id));state.known.delete('studiohub_pose_images:'+id);render(true);if(typeof showToast==='function')showToast('Pose deleted');}catch(err){console.error('Delete pose failed',err);del.disabled=false;del.textContent='🗑 Delete';alert('Could not delete pose: '+err.message);}return;}let go=e.target.closest('[data-go]');if(go){state.scroll=window.scrollY;document.querySelector('.nav-item[data-target="'+go.dataset.go+'"]')?.click();return}let b=e.target.closest('[data-open]');if(b)light(Number(b.dataset.open))});$('feedClose').onclick=close;$('feedPrev').onclick=()=>light(state.light-1);$('feedNext').onclick=()=>light(state.light+1);$('feedLightbox').addEventListener('click',e=>{if(e.target===$('feedLightbox'))close()});document.addEventListener('keydown',e=>{if($('feedLightbox').hidden)return;if(e.key==='Escape')close();if(e.key==='ArrowRight')light(state.light+1);if(e.key==='ArrowLeft')light(state.light-1)});new IntersectionObserver(entries=>{if(entries[0].isIntersecting&&$('feedView').offsetParent!==null)loadMore()},{rootMargin:'600px'}).observe($('feedSentinel'));document.querySelector('[data-target="feedView"]').addEventListener('click',()=>{loadFeedTagImages();fetchAll().then(()=>setTimeout(()=>window.scrollTo(0,state.scroll),0))});document.querySelectorAll('.nav-item:not([data-target="feedView"])').forEach(b=>b.addEventListener('click',()=>{if($('feedView').offsetParent!==null){state.scroll=window.scrollY;$('feedPosts').querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()});close()}}));setInterval(async()=>{if(!state.ready||!(typeof supabaseClient !== "undefined" && supabaseClient))return;try{const {data}=await supabaseClient.from('studiohub_global_clips').select('id').order('created_at',{ascending:false}).limit(5);if(data?.some(r=>!state.known.has('studiohub_global_clips:'+r.id)))$('feedNew').hidden=false}catch{}},45000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

;

(()=>{'use strict';
const $=id=>document.getElementById(id);const db=()=>typeof supabaseClient!=='undefined'?supabaseClient:null;
const tables={Models:'studiohub_models',Clips:'studiohub_global_clips',Images:null,Poses:'studiohub_pose_images',Favorites:'studiohub_favorites',Tournaments:'studiohub_tournaments',Playlists:'studiohub_playlists',Categories:'studiohub_clip_categories'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString();const go=tab=>document.querySelector('.nav-item[data-target="'+tab+'"]')?.click();
let last=0,loading=null,offset=0;const tabs={Models:'modelsView',Clips:'clipsView',Images:'assetsView',Poses:'posesView',Favorites:'favoritesView',Tournaments:'tournamentView',Playlists:'clipsView',Categories:'clipsView'};
async function count(table){const {count,error}=await db().from(table).select('*',{count:'exact',head:true});return error?null:count;}
async function imageCount(){
 // Images are stored inside model rows, not in a studiohub_images table.
 // Count distinct actual image URLs, as the existing Statistics tab does.
 const urls=new Set();
 const add=u=>{if(typeof u==='string'&&u.trim())urls.add(u.trim())};
 let from=0;
 while(true){
  const {data,error}=await db().from('studiohub_models').select('main_image_url,related_images_with_tags').range(from,from+499);
  if(error){console.warn('Image count:',error.message);return null;}
  for(const m of data||[]){
   add(m.main_image_url);
   let items=m.related_images_with_tags;
   if(typeof items==='string'){try{items=JSON.parse(items)}catch{items=[]}}
   if(Array.isArray(items))for(const item of items)add(typeof item==='string'?item:(item?.url||item?.image_url||item?.src));
  }
  if(!data||data.length<500)break;
  from+=500;
 }
 // Standalone pose images also belong to the site's image library.
 // Keep the same URL-based deduplication for images shared across sections.
 from=0;
 while(true){
  const {data,error}=await db().from('studiohub_pose_images').select('*').range(from,from+499);
  if(error){console.warn('Pose image count:',error.message);break;}
  for(const item of data||[])add(item.image_url||item.pose_image_url||item.url||item.src);
  if(!data||data.length<500)break;
  from+=500;
 }
 return urls.size;
}
async function counts(){const pairs=await Promise.all(Object.entries(tables).map(async ([k,t])=>[k,k==='Images'?await imageCount():await count(t)]));return Object.fromEntries(pairs)}
function card(label,n){return `<button class="feed-insight-card" data-insight-tab="${tabs[label]||'statisticsView'}">${esc(label)}<strong>${n===null?'—':fmt(n)}</strong></button>`}
function row(x,subtitle,value){return `<button class="feed-insight-row" data-insight-tab="${tabs[x.type]||'modelsView'}" data-insight-id="${esc(x.id)}"><span class="detail"><strong>${esc(x.name)}</strong><small>${esc(subtitle)}</small></span><b>${esc(value||'')}</b></button>`}
async function activity(limit=5,from=0,type='all'){
 const sources=Object.entries(tables).filter(([k])=>type==='all'||type===k).filter(([k,t])=>k!=='Favorites'&&!!t);
 const out=await Promise.all(sources.map(async ([type,table])=>{const {data,error}=await db().from(table).select('*').order('created_at',{ascending:false}).range(from,from+limit-1);if(error)return [];return (data||[]).map(r=>({type,id:r.id,name:r.name||r.title||r.model_name||'New '+type.slice(0,-1).toLowerCase(),created:r.created_at}));}));
 return out.flat().filter(x=>x.created).sort((a,b)=>Date.parse(b.created)-Date.parse(a.created)).slice(0,limit);
}
function recentHtml(rows){return rows.length?rows.map(x=>row(x,x.type+' · '+new Date(x.created).toLocaleString(),'')).join(''):'<p class="text-xs text-slate-400">No recent records with timestamps.</p>'}
async function rankings(){const period=$('insightPeriod')?.value||'7',metric=$('insightMetric')?.value||'views';
 if(metric==='rating'){const {data,error}=await db().from('studiohub_models').select('id,title,name,main_image_url,rating,overall_rating,hotness_rating').limit(200);if(error)return [];return (data||[]).map(m=>({id:m.id,name:m.title||m.name||'Unnamed model',value:Number(m.overall_rating??m.hotness_rating??m.rating)||0,type:'Models'})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value).slice(0,20)}
 const since=period==='all'?null:new Date(Date.now()-Number(period)*86400000).toISOString();
 if(metric==='views'||metric==='plays'){let q=db().from('studiohub_engagement_events').select('model_id').eq('event_type',metric==='views'?'model_view':'clip_play').limit(1000);if(since)q=q.gte('created_at',since);const {data,error}=await q;if(error)return [];const m=new Map();(data||[]).forEach(x=>m.set(String(x.model_id),(m.get(String(x.model_id))||0)+1));return resolveModels([...m].sort((a,b)=>b[1]-a[1]).slice(0,20));}
 const {data,error}=await db().from('studiohub_favorites').select('model_id,media_id,type').limit(1000);if(error)return [];const m=new Map();(data||[]).forEach(x=>{const id=x.model_id||(x.type==='model'?x.media_id:null);if(id)m.set(String(id),(m.get(String(id))||0)+1)});return resolveModels([...m].sort((a,b)=>b[1]-a[1]).slice(0,20));
}
async function resolveModels(entries){if(!entries.length)return [];const ids=entries.map(x=>x[0]);const {data}=await db().from('studiohub_models').select('id,title,name,main_image_url').in('id',ids);const names=new Map((data||[]).map(x=>[String(x.id),x.title||x.name||'Unnamed model']));return entries.filter(([id])=>names.has(id)).map(([id,value])=>({id,name:names.get(id),value,type:'Models'}));}
async function update(force=false){if(!db())return;if(loading)return loading;if(!force&&Date.now()-last<60000)return;loading=(async()=>{const c=await counts();$('feedLibraryMini').innerHTML=['Models','Clips','Images','Favorites'].map(k=>card(k,c[k])).join('');$('insightAllCounts').innerHTML=Object.keys(tables).map(k=>card(k,c[k])).join('');const recent=await activity();$('feedRecentMini').innerHTML=recentHtml(recent);$('insightActivity').innerHTML=recentHtml(recent);offset=recent.length;await refreshRanking();last=Date.now();})().catch(e=>console.warn('Insights unavailable',e)).finally(()=>loading=null);return loading;}
async function refreshRanking(){const list=await rankings();$('insightRanking').innerHTML=list.length?list.map(x=>row(x,$('insightMetric').value,fmt(x.value))).join(''):'<p class="text-xs text-slate-400">No reliable data available for this metric yet.</p>';$('feedTrending').innerHTML=list.slice(0,4).map(x=>row(x,$('insightMetric').value,fmt(x.value))).join('')||'<p class="text-xs text-slate-400">No tracked activity yet.</p>';}
function jump(section){go('statisticsView');requestAnimationFrame(()=>setTimeout(()=>$('stats'+section[0].toUpperCase()+section.slice(1)+'Expanded')?.scrollIntoView({block:'start',behavior:'smooth'}),80));}
document.addEventListener('click',e=>{const j=e.target.closest('[data-stats-jump]');if(j){jump(j.dataset.statsJump);return}const c=e.target.closest('[data-insight-tab]');if(c){go(c.dataset.insightTab);if(c.dataset.insightId&&c.dataset.insightTab==='modelsView'){const m=(typeof allLoadedCards!=='undefined'?allLoadedCards:[]).find(x=>String(x.id)===c.dataset.insightId);if(m&&typeof window.openCloseUpPage==='function')setTimeout(()=>window.openCloseUpPage(m),100)} }});
$('insightPeriod').addEventListener('change',refreshRanking);$('insightMetric').addEventListener('change',refreshRanking);$('insightType').addEventListener('change',async()=>{offset=0;const r=await activity(10,0,$('insightType').value);$('insightActivity').innerHTML=recentHtml(r);offset=r.length});$('insightMore').addEventListener('click',async()=>{const r=await activity(10,offset,$('insightType').value);$('insightActivity').insertAdjacentHTML('beforeend',recentHtml(r));offset+=r.length});
document.querySelector('[data-target="feedView"]')?.addEventListener('click',()=>update());document.querySelector('[data-target="statisticsView"]')?.addEventListener('click',()=>update());document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('feedView')?.offsetParent)update()});setTimeout(update,1800);
})();

;

(()=>{
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={page:0,sort:'created_at',asc:false,total:0,token:0,loaded:false};let debounce;
const fallback=()=>document.querySelector('link[rel="icon"]')?.href||'';
const val=id=>$(id)?.value||'';
async function load(){if(!$('amsBody'))return;if(typeof supabaseClient==='undefined'||!supabaseClient){$('amsBody').innerHTML='<tr><td colspan="8">Supabase is not connected yet. Please refresh the page.</td></tr>';return;}const token=++state.token;state.loaded=true;$('amsBody').innerHTML='<tr><td colspan="8">Loading model statistics…</td></tr>';
const args={p_page:state.page,p_page_size:25,p_search:val('amsSearch'),p_tag:val('amsTag'),p_attribute:val('amsAttribute'),p_min_rating:val('amsMin')===''?null:Number(val('amsMin')),p_max_rating:val('amsMax')===''?null:Number(val('amsMax')),p_from:val('amsFrom')||null,p_to:val('amsTo')||null,p_sort:state.sort,p_asc:state.asc};
try{const {data,error}=await supabaseClient.rpc('studiohub_all_models_statistics',args);if(error)throw error;if(token!==state.token)return;const rows=data?.rows||[];state.total=data?.total||0;
$('amsBody').innerHTML=rows.length?rows.map(m=>{const tags=Array.isArray(m.tags)?m.tags:[];const tagButton=t=>`<button class="ams-tag" data-tag="${esc(t)}">${esc(t)}</button>`;const tagHtml=tags.slice(0,3).map(tagButton).join('')+(tags.length>3?`<details class="ams-more"><summary class="ams-tag">+${tags.length-3}</summary><div class="ams-pop">${tags.slice(3).map(tagButton).join('')}</div></details>`:'');const date=m.created_at?new Date(m.created_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—';return `<tr><td><button data-model="${esc(m.id)}"><img class="ams-avatar" loading="lazy" src="${esc(m.main_image_url||fallback())}" onerror="this.onerror=null;this.src=document.querySelector('link[rel=icon]').href"></button></td><td><button class="ams-link" data-model="${esc(m.id)}">${esc(m.name||'Unnamed model')}</button></td><td>${tagHtml||'—'}</td><td><button class="ams-link" data-media="images" data-model="${esc(m.id)}">${Number(m.images)||0}</button></td><td><button class="ams-link" data-media="clips" data-model="${esc(m.id)}">${Number(m.clips)||0}</button></td><td>${m.rating==null?'—':esc(m.rating)+'%'}</td><td>${m.best_attribute?esc(m.best_attribute)+' — '+esc(m.best_score)+'%':'—'}</td><td>${esc(date)}</td></tr>`}).join(''):'<tr><td colspan="8">No matching models</td></tr>';
$('amsTotal').textContent=`${state.total.toLocaleString()} models`; $('amsPage').textContent=`Page ${state.page+1} of ${Math.max(1,Math.ceil(state.total/25))}`;$('amsPrev').disabled=state.page===0;$('amsNext').disabled=(state.page+1)*25>=state.total;
}catch(e){if(token!==state.token)return;$('amsBody').innerHTML=`<tr><td colspan="8">Database setup required: ${esc(e.message)}. Run the included SQL in Supabase SQL Editor, then refresh.</td></tr>`;console.error('All Models Statistics',e)} }
async function options(){try{const {data,error}=await supabaseClient.rpc('studiohub_all_models_stats_filters');if(error)throw error;for(const [id,values] of [['amsTag',data?.tags],['amsAttribute',data?.attributes]]){const select=$(id),old=select.value;select.innerHTML=`<option value="">All ${id==='amsTag'?'model tags':'best attributes'}</option>`+(values||[]).map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');select.value=old;}}catch(e){console.warn(e)}}
function update(){state.page=0;load()}
function open(id,media){const m=(typeof allLoadedCards !== "undefined" ? allLoadedCards : []).find(x=>String(x.id)===String(id));if(m&&typeof window.openModelById==='function'){window.openModelById(m.id);if(media){setTimeout(()=>document.getElementById(media==='images'?'closeUpAssetsGrid':'closeUpClipsGrid')?.scrollIntoView({behavior:'smooth',block:'start'}),350)}}else if(typeof window.fetchModelsData==='function'){window.fetchModelsData().then(()=>open(id,media))}}
function init(){if(!$('amsBody'))return;['amsTag','amsAttribute','amsMin','amsMax','amsFrom','amsTo'].forEach(id=>$(id).addEventListener('change',update));$('amsSearch').addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(update,300)});$('amsClear').onclick=()=>{['amsSearch','amsTag','amsAttribute','amsMin','amsMax','amsFrom','amsTo'].forEach(id=>$(id).value='');update()};$('amsReload').onclick=()=>{options();load()};$('amsPrev').onclick=()=>{if(state.page){state.page--;load()}};$('amsNext').onclick=()=>{if((state.page+1)*25<state.total){state.page++;load()}};document.querySelectorAll('#allModelsStats th[data-sort]').forEach(th=>th.onclick=()=>{const key=th.dataset.sort;state.asc=state.sort===key?!state.asc:key==='name';state.sort=key;state.page=0;load()});$('amsBody').addEventListener('click',e=>{const tag=e.target.closest('[data-tag]');if(tag){$('amsTag').value=tag.dataset.tag;update();return}const model=e.target.closest('[data-model]');if(model)open(model.dataset.model,model.dataset.media)});document.querySelector('[data-target="statisticsView"]')?.addEventListener('click',()=>{if(!state.loaded){options();load()}});const refresh=window.refreshStudioStatistics;if(typeof refresh==='function')window.refreshStudioStatistics=function(...a){const result=refresh.apply(this,a);if($('statisticsView')?.style.display!=='none'&&state.loaded)load();return result};if(!$('statisticsView').classList.contains('hidden')){options();load()}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

;

// Mirror existing Statistics library counts; do not issue additional database queries.
(function(){function syncHero(){const box=document.getElementById('feedLibraryMini');if(!box)return;box.querySelectorAll('.feed-insight-card').forEach(el=>{const txt=el.textContent.trim();for(const [label,id] of [['Images','feedHeroImages'],['Clips','feedHeroClips'],['Models','feedHeroModels']]){if(txt.startsWith(label)){const v=el.querySelector('strong');const target=document.getElementById(id);if(v&&target)target.textContent=v.textContent;}}});}document.addEventListener('DOMContentLoaded',()=>{const box=document.getElementById('feedLibraryMini');if(box){new MutationObserver(syncHero).observe(box,{childList:true,subtree:true,characterData:true});syncHero();}})})();

;

(function(){
 'use strict';
 const TABLE='studiohub_site_settings', ROW='feed_hero';
 const photo=document.getElementById('feedHeroPhoto'), modal=document.getElementById('feedHeroImageModal');
 const field=document.getElementById('feedHeroImageUrl'), error=document.getElementById('feedHeroImageError');
 const preview=document.getElementById('feedHeroPreview'), previewImage=document.getElementById('feedHeroPreviewImage');
 const zoom=document.getElementById('feedHeroZoom'), zoomValue=document.getElementById('feedHeroZoomValue');
 const saveBtn=document.getElementById('feedHeroImageSave');
 if(!photo||!modal||!field)return;
 let saved={image_url:'',zoom:100,x:50,y:50},draft={...saved},loaded=false,drag=null;
 function client(){try{return typeof supabaseClient!=='undefined'?supabaseClient:null}catch(_){return null}}
 function validUrl(v){try{const u=new URL(v);return u.protocol==='https:'||u.protocol==='http:'}catch(_){return false}}
 function normalized(v){return {image_url:typeof v?.image_url==='string'?v.image_url:'',zoom:Math.max(50,Math.min(300,Number(v?.zoom)||100)),x:Math.max(0,Math.min(100,Number(v?.x)??50)),y:Math.max(0,Math.min(100,Number(v?.y)??50))}}
 function paint(el,data){
  if(!el)return;
  el.style.backgroundImage=data.image_url?'url('+JSON.stringify(data.image_url)+')':'';
  el.style.backgroundSize=data.zoom+'% auto';
  el.style.backgroundPosition=data.x+'% '+data.y+'%';
  el.style.backgroundRepeat='no-repeat';
 }
 function showDraft(){paint(previewImage,draft);zoom.value=draft.zoom;zoomValue.textContent=draft.zoom+'%'}
 async function load(){const db=client();if(!db)return false;
  const {data,error:err}=await db.from(TABLE).select('image_url,zoom,x,y').eq('id',ROW).maybeSingle();
  if(err){console.warn('Feed hero Supabase load:',err.message);return false}
  saved=normalized(data||{});draft={...saved};paint(photo,saved);loaded=true;return true;
 }
 async function waitForClient(){for(let i=0;i<35;i++){if(client()){await load();return}await new Promise(r=>setTimeout(r,350))}console.warn('Feed hero: Supabase client not initialized')}
 waitForClient();
 function open(){draft={...saved};field.value=draft.image_url;error.textContent='';showDraft();modal.classList.add('open')}
 function close(){modal.classList.remove('open');drag=null}
 photo.addEventListener('click',open);
 photo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
 document.getElementById('feedHeroEditButton').addEventListener('click',open);
 document.getElementById('feedHeroImageCancel').addEventListener('click',close);
 modal.addEventListener('click',e=>{if(e.target===modal)close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))close()});
 zoom.addEventListener('input',()=>{draft.zoom=Number(zoom.value);showDraft()});
 field.addEventListener('input',()=>{draft.image_url=field.value.trim();showDraft()});
 preview.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={px:e.clientX,py:e.clientY,x:draft.x,y:draft.y};preview.setPointerCapture(e.pointerId);e.preventDefault()});
 preview.addEventListener('pointermove',e=>{if(!drag)return;const rect=preview.getBoundingClientRect();draft.x=Math.max(0,Math.min(100,drag.x+(e.clientX-drag.px)/rect.width*100));draft.y=Math.max(0,Math.min(100,drag.y+(e.clientY-drag.py)/rect.height*100));showDraft()});
 preview.addEventListener('pointerup',()=>drag=null);preview.addEventListener('pointercancel',()=>drag=null);
 async function persist(value){const db=client();if(!db)throw new Error('Supabase is not connected');
  const {error:err}=await db.from(TABLE).upsert({id:ROW,...value,updated_at:new Date().toISOString()},{onConflict:'id'});
  if(err)throw new Error(err.message);saved={...value};paint(photo,saved);loaded=true;
 }
 async function save(){draft.image_url=field.value.trim();if(draft.image_url&&!validUrl(draft.image_url)){error.textContent='Enter a valid http:// or https:// image URL.';return}
  error.textContent='Saving to Supabase…';saveBtn.disabled=true;
  try{if(draft.image_url)await new Promise((resolve,reject)=>{const img=new Image();const timer=setTimeout(()=>reject(new Error('Image loading timed out')),12000);img.onload=()=>{clearTimeout(timer);resolve()};img.onerror=()=>{clearTimeout(timer);reject(new Error('Image URL did not load'))};img.src=draft.image_url});
   await persist(normalized(draft));close();
  }catch(e){error.textContent='Could not save: '+e.message+'. Run the supplied Supabase SQL setup if needed.'}
  finally{saveBtn.disabled=false}
 }
 saveBtn.addEventListener('click',save);
 field.addEventListener('keydown',e=>{if(e.key==='Enter')save()});
 document.getElementById('feedHeroImageReset').addEventListener('click',async()=>{error.textContent='Restoring default…';saveBtn.disabled=true;try{await persist({image_url:'',zoom:100,x:50,y:50});close()}catch(e){error.textContent='Could not restore: '+e.message}finally{saveBtn.disabled=false}});
})();
