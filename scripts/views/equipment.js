
(()=>{
const $=id=>document.getElementById(id);
const skills=[['Moan Heat','skill_moanheat','#fbbf24'],['BJ','skill_bj','#38bdf8'],['Missionary','skill_missionary','#f472b6'],['Ride','skill_ride','#a78bfa'],['Doggy','skill_doggy','#fb923c'],['Rev. Cowgirl','skill_revcowgirl','#2dd4bf'],['Face','rating_chest','#7fe826'],['Chest','rating_biceps','#fb7185'],['Glutes','rating_glutes','#f59e0b'],['Puss','rating_shoulders','#a78bfa']];
// Balanced default: five ratings per side, evenly spaced across the usable canvas.
// Keep the original skill order and image anchor values; only label coordinates change.
const previousPresets=[{x:19,y:12},{x:81,y:20},{x:19,y:44},{x:81,y:52},{x:19,y:75},{x:81,y:82},{x:19,y:26},{x:81,y:36},{x:19,y:62},{x:81,y:67}];
const presets=[{x:13,y:13,ax:49,ay:15},{x:87,y:13,ax:51,ay:18},{x:13,y:51,ax:49,ay:46},{x:87,y:51,ax:53,ay:49},{x:13,y:89,ax:47,ay:68},{x:87,y:89,ax:53,ay:70},{x:13,y:32,ax:49,ay:16},{x:87,y:32,ax:52,ay:36},{x:13,y:70,ax:48,ay:59},{x:87,y:70,ax:51,ay:62}];
const defaults=()=>({image_url:'',zoom:1,x:0,y:0,labels:presets.map(p=>({...p}))});
let models=[],model=null,config=defaults(),editing=false,active=-1,loading=0,drag=null,displayMode="images",equipmentLoading=false,equipmentDirty=false;
let eqFloatZ=901;const eqWindows=new Map();let eqClipRows=[],eqClipLoadedFor=null,eqClipLoading=false,eqClipError="",eqClipRequest=0;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const num=v=>clamp(Number(v??0)||0,0,100);
const safeUrl=u=>{try{const x=new URL(u);return ['https:','http:'].includes(x.protocol)?x.href:''}catch{return ''}};
function modelVideoUrl(m){
 const parse=v=>{if(typeof v==='string'){try{const x=JSON.parse(v);if(Array.isArray(x))return x;return [v]}catch{return [v]}}return Array.isArray(v)?v:[]};
 const candidates=[m.main_clip_url,...parse(m.related_videos_with_tags),...parse(m.related_videos),...parse(m.videos)];
 for(const item of candidates){const url=safeUrl(typeof item==='string'?item:item?.url||item?.video_url||item?.src||'');if(url&&/\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(url))return url}
 return '';
}
function setDisplayMode(mode){displayMode=mode;const video=$('eqVideo');if(mode!=='media'){video.pause();video.removeAttribute('src');video.load()}
 $('eqShowImages').classList.toggle('eq-mode-active',mode==='images');$('eqShowMedia').classList.toggle('eq-mode-active',mode==='media');
 $('eqShowImages').setAttribute('aria-pressed',String(mode==='images'));$('eqShowMedia').setAttribute('aria-pressed',String(mode==='media'));render()}
function eqAssets(value){if(Array.isArray(value))return value;if(typeof value==='string'){try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed:[]}catch{}}return []}
function eqTagTokens(value){
 if(value==null)return [];
 if(Array.isArray(value))return value.flatMap(eqTagTokens);
 if(typeof value==='object')return eqTagTokens(value.name??value.label??value.tag_name??value.value??'');
 if(typeof value==='string'){
  const v=value.trim();if(v.startsWith('[')){try{return eqTagTokens(JSON.parse(v))}catch{}}
  return v.split(',').map(x=>x.trim()).filter(Boolean);
 }
 return [];
}
// Equipment rating labels can correspond to multiple exact media tags.
const eqRatingTagAliases = {
 'chest':['tits'],
 'glutes':['Ass'],
 'puss':['pussy','pussy close up'],
 'ride':['cowgirl','ride'],
 'rev. cowgirl':['Reverse']
};
function eqHasExactTag(item,tag){
 const aliases=eqRatingTagAliases[String(tag).trim().toLocaleLowerCase()] || [tag];
 const allowed=new Set(aliases.map(t=>t.trim().toLocaleLowerCase()));
 return ['tags','clip_tags','image_tags','tag_names','tag'].some(field=>
  eqTagTokens(item?.[field]).some(t=>allowed.has(t.trim().toLocaleLowerCase())));
}
function eqTaggedMedia(tag,type){
 if(!model)return[];
 const fields=type==='images'?['related_images_with_tags']:['related_videos_with_tags'];
 let assets=fields.flatMap(f=>eqAssets(model[f]));
 if(type==='videos')assets=assets.concat(eqClipRows);
 return assets.filter(a=>a&&typeof a==='object'&&eqHasExactTag(a,tag))
  .map(a=>({url:safeUrl(a.url||a.image_url||a.video_url||a.src||a.clip_url||''),poster:safeUrl(a.thumbnail_url||a.thumbnail||a.poster_url||a.poster||'')}))
  .filter(a=>a.url).filter((a,i,arr)=>arr.findIndex(b=>b.url===a.url)===i);
}

async function eqLoadClips(){
 if(!model)return;
 const id=String(model.id);
 if(eqClipLoadedFor===id||eqClipLoading)return;
 const request=++eqClipRequest;eqClipLoading=true;eqClipError='';eqClipRows=[];
 try{
  // OnlyClips stores uploaded clips separately from the model's legacy media JSON.
  // Include both card_id and card_ids associations, matching the OnlyClips tab.
  const rows=[];const size=1000;
  for(let offset=0;offset<10000;offset+=size){
   const {data,error}=await supabaseClient.from('studiohub_global_clips').select('*').range(offset,offset+size-1);
   if(error)throw error;
   if(request!==eqClipRequest)return;
   for(const c of data||[]){
    const ids=[c.card_id,...(Array.isArray(c.card_ids)?c.card_ids:[])].filter(v=>v!=null).map(String);
    if(ids.includes(id))rows.push(c);
   }
   if(!data||data.length<size)break;
  }
  if(request!==eqClipRequest)return;
  eqClipRows=rows;eqClipLoadedFor=id;
 }catch(e){if(request!==eqClipRequest)return;eqClipError=e.message||String(e);console.warn('Equipment clips:',e)}
 finally{if(request===eqClipRequest){eqClipLoading=false;for(const w of eqWindows.values())if(w.mode==='videos')eqRenderWindow(w)}}
}
function eqCloseWindow(tag){const w=eqWindows.get(tag);if(!w)return;w.el.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()});w.el.remove();eqWindows.delete(tag)}
function eqCloseAll(){for(const tag of [...eqWindows.keys()])eqCloseWindow(tag)}
function eqPositionWindow(el,anchor){
 if(!anchor)return;
 const workspace=el.parentElement;
 if(!workspace)return;
 const bounds=workspace.getBoundingClientRect(), a=anchor.getBoundingClientRect();
 const width=el.offsetWidth||310, height=el.offsetHeight||290, gap=12;
 const centerX=a.left+a.width/2;
 // Place the card beside its own rating, not in a shared top-left stack.
 let x=centerX<bounds.left+bounds.width/2 ? a.right+gap : a.left-width-gap;
 if(x<bounds.left||x+width>bounds.right){
   const other=centerX<bounds.left+bounds.width/2 ? a.left-width-gap : a.right+gap;
   if(other>=bounds.left&&other+width<=bounds.right)x=other;
 }
 let y=a.top;
 x=clamp(x-bounds.left,0,Math.max(0,bounds.width-width));
 y=clamp(y-bounds.top,0,Math.max(0,bounds.height-height));
 el.style.left=x+'px';el.style.top=y+'px';
}
function eqOpenWindow(tag,anchor){if(eqWindows.has(tag)){const w=eqWindows.get(tag);w.el.style.zIndex=++eqFloatZ;eqPositionWindow(w.el,anchor);return}
 const el=document.createElement('section');el.className='eq-floating-card';el.style.zIndex=++eqFloatZ;
 const count=eqWindows.size;el.style.left=Math.max(8,Math.min(window.innerWidth-320,window.innerWidth*.18+count*42))+'px';el.style.top=Math.max(8,Math.min(window.innerHeight-440,85+count*38))+'px';
 el.innerHTML='<div class="eq-float-head"><div class="eq-float-modes"><button type="button" data-mode="images">Images</button><button type="button" data-mode="videos">Videos</button></div><div class="eq-float-spacer" title="Drag to move card"></div><button class="eq-float-arrow" type="button" data-nav="prev" aria-label="Previous media" title="Previous media">&#10094;</button><button class="eq-float-arrow" type="button" data-nav="next" aria-label="Next media" title="Next media">&#10095;</button><button class="eq-float-close" type="button" aria-label="Close card" title="Close">&#10005;</button></div><div class="eq-float-body"></div>';
 $('eqFloatingWorkspace').append(el);const w={el,tag,mode:'images',index:0};eqWindows.set(tag,w);
 eqPositionWindow(el,anchor);
 el.querySelector('.eq-float-close').onclick=()=>eqCloseWindow(tag);
 el.querySelector('[data-nav=prev]').onclick=()=>{w.index--;eqRenderWindow(w)};
 el.querySelector('[data-nav=next]').onclick=()=>{w.index++;eqRenderWindow(w)};
 el.addEventListener('pointerdown',()=>el.style.zIndex=++eqFloatZ);
 el.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{w.mode=b.dataset.mode;w.index=0;eqRenderWindow(w);if(w.mode==='videos')eqLoadClips()});
 const head=el.querySelector('.eq-float-head');let pointer=null;
 head.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.stopPropagation();pointer={id:e.pointerId,x:e.clientX,y:e.clientY,l:el.offsetLeft,t:el.offsetTop};head.setPointerCapture(e.pointerId)});
 head.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;e.stopPropagation();const bounds=el.parentElement.getBoundingClientRect();el.style.left=clamp(pointer.l+e.clientX-pointer.x,0,Math.max(0,bounds.width-el.offsetWidth))+'px';el.style.top=clamp(pointer.t+e.clientY-pointer.y,0,Math.max(0,bounds.height-el.offsetHeight))+'px'});
 head.addEventListener('pointerup',()=>pointer=null);head.addEventListener('pointercancel',()=>pointer=null);
 eqRenderWindow(w);
}
function eqRenderWindow(w){const el=w.el;el.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src')});el.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===w.mode));
 const media=eqTaggedMedia(w.tag,w.mode),body=el.querySelector('.eq-float-body');body.replaceChildren();if(!media.length){const empty=document.createElement('p');empty.style.cssText='padding:28px 8px;text-align:center;font-size:12px;opacity:.7';empty.textContent=w.mode==='videos'&&eqClipLoading?'Loading tagged clips from OnlyClips…':w.mode==='videos'&&eqClipError?'Could not load OnlyClips: '+eqClipError:'No '+w.mode+' tagged exactly “'+w.tag+'” for this model.';body.append(empty);return}
 w.index=(w.index+media.length)%media.length;const preview=document.createElement('div');preview.className='eq-float-preview';const current=media[w.index];let player;
 if(w.mode==='videos'){player=document.createElement('video');player.src=current.url;player.poster=current.poster;player.controls=true;player.autoplay=true;player.loop=true;player.muted=true;player.playsInline=true;player.preload='metadata';player.addEventListener('loadeddata',()=>player.play().catch(()=>{}),{once:true})}else{player=document.createElement('img');player.src=current.url;player.alt=w.tag+' image';player.loading='eager'}preview.append(player);body.append(preview);
 if(w.mode==='videos')player.play().catch(()=>{});
}
function render(){if(!model)return;
 $('eqName').textContent=model.title||model.name||'Untitled';
 const video=$('eqVideo'),photo=$('eqPhoto'),clip=displayMode==='media'?modelVideoUrl(model):'';
 const useVideo=displayMode==='media'&&!!clip;
 photo.hidden=useVideo;video.hidden=!useVideo;
 if(useVideo){if(video.getAttribute('src')!==clip){video.pause();video.src=clip;video.load()}video.poster=safeUrl(config.image_url||model.main_image_url)||'';video.muted=true;video.loop=true;video.autoplay=true;if(!document.getElementById('equipmentView').classList.contains('hidden'))video.play().catch(()=>{});}
 else{if(video.getAttribute('src')){video.pause();video.removeAttribute('src');video.load()}photo.src=safeUrl(config.image_url||model.main_image_url)||'';}
 if(displayMode==='media'&&!clip)$('eqStatus').textContent='No playable model video found — showing image';
 $('eqPhoto').style.transform=`translate(${config.x}%,${config.y}%) scale(${config.zoom})`;video.style.transform=photo.style.transform;
 $('eqZoom').value=config.zoom;$('eqTags').replaceChildren();$('eqLines').replaceChildren();
 skills.forEach(([name,key,color],i)=>{const p=config.labels[i]||presets[i],v=num(model[key]);
 const button=document.createElement('button');button.type='button';button.className='eq-tag'+(active===i?' active':'');button.style.cssText=`left:${p.x}%;top:${p.y}%;--eq-accent:${color}`;button.dataset.i=i;
 const heading=document.createElement('span');heading.className='eq-tag-name';heading.textContent=name;
 const percent=document.createElement('span');percent.className='eq-tag-percent';percent.textContent=v+'%';
 const track=document.createElement('span');track.className='eq-mini-track';const fill=document.createElement('span');fill.style.cssText=`width:${v}%;background:${color}`;track.append(fill);button.append(heading,percent,track);
 button.onclick=()=>{if(!editing){active=i;render();const liveAnchor=$('eqTags').querySelector(`.eq-tag[data-i="${i}"]`);eqOpenWindow(name,liveAnchor||button)}};$('eqTags').append(button);
 const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const [k,val] of Object.entries({x1:p.x,y1:p.y,x2:p.ax,y2:p.ay}))line.setAttribute(k,val);line.setAttribute('stroke',color);line.setAttribute('data-index',i);if(active===i)line.classList.add('active');$('eqLines').append(line);
 if(editing){const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',p.ax);dot.setAttribute('cy',p.ay);dot.setAttribute('r','1.25');dot.setAttribute('data-anchor',i);dot.setAttribute('fill',color);$('eqLines').append(dot)}
 });$('eqStage').classList.toggle('eq-editing',editing);
 $('eqRatings').innerHTML=`<div class="eq-summary"><strong>${num(model.rating_hotness)}%</strong></div>`;
}
function fillSelect(){const term=$('eqSearch').value.toLowerCase();$('eqSelect').replaceChildren();models.filter(m=>(m.title||m.name||'').toLowerCase().includes(term)).forEach(m=>$('eqSelect').add(new Option(m.title||m.name||'Untitled',String(m.id))));if(model)$('eqSelect').value=String(model.id)}
async function choose(id){++eqClipRequest;eqClipRows=[];eqClipLoadedFor=null;eqClipLoading=false;eqClipError="";model=models.find(m=>String(m.id)===String(id));if(!model)return;const ticket=++loading;const stage=$('eqStage');stage.classList.add('eq-initializing');$('eqSaveFeedback').textContent='';equipmentLoading=true;equipmentDirty=false;$('eqSave').disabled=true;config=defaults();active=-1;$('eqStatus').textContent='Loading equipment settings…';const {data,error}=await supabaseClient.from('studiohub_model_equipment').select('config').eq('model_id',model.id).maybeSingle();if(ticket!==loading)return;if(!error&&data?.config){const saved=data.config;config={...defaults(),...saved,labels:skills.map((_,i)=>{const old=Array.isArray(saved.labels)?saved.labels[i]:null;return old?{...presets[i],...old,...(Math.abs(Number(old.x)-previousPresets[i].x)<0.01&&Math.abs(Number(old.y)-previousPresets[i].y)<0.01?{x:presets[i].x,y:presets[i].y}:{})}:{...presets[i]}})}}equipmentLoading=false;$('eqSave').disabled=false;$('eqStatus').textContent=error?'Settings unavailable: '+error.message:'Equipment profile';render();fillSelect();$('eqLibrary').hidden=true;for(const w of eqWindows.values()){w.index=0;eqRenderWindow(w)}if([...eqWindows.values()].some(w=>w.mode==='videos'))eqLoadClips();requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket===loading)stage.classList.remove('eq-initializing')}))}
async function refresh(){if(typeof supabaseClient==='undefined'||!supabaseClient){$('eqStatus').textContent='Supabase is not connected';return}const {data,error}=await supabaseClient.from('studiohub_models').select('*').order('title');if(error){$('eqStatus').textContent=error.message;return}models=data||[];window.eqGalleryModels=models;fillSelect();if(models.length){const requested=window.eqRequestedModelId;window.eqRequestedModelId=null;await choose(requested&&models.some(m=>String(m.id)===String(requested))?requested:model&&models.some(m=>String(m.id)===String(model.id))?model.id:models[0].id);}else $('eqStatus').textContent='No models found'}
$('eqShowImages').onclick=()=>setDisplayMode('images');$('eqShowMedia').onclick=()=>setDisplayMode('media');
$('eqSearch').oninput=fillSelect;$('eqSelect').onchange=e=>choose(e.target.value);for(const [id,delta] of [['eqPrev',-1],['eqNext',1]])$(id).onclick=()=>{if(!models.length)return;const i=models.findIndex(m=>String(m.id)===String(model?.id));choose(models[(i+delta+models.length)%models.length].id)};
$('eqStagePrev').onclick=()=>$('eqPrev').click();$('eqStageNext').onclick=()=>$('eqNext').click();
$('eqZoom').oninput=e=>{config.zoom=Number(e.target.value);equipmentDirty=true;render()};
const eqStepZoom=delta=>{if(!model)return;const slider=$('eqZoom');const next=Math.min(Number(slider.max),Math.max(Number(slider.min),Math.round((Number(config.zoom)+delta)*100)/100));if(next===Number(config.zoom))return;config.zoom=next;equipmentDirty=true;render()};
$('eqZoomOut').onclick=()=>eqStepZoom(-0.05);
$('eqZoomIn').onclick=()=>eqStepZoom(0.05);$('eqEdit').onclick=()=>{editing=!editing;$('eqEdit').textContent=editing?'Finish editing':'Edit label positions';render()};$('eqReset').onclick=()=>{const img=config.image_url;config=defaults();config.image_url=img;equipmentDirty=true;render()};$('eqUseUrl').onclick=()=>{const url=safeUrl($('eqUrl').value.trim());if(!url){$('eqStatus').textContent='Enter a valid HTTP(S) image URL';return}config.image_url=url;equipmentDirty=true;render()};$('eqToggleLibrary').onclick=()=>{const lib=$('eqLibrary');lib.hidden=!lib.hidden;if(lib.hidden||!model)return;lib.replaceChildren();let assets=model.related_images_with_tags||[];if(typeof assets==='string'){try{assets=JSON.parse(assets)}catch{assets=[]}}const urls=[model.main_image_url,...(Array.isArray(assets)?assets.map(a=>typeof a==='string'?a:a?.url||a?.image_url||a?.src):[])].filter(Boolean);[...new Set(urls)].forEach(url=>{if(!safeUrl(url))return;const b=document.createElement('button'),im=document.createElement('img');im.src=url;im.loading='lazy';b.append(im);b.onclick=()=>{config.image_url=url;equipmentDirty=true;lib.hidden=true;render()};lib.append(b)})};
$('eqSave').onclick=async()=>{
 if(!model||equipmentLoading)return;
 const btn=$('eqSave'),status=$('eqStatus'),savedModelId=model.id;
 const snapshot=JSON.parse(JSON.stringify(config));
 btn.disabled=true;btn.textContent='Saving…';status.textContent='Saving equipment settings…';$('eqSaveFeedback').textContent='Saving…';
 try{
  const {data,error}=await supabaseClient.from('studiohub_model_equipment')
    .upsert({model_id:savedModelId,config:snapshot},{onConflict:'model_id'})
    .select('model_id,config').single();
  if(error)throw error;
  if(!data||String(data.model_id)!==String(savedModelId))throw new Error('Database did not confirm the saved model');
  const {data:check,error:readError}=await supabaseClient.from('studiohub_model_equipment')
    .select('config').eq('model_id',savedModelId).single();
  if(readError)throw new Error('Write completed, but verification failed: '+readError.message);
  if(JSON.stringify(check?.config)!==JSON.stringify(snapshot)){
   const equal=(a,b)=>JSON.stringify(a,Object.keys(a).sort())===JSON.stringify(b,Object.keys(b).sort());
   if(!equal(check?.config||{},snapshot))throw new Error('Saved configuration could not be verified');
  }
  equipmentDirty=false;
  status.textContent='Saved to Supabase — zoom and positions verified';$('eqSaveFeedback').textContent='✓ Saved and verified';
  if(typeof showToast==='function')showToast('Equipment settings saved');
 }catch(err){
  console.error('Model Equipment save failed',err);
  status.textContent='Save failed: '+(err?.message||String(err));$('eqSaveFeedback').textContent='Save failed — see error';
  alert('Model Equipment was not saved.\n'+(err?.message||String(err))+'\nCheck Supabase table permissions (RLS) and your connection.');
 }finally{btn.disabled=equipmentLoading;btn.textContent='Save to Supabase';}
};
const stage=$('eqStage');stage.addEventListener('pointerdown',e=>{if(e.target.closest('#eqFloatingWorkspace, .eq-floating-card, #eqFullscreenBtn, #eqGalleryToggle, #eqGalleryPanel, .eq-side-nav'))return;if(!model||e.target.closest('video'))return;const tag=e.target.closest('.eq-tag');const anchor=e.target.closest('[data-anchor]');if((tag||anchor)&&!editing)return;if(e.target.closest('button')&&!tag)return;const index=anchor?Number(anchor.dataset.anchor):tag?Number(tag.dataset.i):-1;drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:config.x,oy:config.y,index,anchor:!!anchor,p:index>=0?{...config.labels[index]}:null};stage.setPointerCapture(e.pointerId)});stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const r=stage.getBoundingClientRect(),dx=(e.clientX-drag.x)/r.width*100,dy=(e.clientY-drag.y)/r.height*100;if(drag.index>=0){const p=config.labels[drag.index];if(drag.anchor){p.ax=clamp(drag.p.ax+dx,0,100);p.ay=clamp(drag.p.ay+dy,0,100)}else{p.x=clamp(drag.p.x+dx,8,92);p.y=clamp(drag.p.y+dy,5,95)}}else{config.x=clamp(drag.ox+dx,-100,100);config.y=clamp(drag.oy+dy,-100,100)}equipmentDirty=true;render()});const end=e=>{if(drag?.id===e.pointerId)drag=null};stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
document.querySelector('.nav-item[data-target="equipmentView"]')?.addEventListener('click',refresh);
$('eqVideo').addEventListener('ended',()=>{if(displayMode==='media'){$('eqVideo').currentTime=0;$('eqVideo').play().catch(()=>{});}});
})();

