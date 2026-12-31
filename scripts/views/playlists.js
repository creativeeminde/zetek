        // ==========================================
        // PLAYLISTS FEATURE
        // ==========================================

        let allPlaylists = [];
        let currentPlaylistFilter = null; // null = show all clips (no playlist filter)

        // ---- Smart (Auto-Generated) Playlists ----
        // These use string IDs prefixed with 'smart:' so they never collide with DB integer IDs
        const SMART_PLAYLISTS = [
            {
                id: 'smart:highest_rated',
                name: 'Highest Rated Models',
                description: 'Clips from your top-rated models',
                icon: '⭐',
                color: '#f59e0b'
            },
            {
                id: 'smart:top_watched',
                name: 'Top Watched Clips',
                description: 'Your most-viewed clips',
                icon: '🔥',
                color: '#ef4444'
            },
            {
                id: 'smart:content_queen',
                name: 'Content Queen',
                description: 'Models with the most clips',
                icon: '👑',
                color: '#8b5cf6'
            }
        ];

        // ---- Fetch playlists from Supabase ----
        async function fetchPlaylists() {
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_playlists')
                    .select('*')
                    .order('created_at', { ascending: false });
                if (data) {
                    allPlaylists = data;
                    renderPlaylistsSidebar();
                } else {
                    renderPlaylistsSidebar();
                }
            } catch(e) {
                console.error('Playlists table likely missing. Run the SQL setup.', e);
                renderPlaylistsSidebar();
            }
        }

        // ---- Render playlists in the sidebar ----
        function renderPlaylistsSidebar() {
            const nav = document.getElementById('playlistsSidebarNav');
            if (!nav) return;

            let html = `<button onclick="filterByPlaylist(null)" class="w-full text-left px-4 py-2.5 rounded-xl font-medium text-sm transition-colors ${!currentPlaylistFilter ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'}">All Clips</button>`;

            // ---- Smart (Auto) Playlists ----
            html += `<div class="px-3 pt-3 pb-1"><span class="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">Auto-Generated</span></div>`;
            SMART_PLAYLISTS.forEach(spl => {
                const isActive = currentPlaylistFilter === spl.id;
                html += `
                    <div class="flex items-center gap-2 w-full rounded-xl transition-colors ${isActive ? 'bg-slate-100 dark:bg-slate-700' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}">
                        <button onclick="filterByPlaylist('${spl.id}')" class="flex items-center gap-2.5 flex-1 text-left px-3 py-2.5 min-w-0">
                            <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-base" style="background:${spl.color}22;">${spl.icon}</div>
                            <span class="text-sm font-medium truncate ${isActive ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}">${spl.name}</span>
                            <span class="ml-auto flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white" style="background:${spl.color};">AUTO</span>
                        </button>
                    </div>`;
            });

            // ---- Manual Playlists ----
            if (allPlaylists.length > 0) {
                html += `<div class="px-3 pt-3 pb-1"><span class="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">My Playlists</span></div>`;
                allPlaylists.forEach(pl => {
                    const isActive = currentPlaylistFilter === pl.id;
                    const coverHtml = pl.cover_url
                        ? `<img src="${pl.cover_url}" class="w-7 h-7 rounded-lg object-cover flex-shrink-0">`
                        : `<div class="w-7 h-7 rounded-lg bg-[#7fe826]/20 flex items-center justify-center flex-shrink-0"><svg class="w-3.5 h-3.5 text-[#7fe826]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h10M4 18h10"></path></svg></div>`;

                    html += `
                        <div class="flex items-center gap-2 w-full rounded-xl transition-colors ${isActive ? 'bg-slate-100 dark:bg-slate-700' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'} group">
                            <button onclick="filterByPlaylist(${pl.id})" class="flex items-center gap-2.5 flex-1 text-left px-3 py-2.5 min-w-0">
                                ${coverHtml}
                                <span class="text-sm font-medium truncate ${isActive ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}">${pl.name}</span>
                            </button>
                            <div class="flex items-center gap-1 pr-2 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                <button onclick="event.stopPropagation(); openPlaylistDetailModal(${pl.id})" class="w-6 h-6 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors" title="View Playlist">
                                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                                </button>
                                <button onclick="event.stopPropagation(); openEditPlaylistModal(${pl.id})" class="w-6 h-6 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors" title="Edit Playlist">
                                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                                </button>
                                <button onclick="event.stopPropagation(); deletePlaylist(${pl.id}, this)" class="w-6 h-6 flex items-center justify-center rounded-full hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition-colors" title="Delete Playlist">
                                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                </button>
                            </div>
                        </div>`;
                });
            } else {
                html += `<div class="px-3 pt-3 pb-1"><span class="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">My Playlists</span></div>`;
                html += `<div class="p-4 text-center text-xs text-slate-400 dark:text-slate-500">No playlists yet.<br>Click <strong>+</strong> to create one.</div>`;
            }

            nav.innerHTML = html;
        }

        // ---- Filter clips by playlist ----
        async function filterByPlaylist(playlistId) {
            currentPlaylistFilter = playlistId;
            renderPlaylistsSidebar();

            if (!playlistId) {
                // Clear playlist filter -> show all clips normally + show hero
                setHeroVisible(true);
                fetchYTClips(true);
                return;
            }

            // Hide hero when a specific playlist is selected
            setHeroVisible(false);

            // ---- Handle Smart (Auto-Generated) Playlists ----
            if (typeof playlistId === 'string' && playlistId.startsWith('smart:')) {
                await loadSmartPlaylist(playlistId);
                return;
            }

            // Fetch clips that belong to this manual playlist
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_playlist_clips')
                    .select('clip_id, global_clips:studiohub_global_clips(*)')
                    .eq('playlist_id', playlistId)
                    .order('added_at', { ascending: false });

                const grid = document.getElementById('ytClipsGrid');
                if (!grid) return;

                if (!data || data.length === 0) {
                    grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-400 dark:text-slate-500 font-medium">This playlist is empty.<br><span class="text-xs mt-1 block">Save clips using the <svg class="inline w-3.5 h-3.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path></svg> icon on any clip.</span></div>`;
                    return;
                }

                // Inject into the global clips array temporarily and render
                const playlistClips = data.map(d => d.global_clips).filter(Boolean);
                // Add card data from allLoadedCards
                playlistClips.forEach(clip => {
                    if (!clip.cards && clip.card_id) {
                        clip.cards = allLoadedCards.find(c => c.id === clip.card_id) || null;
                    }
                });

                ytGlobalClips = playlistClips;
                grid.innerHTML = '';
                renderYTClipsGrid(true);
            } catch(e) {
                console.error('Error filtering by playlist', e);
            }
        }

        // ---- Load a smart auto-generated playlist ----
        async function loadSmartPlaylist(playlistId) {
            const grid = document.getElementById('ytClipsGrid');
            if (!grid) return;

            grid.innerHTML = `<div class="col-span-full py-20 flex flex-col items-center justify-center gap-3"><div class="w-8 h-8 border-4 border-slate-200 border-t-[#7fe826] rounded-full animate-spin"></div><span class="text-sm text-slate-400">Building playlist…</span></div>`;

            try {
                if (playlistId === 'smart:top_watched') {
                    // Top Watched: clips sorted by views descending
                    const { data, error } = await supabaseClient
                        .from('studiohub_global_clips')
                        .select('*, cards:studiohub_models(id, title, main_image_url, tags)')
                        .order('views', { ascending: false })
                        .limit(50);
                    if (error) throw error;
                    const clips = (data || []).filter(c => (c.views || 0) > 0);
                    if (clips.length === 0) {
                        grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-400 font-medium">No views tracked yet. Watch some clips first!</div>`;
                        return;
                    }
                    ytGlobalClips = clips;
                    grid.innerHTML = '';
                    renderYTClipsGrid(true);

                } else if (playlistId === 'smart:highest_rated') {
                    // Highest Rated Models: get top 10 cards by avg rating, then fetch their clips
                    const topCards = [...allLoadedCards]
                        .map(c => ({
                            ...c,
                            avgRating: ((c.rating_hotness || 0) + (c.rating_chest || 0) + (c.rating_glutes || 0) + (c.rating_biceps || 0) + (c.rating_shoulders || 0) + (c.skill_bj || 0) + (c.skill_ride || 0) + (c.skill_doggy || 0) + (c.skill_missionary || 0) + (c.skill_revcowgirl || 0)) / 10
                        }))
                        .sort((a, b) => b.avgRating - a.avgRating)
                        .slice(0, 10);

                    if (topCards.length === 0) {
                        grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-400 font-medium">No models found.</div>`;
                        return;
                    }

                    const topCardIds = topCards.map(c => c.id);
                    const { data, error } = await supabaseClient
                        .from('studiohub_global_clips')
                        .select('*, cards:studiohub_models(id, title, main_image_url, tags)')
                        .in('card_id', topCardIds)
                        .order('created_at', { ascending: false })
                        .limit(60);
                    if (error) throw error;

                    if (!data || data.length === 0) {
                        grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-400 font-medium">Your top-rated models don't have any clips yet.</div>`;
                        return;
                    }
                    ytGlobalClips = data;
                    grid.innerHTML = '';
                    renderYTClipsGrid(true);

                } else if (playlistId === 'smart:content_queen') {
                    // Content Queen: model with the most clips
                    // Count clips per card_id from global_clips
                    const { data, error } = await supabaseClient
                        .from('studiohub_global_clips')
                        .select('card_id, cards:studiohub_models(id, title, main_image_url, tags)');
                    if (error) throw error;

                    // Count clips per model
                    const counts = {};
                    (data || []).forEach(clip => {
                        if (clip.card_id) counts[clip.card_id] = (counts[clip.card_id] || 0) + 1;
                    });

                    // Sort by count descending, take top 5 models
                    const topModelIds = Object.entries(counts)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 5)
                        .map(([id]) => parseInt(id));

                    if (topModelIds.length === 0) {
                        grid.innerHTML = `<div class="col-span-full py-20 text-center text-slate-400 font-medium">No clips uploaded yet.</div>`;
                        return;
                    }

                    // Fetch actual clips for top models, ordered so the queen's clips come first
                    const { data: clipData, error: clipError } = await supabaseClient
                        .from('studiohub_global_clips')
                        .select('*, cards:studiohub_models(id, title, main_image_url, tags)')
                        .in('card_id', topModelIds)
                        .order('created_at', { ascending: false })
                        .limit(60);
                    if (clipError) throw clipError;

                    // Re-sort so clips from the model with most clips appear first
                    clipData.sort((a, b) => {
                        const rankA = topModelIds.indexOf(a.card_id);
                        const rankB = topModelIds.indexOf(b.card_id);
                        return rankA - rankB;
                    });

                    ytGlobalClips = clipData;
                    grid.innerHTML = '';
                    renderYTClipsGrid(true);
                }
            } catch(e) {
                console.error('Error loading smart playlist', e);
                grid.innerHTML = `<div class="col-span-full py-20 text-center text-red-400 font-medium">Failed to load playlist. Check console.</div>`;
            }
        }

        // ---- Create / Edit Playlist Modal ----
        function openCreatePlaylistModal() {
            document.getElementById('createPlaylistModalTitle').textContent = 'New Playlist';
            document.getElementById('createPlaylistSubmitBtn').textContent = 'Create Playlist';
            document.getElementById('playlistEditingId').value = '';
            document.getElementById('playlistNameInput').value = '';
            document.getElementById('playlistDescInput').value = '';
            document.getElementById('playlistCoverInput').value = '';
            document.getElementById('createPlaylistModal').classList.add('active');
        }

        function openEditPlaylistModal(id) {
            const pl = allPlaylists.find(p => p.id === id);
            if (!pl) return;
            document.getElementById('createPlaylistModalTitle').textContent = 'Edit Playlist';
            document.getElementById('createPlaylistSubmitBtn').textContent = 'Save Changes';
            document.getElementById('playlistEditingId').value = id;
            document.getElementById('playlistNameInput').value = pl.name || '';
            document.getElementById('playlistDescInput').value = pl.description || '';
            document.getElementById('playlistCoverInput').value = pl.cover_url || '';
            document.getElementById('createPlaylistModal').classList.add('active');
        }

        function closeCreatePlaylistModal() {
            document.getElementById('createPlaylistModal').classList.remove('active');
        }

        document.getElementById('createPlaylistForm').addEventListener('submit', async function(e) {
            e.preventDefault();
            const name = document.getElementById('playlistNameInput').value.trim();
            const description = document.getElementById('playlistDescInput').value.trim();
            const cover_url = document.getElementById('playlistCoverInput').value.trim();
            const editingId = document.getElementById('playlistEditingId').value;
            const btn = document.getElementById('createPlaylistSubmitBtn');

            if (!name) return;
            btn.disabled = true;
            btn.textContent = 'Saving...';

            try {
                if (editingId) {
                    // Update existing
                    const { error } = await supabaseClient
                        .from('studiohub_playlists')
                        .update({ name, description: description || null, cover_url: cover_url || null })
                        .eq('id', editingId);
                    if (!error) {
                        const idx = allPlaylists.findIndex(p => p.id == editingId);
                        if (idx > -1) allPlaylists[idx] = { ...allPlaylists[idx], name, description, cover_url };
                        showSuccessToast('Playlist updated!');
                    }
                } else {
                    // Insert new
                    const { data, error } = await supabaseClient
                        .from('studiohub_playlists')
                        .insert([{ name, description: description || null, cover_url: cover_url || null }])
                        .select()
                        .single();
                    if (!error && data) {
                        allPlaylists.unshift(data);
                        showSuccessToast('Playlist created!');
                    }
                }
                renderPlaylistsSidebar();
                closeCreatePlaylistModal();
            } catch(err) {
                console.error('Error saving playlist', err);
            } finally {
                btn.disabled = false;
                btn.textContent = editingId ? 'Save Changes' : 'Create Playlist';
            }
        });

        // ---- Delete Playlist ----
        let playlistDeleteTimeouts = {};
        async function deletePlaylist(id, btn) {
            if (btn.dataset.confirming === 'true') {
                // Execute deletion
                clearTimeout(playlistDeleteTimeouts[id]);
                try {
                    await supabaseClient.from('studiohub_playlist_clips').delete().eq('playlist_id', id);
                    await supabaseClient.from('studiohub_playlists').delete().eq('id', id);
                    allPlaylists = allPlaylists.filter(p => p.id !== id);
                    if (currentPlaylistFilter === id) {
                        currentPlaylistFilter = null;
                        fetchYTClips(true);
                    }
                    renderPlaylistsSidebar();
                    showSuccessToast('Playlist deleted.');
                } catch(err) { console.error('Error deleting playlist', err); }
            } else {
                // First click: ask for confirmation
                btn.dataset.confirming = 'true';
                btn.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>`;
                btn.classList.add('bg-red-100', 'dark:bg-red-900/30', 'text-red-500');
                playlistDeleteTimeouts[id] = setTimeout(() => {
                    btn.dataset.confirming = 'false';
                    btn.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>`;
                    btn.classList.remove('bg-red-100', 'dark:bg-red-900/30', 'text-red-500');
                }, 3000);
            }
        }

        // ---- View Playlist Detail Modal ----
        async function openPlaylistDetailModal(id) {
            const pl = allPlaylists.find(p => p.id === id);
            if (!pl) return;

            // Fill header
            document.getElementById('playlistDetailName').textContent = pl.name;
            document.getElementById('playlistDetailDesc').textContent = pl.description || '';
            document.getElementById('playlistDetailCount').textContent = 'Loading clips...';

            const cover = document.getElementById('playlistDetailCover');
            const placeholder = document.getElementById('playlistDetailCoverPlaceholder');
            if (pl.cover_url) {
                cover.src = pl.cover_url;
                cover.classList.remove('hidden');
                placeholder.classList.add('hidden');
            } else {
                cover.classList.add('hidden');
                placeholder.classList.remove('hidden');
            }

            document.getElementById('playlistDetailGrid').innerHTML = '';
            document.getElementById('playlistDetailEmpty').classList.add('hidden');
            document.getElementById('playlistDetailModal').classList.add('active');

            // Fetch clips
            try {
                const { data } = await supabaseClient
                    .from('studiohub_playlist_clips')
                    .select('id, clip_id, added_at, global_clips:studiohub_global_clips(id, title, url, duration, card_id, cards:studiohub_models(title, main_image_url))')
                    .eq('playlist_id', id)
                    .order('added_at', { ascending: false });

                if (!data || data.length === 0) {
                    document.getElementById('playlistDetailCount').textContent = '0 clips';
                    document.getElementById('playlistDetailEmpty').classList.remove('hidden');
                    document.getElementById('playlistDetailEmpty').classList.add('flex');
                    return;
                }

                document.getElementById('playlistDetailCount').textContent = `${data.length} clip${data.length !== 1 ? 's' : ''}`;

                const html = data.map(item => {
                    const clip = item.global_clips;
                    if (!clip) return '';
                    const clipUrl = optimizeMediaUrl(clip.url, true);
                    const modelName = clip.cards ? clip.cards.title : '';
                    let avatarUrl = clip.cards ? optimizeMediaUrl(clip.cards.main_image_url, false, 100) : '';
                    const fullCard = allLoadedCards.find(c => c.id === clip.card_id);
                    if (fullCard && fullCard.related_images_with_tags) {
                        const avatarAsset = fullCard.related_images_with_tags.find(a => {
                            const t = typeof a === 'string' ? '' : (a.tags || '');
                            return t.toLowerCase().includes('avatar');
                        });
                        if (avatarAsset) avatarUrl = optimizeMediaUrl(avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset, false, 100);
                    }

                    return `
                        <div class="flex flex-col gap-2 group relative">
                            <div class="relative w-full aspect-video bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm cursor-pointer" onclick="closePlaylistDetailModal(); openYTPlayer(${clip.id})">
                                <video src="${clipUrl}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" muted loop onmouseover="safePlayVideo(this)" onmouseout="safePauseVideo(this)" playsinline preload="metadata"></video>
                                <div class="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">${clip.duration || '0:00'}</div>
                                <button onclick="event.stopPropagation(); removeClipFromPlaylist(${id}, ${item.id}, this)" 
                                    class="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-all backdrop-blur-sm" 
                                    title="Remove from playlist">
                                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                </button>
                            </div>
                            <div class="flex gap-2 items-start px-0.5">
                                ${avatarUrl ? `<img src="${avatarUrl}" class="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 flex-shrink-0 mt-0.5">` : ''}
                                <div class="min-w-0">
                                    <p class="text-xs font-bold text-slate-800 dark:text-white line-clamp-2 leading-tight">${clip.title || 'Untitled'}</p>
                                    ${modelName ? `<p class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">${modelName}</p>` : ''}
                                </div>
                            </div>
                        </div>`;
                }).join('');

                document.getElementById('playlistDetailGrid').innerHTML = html;
            } catch(e) {
                console.error('Error loading playlist clips', e);
            }
        }

        function closePlaylistDetailModal() {
            document.getElementById('playlistDetailModal').classList.remove('active');
        }

        // ---- Remove clip from playlist ----
        async function removeClipFromPlaylist(playlistId, rowId, btn) {
            btn.disabled = true;
            try {
                await supabaseClient.from('studiohub_playlist_clips').delete().eq('id', rowId);
                // Remove the card from the UI
                const card = btn.closest('.flex.flex-col.gap-2');
                if (card) card.remove();

                // Update count
                const countEl = document.getElementById('playlistDetailCount');
                if (countEl) {
                    const match = countEl.textContent.match(/\d+/);
                    if (match) {
                        const newCount = parseInt(match[0]) - 1;
                        countEl.textContent = `${newCount} clip${newCount !== 1 ? 's' : ''}`;
                        if (newCount === 0) {
                            document.getElementById('playlistDetailEmpty').classList.remove('hidden');
                            document.getElementById('playlistDetailEmpty').classList.add('flex');
                        }
                    }
                }
                showSuccessToast('Clip removed from playlist.');
                // Refresh if we're filtering by this playlist
                if (currentPlaylistFilter === playlistId) filterByPlaylist(playlistId);
            } catch(e) {
                console.error('Error removing clip', e);
                btn.disabled = false;
            }
        }

        // ---- Save-to-Playlist Picker Modal ----
        function openSaveToPlaylistModal(clipId) {
            document.getElementById('saveToPlaylistClipId').value = clipId;
            renderSaveToPlaylistList(clipId);
            document.getElementById('saveToPlaylistModal').classList.add('active');
        }

        function closeSaveToPlaylistModal() {
            document.getElementById('saveToPlaylistModal').classList.remove('active');
        }

        async function renderSaveToPlaylistList(clipId) {
            const list = document.getElementById('saveToPlaylistList');
            list.innerHTML = `<div class="p-4 text-center text-sm text-slate-400 animate-pulse">Loading...</div>`;

            // Fetch which playlists already contain this clip
            let savedIds = new Set();
            try {
                const { data } = await supabaseClient
                    .from('studiohub_playlist_clips')
                    .select('playlist_id')
                    .eq('clip_id', clipId);
                if (data) data.forEach(d => savedIds.add(d.playlist_id));
            } catch(e) {}

            if (allPlaylists.length === 0) {
                list.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">No playlists yet. Create one below!</div>`;
                return;
            }

            list.innerHTML = allPlaylists.map(pl => {
                const isSaved = savedIds.has(pl.id);
                const coverHtml = pl.cover_url
                    ? `<img src="${pl.cover_url}" class="w-9 h-9 rounded-xl object-cover flex-shrink-0">`
                    : `<div class="w-9 h-9 rounded-xl bg-[#7fe826]/15 flex items-center justify-center flex-shrink-0"><svg class="w-4 h-4 text-[#7fe826]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h10M4 18h10"></path></svg></div>`;

                return `
                    <button onclick="toggleClipInPlaylist(${pl.id}, ${clipId}, this, ${isSaved})" 
                        class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50 text-left">
                        ${coverHtml}
                        <span class="flex-1 text-sm font-semibold text-slate-800 dark:text-white truncate">${pl.name}</span>
                        <div class="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center transition-all ${isSaved ? 'bg-[#7fe826] text-[#111]' : 'border-2 border-slate-300 dark:border-slate-600'}">
                            ${isSaved ? `<svg class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>` : ''}
                        </div>
                    </button>`;
            }).join('');
        }

        async function toggleClipInPlaylist(playlistId, clipId, btn, isSaved) {
            btn.disabled = true;
            try {
                if (isSaved) {
                    // Remove
                    await supabaseClient
                        .from('studiohub_playlist_clips')
                        .delete()
                        .eq('playlist_id', playlistId)
                        .eq('clip_id', clipId);
                    showSuccessToast('Removed from playlist.');
                } else {
                    // Add — prevent duplicates via upsert-like insert
                    const { error } = await supabaseClient
                        .from('studiohub_playlist_clips')
                        .insert([{ playlist_id: playlistId, clip_id: clipId }]);
                    if (!error) showSuccessToast('Saved to playlist!');
                }
                // Re-render the list to reflect new state
                await renderSaveToPlaylistList(clipId);
                // Refresh playlist view if active
                if (currentPlaylistFilter === playlistId) filterByPlaylist(playlistId);
            } catch(e) {
                console.error('Error toggling clip in playlist', e);
            } finally {
                btn.disabled = false;
            }
        }

        // ---- Hook playlists into init ----
        // Intercept the existing fetchCategories call pattern: fetch playlists when clipsView is shown
        const _origFetchCategories = typeof fetchCategories === 'function' ? fetchCategories : null;
        document.addEventListener('DOMContentLoaded', () => {
            // Fetch playlists on first load of the clips view
            const clipsNavBtn = document.querySelector('[data-target="clipsView"]');
            if (clipsNavBtn) {
                clipsNavBtn.addEventListener('click', () => {
                    if (allPlaylists.length === 0) fetchPlaylists();
                }, { once: true });
            }
            // Also fetch immediately if clips view is already active
            if (document.getElementById('clipsView') && !document.getElementById('clipsView').classList.contains('hidden')) {
                fetchPlaylists();
            }
        });

        // Also call it when clipsView becomes visible via nav
        const _origNavHandler = window.switchToView;
        // Patch: fetch playlists the first time clipsView is activated
        let playlistsLoaded = false;
        document.querySelectorAll('.nav-item[data-target="clipsView"]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!playlistsLoaded) {
                    playlistsLoaded = true;
                    fetchPlaylists();
                }
                // ── FIX: Ensure categories render on mobile ──────────────────
                // If the sidebar nav still shows "Loading categories..." (e.g. the
                // Supabase call completed before the element was in the DOM, or the
                // tab was opened before the first fetch finished), re-fetch.
                setTimeout(() => {
                    const nav = document.getElementById('categorySidebarNav');
                    if (!nav) return;
                    const isStillLoading = nav.innerHTML.includes('Loading categories') || nav.innerHTML.trim() === '';
                    const hasNoButtons = nav.querySelectorAll('button').length === 0;
                    if (isStillLoading || hasNoButtons) {
                        if (typeof fetchCategories === 'function') fetchCategories();
                    }
                    // Also re-init lazy thumbs in case they hadn't observed yet
                    if (typeof initLazyClipThumbs === 'function') initLazyClipThumbs();
                }, 300);
            });
        });

