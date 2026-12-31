        // ==========================================
        // YOUTUBE-STYLE CLIPS LOGIC
        // ==========================================
let expandedCategories = new Set();

function toggleCategoryExpand(id, event) {
    if (event) event.stopPropagation(); // Prevents clicking the arrow from filtering the clips
    if (expandedCategories.has(id)) {
        expandedCategories.delete(id);
    } else {
        expandedCategories.add(id);
    }
    renderCategorySidebar();
}
        async function fetchCategories() {
            try {
                const { data, error } = await supabaseClient.from('studiohub_clip_categories').select('*');
                if (data) {
                    clipCategories = data;
                    renderCategorySidebar();
                    populateCategoryDropdowns();
                }
            } catch(e) { console.error("Categories table likely missing.", e); }
            // Also load playlists alongside categories
            fetchPlaylists();
        }

       function renderCategorySidebar() {
    const nav = document.getElementById('categorySidebarNav');
    if (!nav) return;
    const tops = clipCategories.filter(c => !c.parent_id);
    const children = clipCategories.filter(c => c.parent_id);

    // Empty state: no categories yet
    if (tops.length === 0) {
        nav.innerHTML = `<div class="px-3 py-2 text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap italic">No categories yet</div>`;
        return;
    }

    // Mobile detection: sidebar is in horizontal flex-row mode on screens ≤767px
    // In this layout, buttons with w-full collapse to 0 width, so we omit that class.
    const isMobileLayout = window.innerWidth <= 767;

    // "All Clips" always first
    let html = `<button onclick="filterByCategory(null)" class="${isMobileLayout ? '' : 'w-full '}text-left px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap ${!currentCategoryFilter ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'}">All Clips</button>`;

    tops.forEach(t => {
        const subs = children.filter(c => c.parent_id === t.id);
        const isActive = currentCategoryFilter === t.id;
        const isExpanded = expandedCategories.has(t.id);

        if (isMobileLayout) {
            // Mobile: flat pill buttons, no expand toggle (subs shown as separate pills)
            html += `<button onclick="filterByCategory(${t.id})" class="flex-shrink-0 text-left px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap ${isActive ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'}">${t.name}</button>`;
            // Show subcategories as indented pills in the horizontal strip
            subs.forEach(s => {
                const isSubActive = currentCategoryFilter === s.id;
                html += `<button onclick="filterByCategory(${s.id})" class="flex-shrink-0 text-left px-3 py-2 rounded-xl text-xs transition-colors whitespace-nowrap ${isSubActive ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50'}" style="border-left:2px solid rgba(127,232,38,0.4);margin-left:4px;">${s.name}</button>`;
            });
        } else {
            // Desktop: original tree layout with expand toggle
            html += `<div class="mt-1">
                <div class="flex items-center w-full rounded-xl transition-colors ${isActive ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'}">
                    <button onclick="filterByCategory(${t.id})" class="flex-1 text-left px-4 py-2.5 font-medium truncate">${t.name}</button>`;

            if (subs.length > 0) {
                html += `<button onclick="toggleCategoryExpand(${t.id}, event)" class="p-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                    <svg class="w-4 h-4 transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                </button>`;
            } else {
                html += `<div class="w-9"></div>`;
            }

            html += `</div>`;

            if (subs.length > 0 && isExpanded) {
                html += `<div class="mt-0.5 space-y-0.5">`;
                subs.forEach(s => {
                    const isSubActive = currentCategoryFilter === s.id;
                    html += `<button onclick="filterByCategory(${s.id})" class="w-full text-left pl-10 pr-4 py-2 rounded-xl text-sm transition-colors ${isSubActive ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white font-medium' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50'}">${s.name}</button>`;
                });
                html += `</div>`;
            }

            html += `</div>`;
        }
    });

    nav.innerHTML = html;
}

        function populateCategoryDropdowns() {
            let html = '<option value="">None</option>';
            clipCategories.filter(c => !c.parent_id).forEach(c => {
                html += `<option value="${c.id}">${c.name}</option>`;
            });
            const parentSelect = document.getElementById('catParentSelect');
            if (parentSelect) parentSelect.innerHTML = html;

            let catHtml = '';
            clipCategories.filter(c => !c.parent_id).forEach(c => {
                catHtml += `<div class="cat-picker-item px-4 py-2.5 cursor-pointer flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" data-id="${c.id}" data-name="${c.name}" onclick="toggleClipCategory(${c.id},'${c.name.replace(/'/g,"\\'")}')">
                    <span class="cat-check w-4 h-4 rounded flex items-center justify-center border border-slate-300 dark:border-slate-600 flex-shrink-0 transition-colors"></span>
                    <span class="text-sm font-semibold text-slate-700 dark:text-slate-200">${c.name}</span>
                </div>`;
                clipCategories.filter(sub => sub.parent_id === c.id).forEach(sub => {
                    catHtml += `<div class="cat-picker-item px-4 py-2 cursor-pointer flex items-center gap-2.5 pl-9 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" data-id="${sub.id}" data-name="${sub.name}" onclick="toggleClipCategory(${sub.id},'${sub.name.replace(/'/g,"\\'")}')">
                        <span class="cat-check w-4 h-4 rounded flex items-center justify-center border border-slate-300 dark:border-slate-600 flex-shrink-0 transition-colors"></span>
                        <span class="text-sm text-slate-500 dark:text-slate-400">${sub.name}</span>
                    </div>`;
                });
            });
            const ytCatList = document.getElementById('ytCategoryDropdownList');
            if (ytCatList) ytCatList.innerHTML = catHtml || '<div class="px-4 py-3 text-sm text-slate-400">No categories yet</div>';
        }
let currentClipTagFilter = '';

function filterByClipTag(tag) {
    currentClipTagFilter = tag;
    syncClipsHeroForFilters();
    // Re-run the main fetch/render function to apply the filter
    fetchYTClips(true); 
}

let _allKnownClipTags = new Set();

