
/* REEL: only one video element is ever mounted; media is released on navigation. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const state={rows:[],index:0,mode:'random',tag:'',active:false,busy:false,muted:true,epoch:0,offset:0,more:true,seen:new Set()};
const visible=()=>state.active&&!$('reelView').classList.contains('hidden');
const clean=()=>{const slot=$('reelVideoSlot');if(!slot)return;slot.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();v.remove()});};
const status=t=>{$('reelStatus').textContent=t;$('reelStatus').style.display=t?'block':'none'};
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tokens=x=>(Array.isArray(x)?x:String(x||'').split(',')).map(t=>String(t).trim()).filter(Boolean);
const urlOf=r=>r.video_url||r.url||r.media_url||r.file_url||r.src||'';
function category(){return (typeof clipCategories!=='undefined'?clipCategories:[]).find(c=>String(c.name).toLowerCase()==='reel');}
function refreshTags(){
 const sel=$('reelTag'),old=sel.value;
 const tags=[...new Set(state.rows.flatMap(r=>tokens(r.tags)))].sort((a,b)=>a.localeCompare(b));
 sel.innerHTML='<option value="">Choose tag</option>'+tags.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join('');
 sel.value=tags.includes(old)?old:'';
}
async function fetchBatch(){
 if(state.busy||!state.more)return;
 const cat=category();if(!cat){status('Create a clip category named "Reel" first.');return;}
 state.busy=true;const epoch=state.epoch;
 try{
  let q=supabaseClient.from('studiohub_global_clips').select('*').or(`category_id.eq.${cat.id},category_ids.cs.{${cat.id}}`).order('created_at',{ascending:false}).range(state.offset,state.offset+99);
  const {data,error}=await q;if(error)throw error;
  if(epoch!==state.epoch)return;
  state.offset+=(data||[]).length;state.more=(data||[]).length===100;
  const incoming=(data||[]).filter(r=>urlOf(r)&&!state.seen.has(String(r.id)));
  incoming.forEach(r=>state.seen.add(String(r.id)));
  if(state.mode==='random'){for(let i=incoming.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[incoming[i],incoming[j]]=[incoming[j],incoming[i]];}}
  state.rows.push(...incoming);refreshTags();
 }catch(e){if(epoch===state.epoch)status('Could not load reels: '+e.message);}
 finally{if(epoch===state.epoch)state.busy=false;}
}
function currentList(){return state.mode==='tag'&&state.tag?state.rows.filter(r=>tokens(r.tags).some(t=>t.toLowerCase()===state.tag.toLowerCase())):state.mode==='tag'?[]:state.rows;}
function render(){
 clean();if(!visible())return;
 const list=currentList(),r=list[state.index];
 $('reelCount').textContent=list.length?`${state.index+1} / ${list.length}${state.more?'+':''}`:'';
 $('reelPrev').disabled=state.index===0;
 $('reelNext').disabled=!state.more&&state.index>=list.length-1;
 $('reelSeek').value=0;$('reelClock').textContent='00:00 / 00:00';
 $('reelInfo').innerHTML=r?`<strong>${esc(r.title||'Reel')}</strong><small>${esc(r.site_name||'')}${r.tags?' · '+esc(tokens(r.tags).join(' · ')):''}</small>`:'';
 if(!r){status(state.mode==='tag'&&!state.tag?'Select a tag to see reels.':'No matching Reel videos found.');return;}
 status('Loading video…');
 const v=document.createElement('video');v.playsInline=true;v.autoplay=true;v.loop=true;v.preload='metadata';v.muted=state.muted;v.controls=false;
 v.addEventListener('loadeddata',()=>{if(v.isConnected){status('');v.play().catch(()=>{$('reelPlay').textContent='▶';status('Tap play to start')})}});
 v.addEventListener('error',()=>{if(v.isConnected)status('This video could not be played.')});
 v.addEventListener('timeupdate',()=>{if(!v.isConnected)return;const fmt=n=>{n=Math.floor(n||0);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};$('reelClock').textContent=fmt(v.currentTime)+' / '+fmt(v.duration);$('reelSeek').value=v.duration?Math.round(v.currentTime/v.duration*1000):0});
 v.addEventListener('play',()=>{$('reelPlay').textContent='❚❚'});v.addEventListener('pause',()=>{$('reelPlay').textContent='▶'});
 $('reelVideoSlot').append(v);v.src=urlOf(r);v.load();v.play().catch(()=>{});
}
async function move(delta){
 if(!visible()||state.busy)return;
 let list=currentList(),next=state.index+delta;
 if(next<0)return;
 if(next>=list.length&&state.more){status('Loading next reel…');await fetchBatch();list=currentList();}
 if(next>=list.length){status(list.length?'End of reels':'No matching Reel videos found.');return;}
 state.index=next;render();
}
async function reset(){
 state.epoch++;state.rows=[];state.index=0;state.offset=0;state.more=true;state.busy=false;state.seen.clear();clean();status('Loading reels…');
 if(typeof fetchCategories==='function'&&typeof clipCategories!=='undefined'&&!clipCategories.length)await fetchCategories();
 if(!visible())return;
 await fetchBatch();if(visible())render();
}
function activate(){state.active=true;reset()}
function deactivate(){state.active=false;state.epoch++;clean()}
document.addEventListener('DOMContentLoaded',()=>{
 const nav=document.querySelector('.nav-item[data-target="reelView"]');
 nav?.addEventListener('click',activate);
 document.querySelectorAll('.nav-item:not([data-target="reelView"])').forEach(b=>b.addEventListener('click',deactivate));
 $('reelView').addEventListener('click',e=>{if(e.target.closest('button,input,select'))return;const v=$('reelVideoSlot').querySelector('video');if(v)v.paused?v.play():v.pause()});
 document.querySelectorAll('[data-reel-mode]').forEach(b=>b.onclick=()=>{
  state.mode=b.dataset.reelMode;state.tag='';$('reelTag').hidden=state.mode!=='tag';
  document.querySelectorAll('[data-reel-mode]').forEach(x=>x.classList.toggle('selected',x===b));
  if(state.mode==='tag'){state.index=0;render()}else reset();
 });
 $('reelTag').onchange=e=>{state.tag=e.target.value;state.index=0;render()};
 $('reelBack').onclick=()=>document.querySelector('.nav-item[data-target="homeView"]')?.click();
 $('reelPrev').onclick=()=>move(-1);$('reelNext').onclick=()=>move(1);
 $('reelMute').onclick=()=>{state.muted=!state.muted;const v=$('reelVideoSlot').querySelector('video');if(v)v.muted=state.muted;$('reelMute').textContent=state.muted?'🔇':'🔊'};
 $('reelPlay').onclick=()=>{const v=$('reelVideoSlot').querySelector('video');if(v)v.paused?v.play():v.pause()};
 $('reelSeek').oninput=e=>{const v=$('reelVideoSlot').querySelector('video');if(v&&v.duration)v.currentTime=v.duration*Number(e.target.value)/1000};
 let wheelLock=false;
 $('reelStage').addEventListener('wheel',e=>{if(!visible()||Math.abs(e.deltaY)<12)return;e.preventDefault();if(wheelLock)return;wheelLock=true;move(e.deltaY>0?1:-1);setTimeout(()=>wheelLock=false,400)},{passive:false});
 let startY=null;
 $('reelStage').addEventListener('touchstart',e=>{if(e.target.closest('button,input,select'))return;startY=e.touches[0].clientY},{passive:true});
 $('reelStage').addEventListener('touchend',e=>{if(startY===null)return;const d=startY-e.changedTouches[0].clientY;startY=null;if(Math.abs(d)>55)move(d>0?1:-1)},{passive:true});
 document.addEventListener('keydown',e=>{if(!visible()||e.target.closest('input,select,textarea'))return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}});
 document.addEventListener('visibilitychange',()=>{const v=$('reelVideoSlot').querySelector('video');if(v){if(document.hidden)v.pause();else if(visible())v.play().catch(()=>{})}});
});
})();
