
(()=>{
const $=id=>document.getElementById(id), S={id:null,segments:[],saved:[],selected:null,playing:false,index:-1,token:0,active:0,ready:false,drag:null,created:null,transitioning:false};
const v=()=>[$('compPlayerA'),$('compPlayerB')], db=()=>typeof supabaseClient!=='undefined'?supabaseClient:null;
const fmt=t=>{t=Math.max(0,Number(t)||0);return `${String(Math.floor(t/3600)).padStart(2,'0')}:${String(Math.floor(t/60)%60).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`};
const timeFmt=t=>{t=Math.max(0,Number(t)||0);const h=Math.floor(t/3600),m=Math.floor(t/60)%60,sec=Math.floor(t%60),ms=Math.round((t-Math.floor(t))*1000);const base=(h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');return base+(ms?'.'+String(ms).padStart(3,'0'):'')};
const timeParse=value=>{const raw=String(value??'').trim();if(!/^(?:\d+:){0,2}\d+(?:\.\d{1,3})?$/.test(raw))return NaN;const parts=raw.split(':').map(Number);if(parts.length===3&&(parts[1]>=60||parts[2]>=60)||parts.length===2&&parts[1]>=60)return NaN;return parts.reduce((acc,n)=>acc*60+n,0)};
const total=()=>S.segments.reduce((a,x)=>a+Math.max(0,x.end-x.start),0);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=x=>$('compStatus').textContent=x;
const compThumb=c=>c?.thumbnail_url||c?.thumbnail||c?.poster_url||c?.poster||c?.image_url||c?.cover_url||c?.cards?.main_image_url||'';
const compFallback='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 55 42"%3E%3Crect width="55" height="42" fill="%23232d3a"/%3E%3Cpath d="M23 13L36 21L23 29Z" fill="%237fe826"/%3E%3C/svg%3E';
function stop(){S.token++;S.transitioning=false;S.playing=false;S.index=-1;v().forEach(x=>{x.pause();x.removeAttribute('src');x.load();x.classList.remove('active')});$('compPlayBtn').textContent='▶ Play'}
window.compOpen=async()=>{$('compPanel').classList.remove('comp-dashboard-player');$('compPanel').style.display='block';await compLoad();compRenderLibrary();compRender();};
window.compClose=()=>{stop();$('compSource').pause();$('compPanel').style.display='none';$('compPanel').classList.remove('comp-dashboard-player');compRenderDashboard()};
window.compNew=()=>{stop();S.id=null;S.created=null;S.segments=[];['compName','compDesc','compCover'].forEach(id=>$(id).value='');compRender();status('New compilation')};
// OnlyClips uses actual video frames for its thumbnails, not image URLs.
let compThumbObserver=null;
function compPrepareVideoThumbs(){
 if(compThumbObserver)compThumbObserver.disconnect();
 const root=$('compLibrary');
 compThumbObserver=new IntersectionObserver(entries=>{for(const entry of entries){
  const video=entry.target;if(!entry.isIntersecting)continue;
  compThumbObserver.unobserve(video);
  video.preload='metadata';video.src=video.dataset.src;
  const showFrame=()=>{if(video.readyState>=1&&Number.isFinite(video.duration)&&video.duration>0){try{video.currentTime=Math.min(0.15,video.duration/3)}catch(e){}}};
  video.addEventListener('loadedmetadata',showFrame,{once:true});
  video.addEventListener('loadeddata',()=>{video.style.opacity='1';video.parentElement.querySelector('.compThumbFallback')?.remove();video.pause()},{once:true});
  video.addEventListener('error',()=>{video.removeAttribute('src');video.load()},{once:true});
 }},{root,rootMargin:'100px 0px',threshold:0.01});
 root.querySelectorAll('video.compThumbVideo').forEach(el=>compThumbObserver.observe(el));
}
const compTagTokens=c=>{const raw=c?.tags??c?.clip_tags??c?.tag_names??[];return (Array.isArray(raw)?raw:String(raw||'').split(',')).flatMap(x=>String(x||'').split(',')).map(x=>x.trim()).filter(Boolean)};
function compRefreshTags(clips){
 const select=$('compTagFilter');if(!select)return;
 const current=select.value;
 const names=[...new Map(clips.flatMap(compTagTokens).map(t=>[t.toLowerCase(),t])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
 select.replaceChildren(new Option('All Clip Tags',''),...names.map(([key,name])=>new Option(name,key)));
 select.value=names.some(([key])=>key===current)?current:'';
}
window.compRenderLibrary=()=>{
 const q=$('compSearch').value.toLowerCase();const clips=(typeof DF!=='undefined'?DF.libClips:[])||[];
 compRefreshTags(clips);
 const tag=$('compTagFilter')?.value||'';
 if(compThumbObserver)compThumbObserver.disconnect();
 $('compLibrary').querySelectorAll('video').forEach(el=>{el.pause();el.removeAttribute('src');el.load()});
 $('compLibrary').innerHTML=clips.filter(c=>((c.title||'').toLowerCase().includes(q)||(c.cards?.title||'').toLowerCase().includes(q))&&(!tag||compTagTokens(c).some(t=>t.toLowerCase()===tag))).map(c=>{
  const url=typeof c.url==='string'?c.url:'';
  const image=compThumb(c);
  return `<div class="compItem"><div class="compThumbBox"><div class="compThumbFallback"><img src="${esc(image||compFallback)}" onerror="this.onerror=null;this.src='${compFallback}'"></div>${url?`<video class="compThumbVideo" data-src="${esc(url)}" muted playsinline preload="none" aria-hidden="true"></video>`:''}</div><div class="grow">${esc(c.title||'Untitled')}</div><button data-clip="${esc(c.id)}">Select</button></div>`;
 }).join('')||'No videos loaded. Open Dreamflow library first.';
 compPrepareVideoThumbs();
};
$('compLibrary').onclick=e=>{const b=e.target.closest('[data-clip]');if(!b)return;const c=DF.libClips.find(x=>String(x.id)===b.dataset.clip);if(!c)return;S.selected={clipId:c.id,title:c.title||'Untitled',url:c.url,thumb:compThumb(c)};const src=$('compSource');src.pause();src.src=c.url;src.load();src.onloadedmetadata=()=>{const d=Number.isFinite(src.duration)?src.duration:0;$('compStart').value=timeFmt(0);$('compEnd').value=timeFmt(d);for(const id of ['compStartRange','compEndRange'])$(id).max=d; $('compStartRange').value=0;$('compEndRange').value=d};status('Selected '+S.selected.title)};
for(const side of ['Start','End']){
 const field=$('comp'+side),range=$('comp'+side+'Range');
 field.addEventListener('change',()=>{const seconds=timeParse(field.value),max=Number(range.max)||0;if(!Number.isFinite(seconds)||seconds<0||seconds>max){field.value=timeFmt(Number(range.value));status('Enter a valid timestamp (MM:SS or HH:MM:SS)');return}range.value=seconds;field.value=timeFmt(seconds)});
 range.addEventListener('input',()=>{field.value=timeFmt(Number(range.value))});
};
window.compPreview=async()=>{const x=$('compSource'),a=timeParse($('compStart').value),b=timeParse($('compEnd').value);if(!(b>a))return status('End must be after start');x.currentTime=a;try{await x.play()}catch(e){status(e.message)};x.ontimeupdate=()=>{if(x.currentTime>=b-.04){x.pause();x.ontimeupdate=null}}};
window.compAdd=()=>{if(!S.selected)return status('Select a video first');const a=timeParse($('compStart').value),b=timeParse($('compEnd').value),d=$('compSource').duration;if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||(Number.isFinite(d)&&b>d+.01))return status('Invalid start/end timestamps');S.segments.push({...S.selected,start:a,end:b});compRender();status('Segment added')};
function compRender(){const t=total();$('compTotal').textContent=`(${S.segments.length} segments · ${fmt(t)})`;$('compProgress').max=Math.max(t,.001);$('compTimeline').innerHTML=S.segments.map((s,i)=>`<div class="compItem" draggable="true" data-row="${i}"><img src="${esc(s.thumb||compFallback)}" onerror="this.onerror=null;this.src='${compFallback}'"><div class="grow"><b>${i+1}. ${esc(s.title)}</b><div><input data-edit="start" data-i="${i}" type="text" inputmode="decimal" value="${timeFmt(s.start)}"> → <input data-edit="end" data-i="${i}" type="text" inputmode="decimal" value="${timeFmt(s.end)}"></div><small>${fmt(s.end-s.start)}</small></div><div><button data-act="up" data-i="${i}">↑</button><button data-act="down" data-i="${i}">↓</button><button data-act="preview" data-i="${i}">▶</button><button data-act="remove" data-i="${i}">✕</button></div></div>`).join('')||'<p>No segments yet. Select a clip and add a segment.</p>';$('compPlaylist').innerHTML=S.segments.map((s,i)=>`<div class="compItem"><button data-jump="${i}">${i+1}. ${esc(s.title)} (${fmt(s.end-s.start)})</button></div>`).join('');updateClock()}
window.compRender=compRender;
$('compTimeline').onchange=e=>{const a=e.target.dataset.edit;if(!a)return;const i=+e.target.dataset.i,x=S.segments[i],n=timeParse(e.target.value);if(!Number.isFinite(n)||n<0||(a==='start'&&n>=x.end)||(a==='end'&&n<=x.start)){e.target.value=timeFmt(x[a]);return}x[a]=n;stop();compRender()};
$('compTimeline').onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const i=+b.dataset.i,a=b.dataset.act;if(a==='preview'){compJump(i,true);return}if(a==='remove')S.segments.splice(i,1);else{const j=i+(a==='up'?-1:1);if(j<0||j>=S.segments.length)return;[S.segments[i],S.segments[j]]=[S.segments[j],S.segments[i]]}stop();compRender()};
$('compTimeline').ondragstart=e=>{S.drag=+e.target.closest('[data-row]')?.dataset.row};$('compTimeline').ondragover=e=>e.preventDefault();$('compTimeline').ondrop=e=>{e.preventDefault();const row=e.target.closest('[data-row]');if(!row||S.drag===null)return;const x=S.segments.splice(S.drag,1)[0];S.segments.splice(+row.dataset.row,0,x);S.drag=null;stop();compRender()};
function updateClock(){const x=v()[S.active],elapsed=S.index<0?0:S.segments.slice(0,S.index).reduce((a,s)=>a+s.end-s.start,0)+Math.max(0,Math.min(S.segments[S.index].end-S.segments[S.index].start,x.currentTime-S.segments[S.index].start));$('compProgress').value=elapsed;$('compClock').textContent=fmt(elapsed)+' / '+fmt(total());$('compCurrent').textContent=S.index<0?'':`${S.index+1} / ${S.segments.length}`}
async function seekReady(video,time,token){
 if(token!==S.token)return false;
 const wait=(success,fail,timeout=12000)=>new Promise((resolve,reject)=>{
  if(token!==S.token)return resolve(false);
  let timer;const clean=()=>{clearTimeout(timer);video.removeEventListener(success,ok);video.removeEventListener('error',bad)};
  const ok=()=>{clean();resolve(token===S.token)};
  const bad=()=>{clean();reject(Error('Video failed to load'))};
  video.addEventListener(success,ok);video.addEventListener('error',bad);
  timer=setTimeout(()=>{clean();reject(Error('Video loading timed out'))},timeout);
 });
 if(video.readyState<1){if(!await wait('loadedmetadata'))return false}
 if(token!==S.token)return false;
 const duration=video.duration;
 const target=Number.isFinite(duration)?Math.min(Math.max(0,time),Math.max(0,duration-.01)):Math.max(0,time);
 if(Math.abs(video.currentTime-target)>.03){
  video.currentTime=target;
  if(video.seeking){if(!await wait('seeked'))return false}
 }
 return token===S.token;
}
async function prepare(i,slot,token){
 const s=S.segments[i],x=v()[slot];if(!s)return false;
 x.pause();x.removeAttribute('src');x.load();x.preload='auto';x.src=s.url;x.load();
 try{return await seekReady(x,s.start,token)}catch(e){if(token===S.token)status('Cannot load segment '+(i+1)+': '+e.message);return false}
}
async function switchTo(i,at=null,autoplay=true){
 if(i<0||i>=S.segments.length)return;
 const token=++S.token;
 S.transitioning=true;
 const old=v()[S.active],slot=1-S.active,x=v()[slot];
 const previousPlaying=S.playing;
 S.playing=!!autoplay;
 // Keep the old frame visible while the incoming segment is being prepared.
 old.pause();
 try{
  const ok=await prepare(i,slot,token);
  if(!ok||token!==S.token)return;
  if(at!==null){const seekOk=await seekReady(x,at,token);if(!seekOk||token!==S.token)return}
  S.active=slot;S.index=i;
  x.muted=old.muted;x.volume=+$('compVolume').value;
  old.classList.remove('active');x.classList.add('active');
  updateClock();
  if(autoplay){try{await x.play()}catch(e){if(token===S.token){status('Playback blocked: '+e.message);S.playing=false}}}
  if(token!==S.token)return;
  old.pause();old.removeAttribute('src');old.load();
  $('compPlayBtn').textContent=S.playing?'⏸ Pause':'▶ Play';
 }catch(e){if(token===S.token){S.playing=false;status('Segment '+(i+1)+' could not play: '+e.message)}}
 finally{if(token===S.token)S.transitioning=false}
}
function compAdvance(){
 if(S.transitioning||S.index<0||!S.playing)return;
 const next=S.index+1;
 if(next<S.segments.length)switchTo(next,null,true);
 else if($('compLoop').checked)switchTo(0,null,true);
 else{S.playing=false;v()[S.active].pause();$('compPlayBtn').textContent='▶ Play';updateClock()}
}
window.compPlay=()=>{if(!S.segments.length)return status('Add segments first');switchTo(0)};
window.compToggle=()=>{
 if(S.transitioning)return;
 if(S.index<0)return compPlay();
 const x=v()[S.active];
 if(S.playing){S.playing=false;x.pause()}else{
  if(x.currentTime>=S.segments[S.index].end-.05)return compAdvanceFromEnd();
  S.playing=true;x.play().catch(e=>{S.playing=false;status(e.message);$('compPlayBtn').textContent='▶ Play'});
 }
 $('compPlayBtn').textContent=S.playing?'⏸ Pause':'▶ Play';
};
function compAdvanceFromEnd(){const i=S.index+1;if(i<S.segments.length)switchTo(i,null,true);else switchTo(0,null,true)}
window.compSkip=d=>{if(S.index<0)return compPlay();const i=S.index+d;if(i>=S.segments.length){if($('compLoop').checked)return switchTo(0,null,S.playing);S.playing=false;v()[S.active].pause();$('compPlayBtn').textContent='▶ Play';return}switchTo(Math.max(0,i),null,S.playing)};
window.compJump=(i,force=false)=>switchTo(i,null,force||S.playing);
$('compPlaylist').onclick=e=>{const b=e.target.closest('[data-jump]');if(b)compJump(+b.dataset.jump,true)};
$('compProgress').onchange=e=>{
 if(!S.segments.length)return;
 let t=Math.max(0,Math.min(total(),+e.target.value)),i=0;
 while(i<S.segments.length-1&&t>=S.segments[i].end-S.segments[i].start){t-=S.segments[i].end-S.segments[i].start;i++}
 const s=S.segments[i];switchTo(i,Math.min(s.end-.001,s.start+t),S.playing);
};
for(const x of v()){
 x.ontimeupdate=()=>{
  if(x!==v()[S.active]||S.index<0||S.transitioning)return;
  updateClock();
  if(S.playing&&!x.seeking&&x.currentTime>=S.segments[S.index].end-.035)compAdvance();
 };
 x.onended=()=>{if(x===v()[S.active]&&!S.transitioning)compAdvance()};
 x.onerror=()=>{if(x===v()[S.active]&&!S.transitioning)status('Video error. Try Next Segment or seek again.')};
}
window.compMute=()=>{const mute=!v()[S.active].muted;v().forEach(x=>x.muted=mute);$('compMuteBtn').textContent=mute?'🔇 Unmute':'🔊 Mute'};
$('compVolume').oninput=e=>v().forEach(x=>x.volume=+e.target.value);
async function compLoad(){const client=db();if(!client)return status('Supabase unavailable');const {data,error}=await client.from('studiohub_compilations').select('*').order('created_at',{ascending:false});if(error){status('Create the studiohub_compilations table using the included SQL setup file. '+error.message);return}S.saved=data||[];compRenderSaved();compRenderDashboard()}
// Auto covers follow the FIRST segment in the saved playback order.
// Older versions stored an auto-generated first-segment thumbnail in cover_url.
function compIsAutomaticCover(x){
 const cover=String(x?.cover_url||'').trim();
 return !cover || (x.segments||[]).some(s=>s.thumb&&s.thumb===cover);
}
function compFirstCover(x){
 const first=x.segments?.[0];
 const clip=(typeof DF!=='undefined'&&Array.isArray(DF.libClips))?DF.libClips.find(c=>String(c.id)===String(first?.clipId)):null;
 return {image:compThumb(clip)||first?.thumb||'',url:clip?.url||first?.url||'',start:Math.max(0,Number(first?.start)||0)};
}
let compSavedCoverObserver=null;
function compPrepareSavedCovers(){
 if(compSavedCoverObserver)compSavedCoverObserver.disconnect();
 const root=$('compSaved');
 compSavedCoverObserver=new IntersectionObserver(entries=>{for(const entry of entries){
  if(!entry.isIntersecting)continue;
  const video=entry.target;compSavedCoverObserver.unobserve(video);
  video.preload='metadata';video.src=video.dataset.src;
  video.addEventListener('loadedmetadata',()=>{
   if(Number.isFinite(video.duration)&&video.duration>0){try{video.currentTime=Math.min(.15,video.duration/3)}catch(e){}}
  },{once:true});
  video.addEventListener('loadeddata',()=>{video.style.opacity='1';video.pause()},{once:true});
  video.addEventListener('error',()=>{video.removeAttribute('src');video.load()},{once:true});
 }},{root,rootMargin:'100px 0px',threshold:.01});
 root.querySelectorAll('video.compSavedCoverVideo').forEach(el=>compSavedCoverObserver.observe(el));
}
window.compRenderSaved=()=>{
 const root=$('compSaved'),q=$('compSavedSearch').value.toLowerCase();
 if(compSavedCoverObserver)compSavedCoverObserver.disconnect();
 root.querySelectorAll('video.compSavedCoverVideo').forEach(el=>{el.pause();el.removeAttribute('src');el.load()});
 root.innerHTML=S.saved.filter(x=>x.name.toLowerCase().includes(q)).map(x=>{
  const auto=compIsAutomaticCover(x),first=compFirstCover(x);
  const image=auto?first.image:x.cover_url;
  const video=auto?first.url:'';
  return `<div class="compItem"><div class="compSavedCover"><img src="${esc(image||compFallback)}" onerror="this.onerror=null;this.src='${compFallback}'">${video?`<video class="compSavedCoverVideo" data-src="${esc(video)}" muted playsinline preload="none" aria-hidden="true"></video>`:''}</div><div class="grow"><b>${esc(x.name)}</b><div>${x.segments?.length||0} segments · ${fmt(x.total_duration)} · ${new Date(x.created_at).toLocaleDateString()}</div><button data-id="${x.id}" data-action="play">Play</button><button data-id="${x.id}" data-action="edit">Edit</button><button data-id="${x.id}" data-action="duplicate">Duplicate</button><button data-id="${x.id}" data-action="rename">Rename</button><button data-id="${x.id}" data-action="delete">Delete</button></div></div>`;
 }).join('')||'No saved compilations';
 compPrepareSavedCovers();
};
let compDashObserver=null;
window.compCloseDashboardMenu=function(){const menu=$('dfCompilationDashboard'),btn=$('dfCompMenuToggle');if(menu)menu.hidden=true;if(btn)btn.setAttribute('aria-expanded','false')};
window.compToggleDashboardMenu=function(e){if(e)e.stopPropagation();const menu=$('dfCompilationDashboard'),btn=$('dfCompMenuToggle');if(!menu)return;menu.hidden=!menu.hidden;btn.setAttribute('aria-expanded',String(!menu.hidden));if(!menu.hidden){compLoad();$('dfCompilationSearch')?.focus()}};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.dfcdToolbarAnchor'))compCloseDashboardMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')compCloseDashboardMenu()});
window.compRenderDashboard=function(){
 const root=$('dfCompilationCards');if(!root)return;
 const q=($('dfCompilationSearch')?.value||'').trim().toLowerCase();
 if(compDashObserver)compDashObserver.disconnect();
 root.querySelectorAll('video').forEach(el=>{el.pause();el.removeAttribute('src');el.load()});
 const rows=S.saved.filter(x=>String(x.name||'').toLowerCase().includes(q));
 root.innerHTML=rows.map(x=>{const first=compFirstCover(x),auto=compIsAutomaticCover(x),cover=auto?first.image:x.cover_url,url=auto?first.url:'',start=first.start;
 return `<div class="dfcdCard" data-comp-id="${esc(x.id)}" role="button" tabindex="0"><div class="dfcdCover"><img src="${esc(cover||compFallback)}" onerror="this.onerror=null;this.src='${compFallback}'">${url?`<video muted playsinline preload="none" data-src="${esc(url)}" data-start="${start}" poster="${esc(cover||'')}"></video>`:''}</div><div class="dfcdInfo"><b>${esc(x.name)}</b><small>${(x.segments||[]).length} segments · ${fmt(x.total_duration)}</small><button type="button">▶ Play here</button></div></div>`}).join('')||'<div class="dfcdEmpty">No saved compilations found.</div>';
 // Use the first clip's actual video frame, including for clips without stored image URLs.
 // Start loading immediately when the dropdown opens; the list is small and only one
 // metadata/seek operation is active at a time to avoid decoding every clip at once.
 const videos=[...root.querySelectorAll('video[data-src]')];
 let cursor=0;
 function nextCover(){
  if(cursor>=videos.length)return;
  const video=videos[cursor++];
  if(!video.isConnected)return nextCover();
  let done=false;
  const finish=()=>{if(done)return;done=true;clearTimeout(timer);video.pause();nextCover()};
  const timer=setTimeout(finish,6500);
  video.addEventListener('loadedmetadata',()=>{
   const duration=video.duration;
   const requested=Number(video.dataset.start)||0;
   const target=Number.isFinite(duration)&&duration>0?Math.min(Math.max(0,requested+.08),Math.max(0,duration-.05)):Math.max(0,requested+.08);
   try{video.currentTime=target}catch(e){finish()}
  },{once:true});
  video.addEventListener('seeked',()=>{video.style.opacity='1';finish()},{once:true});
  video.addEventListener('loadeddata',()=>{if(!video.seeking){video.style.opacity='1';finish()}},{once:true});
  video.addEventListener('error',finish,{once:true});
  video.preload='auto';video.src=video.dataset.src;video.load();
 }
 nextCover();
};
// Dashboard playback is a self-contained video card on the Dreamflow canvas.
// The full compilation editor retains the segment navigation and editing controls.
const dashboardPlayerCleanups=new Set();
window.dfCloseAllCompilationPlayers=function(){
 for(const close of [...dashboardPlayerCleanups])close();
 const grid=$('dfCompilationPlayerGrid');if(grid)grid.replaceChildren();
};
function compCreateCanvasPlayer(item){
 const segments=(item.segments||[]).filter(s=>s.url&&Number(s.end)>Number(s.start));
 if(!segments.length)return status('This compilation has no playable segments');
 const grid=$('dfCompilationPlayerGrid');
 const node=document.createElement('div');node.className='df-comp-video-node';
 const durations=segments.map(s=>s.end-s.start),length=durations.reduce((a,b)=>a+b,0);
 node.innerHTML=`<div class="df-comp-video-head"><span>▶ ${esc(item.name)}</span><button type="button" class="df-comp-video-close" title="Remove player">✕</button></div><div class="df-comp-video-frame"><video playsinline preload="auto"></video><div class="df-comp-video-spinner">Loading…</div></div><div class="df-comp-video-controls"><button type="button" class="df-comp-video-toggle" aria-label="Play or pause">⏸</button><input type="range" class="df-comp-video-progress" min="0" max="${length}" value="0" step="0.01" aria-label="Compilation progress"><span class="df-comp-video-time">00:00 / ${fmt(length)}</span><button type="button" class="df-comp-video-sound" title="Mute">🔊</button><button type="button" class="df-comp-video-full" title="Fullscreen">⛶</button><button type="button" class="df-comp-video-loop" title="Loop entire compilation: off" aria-label="Loop entire compilation" aria-pressed="false">↻</button></div>`;
 grid.appendChild(node);
 const video=node.querySelector('video'),spinner=node.querySelector('.df-comp-video-spinner'),progress=node.querySelector('.df-comp-video-progress'),clock=node.querySelector('.df-comp-video-time'),toggle=node.querySelector('.df-comp-video-toggle'),sound=node.querySelector('.df-comp-video-sound');
 let index=0, generation=0, playing=true, seeking=false,closed=false, transitioning=false,looping=false;
 const elapsed=()=>durations.slice(0,index).reduce((a,b)=>a+b,0)+Math.max(0,Math.min(durations[index],video.currentTime-segments[index].start));
 const update=()=>{const t=elapsed();if(!seeking)progress.value=t;clock.textContent=fmt(t)+' / '+fmt(length);toggle.textContent=playing?'⏸':'▶'};
 const cleanup=()=>{if(closed)return;closed=true;generation++;video.pause();video.removeAttribute('src');video.load();node.remove();dashboardPlayerCleanups.delete(cleanup)};
 dashboardPlayerCleanups.add(cleanup);
 async function go(i,offset=0,autoplay=true){
  if(closed||i>=segments.length)return;
  const gen=++generation;index=i;playing=autoplay;transitioning=true;spinner.textContent='Loading…';spinner.style.display='flex';
  video.pause();video.removeAttribute('src');video.load();video.src=segments[i].url;video.load();
  const target=segments[i].start+offset;
  try{
   if(video.readyState<1)await new Promise((resolve,reject)=>{const done=()=>{clearTimeout(timer);video.removeEventListener('loadedmetadata',done);video.removeEventListener('error',fail);resolve()};const fail=()=>{clearTimeout(timer);video.removeEventListener('loadedmetadata',done);video.removeEventListener('error',fail);reject(Error('Cannot load video'))};const timer=setTimeout(fail,15000);video.addEventListener('loadedmetadata',done);video.addEventListener('error',fail)});
   if(closed||gen!==generation)return;
   video.currentTime=Math.min(target,Number.isFinite(video.duration)?Math.max(0,video.duration-.005):target);
   if(video.seeking)await new Promise(resolve=>{const done=()=>{clearTimeout(timer);video.removeEventListener('seeked',done);resolve()};const timer=setTimeout(done,12000);video.addEventListener('seeked',done)});
   if(closed||gen!==generation)return;
   spinner.style.display='none';transitioning=false;update();if(autoplay)await video.play();
  }catch(e){if(!closed&&gen===generation){spinner.textContent='Video could not load';transitioning=false;playing=false;update()}}
 }
 video.addEventListener('timeupdate',()=>{if(closed)return;update();if(!transitioning&&!video.seeking&&video.currentTime>=segments[index].end-.035&&playing){if(index+1<segments.length)go(index+1);else finish()}});
 video.addEventListener('ended',()=>{if(closed||transitioning||!playing)return;if(index+1<segments.length)go(index+1);else finish()});
 function finish(){if(looping&&!closed){go(0,0,true);return}playing=false;video.pause();progress.value=length;clock.textContent=fmt(length)+' / '+fmt(length);toggle.textContent='▶'}
 toggle.onclick=()=>{if(!playing&&index===segments.length-1&&video.currentTime>=segments[index].end-.05)return go(0);playing=!playing;if(playing)video.play().catch(()=>{playing=false;update()});else video.pause();update()};
 video.onclick=toggle.onclick;
 progress.addEventListener('input',()=>{seeking=true;clock.textContent=fmt(+progress.value)+' / '+fmt(length)});
 progress.addEventListener('change',()=>{let t=Math.max(0,Math.min(length,+progress.value)),i=0;while(i<durations.length-1&&t>=durations[i]){t-=durations[i];i++}seeking=false;go(i,Math.min(t,Math.max(0,durations[i]-.01)),playing)});
 sound.onclick=()=>{video.muted=!video.muted;sound.textContent=video.muted?'🔇':'🔊'};
 node.querySelector('.df-comp-video-full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else node.requestFullscreen?.()};
 const loopButton=node.querySelector('.df-comp-video-loop');
 loopButton.onclick=()=>{looping=!looping;loopButton.classList.toggle('active',looping);loopButton.setAttribute('aria-pressed',String(looping));loopButton.title='Loop entire compilation: '+(looping?'on':'off')};
 node.querySelector('.df-comp-video-close').onclick=cleanup;
 // Grid-managed cards: no shared drag or playback state.
 node.addEventListener('pointerdown',e=>e.stopPropagation());
 go(0);
}
window.compPlayFromDashboard=async function(id){
 let item=S.saved.find(x=>String(x.id)===String(id));
 if(!item){await compLoad();item=S.saved.find(x=>String(x.id)===String(id))}
 if(!item)return;
 compCloseDashboardMenu();
 compCreateCanvasPlayer(item);
};
$('dfCompilationCards').addEventListener('click',e=>{const card=e.target.closest('[data-comp-id]');if(card)compPlayFromDashboard(card.dataset.compId)});
$('dfCompilationCards').addEventListener('keydown',e=>{if(e.key==='Enter'){const card=e.target.closest('[data-comp-id]');if(card)compPlayFromDashboard(card.dataset.compId)}});
// Fetch saved compilations when Dreamflow becomes visible, including after page navigation.
const dashView=$('dreamflowView');if(dashView&&'MutationObserver' in window){new MutationObserver(()=>{if(dashView.classList.contains('block')&&$('compPanel').style.display!=='block')compLoad()}).observe(dashView,{attributes:true,attributeFilter:['class']})}
function loadItem(x){stop();S.id=x.id;S.created=x.created_at;S.segments=structuredClone(x.segments||[]);$('compName').value=x.name;$('compDesc').value=x.description||'';$('compCover').value=compIsAutomaticCover(x)?'':(x.cover_url||'');compRender()}
$('compSaved').onclick=async e=>{const b=e.target.closest('[data-action]');if(!b)return;const x=S.saved.find(z=>String(z.id)===b.dataset.id),a=b.dataset.action;if(!x)return;if(a==='delete'){if(!confirm('Permanently delete compilation? Original videos will remain untouched.'))return;const {error}=await db().from('studiohub_compilations').delete().eq('id',x.id);if(error)return status(error.message);await compLoad();return}if(a==='duplicate'){loadItem(x);S.id=null;S.created=null;$('compName').value=x.name+' (Copy)';await compSave();return}if(a==='rename'){const n=prompt('Compilation name',x.name);if(!n?.trim())return;const {error}=await db().from('studiohub_compilations').update({name:n.trim(),updated_at:new Date().toISOString()}).eq('id',x.id);if(error)return status(error.message);await compLoad();return}loadItem(x);if(a==='play')compPlay()};
window.compSave=async()=>{const name=$('compName').value.trim();if(!name||!S.segments.length)return status('Enter a name and add at least one segment');const row={name,description:$('compDesc').value,cover_url:$('compCover').value.trim()||null,segments:S.segments,total_duration:total(),updated_at:new Date().toISOString()};const client=db();if(!client)return status('Supabase unavailable');let r=S.id?await client.from('studiohub_compilations').update(row).eq('id',S.id).select().single():await client.from('studiohub_compilations').insert(row).select().single();if(r.error)return status('Save failed: '+r.error.message);S.id=r.data.id;status('Saved to Supabase');await compLoad()};
})();

