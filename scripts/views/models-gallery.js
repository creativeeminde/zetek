        // ==========================================
        // CARD VIEW TOGGLE
        // ==========================================
        let isCardViewActive = false;

        function getHighestSkill(card) {
            const skills = {
                'BJ': card.skill_bj ?? 50,
                'Ride': card.skill_ride ?? 50,
                'Doggy': card.skill_doggy ?? 50,
                'Missionary': card.skill_missionary ?? 50,
                'Rev. Cowgirl': card.skill_revcowgirl ?? 50,
                'Moan Heat': card.skill_moanheat ?? 50
            };
            let topName = 'BJ', topVal = 0;
            for (const [name, val] of Object.entries(skills)) {
                if (val > topVal) { topVal = val; topName = name; }
            }
            return { name: topName, value: topVal };
        }

        function getAvatarUrl(card) {
            const assets = card.related_images_with_tags || [];
            const avatarAsset = assets.find(a => (a.tags || '').toLowerCase().includes('avatar'));
            if (avatarAsset) return avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset;
            return card.main_image_url || '';
        }

        function generateBannerCardHTML(card) {
            const avatarUrl = optimizeMediaUrl(getAvatarUrl(card), false, 400);
            // Card's zoomed background uses the model's Main Image URL, not a Face-tagged asset.
            const bgUrl = optimizeMediaUrl(card.main_image_url || getAvatarUrl(card), false, 900);
            const ratingNum = card.rating_hotness ?? 50;
            const topSkill = getHighestSkill(card);
            const assets = (card.related_images_with_tags || []).filter(a => a && (a.url || a.image_url || a.src));
            const clips = (typeof ytGlobalClips !== 'undefined' && Array.isArray(ytGlobalClips)) ? ytGlobalClips.filter(c => String(c.card_id) === String(card.id) || (Array.isArray(c.card_ids) && c.card_ids.some(id => String(id) === String(card.id)))) : [];
            const thumbnails = assets.filter(a => !(a.tags || '').toLowerCase().split(',').map(x=>x.trim()).includes('avatar')).slice(0,3);
            while (thumbnails.length < 3 && assets.length > thumbnails.length) thumbnails.push(assets[thumbnails.length]);
            const tags = (Array.isArray(card.tags) ? card.tags : String(card.tags || '').split(',')).map(t => String(t).trim()).filter(Boolean);
            const iconImage = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
            const iconPlay = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
            const iconEdit = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4z"/></svg>';
            const thumbsHTML = thumbnails.map(a => `<img class="model-card-preview" src="${optimizeMediaUrl(a.url || a.image_url || a.src, false, 160)}" loading="lazy" alt="Model image">`).join('');
            return `
                <div class="model-banner-card" onclick="openModelById(${card.id})" title="${card.title || ''}">
                    <div class="model-banner-bg"><img data-src="${bgUrl}" class="lazy-media" loading="lazy" decoding="async"></div>
                    <div class="model-banner-overlay"></div>
                    <div class="model-banner-avatar"><img data-src="${avatarUrl}" class="lazy-media" loading="lazy" decoding="async"></div>
                    <div class="model-banner-content">
                        <div class="model-banner-heading"><div class="model-banner-name">${card.title || 'Unnamed'}</div>
                        <span class="model-banner-rating">★ ${ratingNum}%</span>
                        <span class="model-banner-skill">${topSkill.name}: ${topSkill.value}%</span></div>
                        <div class="model-banner-meta"><span>${iconImage} ${assets.length} Images</span><span>${iconPlay} ${clips.length} Clips</span></div>
                        <div class="model-banner-tags">${tags.slice(0,4).map(t=>`<span>${t}</span>`).join('')}${tags.length>4?`<span>+${tags.length-4}</span>`:''}</div>
                    </div>
                    <div class="model-banner-previews">${thumbsHTML}</div>
                    <div class="model-banner-actions">
                        <button class="model-banner-profile" onclick="event.stopPropagation();openModelById(${card.id})">View Profile</button>
                        <div class="model-banner-action-row">
                            <button title="View images" onclick="event.stopPropagation();openModelById(${card.id})">${iconImage}</button>
                            <button title="View clips" onclick="event.stopPropagation();openModelById(${card.id})">${iconPlay}</button>
                            <button title="Edit model" onclick="event.stopPropagation();openModelById(${card.id})">${iconEdit}</button>
                        </div>
                    </div>
                    ${favHeart("model",card.id,card.title,card.main_image_url,card.id)}
                </div>`;
        }

        function renderCardView(items) {
            const cardGrid = document.getElementById('modelsCardGrid');
            if (!cardGrid) return;
            cardGrid.innerHTML = '';
            if (!items || items.length === 0) return;
            let html = '';
            items.forEach(card => { html += generateBannerCardHTML(card); });
            cardGrid.innerHTML = html;
            // Observe lazy images
            cardGrid.querySelectorAll('.lazy-media:not(.observed)').forEach(el => {
                el.classList.add('observed');
                globalIntersectionObserver.observe(el);
            });
        }

        function toggleCardView() {
            isCardViewActive = !isCardViewActive;
            const btn = document.getElementById('cardViewToggleBtn');
            const grid = document.getElementById('modelsGrid');
            const cardGrid = document.getElementById('modelsCardGrid');
            const sentinel = document.getElementById('gallerySentinel');

            if (btn) btn.classList.toggle('active', isCardViewActive);

            if (isCardViewActive) {
                // Switch to card view
                if (grid) grid.style.display = 'none';
                if (cardGrid) cardGrid.classList.add('active');
                if (sentinel) sentinel.style.display = 'none';
                // Render all filtered items as banner cards
                renderCardView(renderState.gallery.items);
            } else {
                // Switch back to grid view
                if (grid) grid.style.display = '';
                if (cardGrid) { cardGrid.classList.remove('active'); cardGrid.innerHTML = ''; }
                if (sentinel) sentinel.style.display = '';
            }
        }

        // Patch applyFilters to also refresh card view when active
        const _origApplyFilters = applyFilters;
        // We'll hook into renderMore instead — see below

        // ==========================================
        // /CARD VIEW TOGGLE
        // ==========================================

        function toggleGalleryVideoMode() {
            isGalleryVideoMode = !isGalleryVideoMode;
            const toggleBg = document.getElementById('galleryVideoModeToggle');
            const toggleThumb = document.getElementById('galleryVideoModeThumb');
            const modeLabel = document.getElementById('galleryVideoModeLabel');
            
            if (isGalleryVideoMode) {
                toggleBg.classList.replace('bg-slate-300', 'bg-[#7fe826]');
                toggleBg.classList.replace('dark:bg-slate-600', 'dark:bg-[#7fe826]');
                toggleThumb.style.transform = 'translateX(16px)';
                modeLabel.textContent = 'Videos';
            } else {
                toggleBg.classList.replace('bg-[#7fe826]', 'bg-slate-300');
                toggleBg.classList.replace('dark:bg-[#7fe826]', 'dark:bg-slate-600');
                toggleThumb.style.transform = 'translateX(0)';
                modeLabel.textContent = 'Images';
            }
            const grid = document.getElementById('modelsGrid');
            if (grid) grid.innerHTML = '';
            renderState.gallery.index = 0;
            renderMore('gallery');
        }

        function openModelModal() { 
            document.getElementById('modelName').value = '';
            document.getElementById('modelImage').value = '';
            const siteEl = document.getElementById('modelSiteName'); if (siteEl) siteEl.value = '';
            newModelSelectedTags.clear();
            const searchEl = document.getElementById('newModelTagSearch');
            if (searchEl) searchEl.value = '';
            const createBtn = document.getElementById('newModelTagCreateBtn');
            if (createBtn) createBtn.classList.add('hidden');
            const hint = document.getElementById('newModelTagHint');
            if (hint) hint.classList.add('hidden');
            renderNewModelTags();
            document.getElementById('addModelModal').classList.add('active'); 
        }
        function closeModelModal() { document.getElementById('addModelModal').classList.remove('active'); }
        function openEditMainImageModal() {
            if (!currentActiveModelData) return;
            // Pre-fill name
            document.getElementById('editModelNameInput').value = currentActiveModelData.title || '';
            // Pre-fill image URL
            document.getElementById('editMainImageUrlInput').value = currentActiveModelData.main_image_url || '';
            document.getElementById('editMainClipUrlInput').value = currentActiveModelData.main_clip_url || '';
            // Pre-fill site name
            const editSiteEl = document.getElementById('editModelSiteName');
            if (editSiteEl) editSiteEl.value = currentActiveModelData.site_name || '';
            // Pre-fill tags
            const currentTags = (currentActiveModelData.tags || '').split(',').map(t => t.trim()).filter(Boolean);
            editModelSelectedTags = new Set(currentTags);
            const searchEl = document.getElementById('editModelTagSearch');
            if (searchEl) searchEl.value = '';
            document.getElementById('editModelTagCreateBtn')?.classList.add('hidden');
            document.getElementById('editModelTagHint')?.classList.add('hidden');
            renderEditModelTags();
            document.getElementById('editMainImageModal').classList.add('active');
        }
        function closeEditMainImageModal() {
            document.getElementById('editMainImageModal').classList.remove('active');
            // Reset delete confirm zone when modal closes
            cancelDeleteModel();
        }

        function promptDeleteModel() {
            if (!currentActiveModelData) return;
            document.getElementById('deleteModelConfirmName').textContent = currentActiveModelData.title || 'this model';
            document.getElementById('deleteModelConfirmZone').classList.remove('hidden');
            document.getElementById('deleteModelTriggerBtn').classList.add('hidden');
        }

        function cancelDeleteModel() {
            const zone = document.getElementById('deleteModelConfirmZone');
            const btn  = document.getElementById('deleteModelTriggerBtn');
            if (zone) zone.classList.add('hidden');
            if (btn)  btn.classList.remove('hidden');
        }

        async function confirmDeleteModel() {
            if (!currentActiveModelData) return;
            const modelId   = currentActiveModelData.id;
            const modelName = currentActiveModelData.title || 'Model';
            const confirmBtn = document.getElementById('deleteModelConfirmBtn');

            // Disable button to prevent double-click
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Deleting…';

            try {
                // 1. Delete all clips associated with this model (by card_id)
                const { error: clipsErr } = await supabaseClient
                    .from('studiohub_global_clips')
                    .delete()
                    .eq('card_id', modelId);
                if (clipsErr) throw clipsErr;

                // 2. Delete the model card itself (images are stored as JSON columns on the card row)
                const { error: cardErr } = await supabaseClient
                    .from('studiohub_models')
                    .delete()
                    .eq('id', modelId);
                if (cardErr) throw cardErr;

                // 3. Remove from in-memory arrays
                allLoadedCards = allLoadedCards.filter(c => c.id !== modelId);
                ytGlobalClips  = (typeof ytGlobalClips !== 'undefined')
                    ? ytGlobalClips.filter(cl => cl.card_id !== modelId)
                    : [];

                // 4. Close modal & navigate away from the now-deleted model's page
                closeEditMainImageModal();
                currentActiveModelData = null;

                // Navigate back to Models view
                const modelsNavBtn = document.querySelector('.nav-item[data-target="modelsView"]');
                if (modelsNavBtn) modelsNavBtn.click();

                // Refresh gallery-related UI
                buildFilters();
                applyFilters();
                renderGalleryAlphabetBar();
                if (typeof initRunway === 'function') initRunway();
                if (typeof buildSiteFilterBar === 'function') buildSiteFilterBar();
                if (typeof buildRunwaySiteBar === 'function') buildRunwaySiteBar();
                if (typeof renderClipsModelCarousel === 'function') renderClipsModelCarousel();

                showSuccessToast(`"${modelName}" and all associated data deleted.`);
            } catch (err) {
                console.error('Error deleting model:', err);
                confirmBtn.disabled = false;
                confirmBtn.textContent = 'Yes, Delete Everything';
                alert('Delete failed. Check the console for details.');
            }
        }
        function showSuccessToast(msg) { 
            document.getElementById('toastMessage').innerText = msg || 'Action completed successfully!';
            document.getElementById('successToast').classList.add('show'); 
            setTimeout(() => document.getElementById('successToast').classList.remove('show'), 3000); 
        }
        function openAddMediaModal(isClip) { 
            isAddingClip = isClip;
            // Remember which view triggered the modal so we can return to it after saving
            const allAssetsVisible = !document.getElementById('allAssetsView').classList.contains('hidden');
            window._addMediaOriginView = allAssetsVisible ? 'allAssetsView' : 'closeUpView';
            document.getElementById('mediaUrlInput').value = '';
                    document.getElementById('mediaUrlPreview').innerHTML = '';
                    document.getElementById('mediaUrlPreview').classList.add('hidden');
            newMediaSelectedTags.clear();
            mediaPerImageTags.clear(); mediaSelectedImageUrl = null;
            document.getElementById('addMediaR2Status').textContent = 'Select one or more images to upload, then click Save Media.';
            renderMediaImageThumbnails();
            document.getElementById('newMediaTagInput').value = '';
            renderNewMediaTags();
            document.getElementById('addMediaModal').classList.add('active'); 
        }
        function closeAddMediaModal() { document.getElementById('addMediaModal').classList.remove('active'); }
        function openAddWaveModal() {
            _waveAddTags = [];
            renderTagChips('addWaveTagChips', _waveAddTags, () => renderTagChips('addWaveTagChips', _waveAddTags));
            document.getElementById('addWaveModal').classList.add('active');
        }
        function closeAddWaveModal() {
            document.getElementById('addWaveModal').classList.remove('active');
            ['waveName','waveCoverUrl','waveAudioUrl','addWaveTagInput'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
            _waveAddTags = [];
        }
        function openAddAudioModal() {
            _moanAddTags = [];
            renderTagChips('addAudioTagChips', _moanAddTags, () => renderTagChips('addAudioTagChips', _moanAddTags));
            document.getElementById('addAudioModal').classList.add('active');
        }
        function closeAddAudioModal() {
            document.getElementById('addAudioModal').classList.remove('active');
            const ti = document.getElementById('audioTitleInput');
            const ui = document.getElementById('audioUrlInput');
            if (ti) ti.value = '';
            if (ui) ui.value = '';
            _moanAddTags = [];
        }
        function openEditMoanModal(index) {
            if (!currentActiveModelData) return;
            const clips = currentActiveModelData.audio_clips || [];
            const clip = clips[index];
            if (!clip) return;
            editingMoanIndex = index;
            document.getElementById('editMoanTitle').value = clip.title || '';
            document.getElementById('editMoanUrl').value = clip.url || '';
            _moanEditTags = Array.isArray(clip.tags) ? [...clip.tags] : (clip.tags ? clip.tags.split(',').map(t=>t.trim()).filter(Boolean) : []);
            renderTagChips('editMoanTagChips', _moanEditTags, () => renderTagChips('editMoanTagChips', _moanEditTags));
            document.getElementById('editMoanModal').classList.add('active');
        }
        function closeEditMoanModal() {
            document.getElementById('editMoanModal').classList.remove('active');
            editingMoanIndex = -1; _moanEditTags = [];
        }
        async function saveEditMoan() {
            if (!currentActiveModelData || editingMoanIndex < 0) return;
            const clips = currentActiveModelData.audio_clips || [];
            const title = document.getElementById('editMoanTitle').value.trim() || clips[editingMoanIndex].title;
            const url   = document.getElementById('editMoanUrl').value.trim()   || clips[editingMoanIndex].url;
            clips[editingMoanIndex] = { ...clips[editingMoanIndex], title, url, tags: [..._moanEditTags] };
            currentActiveModelData.audio_clips = clips;
            _moanEditTags.forEach(t => persistTagToLibrary(t));
            try {
                await supabaseClient.from('studiohub_models').update({ audio_clips: clips }).eq('id', currentActiveModelData.id);
                showSuccessToast('Moan updated! ✏️');
                renderAudioClips();
                closeEditMoanModal();
            } catch(e) { console.error('Error saving moan edit', e); }
        }
        function openEditWaveModal(id) {
            const wave = allLoadedWaves.find(w => w.id === id);
            if (!wave) return;
            editingWaveId = id;
            document.getElementById('editWaveId').value = id;
            document.getElementById('editWaveTitle').value = wave.title || '';
            document.getElementById('editWaveCover').value = wave.cover_url || '';
            document.getElementById('editWaveAudio').value = wave.audio_url || '';
            // Show/hide cover row based on source
            const coverRow = document.getElementById('editWaveCoverRow');
            if (coverRow) coverRow.style.display = wave.source === 'moan' ? 'none' : '';
            const modalTitle = document.getElementById('editWaveModalTitle');
            if (modalTitle) modalTitle.textContent = wave.source === 'moan' ? 'Edit Moan' : 'Edit Audio';
            _waveEditTags = Array.isArray(wave.tags) ? [...wave.tags] : (wave.tags ? String(wave.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
            renderTagChips('editWaveTagChips', _waveEditTags, () => renderTagChips('editWaveTagChips', _waveEditTags));
            document.getElementById('editWaveModal').classList.add('active');
        }
        function closeEditWaveModal() {
            document.getElementById('editWaveModal').classList.remove('active');
            editingWaveId = null; _waveEditTags = [];
        }
        async function saveEditWave() {
            if (!editingWaveId) return;
            const title     = document.getElementById('editWaveTitle').value.trim();
            const cover_url = document.getElementById('editWaveCover').value.trim();
            const audio_url = document.getElementById('editWaveAudio').value.trim();
            const tags      = [..._waveEditTags];
            tags.forEach(t => persistTagToLibrary(t));
            const updates   = { title, audio_url, tags };
            if (cover_url) updates.cover_url = cover_url;
            try {
                await supabaseClient.from('studiohub_waves').update(updates).eq('id', editingWaveId);
                const idx = allLoadedWaves.findIndex(w => w.id === editingWaveId);
                if (idx > -1) allLoadedWaves[idx] = { ...allLoadedWaves[idx], ...updates };
                showSuccessToast('Audio updated! ✏️');
                renderWavesGrid();
                closeEditWaveModal();
            } catch(e) { console.error('Error saving wave edit', e); }
        }
        function closeTagPicker() { document.getElementById('tagPickerModal').classList.remove('active'); }
        function openCategoryModal() {
    // Optional: Reset the form every time you open it to ensure it's clean
    const form = document.getElementById('categoryForm');
    if (form) form.reset();
    
    document.getElementById('categoryModal').classList.add('active');
}

function closeCategoryModal() {
    document.getElementById('categoryModal').classList.remove('active');
}

        // Persistent, reusable model tag library (separate from model assignments).
        async function loadPersistentModelTags() {
            if (!supabaseClient) return;
            const { data, error } = await supabaseClient.from('studiohub_model_tags').select('name');
            if (error) { console.warn('Model tag library unavailable:', error.message); return; }
            (data || []).forEach(row => { if (row.name) customModelTags.add(row.name); });
            renderNewModelTags();
            renderEditModelTags();
        }
        async function persistModelTag(name) {
            const clean = String(name || '').trim().replace(/\s+/g, ' ');
            if (!clean || clean.length > 80) { alert('Tag must be 1–80 characters.'); return false; }
            const { error } = await supabaseClient.from('studiohub_model_tags').upsert({name:clean}, {onConflict:'name'});
            if (error) { console.error('Could not save model tag:', error); alert('Could not save tag in Supabase. Run the supplied SQL first.'); return false; }
            customModelTags.add(clean);
            return true;
        }

        // --- NEW MODEL TAGS SYSTEM ---
        function _getAllModelTags() {
            let tempSet = new Set();
            allLoadedCards.forEach(c => {
                const addTags = (str) => { if(str) str.split(',').forEach(t => { const v = t.trim(); if(v) tempSet.add(v); }); };
                addTags(c.tags); addTags(c.class_tags); addTags(c.amazing_at_tags);
                (c.related_images_with_tags || []).forEach(a => { if(a.tags) a.tags.split(',').forEach(t => { const v = t.trim(); if(v) tempSet.add(v); }); });
                (c.related_videos_with_tags || []).forEach(v => { if(v.tags) v.tags.split(',').forEach(t => { const vv = t.trim(); if(vv) tempSet.add(vv); }); });
            });
            // merge in any custom tags created this session
            customModelTags.forEach(t => tempSet.add(t));
            return Array.from(tempSet).filter(t => t).sort();
        }

        function renderNewModelTags(filterStr) {
            const grid = document.getElementById('newModelTagsGrid');
            if (!grid) return;
            const q = (filterStr || '').toLowerCase().trim();
            let displayTags = _getAllModelTags();
            if (q) displayTags = displayTags.filter(t => t.toLowerCase().includes(q));

            if (displayTags.length === 0) {
                grid.innerHTML = q
                    ? `<span class="text-xs text-slate-400 dark:text-slate-500 italic">No matching tags — click <strong>Create</strong> to add "<strong>${q}</strong>".</span>`
                    : '<span class="text-xs text-slate-500">No tags yet. Type a name above to create one!</span>';
                return;
            }
            grid.innerHTML = displayTags.map(tag => {
                const isSelected = newModelSelectedTags.has(tag);
                const isNew = customModelTags.has(tag);
                return `
                    <button type="button" onclick="toggleNewModelTag('${tag.replace(/'/g, "\\'")}')"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all border
                        ${isSelected
                            ? 'bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] border-transparent shadow-md'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#7fe826] hover:text-[#3d7a0a] dark:hover:text-[#7fe826]'}">
                        ${isNew ? '<span class="w-1.5 h-1.5 rounded-full bg-[#7fe826] flex-shrink-0"></span>' : ''}
                        ${tag}
                    </button>
                `;
            }).join('');
        }

        function toggleNewModelTag(tag) {
            if (newModelSelectedTags.has(tag)) newModelSelectedTags.delete(tag);
            else newModelSelectedTags.add(tag);
            const q = document.getElementById('newModelTagSearch')?.value || '';
            renderNewModelTags(q);
        }

        function filterModelTagsGrid() {
            const searchEl = document.getElementById('newModelTagSearch');
            const q = searchEl ? searchEl.value.trim() : '';
            renderNewModelTags(q);

            // Show/hide "Create" button — only if typed value doesn't already exist
            const allTags = _getAllModelTags();
            const exact = allTags.some(t => t.toLowerCase() === q.toLowerCase());
            const createBtn = document.getElementById('newModelTagCreateBtn');
            const hint = document.getElementById('newModelTagHint');
            if (q && !exact) {
                createBtn?.classList.remove('hidden');
                hint?.classList.remove('hidden');
            } else {
                createBtn?.classList.add('hidden');
                hint?.classList.add('hidden');
            }
        }

        function handleModelTagSearchKey(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const createBtn = document.getElementById('newModelTagCreateBtn');
                if (!createBtn?.classList.contains('hidden')) {
                    createAndSelectModelTag();
                }
            }
        }

        async function createAndSelectModelTag() {
            const searchEl = document.getElementById('newModelTagSearch');
            if (!searchEl) return;
            const newTag = searchEl.value.trim();
            if (!newTag) return;

            // Check it doesn't already exist
            const allTags = _getAllModelTags();
            const existing = allTags.find(t => t.toLowerCase() === newTag.toLowerCase());
            const finalTag = existing || newTag;

            if (!existing && !(await persistModelTag(finalTag))) return; // save globally
            newModelSelectedTags.add(finalTag);           // auto-select it

            // Reset search
            searchEl.value = '';
            document.getElementById('newModelTagCreateBtn')?.classList.add('hidden');
            document.getElementById('newModelTagHint')?.classList.add('hidden');
            renderNewModelTags();

            showSuccessToast(`Tag "${finalTag}" ${existing ? 'selected' : 'created & selected'}!`);
        }

        // ── Edit Model tag helpers ─────────────────────────────────────
        function renderEditModelTags(filterStr) {
            const grid = document.getElementById('editModelTagsGrid');
            if (!grid) return;
            const q = (filterStr || '').toLowerCase().trim();
            let displayTags = _getAllModelTags();
            if (q) displayTags = displayTags.filter(t => t.toLowerCase().includes(q));

            if (displayTags.length === 0) {
                grid.innerHTML = q
                    ? `<span class="text-xs text-slate-400 dark:text-slate-500 italic">No matching tags — click <strong>Create</strong> to add "<strong>${q}</strong>".</span>`
                    : '<span class="text-xs text-slate-500">No tags yet. Type above to create one!</span>';
                return;
            }
            grid.innerHTML = displayTags.map(tag => {
                const isSelected = editModelSelectedTags.has(tag);
                const isNew = customModelTags.has(tag);
                return `<button type="button" onclick="toggleEditModelTag('${tag.replace(/'/g, "\\'")}')"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all border
                    ${isSelected
                        ? 'bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] border-transparent shadow-md'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#7fe826] hover:text-[#3d7a0a] dark:hover:text-[#7fe826]'}">
                    ${isNew ? '<span class="w-1.5 h-1.5 rounded-full bg-[#7fe826] flex-shrink-0"></span>' : ''}
                    ${tag}
                </button>`;
            }).join('');
        }

        function toggleEditModelTag(tag) {
            if (editModelSelectedTags.has(tag)) editModelSelectedTags.delete(tag);
            else editModelSelectedTags.add(tag);
            renderEditModelTags(document.getElementById('editModelTagSearch')?.value || '');
        }

        function filterEditModelTagsGrid() {
            const q = document.getElementById('editModelTagSearch')?.value.trim() || '';
            renderEditModelTags(q);
            const allTags = _getAllModelTags();
            const exact = allTags.some(t => t.toLowerCase() === q.toLowerCase());
            document.getElementById('editModelTagCreateBtn')?.classList.toggle('hidden', !q || exact);
            document.getElementById('editModelTagHint')?.classList.toggle('hidden', !q || exact);
        }

        function handleEditModelTagSearchKey(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (!document.getElementById('editModelTagCreateBtn')?.classList.contains('hidden')) {
                    createAndSelectEditModelTag();
                }
            }
        }

        async function createAndSelectEditModelTag() {
            const searchEl = document.getElementById('editModelTagSearch');
            if (!searchEl) return;
            const newTag = searchEl.value.trim();
            if (!newTag) return;
            const allTags = _getAllModelTags();
            const existing = allTags.find(t => t.toLowerCase() === newTag.toLowerCase());
            const finalTag = existing || newTag;
            if (!existing && !(await persistModelTag(finalTag))) return;
            editModelSelectedTags.add(finalTag);
            searchEl.value = '';
            document.getElementById('editModelTagCreateBtn')?.classList.add('hidden');
            document.getElementById('editModelTagHint')?.classList.add('hidden');
            renderEditModelTags();
            showSuccessToast(`Tag "${finalTag}" ${existing ? 'selected' : 'created & selected'}!`);
        }

        async function createNewMediaTag() {
            const input = document.getElementById('newMediaTagInput');
            const button = document.getElementById('newMediaTagCreateBtn');
            const tag = input.value.trim().replace(/\s+/g, ' ');
            if (!tag || tag.length > 80 || tag.includes(',')) { alert('Enter a tag name (1–80 characters, no commas).'); return; }
            const existing = _getAllModelTags().find(t => t.toLowerCase() === tag.toLowerCase());
            button.disabled = true;
            try {
                const chosen = existing || tag;
                if (!existing && !(await persistModelTag(chosen))) return;
                newMediaSelectedTags.add(chosen);
                saveSelectedMediaImageTags();
                input.value = '';
                renderNewMediaTags();
                showSuccessToast(existing ? 'Existing tag selected!' : 'Tag created and selected!');
            } finally { button.disabled = false; }
        }
        document.getElementById('newMediaTagInput')?.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); createNewMediaTag(); }
        });

        function renderNewMediaTags() {
            const grid = document.getElementById('newMediaTagsGrid');
            if (!grid) return;
            const displayTags = _getAllModelTags();
            grid.replaceChildren();
            if (!displayTags.length) {
                const hint = document.createElement('span');
                hint.className = 'text-xs text-slate-500';
                hint.textContent = 'No tags yet. Create one above.';
                grid.append(hint);
                return;
            }
            displayTags.forEach(tag => {
                const selected = newMediaSelectedTags.has(tag);
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = tag;
                button.className = 'px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors border ' +
                    (selected ? 'bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] border-transparent shadow-md' :
                    'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300');
                button.addEventListener('click', () => toggleNewMediaTag(tag));
                grid.append(button);
            });
        }

        function toggleNewMediaTag(tag) {
            if (newMediaSelectedTags.has(tag)) newMediaSelectedTags.delete(tag);
            else newMediaSelectedTags.add(tag);
            saveSelectedMediaImageTags();
            renderNewMediaTags();
        }

        // Independent tag selections for each image in the Add Media form.
        const mediaPerImageTags = new Map();
        let mediaSelectedImageUrl = null;
        function mediaFormUrls() {
            return (document.getElementById('mediaUrlInput')?.value || '').split(',').map(u => u.trim()).filter(Boolean);
        }
        function saveSelectedMediaImageTags() {
            if (mediaSelectedImageUrl) mediaPerImageTags.set(mediaSelectedImageUrl, new Set(newMediaSelectedTags));
            renderMediaImageThumbnails();
        }
        function selectMediaImage(url) {
            if (mediaSelectedImageUrl === url) return;
            if (mediaSelectedImageUrl) mediaPerImageTags.set(mediaSelectedImageUrl, new Set(newMediaSelectedTags));
            mediaSelectedImageUrl = url;
            newMediaSelectedTags.clear();
            for (const tag of (mediaPerImageTags.get(url) || [])) newMediaSelectedTags.add(tag);
            renderNewMediaTags();
            renderMediaImageThumbnails();
        }
        function renderMediaImageThumbnails() {
            const urls = [...new Set(mediaFormUrls())];
            const section = document.getElementById('mediaThumbnailSection');
            const grid = document.getElementById('mediaThumbnailGrid');
            const preview = document.getElementById('mediaUrlPreview');
            if (!section || !grid) return;
            if (preview) { preview.innerHTML = ''; preview.classList.add('hidden'); }
            section.classList.toggle('hidden', !urls.length);
            if (!urls.length) { mediaSelectedImageUrl = null; grid.replaceChildren(); return; }
            if (!urls.includes(mediaSelectedImageUrl)) {
                mediaSelectedImageUrl = urls[0];
                newMediaSelectedTags.clear();
                for (const tag of (mediaPerImageTags.get(mediaSelectedImageUrl) || [])) newMediaSelectedTags.add(tag);
                renderNewMediaTags();
            }
            grid.replaceChildren();
            urls.forEach((url, index) => {
                const selected = url === mediaSelectedImageUrl;
                const tags = mediaPerImageTags.get(url);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'relative rounded-xl overflow-hidden border-2 aspect-square bg-slate-100 dark:bg-slate-900 ' + (selected ? 'border-[#7fe826] ring-2 ring-[#7fe826]/40' : 'border-slate-200 dark:border-slate-700');
                btn.title = 'Image ' + (index + 1) + ': ' + (tags?.size || 0) + ' tags';
                const img = document.createElement('img');
                img.src = url; img.alt = 'Image ' + (index + 1);
                img.loading = 'lazy'; img.className = 'w-full h-full object-cover';
                const count = document.createElement('span');
                count.className = 'absolute bottom-1 left-1 rounded-md bg-black/75 text-white text-[10px] px-1.5 py-0.5';
                count.textContent = (index + 1) + ' · ' + (tags?.size || 0) + ' tags';
                btn.append(img, count);
                btn.addEventListener('click', () => selectMediaImage(url));
                grid.append(btn);
            });
            const activeIndex = urls.indexOf(mediaSelectedImageUrl);
            document.getElementById('mediaSelectedLabel').textContent = 'Image ' + (activeIndex + 1) + ' of ' + urls.length + ' selected — choose its tags below, then click the next thumbnail.';
            document.getElementById('mediaTagProgress').textContent = '(' + urls.filter(url => mediaPerImageTags.get(url)?.size).length + '/' + urls.length + ' tagged)';
        }

        async function openCloseUpPage(cardData) {
            if (!document.getElementById('modelsView').classList.contains('hidden')) {
                savedGalleryScrollPosition = window.scrollY || document.documentElement.scrollTop || 0;
            }
            currentActiveModelData = cardData;
            document.querySelector('.nav-item[data-target="closeUpView"]').click();
            
            document.getElementById('closeUpModelName').textContent = cardData.title || 'Unknown Model';
            document.getElementById('closeUpMainImage').src = optimizeMediaUrl(cardData.main_image_url, false, 800);
            
            const assets = cardData.related_images_with_tags || [];
            let allMedia = [cardData.main_image_url];
            assets.forEach((a) => {
                const url = a.url || a.image_url || a.src || (typeof a === 'string' ? a : null);
                if (url && !url.match(/\.(mp4|webm|ogg|mov)$/i)) allMedia.push(url);
            });

            const mobileCarousel = document.getElementById('mobileCloseUpCarousel');
            if (mobileCarousel) {
                mobileCarousel.innerHTML = allMedia.map((url, idx) => `
                    <img data-src="${optimizeMediaUrl(url, false, 150)}" loading="lazy" decoding="async" onclick="setMainImage('${url}')" class="lazy-media opacity-0 mobile-thumb ${idx === 0 ? 'scale-110 border-white z-10 shadow-xl' : 'scale-90 border-transparent'} w-14 h-14 rounded-full object-cover transition-all duration-300 border-[2.5px] snap-center cursor-pointer shrink-0">
                `).join('');
                mobileCarousel.querySelectorAll('.lazy-media').forEach(el => globalIntersectionObserver.observe(el));
            }
            
            ['chest', 'biceps', 'glutes', 'shoulders'].forEach(metric => {
                let val = currentActiveModelData[`rating_${metric}`] ?? 50;
                const input = document.getElementById(`slider-input-${metric}`);
                if (input) { input.value = val; updateSliderVisual(metric, val); }
            });

            // Load skills
            ['bj', 'ride', 'doggy', 'missionary', 'revcowgirl', 'moanheat'].forEach(skill => {
                const val = currentActiveModelData[`skill_${skill}`] ?? 50;
                const input = document.getElementById(`skill-input-${skill}`);
                if (input) { input.value = val; updateSkillVisual(skill, val); }
            });

            calculateHotness();
            renderClassSection(); 
            renderAmazingAtSection();
            renderCloseUpAvatars();

            // --- NEW: QUICK TAG THUMBNAILS ---
            const quickTags = [
                { label: 'Main Image', search: [] }, // Special case for main image
                { label: 'Face', search: ['face'] },
                { label: 'Tits', search: ['tits', 'chest', 'boob'] },
                { label: 'Ass', search: ['ass', 'glute'] },
                { label: 'Pussy Close Up', search: ['pussy close up'] }
            ];

            let quickThumbnailsHTML = '';
            
            quickTags.forEach((qt, idx) => {
                let matchUrl = null;
                
                if (qt.label === 'Main Image') {
                    matchUrl = cardData.main_image_url;
                } else {
                    const match = assets.find(a => {
                        const url = optimizeMediaUrl(a.url || a.image_url || a.video_url || a.src || a, false);
                        if (!url || url.match(/\.(mp4|webm|ogg|mov)$/i)) return false; // Skip videos
                        const individualTags = (a.tags || '').toLowerCase().split(',').map(t => t.trim());
                        return qt.search.some(sw => individualTags.some(t => t.includes(sw)));
                    });
                    if (match) {
                        matchUrl = match.url || match.image_url || match.video_url || match.src || match;
                    }
                }

                if (matchUrl) {
                    const optThumb = optimizeMediaUrl(matchUrl, false, 150);
                    // First item is active by default
                    const isActive = idx === 0 
                        ? 'border-[#7fe826] shadow-[0_0_12px_rgba(127,232,38,0.6)] scale-110' 
                        : 'border-slate-300 dark:border-slate-600 opacity-60 hover:opacity-100 hover:scale-105';
                    
                    quickThumbnailsHTML += `
                        <div class="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full cursor-pointer transition-all duration-300 border-[3px] ${isActive} quick-tag-thumb" 
                             onclick="setActiveQuickTag(this, '${matchUrl.replace(/'/g, "\\'")}')" 
                             title="${qt.label}">
                            <img src="${optThumb}" class="w-full h-full object-cover rounded-full pointer-events-none bg-slate-200 dark:bg-slate-800">
                        </div>
                    `;
                }
            });

            const qtContainer = document.getElementById('quickTagThumbnails');
            if (qtContainer) qtContainer.innerHTML = quickThumbnailsHTML;
            // ----------------------------------
            
            document.getElementById('closeUpAssetsGrid').innerHTML = assets.slice(0, 2).map(asset => generatePreviewCardHTML(asset, 'Asset')).join('') + 
                `<div onclick="openAllAssetsView()" class="aspect-[4/5] rounded-[1rem] border-2 bg-white/60 dark:bg-slate-800/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-slate-700 transition group"><span class="text-[10px] font-bold">See more</span></div>`;
            document.getElementById('closeUpAssetsGrid').querySelectorAll('.lazy-media').forEach(el => globalIntersectionObserver.observe(el));

            // Saved clips: retrieve all persisted clips belonging to this model.
            const clipsGrid = document.getElementById('closeUpClipsGrid');
            const requestedModelId = String(cardData.id);
            clipsGrid.innerHTML = '<div class="col-span-full py-6 text-center text-slate-400 text-xs">Loading clips…</div>';
            try {
                let relationalClips = [];
                const result = await supabaseClient.from('studiohub_global_clips')
                    .select('*')
                    .or(`card_id.eq.${requestedModelId},card_ids.cs.{${requestedModelId}}`)
                    .order('created_at', { ascending: false });
                if (result.error) {
                    // Older databases may not have the card_ids array column.
                    const fallback = await supabaseClient.from('studiohub_global_clips')
                        .select('*').eq('card_id', cardData.id)
                        .order('created_at', { ascending: false });
                    if (fallback.error) throw fallback.error;
                    relationalClips = fallback.data || [];
                } else {
                    relationalClips = result.data || [];
                }
                // Ignore requests that completed after the user selected another model.
                if (String(currentActiveModelData?.id) !== requestedModelId) return;
                const legacy = Array.isArray(cardData.related_videos_with_tags)
                    ? cardData.related_videos_with_tags : [];
                const seen = new Set();
                const combinedClips = [...relationalClips, ...legacy].map(c =>
                    typeof c === 'string' ? { url: c, tags: 'Clip' } : c
                ).filter(c => {
                    const url = c?.url || c?.video_url || c?.src;
                    if (!url || seen.has(url)) return false;
                    seen.add(url);
                    return true;
                });
                currentActiveModelData.combined_clips = combinedClips;
                if (!combinedClips.length) {
                    clipsGrid.innerHTML = '<div class="col-span-full py-6 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">No clips yet</div>';
                } else {
                    clipsGrid.innerHTML = combinedClips.map(clip => {
                        const rawUrl = clip.url || clip.video_url || clip.src;
                        const url = optimizeMediaUrl(rawUrl, true);
                        const tag = String(clip.tags || 'Clip').split(',')[0].trim();
                        const safeUrl = String(url).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                        const safeTag = tag.replace(/&/g, '&amp;').replace(/</g, '&lt;');
                        const youtube = String(rawUrl).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/);
                        if (youtube) return `<div class="relative aspect-[4/5] min-w-0 rounded-[1rem] overflow-hidden bg-white dark:bg-slate-800 shadow-sm"><iframe class="w-full h-full" src="https://www.youtube-nocookie.com/embed/${youtube[1]}" title="Saved clip" loading="lazy" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
                        return `<div class="relative aspect-[4/5] min-w-0 rounded-[1rem] overflow-hidden bg-white dark:bg-slate-800 shadow-sm group"><video src="${safeUrl}" class="w-full h-full object-cover object-center" preload="metadata" controls playsinline></video><span class="absolute top-2 left-2 text-white text-[10px] font-medium drop-shadow-md pointer-events-none">${safeTag}</span></div>`;
                    }).join('');
                }
            } catch (e) {
                console.error('Error loading saved model clips', e);
                if (String(currentActiveModelData?.id) === requestedModelId)
                    clipsGrid.innerHTML = '<div class="col-span-full py-6 text-center text-red-500 text-xs">Unable to load clips. Please try again.</div>';
            }

            renderAudioClips();
        }

        function setMainImage(url) { document.getElementById('closeUpMainImage').src = optimizeMediaUrl(url, false, 800); }
function setActiveQuickTag(element, url) {
    // 1. Reset all thumbnails to inactive state
    document.querySelectorAll('.quick-tag-thumb').forEach(thumb => {
        thumb.classList.remove('border-[#7fe826]', 'shadow-[0_0_12px_rgba(127,232,38,0.6)]', 'scale-110');
        thumb.classList.add('border-slate-300', 'dark:border-slate-600', 'opacity-60');
        thumb.classList.remove('opacity-100');
    });

    // 2. Apply active state to the clicked thumbnail
    element.classList.remove('border-slate-300', 'dark:border-slate-600', 'opacity-60', 'hover:scale-105');
    element.classList.add('border-[#7fe826]', 'shadow-[0_0_12px_rgba(127,232,38,0.6)]', 'scale-110', 'opacity-100');

    // 3. Update the main image viewer smoothly
    setMainImage(url);
}
        
function openModelById(id) {
    // 1. Find the full model data from our loaded list
    const modelData = allLoadedCards.find(m => m.id === id);
    if (modelData) {
        // 2. Load the data into the CloseUp page
        openCloseUpPage(modelData);

        // 3. Update the Nav Bar UI state to show "Close Up" is active
        document.querySelectorAll('.nav-item').forEach(nav => {
            nav.classList.remove('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
            nav.classList.add('text-slate-500', 'dark:text-slate-400');
        });

        const closeUpBtn = document.querySelector('.nav-item[data-target="closeUpView"]');
        if (closeUpBtn) {
            closeUpBtn.classList.remove('text-slate-500', 'dark:text-slate-400');
            closeUpBtn.classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
        }

        // 4. Switch the view visibility
        document.querySelectorAll('.view-section').forEach(s => {
            s.classList.add('hidden');
            s.style.display = 'none';
        });

        const closeUpView = document.getElementById('closeUpView');
        closeUpView.classList.remove('hidden');
        closeUpView.style.display = 'block'; 
        
        // 5. Scroll to top
        window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
        console.error("Model not found for ID:", id);
    }
}

        function renderCloseUpAvatars() {
            const container = document.getElementById('closeUpAvatarColumn');
            if (!container) return;
            let avatarHTML = '';
            allLoadedCards.forEach(card => {
                let avatarImgUrl = null;
                const assets = card.related_images_with_tags || [];
                const avatarAsset = assets.find(a => {
                    const t = typeof a === 'string' ? '' : (a.tags || '');
                    return t.toLowerCase().includes('avatar');
                });
                if (avatarAsset) avatarImgUrl = optimizeMediaUrl(avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset, false, 100);

                if (avatarImgUrl) {
                    const isActive = currentActiveModelData && currentActiveModelData.id === card.id;
                    const rating = card.rating_hotness ?? 50;
                    avatarHTML += `
                        <div class="relative w-[60px] h-[60px] xl:w-[70px] xl:h-[70px] cursor-pointer group transition-transform duration-300 hover:scale-110 flex-shrink-0 ${isActive ? 'scale-110' : ''}" onclick="openModelById(${card.id})" title="${card.title || 'Model'}">
                            <div class="absolute inset-0 rounded-full shadow-md" style="background: conic-gradient(#7fe826 0% ${rating}%, #334155 ${rating}% 100%);"></div>
                            <div class="absolute inset-[3px] rounded-full overflow-hidden border-[3px] border-[#f1f5f0] dark:border-slate-900 bg-slate-900">
                                <img data-src="${avatarImgUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-full object-cover">
                            </div>
                        </div>
                    `;
                }
            });
            container.innerHTML = avatarHTML;
            container.querySelectorAll('.lazy-media').forEach(el => globalIntersectionObserver.observe(el));
        }

        function updateSliderVisual(metric, value) {
            const fillBar = document.getElementById(`slider-fill-${metric}`);
            const textSpan = document.getElementById(`slider-text-${metric}`);
            if (fillBar) fillBar.style.width = `${value}%`;
            if (textSpan) textSpan.innerText = `${value}%`;
        }

        function calculateHotness() {
            if (!currentActiveModelData) return;
            const d = currentActiveModelData;
            // 4 body balance metrics + 5 skills → weighted average
            const balanceSum = (d.rating_chest ?? 50) + (d.rating_biceps ?? 50) + (d.rating_glutes ?? 50) + (d.rating_shoulders ?? 50);
            const skillSum = (d.skill_bj ?? 50) + (d.skill_ride ?? 50) + (d.skill_doggy ?? 50) + (d.skill_missionary ?? 50) + (d.skill_revcowgirl ?? 50) + (d.skill_moanheat ?? 50);
const avg = Math.round((balanceSum + skillSum) / 10);
            d.rating_hotness = avg;
            document.getElementById('hotness-display-value').innerText = `${avg}%`;
            document.getElementById('hotness-fill-bar').style.width = `${avg}%`;
        }

        function scheduleRatingSave() {
            if (saveRatingsTimeout) clearTimeout(saveRatingsTimeout);
            saveRatingsTimeout = setTimeout(async () => {
                if (!currentActiveModelData || !currentActiveModelData.id) return;
                const d = currentActiveModelData;
                const updateData = {
                    rating_chest:     d.rating_chest,
                    rating_biceps:    d.rating_biceps,
                    rating_glutes:    d.rating_glutes,
                    rating_shoulders: d.rating_shoulders,
                    rating_hotness:   d.rating_hotness,
                    skill_bj:         d.skill_bj         ?? 50,
                    skill_ride:       d.skill_ride       ?? 50,
                    skill_doggy:      d.skill_doggy      ?? 50,
                    skill_missionary: d.skill_missionary ?? 50,
                    skill_revcowgirl: d.skill_revcowgirl ?? 50,
                    skill_moanheat: d.skill_moanheat ?? 50,
                };
                try {
                    await supabaseClient.from('studiohub_models').update(updateData).eq('id', d.id);
                    // Keep allLoadedCards in sync so gallery rating badges refresh
                    const idx = allLoadedCards.findIndex(c => c.id === d.id);
                    if (idx > -1) allLoadedCards[idx] = { ...allLoadedCards[idx], ...updateData };
                } catch(e) { console.error("Error saving ratings:", e); }
            }, 1000);
        }

        function handleSliderInput(metric, value) {
            if (!currentActiveModelData) return;
            currentActiveModelData[`rating_${metric}`] = parseInt(value);
            updateSliderVisual(metric, value); 
            calculateHotness();
            scheduleRatingSave();
        }

        // ── Skills ──────────────────────────────────────────────────────
        function updateSkillVisual(skill, value) {
            const fillBar = document.getElementById(`skill-fill-${skill}`);
            const textSpan = document.getElementById(`skill-text-${skill}`);
            if (fillBar) fillBar.style.width = `${value}%`;
            if (textSpan) textSpan.innerText = `${value}%`;
        }

        function handleSkillInput(skill, value) {
            if (!currentActiveModelData) return;
            currentActiveModelData[`skill_${skill}`] = parseInt(value);
            updateSkillVisual(skill, value);
            calculateHotness();   // skills feed into overall rating
            scheduleRatingSave(); // single save covers both balance + skills
        }
        // ── /Skills ─────────────────────────────────────────────────────

        function generateGalleryCardHTML(cardData) {
            const ratingNum = cardData.rating_hotness ?? 50;
            const ratingBadgeHTML = `<span class="absolute bottom-3 left-3 z-10 bg-[#111]/90 dark:bg-slate-900/90 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-sm">${ratingNum}%</span>`;
            
            let mediaHTML = '';
            if (isGalleryVideoMode && cardData.main_clip_url) {
                const vidUrl = optimizeMediaUrl(cardData.main_clip_url, true);
                mediaHTML = `<video data-src="${vidUrl}" preload="none" class="lazy-media gallery-video opacity-0 w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105" muted loop playsinline></video>`;
            }
            if (isGalleryVideoMode && !mediaHTML) {
                let clipVideo = null;
                if (cardData.related_videos_with_tags) {
                    clipVideo = cardData.related_videos_with_tags.find(v => (v.tags || '').toLowerCase().includes('clip'));
                }
                if (clipVideo) {
                    const vidUrl = optimizeMediaUrl(clipVideo.url || clipVideo.video_url || clipVideo.src || clipVideo, true);
                    mediaHTML = `<video data-src="${vidUrl}" preload="none" class="lazy-media gallery-video opacity-0 w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105" muted loop playsinline></video>`;
                }
            }
            if (!mediaHTML) {
                const optUrl = optimizeMediaUrl(cardData.main_image_url, false, 400);
                mediaHTML = `<img data-src="${optUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105">`;
            }

            const siteBadgeHTML = (cardData.site_name || '').trim()
                ? `<span class="absolute top-3 right-3 z-10 bg-[#7fe826]/90 text-[#111] text-[9px] font-bold px-2 py-0.5 rounded-full shadow-sm tracking-wide pointer-events-none">${(cardData.site_name).trim()}</span>`
                : '';

            return `
                <div class="gallery-model-card relative w-full cursor-pointer group overflow-hidden bg-slate-100 dark:bg-slate-900 rounded-[1.5rem]" onclick="openModelById(${cardData.id})" title="${cardData.title}">
                    <div class="relative aspect-[10/16] w-full h-full">
                        ${mediaHTML}
                        ${ratingBadgeHTML}
                        ${siteBadgeHTML}
                        ${favHeart("model",cardData.id,cardData.title,cardData.main_image_url,cardData.id)}
                    </div>
                </div>
            `;
        }

        function generateGlobalAssetCardHTML(asset, idx) {
            const primaryTag = asset.tags ? asset.tags.split(',')[0].trim() : 'Asset';
            const optUrl = optimizeMediaUrl(asset.url || asset.image_url || asset.src || asset, false, 400);
            const assetUrl = (asset.url || asset.image_url || asset.src || asset);
            const cardId = asset.cardId || currentActiveModelData?.id || 0;
            const tagsStr = (asset.tags || '').replace(/'/g, "\\'");
            const isInInfinite = infiniteItems.some(i => i.url === assetUrl);
            const inlineStyle = isInInfinite ? "background-color: #7fe826; color: #111; border-color: #7fe826;" : "";

            return `
                <div class="gallery-model-card flex flex-col bg-white dark:bg-slate-800 rounded-3xl p-3 shadow-sm border border-slate-100/50 cursor-pointer" onclick="openGlobalLightbox(${idx}, renderState.assets.items, false)">
                    <div class="relative aspect-[4/5] bg-slate-100 dark:bg-slate-900 overflow-hidden rounded-[1.5rem]">
                        ${favHeart("image",assetUrl,asset.cardTitle || "Image",assetUrl,cardId)}
                        <span class="absolute top-3 right-3 z-10 bg-white/90 dark:bg-slate-800/90 backdrop-blur-md text-[11px] font-bold px-3 py-1.5 rounded-full shadow-sm pointer-events-none">${primaryTag}</span>
                        <button onclick="toggleInfiniteCanvas('${assetUrl.replace(/'/g, "\\'")}', ${cardId}, '${tagsStr}', this, event)" class="absolute top-3 left-3 z-20 bg-white/90 dark:bg-slate-800/90 hover:bg-[#7fe826] hover:text-[#111] backdrop-blur-md text-slate-700 dark:text-slate-200 text-[10px] font-bold p-2 rounded-full shadow-sm transition-colors border border-slate-200/50 dark:border-slate-700/50" style="${inlineStyle}" title="Toggle Infinite Canvas">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 8c-2.5 0-4.5 2-6.5 4s-4 4-6.5 4a4 4 0 0 1 0-8c2.5 0 4.5 2 6.5 4s4 4 6.5 4a4 4 0 0 0 0-8z"></path></svg>
                        </button>
                        <img data-src="${optUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-full object-cover object-top transition-transform duration-700 hover:scale-105">
                    </div>
                    <div class="pt-4 pb-2 px-2"><h3 class="text-base font-bold text-slate-900 dark:text-white truncate">${asset.cardTitle || 'Unknown'}</h3></div>
                </div>
            `;
        }

        function generatePreviewCardHTML(media, defaultTag, isClip = false) {
            const url = optimizeMediaUrl(media.url || media.image_url || media.video_url || media.src || (typeof media === 'string' ? media : ''), isClip);
            const optImgUrl = optimizeMediaUrl(media.url || media.image_url || media.video_url || media.src || (typeof media === 'string' ? media : ''), false, 300);
            const tagStr = media.tags || defaultTag;
            const firstTag = tagStr.split(',')[0].trim() || defaultTag;
            const isVideo = url.match(/\.(mp4|webm|ogg|mov)$/i) || (!url.match(/\.(jpeg|jpg|gif|png|webp)$/i) && isClip);
            
            const mediaElement = isVideo
                ? `<video data-src="${url}" preload="none" class="lazy-media opacity-0 w-full h-full object-cover object-center" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline></video>`
                : `<img data-src="${optImgUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-full object-cover object-center">`;

            return `
                <div class="relative aspect-[4/5] rounded-[1rem] overflow-hidden bg-white dark:bg-slate-800 shadow-sm group cursor-pointer transition-colors duration-300">
                    ${mediaElement}
                    <div class="absolute top-2 left-2 text-white font-medium text-[10px] shadow-sm drop-shadow-md pointer-events-none">${firstTag}</div>
                </div>
            `;
        }

        function generateFullAssetMasonryHTML(asset, index) {
            const imgUrl = optimizeMediaUrl(asset.url || asset.image_url || asset.src || (typeof asset === 'string' ? asset : ''), false, 500);
            const firstTag = (asset.tags || '').split(',')[0].trim();
            const rawUrl = (asset.url || asset.image_url || asset.src || asset);
            const cardId = asset.cardId || currentActiveModelData?.id || 0;
            const tagsStr = (asset.tags || '').replace(/'/g, "\\'");
            const isInInfinite = infiniteItems.some(i => i.url === rawUrl);
            const inlineStyle = isInInfinite ? "background-color: #7fe826; color: #111; border-color: #7fe826; opacity: 1;" : "";

            return `
                <div onclick="openLightbox(${index}, false)" class="relative group cursor-pointer transition-all duration-500 hover:-translate-y-1 overflow-hidden w-full self-start break-inside-avoid mb-6 sm:mb-8 rounded-2xl bg-slate-100">
                    <img data-src="${imgUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-auto block transition-transform duration-700 group-hover:scale-105">
                    <div class="absolute top-4 left-4 bg-white/95 text-[#111] font-bold text-[11px] px-4 py-2 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-all z-10 pointer-events-none">${firstTag}</div>
                    <button onclick="toggleInfiniteCanvas('${rawUrl.replace(/'/g, "\\'")}', ${cardId}, '${tagsStr}', this, event)" class="absolute top-4 right-4 z-20 bg-white/95 hover:bg-[#7fe826] text-[#111] text-[10px] font-bold p-2.5 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-all border border-slate-200" style="${inlineStyle}" title="Toggle Infinite Canvas">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 8c-2.5 0-4.5 2-6.5 4s-4 4-6.5 4a4 4 0 0 1 0-8c2.5 0 4.5 2 6.5 4s4 4 6.5 4a4 4 0 0 0 0-8z"></path></svg>
                    </button>
                </div>
            `;
        }

        function generateClipCardHTML(clip, index) {
            const clipUrl = optimizeMediaUrl(clip.url || clip.video_url || clip.src || (typeof clip === 'string' ? clip : ''), true);
            const optImgUrl = optimizeMediaUrl(clip.url || clip.video_url || clip.src || (typeof clip === 'string' ? clip : ''), false, 500);
            const firstTag = (clip.tags || 'Clip').split(',')[0].trim() || 'Clip';
            const isVideo = clipUrl.match(/\.(mp4|webm|ogg|mov)$/i) || !clipUrl.match(/\.(jpeg|jpg|gif|png|webp)$/i);
            const rawUrl = (clip.url || clip.video_url || clip.src || clip);
            const cardId = clip.cardId || currentActiveModelData?.id || 0;
            const tagsStr = (clip.tags || '').replace(/'/g, "\\'");
            const isInInfinite = infiniteItems.some(i => i.url === rawUrl);
            const inlineStyle = isInInfinite ? "background-color: #7fe826; color: #111; border-color: #7fe826; opacity: 1;" : "";

            const mediaElement = isVideo
                ? `<video data-src="${clipUrl}" preload="none" class="lazy-media opacity-0 w-full h-auto block transition-transform duration-700 group-hover:scale-105" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline></video>`
                : `<img data-src="${optImgUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-auto block transition-transform duration-700 group-hover:scale-105">`;

            return `
                <div onclick="openLightbox(${index}, true)" class="relative group cursor-pointer transition-all duration-500 hover:-translate-y-1 overflow-hidden w-full self-start break-inside-avoid mb-6 sm:mb-8 rounded-2xl bg-slate-100">
                    ${mediaElement}
                    <div class="absolute top-4 left-4 bg-white/95 text-[#111] font-bold text-[11px] px-4 py-2 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-all z-10 pointer-events-none">${firstTag}</div>
                    <button onclick="toggleInfiniteCanvas('${rawUrl.replace(/'/g, "\\'")}', ${cardId}, '${tagsStr}', this, event)" class="absolute top-4 right-4 z-20 bg-white/95 hover:bg-[#7fe826] text-[#111] text-[10px] font-bold p-2.5 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-all border border-slate-200" style="${inlineStyle}" title="Toggle Infinite Canvas">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 8c-2.5 0-4.5 2-6.5 4s-4 4-6.5 4a4 4 0 0 1 0-8c2.5 0 4.5 2 6.5 4s4 4 6.5 4a4 4 0 0 0 0-8z"></path></svg>
                    </button>
                </div>
            `;
        }


// Model tag thumbnails: Supabase persistence, without modifying any model records.
let modelsTagImageUrls = {};
let modelsTagImagesLoaded = false;
async function loadModelsTagImages(){
    if(!supabaseClient)return;
    try {
        const {data,error}=await supabaseClient.from('studiohub_model_tag_images').select('tag_name,image_url');
        if(error)throw error;
        modelsTagImageUrls=Object.fromEntries((data||[]).map(x=>[x.tag_name,x.image_url]));
        modelsTagImagesLoaded=true;
        renderModelsImageTags();
    } catch(err){console.warn('Tag image table unavailable; run the supplied SQL setup:',err.message);}
}
function renderModelsImageTags(){
    const wrap=document.getElementById('modelsImageTags'),sel=document.getElementById('tagFilter');
    if(!wrap||!sel)return;
    const tags=[...sel.options].filter(o=>o.value!=='all').map(o=>o.value);
    wrap.replaceChildren();
    const cards=Array.isArray(allLoadedCards)?allLoadedCards:[];
    const tagTokens=value=>{
        if(!value)return [];
        if(Array.isArray(value))return value.flatMap(tagTokens);
        if(typeof value==='object')return tagTokens(value.name||value.tag||value.label||'');
        return String(value).split(',').map(t=>t.trim()).filter(Boolean);
    };
    const matchingCards=tag=>tag==='all'?cards:cards.filter(c=>
        [c.class_tags,c.amazing_at_tags,c.tags].some(v=>tagTokens(v).includes(tag))
    );
    for(const tag of ['all',...tags]){
        const item=document.createElement('button');item.type='button';item.className='models-image-tag'+(sel.value===tag?' active':'');
        item.title=tag==='all'?'Show all models':`Filter by ${tag}`;
        const circle=document.createElement('span');circle.className='mit-photo';
        const firstMatch=matchingCards(tag).find(c=>c.main_image_url||c.image_url);
        const url=modelsTagImageUrls[tag]||(firstMatch&&(firstMatch.main_image_url||firstMatch.image_url));
        if(url){const img=document.createElement('img');img.src=url;img.alt='';img.loading='lazy';img.onerror=()=>{img.remove();circle.textContent='▧';};circle.appendChild(img);}
        else circle.textContent='▧';
        const name=document.createElement('span');name.className='mit-name';name.textContent=tag==='all'?'All':tag;
        const count=document.createElement('span');count.className='mit-count';
        count.textContent=matchingCards(tag).length.toLocaleString();
        const meta=document.createElement('span');meta.className='mit-meta';meta.append(name,count);
        item.append(circle,meta);
        item.addEventListener('click',()=>{sel.value=tag;renderModelsImageTags();applyFilters();});
        if(tag!=='all'){
            const edit=document.createElement('span');edit.className='mit-edit';edit.textContent='✎';edit.title='Set tag image URL';
            edit.addEventListener('click',async ev=>{
                ev.stopPropagation();
                const url=prompt(`Image URL for tag: ${tag}\nPaste an https:// image link (leave blank to remove):`,modelsTagImageUrls[tag]||'');
                if(url===null)return;
                const trimmed=url.trim();
                if(trimmed && !/^https:\/\/[^\s]+$/i.test(trimmed)){alert('Enter a valid HTTPS image URL.');return;}
                if(!supabaseClient){alert('Supabase is not connected.');return;}
                try{
                    let result;
                    if(trimmed)result=await supabaseClient.from('studiohub_model_tag_images').upsert({tag_name:tag,image_url:trimmed},{onConflict:'tag_name'});
                    else result=await supabaseClient.from('studiohub_model_tag_images').delete().eq('tag_name',tag);
                    if(result.error)throw result.error;
                    // Confirm persistence before updating the visible tag. GIF URLs are stored unchanged.
                    const {data:confirmed,error:verifyError}=await supabaseClient.from('studiohub_model_tag_images').select('image_url').eq('tag_name',tag).maybeSingle();
                    if(verifyError)throw verifyError;
                    if((confirmed?.image_url||'')!==trimmed)throw new Error('Supabase did not retain the image URL. Check table write permissions (RLS).');
                    if(trimmed)modelsTagImageUrls[tag]=trimmed;else delete modelsTagImageUrls[tag];
                    renderModelsImageTags();
                }catch(err){alert('Could not save tag image to Supabase. Run the included SQL setup and check table permissions.\n'+err.message);}
            });
            item.appendChild(edit);
        }
        wrap.appendChild(item);
    }
}

        function buildFilters() {
            let tagSet = new Set();
            let assetTagSet = new Set();
            allLoadedCards.forEach(c => {
                if (c.class_tags) c.class_tags.split(',').forEach(t => tagSet.add(t.trim()));
                if (c.amazing_at_tags) c.amazing_at_tags.split(',').forEach(t => tagSet.add(t.trim()));
                if (c.tags) c.tags.split(',').forEach(t => tagSet.add(t.trim()));
                (c.related_images_with_tags || []).forEach(a => { if (a.tags) a.tags.split(',').forEach(t => assetTagSet.add(t.trim())); });
            });

            const updateSelect = (id, set, defaultText) => {
                const el = document.getElementById(id);
                if (!el) return;
                const currentVal = el.value;
                let html = `<option value="all">${defaultText}</option>`;
                Array.from(set).filter(t => t).sort().forEach(t => html += `<option value="${t}">${t}</option>`);
                el.innerHTML = html;
                if (Array.from(set).includes(currentVal)) el.value = currentVal;
            };

            updateSelect('tagFilter', tagSet, 'All Tags');
            renderModelsImageTags();
            updateSelect('globalAssetTagFilter', assetTagSet, 'All Asset Tags');
        }

        function buildSiteFilterBar() {
            const bar = document.getElementById('siteFilterBar');
            const btnsContainer = document.getElementById('siteFilterButtons');
            if (!bar || !btnsContainer) return;

            // Collect unique non-empty site names
            const siteSet = new Set();
            allLoadedCards.forEach(c => {
                const s = (c.site_name || '').trim();
                if (s) siteSet.add(s);
            });

            // Hide bar entirely if no sites exist
            if (siteSet.size === 0) {
                bar.classList.add('hidden');
                bar.classList.remove('flex');
                return;
            }
            bar.classList.remove('hidden');
            bar.classList.add('flex');

            const sites = Array.from(siteSet).sort();
            const makeBtn = (label, value, isActive) => {
                const btn = document.createElement('button');
                btn.textContent = label;
                btn.className = isActive
                    ? 'flex-shrink-0 px-4 py-1.5 rounded-full text-[11px] font-bold transition-all bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] shadow-sm'
                    : 'flex-shrink-0 px-4 py-1.5 rounded-full text-[11px] font-bold transition-all bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#7fe826] hover:text-[#3d7a0a] dark:hover:text-[#7fe826]';
                btn.addEventListener('click', () => {
                    activeSiteFilter = value;
                    buildSiteFilterBar(); // re-render buttons with new active state
                    applyFilters();
                });
                return btn;
            };

            btnsContainer.innerHTML = '';
            btnsContainer.appendChild(makeBtn('All', null, activeSiteFilter === null));
            sites.forEach(s => btnsContainer.appendChild(makeBtn(s, s, activeSiteFilter === s)));
        }

        function applyFilters() {
            const filterTag = document.getElementById('tagFilter') ? document.getElementById('tagFilter').value : 'all';
            const searchQuery = document.getElementById('modelSearchInput') ? document.getElementById('modelSearchInput').value.toLowerCase().trim() : '';
            const grid = document.getElementById('modelsGrid');
            const emptyState = document.getElementById('modelsEmptyState');
            
            let filteredCards = allLoadedCards.filter(card => {
                // ── Site filter ──────────────────────────────────────────
                const cardSite = (card.site_name || '').trim();
                if (activeSiteFilter === null) {
                    // Default: only show models with no site assigned
                    if (cardSite !== '') return false;
                } else {
                    // Site selected: only show models belonging to that site
                    if (cardSite.toLowerCase() !== activeSiteFilter.toLowerCase()) return false;
                }
                // ─────────────────────────────────────────────────────────
                let matchesSearch = searchQuery === '' || (card.title && card.title.toLowerCase().includes(searchQuery));
                let matchesTag = true;
                if (filterTag !== 'all') {
                    matchesTag = false; 
                    const sources = [card.tags, card.class_tags, card.amazing_at_tags];
                    for (const source of sources) { if (source && source.toLowerCase().includes(filterTag.toLowerCase())) { matchesTag = true; break; } }
                }
                let cardRating = card.rating_hotness ?? 50;
                let matchesRating = (cardRating >= currentMinRating && cardRating <= currentMaxRating);
                let matchesBalance = ((card.rating_chest ?? 50) >= currentMinFace && (card.rating_biceps ?? 50) >= currentMinChest && (card.rating_glutes ?? 50) >= currentMinGlutes && (card.rating_shoulders ?? 50) >= currentMinPuss);
                let matchesSkill = ((card.skill_bj ?? 50) >= currentMinSkillBj && 
                    (card.skill_ride ?? 50) >= currentMinSkillRide && 
                    (card.skill_doggy ?? 50) >= currentMinSkillDoggy && 
                    (card.skill_missionary ?? 50) >= currentMinSkillMissionary && 
                    (card.skill_revcowgirl ?? 50) >= currentMinSkillRevcowgirl &&
                    (card.skill_moanheat ?? 50) >= currentMinSkillMoanheat);
                let matchesLetter = galleryActiveLetter === 'All' || (card.title && card.title.charAt(0).toUpperCase() === galleryActiveLetter);

                return matchesTag && matchesRating && matchesSearch && matchesBalance && matchesSkill && matchesLetter;
            });

            const sortMode = document.getElementById('sortFilter') ? document.getElementById('sortFilter').value : 'newest';
            filteredCards.sort((a, b) => {
                if (sortMode === 'newest') return b.id - a.id;
                if (sortMode === 'oldest') return a.id - b.id;
                if (sortMode === 'name_asc') return (a.title || '').localeCompare(b.title || '');
                if (sortMode === 'name_desc') return (b.title || '').localeCompare(a.title || '');
                if (sortMode === 'rating_desc') return (b.rating_hotness ?? 50) - (a.rating_hotness ?? 50);
                return 0;
            });
            
            if (filteredCards.length > 0) {
                emptyState.classList.add('hidden');
                grid.classList.remove('hidden');
                renderState.gallery.items = filteredCards;
                renderState.gallery.index = 0;
                grid.innerHTML = '';
                renderMore('gallery');
                // Refresh card view if active
                if (typeof isCardViewActive !== 'undefined' && isCardViewActive) {
                    grid.style.display = 'none';
                    const sentinel = document.getElementById('gallerySentinel');
                    if (sentinel) sentinel.style.display = 'none';
                    renderCardView(filteredCards);
                }
            } else {
                emptyState.classList.remove('hidden');
                grid.classList.add('hidden');
            }
        }

        function updateRatingFilter() {
            const minVal = Number(document.getElementById('minRating').value) || 0;
            currentMinRating = minVal;
            currentMaxRating = 100;
            document.getElementById('minRatingText').innerText = minVal + '%';
            document.getElementById('maxRatingText').innerText = '100%';
            document.getElementById('sliderTrack').style.left = '0%';
            document.getElementById('sliderTrack').style.right = (100 - minVal) + '%';
            applyFilters();
        }

        function updateBalanceFilter() {
            currentMinFace = parseInt(document.getElementById('minFaceFilter').value) || 0;
            currentMinChest = parseInt(document.getElementById('minChestFilter').value) || 0;
            currentMinGlutes = parseInt(document.getElementById('minGlutesFilter').value) || 0;
            currentMinPuss = parseInt(document.getElementById('minPussFilter').value) || 0;
            currentMinSkillMoanheat = parseInt(document.getElementById('minSkillMoanheatFilter').value) || 0;
            document.getElementById('minSkillMoanheatFilterVal').innerText = currentMinSkillMoanheat;
            document.getElementById('minFaceFilterVal').innerText = currentMinFace;
            document.getElementById('minChestFilterVal').innerText = currentMinChest;
            document.getElementById('minGlutesFilterVal').innerText = currentMinGlutes;
            document.getElementById('minPussFilterVal').innerText = currentMinPuss;
            applyFilters();
        }

       function updateSkillFilter() {
    currentMinSkillBj = parseInt(document.getElementById('minSkillBjFilter').value) || 0;
    currentMinSkillRide = parseInt(document.getElementById('minSkillRideFilter').value) || 0;
    currentMinSkillDoggy = parseInt(document.getElementById('minSkillDoggyFilter').value) || 0;
    currentMinSkillMissionary = parseInt(document.getElementById('minSkillMissionaryFilter').value) || 0;
    currentMinSkillRevcowgirl = parseInt(document.getElementById('minSkillRevcowgirlFilter').value) || 0;
    currentMinSkillMoanheat = parseInt(document.getElementById('minSkillMoanheatFilter').value) || 0;

    document.getElementById('minSkillBjFilterVal').innerText = currentMinSkillBj;
    document.getElementById('minSkillRideFilterVal').innerText = currentMinSkillRide;
    document.getElementById('minSkillDoggyFilterVal').innerText = currentMinSkillDoggy;
    document.getElementById('minSkillMissionaryFilterVal').innerText = currentMinSkillMissionary;
    document.getElementById('minSkillRevcowgirlFilterVal').innerText = currentMinSkillRevcowgirl;
    document.getElementById('minSkillMoanheatFilterVal').innerText = currentMinSkillMoanheat;

    applyFilters();
}

        function resetRatingFilter() {
            document.getElementById('minRating').value = 0;
            updateRatingFilter();
        }

        function buildGlobalAssetsList() {
            globalAssetsList = [];
            allLoadedCards.forEach(card => {
                (card.related_images_with_tags || []).forEach(asset => {
                    let assetObj = typeof asset === 'string' ? { url: asset, tags: '' } : { ...asset };
                    assetObj.cardId = card.id; assetObj.cardTitle = card.title; 
                    globalAssetsList.push(assetObj);
                });
            });
            const filterEl = document.getElementById('globalAssetTagFilter');
            renderGlobalAssets(filterEl ? filterEl.value : 'all');
        }

        function renderGlobalAssets(filterTag = 'all') {
            const filteredAssets = globalAssetsList.filter(asset => filterTag === 'all' || (asset.tags && asset.tags.toLowerCase().includes(filterTag.toLowerCase())));
            if (filteredAssets.length > 0) {
                document.getElementById('globalAssetsEmptyState').classList.add('hidden');
                document.getElementById('globalAssetsGrid').classList.remove('hidden');
                renderState.assets.items = filteredAssets;
                renderState.assets.index = 0;
                document.getElementById('globalAssetsGrid').innerHTML = '';
                renderMore('assets');
            } else {
                document.getElementById('globalAssetsEmptyState').classList.remove('hidden');
                document.getElementById('globalAssetsGrid').classList.add('hidden');
            }
        }

