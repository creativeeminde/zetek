        // ==========================================
        // WAVES LOGIC
        // ==========================================
        async function fetchWavesData() {
            try {
                const { data, error } = await supabaseClient.from('studiohub_waves').select('*').order('created_at', { ascending: false });
                if (data) { allLoadedWaves = data; seedTagLibraryFromData(); renderWavesGrid(); }
            } catch(e) { console.error("Waves table might not exist.", e); }
        }

        function _waveCardHtml(wave, globalIdx) {
            const isPlaying = currentWaveIndex === globalIdx && !document.getElementById('globalWaveAudio').paused;
            const tags = Array.isArray(wave.tags) ? wave.tags : (wave.tags ? String(wave.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
            const tagHtml = tags.length ? `<div class="flex flex-wrap gap-1 mt-2">${tags.map(t=>`<span class="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#7fe826]/10 text-[#3d7a0a] dark:text-[#7fe826] border border-[#7fe826]/25">${t}</span>`).join('')}</div>` : '';
            const coverSrc = wave.cover_url ? optimizeMediaUrl(wave.cover_url, false, 300) : '';
            const coverInner = coverSrc
                ? `<img src="${coverSrc}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110">`
                : `<div class="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-800"><svg class="w-10 h-10 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path></svg></div>`;
            const showHeatStar = wave.source === 'moan' && (wave.skill_moanheat ?? 0) >= 90;
            const heatStarBadge = showHeatStar ? `<div class="moan-heat-star-badge" title="Moan Heat ${wave.skill_moanheat}%">⭐</div>` : '';
            return `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-3 sm:p-4 shadow-sm border border-slate-100 dark:border-slate-700/50 group relative">
                <div class="absolute top-3 right-3 z-20 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onclick="openEditWaveModal(${wave.id})" title="Edit" class="text-white bg-black/50 hover:bg-[#7fe826] hover:text-[#111] backdrop-blur-md rounded-full p-1.5 transition-all">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                    </button>
                    <button onclick="deleteWave(${wave.id}, this, event)" title="Delete" class="text-white bg-black/50 hover:bg-red-500 backdrop-blur-md rounded-full p-1.5 transition-all">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
                <div class="relative aspect-square rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden bg-slate-100 dark:bg-slate-900 mb-3 cursor-pointer shadow-inner" onclick="playGlobalWave(${globalIdx})">
                    ${coverInner}
                    ${heatStarBadge}
                    <div class="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center backdrop-blur-[2px] opacity-0 group-hover:opacity-100">
                        <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#7fe826] text-[#111] flex items-center justify-center shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
                            ${isPlaying
                                ? `<svg class="w-5 h-5 sm:w-7 sm:h-7" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z"/></svg>`
                                : `<svg class="w-5 h-5 sm:w-7 sm:h-7 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`}
                        </div>
                    </div>
                </div>
                <div class="px-1">
                    <h3 class="font-bold text-slate-900 dark:text-white text-sm truncate">${wave.title}</h3>
                    ${tagHtml}
                </div>
            </div>`;
        }

        function renderWavesGrid(filterStr) {
            const wavesEl    = document.getElementById('wavesGrid');
            const moansEl    = document.getElementById('moansWaveGrid');
            const wEmptyEl   = document.getElementById('wavesEmptyState');
            const mEmptyEl   = document.getElementById('moansWaveEmptyState');
            if (!wavesEl || !moansEl) return;

            const q = (filterStr || '').toLowerCase().trim();

            const wavesOnly = allLoadedWaves.filter(w => w.source !== 'moan');
            const moansOnly = allLoadedWaves.filter(w => w.source === 'moan');

            const filterFn = (wave) => {
                if (!q) return true;
                const tags = Array.isArray(wave.tags) ? wave.tags : (wave.tags ? String(wave.tags).split(',').map(t=>t.trim()).filter(Boolean) : []);
                return wave.title.toLowerCase().includes(q) || tags.some(t => t.toLowerCase().includes(q));
            };

            const filteredWaves = wavesOnly.filter(filterFn);
            const filteredMoans = moansOnly.filter(filterFn);

            // Waves section
            if (filteredWaves.length === 0) {
                wavesEl.classList.add('hidden'); wavesEl.innerHTML = '';
                wEmptyEl.classList.remove('hidden'); wEmptyEl.style.display = 'flex';
            } else {
                wEmptyEl.classList.add('hidden'); wEmptyEl.style.display = '';
                wavesEl.classList.remove('hidden');
                wavesEl.innerHTML = filteredWaves.map(wave => {
                    const gi = allLoadedWaves.indexOf(wave);
                    return _waveCardHtml(wave, gi);
                }).join('');
            }

            // Moans section
            if (filteredMoans.length === 0) {
                moansEl.classList.add('hidden'); moansEl.innerHTML = '';
                mEmptyEl.classList.remove('hidden'); mEmptyEl.style.display = 'flex';
            } else {
                mEmptyEl.classList.add('hidden'); mEmptyEl.style.display = '';
                moansEl.classList.remove('hidden');
                moansEl.innerHTML = filteredMoans.map(wave => {
                    const gi = allLoadedWaves.indexOf(wave);
                    return _waveCardHtml(wave, gi);
                }).join('');
            }
        }

        function filterWavesByTag() {
            const q = (document.getElementById('wavesTagFilter')?.value || '').toLowerCase().trim();
            renderWavesGrid(q);
        }

        function filterMoansByTag() {
            const q = (document.getElementById('moansTagFilter')?.value || '').toLowerCase().trim();
            renderWavesGrid(q);
        }

        function deleteWave(id, btn, event) {
            event.stopPropagation();
            if (btn.classList.contains('confirming')) { executeWaveDeletion(id); resetWaveDeleteButton(btn); } 
            else {
                btn.classList.add('confirming', 'text-white', 'bg-red-500'); btn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>`;
                waveDeleteConfirmTimeout = setTimeout(() => { resetWaveDeleteButton(btn); }, 3000);
            }
        }

        function resetWaveDeleteButton(btn) {
            btn.classList.remove('confirming', 'text-white', 'bg-red-500');
            btn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>`;
            clearTimeout(waveDeleteConfirmTimeout);
        }

        async function executeWaveDeletion(id) {
            try {
                await supabaseClient.from('studiohub_waves').delete().eq('id', id);
                allLoadedWaves = allLoadedWaves.filter(w => w.id !== id);
                showSuccessToast("Wave deleted!");
                if (currentWaveIndex !== -1 && allLoadedWaves[currentWaveIndex] && allLoadedWaves[currentWaveIndex].id === id) { closeGlobalAudio(); currentWaveIndex = -1; }
                renderWavesGrid();
            } catch(e) { console.error("Error deleting wave", e); }
        }

        function playGlobalWave(index) {
            if (index < 0 || index >= allLoadedWaves.length) return;
            const wave = allLoadedWaves[index];
            const audioEl = document.getElementById('globalWaveAudio');
            const playerContainer = document.getElementById('globalAudioPlayerContainer');
            
            if (currentWaveIndex === index && !audioEl.paused) { toggleGlobalAudio(); return; }
            
            currentWaveIndex = index;
            document.getElementById('playerTitle').textContent = wave.title;
            document.getElementById('playerCover').src = optimizeMediaUrl(wave.cover_url, false, 150);
            
            audioEl.src = wave.audio_url;
            const playPromise = audioEl.play();
            if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
            
            playerContainer.classList.remove('translate-y-[200%]');
            playerContainer.classList.add('translate-y-0');
            renderWavesGrid(); // Update play/pause icon in grid
        }

        function toggleGlobalAudio() {
            const audioEl = document.getElementById('globalWaveAudio');
            if (!audioEl.src) return;
            if (audioEl.paused) {
                const playPromise = audioEl.play();
                if (playPromise !== undefined) { playPromise.catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') console.error(e); }); }
            } else { audioEl.pause(); }
            renderWavesGrid();
        }

        function nextWave() { if (currentWaveIndex < allLoadedWaves.length - 1) playGlobalWave(currentWaveIndex + 1); else playGlobalWave(0); }
        function prevWave() { if (currentWaveIndex > 0) playGlobalWave(currentWaveIndex - 1); else playGlobalWave(allLoadedWaves.length - 1); }
        function changeWaveVolume(val) { document.getElementById('globalWaveAudio').volume = val; }

        function toggleMinimizePlayer() {
            isPlayerMinimized = !isPlayerMinimized;
            const container = document.getElementById('globalAudioPlayerContainer');
            const inner = document.getElementById('playerInnerContent');
            const icon = document.getElementById('playerMinimizeIcon');
            
            if (isPlayerMinimized) {
                inner.classList.replace('opacity-100', 'opacity-0');
                setTimeout(() => { inner.classList.add('hidden'); container.style.width = '66px'; container.style.maxWidth = '66px'; }, 300);
                icon.setAttribute('d', 'M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4');
            } else {
                container.style.width = ''; container.style.maxWidth = '480px'; inner.classList.remove('hidden');
                setTimeout(() => { inner.classList.replace('opacity-0', 'opacity-100'); }, 10);
                icon.setAttribute('d', 'M15 19l-7-7 7-7');
            }
        }

        function closeGlobalAudio() {
            const playerContainer = document.getElementById('globalAudioPlayerContainer');
            const audioEl = document.getElementById('globalWaveAudio');
            playerContainer.classList.remove('translate-y-0');
            playerContainer.classList.add('translate-y-[200%]');
            audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load();
            currentWaveIndex = -1; renderWavesGrid();
        }

        function updateGlobalAudioProgress() {
            const audioEl = document.getElementById('globalWaveAudio');
            const progressEl = document.getElementById('playerProgress');
            if (audioEl.duration) progressEl.style.width = `${(audioEl.currentTime / audioEl.duration) * 100}%`;
            else progressEl.style.width = '0%';
        }

        function seekGlobalAudio(e) {
            const audioEl = document.getElementById('globalWaveAudio');
            if (!audioEl.duration) return;
            audioEl.currentTime = (e.offsetX / e.currentTarget.clientWidth) * audioEl.duration;
        }

        // ==========================================
        // HERO SECTION
        // ==========================================

        let heroMode = 'views'; // 'views' | 'rating' | 'newest'
        let heroClips = [];

        // Featured clips are only shown in the unfiltered OnlyClips view.
        // Keep this independent of the selected hero sorting mode.
        function syncClipsHeroForFilters() {
            const hasTag = !!currentClipTagFilter;
            const hasCategory = !!currentCategoryFilter;
            const hasModel = currentModelClipFilter != null;
            const hasPlaylist = !!currentPlaylistFilter;
            const hasWebsite = !!currentClipSiteFilter;
            setHeroVisible(!(hasTag || hasCategory || hasModel || hasPlaylist || hasWebsite));
        }

        function setHeroVisible(visible) {
            const section = document.getElementById('clipsHeroSection');
            if (!section) return;
            section.style.display = visible ? '' : 'none';
        }

        async function fetchHeroClips() {
            const heroDesktop = document.getElementById('heroGridDesktop');
            const heroMobile  = document.getElementById('heroCarouselMobile');
            if (!heroDesktop) return;

            // Show skeletons while loading
            heroDesktop.classList.remove('hidden');
            heroDesktop.innerHTML = `
                <div class="min-h-0 overflow-hidden h-full hero-skeleton"></div>
                <div class="flex flex-col gap-3 h-full min-h-0 overflow-hidden">
                    <div class="hero-skeleton flex-1 min-h-0"></div>
                    <div class="hero-skeleton flex-1 min-h-0"></div>
                </div>`;
            heroMobile.innerHTML = `
                <div class="hero-mobile-item overflow-hidden hero-skeleton"></div>
                <div class="hero-mobile-item overflow-hidden hero-skeleton"></div>
                <div class="hero-mobile-item overflow-hidden hero-skeleton"></div>`;

            try {
                let query = supabaseClient
                    .from('studiohub_global_clips')
                    .select('*, cards:studiohub_models(id, title, main_image_url, tags, rating_hotness)');

                if (heroMode === 'views') {
                    query = query.order('views', { ascending: false });
                } else if (heroMode === 'newest') {
                    query = query.order('created_at', { ascending: false });
                } else {
                    // rating – we'll sort client-side after join
                    query = query.order('created_at', { ascending: false });
                }
                query = query.limit(heroMode === 'rating' ? 60 : 4);

                const { data, error } = await query;
                if (error) throw error;

                let clips = data || [];

                if (heroMode === 'rating') {
                    // Sort by model rating descending
                    clips.sort((a, b) => {
                        const rA = a.cards ? (a.cards.rating_hotness || 0) : 0;
                        const rB = b.cards ? (b.cards.rating_hotness || 0) : 0;
                        return rB - rA;
                    });
                    clips = clips.slice(0, 4);
                }

                heroClips = clips;
                renderHeroSection();

            } catch (e) {
                console.error('Hero fetch error', e);
                heroDesktop.innerHTML = '';
                heroMobile.innerHTML = '';
            }
        }

        function setHeroMode(mode) {
            heroMode = mode;
            // Update tab styles
            document.querySelectorAll('.hero-tab-btn').forEach(btn => {
                const isActive = btn.dataset.heroTab === mode;
                btn.className = `hero-tab-btn px-3 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                    isActive
                        ? 'bg-[#111] dark:bg-[#7fe826] text-white dark:text-[#111] shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`;
            });
            fetchHeroClips();
        }

        function getHeroAvatarUrl(clip) {
            if (clip.card_id) {
                const fullCard = allLoadedCards.find(c => c.id === clip.card_id);
                if (fullCard && fullCard.related_images_with_tags) {
                    const av = fullCard.related_images_with_tags.find(a =>
                        (typeof a === 'object' ? (a.tags || '') : '').toLowerCase().includes('avatar')
                    );
                    if (av) return optimizeMediaUrl(av.url || av.image_url || av.src || av, false, 100);
                }
            }
            return clip.cards ? optimizeMediaUrl(clip.cards.main_image_url, false, 100) : '';
        }

        function buildHeroStars(rating) {
            const filled = Math.round((rating / 100) * 5);
            let html = '<div class="hero-stars">';
            for (let i = 0; i < 5; i++) {
                html += `<div class="hero-star${i < filled ? ' filled' : ''}"></div>`;
            }
            html += '</div>';
            return html;
        }

        function fmtViews(v) {
            if (!v) return '0';
            if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
            if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
            return String(v);
        }

        function heroCardHtml(clip, isLarge) {
            const modelName  = clip.cards ? clip.cards.title : 'Unknown';
            const avatarUrl  = getHeroAvatarUrl(clip);
            const rating     = clip.cards ? (clip.cards.rating_hotness || 0) : 0;
            const videoUrl   = optimizeMediaUrl(clip.url, true);
            const badgeLabel = heroMode === 'views' ? '🔥 Trending'
                             : heroMode === 'rating' ? '⭐ Top Rated'
                             : '✨ New';

            const largeMeta = `
                <div class="hero-badge">${badgeLabel}</div>
                <div class="hero-title-large mb-2">${clip.title}</div>
                <div class="flex items-center gap-3 flex-wrap">
                    <div class="flex items-center gap-1.5">
                        <img src="${avatarUrl}" class="w-5 h-5 rounded-full object-cover border border-white/20 flex-shrink-0"
                             onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2212%22 fill=%22%23475569%22/></svg>'">
                        <span class="text-xs font-semibold text-white/80 truncate max-w-[120px]">${modelName}</span>
                    </div>
                    <span class="hero-dot">•</span>
                    <span class="hero-stat">
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                        ${fmtViews(clip.views)}
                    </span>
                    <span class="hero-dot">•</span>
                    ${buildHeroStars(rating)}
                    <span class="hero-dot">•</span>
                    <span class="hero-stat">${clip.duration || '0:00'}</span>
                </div>`;

            const smallMeta = `
                <div class="hero-title-small mb-1.5">${clip.title}</div>
                <div class="flex items-center gap-2">
                    <img src="${avatarUrl}" class="w-4 h-4 rounded-full object-cover border border-white/20 flex-shrink-0"
                         onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2212%22 fill=%22%23475569%22/></svg>'">
                    <span class="text-[10.5px] font-semibold text-white/75 truncate">${modelName}</span>
                    <span class="hero-dot">•</span>
                    <span class="hero-stat">
                        <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                        ${fmtViews(clip.views)}
                    </span>
                </div>
                <div class="flex items-center gap-2 mt-1">
                    ${buildHeroStars(rating)}
                    <span class="hero-dot">•</span>
                    <span class="hero-stat text-[10px]">${clip.duration || '0:00'}</span>
                </div>`;

            const playSize = isLarge ? 'w-8 h-8' : 'w-5 h-5 ml-0.5';
            const padMeta  = isLarge ? 'p-4 pt-10' : 'p-3 pt-8';
            const shellClass = isLarge ? 'hero-shell hero-shell-large' : 'hero-shell';

            // hero-shell is the ONLY layout-participating element — it fills its grid cell.
            // hero-card sits absolute inside it so the video can never resize the shell.
            return `
                <div class="${shellClass}" onclick="openYTPlayer(${clip.id})">
                    <div class="hero-card ${isLarge ? 'hero-card-large' : ''}">
                        <video src="${videoUrl}" muted loop playsinline preload="metadata"
                               onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)"></video>
                        <div class="hero-overlay"></div>
                        <div class="absolute top-3 right-3 bg-black/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm">${clip.duration || '0:00'}</div>
                        <div class="hero-play-btn">
                            <svg class="${playSize}" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                        </div>
                        <div class="hero-meta ${padMeta}">
                            ${isLarge ? largeMeta : smallMeta}
                        </div>
                    </div>
                </div>`; 
        }

        function renderHeroSection() {
            const heroDesktop = document.getElementById('heroGridDesktop');
            const heroMobile  = document.getElementById('heroCarouselMobile');
            if (!heroDesktop || heroClips.length === 0) return;

            const [main, ...secondary] = heroClips;
            const secondaryCapped = secondary.slice(0, 3);

            // Each wrapper div is the explicit size-owner; hero-shell fills it completely.
            // min-h-0 + overflow:hidden prevent any child from escaping the grid track.
            let rightColHtml = '';
            secondaryCapped.forEach(clip => {
                rightColHtml += `<div class="flex-1 min-h-0 overflow-hidden">${heroCardHtml(clip, false)}</div>`;
            });

            heroDesktop.classList.remove('hidden');
            heroDesktop.innerHTML = `
                <div class="min-h-0 overflow-hidden h-full">${heroCardHtml(main, true)}</div>
                <div class="flex flex-col gap-3 min-h-0 overflow-hidden h-full">${rightColHtml}</div>`;

            // Mobile carousel — each item has a fixed height set via .hero-mobile-item
            heroMobile.innerHTML = heroClips.map(clip => `
                <div class="hero-mobile-item snap-start overflow-hidden">${heroCardHtml(clip, false)}</div>
            `).join('');
        }