;

(function(){
  'use strict';
  const getWrap=()=>document.getElementById('dfCanvasWrap');
  const getButton=()=>document.getElementById('dfWorkspaceFullscreenBtn');
  function syncFullscreenButton(){
    const active=document.fullscreenElement===getWrap() || document.webkitFullscreenElement===getWrap();
    const button=getButton(), label=document.getElementById('dfWorkspaceFullscreenLabel');
    if(!button)return;
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',active?'Exit Fullscreen':'Fullscreen Workspace');
    button.title=active?'Exit Fullscreen (Esc)':'Fullscreen Workspace';
    if(label)label.textContent=active?'Exit Fullscreen':'Fullscreen Workspace';
    // Fullscreen changes layout size, but do not alter player DOM, transforms or playback.
  }
  window.dfToggleWorkspaceFullscreen=async function(){
    const wrap=getWrap();if(!wrap)return;
    try{
      if(document.fullscreenElement===wrap || document.webkitFullscreenElement===wrap){
        if(document.exitFullscreen)await document.exitFullscreen();
        else if(document.webkitExitFullscreen)await document.webkitExitFullscreen();
      }else if(document.fullscreenElement || document.webkitFullscreenElement){
        // Another element is fullscreen: exit first, then enter workspace fullscreen.
        if(document.exitFullscreen)await document.exitFullscreen();
        if(wrap.requestFullscreen)await wrap.requestFullscreen();
        else if(wrap.webkitRequestFullscreen)await wrap.webkitRequestFullscreen();
      }else if(wrap.requestFullscreen)await wrap.requestFullscreen();
      else if(wrap.webkitRequestFullscreen)await wrap.webkitRequestFullscreen();
      else throw new Error('Fullscreen API is not supported in this browser.');
    }catch(err){
      console.warn('Dreamflow fullscreen failed:',err);
      if(typeof showToast==='function')showToast('Fullscreen could not start. Check browser permissions.');
    }finally{syncFullscreenButton();}
  };
  document.addEventListener('fullscreenchange',syncFullscreenButton);
  document.addEventListener('webkitfullscreenchange',syncFullscreenButton);
})();
