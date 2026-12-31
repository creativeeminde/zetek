        // ==========================================
        // INFINITE CANVAS ENGINE
        // ==========================================
        function hashCode(str) {
            let hash = 0;
            for (let i = 0, len = str.length; i < len; i++) { let chr = str.charCodeAt(i); hash = (hash << 5) - hash + chr; hash |= 0; }
            return hash;
        }

        async function fetchInfiniteItems() {
            try {
                const { data, error } = await supabaseClient.from('studiohub_infinite_canvas').select('*');
                if (data) { infiniteItems = data; updateInfiniteTagFilter(); }
            } catch(e) { console.log("Infinite table might not exist yet."); }
        }

        async function toggleInfiniteCanvas(url, cardId, tags, btn, e) {
            if(e) e.stopPropagation();
            const existingItemIndex = infiniteItems.findIndex(i => i.url === url);
            
            if (existingItemIndex !== -1) {
                const itemToRemove = infiniteItems[existingItemIndex];
                btn.style.backgroundColor = ''; btn.style.color = ''; btn.style.borderColor = '';
                if (btn.classList.contains('opacity-0')) btn.style.opacity = ''; 
                
                infiniteItems.splice(existingItemIndex, 1);
                if (activeVisibleItems.has(itemToRemove.id)) {
                    const el = activeVisibleItems.get(itemToRemove.id);
                    if (el && el.parentNode) el.parentNode.removeChild(el);
                    activeVisibleItems.delete(itemToRemove.id);
                }
                
                try {
                    await supabaseClient.from('studiohub_infinite_canvas').delete().eq('url', url);
                    showSuccessToast("Removed from Infinite Canvas!"); updateInfiniteTagFilter();
                } catch(err) {
                    btn.style.backgroundColor = '#7fe826'; btn.style.color = '#111'; btn.style.borderColor = '#7fe826';
                    if (btn.classList.contains('opacity-0')) btn.style.opacity = '1';
                    infiniteItems.push(itemToRemove);
                }
            } else {
                btn.style.backgroundColor = '#7fe826'; btn.style.color = '#111'; btn.style.borderColor = '#7fe826';
                if (btn.classList.contains('opacity-0')) btn.style.opacity = '1';
                
                const primaryTag = (tags || '').split(',')[0].trim() || 'Uncategorized';
                const tagHash = Math.abs(hashCode(primaryTag));
                const baseAngle = (tagHash % 360) * (Math.PI / 180);
                const angleOffset = (Math.random() - 0.5) * (Math.PI / 4);
                const finalAngle = baseAngle + angleOffset;
                const radius = Math.random() * 1200 + 300;
                
                const x = (Math.cos(finalAngle) * radius) - (INF_ITEM_WIDTH / 2);
                const y = (Math.sin(finalAngle) * radius) - (INF_ITEM_HEIGHT / 2);
                
                const tempId = 'temp_' + Date.now();
                const newItem = { id: tempId, card_id: cardId, url: url, x: x, y: y, tags: tags };
                infiniteItems.push(newItem);
                
                try {
                    const { data, error } = await supabaseClient.from('studiohub_infinite_canvas').insert([{ card_id: cardId, url: url, x: x, y: y, tags: tags }]).select();
                    if (error) throw error;
                    if(data && data.length > 0) {
                        const idx = infiniteItems.findIndex(i => i.id === tempId);
                        if (idx !== -1) infiniteItems[idx] = data[0];
                        updateInfiniteTagFilter(); showSuccessToast("Added to Infinite Canvas!"); renderInfiniteCanvas();
                    }
                } catch(err) {
                    btn.style.backgroundColor = ''; btn.style.color = ''; btn.style.borderColor = '';
                    if (btn.classList.contains('opacity-0')) btn.style.opacity = '';
                    const idx = infiniteItems.findIndex(i => i.id === tempId);
                    if (idx !== -1) infiniteItems.splice(idx, 1);
                }
            }
        }

        // Poses -> Infinite: retain the existing image; don't toggle/remove it on repeated clicks.
        async function addPoseToInfinite(url, cardId, poseName) {
            if (!url) return;
            let item = infiniteItems.find(i => i.url === url);
            if (!item) {
                const angle = Math.random() * Math.PI * 2;
                const radius = 300 + Math.random() * 1100;
                const x = Math.cos(angle) * radius - INF_ITEM_WIDTH / 2;
                const y = Math.sin(angle) * radius - INF_ITEM_HEIGHT / 2;
                const payload = { card_id: cardId, url, x, y, tags: poseName || 'Poses' };
                try {
                    const { data, error } = await supabaseClient.from('studiohub_infinite_canvas').insert([payload]).select().single();
                    if (error) throw error;
                    item = data;
                    infiniteItems.push(item);
                    updateInfiniteTagFilter();
                } catch (error) {
                    console.error('Could not add pose to Infinite:', error);
                    showSuccessToast('Could not add image to Infinite.');
                    return;
                }
            }
            const nav = document.querySelector('.nav-item[data-target="infiniteView"]');
            if (nav) nav.click();
            else { showSuccessToast('Image saved to Infinite. Open the Infinite tab to view it.'); return; }
            // Center the newly added/existing image in the Infinite workspace.
            requestAnimationFrame(() => {
                const view = document.getElementById('infiniteView');
                if (!view || view.classList.contains('hidden')) return;
                infScale = Math.max(infScale, 0.6);
                infX = view.clientWidth / 2 - (item.x + INF_ITEM_WIDTH / 2) * infScale;
                infY = view.clientHeight / 2 - (item.y + INF_ITEM_HEIGHT / 2) * infScale;
                renderInfiniteCanvas();
            });
        }

        function updateInfiniteTagFilter() {
            const select = document.getElementById('infiniteTagFilter');
            if(!select) return;
            const tags = new Set();
            infiniteItems.forEach(i => { if(i.tags) i.tags.split(',').forEach(t => tags.add(t.trim())); });
            let html = `<option value="all">Tags</option>`;
            Array.from(tags).sort().forEach(t => html += `<option value="${t}">${t}</option>`);
            select.innerHTML = html;
        }

        function navigateInfiniteToTag(tag) {
            if(tag === 'all') return;
            const items = infiniteItems.filter(i => (i.tags || '').includes(tag));
            if (items.length === 0) return;
            let sumX = 0, sumY = 0; items.forEach(i => { sumX += i.x; sumY += i.y; });
            const centerX = sumX / items.length + (INF_ITEM_WIDTH / 2);
            const centerY = sumY / items.length + (INF_ITEM_HEIGHT / 2);
            infScale = 0.5;
            const targetX = (window.innerWidth / 2) - (centerX * infScale);
            const targetY = (window.innerHeight / 2) - (centerY * infScale);
            smoothPanInfinite(targetX, targetY);
        }

        function smoothPanInfinite(targetX, targetY) {
            let startX = infX, startY = infY, startTime = performance.now();
            const duration = 800; 
            function easeOutQuart(x) { return 1 - Math.pow(1 - x, 4); }
            function animate(time) {
                let progress = Math.min((time - startTime) / duration, 1);
                const ease = easeOutQuart(progress);
                infX = startX + (targetX - startX) * ease;
                infY = startY + (targetY - startY) * ease;
                renderInfiniteCanvas();
                if(progress < 1) requestAnimationFrame(animate);
            }
            requestAnimationFrame(animate);
        }

        function zoomInfinite(delta) {
            const oldScale = infScale;
            infScale = Math.max(0.05, Math.min(infScale + delta, 5));
            const centerX = window.innerWidth / 2, centerY = window.innerHeight / 2;
            infX = centerX - ((centerX - infX) / oldScale) * infScale;
            infY = centerY - ((centerY - infY) / oldScale) * infScale;
            renderInfiniteCanvas();
        }

        function openImageInInfinite(item) {
            const cardData = allLoadedCards.find(c => c.id == item.card_id);
            if (cardData) {
                openCloseUpPage(cardData);
                const isClip = item.url.match(/\.(mp4|webm|ogg|mov)$/i) || (item.tags || '').toLowerCase().includes('clip');
                setTimeout(() => {
                    if (isClip) openAllClipsView(); else openAllAssetsView();
                    setTimeout(() => {
                        const idx = lightboxMediaList.findIndex(a => (a.url || a) === item.url);
                        if (idx !== -1) openLightbox(idx, isClip);
                    }, 300);
                }, 100);
            }
        }

        function renderInfiniteCanvas() {
            const workspace = document.getElementById('infiniteWorkspace');
            const viewEl = document.getElementById('infiniteView');
            if(!workspace || viewEl.classList.contains('hidden')) return;
            
            workspace.style.transform = `translate(${infX}px, ${infY}px) scale(${infScale})`;
            const vpLeft = -infX / infScale, vpTop = -infY / infScale;
            const vpRight = vpLeft + (window.innerWidth / infScale), vpBottom = vpTop + (window.innerHeight / infScale);
            const margin = 1500;
            const newlyVisible = new Set();
            
            infiniteItems.forEach(item => {
                const isVisible = (item.x + INF_ITEM_WIDTH > vpLeft - margin && item.x < vpRight + margin && item.y + INF_ITEM_HEIGHT > vpTop - margin && item.y < vpBottom + margin);
                if (isVisible) {
                    newlyVisible.add(item.id);
                    if (!activeVisibleItems.has(item.id)) {
                        const el = document.createElement('div');
                        el.className = 'absolute rounded-2xl overflow-hidden shadow-xl bg-slate-200 dark:bg-slate-800 cursor-pointer hover:ring-4 ring-[#7fe826] transition-all group duration-300 transform-gpu hover:-translate-y-2 hover:shadow-2xl';
                        el.style.left = `${item.x}px`; el.style.top = `${item.y}px`; el.style.width = `${INF_ITEM_WIDTH}px`; el.style.height = `${INF_ITEM_HEIGHT}px`;
                        
                        el.oncontextmenu = (e) => e.preventDefault(); 
                        el.onmousedown = (e) => {
                            if (e.button === 2) {
                                e.preventDefault(); e.stopPropagation(); isItemDragging = true; draggedItem = item; draggedItemEl = el;
                                itemDragStartX = e.clientX; itemDragStartY = e.clientY; el.style.zIndex = '100'; 
                                el.classList.add('ring-4', 'ring-[#7fe826]'); el.classList.remove('hover:-translate-y-2');
                            }
                        };
                        el.onclick = (e) => { e.stopPropagation(); if (e.button === 0 && canvasDragDistance < 10) openImageInInfinite(item); };
                        
                        const isVideo = item.url.match(/\.(mp4|webm|ogg|mov)$/i) || (!item.url.match(/\.(jpeg|jpg|gif|png|webp|avif)$/i) && (item.tags || '').toLowerCase().includes('clip'));
                        const firstTag = (item.tags || '').split(',')[0].trim();
                        let mediaContent = '';
                        
                        if (isVideo) {
                            const videoUrl = optimizeMediaUrl(item.url, true);
                            mediaContent = `<video src="${videoUrl}" preload="none" class="w-full h-full object-cover select-none pointer-events-none" draggable="false" muted loop playsinline></video>`;
                            el.onmouseenter = () => { const vid = el.querySelector('video'); if (vid) safePlayVideo(vid); };
                            el.onmouseleave = () => { const vid = el.querySelector('video'); if (vid) safePauseVideo(vid); };
                        } else {
                            mediaContent = `<img src="${optimizeMediaUrl(item.url, false, 800)}" class="w-full h-full object-cover select-none pointer-events-none" draggable="false">`;
                        }
                        
                        el.innerHTML = `${mediaContent}<div class="absolute top-3 left-3 bg-black/70 text-white text-[10px] font-bold px-3 py-1.5 rounded-full backdrop-blur-md pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity transform group-hover:translate-y-0 translate-y-1">${firstTag}</div>`;
                        workspace.appendChild(el); activeVisibleItems.set(item.id, el);
                    }
                }
            });
            
            for (let [id, el] of activeVisibleItems.entries()) {
                if (!newlyVisible.has(id)) {
                    const vid = el.querySelector('video');
                    if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); }
                    workspace.removeChild(el); activeVisibleItems.delete(id);
                }
            }
        }

