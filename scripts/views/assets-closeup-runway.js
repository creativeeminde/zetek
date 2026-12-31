        // ===== END LEADERBOARD BAR LOGIC =====
       function openAllAssetsView() {
    // 1. Hide all sections and explicitly set display to none
    document.querySelectorAll('.view-section').forEach(s => {
        s.classList.add('hidden');
        s.style.display = 'none';
    });
    
    // 2. Reveal the target section and explicitly set display to block
    const targetView = document.getElementById('allAssetsView');
    targetView.classList.remove('hidden');
    targetView.style.display = 'block';

    lightboxMediaList = currentActiveModelData?.related_images_with_tags || [];
    isClipViewer = false; isGlobalViewer = false;
    document.getElementById('fullAssetsGrid').innerHTML = `<div id="fullAssetsGridInner" class="columns-1 sm:columns-2 lg:columns-3 gap-6 w-full space-y-6"></div>`;
    renderState.fullAssets.items = lightboxMediaList;
    renderState.fullAssets.index = 0;
    renderMore('fullAssets');
    loadCloseUpAssetVideos();
}

       async function loadCloseUpAssetVideos() {
    const grid = document.getElementById('closeUpAssetVideosGrid');
    const count = document.getElementById('closeUpAssetVideoCount');
    if (!grid) return;
    const modelId = currentActiveModelData?.id;
    grid.innerHTML = '<p class="text-sm text-slate-500">Loading videos…</p>';
    try {
        let clips = (ytGlobalClips || []).filter(c => String(c.card_id) === String(modelId) || (Array.isArray(c.card_ids) && c.card_ids.some(id => String(id) === String(modelId))));
        if (modelId) {
            const {data, error} = await supabaseClient.from('studiohub_global_clips').select('*').or(`card_id.eq.${modelId},card_ids.cs.{${modelId}}`);
            if (!error && data) clips = data;
            else {
                const fallback = await supabaseClient.from('studiohub_global_clips').select('*').eq('card_id',modelId);
                if (!fallback.error && fallback.data) clips = [...fallback.data, ...clips];
            }
        }
        clips = [...new Map(clips.filter(c=>c.id).map(c=>[String(c.id),c])).values()];
        count.textContent = `(${clips.length})`;
        grid.innerHTML = clips.length ? clips.map(c => {
            const id = String(c.id).replace(/[^a-zA-Z0-9_-]/g,'');
            const url = String(c.url || c.video_url || '');
            const thumb = String(c.thumbnail_url || c.thumbnail || c.poster_url || '');
            const safe = x => String(x || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
            return `<article class="rounded-2xl overflow-hidden bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700"><div class="aspect-video bg-slate-100 dark:bg-slate-900 relative">${thumb ? `<img src="${safe(thumb)}" loading="lazy" class="w-full h-full object-cover" alt="Video thumbnail">` : `<video src="${safe(url)}" preload="metadata" muted playsinline class="w-full h-full object-contain"></video>`}<span class="absolute inset-0 flex items-center justify-center pointer-events-none"><span class="bg-black/60 text-white rounded-full w-10 h-10 flex items-center justify-center text-lg">▶</span></span></div><div class="p-3"><p class="text-xs font-bold truncate text-slate-900 dark:text-white mb-2">${safe(c.title || 'Video')}</p><div class="flex gap-2"><button type="button" onclick="openCloseUpAssetVideo('${id}')" class="flex-1 bg-slate-100 dark:bg-slate-700 rounded-lg py-2 text-xs font-semibold dark:text-white">Play</button><button type="button" onclick="editCloseUpAssetVideo('${id}')" class="flex-1 bg-[#7fe826] text-[#111] rounded-lg py-2 text-xs font-bold">Edit Tags</button></div></div></article>`;
        }).join('') : '<p class="text-sm text-slate-500">No videos for this model yet.</p>';
        window.closeUpAssetVideoRecords = clips;
    } catch(e) { console.error(e); grid.innerHTML='<p class="text-sm text-red-500">Could not load videos.</p>'; }
}
function closeUpAssetFindClip(id) {
    const clip = (window.closeUpAssetVideoRecords || []).find(c=>String(c.id)===String(id));
    if (clip) { const index = ytGlobalClips.findIndex(c=>String(c.id)===String(id)); if(index < 0) ytGlobalClips.push(clip); else ytGlobalClips[index] = {...ytGlobalClips[index], ...clip}; }
    return clip;
}
function openCloseUpAssetVideo(id) { const clip = closeUpAssetFindClip(id); if(clip) openYTPlayer(clip.id); }
function editCloseUpAssetVideo(id) { const clip = closeUpAssetFindClip(id); if(clip) openYTEditModal(clip.id); }

       async function openAllClipsView() {
    // 1. Hide all sections
    document.querySelectorAll('.view-section').forEach(s => {
        s.classList.add('hidden');
        s.style.display = 'none';
    });

    // 2. Reveal the target section
    const targetView = document.getElementById('allClipsView');
    targetView.classList.remove('hidden');
    targetView.style.display = 'block';

    isClipViewer = true; isGlobalViewer = false;

    const grid = document.getElementById('fullClipsGrid');

    // 3. FIX: If we already have cached clips from openCloseUpPage, render them
    //    immediately so the user never sees "No clips saved" on first open.
    //    The fresh Supabase fetch below will then update the grid if needed.
    const cachedClips = currentActiveModelData?.combined_clips;
    if (cachedClips && cachedClips.length > 0) {
        lightboxMediaList = cachedClips;
        grid.innerHTML = `<div id="fullClipsGridInner" class="columns-1 sm:columns-2 gap-6 w-full space-y-6"></div>`;
        renderState.fullClips.items = lightboxMediaList;
        renderState.fullClips.index = 0;
        renderMore('fullClips');
    } else {
        // No cache yet — show a spinner while we fetch
        grid.innerHTML = `<div class="flex items-center justify-center py-20"><div class="w-8 h-8 border-4 border-slate-200 border-t-[#111] dark:border-slate-700 dark:border-t-[#7fe826] rounded-full animate-spin"></div></div>`;
    }

    // 4. Always do a fresh Supabase fetch so we never show stale or missing clips
    try {
        const modelId = currentActiveModelData?.id;
        let freshClips = [];

        if (modelId) {
            // Primary fetch: card_id match OR card_ids array contains this model
            let relationalClips = null;
            let fetchError = null;

            const { data: primaryData, error: primaryError } = await supabaseClient
                .from('studiohub_global_clips')
                .select('*')
                .or(`card_id.eq.${modelId},card_ids.cs.{${modelId}}`)
                .order('created_at', { ascending: false });

            if (primaryError) {
                // card_ids column may not exist — fall back to simple card_id-only query
                console.warn('openAllClipsView: or-query failed, falling back to card_id-only fetch', primaryError);
                const { data: fallbackData, error: fallbackError } = await supabaseClient
                    .from('studiohub_global_clips')
                    .select('*')
                    .eq('card_id', modelId)
                    .order('created_at', { ascending: false });
                if (fallbackError) throw fallbackError;
                relationalClips = fallbackData;
            } else {
                relationalClips = primaryData;
            }

            // Legacy JSON clips stored directly on the card row
            const legacyClips = (currentActiveModelData?.related_videos_with_tags || [])
                .map(c => typeof c === 'string' ? { url: c, tags: 'Clip' } : c);

            // Relational clips from global_clips table
            const relational = (relationalClips || [])
                .map(c => ({ url: c.url, tags: 'YT Clip', ...c }));

            // Merge: relational first, then legacy; deduplicate by URL
            const seen = new Set();
            for (const c of [...relational, ...legacyClips]) {
                const key = c.url || c.video_url || c.src || '';
                if (key && !seen.has(key)) { seen.add(key); freshClips.push(c); }
            }
        } else {
            freshClips = currentActiveModelData?.combined_clips || [];
        }

        // Keep combined_clips in sync so the Close Up preview grid also reflects this
        if (currentActiveModelData) currentActiveModelData.combined_clips = freshClips;

        lightboxMediaList = freshClips;

        if (freshClips.length === 0) {
            grid.innerHTML = `<div class="py-20 text-center text-slate-500 font-medium">No clips saved for this model yet.</div>`;
            return;
        }

        // Only re-render if the fresh fetch returned a different count than cached
        // (avoids a jarring re-render when the cache was already correct)
        const cachedCount = cachedClips ? cachedClips.length : 0;
        if (freshClips.length !== cachedCount) {
            grid.innerHTML = `<div id="fullClipsGridInner" class="columns-1 sm:columns-2 gap-6 w-full space-y-6"></div>`;
            renderState.fullClips.items = lightboxMediaList;
            renderState.fullClips.index = 0;
            renderMore('fullClips');
        }

    } catch (e) {
        console.error('Error loading clips for All Saved Clips view', e);
        // Only show the error state if nothing is currently displayed
        if (!grid.querySelector('#fullClipsGridInner')) {
            grid.innerHTML = `<div class="py-20 text-center text-red-500 font-medium">Error loading clips. Please try again.</div>`;
        }
    }
}
        
        function renderGalleryAlphabetBar() {
            const container = document.getElementById('modelsAlphabetBar');
            if (!container) return;
            const letters = new Set();
            allLoadedCards.forEach(c => { if (c.title) letters.add(c.title.charAt(0).toUpperCase()); });
            const sortedLetters = Array.from(letters).sort();
            sortedLetters.unshift('All');
            container.innerHTML = sortedLetters.map(letter => `
                <button onclick="filterGalleryByLetter('${letter}')" class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors flex-shrink-0 ${galleryActiveLetter === letter ? 'bg-[#111] dark:bg-white text-white dark:text-[#111] shadow-md' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}">${letter}</button>
            `).join('');
        }

        function filterGalleryByLetter(letter) { galleryActiveLetter = letter; renderGalleryAlphabetBar(); applyFilters(); }

        function renderRunwayAlphabetBar() {
            const container = document.getElementById('runwayAlphabetBar');
            if (!container) return;
            const letters = new Set();
            // Only letters for models visible under current site filter
            allLoadedCards.forEach(c => {
                const site = (c.site_name || '').trim();
                const visible = runwaySiteFilter === null ? site === '' : site.toLowerCase() === runwaySiteFilter.toLowerCase();
                if (visible && c.title) letters.add(c.title.charAt(0).toUpperCase());
            });
            const sortedLetters = Array.from(letters).sort();
            sortedLetters.unshift('All');
            container.innerHTML = sortedLetters.map(letter => `
                <button onclick="filterRunwayByLetter('${letter}')" class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors flex-shrink-0 ${runwayActiveLetter === letter ? 'bg-[#111] dark:bg-white text-white dark:text-[#111] shadow-md' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}">${letter}</button>
            `).join('');
        }

        function filterRunwayByLetter(letter) { runwayActiveLetter = letter; renderRunwayAlphabetBar(); initRunway(); }

        function initRunway() {
            currentRunwayItems = [];
            allLoadedCards.forEach(card => {
                // ── Site filter ────────────────────────────────────────────
                const cardSite = (card.site_name || '').trim();
                if (runwaySiteFilter === null) {
                    if (cardSite !== '') return; // hide site-assigned models by default
                } else {
                    if (cardSite.toLowerCase() !== runwaySiteFilter.toLowerCase()) return;
                }
                // ──────────────────────────────────────────────────────────
                if (runwayActiveLetter !== 'All' && card.title && card.title.charAt(0).toUpperCase() !== runwayActiveLetter) return; 

                if (runwayMode === 'main') {
                    currentRunwayItems.push({ card: card, imgUrl: optimizeMediaUrl(card.main_image_url, false, 800), isVideo: false });
                } else if (runwayMode === 'nude') {
                    (card.related_images_with_tags || []).forEach(asset => {
                        const url = optimizeMediaUrl(asset.url || asset.image_url || asset.src || asset);
                        if (url && !url.match(/\.(mp4|webm|ogg|mov)$/i) && (asset.tags || '').toLowerCase().includes('full nude')) {
                            currentRunwayItems.push({ card: card, imgUrl: optimizeMediaUrl(url, false, 800), isVideo: false });
                        }
                    });
                } else if (runwayMode === 'video') {
                    // Include the dedicated Main Clip URL in Runway's Clips mode.
                    // Avoid duplicates if the same URL is also saved in related videos.
                    const mainClip = (card.main_clip_url || '').trim();
                    if (mainClip) {
                        currentRunwayItems.push({ card: card, imgUrl: optimizeMediaUrl(mainClip, true), isVideo: true, clipTags: 'Main Clip' });
                    }
                    const isSiteModel = (card.site_name || '').trim() !== '';
                    const PRIORITY_TAGS = ['face', 'bj', 'ride', 'doggy', 'missionary', 'facial'];

                    if (isSiteModel) {
                        // For site-linked models: show ALL videos, sorted by priority tag order
                        const allClips = (card.related_videos_with_tags || []).filter(clip => {
                            const url = clip.url || clip.video_url || clip.src || clip;
                            return url && typeof url === 'string' && url.trim() !== '';
                        });

                        // Assign a sort key: index in PRIORITY_TAGS (0–5), or Infinity for untagged
                        const getPriorityIndex = (clip) => {
                            const tags = (clip.tags || '').toLowerCase();
                            const tagList = tags.split(',').map(t => t.trim());
                            for (let i = 0; i < PRIORITY_TAGS.length; i++) {
                                if (tagList.includes(PRIORITY_TAGS[i])) return i;
                            }
                            return Infinity;
                        };

                        allClips.sort((a, b) => getPriorityIndex(a) - getPriorityIndex(b));

                        allClips.forEach(clip => {
                            const url = optimizeMediaUrl(clip.url || clip.video_url || clip.src || clip, true);
                            if (url && url !== optimizeMediaUrl(mainClip, true)) currentRunwayItems.push({ card: card, imgUrl: url, isVideo: true, clipTags: clip.tags || '' });
                        });
                    } else {
                        // For regular models: existing behaviour (only clips tagged 'clip')
                        (card.related_videos_with_tags || []).forEach(clip => {
                            const url = optimizeMediaUrl(clip.url || clip.video_url || clip.src || clip, true);
                            if (url && url !== optimizeMediaUrl(mainClip, true) && (clip.tags || '').toLowerCase().includes('clip')) {
                                currentRunwayItems.push({ card: card, imgUrl: url, isVideo: true, clipTags: clip.tags || '' });
                            }
                        });
                    }
                }
            });
            // When a site filter is active the items are already in priority-tag order
            // per model — don't re-sort by card id or we'd destroy that ordering.
            if (runwaySiteFilter === null) {
                currentRunwayItems.sort((a, b) => b.card.id - a.card.id);
            }

            const container = document.getElementById('runwayCarouselContainer');
            if (currentRunwayItems.length === 0) {
                container.innerHTML = `<div class="text-slate-500 font-medium bg-white/50 px-6 py-3 rounded-2xl">No media found for this mode.</div>`;
                updateRunwayPanel(true);
                clearTimeout(autoRunwayTimer);
                return;
            }
            
            container.innerHTML = currentRunwayItems.map((item, i) => {
                const mediaElement = item.isVideo
                    ? `<video data-src="${item.imgUrl}" class="lazy-runway w-full h-full object-contain opacity-0 transition-opacity duration-300" muted loop playsinline></video>`
                    : `<img data-src="${item.imgUrl}" class="lazy-runway w-full h-full object-contain opacity-0 transition-opacity duration-300">`;

                return `
                <div class="runway-item" id="runway-item-${i}" onclick="goToRunway(${i})">
                    ${mediaElement}
                </div>
            `}).join('');
            runwayCurrentIndex = 0; updateRunway();
        }

        // Display mode is visual-only: never rebuild the carousel or restart its videos.
        let runwayDisplayMode = (() => {
            try { return localStorage.getItem('runwayDisplayMode') === 'solo' ? 'solo' : 'adjacent'; }
            catch (_) { return 'adjacent'; }
        })();
        function setRunwayDisplayMode(mode) {
            runwayDisplayMode = mode === 'solo' ? 'solo' : 'adjacent';
            try { localStorage.setItem('runwayDisplayMode', runwayDisplayMode); } catch (_) {}
            const select = document.getElementById('runwayDisplayModeSelect');
            if (select) select.value = runwayDisplayMode;
            const container = document.getElementById('runwayCarouselContainer');
            if (container) container.classList.toggle('runway-solo', runwayDisplayMode === 'solo');
            // Do not call updateRunway: that would restart playback and Auto Runway timing.
            if (container) container.querySelectorAll('.runway-item').forEach((el, i) => {
                const isCurrent = i === runwayCurrentIndex;
                el.style.visibility = runwayDisplayMode === 'solo' && !isCurrent ? 'hidden' : '';
                if (runwayDisplayMode === 'solo') el.style.pointerEvents = isCurrent ? 'auto' : 'none';
                else el.style.pointerEvents = (Number(el.dataset.runwayDiff || 999) <= 2) ? 'auto' : 'none';
            });
        }
        // Restore the saved selector without touching the active media.
        document.addEventListener('DOMContentLoaded', () => {
            const select = document.getElementById('runwayDisplayModeSelect');
            if (select) select.value = runwayDisplayMode;
            document.getElementById('runwayCarouselContainer')?.classList.toggle('runway-solo', runwayDisplayMode === 'solo');
        });

        function updateRunway() {
            const total = currentRunwayItems.length;
            if (total === 0) return;
            if (runwayCurrentIndex < 0) runwayCurrentIndex = total - 1;
            if (runwayCurrentIndex >= total) runwayCurrentIndex = 0;

            currentRunwayItems.forEach((_, i) => {
                const el = document.getElementById(`runway-item-${i}`);
                if (!el) return;

                let diff = i - runwayCurrentIndex;
                if (diff > total / 2) diff -= total;
                if (diff < -total / 2) diff += total;

                let tx = 0, scale = 1, blur = 0, opacity = 1, zIndex = 30;
                if (diff === 0) { tx = 0; scale = 1; blur = 0; opacity = 1; zIndex = 30; } 
                else if (diff === 1 || diff === -1) { tx = diff * 70; scale = 0.8; blur = 0; opacity = 0.6; zIndex = 20; } 
                else if (diff === 2 || diff === -2) { tx = diff * 120; scale = 0.6; blur = 0; opacity = 0.3; zIndex = 10; } 
                else { tx = diff > 0 ? 180 : -180; scale = 0.5; blur = 0; opacity = 0; zIndex = 0; }

                el.style.transform = `translateX(${tx}%) scale(${scale})`;
                el.style.filter = 'none'; // Keep adjacent model previews sharp; no blurred duplicate edges.
                el.style.opacity = opacity;
                el.style.zIndex = zIndex;
                el.dataset.runwayDiff = String(Math.abs(diff));
                el.style.visibility = runwayDisplayMode === 'solo' && diff !== 0 ? 'hidden' : '';
                el.style.pointerEvents = (runwayDisplayMode === 'solo' ? diff === 0 : Math.abs(diff) <= 2) ? 'auto' : 'none';

                const media = el.querySelector('.lazy-runway');
                if (Math.abs(diff) <= 3) {
                    if (media && media.hasAttribute('data-src')) {
                        media.src = media.getAttribute('data-src');
                        media.removeAttribute('data-src');
                        if (media.tagName === 'VIDEO') { media.onloadeddata = () => media.classList.remove('opacity-0'); media.load(); } 
                        else { media.onload = () => media.classList.remove('opacity-0'); }
                    }
                    if (media && media.tagName === 'VIDEO') { if (diff === 0) safePlayVideo(media); else safePauseVideo(media); }
                } else {
                    if (media && media.tagName === 'VIDEO') safePauseVideo(media);
                }
            });
            updateRunwayPanel();
            scheduleAutoRunway();
        }

        // Auto Runway advances through the currently filtered carousel.
        let autoRunwayEnabled = false;
        let autoRunwayTimer = null;
        function scheduleAutoRunway() {
            clearTimeout(autoRunwayTimer);
            autoRunwayTimer = null;
            if (!autoRunwayEnabled || !document.getElementById('runwayView') ||
                document.getElementById('runwayView').classList.contains('hidden') || currentRunwayItems.length < 2) return;
            const active = currentRunwayItems[runwayCurrentIndex];
            const video = document.querySelector(`#runway-item-${runwayCurrentIndex} video`);
            // Clips play once and advance when finished; use a fallback for failed/unavailable media.
            if (active && active.isVideo && video) {
                video.loop = false;
                video.onended = () => { if (autoRunwayEnabled) nextRunway(); };
                autoRunwayTimer = setTimeout(() => { if (autoRunwayEnabled) nextRunway(); },
                    Number.isFinite(video.duration) && video.duration > 0 ? Math.max(3000, video.duration * 1000 + 1000) : 30000);
            } else {
                autoRunwayTimer = setTimeout(() => { if (autoRunwayEnabled) nextRunway(); }, 6000);
            }
        }
        function toggleAutoRunway() {
            autoRunwayEnabled = !autoRunwayEnabled;
            const toggle = document.getElementById('autoRunwayToggle');
            const knob = document.getElementById('autoRunwayKnob');
            if (toggle) {
                toggle.setAttribute('aria-checked', String(autoRunwayEnabled));
                toggle.classList.toggle('bg-[#7fe826]', autoRunwayEnabled);
                toggle.classList.toggle('bg-slate-300', !autoRunwayEnabled);
                toggle.classList.toggle('dark:bg-slate-600', !autoRunwayEnabled);
            }
            if (knob) knob.style.transform = autoRunwayEnabled ? 'translateX(16px)' : '';
            if (!autoRunwayEnabled) {
                document.querySelectorAll('#runwayCarouselContainer video').forEach(v => { v.loop = true; v.onended = null; });
            }
            scheduleAutoRunway();
        }
        function nextRunway() { runwayCurrentIndex++; updateRunway(); }
        function prevRunway() { runwayCurrentIndex--; updateRunway(); }
        function goToRunway(i) { runwayCurrentIndex = i; updateRunway(); }

        // Cache of per-card clips fetched specifically for the Runway panel.
        // Keyed by card.id so we never re-fetch for the same card.
        const _runwayPanelClipsCache = {};

        // Runway video popup is independent of model navigation and panel rendering.
        let runwayPopupVideos = [];
        let runwayPopupImages = [];
        let runwayPopupPreviousFocus = null;
        function openRunwayVideo(event, index) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const source = runwayPopupVideos[index];
            if (!source) return;
            const modal = document.getElementById('runwayVideoPopup');
            const player = document.getElementById('runwayPopupPlayer');
            runwayPopupPreviousFocus = document.activeElement;
            player.src = source;
            modal.classList.remove('hidden');
            modal.setAttribute('aria-hidden', 'false');
            document.getElementById('runwayPopupClose').focus();
            player.play().catch(() => {});
        }
        function closeRunwayVideo(event) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const modal = document.getElementById('runwayVideoPopup');
            if (!modal || modal.classList.contains('hidden')) return;
            const player = document.getElementById('runwayPopupPlayer');
            player.pause();
            player.removeAttribute('src');
            player.load();
            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');
            if (runwayPopupPreviousFocus && runwayPopupPreviousFocus.isConnected) runwayPopupPreviousFocus.focus({preventScroll:true});
        }
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !document.getElementById('runwayVideoPopup').classList.contains('hidden')) closeRunwayVideo(e);
        });
        document.addEventListener('DOMContentLoaded', () => {
            const title = document.getElementById('runwayModelTitle');
            const open = e => {
                e.stopPropagation();
                const item = currentRunwayItems[runwayCurrentIndex];
                if (item && item.card) openModelById(item.card.id);
            };
            title.addEventListener('click', open);
            title.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
        });

        // Runway image viewer: independent from the model navigation handler.
        let runwayImagePreviousFocus = null;
        let runwayImageScale = 1, runwayImageX = 0, runwayImageY = 0;
        let runwayImageDrag = null;
        function runwayImageApplyTransform() {
            const image = document.getElementById('runwayImageFull');
            image.style.transform = `translate(${runwayImageX}px, ${runwayImageY}px) scale(${runwayImageScale})`;
            document.getElementById('runwayImageZoomLabel').textContent = Math.round(runwayImageScale * 100) + '%';
            image.style.cursor = runwayImageScale > 1 ? (runwayImageDrag ? 'grabbing' : 'grab') : 'default';
        }
        function runwayImageSetZoom(next, clientX, clientY) {
            const image = document.getElementById('runwayImageFull');
            const rect = image.parentElement.getBoundingClientRect();
            const x = (clientX ?? (rect.left + rect.width / 2)) - (rect.left + rect.width / 2);
            const y = (clientY ?? (rect.top + rect.height / 2)) - (rect.top + rect.height / 2);
            const old = runwayImageScale;
            runwayImageScale = Math.min(8, Math.max(1, next));
            const factor = runwayImageScale / old;
            runwayImageX = runwayImageScale === 1 ? 0 : x - (x - runwayImageX) * factor;
            runwayImageY = runwayImageScale === 1 ? 0 : y - (y - runwayImageY) * factor;
            runwayImageApplyTransform();
        }
        function runwayImageReset() { runwayImageScale = 1; runwayImageX = runwayImageY = 0; runwayImageApplyTransform(); }
        function openRunwayImage(event, index) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const url = runwayPopupImages[index];
            if (!url) return;
            runwayImagePreviousFocus = document.activeElement;
            const modal = document.getElementById('runwayImagePopup');
            const image = document.getElementById('runwayImageFull');
            image.src = url;
            runwayImageReset();
            modal.classList.remove('hidden');
            modal.setAttribute('aria-hidden', 'false');
            document.getElementById('runwayImageClose').focus({preventScroll:true});
        }
        function closeRunwayImage(event) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const modal = document.getElementById('runwayImagePopup');
            if (!modal || modal.classList.contains('hidden')) return;
            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');
            document.getElementById('runwayImageFull').removeAttribute('src');
            runwayImageDrag = null;
            if (runwayImagePreviousFocus?.isConnected) runwayImagePreviousFocus.focus({preventScroll:true});
        }
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !document.getElementById('runwayImagePopup').classList.contains('hidden')) closeRunwayImage(e);
        });
        document.addEventListener('DOMContentLoaded', () => {
            const area = document.getElementById('runwayImageArea');
            area.addEventListener('wheel', e => {
                e.preventDefault();
                runwayImageSetZoom(runwayImageScale * (e.deltaY < 0 ? 1.15 : 1/1.15), e.clientX, e.clientY);
            }, {passive:false});
            area.addEventListener('pointerdown', e => {
                if (e.button !== 0 || runwayImageScale <= 1) return;
                runwayImageDrag = {x:e.clientX, y:e.clientY, panX:runwayImageX, panY:runwayImageY};
                area.setPointerCapture(e.pointerId);
                runwayImageApplyTransform();
                e.preventDefault();
            });
            area.addEventListener('pointermove', e => {
                if (!runwayImageDrag) return;
                runwayImageX = runwayImageDrag.panX + e.clientX - runwayImageDrag.x;
                runwayImageY = runwayImageDrag.panY + e.clientY - runwayImageDrag.y;
                runwayImageApplyTransform();
            });
            const stopDrag = () => { runwayImageDrag = null; runwayImageApplyTransform(); };
            area.addEventListener('pointerup', stopDrag);
            area.addEventListener('pointercancel', stopDrag);
            area.addEventListener('lostpointercapture', stopDrag);
        });

        function updateRunwayPanel(clear = false) {
            const panelContainer = document.getElementById('runwaySidePanel');
            const titleEl = document.getElementById('runwayModelTitle');
            const audioBtn = document.getElementById('runwayAudioBtn');
            
            if (clear || !currentRunwayItems[runwayCurrentIndex]) {
                if (titleEl) titleEl.textContent = 'No Model';
                if (panelContainer) panelContainer.innerHTML = '';
                if (audioBtn) audioBtn.classList.add('hidden');
                return;
            }

            const item = currentRunwayItems[runwayCurrentIndex];
            const card = item.card;
            if (titleEl) titleEl.textContent = card.title || 'Unknown';

            if (audioBtn) {
                if (card.audio_clips && card.audio_clips.length > 0) {
                    audioBtn.classList.remove('hidden');
                    const clipUrl = optimizeMediaUrl(card.audio_clips[0].url);
                    if (!runwayAudioPlayer.src.includes(encodeURI(clipUrl)) && runwayAudioPlayer.src !== clipUrl) {
                        runwayAudioPlayer.src = clipUrl;
                        if (isRunwayAudioPlaying) {
                            const playPromise = runwayAudioPlayer.play();
                            if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
                        }
                    }
                } else {
                    audioBtn.classList.add('hidden');
                    if (isRunwayAudioPlaying) {
                        runwayAudioPlayer.pause(); isRunwayAudioPlaying = false;
                        const playIcon = document.getElementById('runwayPlayIcon');
                        const pauseIcon = document.getElementById('runwayPauseIcon');
                        if (playIcon) playIcon.classList.remove('hidden');
                        if (pauseIcon) pauseIcon.classList.add('hidden');
                    }
                }
            }

            let tagsConfig = runwayPanelMode === 'images' ? 
                [{ label: "Face", search: ["face"] }, { label: "Tits", search: ["tits"] }, { label: "Ass", search: ["ass"] }, { label: "Pussy Close Up", search: ["pussy close up"] }] :
                [{ label: "Face",        search: ["face"] },
                 { label: "BJ",          search: ["bj", "blowjob"] },
                 { label: "Ride",        search: ["ride", "cowgirl"] },
                 { label: "Doggy",       search: ["doggy"] },
                 { label: "Missionary",  search: ["missionary"] },
                 { label: "Facial",      search: ["facial"] }];

            // ── Build video asset pool ────────────────────────────────────────
            // Priority: per-card cache → ytGlobalClips → related_videos_with_tags
            // If the cache is empty for this card AND we are in video mode, trigger
            // an async fetch then re-render — completely decoupled from fetchYTClips.
            let videoAssets = [];

            if (runwayPanelMode === 'videos') {
                // Check per-card cache first
                const cached = _runwayPanelClipsCache[card.id];

                if (cached === undefined) {
                    // Not yet fetched — show spinner and kick off fetch
                    _runwayPanelClipsCache[card.id] = null; // mark as in-flight
                    if (panelContainer) {
                        panelContainer.innerHTML = '<div class="col-span-2 lg:col-span-1 flex flex-col items-center justify-center py-10 text-slate-400 dark:text-slate-500"><svg class="w-6 h-6 mb-2 animate-spin opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg><span class="text-xs font-bold uppercase tracking-wider text-center mt-1">Loading Videos…</span></div>';
                    }
                    // Fetch clips for this specific card directly — immune to race conditions
                    supabaseClient
                        .from('studiohub_global_clips')
                        .select('*')
                        .or(`card_id.eq.${card.id},card_ids.cs.{${card.id}}`)
                        .then(async ({ data, error }) => {
                            if (error) { const fallback = await supabaseClient.from('studiohub_global_clips').select('*').eq('card_id',card.id); data=fallback.data; error=fallback.error; }
                            
                            if (!error && data) {
                                _runwayPanelClipsCache[card.id] = data;
                                // Also merge into ytGlobalClips so the rest of the app benefits
                                if (typeof ytGlobalClips !== 'undefined') {
                                    const existingIds = new Set(ytGlobalClips.map(c => c.id));
                                    data.forEach(c => { if (!existingIds.has(c.id)) ytGlobalClips.push(c); });
                                }
                            } else {
                                _runwayPanelClipsCache[card.id] = [];
                            }
                            // Re-render panel now that data is available
                            if (currentRunwayItems[runwayCurrentIndex] &&
                                currentRunwayItems[runwayCurrentIndex].card.id === card.id) {
                                updateRunwayPanel();
                            }
                        });
                    return; // will re-render when fetch completes
                }

                // Use cached clips (may be [] if card genuinely has none)
                const cardClips = cached || [];
                cardClips.forEach(c => {
                    if ((c.url || '').trim()) {
                        videoAssets.push({ url: c.url, tags: c.tags || '', title: c.title || '' });
                    }
                });

                // Also pull from in-memory ytGlobalClips for this card (already loaded pages)
                const globalForCard = (typeof ytGlobalClips !== 'undefined' ? ytGlobalClips : [])
                    .filter(c => (String(c.card_id) === String(card.id) || (Array.isArray(c.card_ids) && c.card_ids.some(id => String(id) === String(card.id)))) && (c.url || '').trim() !== '');
                const cachedIds = new Set(cardClips.map(c => c.id));
                globalForCard.forEach(c => {
                    if (!cachedIds.has(c.id)) {
                        videoAssets.push({ url: c.url, tags: c.tags || '', title: c.title || '' });
                    }
                });
            }

            // Also include related_videos_with_tags (legacy JSON column) for all modes
            (card.related_videos_with_tags || []).forEach(v => {
                const url = v.url || v.video_url || v.src || v;
                if (url && typeof url === 'string' && url.trim() !== '') {
                    videoAssets.push(v);
                }
            });

            let assets = runwayPanelMode === 'images' ? (card.related_images_with_tags || []) : videoAssets;
            let usedUrls = new Set();
            let panelHTML = '';

            if (runwayPanelMode === 'videos') {
                let videoMatches = [];
                tagsConfig.forEach(tagConfig => {
                    const matches = assets.filter(a => {
                        const url = optimizeMediaUrl(a.url || a.image_url || a.video_url || a.src || a, true);
                        if (!url) return false;
                        // Broad tag match: check if any tag contains the search term
                        const individualTags = (a.tags || '').toLowerCase().split(',').map(t => t.trim());
                        return tagConfig.search.some(sw => individualTags.some(t => t.includes(sw)));
                    });

                    matches.forEach(match => {
                        const matchUrl = optimizeMediaUrl(match.url || match.image_url || match.video_url || match.src || match, true);
                        if (!usedUrls.has(matchUrl)) { usedUrls.add(matchUrl); videoMatches.push({ match, label: tagConfig.label }); }
                    });
                });

                // If no tagged matches, show ALL videos for this card (untagged)
                if (videoMatches.length === 0 && assets.length > 0) {
                    assets.forEach(a => {
                        const url = optimizeMediaUrl(a.url || a.image_url || a.video_url || a.src || a, true);
                        if (url && !usedUrls.has(url)) {
                            usedUrls.add(url);
                            videoMatches.push({ match: a, label: a.title || 'Clip' });
                        }
                    });
                }

                if (videoMatches.length > 0) {
                    runwayPopupVideos = [];
                    panelHTML = videoMatches.map(item => {
                        const matchUrl = optimizeMediaUrl(item.match.url || item.match.image_url || item.match.video_url || item.match.src || item.match, true);
                        const isVideo = matchUrl.match(/\.(mp4|webm|ogg|mov)$/i) || !matchUrl.match(/\.(jpeg|jpg|gif|png|webp)$/i);
                        let mediaHTML = isVideo 
                            ? `<video data-src="${matchUrl}" preload="none" class="lazy-media opacity-0 w-full h-full object-cover transition-transform group-hover:scale-105" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline></video>` 
                            : `<img data-src="${optimizeMediaUrl(matchUrl, false, 300)}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-full object-cover transition-transform group-hover:scale-105">`;

                        const popupIndex = runwayPopupVideos.push(matchUrl) - 1;
                        return `<div class="relative w-full aspect-[4/5] rounded-2xl overflow-hidden shadow-sm group bg-slate-100 cursor-pointer" role="button" tabindex="0" aria-label="Play video" onclick="openRunwayVideo(event, ${popupIndex})" onkeydown="if(event.key === 'Enter' || event.key === ' ') openRunwayVideo(event, ${popupIndex})">
                            <span class="absolute top-2 right-2 z-10 bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none">${item.label}</span>
                            ${mediaHTML}
                        </div>`;
                    }).join('');
                } else {
                    panelHTML = `<div class="col-span-2 lg:col-span-1 flex flex-col items-center justify-center py-10 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500"><svg class="w-8 h-8 mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg><span class="text-xs font-bold uppercase tracking-wider text-center mt-1">No Tagged<br>Videos</span></div>`;
                }
            } else {
                runwayPopupImages = [];
                panelHTML = tagsConfig.map(tagConfig => {
                    const isMatch = (a) => {
                        const url = optimizeMediaUrl(a.url || a.image_url || a.video_url || a.src || a, false);
                        if (!url) return false;
                        const individualTags = (a.tags || '').toLowerCase().split(',').map(t => t.trim());
                        return tagConfig.search.some(sw => individualTags.includes(sw));
                    };
                    let match = assets.find(a => isMatch(a) && !usedUrls.has(a.url || a)) || assets.find(a => isMatch(a));
                    let mediaHTML = '';
                    
                    if (match) {
                        const matchUrl = optimizeMediaUrl(match.url || match.image_url || match.video_url || match.src || match, false);
                        const optImgUrl = optimizeMediaUrl(matchUrl, false, 300);
                        usedUrls.add(matchUrl);
                        mediaHTML = `<img data-src="${optImgUrl}" loading="lazy" decoding="async" class="lazy-media opacity-0 w-full h-full object-cover transition-transform group-hover:scale-105">`;
                    } else {
                        mediaHTML = `<div class="w-full h-full flex items-center justify-center text-center px-3 text-xs font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800">No image with this exact tag</div>`;
                    }

                    const fullImageUrl = match ? (match.url || match.image_url || match.video_url || match.src || match) : null;
                    const popupIndex = match ? runwayPopupImages.push(fullImageUrl) - 1 : -1;
                    return `<div class="relative w-full aspect-[4/5] rounded-2xl overflow-hidden shadow-sm group bg-slate-100 ${match ? 'cursor-pointer' : 'cursor-default'}" ${match ? `role="button" tabindex="0" aria-label="View image" onclick="openRunwayImage(event, ${popupIndex})" onkeydown="if(event.key === 'Enter' || event.key === ' ') openRunwayImage(event, ${popupIndex})"` : ''}>
                        <span class="absolute top-2 right-2 z-10 bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none">${tagConfig.label}</span>
                        ${mediaHTML}
                    </div>`;
                }).join('');
            }

            if(panelContainer) {
                panelContainer.innerHTML = panelHTML;
                panelContainer.querySelectorAll('.lazy-media').forEach(el => globalIntersectionObserver.observe(el));
            }
        }

        function setRunwayMode(mode) { 
            runwayMode = mode; 
            const btnMain = document.getElementById('runwayModeMain');
            const btnNude = document.getElementById('runwayModeNude');
            const btnVideo = document.getElementById('runwayModeVideo');
            [btnMain, btnNude, btnVideo].forEach(btn => { if(btn) btn.className = "px-3 py-1.5 text-[10px] font-bold rounded-full text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all uppercase tracking-wider"; });
            const activeBtn = mode === 'main' ? btnMain : (mode === 'nude' ? btnNude : btnVideo);
            if(activeBtn) activeBtn.className = "px-3 py-1.5 text-[10px] font-bold rounded-full bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm transition-all uppercase tracking-wider";
            initRunway(); 
        }

        function buildRunwaySiteBar() {
            const bar = document.getElementById('runwaySiteFilterBar');
            if (!bar) return;

            // Collect unique site names across all cards
            const siteSet = new Set();
            allLoadedCards.forEach(c => {
                const s = (c.site_name || '').trim();
                if (s) siteSet.add(s);
            });

            const toggleBtn = document.getElementById('runwaySiteFilterToggle');

            // When no sites exist: hide only the bar, disable (but keep visible) the toggle
            if (siteSet.size === 0) {
                bar.classList.add('hidden');
                bar.classList.remove('flex');
                // Keep the master controls toggle enabled even without site filters.
                return;
            }

            // Sites exist: ensure the bar is shown (respecting collapse state)
            if (toggleBtn) { toggleBtn.disabled = false; toggleBtn.style.opacity = ''; toggleBtn.style.pointerEvents = ''; }
            bar.classList.toggle('hidden', !_runwaySiteFilterVisible);
            bar.classList.toggle('flex', _runwaySiteFilterVisible);

            const sites = Array.from(siteSet).sort();
            const activeBase = 'px-3 py-1 text-[10px] font-bold rounded-full transition-all uppercase tracking-wider flex-shrink-0';
            const activeOn  = activeBase + ' bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] shadow-sm';
            const activeOff = activeBase + ' bg-white/70 dark:bg-slate-700/70 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white border border-slate-200/60 dark:border-slate-600/60';

            bar.innerHTML = '';

            const makeBtn = (label, value) => {
                const btn = document.createElement('button');
                btn.textContent = label;
                btn.className = (runwaySiteFilter === value) ? activeOn : activeOff;
                btn.addEventListener('click', () => {
                    runwaySiteFilter = value;
                    runwayActiveLetter = 'All'; // reset letter when switching site
                    buildRunwaySiteBar();
                    renderRunwayAlphabetBar();
                    initRunway();
                });
                return btn;
            };

            bar.appendChild(makeBtn('All', null));
            sites.forEach(s => bar.appendChild(makeBtn(s, s)));
        }

        // Runway master controls visibility. The button itself always remains visible.
        var _runwaySiteFilterVisible = true;
        function toggleRunwaySiteFilter() {
            _runwaySiteFilterVisible = !_runwaySiteFilterVisible;
            const visible = _runwaySiteFilterVisible;
            const ids = ['runwaySiteFilterBar', 'runwayAlphabetBar', 'runwayModeControls', 'runwayAutoControls', 'runwayDisplayModeControl'];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                el.style.display = visible ? '' : 'none';
                if (id === 'runwaySiteFilterBar') { el.classList.toggle('hidden', !visible); el.classList.toggle('flex', visible); }
            });
            const btn = document.getElementById('runwaySiteFilterToggle');
            const icon = document.getElementById('runwaySiteFilterToggleIcon');
            if (btn) {
                btn.setAttribute('aria-expanded', String(visible));
                btn.classList.toggle('filter-active', !visible);
                btn.title = visible ? 'Hide Runway controls' : 'Show Runway controls';
            }
            if (icon) icon.style.transform = visible ? 'rotate(0deg)' : 'rotate(90deg)';
        }

        function setRunwayPanelMode(mode) { 
            runwayPanelMode = mode; 
            const imgBtn = document.getElementById('runwayPanelImgBtn');
            const vidBtn = document.getElementById('runwayPanelVidBtn');
            if (mode === 'images') {
                imgBtn.className = "px-3 py-1 text-[10px] font-bold rounded-md bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm transition-all";
                vidBtn.className = "px-3 py-1 text-[10px] font-bold rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all";
            } else {
                vidBtn.className = "px-3 py-1 text-[10px] font-bold rounded-md bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm transition-all";
                imgBtn.className = "px-3 py-1 text-[10px] font-bold rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all";
            }
            updateRunwayPanel(); 
        }
        
        function toggleRunwayAudio() {
            const playIcon = document.getElementById('runwayPlayIcon');
            const pauseIcon = document.getElementById('runwayPauseIcon');
            if (isRunwayAudioPlaying) {
                runwayAudioPlayer.pause(); isRunwayAudioPlaying = false;
                if (playIcon) playIcon.classList.remove('hidden');
                if (pauseIcon) pauseIcon.classList.add('hidden');
            } else {
                const playPromise = runwayAudioPlayer.play();
                if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
                isRunwayAudioPlaying = true;
                if (playIcon) playIcon.classList.add('hidden');
                if (pauseIcon) pauseIcon.classList.remove('hidden');
            }
        } 

        // Lightbox Core Functions
        function openLightbox(idx, isClip) { currentLightboxIndex = idx; isClipViewer = isClip; isGlobalViewer = false; updateLightboxContent(); document.getElementById('lightboxModal').classList.add('active'); }
        function openGlobalLightbox(idx, filteredMedia, isClip) { lightboxMediaList = filteredMedia; currentLightboxIndex = idx; isClipViewer = isClip; isGlobalViewer = true; updateLightboxContent(); document.getElementById('lightboxModal').classList.add('active'); }
        function closeLightbox() { lbStopRAF(); document.getElementById('lightboxModal').classList.remove('active'); document.getElementById('lightboxVideo').pause(); document.getElementById('lightboxVideo').removeAttribute('src'); const vc=document.getElementById('videoControls'); if(vc) vc.style.display='none'; }

        async function downloadLightboxMedia() {
            const media = lightboxMediaList[currentLightboxIndex];
            if (!media) return;

            // Get the raw source URL — strip CDN optimisation params for full resolution
            const rawUrl = media.url || media.image_url || media.src || (typeof media === 'string' ? media : null);
            if (!rawUrl) return;

            let fullResUrl = rawUrl;
            try {
                const u = new URL(rawUrl);
                // Remove ImageKit / Cloudinary / imgix transform params
                ['tr', 'w', 'h', 'format', 'q', 'quality', 'fit', 'auto', 'f', 'dpr'].forEach(p => u.searchParams.delete(p));
                // Remove cache-busting params added by optimizeMediaUrl
                ['t', 'cb', 'v', 'timestamp', 'nocache'].forEach(p => u.searchParams.delete(p));
                fullResUrl = u.toString();
            } catch(e) { /* not a valid URL object, use rawUrl as-is */ }

            // Derive a sensible filename from the URL
            const pathPart = fullResUrl.split('?')[0].split('/').pop() || 'image';
            const filename = pathPart.includes('.') ? pathPart : pathPart + '.jpg';

            const btn = document.getElementById('lightboxDownloadBtn');
            const originalHtml = btn ? btn.innerHTML : '';

            try {
                if (btn) {
                    btn.innerHTML = `<svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"></path></svg><span class="hidden sm:inline">Downloading…</span>`;
                    btn.disabled = true;
                }

                const response = await fetch(fullResUrl);
                if (!response.ok) throw new Error('Fetch failed');
                const blob = await response.blob();
                const objectUrl = URL.createObjectURL(blob);

                const a = document.createElement('a');
                a.href = objectUrl;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(objectUrl);

                showSuccessToast('Download started! 📥');
            } catch(err) {
                // CORS fallback — open full-res in new tab so the user can save manually
                console.warn('Fetch download failed, opening in new tab:', err);
                window.open(fullResUrl, '_blank');
                showSuccessToast('Opened full-res in new tab — right-click to save 🖼️');
            } finally {
                if (btn) {
                    btn.innerHTML = originalHtml;
                    btn.disabled = false;
                }
            }
        }
        function navigateLightbox(dir) { if (lightboxMediaList.length === 0) return; currentLightboxIndex = (currentLightboxIndex + dir + lightboxMediaList.length) % lightboxMediaList.length; updateLightboxContent(); }
        function updateLightboxContent() {
            const media = lightboxMediaList[currentLightboxIndex];
            const url = optimizeMediaUrl(media.url || media.image_url || media.video_url || media.src || media, isClipViewer);
            const isVideo = url.match(/\.(mp4|webm|ogg|mov)$/i) || (!url.match(/\.(jpeg|jpg|gif|png|webp)$/i) && isClipViewer);
            
            const imgEl = document.getElementById('lightboxImage');
            const vidEl = document.getElementById('lightboxVideo');
            const dlBtn = document.getElementById('lightboxDownloadBtn');
            
            currentZoom = 1; panTranslateX = 0; panTranslateY = 0; applyTransform();
            document.getElementById('lightboxPanContainer').style.cursor = 'default';
            
            if (isVideo) {
                imgEl.classList.add('hidden'); vidEl.classList.remove('hidden'); vidEl.src = url; 
                const playPromise = vidEl.play();
                if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
                const vc = document.getElementById('videoControls');
                if (vc) { vc.style.display = 'flex'; }
                if (dlBtn) dlBtn.classList.add('hidden');
                // reset & start progress bar
                lbResetBar(); lbStartRAF(vidEl);
            } else {
                vidEl.classList.add('hidden'); vidEl.pause(); vidEl.removeAttribute('src'); imgEl.classList.remove('hidden'); imgEl.src = url;
                const vc = document.getElementById('videoControls');
                if (vc) { vc.style.display = 'none'; }
                if (dlBtn) dlBtn.classList.remove('hidden');
                lbStopRAF();
            }
            
            const tagsContainer = document.getElementById('lightboxTagsContainer');
            if (tagsContainer) {
                let tagsStr = '';
                if (media && typeof media === 'object' && media.tags) tagsStr = media.tags;
                let tagsHtml = '';
                if (tagsStr) {
                    const tagsArray = tagsStr.split(',').map(t => t.trim()).filter(t => t);
                    tagsHtml = tagsArray.map(t => `<span class="bg-white/60 dark:bg-black/60 text-slate-800 dark:text-slate-200 text-[11px] font-bold px-3 py-1 rounded-full backdrop-blur-sm shadow-sm border border-slate-200/50 dark:border-slate-700/50">${t}</span>`).join('');
                    tagsHtml += `<button onclick="openMediaTagPicker()" class="ml-1 bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold px-3 py-1 rounded-full backdrop-blur-sm shadow-sm border border-slate-200/50 dark:border-slate-700/50 transition-colors cursor-pointer">+ Edit</button>`;
                } else {
                    tagsHtml = `<button onclick="openMediaTagPicker()" class="bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold px-3 py-1 rounded-full backdrop-blur-sm shadow-sm border border-slate-200/50 dark:border-slate-700/50 transition-colors cursor-pointer">+ Add Tags</button>`;
                }
                tagsContainer.innerHTML = tagsHtml;
            }
            const counter = document.getElementById('lightboxCounter');
            if (counter) counter.textContent = `${currentLightboxIndex + 1} / ${lightboxMediaList.length}`;
        }

        function openMediaTagPicker() {
            pickerTargetType = 'media_tags';
            const media = lightboxMediaList[currentLightboxIndex];
            const currentTags = (media && typeof media === 'object' && media.tags) ? media.tags.split(',').map(t => t.trim()).filter(t => t) : [];
            selectedModalTags = new Set(currentTags);
            const modal = document.getElementById('tagPickerModal');
            document.getElementById('tagPickerSubtitle').textContent = isClipViewer ? 'Clip Tags' : 'Asset Tags';
            document.getElementById('tagSearchInput').value = '';
            if (modal) modal.classList.add('active');
            renderPickerTags();
        }
        
        function scrollThumbnails(direction) {
            const container = document.getElementById('lightboxThumbnails');
            if (container) container.scrollBy({ top: direction * 150, behavior: 'smooth' });
        }

        // ===== LIGHTBOX VIDEO PROGRESS BAR =====
        window._lbRAF = null;
        window._lbDragging = false;

        function lbFmt(s) {
            if (!s || isNaN(s) || s < 0) return '0:00';
            const m = Math.floor(s / 60), sec = Math.floor(s % 60);
            return m + ':' + (sec < 10 ? '0' : '') + sec;
        }

        function lbResetBar() {
            const bar = document.getElementById('lbBar'), buf = document.getElementById('lbBuf'),
                  th  = document.getElementById('lbThumb'),
                  cur = document.getElementById('lbCurTime'), dur = document.getElementById('lbDurTime');
            if (bar) bar.style.width = '0%';
            if (buf) buf.style.width = '0%';
            if (th)  th.style.left  = '0%';
            if (cur) cur.textContent = '0:00';
            if (dur) dur.textContent = '0:00';
            // sync icons to "playing"
            const pi = document.getElementById('playIcon'), pa = document.getElementById('pauseIcon');
            if (pi) pi.classList.add('hidden');
            if (pa) pa.classList.remove('hidden');
        }

        function lbTick(vid) {
            if (!vid) return;
            const dur = vid.duration || 0, cur = vid.currentTime || 0;
            const pct = dur > 0 ? (cur / dur * 100) : 0;
            if (!window._lbDragging) {
                const bar = document.getElementById('lbBar'), th = document.getElementById('lbThumb');
                if (bar) bar.style.width = pct + '%';
                if (th)  th.style.left  = pct + '%';
            }
            if (dur > 0 && vid.buffered.length) {
                const b = document.getElementById('lbBuf');
                if (b) b.style.width = (vid.buffered.end(vid.buffered.length-1)/dur*100) + '%';
            }
            const curEl = document.getElementById('lbCurTime'), durEl = document.getElementById('lbDurTime');
            if (curEl) curEl.textContent = lbFmt(cur);
            if (durEl) durEl.textContent = lbFmt(dur);
            // sync play/pause icon
            const pi = document.getElementById('playIcon'), pa = document.getElementById('pauseIcon');
            if (pi && pa) { if (vid.paused) { pi.classList.remove('hidden'); pa.classList.add('hidden'); } else { pi.classList.add('hidden'); pa.classList.remove('hidden'); } }
        }

        function lbStartRAF(vid) {
            lbStopRAF();
            function loop() { lbTick(vid); window._lbRAF = requestAnimationFrame(loop); }
            window._lbRAF = requestAnimationFrame(loop);
        }
        function lbStopRAF() { if (window._lbRAF) { cancelAnimationFrame(window._lbRAF); window._lbRAF = null; } }

        function lbScrubSetPos(clientX) {
            const track = document.getElementById('lbTrack'), vid = document.getElementById('lightboxVideo');
            if (!track || !vid || !vid.duration) return;
            const rect = track.getBoundingClientRect();
            const pct  = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            vid.currentTime = pct * vid.duration;
            const bar = document.getElementById('lbBar'), th = document.getElementById('lbThumb'), curEl = document.getElementById('lbCurTime');
            if (bar) bar.style.width = (pct*100)+'%';
            if (th)  th.style.left  = (pct*100)+'%';
            if (curEl) curEl.textContent = lbFmt(pct * vid.duration);
        }

        window.lbScrubDown = function(e) {
            e.preventDefault(); e.stopPropagation();
            window._lbDragging = true;
            const th = document.getElementById('lbThumb');
            if (th) { th.style.opacity='1'; th.style.transition='none'; }
            lbScrubSetPos(e.clientX);
            function move(ev) { lbScrubSetPos(ev.clientX); }
            function up() {
                window._lbDragging = false;
                if (th) { th.style.opacity=''; th.style.transition=''; }
                document.removeEventListener('mousemove', move);
                document.removeEventListener('mouseup', up);
            }
            document.addEventListener('mousemove', move);
            document.addEventListener('mouseup', up);
        };

        window.lbScrubTouch = function(e) {
            e.preventDefault(); e.stopPropagation();
            window._lbDragging = true;
            const th = document.getElementById('lbThumb');
            if (th) { th.style.opacity='1'; th.style.transition='none'; }
            lbScrubSetPos(e.touches[0].clientX);
            function move(ev) { ev.preventDefault(); lbScrubSetPos(ev.touches[0].clientX); }
            function end() {
                window._lbDragging = false;
                if (th) { th.style.opacity=''; th.style.transition=''; }
                document.removeEventListener('touchmove', move);
                document.removeEventListener('touchend', end);
            }
            document.addEventListener('touchmove', move, {passive:false});
            document.addEventListener('touchend', end);
        };

        window.lbMute = function(e) {
            if (e) e.stopPropagation();
            const vid = document.getElementById('lightboxVideo'), icon = document.getElementById('lbVolSvg');
            if (!vid) return;
            vid.muted = !vid.muted;
            if (icon) icon.innerHTML = vid.muted
                ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
                : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
        };

        window.lbFullscreen = function(e) {
            if (e) e.stopPropagation();
            const vid = document.getElementById('lightboxVideo');
            if (!vid) return;
            if (document.fullscreenElement) document.exitFullscreen();
            else vid.requestFullscreen && vid.requestFullscreen();
        };
        // ===== /LIGHTBOX VIDEO PROGRESS BAR =====

        function togglePlayPause(e) {
            if(e) e.stopPropagation();
            const vid = document.getElementById('lightboxVideo');
            if (!vid || vid.classList.contains('hidden')) return;
            const playIcon = document.getElementById('playIcon');
            const pauseIcon = document.getElementById('pauseIcon');
            if (vid.paused) {
                const playPromise = vid.play();
                if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
                if(playIcon) playIcon.classList.add('hidden');
                if(pauseIcon) pauseIcon.classList.remove('hidden');
            } else {
                vid.pause();
                if(playIcon) playIcon.classList.remove('hidden');
                if(pauseIcon) pauseIcon.classList.add('hidden');
            }
        }

        function skipVideo(seconds, e) {
            if(e) e.stopPropagation();
            const vid = document.getElementById('lightboxVideo');
            if (!vid || vid.classList.contains('hidden')) return;
            vid.currentTime += seconds;
        }

        function updateZoom(value) { currentZoom = parseFloat(value); if (currentZoom <= 1) { panTranslateX = 0; panTranslateY = 0; } applyTransform(); }
        function handleWheelZoom(e) { e.preventDefault(); const zoomStep = 0.15; if (e.deltaY < 0) { currentZoom = Math.min(currentZoom + zoomStep, 5); } else { currentZoom = Math.max(currentZoom - zoomStep, 1); } if (currentZoom <= 1) { panTranslateX = 0; panTranslateY = 0; } applyTransform(); }
        function handleDoubleClickZoom(e) { if (currentZoom > 1) { currentZoom = 1; panTranslateX = 0; panTranslateY = 0; } else { currentZoom = 2.5; } applyTransform(); }

        function applyTransform() {
            const img = document.getElementById('lightboxImage');
            const vid = document.getElementById('lightboxVideo');
            const transformStr = `translate(${panTranslateX}px, ${panTranslateY}px) scale(${currentZoom})`;
            if(img && !img.classList.contains('hidden')) img.style.transform = transformStr;
            if(vid && !vid.classList.contains('hidden')) vid.style.transform = transformStr;
        }

        function startPan(e) { if (currentZoom <= 1) return; isPanning = true; panStartX = e.clientX - panTranslateX; panStartY = e.clientY - panTranslateY; document.getElementById('lightboxPanContainer').style.cursor = 'grabbing'; }
        function panImage(e) { if (!isPanning || currentZoom <= 1) return; panTranslateX = e.clientX - panStartX; panTranslateY = e.clientY - panStartY; applyTransform(); }
        function endPan() { isPanning = false; document.getElementById('lightboxPanContainer').style.cursor = currentZoom > 1 ? 'grab' : 'default'; }

        function deleteCurrentMedia(btn, event) {
            if (event) event.stopPropagation();
            if (btn.classList.contains('confirming')) { executeMediaDeletion(); resetDeleteButton(btn); } 
            else {
                btn.classList.add('confirming'); btn.innerHTML = `<span class="text-[11px] font-bold px-2 text-white">Confirm?</span>`; btn.classList.add('text-white', 'bg-red-500');
                deleteConfirmTimeout = setTimeout(() => { resetDeleteButton(btn); }, 3000);
            }
        }

        function resetDeleteButton(btn) {
            btn.classList.remove('confirming', 'text-white', 'bg-red-500');
            btn.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>`;
            clearTimeout(deleteConfirmTimeout);
        }

        async function executeMediaDeletion() {
            if (!lightboxMediaList || lightboxMediaList.length === 0) return;
            const mediaToDelete = lightboxMediaList[currentLightboxIndex];
            
            // Check if it's a new relational global clip
            if (isClipViewer && mediaToDelete.id && typeof mediaToDelete.id === 'number') {
                try {
                    await supabaseClient.from('studiohub_global_clips').delete().eq('id', mediaToDelete.id);
                } catch(e) { console.error("Error deleting global clip", e); }
            } else {
                let targetCardId = isGlobalViewer ? mediaToDelete.cardId : (currentActiveModelData ? currentActiveModelData.id : null);
                let targetCard = allLoadedCards.find(c => c.id === targetCardId);

                if (targetCard) {
                    const dbField = isClipViewer ? 'related_videos_with_tags' : 'related_images_with_tags';
                    let targetMediaArray = targetCard[dbField] || [];
                    const originalAssetIdx = targetMediaArray.findIndex(a => (a.url || a) === (mediaToDelete.url || mediaToDelete));
                    
                    if (originalAssetIdx !== -1) {
                        targetMediaArray.splice(originalAssetIdx, 1);
                        try { await supabaseClient.from('studiohub_models').update({ [dbField]: targetMediaArray }).eq('id', targetCard.id); } 
                        catch(e) { console.error("Failed to delete media from Supabase", e); }
                    }
                }
            }

            lightboxMediaList.splice(currentLightboxIndex, 1);
            showSuccessToast(isClipViewer ? "Clip deleted!" : "Asset deleted!");
            buildGlobalAssetsList();
            
            if (!isGlobalViewer && currentActiveModelData) {
                if (isClipViewer) {
                    document.getElementById('fullClipsGrid').innerHTML = `<div id="fullClipsGridInner" class="columns-1 sm:columns-2 gap-6 w-full space-y-6"></div>`;
                    renderState.fullClips.items = lightboxMediaList;
                    renderState.fullClips.index = 0;
                    renderMore('fullClips');
                } else {
                    document.getElementById('fullAssetsGrid').innerHTML = `<div id="fullAssetsGridInner" class="columns-1 sm:columns-2 lg:columns-3 gap-6 w-full space-y-6"></div>`;
                    renderState.fullAssets.items = lightboxMediaList;
                    renderState.fullAssets.index = 0;
                    renderMore('fullAssets');
                }
            }

            if (lightboxMediaList.length === 0) closeLightbox();
            else { if (currentLightboxIndex >= lightboxMediaList.length) currentLightboxIndex = lightboxMediaList.length - 1; updateLightboxContent(); }
        }

        function renderClassSection() {
            const grid = document.getElementById('closeUpClassSectionGrid');
            const tags = currentActiveModelData?.class_tags ? currentActiveModelData.class_tags.split(',').map(t => t.trim()).filter(t => t) : [];
            let html = tags.map(tag => `
                <div class="flex flex-col items-center gap-2.5 group relative cursor-pointer w-[72px]" onclick="removeTagFromModel('class_tags', '${tag}', event)" title="Click to remove">
                    <div class="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full bg-[#7fe826] flex items-center justify-center shadow-md transition-all duration-300 group-hover:scale-105 group-hover:bg-red-500 group-hover:shadow-red-500/30">
                        <svg class="w-6 h-6 sm:w-7 sm:h-7 text-[#111] group-hover:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
                        <svg class="w-6 h-6 sm:w-7 sm:h-7 text-white hidden group-hover:block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </div>
                    <span class="text-[10px] sm:text-[11px] font-extrabold text-slate-900 dark:text-white uppercase tracking-widest text-center leading-tight break-words">${tag}</span>
                </div>
            `).join('');
            html += `
                <div class="flex flex-col items-center gap-2.5 cursor-pointer group w-[72px]" onclick="openTagPicker('class_tags')">
                    <div class="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full bg-slate-200 dark:bg-slate-700/80 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:bg-slate-300 dark:group-hover:bg-slate-600">
                        <svg class="w-6 h-6 sm:w-7 sm:h-7 text-slate-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                    </div>
                    <span class="text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-center">ADD</span>
                </div>
            `;
            if(grid) { grid.className = "flex items-start justify-center gap-3 sm:gap-5 flex-wrap"; grid.innerHTML = html; }
        }

        function renderAmazingAtSection() {
            const grid = document.getElementById('closeUpAmazingAtGrid');
            const tags = currentActiveModelData?.amazing_at_tags ? currentActiveModelData.amazing_at_tags.split(',').map(t => t.trim()).filter(t => t) : [];
            let html = tags.map(tag => `
                <div class="flex flex-col items-center gap-2.5 group relative cursor-pointer w-[90px]" onclick="removeTagFromModel('amazing_at_tags', '${tag}', event)" title="Click to remove">
                    <div class="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full bg-[#7fe826] flex items-center justify-center shadow-md transition-all duration-300 group-hover:scale-105 group-hover:bg-red-500 group-hover:shadow-red-500/30">
                        <svg class="w-6 h-6 sm:w-7 sm:h-7 text-[#111] group-hover:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
                        <svg class="w-6 h-6 sm:w-7 sm:h-7 text-white hidden group-hover:block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </div>
                    <span class="text-[10px] sm:text-[11px] font-extrabold text-slate-900 dark:text-white uppercase tracking-widest text-center leading-tight break-words flex items-start justify-center gap-1"><span class="text-[#7fe826] text-[9px] sm:text-[10px] mt-[1px]">▲</span><span>${tag}</span></span>
                </div>
            `).join('');
            html += `
                <div class="flex flex-col items-center gap-2.5 cursor-pointer group w-[90px]" onclick="openTagPicker('amazing_at_tags')">
                    <div class="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full bg-slate-200 dark:bg-slate-700/80 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:bg-slate-300 dark:group-hover:bg-slate-600">
                        <svg class="w-6 h-6 sm:w-7 sm:h-7 text-slate-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                    </div>
                    <span class="text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-center">ADD</span>
                </div>
            `;
            if(grid) { grid.className = "flex items-start justify-center gap-3 sm:gap-5 flex-wrap"; grid.innerHTML = html; }
        }

        async function openTagPicker(type) {
            pickerTargetType = type;
            const modal = document.getElementById('tagPickerModal');
            document.getElementById('tagPickerSubtitle').textContent = type.replace(/_/g, ' ');
            document.getElementById('tagSearchInput').value = '';
            if (modal) modal.classList.add('active');

            const currentTags = currentActiveModelData && currentActiveModelData[pickerTargetType]
                ? currentActiveModelData[pickerTargetType].split(',').map(t => t.trim()).filter(t => t) : [];
            selectedModalTags = new Set(currentTags);

            // FIX: Eagerly fetch all tags from Supabase so the pool is always fresh on open,
            // even after a page refresh before cards have fully loaded in memory.
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_models')
                    .select('tags, class_tags, amazing_at_tags');
                if (!error && data) {
                    const tempSet = new Set();
                    masterTagsList.forEach(t => tempSet.add(t));
                    data.forEach(row => {
                        ['tags', 'class_tags', 'amazing_at_tags'].forEach(field => {
                            if (row[field]) row[field].split(',').forEach(t => {
                                const v = t.trim();
                                if (v) tempSet.add(v);
                            });
                        });
                    });
                    masterTagsList = Array.from(tempSet).filter(Boolean).sort();
                }
            } catch(e) { console.warn('openTagPicker: could not pre-fetch tags from Supabase:', e); }

            renderPickerTags();
        }

        function renderPickerTags() {
    const grid = document.getElementById('pickerTagsGrid');
    const searchInput = document.getElementById('tagSearchInput');
    const search = searchInput ? searchInput.value.trim() : '';
    const searchLower = search.toLowerCase();
    const createBtn = document.getElementById('pickerCreateBtn');
    const createHint = document.getElementById('pickerCreateHint');

    if (!grid) return;

    // Rebuild master list from all cards
    masterTagsList = [];
    const tempSet = new Set();
    allLoadedCards.forEach(c => {
        const addTags = (str) => {
            if (str) str.split(',').forEach(t => {
                const v = t.trim();
                if (v) tempSet.add(v);
            });
        };
        addTags(c.tags);
        addTags(c.class_tags);
        addTags(c.amazing_at_tags);
        (c.related_images_with_tags || []).forEach(a => {
            if (a.tags) a.tags.split(',').forEach(t => tempSet.add(t.trim()));
        });
        (c.related_videos_with_tags || []).forEach(v => {
            if (v.tags) v.tags.split(',').forEach(t => tempSet.add(t.trim()));
        });
    });

    // FIX: Also scan the global clips array so newly created clip tags enter the pool
    if (typeof ytGlobalClips !== 'undefined') {
        ytGlobalClips.forEach(clip => {
            if (clip.tags) {
                clip.tags.split(',').forEach(t => {
                    const v = t.trim();
                    if (v) tempSet.add(v);
                });
            }
        });
    }

    masterTagsList = Array.from(tempSet).filter(t => t).sort();

    // FIX: Allow the Create button to show up for all tag types including 'tags'
    const isCreateableType = (pickerTargetType === 'tags' || pickerTargetType === 'class_tags' || pickerTargetType === 'amazing_at_tags' || pickerTargetType === 'media_tags');

    const exactMatch = masterTagsList.some(t => t.toLowerCase() === searchLower);

    if (isCreateableType && searchLower && !exactMatch) {
        createBtn?.classList.remove('hidden');
        createHint?.classList.remove('hidden');
    } else {
        createBtn?.classList.add('hidden');
        createHint?.classList.add('hidden');
    }

    let displayTags = masterTagsList;
    if (searchLower) {
        displayTags = displayTags.filter(t => t.toLowerCase().includes(searchLower));
    }

    // Merge currently selected tags so they are always visible even if not in master list yet
    selectedModalTags.forEach(t => {
        if (!displayTags.includes(t) && (!searchLower || t.toLowerCase().includes(searchLower))) {
            displayTags.unshift(t);
        }
    });

    if (displayTags.length === 0) {
        grid.innerHTML = '<p class="text-sm text-slate-500 p-2">No tags found. Type above to create one.</p>';
        return;
    }

    grid.innerHTML = displayTags.map(tag => {
        const isSelected = selectedModalTags.has(tag);
        return `<button onclick="toggleModalTag('${tag.replace(/'/g, "\\'")}')" class="px-4 py-2 rounded-full text-sm font-bold transition-colors border ${isSelected ? 'bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] border-transparent shadow-md' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'}">${tag}</button>`;
    }).join('');
}
        async function createAndSavePickerTag() {
    const input = document.getElementById('tagSearchInput');
    const newTag = input ? input.value.trim() : '';
    if (!newTag || !currentActiveModelData) return;
    
    // FIX: Add 'tags' and 'media_tags' to the allowed list so all tag types can create tags
    if (pickerTargetType !== 'tags' && pickerTargetType !== 'class_tags' && pickerTargetType !== 'amazing_at_tags' && pickerTargetType !== 'media_tags') return;

    // Add to in-memory selected set
    selectedModalTags.add(newTag);

    // Clear input + hide create affordances immediately
    if (input) input.value = '';
    const createBtn = document.getElementById('pickerCreateBtn');
    const createHint = document.getElementById('pickerCreateHint');
    if (createBtn) createBtn.classList.add('hidden');
    if (createHint) createHint.classList.add('hidden');

    // Save to model in memory and persist to Supabase
    await saveTagsToModel();

    // Re-render so the new tag appears selected in the grid
    renderPickerTags();
}

        function handlePickerSearchKey(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const createBtn = document.getElementById('pickerCreateBtn');
                if (!createBtn?.classList.contains('hidden')) {
                    createAndSavePickerTag();
                }
            }
        }

        function toggleModalTag(tag) {
            if (selectedModalTags.has(tag)) selectedModalTags.delete(tag); else selectedModalTags.add(tag);
            saveTagsToModel(); renderPickerTags();
        }

        async function saveTagsToModel() {
            const newTagsStr = Array.from(selectedModalTags).join(', ');
            
            if (pickerTargetType === 'media_tags') {
                const media = lightboxMediaList[currentLightboxIndex];
                if (typeof media === 'object') media.tags = newTagsStr;

                // ── Path A: global_clips row (has its own .id and .tags column) ──────────
                // Clips opened via openYTPlayer / openAllClipsView that come from the
                // global_clips table are stored as rows with an integer `id`, NOT inside
                // a card's related_videos_with_tags JSONB array.  Trying to update the
                // JSONB array for these clips silently fails (findIndex returns -1).
                if (isClipViewer && media && media.id) {
                    try {
                        await supabaseClient
                            .from('studiohub_global_clips')
                            .update({ tags: newTagsStr })
                            .eq('id', media.id);
                        // Keep in-memory ytGlobalClips array in sync
                        const inMem = ytGlobalClips.find(c => c.id === media.id);
                        if (inMem) inMem.tags = newTagsStr;
                        updateLightboxContent();
                    } catch(e) { console.error("Failed to save clip tags to global_clips", e); }
                    buildFilters();
                    return;
                }

                // ── Path B: asset in a card's JSONB array (images or embedded videos) ───
                let targetCardId = isGlobalViewer ? media.cardId : currentActiveModelData?.id;
                let targetCard = allLoadedCards.find(c => c.id === targetCardId);
                
                if (targetCard) {
                    const dbField = isClipViewer ? 'related_videos_with_tags' : 'related_images_with_tags';
                    const targetMediaArray = targetCard[dbField] || [];
                    const mediaUrl = media.url || media.image_url || media.video_url || media.src || media;
                    const originalAssetIdx = targetMediaArray.findIndex(a => {
                        const aUrl = a.url || a.image_url || a.video_url || a.src || a;
                        return aUrl === mediaUrl;
                    });
                    
                    if (originalAssetIdx !== -1) {
                        let originalAsset = targetMediaArray[originalAssetIdx];
                        if (typeof originalAsset === 'string') targetMediaArray[originalAssetIdx] = { url: originalAsset, tags: newTagsStr };
                        else targetMediaArray[originalAssetIdx].tags = newTagsStr;
                        
                        try { await supabaseClient.from('studiohub_models').update({ [dbField]: targetMediaArray }).eq('id', targetCard.id); updateLightboxContent(); } 
                        catch(e) { console.error("Failed to save media tags to cards", e); }
                    } else {
                        console.warn("saveTagsToModel: asset not found in", dbField, "for card", targetCard.id, "url:", mediaUrl);
                    }
                }
                buildFilters();
                return;
            }

            if (!currentActiveModelData) return;
            currentActiveModelData[pickerTargetType] = newTagsStr;
            if (pickerTargetType === 'class_tags') renderClassSection();
            if (pickerTargetType === 'amazing_at_tags') renderAmazingAtSection();
            try { await supabaseClient.from('studiohub_models').update({ [pickerTargetType]: newTagsStr }).eq('id', currentActiveModelData.id); } 
            catch(e) { console.error("Failed to save tag", e); }
            buildFilters();
        }

        async function removeTagFromModel(type, tag, event) {
            event.stopPropagation();
            if (!currentActiveModelData) return;
            let tags = currentActiveModelData[type] ? currentActiveModelData[type].split(',').map(t => t.trim()).filter(t => t) : [];
            tags = tags.filter(t => t !== tag);
            currentActiveModelData[type] = tags.join(', ');
            if (type === 'class_tags') renderClassSection();
            if (type === 'amazing_at_tags') renderAmazingAtSection();
            try { await supabaseClient.from('studiohub_models').update({ [type]: currentActiveModelData[type] }).eq('id', currentActiveModelData.id); } 
            catch(e) { console.error("Failed to remove tag", e); }
            buildFilters();
        }

        function renderAudioClips() {
            const grid = document.getElementById('closeUpAudioGrid');
            if(!grid) return;
            const clips = currentActiveModelData?.audio_clips || [];
            if (clips.length === 0) { grid.innerHTML = `<p class="text-sm text-slate-500">No audio clips saved yet.</p>`; return; }
            grid.innerHTML = clips.map((clip, i) => {
                const tags = Array.isArray(clip.tags) ? clip.tags : (clip.tags ? String(clip.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
                const tagHtml = tags.length ? `<div class="flex flex-wrap gap-1 mt-1.5">${tags.map(t=>`<span class="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#7fe826]/10 text-[#3d7a0a] dark:text-[#7fe826] border border-[#7fe826]/25">${t}</span>`).join('')}</div>` : '';
                return `
                <div class="flex items-start justify-between bg-white dark:bg-slate-800 p-3 rounded-[1.2rem] border border-slate-100 dark:border-slate-700 shadow-sm gap-2">
                    <div class="flex items-start gap-3 min-w-0 flex-1">
                        <button onclick="playAudioClip('${clip.url.replace(/'/g,"\\'")}', this)" class="audio-play-btn w-10 h-10 rounded-full bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] flex items-center justify-center hover:scale-105 transition-transform flex-shrink-0 mt-0.5">
                            <svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                        </button>
                        <div class="min-w-0">
                            <span class="text-sm font-bold text-slate-700 dark:text-slate-200 block truncate">${clip.title || 'Moan ' + (i+1)}</span>
                            ${tagHtml}
                        </div>
                    </div>
                    <div class="flex items-center gap-0.5 flex-shrink-0 pt-0.5">
                        <button onclick="openEditMoanModal(${i})" title="Edit" class="text-slate-300 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                        </button>
                        <button onclick="addSingleMoanToWaves(${i})" title="Add to Waves" class="text-slate-300 hover:text-[#7fe826] transition-colors p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"></path></svg>
                        </button>
                        <button onclick="deleteAudioClip(${i})" title="Delete" class="text-slate-300 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </div>
                </div>
            `}).join('');
        }

        function playAudioClip(url, btn) {
            document.querySelectorAll('.audio-play-btn').forEach(b => b.innerHTML = `<svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>`);
            if (currentlyPlayingAudio === url && !audioPlayer.paused) { audioPlayer.pause(); currentlyPlayingAudio = null; return; }
            audioPlayer.src = url;
            const playPromise = audioPlayer.play();
            if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
            currentlyPlayingAudio = url;
            btn.innerHTML = `<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z"></path></svg>`;
            audioPlayer.onended = () => { btn.innerHTML = `<svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>`; currentlyPlayingAudio = null; };
        }

        async function deleteAudioClip(index) {
            if (!currentActiveModelData) return;
            currentActiveModelData.audio_clips.splice(index, 1);
            renderAudioClips();
            try { await supabaseClient.from('studiohub_models').update({ audio_clips: currentActiveModelData.audio_clips }).eq('id', currentActiveModelData.id); } 
            catch(e) { console.error("Error deleting audio", e); }
        }

        async function addSingleMoanToWaves(index) {
            if (!currentActiveModelData) return;
            const clips = currentActiveModelData.audio_clips || [];
            const clip = clips[index];
            if (!clip) return;
            const coverUrl = currentActiveModelData.main_image_url || '';
            const tags = Array.isArray(clip.tags) ? [...clip.tags] : (clip.tags ? String(clip.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
            const newWave = { title: clip.title || `Moan ${index + 1}`, cover_url: coverUrl, audio_url: clip.url, source: 'moan', tags, skill_moanheat: currentActiveModelData.skill_moanheat ?? 50 };
            try {
                const { data, error } = await supabaseClient.from('studiohub_waves').insert([newWave]).select();
                if (error) throw error;
                allLoadedWaves.unshift(data[0]);
                showSuccessToast(`"${newWave.title}" added to Waves! 🎵`);
                renderWavesGrid();
            } catch(e) { console.error("Error adding moan to waves", e); showSuccessToast("Error saving to Waves."); }
        }

        async function addAllMoansToWaves() {
            if (!currentActiveModelData) return;
            const clips = currentActiveModelData.audio_clips || [];
            if (clips.length === 0) { showSuccessToast("No moan clips to add."); return; }
            const coverUrl = currentActiveModelData.main_image_url || '';
            const newWaves = clips.map((clip, i) => {
                const tags = Array.isArray(clip.tags) ? [...clip.tags] : (clip.tags ? String(clip.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
                return { title: clip.title || `Moan ${i + 1}`, cover_url: coverUrl, audio_url: clip.url, source: 'moan', tags, skill_moanheat: currentActiveModelData.skill_moanheat ?? 50 };
            });
            try {
                const { data, error } = await supabaseClient.from('studiohub_waves').insert(newWaves).select();
                if (error) throw error;
                allLoadedWaves.unshift(...data.reverse());
                showSuccessToast(`${data.length} moan${data.length > 1 ? 's' : ''} added to Waves! 🎵`);
                renderWavesGrid();
            } catch(e) { console.error("Error adding moans to waves", e); showSuccessToast("Error saving to Waves."); }
        }