;

/* Fullscreen only the equipment canvas; keep floating cards accessible. */
(()=>{
 const stage=document.getElementById('eqStage');
 const button=document.getElementById('eqFullscreenBtn');
 const workspace=document.getElementById('eqFloatingWorkspace');
 const galleryToggle=document.getElementById('eqGalleryToggle');
 const galleryPanel=document.getElementById('eqGalleryPanel');
 const galleryClose=document.getElementById('eqGalleryClose');
 const galleryLetters=document.getElementById('eqGalleryLetters');
 const galleryAvatars=document.getElementById('eqGalleryAvatars');
 let selectedLetter='All';
 function renderGallery(){
   const models=window.eqGalleryModels||[];
   const selected=document.getElementById('eqSelect')?.value;
   galleryLetters.replaceChildren();
   ['All',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach(letter=>{
     const b=document.createElement('button');b.type='button';b.textContent=letter;b.classList.toggle('selected',letter===selectedLetter);
     b.onclick=()=>{selectedLetter=letter;renderGallery()};galleryLetters.append(b);
   });
   galleryAvatars.replaceChildren();
   const matching=models.filter(m=>selectedLetter==='All'||String(m.title||m.name||'').toUpperCase().startsWith(selectedLetter));
   matching.forEach(m=>{
     const b=document.createElement('button');b.type='button';b.className='eq-gallery-model';
     const img=document.createElement('img');img.loading='lazy';img.alt=m.title||m.name||'Model';img.src=m.main_image_url||m.image_url||'';
     const name=document.createElement('span');name.textContent=m.title||m.name||'Untitled';b.append(img,name);
     b.classList.toggle('active',String(m.id)===selected);
     b.onclick=e=>{e.stopPropagation();const select=document.getElementById('eqSelect');
       if(select){if(![...select.options].some(o=>o.value===String(m.id))){document.getElementById('eqSearch').value='';document.getElementById('eqSearch').dispatchEvent(new Event('input'))}select.value=String(m.id);select.dispatchEvent(new Event('change',{bubbles:true}))}
       closeGallery();};galleryAvatars.append(b);
   });
   if(!matching.length){const empty=document.createElement('span');empty.textContent='No models under '+selectedLetter;empty.style.padding='12px';galleryAvatars.append(empty)}
 }
 function closeGallery(){galleryPanel.classList.remove('open');galleryToggle.setAttribute('aria-expanded','false')}
 galleryToggle.addEventListener('click',e=>{e.stopPropagation();const open=!galleryPanel.classList.contains('open');galleryPanel.classList.toggle('open',open);galleryToggle.setAttribute('aria-expanded',String(open));if(open)renderGallery()});
 galleryClose.addEventListener('click',e=>{e.stopPropagation();closeGallery()});
 for(const event of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel'])galleryPanel.addEventListener(event,e=>e.stopPropagation());

 if(!stage||!button)return;
 // Keep card gestures isolated from the image pan handler on the stage.
 if(workspace){for(const type of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel'])workspace.addEventListener(type,e=>e.stopPropagation());}
 function constrainCards(){if(!workspace)return;const b=workspace.getBoundingClientRect();workspace.querySelectorAll('.eq-floating-card').forEach(card=>{card.style.left=Math.max(0,Math.min(parseFloat(card.style.left)||0,Math.max(0,b.width-card.offsetWidth)))+'px';card.style.top=Math.max(0,Math.min(parseFloat(card.style.top)||0,Math.max(0,b.height-card.offsetHeight)))+'px';});}
 window.addEventListener('resize',constrainCards);
 const originalParent=workspace?.parentNode;
 const originalNext=workspace?.nextSibling;
 async function toggle(){
   try{
     if(document.fullscreenElement===stage){await document.exitFullscreen();return;}
     if(document.fullscreenElement)await document.exitFullscreen();
     if(workspace)stage.appendChild(workspace);
     await stage.requestFullscreen();
   }catch(err){
     if(workspace&&originalParent&&document.fullscreenElement!==stage)originalParent.insertBefore(workspace,originalNext);
     console.error('Equipment fullscreen failed:',err);
     alert('Fullscreen was blocked. Try opening this page in a normal browser tab.');
   }
 }
 button.addEventListener('click',toggle);
 document.addEventListener('fullscreenchange',()=>{
   const active=document.fullscreenElement===stage;
   button.textContent=active?'⤢ Exit Fullscreen':'⛶ Fullscreen';
   button.setAttribute('aria-label',active?'Exit fullscreen equipment view':'Enter fullscreen equipment view');
   if(!active)closeGallery();
   if(!active&&workspace&&originalParent)originalParent.insertBefore(workspace,originalNext);
   requestAnimationFrame(constrainCards);
 });
})();
