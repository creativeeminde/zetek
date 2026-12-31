
// CONFIGURE THESE TWO VALUES BEFORE USING THE R2 UPLOADER.
const STUDIOHUB_R2_WORKER_URL = 'https://studiohub-r2-upload.bittyhaytham.workers.dev';
const STUDIOHUB_R2_PUBLIC_URL = 'https://pub-8c3bfdf8afde44168111ff330295cbef.r2.dev';

// Poses: upload files to the existing Cloudflare R2 Worker, then save their URLs through the normal pose form.
let poseR2Uploading = false;
document.getElementById('poseR2Picker')?.addEventListener('change', async function () {
  const files = [...(this.files || [])];
  if (!files.length || poseR2Uploading) return;
  const button = document.getElementById('poseR2Button');
  const submit = document.getElementById('posesSubmitBtn');
  const status = document.getElementById('poseR2Status');
  const urlsInput = document.getElementById('poseImageUrlsInput');
  poseR2Uploading = true;
  button.disabled = true;
  submit.disabled = true;
  let uploaded = 0, failed = 0;
  try {
    for (let i=0; i<files.length; i++) {
      const file = files[i];
      status.textContent = `Uploading ${i+1}/${files.length}: ${file.name}…`;
      if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) || file.size > 95*1024*1024) {
        failed++; status.textContent = `Skipped unsupported or oversized file: ${file.name}`; continue;
      }
      try {
        const response = await fetch(STUDIOHUB_R2_WORKER_URL.replace(/\/$/, '')+'/upload', {
          method:'POST', headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)}, body:file
        });
        const result = await response.json();
        if (!response.ok || !result.key) throw new Error(result.error || `HTTP ${response.status}`);
        const url = STUDIOHUB_R2_PUBLIC_URL.replace(/\/$/, '')+'/'+result.key.split('/').map(encodeURIComponent).join('/');
        const existing = urlsInput.value.trim();
        urlsInput.value = existing ? existing+'\n'+url : url;
        urlsInput.dispatchEvent(new Event('input',{bubbles:true}));
        uploaded++;
      } catch (error) { failed++; console.error('Pose R2 upload failed', file.name, error); status.textContent = `Failed: ${file.name} — ${error.message}`; }
    }
    status.textContent = `${uploaded} image(s) uploaded to Cloudflare R2${failed ? `; ${failed} failed` : ''}. Click Upload Images to save them to your pose categories.`;
  } finally {
    poseR2Uploading = false;
    button.disabled = false;
    submit.disabled = false;
    this.value = '';
  }
});

