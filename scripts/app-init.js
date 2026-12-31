        // ==========================================
        // INITIALIZATION & EVENT LISTENERS
        // ==========================================
        document.addEventListener('DOMContentLoaded', () => {
            infX = window.innerWidth / 2; infY = window.innerHeight / 2;
            supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
            setupSentinels();
            
            window.addEventListener('scroll', () => {
                const btn = document.getElementById('scrollToTopBtn');
                if (window.scrollY > 300) { btn.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none'); btn.classList.add('translate-y-0', 'opacity-100', 'pointer-events-auto'); } 
                else { btn.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none'); btn.classList.remove('translate-y-0', 'opacity-100', 'pointer-events-auto'); }
            });
            
            document.getElementById('globalAssetTagFilter').addEventListener('change', (e) => renderGlobalAssets(e.target.value));

            async function initializeApp() {
                document.getElementById('modelsLoadingState').style.display = 'flex';
                await fetchInfiniteItems(); 
                await fetchCategories();
                await loadModelsTagImages();
                await fetchModelsData();
                await loadPersistentModelTags();
                // Waves data is loaded when its tab is opened.
            }
            
            async function fetchModelsData() {
    try {
        const { data, error } = await supabaseClient.from('studiohub_models').select('*').order('title', { ascending: true });
        if (error) throw error;
        
        if (data) {
            allLoadedCards = data;
            if(document.getElementById("modelsInterface")?.classList.contains("active")){miRender();miRenderTags()}
            seedTagLibraryFromData();
            const loadingState = document.getElementById('modelsLoadingState');
            if (loadingState) loadingState.style.display = 'none';
            
            buildFilters(); 
            renderGalleryAlphabetBar(); 
            buildSiteFilterBar();
            applyFilters(); 
            buildGlobalAssetsList(); 
            renderRunwayAlphabetBar();
            buildRunwaySiteBar();
            initRunway();
            
            // Carousel Setup
            renderClipsModelCarousel();
            initCarouselDrag(); // <--- ADD THIS LINE HERE
            
            // Clips and hero media are fetched on first visit to OnlyClips.
            // Do not load them while the user is browsing Home or Models.

            // ── Queens tab ──────────────────────────────────────────────
            renderQueensView();
            // ─────────────────────────────────────────────────────────────
        }
    } catch (error) {
        console.error('Error fetching models:', error);
        const loadingText = document.querySelector('#modelsLoadingState p');
        if (loadingText) loadingText.textContent = 'Failed to load models. Please refresh.';
    }
}
            
            // Load large Supabase datasets only after leaving the lightweight Home page.
            let studioDataLoadPromise = null;
            function ensureStudioDataLoaded() {
                if (!studioDataLoadPromise) studioDataLoadPromise = initializeApp().catch(error => {
                    studioDataLoadPromise = null;
                    console.error('StudioHub initialization failed:', error);
                });
                return studioDataLoadPromise;
            }

            document.getElementById('minRating').addEventListener('input', updateRatingFilter);
            ['minFaceFilter', 'minChestFilter', 'minGlutesFilter', 'minPussFilter'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('input', updateBalanceFilter); });
            ['minSkillBjFilter', 'minSkillRideFilter', 'minSkillDoggyFilter', 'minSkillMissionaryFilter', 'minSkillRevcowgirlFilter', 'minSkillMoanheatFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateSkillFilter);
});
            document.getElementById('tagFilter').addEventListener('change', applyFilters);
            document.getElementById('modelSearchInput').addEventListener('input', applyFilters);
            document.getElementById('infiniteTagFilter').addEventListener('change', (e) => navigateInfiniteToTag(e.target.value));
            const sortFilter = document.getElementById('sortFilter');
            if (sortFilter) sortFilter.addEventListener('change', applyFilters);

            document.querySelectorAll('.nav-item').forEach(item => {
                item.addEventListener('click', () => {
                    document.querySelectorAll('.nav-item').forEach(nav => {
                        nav.classList.remove('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
                        nav.classList.add('text-slate-500', 'dark:text-slate-400');
                    });
                    item.classList.remove('text-slate-500', 'dark:text-slate-400');
                    item.classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');

                    const target = item.getAttribute('data-target');
                    if (target !== 'homeView') ensureStudioDataLoaded();
                    if (window.studioMediaOptimizer) window.studioMediaOptimizer.beforeNavigate(target);
                    if (!document.getElementById('modelsView').classList.contains('hidden') && target !== 'modelsView') {
                        savedGalleryScrollPosition = window.scrollY || document.documentElement.scrollTop;
                    }
                    
                    // Hide all views — use setProperty with 'important' priority so that
                    // no CSS media-query !important rule (e.g. display:flex !important on
                    // #clipsView at ≤767 px) can resurrect a panel that should be hidden.
                    document.querySelectorAll('.view-section').forEach(s => {
                        s.classList.add('hidden');
                        s.style.setProperty('display', 'none', 'important');
                    });

                    // ── MOBILE FIX: neutralise the clipsView mobile CSS overrides
                    // (#clipsView has min-height:100dvh !important and overflow:visible !important
                    // set by mobile media queries).  When clipsView is NOT the active tab we
                    // must override those rules inline so the hidden element cannot bleed into
                    // the page layout or cause spurious scroll-to-top failures on other tabs.
                    const _clipsViewEl = document.getElementById('clipsView');
                    if (_clipsViewEl && target !== 'clipsView') {
                        _clipsViewEl.style.minHeight  = '0';
                        _clipsViewEl.style.overflow   = 'hidden';
                        _clipsViewEl.style.height     = '0';
                    }

                    // Reactivate target view — first clear the !important display override
                    // set above, then apply the correct display type for this panel.
                    const viewEl = document.getElementById(target);
                    viewEl.classList.remove('hidden');
                    viewEl.style.removeProperty('display'); // remove the !important 'none'
                    
                    // Force proper display types
                    if (target === 'statisticsView') {
                        viewEl.style.display = 'block';
                        window.refreshStudioStatistics();
                    } else if (target === 'clipsView') {
                        // Restore mobile-friendly styles when clipsView is the active tab
                        viewEl.style.minHeight  = '';
                        viewEl.style.overflow   = '';
                        viewEl.style.height     = '';
                        viewEl.style.display = 'flex'; // Critical for the sidebar layout
                        fetchYTClips(true); // Force fetch now that container is visible
                        fetchHeroClips();   // Refresh hero section
                        renderClipsSiteFilterBar(); // Fetch all sites from Supabase
                    } else if (target === 'runwayView') {
                        viewEl.style.display = 'block';
                        // Re-init carousel so the panel refreshes for the current card.
                        // The panel itself now fetches its own clips per-card on demand,
                        // so no dependency on ytGlobalClips state here.
                        initRunway();
                    } else if (target === 'dreamflowView') {
                        viewEl.style.display = 'flex'; // Dreamflow needs flex for 3-panel layout
                        if (typeof dfOnViewActivated === 'function') dfOnViewActivated();
                    } else if (target === 'queensView') {
                        viewEl.style.display = 'block';
                        renderQueensView(); // refresh in case ratings changed
                    } else if (target === 'posesView') {
                        viewEl.style.display = 'block';
                        if (typeof posesOnViewActivated === 'function') posesOnViewActivated();
                    } else if (target === 'wavesView') {
                        viewEl.style.display = 'block';
                        fetchWavesData(); // re-fetch so newly added moans always appear
                    } else {
                        viewEl.style.display = 'block';
                    }
                    
                    if (target === 'modelsView') {
                        // Restore the exact previous position without smooth scrolling or visible travel.
                        const restoreY = savedGalleryScrollPosition;
                        const root = document.documentElement;
                        const oldBehavior = root.style.scrollBehavior;
                        root.style.scrollBehavior = 'auto';
                        // Infinite-scroll gallery may contain only its first 24 cards after
                        // a rerender. Materialize enough cards BEFORE restoring the offset.
                        const gallery = renderState.gallery;
                        const fillToSavedPosition = () => {
                            let attempts = 0;
                            while (gallery && gallery.index < gallery.items.length &&
                                   document.documentElement.scrollHeight - window.innerHeight < restoreY + 100 &&
                                   attempts++ < 1000) {
                                renderMore('gallery');
                            }
                        };
                        fillToSavedPosition();
                        window.scrollTo({ top: restoreY, behavior: 'instant' });
                        requestAnimationFrame(() => {
                            fillToSavedPosition();
                            window.scrollTo({ top: restoreY, behavior: 'instant' });
                            requestAnimationFrame(() => {
                                fillToSavedPosition();
                                window.scrollTo({ top: restoreY, behavior: 'instant' });
                                root.style.scrollBehavior = oldBehavior;
                            });
                        });
                    }
                    else if (target === 'infiniteView') renderInfiniteCanvas();
                    else {
                        // Defer scroll until after the browser has repainted with the new
                        // view visible — prevents the old (clipsView) content from briefly
                        // holding scroll position on mobile.
                        requestAnimationFrame(function() {
                            window.scrollTo(0, 0);
                        });
                    }
                });
            });

            const infContainer = document.getElementById('infiniteContainer');
            if (infContainer) {
                infContainer.addEventListener('contextmenu', e => e.preventDefault()); 
                infContainer.addEventListener('mousedown', (e) => {
                    if (e.button === 2) return; 
                    isInfDragging = true; infStartX = e.clientX - infX; infStartY = e.clientY - infY;
                    canvasDragDistance = 0; infContainer.style.cursor = 'grabbing';
                });
                window.addEventListener('mousemove', (e) => {
                    if (isItemDragging && draggedItem && draggedItemEl) {
                        const deltaX = (e.clientX - itemDragStartX) / infScale; const deltaY = (e.clientY - itemDragStartY) / infScale;
                        draggedItem.x += deltaX; draggedItem.y += deltaY; draggedItemEl.style.left = `${draggedItem.x}px`; draggedItemEl.style.top = `${draggedItem.y}px`;
                        itemDragStartX = e.clientX; itemDragStartY = e.clientY;
                    } else if (isInfDragging) {
                        canvasDragDistance += Math.abs(e.movementX) + Math.abs(e.movementY); infX = e.clientX - infStartX; infY = e.clientY - infStartY;
                        requestAnimationFrame(renderInfiniteCanvas);
                    }
                });
                window.addEventListener('mouseup', async (e) => {
                    if (isItemDragging) {
                        isItemDragging = false;
                        if (draggedItemEl) { draggedItemEl.style.zIndex = ''; draggedItemEl.classList.remove('ring-4', 'ring-[#7fe826]'); draggedItemEl.classList.add('hover:-translate-y-2'); }
                        if (draggedItem && draggedItem.id) { try { await supabaseClient.from('studiohub_infinite_canvas').update({ x: draggedItem.x, y: draggedItem.y }).eq('id', draggedItem.id); } catch(err) { console.error("Failed to save item position", err); } }
                        draggedItem = null; draggedItemEl = null;
                    }
                    if (isInfDragging) { isInfDragging = false; infContainer.style.cursor = 'grab'; }
                });
                window.addEventListener('resize', () => requestAnimationFrame(renderInfiniteCanvas));
                infContainer.addEventListener('wheel', (e) => {
                    if(document.getElementById('infiniteView').classList.contains('hidden')) return;
                    e.preventDefault();
                    const rect = infContainer.getBoundingClientRect();
                    const mouseX = e.clientX - rect.left, mouseY = e.clientY - rect.top;
                    const workspaceX = (mouseX - infX) / infScale, workspaceY = (mouseY - infY) / infScale;
                    if (e.deltaY < 0) infScale = Math.min(infScale + 0.05, 5); else infScale = Math.max(infScale - 0.05, 0.05);
                    infX = mouseX - workspaceX * infScale; infY = mouseY - workspaceY * infScale;
                    requestAnimationFrame(renderInfiniteCanvas);
                }, {passive: false});
            }
const addAudioForm = document.getElementById('addAudioForm');
            if (addAudioForm) {
                addAudioForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const url = document.getElementById('audioUrlInput').value;
                    if (!url) return;
                    const titleRaw = (document.getElementById('audioTitleInput')?.value || '').trim();
                    let targetArray = currentActiveModelData.audio_clips || [];
                    const title = titleRaw || `Moan ${targetArray.length + 1}`;
                    targetArray.push({ url: url, title, tags: [..._moanAddTags] });
                    currentActiveModelData.audio_clips = targetArray;
                    try {
                        await supabaseClient.from('studiohub_models').update({ audio_clips: targetArray }).eq('id', currentActiveModelData.id);
                        renderAudioClips();
                        closeAddAudioModal();
                        showSuccessToast("Moan audio added successfully!");
                    } catch(err) { console.error("Error saving audio", err); }
                });
            }

            const addMediaForm = document.getElementById('addMediaForm');
            if (addMediaForm) {
                const mediaUrlInput = document.getElementById('mediaUrlInput');
                mediaUrlInput?.addEventListener('input', renderMediaImageThumbnails);

                addMediaForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const rawValue = document.getElementById('mediaUrlInput').value;
                    const errorMsg = document.getElementById('mediaUrlError');

                    // Parse comma-separated URLs, filter out empty strings
                    const urls = rawValue.split(',').map(u => u.trim()).filter(u => u.length > 0);

                    if (urls.length === 0) { errorMsg.classList.remove('hidden'); return; }
                    errorMsg.classList.add('hidden');

                    const tagsStr = Array.from(newMediaSelectedTags).join(', ');
                    const dbField = isAddingClip ? 'related_videos_with_tags' : 'related_images_with_tags';
                    let targetArray = currentActiveModelData[dbField] || [];

                    // Build new media objects for each URL
                    urls.forEach(url => {
                        const individualTags = mediaPerImageTags.get(url);
                        targetArray.push({ url: url, tags: individualTags ? Array.from(individualTags).join(', ') : (url === mediaSelectedImageUrl ? tagsStr : '') });
                    });

                    try {
                        const { error: mediaSaveError } = await supabaseClient.from('studiohub_models').update({ [dbField]: targetArray }).eq('id', currentActiveModelData.id);
                        if (mediaSaveError) throw mediaSaveError;
                        currentActiveModelData[dbField] = targetArray;
                        closeAddMediaModal();
                        const plural = urls.length > 1 ? `${urls.length} items` : '1 item';
                        showSuccessToast(isAddingClip ? `${plural} added successfully!` : `${plural} added successfully!`);
                        buildFilters();
                        if (!isAddingClip) buildGlobalAssetsList();
                        // Only navigate to Close Up if the modal was NOT opened from All Assets
                        if (window._addMediaOriginView !== 'allAssetsView') {
                            openCloseUpPage(currentActiveModelData);
                        }
                    } catch(err) { console.error("Error adding media", err); }
                });
            }

            // All Assets / Add More: upload local images using the existing R2 Worker.
            const addMediaR2Button = document.getElementById('addMediaR2Button');
            const addMediaR2Files = document.getElementById('addMediaR2Files');
            const addMediaR2Status = document.getElementById('addMediaR2Status');
            addMediaR2Button?.addEventListener('click', () => addMediaR2Files?.click());
            addMediaR2Files?.addEventListener('change', async () => {
                const files = Array.from(addMediaR2Files.files || []);
                if (!files.length) return;
                addMediaR2Button.disabled = true;
                let uploaded = 0;
                const errors = [];
                const accepted = { 'image/jpeg': true, 'image/png': true, 'image/webp': true, 'image/gif': true };
                try {
                    if (STUDIOHUB_R2_WORKER_URL.includes('REPLACE-') || STUDIOHUB_R2_PUBLIC_URL.includes('REPLACE-'))
                        throw new Error('Configure the R2 Worker and public URLs first.');
                    for (let i = 0; i < files.length; i++) {
                        const file = files[i];
                        try {
                            if (!accepted[file.type]) throw new Error('Unsupported image format');
                            if (file.size > 95 * 1024 * 1024) throw new Error('File exceeds 95 MiB');
                            addMediaR2Status.textContent = `Uploading ${i + 1}/${files.length}: ${file.name} (${uploaded} completed)`;
                            const response = await fetch(STUDIOHUB_R2_WORKER_URL.replace(/\/$/, '') + '/upload', {
                                method: 'POST', headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) }, body: file
                            });
                            const result = await response.json();
                            if (!response.ok || !result.key) throw new Error(result.error || `Upload failed (${response.status})`);
                            const url = STUDIOHUB_R2_PUBLIC_URL.replace(/\/$/, '') + '/' + result.key.split('/').map(encodeURIComponent).join('/');
                            const input = document.getElementById('mediaUrlInput');
                            input.value = [input.value.trim().replace(/,\s*$/, ''), url].filter(Boolean).join(', ');
                            input.dispatchEvent(new Event('input', { bubbles: true }));
                            uploaded++;
                        } catch (err) { errors.push(`${file.name}: ${err.message}`); }
                    }
                    addMediaR2Status.textContent = `${uploaded} image(s) uploaded to R2. Click Save Media to attach them to this model.` + (errors.length ? '\nFailed: ' + errors.join('; ') : '');
                } catch (err) { addMediaR2Status.textContent = 'Upload failed: ' + err.message; }
                finally { addMediaR2Button.disabled = false; addMediaR2Files.value = ''; }
            });

            const addModelForm = document.getElementById('addModelForm');
            if (addModelForm) {
                addModelForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const title = document.getElementById('modelName').value;
                    const imgUrl = document.getElementById('modelImage').value;
                    const tagsStr = Array.from(newModelSelectedTags).join(', ');
                    
                    const siteNameVal = (document.getElementById('modelSiteName')?.value || '').trim() || null;
                    const newCard = {
                        title: title,
                        main_image_url: imgUrl,
                        tags: tagsStr,
                        site_name: siteNameVal,
                        rating_chest: 50, rating_biceps: 50, rating_glutes: 50, rating_shoulders: 50, rating_hotness: 50,
                        skill_bj: 50, skill_ride: 50, skill_doggy: 50, skill_missionary: 50, skill_revcowgirl: 50, skill_moanheat: 50,
                        related_images_with_tags: [], related_videos_with_tags: [], audio_clips: [],
                        class_tags: '', amazing_at_tags: ''
                    };
                    
                    try {
                        const { data, error } = await supabaseClient.from('studiohub_models').insert([newCard]).select();
                        if (error) throw error;
                        allLoadedCards.unshift(data[0]);
                        closeModelModal();
                        showSuccessToast("Model added successfully!");
                        buildFilters(); buildSiteFilterBar(); renderGalleryAlphabetBar(); applyFilters(); renderRunwayAlphabetBar(); buildRunwaySiteBar(); initRunway();
                        openCloseUpPage(data[0]);
                    } catch(err) { console.error("Error adding model", err); }
                });
            }

            const editMainImageForm = document.getElementById('editMainImageForm');
            if (editMainImageForm) {
                editMainImageForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    if (!currentActiveModelData) return;

                    const newName  = document.getElementById('editModelNameInput').value.trim();
                    const newUrl   = document.getElementById('editMainImageUrlInput').value.trim();
                    const newTags  = Array.from(editModelSelectedTags).join(', ');
                    const newClipUrl = document.getElementById('editMainClipUrlInput').value.trim();

                    if (!newName) { alert('Model name cannot be empty.'); return; }

                    const newSiteName = (document.getElementById('editModelSiteName')?.value || '').trim() || null;
                    const updates = { title: newName, tags: newTags, site_name: newSiteName, main_clip_url: newClipUrl || null };
                    if (newUrl) updates.main_image_url = newUrl;

                    try {
                        const { error: updateError } = await supabaseClient.from('studiohub_models').update(updates).eq('id', currentActiveModelData.id);
                        if (updateError) throw updateError;

                        // Update in-memory model data
                        currentActiveModelData.title = newName;
                        currentActiveModelData.tags  = newTags;
                        currentActiveModelData.site_name = newSiteName;
                        currentActiveModelData.main_clip_url = newClipUrl || null;
                        if (newUrl) currentActiveModelData.main_image_url = newUrl;

                        // Update the card in allLoadedCards too
                        const idx = allLoadedCards.findIndex(c => c.id === currentActiveModelData.id);
                        if (idx > -1) allLoadedCards[idx] = { ...allLoadedCards[idx], ...updates };

                        // Refresh visible UI
                        document.getElementById('closeUpModelName').textContent = newName;
                        if (newUrl) document.getElementById('closeUpMainImage').src = optimizeMediaUrl(newUrl, false, 800);

                        closeEditMainImageModal();
                        showSuccessToast('Model updated!');
                        buildFilters(); applyFilters(); renderGalleryAlphabetBar(); initRunway(); buildSiteFilterBar(); buildRunwaySiteBar();
                    } catch(err) { console.error('Error updating model', err); }
                });
            }

            // Categories Form Submit
            const categoryForm = document.getElementById('categoryForm');
            if (categoryForm) {
                categoryForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const name = document.getElementById('catNameInput').value;
                    const parentId = document.getElementById('catParentSelect').value;

                    const insertData = { name: name };
                    if (parentId) insertData.parent_id = parseInt(parentId);

                    try {
                        const { error } = await supabaseClient.from('studiohub_clip_categories').insert([insertData]);
                        if (error) throw error;
                        closeCategoryModal();
                        showSuccessToast("Category created!");
                        fetchCategories(); // Refresh list
                    } catch(err) { console.error("Error saving category", err); }
                });
            }

            const ytUploadForm = document.getElementById('ytUploadForm');
            if (ytUploadForm) {
                ytUploadForm.addEventListener('submit', async (e) => {
                    e.preventDefault();

                    // ── Shared fields (used by both single & bulk modes) ──────────────
                    const titleInput = document.getElementById('ytClipTitle').value.trim();
                    const card_id_raw = document.getElementById('selectedModelId').value;
                    const allCardIds = card_id_raw ? card_id_raw.split(',').map(Number).filter(Boolean) : [];
                    const card_id = allCardIds.length ? allCardIds[0] : null;
                    const duration = document.getElementById('ytClipDuration').value || '0:00';
                    const category_ids = getSelectedClipCategoryIds();
                    const category_id = category_ids.length ? category_ids[0] : null;
                    const siteNameVal = (document.getElementById('ytClipSiteName')?.value || '').trim() || null;
                    const sharedTags = sharedClipTagsValue();

                    // ── BULK MODE ─────────────────────────────────────────────────────
                    if (_ytUploadMode === 'bulk' && !editingClipId) {
                        const rawBulk = document.getElementById('ytBulkUrls')?.value || '';
                        const bulkUrls = parseBulkUrls(rawBulk);
                        if (bulkUrls.length === 0) {
                            alert('Please paste at least one valid video URL.');
                            return;
                        }
                        // Show progress UI
                        const progressSection = document.getElementById('ytBulkProgressSection');
                        const progressBar    = document.getElementById('ytBulkProgressBar');
                        const progressLabel  = document.getElementById('ytBulkProgressLabel');
                        const progressLog    = document.getElementById('ytBulkProgressLog');
                        const submitBtn      = document.getElementById('ytUploadSubmitBtn');
                        if (progressSection) { progressSection.classList.remove('hidden'); progressLog.innerHTML = ''; }
                        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Uploading…'; }

                        let okCount = 0, failCount = 0;
                        for (let i = 0; i < bulkUrls.length; i++) {
                            const clipUrl = bulkUrls[i];
                            const clipTitle = titleInput ? `${titleInput} ${i + 1}` : `Clip ${i + 1}`;
                            if (progressLabel) progressLabel.textContent = `${i} / ${bulkUrls.length}`;
                            if (progressBar)   progressBar.style.width = `${Math.round((i / bulkUrls.length) * 100)}%`;
                            _logBulkProgress(`[${i+1}/${bulkUrls.length}] Uploading: ${clipUrl.length > 55 ? clipUrl.slice(0,52)+'…' : clipUrl}`, 'info');
                            try {
                                const clipData = {
                                    title: clipTitle,
                                    url: clipUrl,
                                    duration: '0:00',
                                    category_id: category_id ? parseInt(category_id) : null,
                                    category_ids: category_ids.length ? category_ids.map(Number).filter(Boolean) : null,
                                    card_id: card_id ? parseInt(card_id) : null,
                                    card_ids: allCardIds.length ? allCardIds.map(Number).filter(Boolean) : null,
                                    site_name: siteNameVal,
                                    tags: sharedTags
                                };
                                const { data, error } = await supabaseClient
                                    .from('studiohub_global_clips')
                                    .insert([clipData])
                                    .select('*, cards:studiohub_models(id, title, main_image_url)');
                                if (error) throw error;
                                if (data && data.length > 0) {
                                    ytGlobalClips.unshift(data[0]);
                                    if (currentActiveModelData && allCardIds.includes(currentActiveModelData.id)) {
                                        if (!currentActiveModelData.combined_clips) currentActiveModelData.combined_clips = [];
                                        currentActiveModelData.combined_clips.unshift({tags: 'YT Clip', ...data[0]});
                                    }
                                    // Prepend card to grid
                                    const grid = document.getElementById('ytClipsGrid');
                                    if (grid) {
                                        const clip = data[0];
                                        const modelName = clip.cards ? clip.cards.title : '';
                                        const avu = clip.cards ? optimizeMediaUrl(clip.cards.main_image_url, false, 100) : '';
                                        const cu  = optimizeMediaUrl(clip.url, true);
                                        const ds  = new Date(clip.created_at).toLocaleDateString();
                                        grid.insertAdjacentHTML('afterbegin', `
                                            <div class="flex flex-col gap-3 group" data-clip-id="${clip.id}">
                                                <div class="relative w-full aspect-video bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm cursor-pointer" onclick="openYTPlayer(${clip.id})">
                                                    <video src="${cu}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline preload="metadata" data-clip-id="${clip.id}" data-needs-duration="1"></video>
                                                    <div class="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] font-bold px-1.5 py-0.5 rounded shadow-sm" id="dur-badge-${clip.id}">0:00</div>
                                                    <button onclick="event.stopPropagation(); openYTEditModal(${clip.id})" class="absolute top-2 left-2 w-8 h-8 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-[#7fe826] hover:text-[#111] transition-all backdrop-blur-sm" title="Edit Clip"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                                                </div>
                                                <div class="flex gap-3 px-1">
                                                    <img src="${avu}" class="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 mt-0.5 shadow-sm" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2212%22 fill=%22%23cbd5e1%22/></svg>'">
                                                    <div class="flex flex-col min-w-0">
                                                        <h4 class="font-bold text-slate-900 dark:text-white text-sm line-clamp-2 leading-tight cursor-pointer hover:text-[#7fe826] transition-colors" onclick="openYTPlayer(${clip.id})">${clip.title}</h4>
                                                        <span class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">${modelName}</span>
                                                        <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5"><span>0 views</span><span>•</span><span>${ds}</span></div>
                                                    </div>
                                                </div>
                                            </div>`);
                                    }
                                    okCount++;
                                    _logBulkProgress(`  ✓ Done: ${clipTitle}`, 'ok');
                                }
                            } catch (err) {
                                failCount++;
                                _logBulkProgress(`  ✗ Failed: ${err.message || err}`, 'err');
                            }
                        }

                        // Final progress
                        if (progressBar)  progressBar.style.width = '100%';
                        if (progressLabel) progressLabel.textContent = `${bulkUrls.length} / ${bulkUrls.length}`;
                        _logBulkProgress(`─ Done: ${okCount} uploaded, ${failCount} failed ─`, failCount ? 'err' : 'ok');

                        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Upload All Clips'; }

                        if (okCount > 0) {
                            backfillClipDurations();
                            if (isClipViewer && !isGlobalViewer && currentActiveModelData) {
                                renderState.fullClips.items = currentActiveModelData.combined_clips;
                                document.getElementById('fullClipsGrid').innerHTML = `<div id="fullClipsGridInner" class="columns-1 sm:columns-2 gap-6 w-full space-y-6"></div>`;
                                renderState.fullClips.index = 0;
                                renderMore('fullClips');
                            }
                            showSuccessToast(`${okCount} clip${okCount > 1 ? 's' : ''} uploaded successfully!`);
                            // Auto-close after short delay so user can see final log
                            setTimeout(() => closeYTUploadModal(), 1800);
                        }
                        return; // Exit — bulk path done
                    }

                    // ── SINGLE MODE (original logic) ──────────────────────────────────
                    const title = titleInput || 'Untitled Clip';
                    const url = document.getElementById('ytClipUrl').value;

                    try {
                        const clipData = { 
                            title: title, 
                            url: url, 
                            duration: duration, 
                            category_id: category_id ? parseInt(category_id) : null,
                            category_ids: category_ids.length ? category_ids.map(Number).filter(Boolean) : null,
                            card_id: card_id ? parseInt(card_id) : null,
                            card_ids: allCardIds.length ? allCardIds.map(Number).filter(Boolean) : null,
                            site_name: siteNameVal,
                            tags: sharedTags
                        };
                        
                        let data, error;

                        if (editingClipId) {
                            // --- UPDATE EXISTING CLIP ---
                            const response = await supabaseClient
                                .from('studiohub_global_clips')
                                .update(clipData)
                                .eq('id', editingClipId)
                                .select('*, cards:studiohub_models(id, title, main_image_url, related_images_with_tags)');
                            data = response.data;
                            error = response.error;
                            
                            if (data && data.length > 0) {
                                // Update memory arrays
                                const index = ytGlobalClips.findIndex(c => c.id === editingClipId);
                                if (index !== -1) ytGlobalClips[index] = data[0];
                                
                                if (currentActiveModelData && currentActiveModelData.combined_clips) {
                                    const ccIndex = currentActiveModelData.combined_clips.findIndex(c => c.id === editingClipId);
                                    if (ccIndex !== -1) currentActiveModelData.combined_clips[ccIndex] = { tags: 'YT Clip', ...data[0] };
                                    
                                    // Refresh the close-up grid if we are looking at it
                                    if (isClipViewer && !isGlobalViewer) {
                                        renderState.fullClips.items = currentActiveModelData.combined_clips;
                                        document.getElementById('fullClipsGrid').innerHTML = `<div id="fullClipsGridInner" class="columns-1 sm:columns-2 gap-6 w-full space-y-6"></div>`;
                                        renderState.fullClips.index = 0;
                                        renderMore('fullClips');
                                    }
                                }
                                showSuccessToast("Clip updated successfully!");
                            }
                        } else {
                            // --- INSERT NEW CLIP ---
                            const response = await supabaseClient
                                .from('studiohub_global_clips')
                                .insert([clipData])
                                .select('*, cards:studiohub_models(id, title, main_image_url)');
                            data = response.data;
                            error = response.error;
                            
                            if (data && data.length > 0) {
                                ytGlobalClips.unshift(data[0]);
                                
                                // FIX: update combined_clips for ALL assigned models, not just the primary card_id
                                if (currentActiveModelData && allCardIds.includes(currentActiveModelData.id)) {
                                    if (!currentActiveModelData.combined_clips) currentActiveModelData.combined_clips = [];
                                    currentActiveModelData.combined_clips.unshift({tags: 'YT Clip', ...data[0]});
                                    
                                    if (isClipViewer && !isGlobalViewer) {
                                        renderState.fullClips.items = currentActiveModelData.combined_clips;
                                        document.getElementById('fullClipsGrid').innerHTML = `<div id="fullClipsGridInner" class="columns-1 sm:columns-2 gap-6 w-full space-y-6"></div>`;
                                        renderState.fullClips.index = 0;
                                        renderMore('fullClips');
                                    }
                                }
                                showSuccessToast("Clip uploaded successfully!");
                            }
                        }
                            
                        if (error) throw error;

                        const savedEditId = editingClipId;
                        const uploadModal = document.getElementById('ytUploadModal');
                        const openedFromPlayer = uploadModal.dataset.openedFromPlayer === 'true';

                        closeYTUploadModal();

                        if (savedEditId && data && data.length > 0) {
                            // ── Edit path: update only the affected card in the DOM ──────────
                            // No feed reset, no pagination reset, no scroll jump.
                            updateClipCardInPlace(savedEditId, data[0]);
                        } else if (!savedEditId) {
                            // ── New clip path: prepend the new card at the top of the feed ──
                            // (ytGlobalClips was already unshifted above)
                            const grid = document.getElementById('ytClipsGrid');
                            if (grid && data && data.length > 0) {
                                // Build the single card HTML and insert at the top
                                const clip = data[0];
                                const modelName = clip.cards ? clip.cards.title : 'Unknown Model';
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
                                const needsDuration = !clip.duration || clip.duration === '0:00';
                                const newCardHtml = `
                                    <div class="flex flex-col gap-3 group" data-clip-id="${clip.id}">
                                        <div class="relative w-full aspect-video bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm cursor-pointer" onclick="openYTPlayer(${clip.id})">
                                            <video src="${clipUrl}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline preload="metadata"
                                                data-clip-id="${clip.id}" ${needsDuration ? 'data-needs-duration="1"' : ''}></video>
                                            <div class="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] font-bold px-1.5 py-0.5 rounded shadow-sm" id="dur-badge-${clip.id}">${clip.duration && clip.duration !== '0:00' ? clip.duration : '0:00'}</div>
                                            <button onclick="event.stopPropagation(); openYTEditModal(${clip.id})" class="absolute top-2 left-2 w-8 h-8 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-[#7fe826] hover:text-[#111] transition-all backdrop-blur-sm" title="Edit Clip">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                                            </button>
                                            <button onclick="event.stopPropagation(); openSaveToPlaylistModal(${clip.id})" class="absolute top-2 right-2 w-8 h-8 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-[#7fe826] hover:text-[#111] transition-all backdrop-blur-sm" title="Save to Playlist">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path></svg>
                                            </button>
                                        </div>
                                        <div class="flex gap-3 px-1">
                                            <img src="${avatarUrl}"
                                                 onclick="${clip.card_id ? `openModelById(${clip.card_id})` : ''}"
                                                 class="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 mt-0.5 cursor-pointer hover:scale-110 transition-transform shadow-sm"
                                                 onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2212%22 fill=%22%23cbd5e1%22/></svg>'"
                                                 title="View ${modelName}">
                                            <div class="flex flex-col min-w-0">
                                                <h4 class="font-bold text-slate-900 dark:text-white text-sm line-clamp-2 leading-tight cursor-pointer hover:text-[#7fe826] transition-colors"
                                                    onclick="openYTPlayer(${clip.id})">${clip.title}</h4>
                                                <span class="text-xs text-slate-500 dark:text-slate-400 mt-1 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors font-medium w-max"
                                                      onclick="${clip.card_id ? `openModelById(${clip.card_id})` : ''}"
                                                      title="View ${modelName}">${modelName}</span>
                                                <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                                    <span>${clip.views || 0} views</span><span>•</span><span>${dateStr}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>`;
                                grid.insertAdjacentHTML('afterbegin', newCardHtml);
                                backfillClipDurations();
                            }
                        }

                        // If edited from inside the player, refresh the player's displayed info
                        if (openedFromPlayer && savedEditId) {
                            openYTPlayer(savedEditId);
                        }
                        
                    } catch(err) {
                        console.error(err);
                        showSuccessToast("Error saving clip.");
                    }
                });
            }

            const addWaveForm = document.getElementById('addWaveForm');
            if (addWaveForm) {
                addWaveForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const name = document.getElementById('waveName').value;
                    const cover = document.getElementById('waveCoverUrl').value;
                    const audio = document.getElementById('waveAudioUrl').value;
                    const newWave = { title: name, cover_url: cover, audio_url: audio, source: 'wave', tags: [..._waveAddTags] };
                    try {
                        const { data, error } = await supabaseClient.from('studiohub_waves').insert([newWave]).select();
                        if (error) throw error;
                        allLoadedWaves.unshift(data[0]);
                        closeAddWaveModal();
                        showSuccessToast("Audio saved to Waves!");
                        renderWavesGrid();
                    } catch(err) { console.error("Error saving wave", err); }
                });
            }

            // Global Audio Event Listeners
            const globalAudioEl = document.getElementById('globalWaveAudio');
            if (globalAudioEl) {
                globalAudioEl.addEventListener('timeupdate', updateGlobalAudioProgress);
                globalAudioEl.addEventListener('ended', nextWave);
                globalAudioEl.addEventListener('play', () => {
                    document.getElementById('playerPlayIcon').classList.add('hidden');
                    document.getElementById('playerPauseIcon').classList.remove('hidden');
                    document.getElementById('playerCover').style.animationPlayState = 'running';
                });
                globalAudioEl.addEventListener('pause', () => {
                    document.getElementById('playerPlayIcon').classList.remove('hidden');
                    document.getElementById('playerPauseIcon').classList.add('hidden');
                    document.getElementById('playerCover').style.animationPlayState = 'paused';
                });
            }

            // ── Tag chip keyboard + autocomplete listeners ─────────────
            const TAG_COMBOS = [
                { inputId: 'addAudioTagInput',  suggestId: 'addAudioTagSuggestions', chipsId: 'addAudioTagChips',  arr: () => _moanAddTags  },
                { inputId: 'editMoanTagInput',   suggestId: 'editMoanTagSuggestions',  chipsId: 'editMoanTagChips',   arr: () => _moanEditTags },
                { inputId: 'addWaveTagInput',    suggestId: 'addWaveTagSuggestions',   chipsId: 'addWaveTagChips',    arr: () => _waveAddTags  },
                { inputId: 'editWaveTagInput',   suggestId: 'editWaveTagSuggestions',  chipsId: 'editWaveTagChips',   arr: () => _waveEditTags },
            ];
            TAG_COMBOS.forEach(({ inputId, suggestId, chipsId, arr }) => {
                const el  = document.getElementById(inputId);
                const sdp = document.getElementById(suggestId);
                if (!el || !sdp) return;

                let focusedIdx = -1;

                function commitTag(val) {
                    const v = val.replace(/,/g,'').trim();
                    if (v && !arr().includes(v)) {
                        arr().push(v);
                        persistTagToLibrary(v);
                        renderTagChips(chipsId, arr());
                    }
                    el.value = '';
                    hideSuggestions(sdp);
                    focusedIdx = -1;
                }

                function showSuggestions(q) {
                    const matches = [...allKnownMoanTags]
                        .filter(t => t.toLowerCase().includes(q.toLowerCase()) && !arr().includes(t))
                        .sort((a,b) => a.localeCompare(b));
                    if (!matches.length || !q) { hideSuggestions(sdp); return; }
                    sdp.innerHTML = matches.map((t, i) => `
                        <div class="tag-suggestion-item" data-tag="${t}" data-idx="${i}" onmousedown="event.preventDefault()" onclick="pickTagSuggestion('${chipsId}','${t}','${suggestId}')">
                            <span class="tag-suggestion-dot"></span>${t}
                        </div>`).join('');
                    sdp.classList.remove('hidden');
                    focusedIdx = -1;
                }

                el.addEventListener('input', () => {
                    const q = el.value.replace(/,$/, '').trim();
                    if (q) showSuggestions(q); else hideSuggestions(sdp);
                    focusedIdx = -1;
                });

                el.addEventListener('focus', () => {
                    // Show all known tags on focus (if input empty)
                    if (!el.value.trim()) showAllSuggestions(sdp, arr());
                });

                el.addEventListener('blur', () => {
                    setTimeout(() => hideSuggestions(sdp), 150);
                });

                el.addEventListener('keydown', (e) => {
                    const items = sdp.querySelectorAll('.tag-suggestion-item');
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        focusedIdx = Math.min(focusedIdx + 1, items.length - 1);
                        items.forEach((it, i) => it.classList.toggle('focused', i === focusedIdx));
                        return;
                    }
                    if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        focusedIdx = Math.max(focusedIdx - 1, 0);
                        items.forEach((it, i) => it.classList.toggle('focused', i === focusedIdx));
                        return;
                    }
                    if ((e.key === 'Enter' || e.key === ',') ) {
                        e.preventDefault();
                        if (focusedIdx >= 0 && items[focusedIdx]) {
                            commitTag(items[focusedIdx].dataset.tag);
                        } else {
                            commitTag(el.value);
                        }
                        return;
                    }
                    if (e.key === 'Escape') { hideSuggestions(sdp); return; }
                    if (e.key === 'Backspace' && el.value === '' && arr().length) {
                        arr().pop();
                        renderTagChips(chipsId, arr());
                    }
                });
            });

            // Close all suggestion dropdowns when clicking outside
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.tag-suggestions') && !e.target.closest('[id$="TagInput"]')) {
                    document.querySelectorAll('.tag-suggestions').forEach(s => s.classList.add('hidden'));
                }
            });

        }); // End of DOMContentLoaded

        // ==========================================
        // TAG LIBRARY + CHIP HELPERS
        // ==========================================

        const _TAG_STORAGE_KEY = 'studiohub_moan_tags_v1';

        // ==========================================
        // MULTI-CATEGORY CLIP PICKER
        // ==========================================
        function getSelectedClipCategoryIds() {
            return [...selectedClipCategoryIds];
        }

        function setClipCategories(ids) {
            selectedClipCategoryIds = ids.map(Number).filter(Boolean);
            _renderCategoryChips();
            _syncCategoryDropdownChecks();
        }

        function toggleClipCategory(id, name) {
            const idx = selectedClipCategoryIds.indexOf(id);
            if (idx === -1) {
                selectedClipCategoryIds.push(id);
            } else {
                selectedClipCategoryIds.splice(idx, 1);
            }
            _renderCategoryChips();
            _syncCategoryDropdownChecks();
        }

        function _renderCategoryChips() {
            const container = document.getElementById('ytClipCategoryChips');
            if (!container) return;
            if (selectedClipCategoryIds.length === 0) {
                container.innerHTML = '';
                return;
            }
            container.innerHTML = selectedClipCategoryIds.map(id => {
                const cat = clipCategories.find(c => c.id === id);
                const name = cat ? cat.name : `Cat ${id}`;
                return `<span class="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600">
                    ${name}
                    <button type="button" onclick="toggleClipCategory(${id},'${name.replace(/'/g,"\\'")}')" class="ml-0.5 hover:text-red-500 leading-none font-bold text-sm">×</button>
                </span>`;
            }).join('');
        }

        function _syncCategoryDropdownChecks() {
            const items = document.querySelectorAll('.cat-picker-item');
            items.forEach(item => {
                const id = parseInt(item.dataset.id);
                const check = item.querySelector('.cat-check');
                if (!check) return;
                if (selectedClipCategoryIds.includes(id)) {
                    check.innerHTML = `<svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>`;
                    check.classList.add('bg-[#7fe826]', 'border-[#7fe826]', 'text-[#111]');
                    check.classList.remove('border-slate-300', 'dark:border-slate-600');
                } else {
                    check.innerHTML = '';
                    check.classList.remove('bg-[#7fe826]', 'border-[#7fe826]', 'text-[#111]');
                    check.classList.add('border-slate-300', 'dark:border-slate-600');
                }
            });
        }

        function toggleCategoryPicker() {
            const dropdown = document.getElementById('ytCategoryDropdown');
            if (!dropdown) return;
            const isHidden = dropdown.classList.contains('hidden');
            if (isHidden) {
                dropdown.classList.remove('hidden');
                _syncCategoryDropdownChecks();
                // Close when clicking outside
                setTimeout(() => {
                    document.addEventListener('click', _closeCatPickerOnOutsideClick, { once: true });
                }, 10);
            } else {
                dropdown.classList.add('hidden');
            }
        }

        function _closeCatPickerOnOutsideClick(e) {
            const dropdown = document.getElementById('ytCategoryDropdown');
            const btn = document.getElementById('ytCategoryPickerBtn');
            if (dropdown && !dropdown.contains(e.target) && btn && !btn.contains(e.target)) {
                dropdown.classList.add('hidden');
            } else if (dropdown && !dropdown.classList.contains('hidden')) {
                // Re-attach if click was inside
                setTimeout(() => {
                    document.addEventListener('click', _closeCatPickerOnOutsideClick, { once: true });
                }, 10);
            }
        }

        function loadTagLibrary() {
            try {
                const raw = localStorage.getItem(_TAG_STORAGE_KEY);
                const saved = raw ? JSON.parse(raw) : [];
                saved.forEach(t => allKnownMoanTags.add(t));
            } catch(e) { /* ignore */ }
        }

        function persistTagToLibrary(tag) {
            if (!tag) return;
            allKnownMoanTags.add(tag);
            try {
                localStorage.setItem(_TAG_STORAGE_KEY, JSON.stringify([...allKnownMoanTags]));
            } catch(e) { /* ignore */ }
        }

        function seedTagLibraryFromData() {
            // Harvest tags from waves table
            allLoadedWaves.forEach(w => {
                const tags = Array.isArray(w.tags) ? w.tags : (w.tags ? String(w.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
                tags.forEach(t => { if(t) allKnownMoanTags.add(t); });
            });
            // Harvest tags from all loaded card audio_clips
            if (typeof allLoadedCards !== 'undefined') {
                allLoadedCards.forEach(card => {
                    (card.audio_clips || []).forEach(clip => {
                        const tags = Array.isArray(clip.tags) ? clip.tags : (clip.tags ? String(clip.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
                        tags.forEach(t => { if(t) allKnownMoanTags.add(t); });
                    });
                });
            }
            // Persist the merged set
            try {
                localStorage.setItem(_TAG_STORAGE_KEY, JSON.stringify([...allKnownMoanTags]));
            } catch(e) { /* ignore */ }
        }

        function hideSuggestions(sdp) {
            if (sdp) sdp.classList.add('hidden');
        }

        function showAllSuggestions(sdp, currentArr) {
            const all = [...allKnownMoanTags]
                .filter(t => !currentArr.includes(t))
                .sort((a,b) => a.localeCompare(b));
            if (!all.length) { hideSuggestions(sdp); return; }
            // Map back chipsId from suggestId
            const suggestId = sdp.id;
            const map = {
                'addAudioTagSuggestions': 'addAudioTagChips',
                'editMoanTagSuggestions': 'editMoanTagChips',
                'addWaveTagSuggestions':  'addWaveTagChips',
                'editWaveTagSuggestions': 'editWaveTagChips',
            };
            const chipsId = map[suggestId] || '';
            sdp.innerHTML = all.map(t => `
                <div class="tag-suggestion-item" data-tag="${t}" onmousedown="event.preventDefault()" onclick="pickTagSuggestion('${chipsId}','${t}','${suggestId}')">
                    <span class="tag-suggestion-dot"></span>${t}
                </div>`).join('');
            sdp.classList.remove('hidden');
        }

        function pickTagSuggestion(chipsId, tag, suggestId) {
            const map = {
                'addAudioTagChips': _moanAddTags,
                'editMoanTagChips': _moanEditTags,
                'addWaveTagChips':  _waveAddTags,
                'editWaveTagChips': _waveEditTags,
            };
            const arr = map[chipsId];
            const sdp = document.getElementById(suggestId);
            const inputMap = {
                'addAudioTagChips': 'addAudioTagInput',
                'editMoanTagChips': 'editMoanTagInput',
                'addWaveTagChips':  'addWaveTagInput',
                'editWaveTagChips': 'editWaveTagInput',
            };
            if (arr && !arr.includes(tag)) {
                arr.push(tag);
                persistTagToLibrary(tag);
                renderTagChips(chipsId, arr);
            }
            hideSuggestions(sdp);
            const inp = document.getElementById(inputMap[chipsId]);
            if (inp) { inp.value = ''; inp.focus(); }
        }

        function renderTagChips(chipsId, tagsArr) {
            const container = document.getElementById(chipsId);
            if (!container) return;
            container.innerHTML = tagsArr.map((tag, i) => `
                <span class="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#7fe826]/15 text-[#3d7a0a] dark:text-[#7fe826] border border-[#7fe826]/30">
                    ${tag}
                    <button type="button" onclick="removeTagFromChips('${chipsId}',${i})" class="ml-0.5 text-[#3d7a0a] dark:text-[#7fe826] hover:text-red-500 leading-none font-bold text-sm">×</button>
                </span>`).join('');
        }

        function removeTagFromChips(chipsId, index) {
            const map = {
                'addAudioTagChips': _moanAddTags,
                'editMoanTagChips': _moanEditTags,
                'addWaveTagChips':  _waveAddTags,
                'editWaveTagChips': _waveEditTags,
            };
            const arr = map[chipsId];
            if (!arr) return;
            arr.splice(index, 1);
            renderTagChips(chipsId, arr);
        }

        // Load from localStorage immediately
        loadTagLibrary();

