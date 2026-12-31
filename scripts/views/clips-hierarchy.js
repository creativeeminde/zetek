
/* OnlyClips hierarchy: the existing clip tags column remains the source of explicit assignments.
   Parent membership is derived at query time; it is never stored as an indistinguishable
   automatic assignment, so removing a child cannot erase an explicitly chosen parent. */
let clipHierarchy=[];
const clipHierarchyTokens=v=>[...new Set(String(v||'').split(',').map(x=>x.trim()).filter(Boolean))];
const clipHierarchyParent=name=>clipHierarchy.find(x=>x.name.toLowerCase()===String(name).toLowerCase())?.parent_name||null;
function clipHierarchyOrdered(names){const all=[...new Set([...names,...clipHierarchy.map(x=>x.name)])];const seen=new Set(),out=[];function visit(name){if(seen.has(name.toLowerCase()))return;seen.add(name.toLowerCase());out.push(name);clipHierarchy.filter(x=>x.parent_name?.toLowerCase()===name.toLowerCase()).sort((a,b)=>a.name.localeCompare(b.name)).forEach(x=>visit(x.name))}all.filter(n=>!clipHierarchyParent(n)).sort((a,b)=>a.localeCompare(b)).forEach(visit);all.forEach(visit);return out}
function clipHierarchyFilterNames(name){const out=[name],seen=new Set([name.toLowerCase()]);for(let i=0;i<out.length;i++)for(const row of clipHierarchy){if(row.parent_name?.toLowerCase()===out[i].toLowerCase()&&!seen.has(row.name.toLowerCase())){out.push(row.name);seen.add(row.name.toLowerCase())}}return out}
async function clipHierarchyLoad(){try{const {data,error}=await supabaseClient.from('studiohub_clip_tag_hierarchy').select('name,parent_name').order('name');if(error)throw error;clipHierarchy=data||[];clipHierarchy.forEach(x=>_allKnownClipTags.add(x.name));await renderClipTagsDropdown()}catch(e){console.warn('Clip hierarchy unavailable; apply supplied SQL migration:',e.message)}}
async function clipHierarchyWrite(row,old){const {error}=old?await supabaseClient.from('studiohub_clip_tag_hierarchy').update(row).eq('name',old):await supabaseClient.from('studiohub_clip_tag_hierarchy').insert(row);if(error)throw error;await clipHierarchyLoad();await clipHierarchyManager()}
async function clipHierarchyCreate(parent=null){const name=prompt(parent?'New subtag under '+parent:'New main tag');if(!name)return;const clean=name.trim();if(!clean||clean.includes(','))return alert('Tag names cannot contain commas.');if(clipHierarchy.some(x=>x.name.toLowerCase()===clean.toLowerCase()))return alert('Tag already exists.');try{await clipHierarchyWrite({name:clean,parent_name:parent})}catch(e){alert('Cannot create tag: '+e.message)}}
async function clipHierarchyRename(name){const next=prompt('Rename tag',name)?.trim();if(!next||next===name)return;if(next.includes(','))return alert('Commas are not allowed.');try{const {data,error}=await supabaseClient.from('studiohub_global_clips').select('id,tags').limit(10000);if(error)throw error;for(const c of data||[]){const arr=clipHierarchyTokens(c.tags);if(!arr.some(t=>t.toLowerCase()===name.toLowerCase()))continue;const updated=[...new Set(arr.map(t=>t.toLowerCase()===name.toLowerCase()?next:t))];const r=await supabaseClient.from('studiohub_global_clips').update({tags:updated.join(', ')}).eq('id',c.id);if(r.error)throw r.error}await clipHierarchyWrite({name:next},name);_allKnownClipTags.delete(name);_allKnownClipTags.add(next);if(currentClipTagFilter===name)currentClipTagFilter=next;fetchYTClips(true)}catch(e){alert('Rename failed: '+e.message)}}
async function clipHierarchyMove(name){const options=clipHierarchy.filter(x=>!clipHierarchyFilterNames(name).some(d=>d.toLowerCase()===x.name.toLowerCase()));const parent=prompt('Parent tag name (leave blank to make main tag):\n'+options.map(x=>x.name).join(', '),clipHierarchyParent(name)||'');if(parent===null)return;const match=options.find(x=>x.name.toLowerCase()===parent.trim().toLowerCase());if(parent.trim()&&!match)return alert('Parent must be an existing tag.');try{await clipHierarchyWrite({parent_name:match?.name||null},name)}catch(e){alert('Cannot move tag: '+e.message)}}
async function clipHierarchyDelete(name){if(!confirm('Delete tag "'+name+'" and remove it from clips? Its subtags will become main tags.'))return;try{const {data,error}=await supabaseClient.from('studiohub_global_clips').select('id,tags').limit(10000);if(error)throw error;for(const c of data||[]){const arr=clipHierarchyTokens(c.tags);if(!arr.includes(name))continue;const r=await supabaseClient.from('studiohub_global_clips').update({tags:arr.filter(x=>x!==name).join(', ')}).eq('id',c.id);if(r.error)throw r.error}for(const child of clipHierarchy.filter(x=>x.parent_name===name)){const r=await supabaseClient.from('studiohub_clip_tag_hierarchy').update({parent_name:null}).eq('name',child.name);if(r.error)throw r.error}const r=await supabaseClient.from('studiohub_clip_tag_hierarchy').delete().eq('name',name);if(r.error)throw r.error;_allKnownClipTags.delete(name);await clipHierarchyLoad();await clipHierarchyManager();fetchYTClips(true)}catch(e){alert('Delete failed: '+e.message)}}
async function clipHierarchyManager(){const el=document.getElementById('clipManagerItems');if(!el||clipManagerKind!=='tags')return;const all=clipHierarchyOrdered([...new Set([..._allKnownClipTags,...clipHierarchy.map(x=>x.name)])]);el.replaceChildren();const add=document.createElement('button');add.className='clip-hierarchy-btn mb-3';add.textContent='+ Main Tag';add.onclick=()=>clipHierarchyCreate();el.append(add);for(const name of all){const child=!!clipHierarchyParent(name),row=document.createElement('div');row.className='clip-hierarchy-row'+(child?' clip-hierarchy-child':'');const label=document.createElement('span');label.className='clip-hierarchy-main flex-1 truncate';label.textContent=(child?'↳ ':'')+name;row.append(label);for(const [text,fn] of [['+',()=>clipHierarchyCreate(name)],['Rename',()=>clipHierarchyRename(name)],['Move',()=>clipHierarchyMove(name)],['×',()=>clipHierarchyDelete(name)]]){if(child&&text==='+')continue;const b=document.createElement('button');b.className='clip-hierarchy-btn';b.textContent=text;b.title=text==='+'?'Add subtag':text;b.onclick=fn;row.append(b)}el.append(row)}}
const _clipManagerOpen=openClipTaxonomyManager;openClipTaxonomyManager=function(kind){_clipManagerOpen(kind);if(kind==='tags')setTimeout(clipHierarchyManager,100)};
const _clipManagerRefresh=refreshClipManager;refreshClipManager=async function(){if(clipManagerKind==='tags'){await clipHierarchyManager();return}return _clipManagerRefresh()};
// Render the complete hierarchy in the Upload/Edit Clip picker, including tags
// that exist only in the hierarchy table and have never been used on a model.
const _clipSharedRender=renderSharedClipTags;
renderSharedClipTags=function(){
    const options=document.getElementById('sharedClipTagOptions');
    const selected=document.getElementById('sharedClipTagSelected');
    if(!options||!selected)return;
    const query=(document.getElementById('sharedClipTagSearch')?.value||'').trim().toLowerCase();
    const vocabulary=typeof _getAllModelTags==='function'?_getAllModelTags():[];
    const names=clipHierarchyOrdered([...vocabulary,..._allKnownClipTags,...sharedClipSelectedTags]);
    const createBtn=document.getElementById('sharedClipTagCreateBtn');
    if(createBtn)createBtn.classList.toggle('hidden',!query||names.some(n=>n.toLowerCase()===query));
    const makeChip=(name,active)=>{
        const child=!!clipHierarchyParent(name);
        const button=document.createElement('button');
        button.type='button';
        button.className='px-2.5 py-1 rounded-full text-xs border '+(active?'bg-[#7fe826] text-black border-[#7fe826] font-bold':'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-white border-slate-200 dark:border-slate-600 '+(child?'font-medium':'font-bold'));
        button.textContent=(child?'↳ ':'')+name+(active?' ×':' +');
        button.title=child?'Subtag of '+clipHierarchyParent(name):'Main tag';
        button.addEventListener('click',()=>toggleSharedClipTag(name));
        return button;
    };
    selected.replaceChildren(...[...sharedClipSelectedTags].map(n=>makeChip(n,true)));
    options.replaceChildren();
    const visible=names.filter(n=>!sharedClipSelectedTags.has(n)&&(!query||n.toLowerCase().includes(query)||clipHierarchyParent(n)?.toLowerCase().includes(query)));
    for(const name of visible){
        const child=!!clipHierarchyParent(name);
        const row=document.createElement('div');
        row.className=child?'inline-flex items-center ml-3':'inline-flex items-center';
        row.appendChild(makeChip(name,false));
        options.appendChild(row);
    }
    if(!visible.length)options.textContent=query?'No matching tags':'No more tags available';
};
// Refresh the upload picker as soon as a hierarchy is loaded or the modal opens.
const _clipHierarchyLoadForUpload=clipHierarchyLoad;
clipHierarchyLoad=async function(){await _clipHierarchyLoadForUpload();renderSharedClipTags();};
const _clipBulkOpen=openClipBulkEdit;openClipBulkEdit=function(){_clipBulkOpen();const box=document.getElementById('clipBulkTagSuggestions');if(!box)return;const names=clipHierarchyOrdered([..._allKnownClipTags]);box.replaceChildren();names.forEach(name=>{const b=document.createElement('button');b.type='button';b.className='px-2 py-1 rounded-full border border-slate-300 dark:border-slate-600 text-xs';b.style.marginLeft=clipHierarchyParent(name)?'18px':'0';b.textContent=(clipHierarchyParent(name)?'↳ ':'')+name;b.onclick=()=>{const input=document.getElementById('clipBulkTagInput'),tags=clipHierarchyTokens(input.value);if(!tags.includes(name))tags.push(name);input.value=tags.join(', ')};box.append(b)})};
document.addEventListener('DOMContentLoaded',()=>setTimeout(clipHierarchyLoad,800));

;

(function(){
 const button=document.getElementById('onlyClipsScrollTop');
 const view=document.getElementById('clipsView');
 const scroller=document.getElementById('clipsMainScroll');
 if(!button||!view||!scroller)return;
 function active(){return !view.classList.contains('hidden') && getComputedStyle(view).display!=='none';}
 function update(){const y=Math.max(scroller.scrollTop,window.scrollY||0,document.documentElement.scrollTop||0);button.classList.toggle('is-visible',active()&&y>280);}
 button.addEventListener('click',function(){scroller.scrollTo({top:0,behavior:'smooth'});window.scrollTo({top:0,behavior:'smooth'});});
 scroller.addEventListener('scroll',update,{passive:true});
 window.addEventListener('scroll',update,{passive:true});
 window.addEventListener('resize',update,{passive:true});
 new MutationObserver(update).observe(view,{attributes:true,attributeFilter:['class','style']});
 update();
})();