// Add New Model: upload the main image to R2 and fill the existing required URL field.
document.getElementById('newModelR2Picker')?.addEventListener('change', async function () {
  const file = this.files?.[0];
  const button = document.getElementById('newModelR2Button');
  const status = document.getElementById('newModelR2Status');
  const input = document.getElementById('modelImage');
  const preview = document.getElementById('newModelR2Preview');
  if (!file || button.disabled) return;
  const allowed = {'image/jpeg':1,'image/png':1,'image/webp':1,'image/gif':1};
  if (!allowed[file.type]) { status.textContent = 'Unsupported image format.'; this.value = ''; return; }
  if (file.size > 95*1024*1024) { status.textContent = 'File exceeds the 95 MiB upload limit.'; this.value = ''; return; }
  button.disabled = true;
  button.textContent = 'Uploading…';
  status.textContent = 'Uploading '+file.name+' to R2…';
  try {
    const response = await fetch(STUDIOHUB_R2_WORKER_URL.replace(/\/$/, '')+'/upload', {
      method: 'POST', headers: {'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)}, body:file
    });
    const result = await response.json();
    if (!response.ok || !result.key) throw new Error(result.error || 'Upload failed ('+response.status+')');
    const url = STUDIOHUB_R2_PUBLIC_URL.replace(/\/$/, '')+'/'+result.key.split('/').map(encodeURIComponent).join('/');
    input.value = url;
    input.dispatchEvent(new Event('input', {bubbles:true}));
    preview.src = url;
    preview.classList.remove('hidden');
    status.textContent = 'Uploaded successfully. Click Save Model to save this main image.';
  } catch (err) {
    console.error('New model R2 upload failed', err);
    status.textContent = 'Upload failed: '+err.message;
  } finally {
    button.disabled = false;
    button.textContent = 'Upload Main Image to R2';
    this.value = '';
  }
});

// Model editor uploads reuse the same R2 Worker as OnlyClips.
// Uploading fills the existing model URL field; Save Model persists the link.
async function uploadModelEditorFile(kind) {
  const suffix = kind === 'image' ? 'Image' : 'Clip';
  const picker = document.getElementById('modelR2'+suffix+'Picker');
  const button = document.getElementById('modelR2'+suffix+'Button');
  const status = document.getElementById('modelR2'+suffix+'Status');
  const input = document.getElementById(kind === 'image' ? 'editMainImageUrlInput' : 'editMainClipUrlInput');
  const file = picker?.files?.[0];
  if (!file || button.disabled) return;
  const allowed = kind === 'image' ? {'image/jpeg':1,'image/png':1,'image/webp':1,'image/gif':1} : {'video/mp4':1,'video/webm':1,'video/quicktime':1};
  if (!allowed[file.type]) { status.textContent = 'Unsupported file format.'; picker.value=''; return; }
  if (file.size > 95*1024*1024) { status.textContent = 'File exceeds the 95 MiB upload limit.'; picker.value=''; return; }
  button.disabled = true;
  status.textContent = 'Uploading '+file.name+'…';
  try {
    const response = await fetch(STUDIOHUB_R2_WORKER_URL.replace(/\/$/, '')+'/upload', {
      method:'POST', headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)}, body:file
    });
    const result = await response.json();
    if (!response.ok || !result.key) throw new Error(result.error || 'R2 upload failed ('+response.status+')');
    const url = STUDIOHUB_R2_PUBLIC_URL.replace(/\/$/, '')+'/'+result.key.split('/').map(encodeURIComponent).join('/');
    input.value = url;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    status.textContent = 'Uploaded to R2. Click Save Model to link this '+kind+' to the model.';
  } catch (err) {
    console.error('Model R2 upload failed',err);
    status.textContent = 'Upload failed: '+err.message;
  } finally { button.disabled=false; picker.value=''; }
}
for (const kind of ['image','clip']) {
  const suffix = kind === 'image' ? 'Image' : 'Clip';
  document.getElementById('modelR2'+suffix+'Picker')?.addEventListener('change',()=>uploadModelEditorFile(kind));
}
// Each uploaded clip has its own independent tag selection until Save All Clips.
let r2PendingClips = [];
let r2SelectedClipIndex = -1;
let r2SelectedClipIndices = new Set();
function r2RenderClipGallery() {
  const gallery=document.getElementById('r2ClipTagGallery');
  const thumbs=document.getElementById('r2ClipThumbnails');
  const counter=document.getElementById('r2ClipTagCount');
  gallery.classList.toggle('hidden',!r2PendingClips.length);
  thumbs.replaceChildren();
  counter.textContent=r2PendingClips.length+' uploaded';
  document.getElementById('r2SelectedClipCount').textContent=r2SelectedClipIndices.size+' selected';
  document.getElementById('r2SelectAllClips').textContent=r2SelectedClipIndices.size===r2PendingClips.length?'All Selected':'Select All';
  r2PendingClips.forEach((clip,i)=>{
    const btn=document.createElement('button');btn.type='button';
    btn.className='relative shrink-0 w-24 rounded-xl border-2 overflow-hidden '+(r2SelectedClipIndices.has(i)?'border-lime-500 ring-2 ring-lime-400':'border-slate-200 dark:border-slate-600');
    const video=document.createElement('video');video.src=clip.url+'#t=0.1';video.muted=true;video.preload='metadata';video.playsInline=true;video.className='w-full h-20 object-cover bg-slate-900';
    const label=document.createElement('div');label.className='text-[10px] truncate px-1 dark:text-white';label.textContent=(i+1)+'. '+clip.fileName;
    const count=document.createElement('div');count.className='text-[10px] px-1 pb-1 dark:text-white';count.textContent=clip.tags.size+' tags';
    const check=document.createElement('span');check.className='absolute top-1 right-1 rounded bg-black/80 text-white text-xs px-1.5 py-0.5';check.textContent=r2SelectedClipIndices.has(i)?'✓':'○';
    btn.append(video,label,count,check);btn.onclick=()=>{if(r2SelectedClipIndices.has(i))r2SelectedClipIndices.delete(i);else r2SelectedClipIndices.add(i);r2SelectClip(i);};thumbs.append(btn);
  });
}
function r2SelectClip(i){
  if(r2SelectedClipIndex>=0 && r2PendingClips[r2SelectedClipIndex]) r2PendingClips[r2SelectedClipIndex].tags=new Set(sharedClipSelectedTags);
  r2SelectedClipIndex=i;
  setSharedClipTags([...r2PendingClips[i].tags].join(', '));
  r2RenderClipGallery();
}
document.getElementById('r2SelectAllClips')?.addEventListener('click',()=>{r2SelectedClipIndices=new Set(r2PendingClips.map((_,i)=>i));r2RenderClipGallery();});
document.getElementById('r2ClearClipSelection')?.addEventListener('click',()=>{r2SelectedClipIndices.clear();r2RenderClipGallery();});
document.getElementById('r2ApplyTagsSelected')?.addEventListener('click',()=>{
  const status=document.getElementById('r2ClipSaveStatus');
  if(!r2SelectedClipIndices.size){status.textContent='Select at least one clip first.';return;}
  const tags=[...sharedClipSelectedTags];
  if(!tags.length){status.textContent='Choose one or more tags in Clip Tags above first.';return;}
  r2SelectedClipIndices.forEach(i=>{if(r2PendingClips[i])tags.forEach(tag=>r2PendingClips[i].tags.add(tag));});
  status.textContent=`Applied ${tags.length} tag(s) to ${r2SelectedClipIndices.size} clip(s). Click Save All Clips to finish.`;
  r2RenderClipGallery();
});
const originalToggleSharedClipTag=toggleSharedClipTag;
toggleSharedClipTag=function(tag){originalToggleSharedClipTag(tag);if(r2SelectedClipIndex>=0 && r2PendingClips[r2SelectedClipIndex]){r2PendingClips[r2SelectedClipIndex].tags=new Set(sharedClipSelectedTags);r2RenderClipGallery();}};
document.getElementById('r2UploadButton')?.addEventListener('click',async function(){
  const files=Array.from(document.getElementById('r2FilePicker').files||[]);
  const status=document.getElementById('r2UploadStatus');
  if(!files.length){status.textContent='Select video files first.';return;}
  const btn=this;btn.disabled=true;
  for(let i=0;i<files.length;i++){
    const file=files[i];
    try{
      const ext=file.name.split('.').pop().toLowerCase();const types={mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime'};
      if(!types[ext])throw Error('Only MP4, WebM and MOV are supported');
      if(file.size>95*1024*1024)throw Error('File exceeds 95 MiB');
      status.textContent=`Uploading ${i+1}/${files.length}: ${file.name}`;
      const response=await fetch(STUDIOHUB_R2_WORKER_URL.replace(/\/$/,'')+'/upload',{method:'POST',headers:{'Content-Type':types[ext],'X-File-Name':encodeURIComponent(file.name)},body:file});
      const result=await response.json();if(!response.ok||!result.key)throw Error(result.error||'Upload failed');
      const url=STUDIOHUB_R2_PUBLIC_URL.replace(/\/$/,'')+'/'+result.key.split('/').map(encodeURIComponent).join('/');
      r2PendingClips.push({url,fileName:file.name,tags:new Set()});
    }catch(err){status.textContent+='\n'+file.name+': '+err.message;console.error(err);}
  }
  btn.disabled=false;document.getElementById('r2FilePicker').value='';
  if(r2PendingClips.length){if(r2SelectedClipIndex<0)r2SelectClip(0);else r2RenderClipGallery();status.textContent='Uploaded to R2. Assign tags to each thumbnail, then click Save All Clips.';}
});
document.getElementById('r2SaveTaggedClips')?.addEventListener('click',async function(){
  if(!r2PendingClips.length)return;
  if(r2SelectedClipIndex>=0)r2PendingClips[r2SelectedClipIndex].tags=new Set(sharedClipSelectedTags);
  const btn=this,status=document.getElementById('r2ClipSaveStatus');btn.disabled=true;
  const raw=document.getElementById('selectedModelId')?.value||'';
  const cardIds=raw.split(',').map(Number).filter(Boolean);
  const catIds=typeof getSelectedClipCategoryIds==='function'?getSelectedClipCategoryIds().map(Number).filter(Boolean):[];
  const siteName=document.getElementById('ytClipSiteName')?.value?.trim()||null;
  const title=document.getElementById('ytClipTitle')?.value?.trim()||'';
  const failed=[];let saved=0;
  for(let i=0;i<r2PendingClips.length;i++){
    const clip=r2PendingClips[i];status.textContent=`Saving ${i+1}/${r2PendingClips.length}…`;
    const data={title:title?(r2PendingClips.length===1?title:`${title} ${i+1}`):clip.fileName.replace(/\.[^.]+$/,''),url:clip.url,duration:'0:00',category_id:catIds[0]||null,category_ids:catIds.length?catIds:null,card_id:cardIds[0]||null,card_ids:cardIds.length?cardIds:null,site_name:siteName,tags:[...clip.tags].join(', ')};
    try{const {error}=await supabaseClient.from('studiohub_global_clips').insert([data]);if(error)throw error;saved++;}
    catch(err){failed.push(clip);console.error(err);status.textContent+='\n'+clip.fileName+': '+err.message;}
  }
  r2PendingClips=failed;r2SelectedClipIndex=-1;r2SelectedClipIndices.clear();r2RenderClipGallery();btn.disabled=false;
  status.textContent=`Saved ${saved} clip(s). ${failed.length} failed.`;
  if(saved){try{await fetchYTClips(true);}catch(e){console.warn('Gallery refresh failed',e);}}
  if(!failed.length){setSharedClipTags('');closeYTUploadModal();}
});