async function renderClipTagsDropdown() {
            const select = document.getElementById('clipTagFilterSelect');
            if (!select) return;

            // Helper: parse tags from a comma-separated string into the master set
            function extractTagsInto(tagsStr, targetSet) {
                if (!tagsStr || typeof tagsStr !== 'string') return;
                tagsStr.split(',').forEach(t => {
                    const cleanTag = t.trim();
                    if (cleanTag) targetSet.add(cleanTag);
                });
            }

            // 1. Seed immediately from in-memory sources so the dropdown renders fast
            allLoadedCards.forEach(card => extractTagsInto(card.tags, _allKnownClipTags));
            ytGlobalClips.forEach(clip => {
                extractTagsInto(clip.tags, _allKnownClipTags);
                // Also grab tags from the joined cards relation if present
                if (clip.cards) extractTagsInto(clip.cards.tags, _allKnownClipTags);
            });

            // 2. Render immediately with what we already know
            function rebuildOptions() {
                const sortedTags = clipHierarchyOrdered([..._allKnownClipTags]);
                let html = `<option value="">All Tags</option>`;
                sortedTags.forEach(tag => {
                    const escaped = tag.replace(/"/g, '&quot;');
                    const isSelected = currentClipTagFilter === tag ? 'selected' : '';
                    html += `<option value="${escaped}" ${isSelected}>${clipHierarchyParent(tag)?'　↳ ':''}${tag}</option>`;
                });
                select.innerHTML = html;
            }
            rebuildOptions();

            // 3. Background fetch: pull ALL tags from every clip across ALL sites (no pagination,
            //    no site/model filter) so the dropdown always shows the full universe of tags.
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_global_clips')
                    .select('tags, cards:studiohub_models(tags)')
                    .not('tags', 'is', null)
                    .neq('tags', '');
                if (!error && data) {
                    let changed = false;
                    data.forEach(clip => {
                        const before = _allKnownClipTags.size;
                        extractTagsInto(clip.tags, _allKnownClipTags);
                        if (clip.cards) extractTagsInto(clip.cards.tags, _allKnownClipTags);
                        if (_allKnownClipTags.size !== before) changed = true;
                    });
                    // Only re-render if new tags were discovered to avoid unnecessary DOM churn
                    if (changed) rebuildOptions();
                }
            } catch(e) {
                // Silently fall back to the already-rendered in-memory tags
                console.warn('renderClipTagsDropdown background fetch failed:', e);
            }
        }
       function filterByCategory(catId) {
    currentCategoryFilter = catId;
    syncClipsHeroForFilters();
    
    // Auto-expand the category if it's clicked, or expand its parent if a sub is clicked
    if (catId) {
        expandedCategories.add(catId);
        const cat = clipCategories.find(c => c.id === catId);
        if (cat && cat.parent_id) {
            expandedCategories.add(cat.parent_id);
        }
    }
    
    renderCategorySidebar();
    fetchYTClips(true);
}

        function filterYTClips() {
            // Simple front-end filter for title search, or could fetch from DB.
            // DB fetch is better for infinite scroll sync.
            fetchYTClips(true);
        }
        function renderClipsModelCarousel() {
    const container = document.getElementById('clipsModelCarousel');
    if (!container) return;

    let html = '';
    
    // Only show models that are NOT assigned to any website
    const unassignedModels = allLoadedCards.filter(m => !(m.site_name || '').trim());

    unassignedModels.forEach(m => {
        // Find avatar using your existing logic
        let avatarUrl = m.main_image_url;
        if (m.related_images_with_tags) {
            const avatarAsset = m.related_images_with_tags.find(a => {
                const tags = typeof a === 'string' ? '' : (a.tags || '');
                return tags.toLowerCase().includes('avatar');
            });
            if (avatarAsset) avatarUrl = avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset;
        }
        
        const optImg = optimizeMediaUrl(avatarUrl, false, 150);
        const isSelected = currentModelClipFilter === m.id;
        
        // Active vs Inactive styling
        const ringClass = isSelected 
            ? 'ring-[3px] ring-[#7fe826] scale-105 opacity-100' 
            : 'ring-2 ring-transparent opacity-100 hover:opacity-100 hover:scale-105';
        const textClass = isSelected
            ? 'text-[#7fe826]'
            : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white';

        html += `
            <div class="flex flex-col items-center gap-2.5 cursor-pointer snap-start shrink-0 group transition-all" onclick="filterClipsByModel(${m.id})">
                <img src="${optImg}" class="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full object-cover transition-all duration-300 shadow-sm ${ringClass}" title="${m.title}">
                <span class="text-[11px] font-bold ${textClass} w-20 text-center truncate transition-colors">${m.title}</span>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

        // Cache of all known sites fetched from Supabase (persists across re-renders)
        let _allKnownSites = [];

        async function renderClipsSiteFilterBar() {
            const bar = document.getElementById('clipsSiteFilterBar');
            if (!bar) return;

            // Step 1: Build site list from in-memory clips immediately (instant render)
            const inMemorySites = [...new Set(
                ytGlobalClips.map(c => (c.site_name || '').trim()).filter(Boolean)
            )];

            // Step 2: Fetch ALL distinct site_names from Supabase in background
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_global_clips')
                    .select('site_name')
                    .not('site_name', 'is', null)
                    .neq('site_name', '');
                if (!error && data) {
                    const fetched = [...new Set(data.map(r => (r.site_name || '').trim()).filter(Boolean))];
                    // Merge in-memory + fetched, deduplicate
                    _allKnownSites = [...new Set([..._allKnownSites, ...inMemorySites, ...fetched])].sort();
                }
            } catch(e) {
                // Fallback: use what we already know
                _allKnownSites = [...new Set([..._allKnownSites, ...inMemorySites])].sort();
            }

            const sites = [...new Set([..._allKnownSites, ...getCustomClipWebsites()])].sort((a,b)=>a.localeCompare(b));
            renderClipsWebsitesSidebar(sites);

            if (sites.length === 0) {
                bar.classList.add('hidden');
                return;
            }

            bar.classList.remove('hidden');

            const flexRow = bar.querySelector('.flex');
            if (!flexRow) return;

            // Remove old site pills (keep only the "All" button)
            const allBtn = document.getElementById('clipsSiteFilterAll');
            Array.from(flexRow.children).forEach(el => {
                if (el.id !== 'clipsSiteFilterAll') el.remove();
            });

            allBtn.className = !currentClipSiteFilter
                ? 'shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold transition-all bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] shadow-sm'
                : 'shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold transition-all bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700';

            sites.forEach(site => {
                const isActive = currentClipSiteFilter === site;
                const pill = document.createElement('button');
                pill.className = isActive
                    ? 'shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold transition-all bg-[#7fe826] text-[#111] shadow-sm ring-2 ring-[#7fe826]/40'
                    : 'shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold transition-all bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-[#7fe826]/10 hover:text-[#3d7a0a] dark:hover:text-[#7fe826] border border-transparent hover:border-[#7fe826]/30';
                pill.textContent = site;
                pill.onclick = () => filterClipsBySite(isActive ? null : site);
                flexRow.appendChild(pill);
            });
        }

        // Website names use existing clips.site_name, with empty custom entries
        // saved locally until a clip is assigned to them in Upload/Edit Clip.
        function getCustomClipWebsites() {
            try { return JSON.parse(localStorage.getItem('studiohub_custom_clip_websites') || '[]').filter(x => typeof x === 'string' && x.trim()); }
            catch (_) { return []; }
        }
        function saveCustomClipWebsites(items) {
            localStorage.setItem('studiohub_custom_clip_websites', JSON.stringify([...new Set(items.map(x=>x.trim()).filter(Boolean))]));
        }
        function renderClipsWebsitesSidebar(sites) {
            const nav = document.getElementById('clipsWebsitesNav'); if (!nav) return;
            nav.replaceChildren();
            const makeButton = (name, value) => {
                const b = document.createElement('button'); b.type='button'; b.textContent=name;
                const active = currentClipSiteFilter === value;
                b.className='flex-shrink-0 md:w-full text-left px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap '+(active?'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white':'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700');
                b.onclick=()=>filterClipsBySite(value); nav.appendChild(b);
            };
            makeButton('All Websites', null);
            sites.forEach(site=>makeButton(site,site));
        }
        async function addClipsWebsite() {
            const name=prompt('New website name (use this same name in the clip Website field):');
            if(!name || !name.trim()) return;
            const n=name.trim();
            if([..._allKnownSites,...getCustomClipWebsites()].some(x=>x.toLowerCase()===n.toLowerCase())) {alert('Website already exists.');return;}
            saveCustomClipWebsites([...getCustomClipWebsites(),n]);
            await renderClipsSiteFilterBar();
        }
        async function manageClipsWebsites() {
            const sites=[...new Set([..._allKnownSites,...getCustomClipWebsites()])].sort();
            if(!sites.length){alert('No websites yet. Use + to add one.');return;}
            const oldName=prompt('Enter the exact website name to rename or delete:\n'+sites.join('\n'));
            if(!oldName) return;
            const old=sites.find(x=>x.toLowerCase()===oldName.trim().toLowerCase());
            if(!old){alert('Website not found.');return;}
            const next=prompt('New name for '+old+' (leave empty to delete this website label):',old);
            if(next===null || next.trim()===old) return;
            const newName=next.trim();
            if(newName && sites.some(x=>x!==old && x.toLowerCase()===newName.toLowerCase())){alert('Website already exists.');return;}
            if(!confirm((newName?'Rename':'Delete')+' website "'+old+'"? This also updates matching clips.'))return;
            try {
                const {error}=await supabaseClient.from('studiohub_global_clips').update({site_name:newName}).eq('site_name',old);
                if(error) throw error;
                saveCustomClipWebsites(getCustomClipWebsites().filter(x=>x!==old).concat(newName?[newName]:[]));
                _allKnownSites=_allKnownSites.filter(x=>x!==old);
                if(newName)_allKnownSites.push(newName);
                if(currentClipSiteFilter===old)currentClipSiteFilter=newName||null;
                await renderClipsSiteFilterBar();fetchYTClips(true);
            } catch(e){alert('Could not update website: '+(e.message||e));}
        }

        function filterClipsBySite(siteName) {
            currentClipSiteFilter = siteName;
            syncClipsHeroForFilters();
            renderClipsSiteFilterBar();
            fetchYTClips(true);
        }


function filterClipsByModel(modelId) {
    if (currentModelClipFilter === modelId) {
        currentModelClipFilter = null;
    } else {
        currentModelClipFilter = modelId;
    }
    
    // Show hero only when no model filter is active
    syncClipsHeroForFilters();
    renderClipsModelCarousel(); // Update rings/active state visually
    fetchYTClips(true);         // Fetch clips with the new filter
}

        async function fetchYTClips(reset = false) {
            syncClipsHeroForFilters();
            if (isFetchingClips) return;
            const searchInput = document.getElementById('ytClipSearch');
            const searchVal = searchInput ? searchInput.value.toLowerCase() : '';

            if (reset) {
                ytClipsPage = 0;
                hasMoreClips = true;
                ytGlobalClips = [];
                document.getElementById('ytClipsGrid').innerHTML = '';
            }
            if (!hasMoreClips) return;

            isFetchingClips = true;
            const sentinel = document.getElementById('ytClipsSentinel');
            const showMoreContainer = document.getElementById('ytClipsShowMoreContainer');
            const showMoreBtn = document.getElementById('ytClipsShowMoreBtn');
            if (sentinel) sentinel.classList.remove('hidden');
            if (showMoreContainer) showMoreContainer.classList.add('hidden');
            if (showMoreBtn) { showMoreBtn.disabled = true; showMoreBtn.innerHTML = '<svg class="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg> Loading...'; }
            
            try {
                // FIXED QUERY HERE: Added 'tags' to the cards select so the filter can see them
                let query = supabaseClient.from('studiohub_global_clips').select('*, cards:studiohub_models(id, title, main_image_url, tags)').order('created_at', { ascending: window.onlyClipsSortOrder === 'oldest' });
                
                if (currentCategoryFilter) {
                    // Match clips where the legacy category_id matches OR the category_ids array contains the selected category
                    query = query.or(`category_id.eq.${currentCategoryFilter},category_ids.cs.{${currentCategoryFilter}}`);
                }
                if (searchVal) {
                    // Find all model IDs whose name matches the search term
                    const matchingModelIds = (allLoadedCards || [])
                        .filter(c => c.title && c.title.toLowerCase().includes(searchVal))
                        .map(c => c.id);

                    if (matchingModelIds.length > 0) {
                        // Build an OR filter: title matches OR card_id/card_ids matches any of the model IDs
                        const modelOrParts = matchingModelIds.flatMap(id => [
                            `card_id.eq.${id}`,
                            `card_ids.cs.{${id}}`
                        ]);
                        const orString = [`title.ilike.%${searchVal}%`, ...modelOrParts].join(',');
                        query = query.or(orString);
                    } else {
                        // No model name matches — fall back to title-only search
                        query = query.ilike('title', `%${searchVal}%`);
                    }
                }
                // FIX: filter by card_id OR card_ids array contains the selected model
                if (currentModelClipFilter) query = query.or(`card_id.eq.${currentModelClipFilter},card_ids.cs.{${currentModelClipFilter}}`);
                if (currentClipSiteFilter) query = query.eq('site_name', currentClipSiteFilter);
                // Server-side tag filter: use ilike to match the tag within the comma-separated tags string
                if (currentClipTagFilter) { const names=clipHierarchyFilterNames(currentClipTagFilter); query=query.or(names.map(t=>'tags.ilike.%'+t.replace(/[%,()]/g,'')+'%').join(',')); }
                
                query = query.range(ytClipsPage * YT_CLIPS_PER_PAGE, (ytClipsPage + 1) * YT_CLIPS_PER_PAGE - 1);

                const { data, error } = await query;
                if (error) {
                    console.error("Supabase Query Error:", error);
                    throw error;
                }
                
                if (data) {
                    if (data.length === 0 && reset) {
                        document.getElementById('ytClipsGrid').innerHTML = '<div class="col-span-full py-20 text-center text-slate-500 font-bold">No clips found. Upload one!</div>';
                    }

                    if (data.length < YT_CLIPS_PER_PAGE) hasMoreClips = false;

                    // Deduplicate: only add clips whose IDs are not already in ytGlobalClips
                    if (reset) {
                        ytGlobalClips = data;
                    } else {
                        const existingIds = new Set(ytGlobalClips.map(c => c.id));
                        const newClips = data.filter(c => !existingIds.has(c.id));
                        ytGlobalClips = [...ytGlobalClips, ...newClips];
                    }

                    renderClipTagsDropdown();
                    renderYTClipsGrid(reset);
                    renderClipsSiteFilterBar();
                    ytClipsPage++;
                }
            } catch(e) { 
                console.error("Error fetching global clips", e); 
                document.getElementById('ytClipsGrid').innerHTML = '<div class="col-span-full py-20 text-center text-red-500 font-bold">Error loading clips. Check console.</div>';
            }
            
            isFetchingClips = false;
            if (sentinel) sentinel.classList.add('hidden');
            // Show the "Show More" button only if there are more clips to load
            if (showMoreContainer) {
                if (hasMoreClips) {
                    showMoreContainer.classList.remove('hidden');
                } else {
                    showMoreContainer.classList.add('hidden');
                }
            }
            if (showMoreBtn) { showMoreBtn.disabled = false; showMoreBtn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg> Show More'; }
        }

let clipBulkMode = false;
const clipBulkSelected = new Set();
function refreshClipBulkUI() {
 const n=clipBulkSelected.size;
 document.getElementById('clipBulkCount').textContent=n+' selected';
 document.getElementById('clipBulkModeBtn').textContent=clipBulkMode?'Exit Selection':'Select Multiple';
 document.getElementById('clipBulkToolbar').classList.toggle('bulk-sticky-active',clipBulkMode);
 for(const id of ['clipBulkSelectAll','clipBulkClear','clipBulkEditBtn']) document.getElementById(id).classList.toggle('hidden',!clipBulkMode);
 document.getElementById('clipBulkEditBtn').disabled=!n;
 document.querySelectorAll('#ytClipsGrid [data-clip-id]').forEach(card=>{
  const selected=clipBulkSelected.has(card.dataset.clipId);
  card.classList.toggle('clip-bulk-selected',selected);
  const check=card.querySelector('.clip-bulk-check'); if(check)check.textContent=selected?'✓':'';
 });
}
function toggleClipBulkMode(){clipBulkMode=!clipBulkMode;clipBulkSelected.clear();document.getElementById('ytClipsGrid').classList.toggle('clip-bulk-active',clipBulkMode);refreshClipBulkUI();}
function toggleClipBulkSelected(id){if(!clipBulkMode)clipBulkMode=true;document.getElementById('ytClipsGrid').classList.add('clip-bulk-active');id=String(id);if(clipBulkSelected.has(id))clipBulkSelected.delete(id);else clipBulkSelected.add(id);refreshClipBulkUI();}
function selectAllVisibleClips(){document.querySelectorAll('#ytClipsGrid [data-clip-id]').forEach(c=>clipBulkSelected.add(c.dataset.clipId));refreshClipBulkUI();}
function clearClipBulkSelection(){clipBulkSelected.clear();refreshClipBulkUI();}
function clipBulkTags(clip){return String(clip.tags||'').split(',').map(t=>t.trim()).filter(Boolean);}
function openClipBulkEdit(){
 if(!clipBulkSelected.size)return;
 const tags=new Set();ytGlobalClips.forEach(c=>clipBulkTags(c).forEach(t=>tags.add(t)));
 if(typeof _allKnownClipTags!=='undefined') _allKnownClipTags.forEach(t=>tags.add(t));
 const modal=document.getElementById('clipBulkModal');
 document.getElementById('clipBulkModalCount').textContent=clipBulkSelected.size;
 document.getElementById('clipBulkTagInput').value='';
 document.getElementById('clipBulkTagMode').value='add';
 document.getElementById('clipBulkCategoryMode').value='keep';
 const cat=document.getElementById('clipBulkCategories');cat.replaceChildren();
 (typeof clipCategories!=='undefined'?clipCategories:[]).forEach(c=>{const l=document.createElement('label');l.className='flex items-center gap-2 text-xs font-semibold p-2 rounded-lg border border-slate-200 dark:border-slate-600';const cb=document.createElement('input');cb.type='checkbox';cb.value=c.id;cb.className='clip-bulk-cat';cb.addEventListener('change',()=>{const mode=document.getElementById('clipBulkCategoryMode');if(cb.checked&&mode.value==='keep')mode.value='add';});l.append(cb,document.createTextNode(c.name));cat.append(l);});
 const suggestions=document.getElementById('clipBulkTagSuggestions');suggestions.replaceChildren();
 [...tags].sort((a,b)=>a.localeCompare(b)).forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.className='px-2 py-1 rounded-full border border-slate-300 dark:border-slate-600 text-xs';b.onclick=()=>{const input=document.getElementById('clipBulkTagInput');const arr=input.value.split(',').map(x=>x.trim()).filter(Boolean);if(!arr.some(x=>x.toLowerCase()===t.toLowerCase()))arr.push(t);input.value=arr.join(', ');b.classList.add('bg-[#7fe826]','text-black');};suggestions.append(b);});
 modal.classList.add('active');
}
function closeClipBulkEdit(){document.getElementById('clipBulkModal').classList.remove('active');}
async function saveClipBulkEdit(){
 const btn=document.getElementById('clipBulkSave');const tagMode=document.getElementById('clipBulkTagMode').value;
 let categoryMode=document.getElementById('clipBulkCategoryMode').value;
 const chosenTags=[...new Set(document.getElementById('clipBulkTagInput').value.split(',').map(t=>t.trim()).filter(Boolean))];
 const cats=[...document.querySelectorAll('.clip-bulk-cat:checked')].map(c=>Number(c.value));
 // Selecting category checkboxes is an explicit request to add them.
 if(cats.length&&categoryMode==='keep')categoryMode='add';
 if(tagMode==='keep'&&categoryMode==='keep'){alert('Choose a tag or category change first.');return;}
 if(categoryMode==='replace'&&!cats.length&&!confirm('Remove all categories from selected clips?'))return;
 if(tagMode==='replace'&&!chosenTags.length&&!confirm('Remove all tags from selected clips?'))return;
 if(!confirm('Update '+clipBulkSelected.size+' selected clips?'))return;
 btn.disabled=true;btn.textContent='Saving…';let done=0;const errors=[];
 try{
  for(const id of clipBulkSelected){
   let clip=ytGlobalClips.find(c=>String(c.id)===id);
   if(!clip){const lookup=await supabaseClient.from('studiohub_global_clips').select('*').eq('id',id).single();if(lookup.error){errors.push(id+': '+lookup.error.message);continue;}clip=lookup.data;} 
   const update={};
   if(tagMode!=='keep'){
    const existing=clipBulkTags(clip);
    const next=tagMode==='replace'?chosenTags:tagMode==='add'?[...existing,...chosenTags.filter(t=>!existing.some(x=>x.toLowerCase()===t.toLowerCase()))]:existing.filter(t=>!chosenTags.some(x=>x.toLowerCase()===t.toLowerCase()));
    update.tags=next.join(', ');
   }
   if(categoryMode!=='keep'){
    const old=[...new Set([...(Array.isArray(clip.category_ids)?clip.category_ids:[]),clip.category_id].filter(x=>x!=null).map(Number))];
    const next=categoryMode==='replace'?cats:categoryMode==='add'?[...new Set([...old,...cats])]:old.filter(c=>!cats.includes(c));
    update.category_ids=next.length?next:null;update.category_id=next[0]||null;
   }
   const {data:saved,error}=await supabaseClient.from('studiohub_global_clips').update(update).eq('id',clip.id).select('id,category_id,category_ids,tags');
   if(error){errors.push(id+': '+error.message);continue;}
   if(!saved||!saved.length){errors.push(id+': database did not confirm an updated row');continue;}
   Object.assign(clip,saved[0]);done++;
  }
  if(errors.length)alert('Updated '+done+' clips. Failed: '+errors.join('; '));
  else {closeClipBulkEdit();clipBulkSelected.clear();clipBulkMode=false;document.getElementById('ytClipsGrid').classList.remove('clip-bulk-active');}
  await fetchYTClips(true);refreshClipBulkUI();
 }finally{btn.disabled=false;btn.textContent='Save Changes';}
}
function escapeClipSubtag(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function renderYTClipsGrid(clearFirst = false) {
            const grid = document.getElementById('ytClipsGrid');
            if (clearFirst && grid) grid.innerHTML = '';

            // Track how many items are already rendered to avoid duplicates.
            // When clearFirst=true, render all; otherwise only render items after the already-rendered count.
            const alreadyRendered = clearFirst ? 0 : (grid ? grid.children.length : 0);
            let itemsToRender = ytGlobalClips.slice(alreadyRendered);

            // --- TAG FILTERING LOGIC ---
            if (currentClipTagFilter) {
                itemsToRender = itemsToRender.filter(clip => {
                    let tagString = clip.tags || (clip.cards ? clip.cards.tags : '');
                    if (typeof tagString === 'string') {
                        const tagsArray = tagString.split(',').map(t => t.trim().toLowerCase());
                        return clipHierarchyFilterNames(currentClipTagFilter).some(t=>tagsArray.includes(t.toLowerCase()));
                    } else if (Array.isArray(tagString)) {
                        return tagString.some(t => clipHierarchyFilterNames(currentClipTagFilter).some(n=>t.toLowerCase()===n.toLowerCase()));
                    }
                    return false;
                });
            }

            if (!itemsToRender || itemsToRender.length === 0) {
                if (clearFirst && grid) {
                    grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-500 font-medium">No clips found matching this filter.</div>`;
                }
                return;
            }

            const html = itemsToRender.map(clip => {
                const hasModel = !!(clip.card_id || (Array.isArray(clip.card_ids) && clip.card_ids.length));
                const modelName = clip.cards ? clip.cards.title : (hasModel ? 'Unknown Model' : null);
                // Show only explicitly assigned subtags beside the model name.
                const clipSubtags = clipHierarchyTokens(clip.tags || (clip.cards ? clip.cards.tags : ''))
                    .filter(tag => !!clipHierarchyParent(tag));
                const clipSubtagHtml = clipSubtags.map(tag => `<span class="clip-card-subtag" title="Subtag: ${escapeClipSubtag(tag)}">${escapeClipSubtag(tag)}</span>`).join('');
                
                // --- AVATAR LOOKUP LOGIC ---
                let avatarUrl = clip.cards ? optimizeMediaUrl(clip.cards.main_image_url, false, 100) : '';
                const fullCard = allLoadedCards.find(c => c.id === clip.card_id);
                if (fullCard && fullCard.related_images_with_tags) {
                    const avatarAsset = fullCard.related_images_with_tags.find(a => {
                        const t = typeof a === 'string' ? '' : (a.tags || '');
                        return t.toLowerCase().includes('avatar');
                    });
                    if (avatarAsset) {
                        avatarUrl = optimizeMediaUrl(avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset, false, 100);
                    }
                }

                const clipUrl = optimizeMediaUrl(clip.url, true);
                const dateStr = new Date(clip.created_at).toLocaleDateString();

                // Flag clips that need duration backfilled (null, blank, or '0:00')
                const needsDuration = !clip.duration || clip.duration === '0:00';
                return `
                    <div class="flex flex-col gap-3 group clip-bulk-card ${clipBulkSelected.has(String(clip.id)) ? 'clip-bulk-selected' : ''}" data-clip-id="${clip.id}">
                        <div class="relative w-full aspect-video bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm cursor-pointer" onclick="clipBulkMode ? toggleClipBulkSelected(${clip.id}) : openYTPlayer(${clip.id})">
<button type="button" class="clip-bulk-check" onclick="event.stopPropagation(); toggleClipBulkSelected(${clip.id})" title="Select clip">${clipBulkSelected.has(String(clip.id)) ? '✓' : ''}</button>
                            <span class="clip-bulk-heart">${favHeart("clip",clip.id,clip.title || "Clip",clip.url,clip.card_id)}</span>
                            <video data-src="${clipUrl}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 lazy-clip-thumb" muted loop playsinline webkit-playsinline preload="none"
                                data-clip-id="${clip.id}" ${needsDuration ? 'data-needs-duration="1"' : ''}></video>
                            <div class="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] font-bold px-1.5 py-0.5 rounded shadow-sm" id="dur-badge-${clip.id}">${clip.duration && clip.duration !== '0:00' ? clip.duration : '0:00'}</div>
                            <div class="clip-thumb-actions" onclick="event.stopPropagation()">
                                <button type="button" onclick="event.stopPropagation(); openYTEditModal(${clip.id})" title="Edit clip" aria-label="Edit clip" class="clip-thumb-action">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z"/></svg>
                                </button>
                                <button type="button" onclick="event.stopPropagation(); deleteOnlyClip(${clip.id})" title="Delete clip" aria-label="Delete clip" class="clip-thumb-action clip-thumb-delete">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v7m4-7v7"/></svg>
                                </button>
                            </div>
                            <button type="button" onclick="event.stopPropagation(); openSaveToPlaylistModal(${clip.id})" class="clip-thumb-bookmark" title="Save to Playlist" aria-label="Save to playlist">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-3.5L5 21V5z"/></svg>
                            </button>
                        </div>
                        
                        <div class="flex gap-3 px-1">
                            ${hasModel || avatarUrl ? `<img src="${avatarUrl}" 
                                 onclick="${clip.card_id ? `openModelById(${clip.card_id})` : ''}" 
                                 class="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 mt-0.5 ${clip.card_id ? 'cursor-pointer hover:scale-110' : 'cursor-default'} transition-transform shadow-sm flex-shrink-0" 
                                 onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2212%22 fill=%22%23cbd5e1%22/></svg>'" 
                                 title="${modelName ? 'View ' + modelName : ''}">` : `<div class="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 border border-slate-200 dark:border-slate-700 mt-0.5 flex-shrink-0 flex items-center justify-center"><svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg></div>`}
                            
                            <div class="flex flex-col min-w-0">
                                <h4 class="font-bold text-slate-900 dark:text-white text-sm line-clamp-2 leading-tight cursor-pointer hover:text-[#7fe826] transition-colors" 
                                    onclick="openYTPlayer(${clip.id})">${clip.title}</h4>
                                
                                ${modelName ? `<span class="text-xs text-slate-500 dark:text-slate-400 mt-1 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors font-medium w-max" 
                                      onclick="${clip.card_id ? `openModelById(${clip.card_id})` : ''}" 
                                      title="View ${modelName}">${modelName}</span>` : `<span class="text-xs text-slate-400 dark:text-slate-600 mt-1 font-medium w-max italic">No model assigned</span>`}
                                
                                ${clipSubtagHtml ? `<div class="clip-card-subtags" aria-label="Clip subtags">${clipSubtagHtml}</div>` : ''}
                                <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                    <span>${clip.views || 0} views</span><span>•</span><span>${dateStr}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            if(grid) {
                grid.insertAdjacentHTML('beforeend', html);
                // Backfill real durations for any clips that have '0:00' or no duration stored
                backfillClipDurations();
                // Initialize lazy thumbnails for newly added cards (Safari-safe)
                initLazyClipThumbs();
            }
        }

        // Delete from persistent Supabase records only after explicit confirmation.
        async function deleteOnlyClip(id) {
            const clip = ytGlobalClips.find(c => String(c.id) === String(id));
            if (!clip) return;
            if (!window.confirm(`Permanently delete "${clip.title || 'this clip'}"? This cannot be undone.`)) return;
            const button = document.querySelector(`#ytClipsGrid [data-clip-id="${id}"] .clip-thumb-delete`);
            if (button) button.disabled = true;
            try {
                const { error } = await supabaseClient.from('studiohub_global_clips').delete().eq('id', id);
                if (error) throw error;
                ytGlobalClips = ytGlobalClips.filter(c => String(c.id) !== String(id));
                document.querySelectorAll(`#ytClipsGrid [data-clip-id="${id}"]`).forEach(card => card.remove());
                const grid = document.getElementById('ytClipsGrid');
                if (grid && !grid.querySelector('[data-clip-id]')) {
                    grid.innerHTML = '<div class="col-span-full py-20 text-center text-slate-500 font-medium">No clips found.</div>';
                }
                if (typeof showToast === 'function') showToast('Clip deleted');
            } catch (error) {
                console.error('Failed to delete clip:', error);
                alert('Could not delete this clip. Please try again.');
                if (button) button.disabled = false;
            }
        }

        // ── In-place update of a single clip card in the grid ──────────────────
        // Called after an edit save so the UI updates instantly without
        // re-fetching or resetting the entire feed or scroll position.
        function updateClipCardInPlace(clipId, updatedClip) {
            const card = document.querySelector(`#ytClipsGrid [data-clip-id="${clipId}"]`);
            if (!card) return; // card not currently rendered — nothing to do

            // 1. Title
            const titleEl = card.querySelector('h4');
            if (titleEl) titleEl.textContent = updatedClip.title || '';

            // 2. Model name label + avatar image
            const hasUpdatedModel = !!(updatedClip.card_id || (Array.isArray(updatedClip.card_ids) && updatedClip.card_ids.length));
            const modelName = updatedClip.cards ? updatedClip.cards.title : (hasUpdatedModel ? 'Unknown Model' : null);
            const modelSpan = card.querySelector('span.text-xs.font-medium.w-max');
            if (modelSpan) {
                modelSpan.textContent = modelName || 'No model assigned';
                modelSpan.title = modelName ? 'View ' + modelName : '';
                modelSpan.className = modelName
                    ? 'text-xs text-slate-500 dark:text-slate-400 mt-1 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors font-medium w-max'
                    : 'text-xs text-slate-400 dark:text-slate-600 mt-1 font-medium w-max italic';
                const newCardId = updatedClip.card_id || null;
                modelSpan.setAttribute('onclick', newCardId ? `openModelById(${newCardId})` : '');
            }

            // Resolve avatar URL the same way renderYTClipsGrid does
            let avatarUrl = updatedClip.cards ? optimizeMediaUrl(updatedClip.cards.main_image_url, false, 100) : '';
            const primaryCardId = updatedClip.card_id;
            if (primaryCardId) {
                const fullCard = allLoadedCards.find(c => c.id === primaryCardId);
                if (fullCard && fullCard.related_images_with_tags) {
                    const avatarAsset = fullCard.related_images_with_tags.find(a => {
                        const t = typeof a === 'string' ? '' : (a.tags || '');
                        return t.toLowerCase().includes('avatar');
                    });
                    if (avatarAsset) {
                        avatarUrl = optimizeMediaUrl(
                            avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset,
                            false, 100
                        );
                    }
                }
            }
            const avatarImg = card.querySelector('img.rounded-full');
            if (avatarImg) {
                if (avatarUrl) avatarImg.src = avatarUrl;
                avatarImg.title = 'View ' + modelName;
                avatarImg.setAttribute('onclick', primaryCardId ? `openModelById(${primaryCardId})` : '');
            }

            // 3. Video source — only swap if the URL actually changed
            const videoEl = card.querySelector('video');
            const newVideoUrl = optimizeMediaUrl(updatedClip.url, true);
            if (videoEl) {
                // Handle both src= (already loaded) and data-src= (lazy not yet loaded)
                const currentSrc = videoEl.getAttribute('src') || videoEl.getAttribute('data-src') || '';
                if (currentSrc !== newVideoUrl) {
                    if (videoEl.getAttribute('src')) {
                        videoEl.setAttribute('src', newVideoUrl);
                        videoEl.load();
                    } else {
                        // Not yet loaded into viewport — update data-src for when it enters viewport
                        videoEl.setAttribute('data-src', newVideoUrl);
                    }
                }
            }

            // 4. Duration badge
            const durBadge = document.getElementById(`dur-badge-${clipId}`);
            if (durBadge && updatedClip.duration && updatedClip.duration !== '0:00') {
                durBadge.textContent = updatedClip.duration;
                if (videoEl) videoEl.removeAttribute('data-needs-duration');
            }

            // 5. Brief green outline flash so the user can spot which card changed
            card.style.outline = '2px solid #7fe826';
            card.style.borderRadius = '12px';
            card.style.transition = 'outline 0.9s ease, border-radius 0.9s ease';
            setTimeout(() => {
                card.style.outline = '2px solid transparent';
                setTimeout(() => {
                    card.style.outline = '';
                    card.style.borderRadius = '';
                    card.style.transition = '';
                }, 900);
            }, 900);
        }

        // ── Backfill real durations for existing clips ──────────────────────────
        // Reads duration from the <video preload="metadata"> already in the grid,
        // updates the badge in the DOM, syncs ytGlobalClips in memory, and
        // persists to Supabase for any clip that had a missing/zero duration.
        function backfillClipDurations() {
            const videos = document.querySelectorAll('#ytClipsGrid video[data-needs-duration="1"]');
            if (!videos.length) return;

            videos.forEach(vid => {
                const clipId = parseInt(vid.dataset.clipId);
                if (!clipId) return;

                const applyDuration = () => {
                    const secs = vid.duration;
                    if (!secs || !isFinite(secs) || secs <= 0) return;

                    const mmss = _secondsToMMSS(secs);

                    // 1. Update the badge in the DOM immediately
                    const badge = document.getElementById('dur-badge-' + clipId);
                    if (badge) badge.textContent = mmss;

                    // 2. Mark as done so we don't repeat
                    vid.removeAttribute('data-needs-duration');

                    // 3. Sync in-memory ytGlobalClips
                    const memClip = ytGlobalClips.find(c => c.id === clipId);
                    if (memClip) memClip.duration = mmss;

                    // 4. Persist to Supabase (fire-and-forget)
                    supabaseClient
                        .from('studiohub_global_clips')
                        .update({ duration: mmss })
                        .eq('id', clipId)
                        .then(({ error }) => {
                            if (error) console.warn('Duration backfill failed for clip', clipId, error);
                        });
                };

                // For lazy-loaded videos, we need src set first — defer until src is populated
                const tryApply = () => {
                    if (!vid.src && vid.dataset.src) {
                        // Not yet loaded into viewport — set src so metadata can load
                        vid.src = vid.dataset.src;
                        vid.load();
                        vid.preload = 'metadata';
                    }
                    if (vid.readyState >= 1) {
                        applyDuration();
                    } else {
                        vid.addEventListener('loadedmetadata', applyDuration, { once: true });
                    }
                };
                tryApply();
            });
        }
        // ─────────────────────────────────────────────────────────────────────

        // ── SAFARI-SAFE LAZY CLIP THUMBNAIL LOADER ───────────────────────────
        // On iOS/Safari, setting src= on many <video> elements simultaneously
        // causes black-screen broken states. Instead, we use data-src and only
        // assign src when the card enters the viewport (IntersectionObserver),
        // and only add hover-play on non-touch devices.
        let _lazyClipObserver = null;
        const _isTouchDevice = () => ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

        function initLazyClipThumbs() {
            if (!('IntersectionObserver' in window)) {
                // Fallback: just set src directly (old browsers)
                document.querySelectorAll('#ytClipsGrid video.lazy-clip-thumb[data-src]').forEach(v => {
                    if (!v.src && v.dataset.src) { v.src = v.dataset.src; }
                });
                return;
            }

            if (!_lazyClipObserver) {
                _lazyClipObserver = new IntersectionObserver((entries) => {
                    entries.forEach(entry => {
                        const vid = entry.target;
                        if (entry.isIntersecting && !vid.src && vid.dataset.src) {
                            vid.src = vid.dataset.src;
                            vid.load(); // Required by Safari to recognise new src
                            // On non-touch (desktop), add hover play/pause
                            if (!_isTouchDevice()) {
                                vid.closest('.group')?.addEventListener('mouseenter', () => safePlayVideo(vid), { passive: true });
                                vid.closest('.group')?.addEventListener('mouseleave', () => safePauseVideo(vid), { passive: true });
                            }
                        }
                    });
                }, { rootMargin: '200px' });
            }

            // Observe all unloaded thumbnails
            document.querySelectorAll('#ytClipsGrid video.lazy-clip-thumb[data-src]').forEach(v => {
                if (!v.src) _lazyClipObserver.observe(v);
            });
        }
        // ─────────────────────────────────────────────────────────────────────

        function handleClipsScroll(el) {
            // Replaced by "Show More" button — infinite scroll disabled.
        }

        // --- Model Linking inside YT Upload Modal (Multi-Model) ---
        // Internal state: array of {id, name, imgUrl}
        let _selectedModels = [];

        function _renderSelectedModelChips() {
            const chipsEl = document.getElementById('selectedModelsChips');
            const hiddenInput = document.getElementById('selectedModelId');
            if (!chipsEl) return;
            chipsEl.innerHTML = _selectedModels.map(m => `
                <span class="inline-flex items-center gap-1.5 bg-[#7fe826]/15 border border-[#7fe826]/40 text-slate-800 dark:text-white text-xs font-bold rounded-full pl-1 pr-2 py-1">
                    <img src="${optimizeMediaUrl(m.imgUrl, false, 60)}" class="w-5 h-5 rounded-full object-cover flex-shrink-0">
                    ${m.name}
                    <button type="button" onclick="removeModelChip(${m.id})" class="ml-0.5 text-slate-400 hover:text-red-500 transition-colors leading-none" title="Remove">&times;</button>
                </span>
            `).join('');
            // Store comma-separated IDs in hidden input (first id = primary for backward compat)
            hiddenInput.value = _selectedModels.map(m => m.id).join(',');
        }

        function searchModelsForAssign() {
            const input = document.getElementById('modelSearchInputModal').value.toLowerCase();
            const resultsContainer = document.getElementById('modelSearchResults');
            if (input.length < 1) { resultsContainer.classList.add('hidden'); return; }
            // Exclude already-selected models from results
            const selectedIds = new Set(_selectedModels.map(m => m.id));
            const matches = allLoadedCards.filter(c => c.title && c.title.toLowerCase().includes(input) && !selectedIds.has(c.id));
            if (matches.length > 0) {
                resultsContainer.innerHTML = matches.map(m => {
                    let avatarUrl = m.main_image_url;
                    if (m.related_images_with_tags) {
                        const avatarAsset = m.related_images_with_tags.find(a => {
                            const t = typeof a === 'string' ? '' : (a.tags || '');
                            return t.toLowerCase().includes('avatar');
                        });
                        if (avatarAsset) avatarUrl = avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset;
                    }
                    return `
                        <button type="button" onclick="selectModelForClip(${m.id}, '${m.title.replace(/'/g, "\\'")}', '${avatarUrl}')" class="flex items-center gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left w-full border-b border-slate-100 dark:border-slate-700 last:border-0">
                            <img src="${optimizeMediaUrl(avatarUrl, false, 100)}" class="w-8 h-8 rounded-full object-cover">
                            <span class="font-bold text-sm text-slate-800 dark:text-white">${m.title}</span>
                        </button>
                    `;
                }).join('');
                resultsContainer.classList.remove('hidden');
            } else {
                resultsContainer.innerHTML = `<div class="p-4 text-sm text-slate-500 text-center">No models found.</div>`;
                resultsContainer.classList.remove('hidden');
            }
        }

        function selectModelForClip(id, name, imgUrl) {
            // Add to multi-selection if not already present
            if (!_selectedModels.find(m => m.id === id)) {
                _selectedModels.push({ id, name, imgUrl });
                _renderSelectedModelChips();
            }
            // Clear search
            const input = document.getElementById('modelSearchInputModal');
            input.value = '';
            document.getElementById('modelSearchResults').classList.add('hidden');
            input.focus();
        }

        function removeModelChip(id) {
            _selectedModels = _selectedModels.filter(m => m.id !== id);
            _renderSelectedModelChips();
        }

        function clearSelectedModel() {
            _selectedModels = [];
            _renderSelectedModelChips();
            const input = document.getElementById('modelSearchInputModal');
            input.value = '';
            document.getElementById('modelSearchResults').classList.add('hidden');
        }

       
let editingClipId = null; // Track if we are editing

        // Clip tags reuse the Models tab's existing tag vocabulary.
        let sharedClipSelectedTags = new Set();
        function sharedClipTagsValue() { return [...sharedClipSelectedTags].join(', '); }
        function setSharedClipTags(value) {
            sharedClipSelectedTags = new Set(String(value || '').split(',').map(x=>x.trim()).filter(Boolean));
            const search = document.getElementById('sharedClipTagSearch'); if(search) search.value='';
            renderSharedClipTags();
        }
        function toggleSharedClipTag(tag) {
            if(sharedClipSelectedTags.has(tag)) sharedClipSelectedTags.delete(tag);
            else sharedClipSelectedTags.add(tag);
            renderSharedClipTags();
        }
        async function createSharedClipTag() {
            const input = document.getElementById('sharedClipTagSearch');
            const button = document.getElementById('sharedClipTagCreateBtn');
            const status = document.getElementById('sharedClipTagCreateStatus');
            const name = (input?.value || '').trim().replace(/\s+/g, ' ');
            if (!name || !input || button?.disabled) return;
            if (name.length > 80) { if(status) status.textContent='Maximum 80 characters.'; return; }
            const existing = _getAllModelTags().find(t => t.toLowerCase() === name.toLowerCase());
            if (existing) {
                sharedClipSelectedTags.add(existing);
            } else {
                button.disabled = true;
                if(status) status.textContent = 'Saving to Supabase…';
                try {
                    const saved = await persistModelTag(name);
                    if (!saved) { if(status) status.textContent = 'Could not save tag.'; return; }
                    sharedClipSelectedTags.add(name);
                    if(status) status.textContent = 'Tag saved and selected.';
                    renderNewModelTags();
                    renderEditModelTags();
                } catch (err) {
                    console.error('Clip tag creation failed:', err);
                    if(status) status.textContent = 'Could not save tag.';
                    return;
                } finally { button.disabled = false; }
            }
            input.value = '';
            renderSharedClipTags();
        }
        function renderSharedClipTags() {
            const options=document.getElementById('sharedClipTagOptions'), selected=document.getElementById('sharedClipTagSelected');
            if(!options||!selected) return;
            const query=(document.getElementById('sharedClipTagSearch')?.value||'').trim().toLowerCase();
            const vocabulary=typeof _getAllModelTags==='function'?_getAllModelTags():[];
            const tags=[...new Set([...vocabulary,...sharedClipSelectedTags])].sort((a,b)=>a.localeCompare(b));
            const createBtn=document.getElementById('sharedClipTagCreateBtn');
            if(createBtn) createBtn.classList.toggle('hidden', !query || tags.some(t=>t.toLowerCase()===query));
            const status=document.getElementById('sharedClipTagCreateStatus');
            if(status && !query && status.textContent==='Maximum 80 characters.') status.textContent='';
            const chip=(tag,active)=>{const b=document.createElement('button');b.type='button';b.textContent=tag+(active?' ×':' +');b.className='px-2.5 py-1 rounded-full text-xs font-bold border '+(active?'bg-[#7fe826] text-black border-[#7fe826]':'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-white border-slate-200 dark:border-slate-600');b.addEventListener('click',()=>toggleSharedClipTag(tag));return b;};
            selected.replaceChildren(...[...sharedClipSelectedTags].map(t=>chip(t,true)));
            options.replaceChildren(...tags.filter(t=>!sharedClipSelectedTags.has(t)&&t.toLowerCase().includes(query)).map(t=>chip(t,false)));
            if(!options.childNodes.length) options.textContent=query?'No matching model tags':'No more tags available';
        }
        function openYTEditModal(id) {
            const clip = ytGlobalClips.find(c => String(c.id) === String(id));
            if (!clip) return;

            editingClipId = clip.id;
            setSharedClipTags(clip.tags);
            
            // 1. Populate standard fields
            document.getElementById('ytClipTitle').value = clip.title;
            document.getElementById('ytPlayerEditBtn').onclick = () => openYTEditModal(id);
            document.getElementById('ytClipUrl').value = clip.url;
            document.getElementById('ytClipDuration').value = clip.duration || '0:00';

            // Multi-category: support both legacy category_id and new category_ids array
            const catIds = Array.isArray(clip.category_ids) && clip.category_ids.length
                ? clip.category_ids
                : (clip.category_id ? [clip.category_id] : []);
            setClipCategories(catIds);
            
            // 2. Populate the Model(s)
            clearSelectedModel();
            const clipModelIds = Array.isArray(clip.card_ids) && clip.card_ids.length
                ? clip.card_ids
                : (clip.card_id ? [clip.card_id] : []);
            clipModelIds.forEach(mid => {
                const modelCard = allLoadedCards.find(c => c.id === mid) || (clip.cards && clip.cards.id === mid ? clip.cards : null);
                if (!modelCard) return;
                let avatarUrl = modelCard.main_image_url;
                if (modelCard.related_images_with_tags) {
                    const avatarAsset = modelCard.related_images_with_tags.find(a => {
                        const t = typeof a === 'string' ? '' : (a.tags || '');
                        return t.toLowerCase().includes('avatar');
                    });
                    if (avatarAsset) avatarUrl = avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset;
                }
                selectModelForClip(mid, modelCard.title, avatarUrl);
            });

            // 3. Pre-fill site name
            const siteNameEl = document.getElementById('ytClipSiteName');
            if (siteNameEl) siteNameEl.value = clip.site_name || '';

            // 4. Update Modal Text for Editing
            document.querySelector('#ytUploadModal h3').textContent = 'Edit Clip';
            const _submitBtn = document.getElementById('ytUploadSubmitBtn');
            if (_submitBtn) _submitBtn.textContent = 'Save Changes';

            // Open the edit form. If the player is currently open, stack on top of it;
            // otherwise open normally (e.g. triggered directly from the clip grid).
            const uploadModal = document.getElementById('ytUploadModal');
            const playerModal = document.getElementById('ytPlayerModal');
            const playerIsOpen = playerModal && playerModal.classList.contains('active');
            if (playerIsOpen) {
                uploadModal.style.zIndex = '200';
                uploadModal.dataset.openedFromPlayer = 'true';
            } else {
                uploadModal.style.zIndex = '';
                uploadModal.dataset.openedFromPlayer = '';
            }
            uploadModal.classList.add('active');
        }

        // ── Upload Mode Toggle ──────────────────────────────────────────────────
        let _ytUploadMode = 'single'; // 'single' | 'bulk'

        function setYTUploadMode(mode) {
            _ytUploadMode = mode;
            const singleBtn = document.getElementById('ytSingleModeBtn');
            const bulkBtn   = document.getElementById('ytBulkModeBtn');
            const singleSec = document.getElementById('ytSingleUrlSection');
            const bulkSec   = document.getElementById('ytBulkUrlSection');
            const submitBtn = document.getElementById('ytUploadSubmitBtn');
            const titleField = document.getElementById('ytClipTitle');
            const singleInput = document.getElementById('ytClipUrl');

            const activeClass   = ['bg-white','dark:bg-slate-700','text-slate-800','dark:text-white','shadow-sm'];
            const inactiveClass = ['text-slate-500','dark:text-slate-400','hover:text-slate-700','dark:hover:text-slate-200'];

            if (mode === 'single') {
                singleBtn.classList.add(...activeClass);
                singleBtn.classList.remove(...inactiveClass);
                bulkBtn.classList.remove(...activeClass);
                bulkBtn.classList.add(...inactiveClass);
                singleSec.classList.remove('hidden');
                bulkSec.classList.add('hidden');
                if (singleInput) singleInput.required = true;
                if (titleField) titleField.required = true;
                if (submitBtn) submitBtn.textContent = 'Upload Clip';
            } else {
                bulkBtn.classList.add(...activeClass);
                bulkBtn.classList.remove(...inactiveClass);
                singleBtn.classList.remove(...activeClass);
                singleBtn.classList.add(...inactiveClass);
                bulkSec.classList.remove('hidden');
                singleSec.classList.add('hidden');
                if (singleInput) singleInput.required = false;
                if (titleField) titleField.required = false;
                if (submitBtn) submitBtn.textContent = 'Upload All Clips';
            }
        }

        function updateBulkUrlCount() {
            const raw   = document.getElementById('ytBulkUrls')?.value || '';
            const urls  = parseBulkUrls(raw);
            const badge = document.getElementById('ytBulkUrlCount');
            const msg   = document.getElementById('ytBulkValidationMsg');
            const msgTxt= document.getElementById('ytBulkValidationText');
            if (!badge) return;
            if (urls.length === 0) {
                badge.classList.add('hidden');
                if (msg) msg.classList.add('hidden');
                return;
            }
            badge.classList.remove('hidden');
            badge.textContent = urls.length + (urls.length === 1 ? ' URL' : ' URLs');
            // Validate each looks like a URL
            const invalid = urls.filter(u => {
                try { new URL(u); return false; } catch { return true; }
            });
            if (invalid.length > 0 && msg && msgTxt) {
                msg.classList.remove('hidden');
                msg.classList.remove('text-[#7fe826]');
                msg.classList.add('text-amber-500');
                msgTxt.textContent = invalid.length + ' line(s) don\'t look like valid URLs and will be skipped.';
            } else if (msg) {
                msg.classList.add('hidden');
            }
        }

        function parseBulkUrls(raw) {
            // Split by newlines OR commas, then trim, then filter empty/non-url
            return raw
                .split(/[\n,]+/)
                .map(s => s.trim())
                .filter(s => s.length > 0 && (s.startsWith('http://') || s.startsWith('https://')));
        }

        function _logBulkProgress(msg, type) {
            const log = document.getElementById('ytBulkProgressLog');
            if (!log) return;
            const el = document.createElement('div');
            el.className = type === 'ok'
                ? 'text-[#7fe826]'
                : type === 'err'
                    ? 'text-red-400'
                    : 'text-slate-400 dark:text-slate-500';
            el.textContent = msg;
            log.appendChild(el);
            log.scrollTop = log.scrollHeight;
        }
        // ─────────────────────────────────────────────────────────────────────────

        // Open the existing OnlyClips uploader with the current Close Up model linked.
        // Both direct R2 uploads and manual URL saves use the same selected model IDs.
        function openCloseUpClipUpload() {
            const model = currentActiveModelData;
            if (!model || model.id == null) {
                if (typeof showToast === 'function') showToast('Select a model first');
                return;
            }
            if (typeof clearSelectedModel === 'function') clearSelectedModel();
            openYTUploadModal();
            const image = model.main_image_url || model.image_url || '';
            _selectedModels.push({ id: model.id, name: model.title || 'Current model', imgUrl: image });
            _renderSelectedModelChips();
            const modal = document.getElementById('ytUploadModal');
            if (modal) modal.dataset.closeUpUpload = 'true';
        }

        function openYTUploadModal() { 
            document.getElementById('ytUploadModal').classList.add('active'); 
        }

        // ── Auto-detect video duration from URL ──────────────────────────────
        let _durationProbeTimer = null;

        function _secondsToMMSS(secs) {
            if (!secs || isNaN(secs) || secs <= 0) return '0:00';
            const m = Math.floor(secs / 60);
            const s = Math.floor(secs % 60);
            return m + ':' + (s < 10 ? '0' : '') + s;
        }

        function _setDurationUI(mmss, auto) {
            const display = document.getElementById('ytClipDurationDisplay');
            const hidden  = document.getElementById('ytClipDuration');
            const badge   = document.getElementById('ytDurationBadge');
            const spinner = document.getElementById('ytDurationSpinner');
            if (display) { display.textContent = mmss; display.classList.toggle('text-slate-800', auto); display.classList.toggle('dark:text-slate-200', auto); }
            if (hidden)  hidden.value = mmss;
            if (badge)   badge.classList.toggle('hidden', !auto);
            if (spinner) spinner.classList.add('hidden');
        }

        function autoDetectClipDuration(url) {
            clearTimeout(_durationProbeTimer);
            const spinner = document.getElementById('ytDurationSpinner');
            const badge   = document.getElementById('ytDurationBadge');

            // Reset on empty
            if (!url || !url.trim()) {
                _setDurationUI('0:00', false);
                return;
            }

            // Show spinner while waiting
            if (spinner) spinner.classList.remove('hidden');
            if (badge)   badge.classList.add('hidden');

            // Debounce: only probe after user stops typing for 600ms
            _durationProbeTimer = setTimeout(() => {
                const probe = document.getElementById('ytDurationProbe');
                if (!probe) { if (spinner) spinner.classList.add('hidden'); return; }

                // Clean up old listeners
                probe.onloadedmetadata = null;
                probe.onerror = null;
                probe.src = '';

                probe.onloadedmetadata = () => {
                    const dur = probe.duration;
                    probe.src = ''; // free the resource
                    if (dur && isFinite(dur)) {
                        _setDurationUI(_secondsToMMSS(dur), true);
                    } else {
                        _setDurationUI('0:00', false);
                        if (spinner) spinner.classList.add('hidden');
                    }
                };

                probe.onerror = () => {
                    // CORS or unsupported URL — silently fall back, let user type manually
                    probe.src = '';
                    if (spinner) spinner.classList.add('hidden');
                };

                probe.src = url.trim();
            }, 600);
        }
        // ─────────────────────────────────────────────────────────────────────

        function closeYTUploadModal() { 
            const uploadModal = document.getElementById('ytUploadModal');
            const openedFromPlayer = uploadModal.dataset.openedFromPlayer === 'true';

            uploadModal.classList.remove('active');
            uploadModal.style.zIndex = '';
            uploadModal.dataset.openedFromPlayer = '';
            document.getElementById('ytUploadForm').reset();
            setSharedClipTags('');
            // Reset duration display back to default
            _setDurationUI('0:00', false);
            const badge = document.getElementById('ytDurationBadge');
            if (badge) badge.classList.add('hidden');
            const siteNameEl = document.getElementById('ytClipSiteName');
            if (siteNameEl) siteNameEl.value = '';
            clearSelectedModel();
            setClipCategories([]);  // clear multi-cat selection
            
            // Reset state back to "Upload" mode
            editingClipId = null;
            document.querySelector('#ytUploadModal h3').textContent = 'Upload New Clip';
            // Reset bulk/single mode
            _ytUploadMode = 'single';
            setYTUploadMode('single');
            const bulkTA = document.getElementById('ytBulkUrls');
            if (bulkTA) bulkTA.value = '';
            const bulkBadge = document.getElementById('ytBulkUrlCount');
            if (bulkBadge) bulkBadge.classList.add('hidden');
            const bulkMsg = document.getElementById('ytBulkValidationMsg');
            if (bulkMsg) bulkMsg.classList.add('hidden');
            const bulkProgress = document.getElementById('ytBulkProgressSection');
            if (bulkProgress) bulkProgress.classList.add('hidden');
            const bulkLog = document.getElementById('ytBulkProgressLog');
            if (bulkLog) bulkLog.innerHTML = '';

            // If opened from player, player is still open behind — nothing else needed
            // If NOT from player, do nothing (normal close behaviour)
        }
        // --- YT Player Modal ---
       function openYTPlayer(id) {
    const clip = ytGlobalClips.find(c => String(c.id) === String(id));
    if (!clip) return;
    
    const vidEl = document.getElementById('ytPlayerVideo');
    // Safari requires: pause → clear src → load() → set src → load() → play()
    // Without this sequence, Safari shows a black screen with a slashed play icon.
    try { vidEl.pause(); } catch(e) {}
    vidEl.removeAttribute('src');
    try { vidEl.load(); } catch(e) {}
    // Ensure playsinline is set (required for iOS inline playback)
    vidEl.setAttribute('playsinline', '');
    vidEl.setAttribute('webkit-playsinline', '');
    // Use a <source> element for best Safari codec compatibility
    vidEl.innerHTML = '';
    const srcEl = document.createElement('source');
    // Detect URL type and set appropriate type hint for Safari
    const rawUrl = (clip.url || '').toLowerCase().split('?')[0];
    if (rawUrl.endsWith('.m3u8')) {
        srcEl.type = 'application/x-mpegURL';
    } else if (rawUrl.endsWith('.mp4') || rawUrl.includes('.mp4')) {
        srcEl.type = 'video/mp4';
    } else if (rawUrl.endsWith('.webm')) {
        srcEl.type = 'video/webm';
    } else if (rawUrl.endsWith('.mov')) {
        srcEl.type = 'video/quicktime';
    }
    srcEl.src = clip.url;
    vidEl.appendChild(srcEl);
    vidEl.load();
    const _playPromise = vidEl.play();
    if (_playPromise && _playPromise.catch) {
        _playPromise.catch(e => {
            console.log("Autoplay prevented:", e);
            // Safari may block autoplay on first gesture — controls are already shown
            vidEl.controls = true;
        });
    }

    const ytTitleEl = document.getElementById('ytPlayerVideoTitle');
    if (ytTitleEl) ytTitleEl.textContent = clip.title;
    // FIX: Collect ALL model ids for this clip (card_ids array + fallback to card_id)
    const clipAllModelIds = Array.isArray(clip.card_ids) && clip.card_ids.length
        ? clip.card_ids
        : (clip.card_id ? [clip.card_id] : []);
    const clipAllModels = clipAllModelIds
        .map(mid => allLoadedCards.find(c => c.id === mid))
        .filter(Boolean);

    // Set title/stats using first available model
    const primaryModel = clipAllModels[0] || (clip.cards ? clip.cards : null);
    const ytModelNameEl = document.getElementById('ytPlayerModelName');
    if (ytModelNameEl) ytModelNameEl.textContent = clipAllModels.length > 1
        ? clipAllModels.map(m => m.title).join(' & ')
        : (primaryModel ? primaryModel.title : '');

    const dateStr = new Date(clip.created_at).toLocaleDateString();
    const ytStatsEl = document.getElementById('ytPlayerStats');
    if (ytStatsEl) ytStatsEl.textContent = `${clip.views || 0} views • ${dateStr}`;

    // --- MULTI-AVATAR LOGIC ---
    // Helper: resolve best avatar url for a card
    function _getCardAvatarUrl(card) {
        if (!card) return '';
        let url = card.main_image_url || '';
        if (card.related_images_with_tags) {
            const av = card.related_images_with_tags.find(a => {
                const t = typeof a === 'string' ? '' : (a.tags || '');
                return t.toLowerCase().includes('avatar');
            });
            if (av) url = av.url || av.image_url || av.src || av || url;
        }
        return optimizeMediaUrl(url, false, 100);
    }

    const modelLinkBtn = document.getElementById('ytPlayerModelLink');
    if (modelLinkBtn) {
        if (!primaryModel && clipAllModels.length === 0) {
            // No model assigned — hide the model section
            modelLinkBtn.innerHTML = `
                <div class="flex items-center gap-3">
                    <div class="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[1.2rem] bg-slate-800 border border-white/10 flex items-center justify-center">
                        <svg class="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                    </div>
                    <div class="flex flex-col">
                        <h2 class="text-lg sm:text-xl font-bold text-slate-500 leading-none italic">No model assigned</h2>
                        <p class="text-slate-400 text-sm mt-1.5 font-medium">${clip.views || 0} views • ${dateStr}</p>
                    </div>
                </div>`;
            modelLinkBtn.onclick = null;
            modelLinkBtn.style.cursor = 'default';
        } else if (clipAllModels.length <= 1) {
            // Single model — original layout with single avatar img
            const singleCard = clipAllModels[0] || null;
            const avatarUrl = _getCardAvatarUrl(singleCard || (clip.cards ? { ...clip.cards, related_images_with_tags: null } : null));
            modelLinkBtn.style.cursor = '';
            modelLinkBtn.innerHTML = `
                <img id="ytPlayerAvatar" src="${avatarUrl}" class="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[1.2rem] object-cover border border-white/10 shadow-md bg-slate-900 group-hover:scale-105 transition-transform">
                <div class="flex flex-col">
                    <h2 class="text-lg sm:text-xl font-bold text-white flex items-center gap-1.5 leading-none group-hover:text-[#7fe826] transition-colors">
                        <span id="ytPlayerModelName2">${singleCard ? singleCard.title : (clip.cards ? clip.cards.title : 'Unknown Model')}</span>
                        <svg class="w-4 h-4 text-purple-500" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path></svg>
                    </h2>
                    <p id="ytPlayerStats2" class="text-slate-400 text-sm mt-1.5 font-medium">${clip.views || 0} views • ${dateStr}</p>
                </div>`;
            modelLinkBtn.onclick = () => {
                const mid = singleCard ? singleCard.id : clip.card_id;
                if (mid) { closeYTPlayer(); openModelById(mid); }
            };
        } else {
            // Multiple models — render stacked avatar row
            const avatarsHtml = clipAllModels.map((m, i) => {
                const aUrl = _getCardAvatarUrl(m);
                return `<div class="flex flex-col items-center gap-1 cursor-pointer" onclick="closeYTPlayer();openModelById(${m.id});" title="${m.title}">
                    <img src="${aUrl}" class="w-11 h-11 rounded-xl object-cover border-2 border-white/10 shadow bg-slate-900 hover:scale-110 transition-transform" style="margin-left:${i > 0 ? '-10px' : '0'}">
                    <span class="text-[10px] font-bold text-slate-300 max-w-[52px] truncate">${m.title}</span>
                </div>`;
            }).join('');
            modelLinkBtn.innerHTML = `
                <div class="flex items-end gap-0">${avatarsHtml}</div>
                <div class="flex flex-col ml-3">
                    <h2 class="text-base font-bold text-white group-hover:text-[#7fe826] transition-colors leading-tight">${clipAllModels.map(m => m.title).join(' & ')}</h2>
                    <p class="text-slate-400 text-sm mt-1 font-medium">${clip.views || 0} views • ${dateStr}</p>
                </div>`;
            modelLinkBtn.onclick = null; // individual cards handle their own clicks
        }
    }
    // --------------------------

    document.getElementById('ytPlayerModal').classList.add('active');
    document.getElementById('ytPlayerEditBtn').onclick = () => openYTEditModal(id);

    // ===== Trigger leaderboard bar build =====
    lbBuildLeaderboards(false, null);
    // =========================================

    // ===== You May Like sidebar =====
    renderYTSidebar(clip);
    // ================================

    // Increment views slightly delayed to ensure valid open
    setTimeout(() => {
        supabaseClient.from('studiohub_global_clips').update({ views: (clip.views || 0) + 1 }).eq('id', id).then(() => {
            clip.views = (clip.views || 0) + 1;
        });
    }, 5000);
}

        function renderYTSidebar(currentClip) {
            const sidebar = document.getElementById('ytPlayerSidebarGrid');
            if (!sidebar) return;

            // Show skeleton loaders while scoring
            sidebar.innerHTML = Array.from({length: 5}).map(() => `
                <div class="flex gap-4 mb-1 animate-pulse">
                    <div class="w-40 sm:w-44 aspect-video rounded-xl bg-white/10 flex-shrink-0"></div>
                    <div class="flex-1 flex flex-col gap-2 py-1">
                        <div class="h-3 bg-white/10 rounded-md w-full"></div>
                        <div class="h-3 bg-white/10 rounded-md w-3/4"></div>
                        <div class="flex items-center gap-2 mt-2">
                            <div class="w-5 h-5 rounded-full bg-white/10 flex-shrink-0"></div>
                            <div class="h-2.5 bg-white/10 rounded-md w-24"></div>
                        </div>
                    </div>
                </div>
            `).join('');

            // ── Similarity scoring ──────────────────────────────────────────────────
            const parseTags = (raw) => {
                if (!raw) return [];
                if (Array.isArray(raw)) return raw.map(t => String(t).toLowerCase().trim()).filter(Boolean);
                return String(raw).split(',').map(t => t.toLowerCase().trim()).filter(Boolean);
            };

            const currentTags  = new Set(parseTags(currentClip.tags));
            const currentCatIds = new Set(
                Array.isArray(currentClip.category_ids) && currentClip.category_ids.length
                    ? currentClip.category_ids
                    : (currentClip.category_id ? [currentClip.category_id] : [])
            );
            const currentSite   = (currentClip.site || '').toLowerCase().trim();
            const currentCardId = currentClip.card_id;

            const scored = ytGlobalClips
                .filter(c => c.id !== currentClip.id && (c.url || '').trim())
                .map(c => {
                    let score = 0;

                    // 1. Same model (strongest signal) ─ +40
                    if (c.card_id && c.card_id === currentCardId) score += 40;

                    // 2. Matching tags ─ +8 per shared tag (up to 5 tags = +40)
                    const cTags = parseTags(c.tags);
                    let tagMatches = 0;
                    cTags.forEach(t => { if (currentTags.has(t)) tagMatches++; });
                    score += Math.min(tagMatches, 5) * 8;

                    // 3. Same category ─ +15
                    const cCatIds = Array.isArray(c.category_ids) && c.category_ids.length
                        ? c.category_ids : (c.category_id ? [c.category_id] : []);
                    if (cCatIds.some(id => currentCatIds.has(id))) score += 15;

                    // 4. Same site ─ +10
                    if (currentSite && (c.site || '').toLowerCase().trim() === currentSite) score += 10;

                    // 5. Recency tiebreaker ─ small boost for newer clips
                    const ageDays = (Date.now() - new Date(c.created_at)) / 86400000;
                    score += Math.max(0, 5 - ageDays / 30);

                    return { clip: c, score };
                })
                .sort((a, b) => b.score - a.score);

            // Primary: clips with any positive signal; fallback: most recent
            let related = scored.filter(s => s.score > 0).slice(0, 12).map(s => s.clip);
            if (related.length < 6) {
                const fallbackIds = new Set(related.map(c => c.id));
                const fallback = scored
                    .filter(s => s.score === 0 && !fallbackIds.has(s.clip.id))
                    .sort((a, b) => new Date(b.clip.created_at) - new Date(a.clip.created_at))
                    .slice(0, 12 - related.length)
                    .map(s => s.clip);
                related = [...related, ...fallback];
            }
            // ───────────────────────────────────────────────────────────────────────

            if (related.length === 0) {
                sidebar.innerHTML = `<p class="text-slate-500 text-sm text-center py-10">No related videos found.</p>`;
                return;
            }

            sidebar.innerHTML = related.map(clip => {
                let mName   = clip.cards ? clip.cards.title : 'Unknown';
                let mAvatar = clip.cards ? optimizeMediaUrl(clip.cards.main_image_url, false, 100) : '';

                if (clip.card_id) {
                    const mData = allLoadedCards.find(c => c.id === clip.card_id);
                    if (mData) {
                        const av = (mData.related_images_with_tags || []).find(a => (a.tags || '').toLowerCase().includes('avatar'));
                        if (av) mAvatar = optimizeMediaUrl(av.url || av.image_url || av.src || av, false, 100);
                    }
                }

                const cUrl   = optimizeMediaUrl(clip.url, true);
                const vCount = (clip.views || 0) > 1000
                    ? ((clip.views / 1000).toFixed(1) + 'K')
                    : (clip.views || 0);
                const clipTags = parseTags(clip.tags).slice(0, 2);
                const tagPills = clipTags.map(t =>
                    `<span class="text-[9px] font-bold bg-white/8 border border-white/10 text-slate-400 px-1.5 py-0.5 rounded-full">${t}</span>`
                ).join('');

                return `
                    <div class="flex gap-4 cursor-pointer group mb-1" onclick="openYTPlayer(${clip.id})">
                        <div class="relative w-40 sm:w-44 aspect-video rounded-xl overflow-hidden bg-slate-900 flex-shrink-0 border border-white/5 shadow-sm">
                            <video src="${cUrl}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline preload="metadata"></video>
                            <div class="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <div class="w-8 h-8 rounded-full bg-[#7fe826]/90 flex items-center justify-center shadow-lg">
                                    <svg class="w-3.5 h-3.5 text-black ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                                </div>
                            </div>
                            <div class="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">${clip.duration || '0:00'}</div>
                        </div>
                        <div class="flex-1 min-w-0 flex flex-col py-0.5">
                            <h4 class="font-bold text-slate-100 text-sm line-clamp-2 leading-snug group-hover:text-white transition-colors">${clip.title || 'Untitled'}</h4>
                            ${tagPills ? `<div class="flex flex-wrap gap-1 mt-1.5">${tagPills}</div>` : ''}
                            <div class="flex items-center gap-2 mt-2">
                                <img src="${mAvatar}" class="w-5 h-5 rounded-full object-cover border border-slate-700 flex-shrink-0" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2212%22 fill=%22%23475569%22/></svg>'">
                                <span class="text-xs text-slate-400 truncate font-medium">${mName}</span>
                            </div>
                            <div class="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1.5 font-medium">
                                <svg class="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                                <span>${vCount} views</span>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function closeYTPlayer() {
            const modal = document.getElementById('ytPlayerModal');
            modal.classList.remove('active');
            const vidEl = document.getElementById('ytPlayerVideo');
            try { vidEl.pause(); } catch(e) {}
            vidEl.innerHTML = ''; // Remove any <source> children added by Safari fix
            vidEl.removeAttribute('src');
            try { vidEl.load(); } catch(e) {} // Reset Safari decoder state
            currentPlayingYTClipId = null;
        }

        // ===== LEADERBOARD BAR LOGIC =====
        let lbDataLoaded = false;
        const lbState = { rated: false, queen: false, views: false };

        function lbFormatViews(n) {
            if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
            if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
            return n.toString();
        }

        function lbGetAvatar(card) {
            if (!card) return '';
            // Try to find avatar-tagged image first
            if (card.related_images_with_tags && Array.isArray(card.related_images_with_tags)) {
                const av = card.related_images_with_tags.find(a => {
                    const t = typeof a === 'string' ? '' : (a.tags || '');
                    return t.toLowerCase().includes('avatar');
                });
                if (av) return typeof av === 'string' ? av : (av.url || av.image_url || av.src || '');
            }
            return card.main_image_url || '';
        }

        function lbRenderList(listId, items, badgeClass, badgeBuilder, showAll) {
            const el = document.getElementById(listId);
            if (!el) return;
            if (items.length === 0) {
                el.innerHTML = '<div class="lb-empty">No data yet</div>';
                return;
            }
            const maxVisible = showAll ? 15 : 5;
            el.innerHTML = items.slice(0, 15).map((m, i) => {
                const hidden = i >= maxVisible ? 'lb-hidden-item' : '';
                const rankClass = i < 3 ? 'lb-rank-top' : '';
                const avatarSrc = lbGetAvatar(m.card);
                const badge = badgeBuilder(m);
                return `<div class="lb-item ${hidden}" onclick="lbGoToModel(${m.cardId})" data-lb-idx="${i}">
                    <span class="lb-rank ${rankClass}">${i + 1}</span>
                    <img class="lb-avatar" src="${avatarSrc}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><rect width=%2224%22 height=%2224%22 rx=%226%22 fill=%22%23334155%22/></svg>'" alt="${m.name}">
                    <span class="lb-name">${m.name}</span>
                    <span class="lb-badge ${badgeClass}">${badge}</span>
                </div>`;
            }).join('');
        }

        function lbToggleFull(section) {
            lbState[section] = !lbState[section];
            const btn = document.querySelector(`[onclick="lbToggleFull('${section}')"]`);
            if (btn) btn.textContent = lbState[section] ? 'Show Less' : 'Full List';
            lbBuildLeaderboards(lbState[section], section);
        }

        function lbGoToModel(cardId) {
            if (!cardId) return;
            closeYTPlayer();

            // Activate the OnlyClips nav tab visually
            document.querySelectorAll('.nav-item').forEach(item => {
                item.classList.remove('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
            });
            const clipsNavBtn = document.querySelector('.nav-item[data-target="clipsView"]');
            if (clipsNavBtn) clipsNavBtn.classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');

            // Hide all views, show clipsView
            document.querySelectorAll('.view-section').forEach(s => { s.classList.add('hidden'); s.style.display = 'none'; });
            const clipsView = document.getElementById('clipsView');
            if (clipsView) { clipsView.classList.remove('hidden'); clipsView.style.display = 'flex'; }

            // Apply model filter and reload clips
            currentModelClipFilter = cardId;
            setHeroVisible(false);
            renderClipsModelCarousel();
            fetchYTClips(true);
            window.scrollTo(0, 0);
        }

        async function lbBuildLeaderboards(showAll, section) {
            // FIX: Always reload data from Supabase to ensure accuracy.
            // (lbDataLoaded flag removed — we always want fresh counts)
            await lbLoadData();
            if (!section || section === 'rated') lbRenderList('lb-list-rated', window._lbRated, 'lb-badge-rated', m => '★ ' + (m.rating || 0) + '%', section === 'rated' ? showAll : lbState.rated);
            if (!section || section === 'queen') lbRenderList('lb-list-queen', window._lbQueen, 'lb-badge-queen', m => m.clips + ' clips', section === 'queen' ? showAll : lbState.queen);
            if (!section || section === 'views') lbRenderList('lb-list-views', window._lbViews, 'lb-badge-views', m => lbFormatViews(m.totalViews) + ' views', section === 'views' ? showAll : lbState.views);
        }

        async function lbLoadData() {
            lbDataLoaded = true;
            const cards = allLoadedCards || [];

            // Build per-card aggregates
            const cardMap = {};
            cards.forEach(c => {
                cardMap[c.id] = { cardId: c.id, name: c.title || 'Unknown', rating: c.rating_hotness || 0, card: c, clips: 0, totalViews: 0 };
            });

            // FIX: Fetch ALL clips from Supabase (not just the paginated in-memory array).
            // Also handle card_ids array so multi-model clips are counted for every assigned model.
            try {
                const { data: allClips, error } = await supabaseClient
                    .from('studiohub_global_clips')
                    .select('id, card_id, card_ids, views');

                if (!error && allClips) {
                    allClips.forEach(cl => {
                        const views = cl.views || 0;

                        // Collect all model ids this clip belongs to
                        const modelIds = Array.isArray(cl.card_ids) && cl.card_ids.length
                            ? cl.card_ids
                            : (cl.card_id ? [cl.card_id] : []);

                        // Credit clip + views to every assigned model
                        modelIds.forEach(mid => {
                            if (cardMap[mid]) {
                                cardMap[mid].clips++;
                                cardMap[mid].totalViews += views;
                            }
                        });
                    });
                } else {
                    // Fallback: use in-memory ytGlobalClips if Supabase fetch fails
                    console.warn('lbLoadData: Supabase fetch failed, using in-memory clips', error);
                    (ytGlobalClips || []).forEach(cl => {
                        const views = cl.views || 0;
                        const modelIds = Array.isArray(cl.card_ids) && cl.card_ids.length
                            ? cl.card_ids
                            : (cl.card_id ? [cl.card_id] : []);
                        modelIds.forEach(mid => {
                            if (cardMap[mid]) {
                                cardMap[mid].clips++;
                                cardMap[mid].totalViews += views;
                            }
                        });
                    });
                }
            } catch(e) {
                console.error('lbLoadData error:', e);
            }

            const all = Object.values(cardMap);
            window._lbRated = [...all].sort((a, b) => b.rating - a.rating);
            window._lbQueen = [...all].sort((a, b) => b.clips - a.clips);
            window._lbViews = [...all].sort((a, b) => b.totalViews - a.totalViews);
        }
