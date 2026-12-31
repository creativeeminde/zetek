        // ==========================================
        // FEATURE 1: GALLERY HOTNESS RING (injected via generateGalleryCardHTML patch)
        // ==========================================
        // Patch generateGalleryCardHTML to add hotness rings
        (function() {
            const origFn = window.generateGalleryCardHTML || generateGalleryCardHTML;
            const patched = function(cardData) {
                const ratingNum = cardData.rating_hotness ?? 50;
                const ratingBadgeHTML = `<span class="absolute bottom-3 left-3 z-10 bg-[#111]/90 dark:bg-slate-900/90 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-sm">${ratingNum}%</span>`;
                
                // Build hotness ring using conic-gradient
                const ringColor = ratingNum >= 80 ? '#7fe826' : ratingNum >= 60 ? '#a3ff4d' : ratingNum >= 40 ? '#fbbf24' : '#f87171';
                const ringStyle = `conic-gradient(${ringColor} 0% ${ratingNum}%, transparent ${ratingNum}% 100%)`;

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

                return `
                    <div class="gallery-model-card relative w-full cursor-pointer group overflow-hidden bg-slate-100 dark:bg-slate-900 rounded-[1.5rem]" onclick="openModelById(${cardData.id})" title="${cardData.title}">
                        <div class="relative aspect-[10/16] w-full h-full">
                            ${mediaHTML}
                            ${ratingBadgeHTML}
                            <div class="gallery-hotness-ring" style="--ring-gradient: ${ringStyle};"></div>
                        </div>
                    </div>
                `;
            };
            // Override the global function
            window.generateGalleryCardHTML = patched;
        })();

        // ==========================================
        // FEATURE 2: RECENTLY VISITED MODELS
        // ==========================================
        const RECENTLY_VISITED_KEY = 'studiohub_recently_visited';
        const MAX_RECENTLY_VISITED = 8;

        function getRecentlyVisited() {
            try { return JSON.parse(localStorage.getItem(RECENTLY_VISITED_KEY) || '[]'); }
            catch(e) { return []; }
        }

        function addToRecentlyVisited(modelId) {
            try {
                let list = getRecentlyVisited();
                list = list.filter(id => id !== modelId);
                list.unshift(modelId);
                if (list.length > MAX_RECENTLY_VISITED) list = list.slice(0, MAX_RECENTLY_VISITED);
                localStorage.setItem(RECENTLY_VISITED_KEY, JSON.stringify(list));
            } catch(e) {}
        }

        function renderRecentlyVisitedRow() {
            const section = document.getElementById('recentlyVisitedSection');
            const row = document.getElementById('recentlyVisitedRow');
            if (!section || !row) return;
            const visited = getRecentlyVisited().map(id => allLoadedCards.find(c => c.id === id)).filter(Boolean);
            if (visited.length === 0) { section.classList.add('hidden'); return; }
            section.classList.remove('hidden');
            const isDark = document.documentElement.classList.contains('dark');
            const bgColor = isDark ? '#0f172a' : '#f1f5f0';
            row.innerHTML = visited.map(card => {
                const rating = card.rating_hotness ?? 50;
                const avatarAsset = (card.related_images_with_tags || []).find(a => (a.tags||'').toLowerCase().includes('avatar'));
                let avatarUrl = avatarAsset ? optimizeMediaUrl(avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset, false, 100) : optimizeMediaUrl(card.main_image_url, false, 100);
                return `
                    <div class="recently-visited-card" onclick="openModelById(${card.id})" title="${card.title}">
                        <div class="recently-visited-ring" style="background: conic-gradient(#7fe826 0% ${rating}%, #e2e8f0 ${rating}% 100%);">
                            <div class="rv-inner" style="--bg-color:${bgColor}; border-color:${bgColor}">
                                <img src="${avatarUrl}" alt="${card.title}" loading="lazy">
                            </div>
                        </div>
                        <span class="recently-visited-name">${card.title}</span>
                    </div>
                `;
            }).join('');
        }

        function clearRecentlyVisited() {
            try { localStorage.removeItem(RECENTLY_VISITED_KEY); }
            catch(e) {}
            renderRecentlyVisitedRow();
        }

        // Patch openModelById to track recently visited
        (function() {
            const origOpenModelById = window.openModelById || openModelById;
            window.openModelById = function(id) {
                addToRecentlyVisited(id);
                origOpenModelById(id);
                // Re-render recently visited row if gallery is visible
                renderRecentlyVisitedRow();
            };
        })();

        // ==========================================
        // FEATURE 5: AUTO-TAGGING SUGGESTIONS
        // ==========================================
        function suggestTagsFromUrl(url) {
            if (!url) return [];
            const lower = url.toLowerCase();
            const suggestions = [];
            const urlPatterns = [
                { patterns: ['face', 'facial', 'head'], tag: 'Face' },
                { patterns: ['ass', 'butt', 'glute', 'booty', 'bum'], tag: 'Ass' },
                { patterns: ['tit', 'breast', 'boob', 'chest', 'topless'], tag: 'Tits' },
                { patterns: ['pussy', 'puss', 'vagina'], tag: 'Pussy Close Up' },
                { patterns: ['nude', 'naked', 'full_nude', 'fullnude'], tag: 'Full Nude' },
                { patterns: ['.mp4', '.webm', '.mov', 'clip', 'video', 'vid'], tag: 'Clip' },
                { patterns: ['avatar', 'profile', 'pfp', 'headshot'], tag: 'Avatar' },
                { patterns: ['bj', 'blowjob', 'oral'], tag: 'BJ' },
                { patterns: ['cowgirl', 'riding', 'ride'], tag: 'Cowgirl' },
                { patterns: ['doggy', 'doggystyle'], tag: 'Doggy' },
            ];
            urlPatterns.forEach(({ patterns, tag }) => {
                if (patterns.some(p => lower.includes(p))) suggestions.push(tag);
            });
            return [...new Set(suggestions)];
        }

        // Hook into media URL input to auto-suggest tags
        document.addEventListener('DOMContentLoaded', () => {
            const mediaUrlInput = document.getElementById('mediaUrlInput');
            if (mediaUrlInput) {
                mediaUrlInput.addEventListener('blur', () => {
                    // Use the first URL for auto-tag suggestions
                    const raw = mediaUrlInput.value;
                    const firstUrl = raw.split(',')[0].trim();
                    const suggestions = suggestTagsFromUrl(firstUrl);
                    suggestions.forEach(tag => { newMediaSelectedTags.add(tag); });
                    if (suggestions.length > 0) renderNewMediaTags();
                });
            }
        });

        // ==========================================
        // FEATURE 4: SIMILAR MODELS PANEL
        // ==========================================
        function renderSimilarModels(currentModel) {
            const panel = document.getElementById('similarModelsPanel');
            const grid = document.getElementById('similarModelsGrid');
            const countEl = document.getElementById('similarModelsCount');
            const titleEl = document.getElementById('similarModelsTitle');
            if (!panel || !grid || !currentModel) return;

            // Set dynamic "Because you viewed X" title
            if (titleEl) titleEl.textContent = currentModel.title || 'this model';

            const currentClassTags = (currentModel.class_tags || '').split(',').map(t => t.trim()).filter(t => t);
            const currentAmazingTags = (currentModel.amazing_at_tags || '').split(',').map(t => t.trim()).filter(t => t);
            const currentTags = [...currentClassTags, ...currentAmazingTags];

            if (currentTags.length === 0) { panel.classList.add('hidden'); return; }

            const similar = allLoadedCards
                .filter(c => c.id !== currentModel.id)
                .map(c => {
                    const cTags = [
                        ...(c.class_tags || '').split(',').map(t => t.trim()).filter(t => t),
                        ...(c.amazing_at_tags || '').split(',').map(t => t.trim()).filter(t => t),
                    ];
                    // Score: class_tag matches worth 2pts, amazing_at matches worth 1pt — incentivises body-type overlap
                    let score = 0;
                    const matchTags = [];
                    for (const t of currentTags) {
                        if (cTags.includes(t)) {
                            score += currentClassTags.includes(t) ? 2 : 1;
                            matchTags.push(t);
                        }
                    }
                    return { card: c, score, matchCount: matchTags.length, matchTags };
                })
                .filter(x => x.matchCount >= 2)
                .sort((a, b) => b.score - a.score || b.matchCount - a.matchCount)
                .slice(0, 6);

            if (similar.length === 0) { panel.classList.add('hidden'); return; }
            panel.classList.remove('hidden');
            if (countEl) countEl.textContent = `${similar.length} similar`;

            grid.innerHTML = similar.map(({ card, matchCount, matchTags }) => {
                const avatarAsset = (card.related_images_with_tags || []).find(a => (a.tags||'').toLowerCase().includes('avatar'));
                const avatarUrl = avatarAsset
                    ? optimizeMediaUrl(avatarAsset.url || avatarAsset.image_url || avatarAsset.src || avatarAsset, false, 80)
                    : optimizeMediaUrl(card.main_image_url, false, 80);
                const rating = card.rating_hotness ?? 50;
                // Colour gradient: ≥4 = lime, 3 = amber, 2 = rose
                const scoreColor = matchCount >= 4 ? '#7fe826' : matchCount === 3 ? '#f59e0b' : '#f43f5e';
                // Tag chips — max 4 shown
                const chipHtml = matchTags.slice(0, 4).map(tag =>
                    `<span style="background:${scoreColor}18;color:${scoreColor};border:1px solid ${scoreColor}44"
                           class="inline-block text-[9px] font-semibold px-1.5 py-px rounded-full leading-tight whitespace-nowrap">${tag}</span>`
                ).join('');
                return `
                    <div class="similar-model-card group cursor-pointer" onclick="openModelById(${card.id})"
                         style="display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border-radius:12px;
                                transition:background 0.15s;background:transparent;"
                         onmouseenter="this.style.background='rgba(127,232,38,0.06)'"
                         onmouseleave="this.style.background='transparent'">
                        <div class="relative flex-shrink-0" style="width:44px;height:44px;">
                            <div class="absolute inset-0 rounded-full" style="background:conic-gradient(${scoreColor} 0% ${rating}%,#e2e8f030 ${rating}% 100%);"></div>
                            <div class="absolute inset-[2.5px] rounded-full overflow-hidden">
                                <img src="${avatarUrl}" class="w-full h-full object-cover" loading="lazy">
                            </div>
                        </div>
                        <div class="flex-1 min-w-0 pt-0.5">
                            <p class="text-sm font-bold text-slate-900 dark:text-white truncate leading-tight mb-1.5">${card.title}</p>
                            <div class="flex flex-wrap gap-1">${chipHtml}</div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // Patch openCloseUpPage to call renderSimilarModels after data is set
        (function() {
            const origOpenCloseUp = window.openCloseUpPage;
            if (origOpenCloseUp) {
                window.openCloseUpPage = async function(cardData) {
                    await origOpenCloseUp(cardData);
                    renderSimilarModels(cardData);
                    addToRecentlyVisited(cardData.id);
                };
            }
        })();

        // ==========================================
        // FEATURE 6: SNAP-TO-GRID + TIDY CANVAS
        // ==========================================
        let snapGridEnabled = false;
        const SNAP_SIZE = 20;

        function toggleSnapGrid() {
            snapGridEnabled = !snapGridEnabled;
            const toggle = document.getElementById('snapGridToggle');
            const thumb = document.getElementById('snapGridThumb');
            if (snapGridEnabled) {
                toggle.classList.add('bg-[#7fe826]');
                toggle.classList.remove('bg-slate-300', 'dark:bg-slate-600');
                if (thumb) thumb.style.transform = 'translateX(12px)';
            } else {
                toggle.classList.remove('bg-[#7fe826]');
                toggle.classList.add('bg-slate-300', 'dark:bg-slate-600');
                if (thumb) thumb.style.transform = 'translateX(0)';
            }
        }

        function snapToGrid(val) {
            if (!snapGridEnabled) return val;
            return Math.round(val / SNAP_SIZE) * SNAP_SIZE;
        }

        async function tidyInfiniteCanvas() {
            if (infiniteItems.length === 0) return;

            // ── Pie-slice radial layout ─────────────────────────────────
            // Strategy: each tag group owns a wedge of the circle.
            // Items are placed in a rectangular grid that is ROTATED to face
            // outward along the wedge's centre-angle, then translated to sit
            // on the ring — so every item is fully separated and visible.

            const ITEM_W  = INF_ITEM_WIDTH;
            const ITEM_H  = INF_ITEM_HEIGHT;
            const GAP_X   = 28;   // horizontal gap between items inside a slice
            const GAP_Y   = 24;   // vertical gap between rows inside a slice
            const CELL_W  = ITEM_W + GAP_X;
            const CELL_H  = ITEM_H + GAP_Y;
            const RING_GAP = 80;  // gap between the inner edge of the slice and canvas centre

            // 1. Group by first tag
            const tagGroups = new Map();
            const NO_TAG = '__none__';
            infiniteItems.forEach(item => {
                const firstTag = (item.tags || '').split(',').map(t => t.trim()).filter(Boolean)[0] || NO_TAG;
                if (!tagGroups.has(firstTag)) tagGroups.set(firstTag, []);
                tagGroups.get(firstTag).push(item);
            });

            const groups  = [...tagGroups.entries()];
            const numGroups = groups.length;
            const updates = [];

            // 2. Figure out the largest group so we can size the ring uniformly
            const maxItems = Math.max(...groups.map(([, items]) => items.length));

            // Each group gets a grid: COLS columns, rows as needed.
            // We want each slice's grid width ≤ arc width at the ring radius.
            // Simple approach: fix COLS, compute ring radius so slices don't overlap.
            const COLS = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(maxItems))));
            const ROWS  = (tag, items) => Math.ceil(items.length / COLS);

            // Slice angular width — equal for every group
            const sliceAngle = (Math.PI * 2) / numGroups;

            // The arc width at a given radius r is r * sliceAngle.
            // We need it ≥ COLS * CELL_W so items fit side-by-side.
            // r ≥ (COLS * CELL_W) / sliceAngle
            const minRingR  = numGroups <= 1 ? 0 : Math.ceil((COLS * CELL_W) / sliceAngle) + RING_GAP;
            const RING_R    = Math.max(minRingR, 400);

            groups.forEach(([tag, items], groupIdx) => {
                // Centre angle of this slice — 12 o'clock = -π/2, clockwise
                const centreAngle = (groupIdx / numGroups) * Math.PI * 2 - Math.PI / 2;

                const cols = Math.min(COLS, items.length);
                const rows = Math.ceil(items.length / cols);

                // Grid dimensions (unrotated)
                const gridW = cols * CELL_W - GAP_X;
                const gridH = rows * CELL_H - GAP_Y;

                items.forEach((item, idx) => {
                    const col = idx % cols;
                    const row = Math.floor(idx / cols);

                    // Local coords: centred on the grid's centre
                    const lx = col * CELL_W - gridW / 2 + ITEM_W / 2;
                    const ly = row * CELL_H - gridH / 2 + ITEM_H / 2;

                    // Rotate local coords by centreAngle so the grid faces outward
                    const cos = Math.cos(centreAngle);
                    const sin = Math.sin(centreAngle);

                    // The "outward" direction from centre; items sit at RING_R + halfway into grid depth
                    const outwardOffset = RING_R + gridH / 2;

                    // In the rotated frame: x → tangential, y → radial (outward)
                    // Unrotated local: x = lx (tangential), y = ly (radial, 0 = centre of grid)
                    // Translate so grid centre is at outwardOffset along the spoke
                    const wx = cos * outwardOffset - sin * 0 + cos * 0 - sin * lx + sin * (RING_R + gridH / 2) * 0;
                    // Proper rotation: rotate point (lx, outwardOffset + ly_offset) around origin
                    // where ly_offset goes from -gridH/2 to +gridH/2
                    const radialPos  = outwardOffset + (ly - gridH / 2); // distance from centre
                    // Wait — simpler: think of each item in polar-ish coords
                    // tangential = lx  (perpendicular to spoke)
                    // radial     = RING_R + row * CELL_H  (along spoke, rows go outward)
                    const tang   = lx;                        // tangential offset from spoke
                    const rad    = RING_R + row * CELL_H;    // radial distance from origin

                    // Rotate (tang, rad) by centreAngle
                    // x_world =  tang * cos(centreAngle + π/2) + rad * cos(centreAngle)
                    //          = -tang * sin(centreAngle)       + rad * cos(centreAngle)
                    // y_world =  tang * sin(centreAngle + π/2) + rad * sin(centreAngle)
                    //          =  tang * cos(centreAngle)       + rad * sin(centreAngle)
                    const wx2 = -tang * sin + rad * cos;
                    const wy2 =  tang * cos + rad * sin;

                    // Offset so the item rectangle is centred on that world point
                    item.x = wx2 - ITEM_W / 2;
                    item.y = wy2 - ITEM_H / 2;

                    updates.push(
                        supabaseClient.from('studiohub_infinite_canvas')
                            .update({ x: item.x, y: item.y })
                            .eq('id', item.id)
                    );
                });
            });

            // 3. Clear and re-render
            for (let [id, el] of activeVisibleItems.entries()) {
                if (el && el.parentNode) el.parentNode.removeChild(el);
            }
            activeVisibleItems.clear();

            // 4. Fit the whole layout on screen
            const maxRows   = Math.max(...groups.map(([, items]) => Math.ceil(items.length / COLS)));
            const outerR    = RING_R + maxRows * CELL_H + Math.max(ITEM_W, ITEM_H);
            const diameter  = outerR * 2;
            const fitScale  = Math.min(
                (window.innerWidth  * 0.88) / diameter,
                (window.innerHeight * 0.88) / diameter,
                0.45
            );
            infScale = Math.max(fitScale, 0.06);
            infX     = window.innerWidth  / 2;
            infY     = window.innerHeight / 2;

            renderInfiniteCanvas();
            _drawTidyLabels(groups, RING_R);

            showSuccessToast('Dial view activated ✦');
            await Promise.allSettled(updates);
        }

        // Draw floating tag labels at clock positions after Tidy
        function _drawTidyLabels(groups, ringR) {
            document.querySelectorAll('.tidy-dial-label').forEach(el => el.remove());
            const workspace = document.getElementById('infiniteWorkspace');
            if (!workspace) return;

            const numGroups = groups.length;
            const LABEL_R   = Math.max(ringR * 0.55, ringR - 160); // inside the ring

            // Spoke + arc SVG (drawn very large so it covers all items)
            const SVG_R = ringR * 3;
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.classList.add('tidy-dial-label');
            svg.style.cssText = `position:absolute;left:${-SVG_R}px;top:${-SVG_R}px;pointer-events:none;overflow:visible;z-index:0;`;
            svg.setAttribute('width',  SVG_R * 2);
            svg.setAttribute('height', SVG_R * 2);
            const cx = SVG_R, cy = SVG_R;

            // Inner guide circle at ring radius
            const guideCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            guideCircle.setAttribute('cx', cx); guideCircle.setAttribute('cy', cy);
            guideCircle.setAttribute('r',  ringR);
            guideCircle.setAttribute('fill', 'none');
            guideCircle.setAttribute('stroke', 'rgba(127,232,38,0.15)');
            guideCircle.setAttribute('stroke-width', '1.5');
            guideCircle.setAttribute('stroke-dasharray', '8 10');
            svg.appendChild(guideCircle);

            // Spoke dividers between slices
            groups.forEach(([, ], groupIdx) => {
                // Spoke at the BOUNDARY between slices (half a slice before centre angle)
                const boundaryAngle = ((groupIdx - 0.5) / numGroups) * Math.PI * 2 - Math.PI / 2;
                const x2 = cx + Math.cos(boundaryAngle) * SVG_R * 0.95;
                const y2 = cy + Math.sin(boundaryAngle) * SVG_R * 0.95;
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', cx); line.setAttribute('y1', cy);
                line.setAttribute('x2', x2); line.setAttribute('y2', y2);
                line.setAttribute('stroke', 'rgba(127,232,38,0.10)');
                line.setAttribute('stroke-width', '1');
                svg.appendChild(line);
            });

            workspace.appendChild(svg);

            // Label at each group's centre angle, at LABEL_R radius
            groups.forEach(([tag], groupIdx) => {
                if (tag === '__none__') return;
                const angle = (groupIdx / numGroups) * Math.PI * 2 - Math.PI / 2;
                const lx = Math.cos(angle) * LABEL_R;
                const ly = Math.sin(angle) * LABEL_R;

                const label = document.createElement('div');
                label.className = 'tidy-dial-label';
                label.textContent = tag;
                label.style.cssText = `
                    position: absolute;
                    left: ${lx}px;
                    top: ${ly}px;
                    transform: translate(-50%, -50%);
                    background: rgba(17,17,17,0.88);
                    color: #7fe826;
                    font-size: 11px;
                    font-weight: 800;
                    letter-spacing: 0.09em;
                    text-transform: uppercase;
                    padding: 5px 12px;
                    border-radius: 20px;
                    pointer-events: none;
                    white-space: nowrap;
                    border: 1px solid rgba(127,232,38,0.4);
                    box-shadow: 0 0 14px rgba(127,232,38,0.18);
                    z-index: 100;
                `;
                workspace.appendChild(label);
            });
        }

        // Patch item drag to apply snap
        (function() {
            const origMouseMove = window._infMouseMove;
            window.addEventListener('mousemove', (e) => {
                if (isItemDragging && draggedItem && draggedItemEl && snapGridEnabled) {
                    // After base drag logic runs, snap the position
                    requestAnimationFrame(() => {
                        if (draggedItem && snapGridEnabled) {
                            draggedItem.x = snapToGrid(draggedItem.x);
                            draggedItem.y = snapToGrid(draggedItem.y);
                            draggedItemEl.style.left = `${draggedItem.x}px`;
                            draggedItemEl.style.top = `${draggedItem.y}px`;
                        }
                    });
                }
            }, true);
        })();

        // ==========================================
        // FEATURE 7: CLOSE-UP PREV/NEXT NAVIGATION (with slide animation)
        // ==========================================
        let _closeUpSliding = false;

        function navigateCloseUp(direction) {
            if (_closeUpSliding) return; // prevent rapid fire during animation
            if (!currentActiveModelData || allLoadedCards.length === 0) return;

            // Build a peer list that matches the current model's site group:
            //   - site model  → only models with the same site_name
            //   - no-site model → only models with no site_name
            const currentSite = (currentActiveModelData.site_name || '').trim().toLowerCase();
            const peerCards = allLoadedCards.filter(c => {
                const s = (c.site_name || '').trim().toLowerCase();
                return currentSite === '' ? s === '' : s === currentSite;
            });
            if (peerCards.length === 0) return;

            const currentIdx = peerCards.findIndex(c => c.id === currentActiveModelData.id);
            if (currentIdx === -1) return;
            let newIdx = currentIdx + direction;
            if (newIdx < 0) newIdx = peerCards.length - 1;
            if (newIdx >= peerCards.length) newIdx = 0;
            const nextCard = peerCards[newIdx];
            if (!nextCard) return;

            const slider = document.getElementById('closeUpImageSlider');
            const currentImg = document.getElementById('closeUpMainImage');

            // direction: 1 = going forward (next), -1 = going back (prev)
            const outClass    = direction > 0 ? 'slide-out-left'  : 'slide-out-right';
            const inClass     = direction > 0 ? 'slide-in-right'  : 'slide-in-left';

            if (!slider || !currentImg) {
                // Fallback: no animation
                openCloseUpPage(nextCard);
                return;
            }

            _closeUpSliding = true;

            // Clone current image to animate out
            const outgoingImg = currentImg.cloneNode();
            outgoingImg.removeAttribute('id');
            outgoingImg.className = 'w-full h-full object-cover object-center absolute inset-0';
            slider.appendChild(outgoingImg);

            // Animate outgoing image out
            requestAnimationFrame(() => {
                outgoingImg.classList.add(outClass);
            });

            // Prepare incoming image (off-screen, hidden)
            currentImg.style.opacity = '0';
            currentImg.style.transform = direction > 0 ? 'translateX(100%)' : 'translateX(-100%)';
            currentImg.classList.remove('slide-in-right', 'slide-in-left');

            // Load new page data (don't await the full openCloseUpPage — we handle image separately)
            openCloseUpPage(nextCard).then(() => {
                // After data swap, animate the main image in
                requestAnimationFrame(() => {
                    currentImg.style.opacity = '';
                    currentImg.style.transform = '';
                    currentImg.classList.add(inClass);
                });

                // Clean up outgoing image after animation completes
                setTimeout(() => {
                    if (outgoingImg.parentNode) outgoingImg.parentNode.removeChild(outgoingImg);
                    currentImg.classList.remove(inClass);
                    _closeUpSliding = false;
                }, 420);
            }).catch(() => {
                // Clean up on error
                if (outgoingImg.parentNode) outgoingImg.parentNode.removeChild(outgoingImg);
                currentImg.style.opacity = '';
                currentImg.style.transform = '';
                _closeUpSliding = false;
            });
        }

        // ==========================================
        // FEATURE 3: GLOBAL KEYBOARD NAVIGATION
        // ==========================================
        document.addEventListener('keydown', (e) => {
            // Ignore when typing in inputs
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

            const activeView = [...document.querySelectorAll('.view-section')].find(s => !s.classList.contains('hidden') && s.style.display !== 'none');
            const viewId = activeView ? activeView.id : null;

            // ESCAPE: close any open modal
            if (e.key === 'Escape') {
                if (document.getElementById('ytPlayerModal').classList.contains('active')) { closeYTPlayer(); return; }
                if (document.getElementById('lightboxModal').classList.contains('active')) { closeLightbox(); return; }
                if (document.getElementById('tagPickerModal').classList.contains('active')) { closeTagPicker(); return; }
                if (document.getElementById('addModelModal').classList.contains('active')) { closeModelModal(); return; }
                if (document.getElementById('addMediaModal').classList.contains('active')) { closeAddMediaModal(); return; }
                if (document.getElementById('ytUploadModal').classList.contains('active')) { closeYTUploadModal(); return; }
                return;
            }

            // LIGHTBOX keyboard nav
            if (document.getElementById('lightboxModal').classList.contains('active')) {
                if (e.key === 'ArrowLeft') { navigateLightbox(-1); return; }
                if (e.key === 'ArrowRight') { navigateLightbox(1); return; }
                if (e.key === ' ') { e.preventDefault(); togglePlayPause(null); return; }
                return;
            }

            // YT PLAYER keyboard nav
            if (document.getElementById('ytPlayerModal').classList.contains('active')) {
                const vidEl = document.getElementById('ytPlayerVideo');
                if (e.key === ' ') {
                    e.preventDefault();
                    if (vidEl.paused) { vidEl.play().catch(()=>{}); } else { vidEl.pause(); }
                    return;
                }
                if (e.key === 'ArrowLeft') { e.preventDefault(); vidEl.currentTime = Math.max(0, vidEl.currentTime - 10); return; }
                if (e.key === 'ArrowRight') { e.preventDefault(); vidEl.currentTime = Math.min(vidEl.duration || 0, vidEl.currentTime + 10); return; }
                return;
            }

            // RUNWAY arrow navigation
            if (viewId === 'runwayView') {
                if (e.key === 'ArrowLeft') { e.preventDefault(); prevRunway(); return; }
                if (e.key === 'ArrowRight') { e.preventDefault(); nextRunway(); return; }
            }

            // CLOSE-UP arrow navigation
            if (viewId === 'closeUpView') {
                if (e.key === 'ArrowLeft') { e.preventDefault(); navigateCloseUp(-1); return; }
                if (e.key === 'ArrowRight') { e.preventDefault(); navigateCloseUp(1); return; }
            }
        });

        // Init recently visited on load
        document.addEventListener('DOMContentLoaded', () => {
            // Render recently visited after models load — hook into existing flow
            const origApplyFilters = window.applyFilters;
            window.applyFilters = function() {
                origApplyFilters();
                renderRecentlyVisitedRow();
            };
        });

        // ==========================================
        // FEATURE 9: CLIP SERIES (ordered sequences with auto-advance)
        // ==========================================
        // Series are stored in `playlists` table with a `series_mode = true` flag
        // and `playlist_clips` with an `order_index` column.
        // The UI adds a "Series" section in the OnlyClips sidebar.

        let allSeries = [];
        let currentSeriesId = null;
        let currentSeriesClips = [];
        let currentSeriesIndex = -1;
        let seriesAutoAdvanceTimer = null;

        async function fetchSeries() {
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_playlists')
                    .select('*')
                    .eq('series_mode', true)
                    .order('created_at', { ascending: false });
                if (data) {
                    allSeries = data;
                    renderSeriesSidebar();
                }
            } catch(e) {
                // series_mode column might not exist yet — graceful fallback
                console.info('Series: playlists.series_mode column not found. Run the SQL migration to enable Series.', e);
            }
        }

        function renderSeriesSidebar() {
            // Inject a "Series" section into the existing playlists sidebar nav
            const nav = document.getElementById('playlistsSidebarNav');
            if (!nav || allSeries.length === 0) return;

            // Remove old series section if any
            const old = nav.querySelector('#seriesSidebarSection');
            if (old) old.remove();

            const section = document.createElement('div');
            section.id = 'seriesSidebarSection';

            let html = `<div class="px-3 pt-3 pb-1"><span class="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">📽 Series</span></div>`;
            allSeries.forEach(s => {
                const isActive = currentSeriesId === s.id;
                html += `
                    <div class="flex items-center gap-2 w-full rounded-xl transition-colors ${isActive ? 'bg-slate-100 dark:bg-slate-700' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}">
                        <button onclick="loadSeries(${s.id})" class="flex items-center gap-2.5 flex-1 text-left px-3 py-2.5 min-w-0">
                            <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-base" style="background:#7fe82622;">🎬</div>
                            <span class="text-sm font-medium truncate ${isActive ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}">${s.name}</span>
                            <span class="ml-auto flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full text-[#111] bg-[#7fe826]">SERIES</span>
                        </button>
                    </div>`;
            });
            section.innerHTML = html;
            nav.appendChild(section);
        }

        async function loadSeries(seriesId) {
            currentSeriesId = seriesId;
            clearSeriesAutoAdvance();

            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_playlist_clips')
                    .select('clip_id, order_index, global_clips:studiohub_global_clips(*)')
                    .eq('playlist_id', seriesId)
                    .order('order_index', { ascending: true });

                if (error) throw error;

                currentSeriesClips = (data || [])
                    .map(d => d.global_clips)
                    .filter(Boolean);

                if (currentSeriesClips.length === 0) {
                    showSuccessToast('This series has no clips yet.');
                    return;
                }

                // Add card data
                currentSeriesClips.forEach(clip => {
                    if (!clip.cards && clip.card_id) {
                        clip.cards = allLoadedCards.find(c => c.id === clip.card_id) || null;
                    }
                });

                currentSeriesIndex = 0;
                playSeriesClip(0);
                renderSeriesSidebar();
            } catch(e) {
                console.error('Error loading series:', e);
                showSuccessToast('Error loading series. Check SQL migration.');
            }
        }

        function playSeriesClip(index) {
            if (index < 0 || index >= currentSeriesClips.length) return;
            currentSeriesIndex = index;
            const clip = currentSeriesClips[index];

            // Use the existing YT player if available
            const ytUrl = clip.url || clip.youtube_url || clip.video_url || '';
            if (typeof openYTPlayer === 'function' && ytUrl) {
                openYTPlayer(ytUrl, clip);
            } else {
                // Inject into clips grid and show
                ytGlobalClips = currentSeriesClips;
                const grid = document.getElementById('ytClipsGrid');
                if (grid) { grid.innerHTML = ''; renderYTClipsGrid(true); }
            }

            // Show series progress toast
            showSuccessToast(`Series: Scene ${index + 1} of ${currentSeriesClips.length}`);

            // Auto-advance: schedule next clip after estimated duration
            scheduleSeriesAutoAdvance();
        }

        function scheduleSeriesAutoAdvance() {
            clearSeriesAutoAdvance();
            // Auto-advance after 180s (3 min) — a reasonable default; user can also manually advance
            seriesAutoAdvanceTimer = setTimeout(() => {
                const nextIdx = currentSeriesIndex + 1;
                if (nextIdx < currentSeriesClips.length) {
                    playSeriesClip(nextIdx);
                } else {
                    showSuccessToast('Series complete! 🎬');
                    currentSeriesId = null;
                    currentSeriesIndex = -1;
                }
            }, 180000);
        }

        function clearSeriesAutoAdvance() {
            if (seriesAutoAdvanceTimer) {
                clearTimeout(seriesAutoAdvanceTimer);
                seriesAutoAdvanceTimer = null;
            }
        }

        // SQL migration note (shown in console for developer)
        console.info(`[StudioHub Series] To enable Series, run this SQL in your Supabase dashboard:
ALTER TABLE playlists ADD COLUMN IF NOT EXISTS series_mode BOOLEAN DEFAULT false;
ALTER TABLE playlist_clips ADD COLUMN IF NOT EXISTS order_index INTEGER DEFAULT 0;
-- Then set series_mode = true on any playlist to turn it into a series.`);

        // Fetch series alongside playlists
        (function() {
            const origFetchPlaylists = window.fetchPlaylists;
            if (origFetchPlaylists) {
                window.fetchPlaylists = async function() {
                    await origFetchPlaylists();
                    await fetchSeries();
                };
            } else {
                // fallback: fetch on DOMContentLoaded
                document.addEventListener('DOMContentLoaded', fetchSeries);
            }
        })();

        // ==========================================
        // FEATURE 10: CONFETTI ON HIGH HOTNESS RATING
        // ==========================================
        let _lastConfettiRating = -1;
        let _confettiCooldown = false;

        function fireHotnessConfetti(rating) {
            if (_confettiCooldown) return;
            if (rating < 90) { _lastConfettiRating = rating; return; }
            // Only fire if we just crossed the 90 threshold (not on every drag event above 90)
            if (_lastConfettiRating >= 90 && rating >= 90) { _lastConfettiRating = rating; return; }
            _lastConfettiRating = rating;

            _confettiCooldown = true;
            setTimeout(() => { _confettiCooldown = false; }, 2500);

            if (typeof confetti !== 'function') return;

            // Two quick bursts from left and right
            const defaults = { startVelocity: 30, spread: 60, ticks: 60, zIndex: 9999 };
            confetti({ ...defaults, particleCount: 40, origin: { x: 0.25, y: 0.65 }, colors: ['#7fe826','#a3f550','#ffffff','#ffd700'] });
            setTimeout(() => {
                confetti({ ...defaults, particleCount: 40, origin: { x: 0.75, y: 0.65 }, colors: ['#7fe826','#a3f550','#ffffff','#ff6b6b'] });
            }, 150);
        }

        // Patch calculateHotness to trigger confetti
        (function() {
            const origCalcHotness = window.calculateHotness;
            if (origCalcHotness) {
                window.calculateHotness = function() {
                    origCalcHotness();
                    const avg = currentActiveModelData ? (currentActiveModelData.rating_hotness ?? 0) : 0;
                    fireHotnessConfetti(avg);
                };
            }
        })();

