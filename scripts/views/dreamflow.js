        // ==========================================
        // DREAMFLOW — Node-Based Video Workflow Editor
        // ==========================================

        // ---- State ----
        const DF = {
            nodes: [],          // { id, clipId, title, modelName, videoUrl, thumbnail, tags, x, y }
            edges: [],          // { id, sourceId, targetId }
            selectedNodeId: null,
            panX: 0,
            panY: 0,
            zoom: 1,
            isPanning: false,
            panStartX: 0,
            panStartY: 0,
            isDraggingNode: false,
            draggingNodeId: null,
            dragOffsetX: 0,
            dragOffsetY: 0,
            isDrawingEdge: false,
            edgeSourceId: null,
            activeWorkflowId: null,
            playingNodeId: null,
            libClips: [],
            libFiltered: [],
            dragLibClip: null,
        };

        // ---- Helpers ----
        function dfGenId() { return 'df_' + Math.random().toString(36).substr(2, 9); }

        function dfGetCanvas() { return document.getElementById('dfCanvas'); }
        function dfGetSvg()    { return document.getElementById('dfEdgeSvg'); }
        function dfGetWrap()   { return document.getElementById('dfCanvasWrap'); }

        function dfApplyTransform() {
            const canvas = dfGetCanvas();
            if (canvas) canvas.style.transform = `translate(${DF.panX}px,${DF.panY}px) scale(${DF.zoom})`;
            const zd = document.getElementById('dfZoomDisplay');
            if (zd) zd.textContent = Math.round(DF.zoom * 100) + '%';
        }

        function dfScreenToCanvas(sx, sy) {
            const wrap = dfGetWrap();
            const rect = wrap.getBoundingClientRect();
            return {
                x: (sx - rect.left - DF.panX) / DF.zoom,
                y: (sy - rect.top  - DF.panY) / DF.zoom,
            };
        }

        // ---- Library ----
        async function dfLoadLibrary() {
            try {
                const { data, error } = await supabaseClient
                    .from('studiohub_global_clips')
                    .select('*, cards:studiohub_models(id, title, main_image_url, related_images_with_tags)')
                    .order('created_at', { ascending: false })
                    .limit(200);
                if (data) {
                    DF.libClips = data;
                    DF.libFiltered = data;
                    dfRenderLibrary(data);
                }
            } catch(e) { console.error('Dreamflow: library load error', e); }
        }

        function dfFilterLibrary(q) {
            const lq = q.toLowerCase();
            DF.libFiltered = DF.libClips.filter(c =>
                !lq ||
                (c.title || '').toLowerCase().includes(lq) ||
                (c.cards?.title || '').toLowerCase().includes(lq)
            );
            dfRenderLibrary(DF.libFiltered);
        }

        function dfGetAvatarUrl(card) {
            // Find the asset tagged "avatar" in related_images_with_tags
            const assets = card?.related_images_with_tags || [];
            const avatarAsset = assets.find(a => {
                const tags = (typeof a === 'string') ? '' : (a.tags || '');
                return tags.toLowerCase().split(',').map(t => t.trim()).includes('avatar');
            });
            if (avatarAsset) {
                const raw = avatarAsset.url || avatarAsset.image_url || avatarAsset.src || '';
                return optimizeMediaUrl(raw, false, 60);
            }
            // Fallback to main_image_url if no avatar tag found
            return optimizeMediaUrl(card?.main_image_url || '', false, 60);
        }

        function dfRenderLibrary(clips) {
            const el = document.getElementById('dfLibraryList');
            if (!el) return;
            if (!clips || clips.length === 0) {
                el.innerHTML = '<div style="padding:20px;text-align:center;font-size:12px;color:#334155;font-weight:600;">No clips found.</div>';
                return;
            }
            const fallback = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='12' fill='%231e2433'/%3E%3Ccircle cx='12' cy='9' r='4' fill='%23475569'/%3E%3Cellipse cx='12' cy='20' rx='7' ry='4' fill='%23475569'/%3E%3C/svg%3E";
            el.innerHTML = clips.map(c => {
                const avatarUrl = dfGetAvatarUrl(c.cards);
                const model     = c.cards?.title || 'Unknown';
                const title     = c.title || 'Untitled';
                return `<div class="df-lib-item"
                    draggable="true"
                    ondragstart="dfLibDragStart(event, ${c.id})"
                    ondragend="dfLibDragEnd(event)">
                    <img class="df-lib-avatar"
                         src="${avatarUrl || fallback}"
                         alt="${model}"
                         title="${model}"
                         onerror="this.src='${fallback}'">
                    <div class="df-lib-info">
                        <div class="df-lib-title">${title}</div>
                        <div class="df-lib-model">${model}</div>
                    </div>
                    <div class="df-lib-add-btn" onclick="dfAddClipToWorkflow(${c.id})" title="Add to Workflow">+</div>
                </div>`;
            }).join('');
        }

        // ---- Drag from Library ----
        function dfLibDragStart(event, clipId) {
            DF.dragLibClip = DF.libClips.find(c => c.id === clipId);
            event.dataTransfer.effectAllowed = 'copy';
            event.dataTransfer.setData('text/plain', String(clipId));
            document.getElementById('dfDropOverlay').classList.add('active');
        }
        function dfLibDragEnd(event) {
            document.getElementById('dfDropOverlay').classList.remove('active');
        }
        function dfHandleDrop(event) {
            event.preventDefault();
            document.getElementById('dfDropOverlay').classList.remove('active');
            const clip = DF.dragLibClip;
            if (!clip) return;
            const pos = dfScreenToCanvas(event.clientX, event.clientY);
            dfCreateNode(clip, pos.x - 100, pos.y - 60);
            DF.dragLibClip = null;
        }

        // ---- "Add to Workflow" button (called from clip card overlay) ----
        window.dfAddClipToWorkflow = function(clipId) {
            const clip = DF.libClips.find(c => c.id == clipId) || DF.libClips.find(c => String(c.id) === String(clipId));
            if (!clip) {
                // Try fetching from ytGlobalClips as fallback
                const gc = ytGlobalClips.find(c => String(c.id) === String(clipId));
                if (gc) {
                    dfCreateNodeFromData({
                        clipId: gc.id,
                        title: gc.title || 'Untitled',
                        modelName: gc.cards?.title || 'Unknown',
                        videoUrl: optimizeMediaUrl(gc.url, true),
                        thumbnail: gc.cards?.main_image_url || '',
                        tags: Array.isArray(gc.tags) ? gc.tags : (gc.tags ? gc.tags.split(',').map(t=>t.trim()) : []),
                    });
                    dfSwitchToView();
                    showSuccessToast('Clip added to Dreamflow!');
                    return;
                }
                showSuccessToast('Clip not found in library — open Dreamflow tab first.');
                return;
            }
            dfCreateNodeFromData({
                clipId: clip.id,
                title: clip.title || 'Untitled',
                modelName: clip.cards?.title || 'Unknown',
                videoUrl: optimizeMediaUrl(clip.url, true),
                thumbnail: clip.cards?.main_image_url || '',
                tags: Array.isArray(clip.tags) ? clip.tags : (clip.tags ? clip.tags.split(',').map(t=>t.trim()) : []),
            });
            dfSwitchToView();
            showSuccessToast('Clip added to Dreamflow! ⚡');
        };

        function dfSwitchToView() {
            const btn = document.querySelector('[data-target="dreamflowView"]');
            if (btn) btn.click();
        }

        // ---- Node Creation ----
        function dfCreateNode(clip, x, y) {
            dfCreateNodeFromData({
                clipId: clip.id,
                title: clip.title || 'Untitled',
                modelName: clip.cards?.title || 'Unknown',
                videoUrl: optimizeMediaUrl(clip.url, true),
                thumbnail: clip.cards?.main_image_url || '',
                tags: Array.isArray(clip.tags) ? clip.tags : (clip.tags ? clip.tags.split(',').map(t=>t.trim()) : []),
            }, x, y);
        }

        function dfCreateNodeFromData(data, x, y) {
            const node = {
                id: dfGenId(),
                clipId: data.clipId,
                title: data.title,
                modelName: data.modelName,
                videoUrl: data.videoUrl,
                thumbnail: data.thumbnail,
                tags: data.tags || [],
                x: x !== undefined ? x : 80 + Math.random() * 300,
                y: y !== undefined ? y : 80 + Math.random() * 200,
            };
            DF.nodes.push(node);
            dfRenderNode(node);
            dfUpdateEmptyHint();
            return node;
        }

        function dfRenderNode(node) {
            const el = document.createElement('div');
            el.className = 'df-node';
            el.id = node.id;
            el.style.left = node.x + 'px';
            el.style.top  = node.y + 'px';
            el.innerHTML = `
                <div class="df-connector df-connector-in" data-node="${node.id}" data-role="in" title="Input connector"></div>
                <div class="df-connector df-connector-out" data-node="${node.id}" data-role="out" title="Output connector — drag to connect"></div>
                <div class="df-node-header">
                    <div class="df-node-icon">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#7fe826" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    </div>
                    <span class="df-node-title">${node.title}</span>
                    <div class="df-node-delete" onclick="dfDeleteNode('${node.id}')" title="Delete node">✕</div>
                </div>
                <div class="df-node-thumb-wrap">
                    <video class="df-node-video" id="dfvid_${node.id}"
                        src="${node.videoUrl}"
                        preload="metadata"
                        muted
                        loop
                        playsinline
                        onmouseenter="this.play().catch(()=>{})"
                        onmouseleave="this.pause(); this.currentTime=0;"
                        ontimeupdate="dfUpdateNodeProgress('${node.id}', this)"
                        onended="dfOnNodeVideoEnded('${node.id}')">
                    </video>
                    <div class="df-node-play-btn" onclick="dfPlayFromNode('${node.id}')">
                        <div class="df-node-play-inner">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                        </div>
                    </div>
                </div>
                <div class="df-node-progress"><div class="df-node-progress-bar" id="dfprog_${node.id}"></div></div>
                <div class="df-node-footer">
                    <div class="df-node-clip-name">${node.title}</div>
                    <div class="df-node-model-name">${node.modelName}</div>
                </div>
            `;
            // Mouse events on node
            el.addEventListener('mousedown', (e) => dfNodeMouseDown(e, node.id));
            el.addEventListener('click', (e) => { e.stopPropagation(); dfSelectNode(node.id); });
            // Connector drag for edge drawing
            el.querySelectorAll('.df-connector').forEach(conn => {
                conn.addEventListener('mousedown', (e) => {
                    e.stopPropagation();
                    if (conn.dataset.role === 'out') {
                        dfStartEdgeDraw(e, node.id);
                    }
                });
                conn.addEventListener('mouseup', (e) => {
                    e.stopPropagation();
                    if (conn.dataset.role === 'in' && DF.isDrawingEdge && DF.edgeSourceId !== node.id) {
                        dfFinishEdgeDraw(node.id);
                    }
                });
            });
            dfGetCanvas().appendChild(el);
        }

        function dfUpdateNodeProgress(nodeId, vid) {
            const bar = document.getElementById('dfprog_' + nodeId);
            if (bar && vid.duration) {
                bar.style.width = (vid.currentTime / vid.duration * 100) + '%';
            }
        }

        // ---- Node Selection / Deletion ----
        function dfSelectNode(nodeId) {
            DF.selectedNodeId = nodeId;
            document.querySelectorAll('.df-node').forEach(el => el.classList.remove('df-node-selected'));
            const el = document.getElementById(nodeId);
            if (el) el.classList.add('df-node-selected');
            dfRenderSettings(nodeId);
        }

        function dfDeleteNode(nodeId) {
            // Remove from state
            DF.nodes = DF.nodes.filter(n => n.id !== nodeId);
            DF.edges = DF.edges.filter(e => e.sourceId !== nodeId && e.targetId !== nodeId);
            // Remove DOM
            const el = document.getElementById(nodeId);
            if (el) el.remove();
            // Redraw edges
            dfRenderAllEdges();
            if (DF.selectedNodeId === nodeId) {
                DF.selectedNodeId = null;
                dfRenderSettings(null);
            }
            dfUpdateEmptyHint();
        }

        // ---- Dragging Nodes ----
        function dfNodeMouseDown(e, nodeId) {
            if (e.target.classList.contains('df-connector') || e.target.classList.contains('df-node-delete') || e.target.closest('.df-node-play-btn') || e.target.tagName === 'VIDEO') return;
            e.stopPropagation();
            e.preventDefault();
            DF.isDraggingNode = true;
            DF.draggingNodeId = nodeId;
            const node = DF.nodes.find(n => n.id === nodeId);
            const wrap = dfGetWrap();
            const rect = wrap.getBoundingClientRect();
            DF.dragOffsetX = (e.clientX - rect.left - DF.panX) / DF.zoom - node.x;
            DF.dragOffsetY = (e.clientY - rect.top  - DF.panY) / DF.zoom - node.y;
            dfSelectNode(nodeId);
        }

        // ---- Canvas pan / zoom ----
        function dfCanvasMouseDown(e) {
            if (e.target === dfGetWrap() || e.target === dfGetCanvas() || e.target === dfGetSvg()) {
                DF.isPanning = true;
                DF.panStartX = e.clientX - DF.panX;
                DF.panStartY = e.clientY - DF.panY;
                dfGetWrap().classList.add('df-panning');
                // Deselect
                DF.selectedNodeId = null;
                document.querySelectorAll('.df-node').forEach(el => el.classList.remove('df-node-selected'));
                dfRenderSettings(null);
            }
        }

        function dfCanvasMouseMove(e) {
            if (DF.isDraggingNode && DF.draggingNodeId) {
                const wrap = dfGetWrap();
                const rect = wrap.getBoundingClientRect();
                const nx = (e.clientX - rect.left - DF.panX) / DF.zoom - DF.dragOffsetX;
                const ny = (e.clientY - rect.top  - DF.panY) / DF.zoom - DF.dragOffsetY;
                const node = DF.nodes.find(n => n.id === DF.draggingNodeId);
                if (node) { node.x = nx; node.y = ny; }
                const el = document.getElementById(DF.draggingNodeId);
                if (el) { el.style.left = nx + 'px'; el.style.top = ny + 'px'; }
                dfRenderAllEdges();
                return;
            }
            if (DF.isPanning) {
                DF.panX = e.clientX - DF.panStartX;
                DF.panY = e.clientY - DF.panStartY;
                dfApplyTransform();
                return;
            }
            if (DF.isDrawingEdge) {
                dfUpdateTempEdge(e.clientX, e.clientY);
            }
        }

        function dfCanvasMouseUp(e) {
            if (DF.isDraggingNode) {
                DF.isDraggingNode = false;
                DF.draggingNodeId = null;
            }
            if (DF.isPanning) {
                DF.isPanning = false;
                dfGetWrap().classList.remove('df-panning');
            }
            if (DF.isDrawingEdge) {
                dfCancelEdgeDraw();
            }
        }

        function dfCanvasWheel(e) {
            e.preventDefault();
            const wrap = dfGetWrap();
            const rect = wrap.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.min(3, Math.max(0.2, DF.zoom * delta));
            DF.panX = mx - (mx - DF.panX) * (newZoom / DF.zoom);
            DF.panY = my - (my - DF.panY) * (newZoom / DF.zoom);
            DF.zoom = newZoom;
            dfApplyTransform();
        }

        // ---- Zoom controls ----
        function dfZoomIn()  { DF.zoom = Math.min(3, DF.zoom * 1.2);  dfApplyTransform(); }
        function dfZoomOut() { DF.zoom = Math.max(0.2, DF.zoom / 1.2); dfApplyTransform(); }
        function dfZoomFit() {
            if (DF.nodes.length === 0) { DF.panX = 0; DF.panY = 0; DF.zoom = 1; dfApplyTransform(); return; }
            const wrap = dfGetWrap();
            const rect = wrap.getBoundingClientRect();
            const xs = DF.nodes.map(n => n.x); const ys = DF.nodes.map(n => n.y);
            const minX = Math.min(...xs) - 20, maxX = Math.max(...xs) + 220;
            const minY = Math.min(...ys) - 20, maxY = Math.max(...ys) + 200;
            const contentW = maxX - minX, contentH = maxY - minY;
            const scaleX = rect.width / contentW, scaleY = rect.height / contentH;
            DF.zoom = Math.min(scaleX, scaleY, 1.5) * 0.85;
            DF.panX = (rect.width  - contentW * DF.zoom) / 2 - minX * DF.zoom;
            DF.panY = (rect.height - contentH * DF.zoom) / 2 - minY * DF.zoom;
            dfApplyTransform();
        }

        // ---- Edge Drawing ----
        function dfStartEdgeDraw(e, sourceId) {
            DF.isDrawingEdge = true;
            DF.edgeSourceId = sourceId;
            const tempEdge = document.getElementById('dfTempEdge');
            if (tempEdge) tempEdge.style.display = 'block';
        }

        function dfUpdateTempEdge(clientX, clientY) {
            const sourceNode = DF.nodes.find(n => n.id === DF.edgeSourceId);
            if (!sourceNode) return;
            const outPos = dfGetConnectorPos(DF.edgeSourceId, 'out');
            const targetPos = dfScreenToCanvas(clientX, clientY);
            const tempEdge = document.getElementById('dfTempEdge');
            if (tempEdge && outPos) {
                tempEdge.setAttribute('d', dfBezierPath(outPos.x, outPos.y, targetPos.x, targetPos.y));
            }
        }

        function dfFinishEdgeDraw(targetId) {
            if (!DF.isDrawingEdge || !DF.edgeSourceId) return;
            // Prevent duplicate or self-loop
            const alreadyExists = DF.edges.some(e => e.sourceId === DF.edgeSourceId && e.targetId === targetId);
            if (!alreadyExists && DF.edgeSourceId !== targetId) {
                const edge = { id: dfGenId(), sourceId: DF.edgeSourceId, targetId: targetId };
                DF.edges.push(edge);
                dfRenderAllEdges();
            }
            dfCancelEdgeDraw();
        }

        function dfCancelEdgeDraw() {
            DF.isDrawingEdge = false;
            DF.edgeSourceId = null;
            const tempEdge = document.getElementById('dfTempEdge');
            if (tempEdge) { tempEdge.style.display = 'none'; tempEdge.setAttribute('d', ''); }
        }

        function dfGetConnectorPos(nodeId, role) {
            const node = DF.nodes.find(n => n.id === nodeId);
            if (!node) return null;
            const nodeW = 200;
            const nodeH = 200; // approximate
            if (role === 'out') return { x: node.x + nodeW, y: node.y + 80 };
            if (role === 'in')  return { x: node.x, y: node.y + 80 };
            return null;
        }

        function dfBezierPath(x1, y1, x2, y2) {
            const dx = Math.abs(x2 - x1) * 0.5 + 30;
            return `M${x1},${y1} C${x1+dx},${y1} ${x2-dx},${y2} ${x2},${y2}`;
        }

        function dfRenderAllEdges() {
            const svg = dfGetSvg();
            // Remove old rendered edges (keep defs and temp edge)
            svg.querySelectorAll('.df-edge-rendered').forEach(el => el.remove());
            DF.edges.forEach(edge => {
                const outPos = dfGetConnectorPos(edge.sourceId, 'out');
                const inPos  = dfGetConnectorPos(edge.targetId,  'in');
                if (!outPos || !inPos) return;
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path.setAttribute('d', dfBezierPath(outPos.x, outPos.y, inPos.x, inPos.y));
                path.setAttribute('class', 'df-edge-path df-edge-rendered' + (edge.id === DF._activeEdgeId ? ' df-active-edge' : ''));
                path.setAttribute('marker-end', edge.id === DF._activeEdgeId ? 'url(#dfArrowHeadActive)' : 'url(#dfArrowHead)');
                path.addEventListener('click', () => dfDeleteEdge(edge.id));
                svg.appendChild(path);
            });
        }

        function dfDeleteEdge(edgeId) {
            DF.edges = DF.edges.filter(e => e.id !== edgeId);
            dfRenderAllEdges();
        }

        // ---- Cinema Overlay Player ----
        // Build the ordered chain from a start node by following edges
        function dfBuildChain(startNodeId) {
            const chain = [];
            const visited = new Set();
            let cur = startNodeId;
            while (cur && !visited.has(cur)) {
                visited.add(cur);
                const node = DF.nodes.find(n => n.id === cur);
                if (node) chain.push(node);
                const edge = DF.edges.find(e => e.sourceId === cur);
                cur = edge ? edge.targetId : null;
            }
            return chain;
        }

        // Cinema state
        const DFC = {
            chain: [],          // ordered array of nodes to play
            chainIndex: -1,     // which node in chain is playing
            hideTimer: null,    // timer to auto-hide controls
            nextUpTimer: null,  // timer to show "Up next" card
            volume: 1,
            muted: false,
        };

        function dfPlayFromNode(startNodeId) {
            const chain = dfBuildChain(startNodeId);
            if (!chain.length) return;
            DFC.chain = chain;
            DFC.chainIndex = 0;
            dfOpenCinema();
            dfCinemaLoadNode(0);
        }

        function dfOpenCinema() {
            const overlay = document.getElementById('dfCinemaOverlay');
            overlay.classList.add('df-cinema-open');
            // Show controls immediately on open
            dfCinemaShowControls();
            // Prevent body scroll
            document.body.style.overflow = 'hidden';
        }

        function dfCloseCinema() {
            const overlay = document.getElementById('dfCinemaOverlay');
            overlay.classList.remove('df-cinema-open');
            document.body.style.overflow = '';
            const vid = document.getElementById('dfCinemaVideo');
            vid.pause();
            vid.src = '';
            // Clear all node highlights
            dfHighlightPlayingNode(null);
            DF.playingNodeId = null;
            // Clear timers
            clearTimeout(DFC.hideTimer);
            clearTimeout(DFC.nextUpTimer);
            // Hide next-up
            document.getElementById('dfCinemaNextUp').classList.remove('df-nextup-visible');
        }

        function dfCinemaLoadNode(index) {
            if (index < 0 || index >= DFC.chain.length) {
                dfCloseCinema();
                return;
            }
            DFC.chainIndex = index;
            const node = DFC.chain[index];
            DF.playingNodeId = node.id;

            // Update top bar info
            document.getElementById('dfCinemaClipTitle').textContent = node.title || 'Untitled';
            document.getElementById('dfCinemaClipModel').textContent = node.modelName || '';

            // Render sequence dots
            dfRenderSequenceDots(index);

            // Highlight node on canvas
            dfHighlightPlayingNode(node.id);

            // Flash transition (skip on first clip)
            const flash = document.getElementById('dfCinemaFlash');
            if (index > 0) {
                flash.classList.add('df-flash-active');
                setTimeout(() => {
                    dfCinemaSetSource(node.videoUrl);
                    flash.classList.remove('df-flash-active');
                }, 180);
            } else {
                dfCinemaSetSource(node.videoUrl);
            }

            // Show "Up next" preview 5s before end (handled in timeupdate)
            document.getElementById('dfCinemaNextUp').classList.remove('df-nextup-visible');
            clearTimeout(DFC.nextUpTimer);
            const nextNode = DFC.chain[index + 1];
            if (nextNode) {
                document.getElementById('dfCinemaNextUpTitle').textContent = nextNode.title || 'Untitled';
            }

            // Reset progress UI
            document.getElementById('dfCinemaProgressFill').style.width = '0%';
            document.getElementById('dfCinemaTime').textContent = '0:00 / 0:00';
            dfCinemaShowControls();
        }

        function dfCinemaSetSource(url) {
            ++dfSeekGeneration;
            const vid = document.getElementById('dfCinemaVideo');
            vid.src = url;
            vid.volume = DFC.muted ? 0 : DFC.volume;
            vid.muted = false;
            vid.currentTime = 0;
            vid.play().catch(() => {});
        }

        function dfRenderSequenceDots(activeIndex) {
            const el = document.getElementById('dfCinemaSequence');
            el.innerHTML = DFC.chain.map((n, i) => {
                let cls = 'df-seq-dot';
                if (i < activeIndex)  cls += ' df-seq-done';
                if (i === activeIndex) cls += ' df-seq-active';
                return `<div class="\${cls}" title="\${n.title || ''}"></div>`;
            }).join('');
        }

        // Wire up the cinema video element events
        document.addEventListener('DOMContentLoaded', () => {
            const vid = document.getElementById('dfCinemaVideo');
            if (!vid) return;

            vid.addEventListener('ended', () => {
                dfCinemaLoadNode(DFC.chainIndex + 1);
            });

            vid.addEventListener('timeupdate', () => {
                if (!vid.duration) return;
                const pct = (vid.currentTime / vid.duration) * 100;
                document.getElementById('dfCinemaProgressFill').style.width = pct + '%';
                document.getElementById('dfCinemaTime').textContent =
                    dfFmtTime(vid.currentTime) + ' / ' + dfFmtTime(vid.duration);

                // Show "Up Next" card in last 6 seconds
                const remaining = vid.duration - vid.currentTime;
                const nextEl = document.getElementById('dfCinemaNextUp');
                const hasNext = DFC.chainIndex < DFC.chain.length - 1;
                if (remaining <= 6 && remaining > 0 && hasNext) {
                    nextEl.classList.add('df-nextup-visible');
                } else {
                    nextEl.classList.remove('df-nextup-visible');
                }
            });

            vid.addEventListener('play', () => {
                document.getElementById('dfCinemaIconPlay').style.display = 'none';
                document.getElementById('dfCinemaIconPause').style.display = '';
            });
            vid.addEventListener('pause', () => {
                document.getElementById('dfCinemaIconPlay').style.display = '';
                document.getElementById('dfCinemaIconPause').style.display = 'none';
            });

            // Mouse move shows controls, then hides after 3s
            document.getElementById('dfCinemaOverlay').addEventListener('mousemove', dfCinemaShowControls);
            document.getElementById('dfCinemaOverlay').addEventListener('click', (e) => {
                // Click on the video area toggles play/pause
                if (e.target === vid || e.target.id === 'dfCinemaVideoWrap') dfCinemaTogglePlay();
            });

            // Keyboard shortcuts while cinema is open
            document.addEventListener('keydown', (e) => {
                const overlay = document.getElementById('dfCinemaOverlay');
                if (!overlay.classList.contains('df-cinema-open')) return;
                if (e.key === 'Escape')      { dfCloseCinema(); }
                if (e.key === ' ')           { e.preventDefault(); dfCinemaTogglePlay(); }
                if (e.key === 'ArrowRight')  { e.preventDefault(); vid.currentTime = Math.min(vid.duration||0, vid.currentTime + 10); }
                if (e.key === 'ArrowLeft')   { e.preventDefault(); vid.currentTime = Math.max(0, vid.currentTime - 10); }
                if (e.key === 'ArrowUp')     { e.preventDefault(); dfCinemaSetVolume(Math.min(1, DFC.volume + 0.1)); document.getElementById('dfCinemaVolumeSlider').value = DFC.volume; }
                if (e.key === 'ArrowDown')   { e.preventDefault(); dfCinemaSetVolume(Math.max(0, DFC.volume - 0.1)); document.getElementById('dfCinemaVolumeSlider').value = DFC.volume; }
                if (e.key === 'f' || e.key === 'F') { e.preventDefault(); dfCinemaFullscreen(); }
            });
        });

        function dfCinemaShowControls() {
            const overlay = document.getElementById('dfCinemaOverlay');
            const topBar = document.getElementById('dfCinemaTopBar');
            const controls = document.getElementById('dfCinemaControls');
            overlay.classList.add('df-cinema-controls-visible');
            topBar.classList.add('df-bar-visible');
            controls.classList.add('df-bar-visible');
            clearTimeout(DFC.hideTimer);
            DFC.hideTimer = setTimeout(() => {
                overlay.classList.remove('df-cinema-controls-visible');
                topBar.classList.remove('df-bar-visible');
                controls.classList.remove('df-bar-visible');
            }, 3000);
        }

        function dfCinemaTogglePlay() {
            const vid = document.getElementById('dfCinemaVideo');
            if (vid.paused) { vid.play().catch(()=>{}); }
            else { vid.pause(); }
            dfCinemaShowControls();
        }

        function dfCinemaMuteToggle() {
            const vid = document.getElementById('dfCinemaVideo');
            DFC.muted = !DFC.muted;
            vid.volume = DFC.muted ? 0 : DFC.volume;
            const icon = document.getElementById('dfCinemaVolIcon');
            if (icon) {
                icon.innerHTML = DFC.muted
                    ? '<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>'
                    : '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>';
            }
        }

        function dfCinemaSetVolume(val) {
            DFC.volume = parseFloat(val);
            DFC.muted = DFC.volume === 0;
            const vid = document.getElementById('dfCinemaVideo');
            vid.volume = DFC.volume;
        }

        function dfCinemaFullscreen() {
            const vid = document.getElementById('dfCinemaVideo');
            const icon = document.getElementById('dfCinemaFsIcon');
            if (!vid) return;
            if (!document.fullscreenElement) {
                (vid.requestFullscreen || vid.webkitRequestFullscreen || vid.mozRequestFullScreen).call(vid);
                if (icon) icon.innerHTML = '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="10" y1="14" x2="3" y2="21"/><line x1="21" y1="3" x2="14" y2="10"/>';
            } else {
                (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen).call(document);
                if (icon) icon.innerHTML = '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>';
            }
        }

        // Sync icon when fullscreen is exited via Esc or browser UI
        document.addEventListener('fullscreenchange', function() {
            const icon = document.getElementById('dfCinemaFsIcon');
            if (!icon) return;
            if (!document.fullscreenElement) {
                icon.innerHTML = '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>';
            }
        });

        // Dreamflow-only seeking: commit once on release instead of repeatedly
        // restarting the decoder for every mousemove event.
        let dfSeekGeneration = 0;
        function dfCinemaSeek(e) {
            if (e.button !== 0) return;
            e.preventDefault();
            const wrap = document.getElementById('dfCinemaProgressWrap');
            const vid = document.getElementById('dfCinemaVideo');
            if (!Number.isFinite(vid.duration) || vid.duration <= 0) return;
            const rect = wrap.getBoundingClientRect();
            if (!rect.width) return;
            const generation = ++dfSeekGeneration;
            const source = vid.currentSrc || vid.src;
            const duration = vid.duration;
            let target = vid.currentTime;
            const preview = (x) => {
                const fraction = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
                target = Math.min(duration - 0.05, Math.max(0, fraction * duration));
                document.getElementById('dfCinemaProgressFill').style.width = fraction * 100 + '%';
                document.getElementById('dfCinemaTime').textContent = dfFmtTime(target) + ' / ' + dfFmtTime(duration);
            };
            preview(e.clientX);
            const onMove = (ev) => preview(ev.clientX);
            const onUp = (ev) => {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                if (ev) preview(ev.clientX);
                if (generation !== dfSeekGeneration || (vid.currentSrc || vid.src) !== source) return;
                // Always continue playing after a progress-bar seek.
                const resume = () => {
                    if (generation !== dfSeekGeneration || (vid.currentSrc || vid.src) !== source) return;
                    if (vid.paused && !vid.ended) vid.play().catch(err => console.warn('Dreamflow seek playback:', err));
                };
                vid.addEventListener('seeked', resume, { once: true });
                try {
                    if (typeof vid.fastSeek === 'function') vid.fastSeek(target);
                    else vid.currentTime = target;
                } catch (err) {
                    vid.removeEventListener('seeked', resume);
                    console.warn('Dreamflow seek failed:', err);
                    return;
                }
                resume();
                // Some browsers pause while buffering; retry when frames become playable.
                const onReady = () => {
                    vid.removeEventListener('canplay', onReady);
                    resume();
                };
                if (vid.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
                    vid.addEventListener('canplay', onReady, { once: true });
                }
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
            dfCinemaShowControls();
        }

        function dfFmtTime(s) {
            if (!s || isNaN(s)) return '0:00';
            const m = Math.floor(s / 60);
            const sec = Math.floor(s % 60);
            return m + ':' + String(sec).padStart(2, '0');
        }

        // ---- Node highlight (canvas only, no video playback in node) ----
        function dfHighlightPlayingNode(nodeId) {
            document.querySelectorAll('.df-node').forEach(el => el.classList.remove('df-node-playing'));
            if (nodeId) {
                const el = document.getElementById(nodeId);
                if (el) el.classList.add('df-node-playing');
            }
        }

        function dfStopPlayback() {
            dfCloseCinema();
        }

        // dfOnNodeVideoEnded is no longer used (cinema video handles its own ended event)
        function dfOnNodeVideoEnded(nodeId) { /* handled by cinema overlay */ }

        // ---- Settings Panel ----
        function dfRenderSettings(nodeId) {
            const el = document.getElementById('dfSettingsContent');
            if (!el) return;
            if (!nodeId) {
                el.innerHTML = `<div class="df-settings-empty">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>
                    <p>Select a node to see details</p>
                </div>`;
                return;
            }
            const node = DF.nodes.find(n => n.id === nodeId);
            if (!node) return;
            const tagsHtml = node.tags.length
                ? node.tags.map(t => `<span class="df-settings-tag">${t}</span>`).join('')
                : '<span style="color:#475569;font-size:11px;">No tags</span>';
            el.innerHTML = `
                <div class="df-settings-label">Preview</div>
                <div id="dfSettingsPreview">
                    <video id="dfSettingsVideo" src="${node.videoUrl}" muted loop autoplay playsinline style="width:100%;height:100%;object-fit:cover;border-radius:10px;"></video>
                </div>
                <div class="df-settings-label">Clip Title</div>
                <div class="df-settings-value">${node.title}</div>
                <div class="df-settings-label">Model</div>
                <div class="df-settings-value">${node.modelName}</div>
                <div class="df-settings-label">Tags</div>
                <div class="df-settings-value df-settings-tags">${tagsHtml}</div>
                <div class="df-settings-label" style="margin-top:20px;">Actions</div>
                <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
                    <button onclick="dfPlayFromNode('${nodeId}')" style="background:rgba(127,232,38,0.15);border:1px solid rgba(127,232,38,0.3);color:#7fe826;border-radius:10px;padding:8px;font-size:12px;font-weight:700;cursor:pointer;transition:background 0.15s;" onmouseover="this.style.background='rgba(127,232,38,0.25)'" onmouseout="this.style.background='rgba(127,232,38,0.15)'">
                        ▶ Play from this node
                    </button>
                    <button onclick="dfDeleteNode('${nodeId}')" style="background:rgba(255,68,68,0.08);border:1px solid rgba(255,68,68,0.2);color:#ff6b6b;border-radius:10px;padding:8px;font-size:12px;font-weight:700;cursor:pointer;transition:background 0.15s;" onmouseover="this.style.background='rgba(255,68,68,0.15)'" onmouseout="this.style.background='rgba(255,68,68,0.08)'">
                        🗑 Delete node
                    </button>
                </div>
            `;
        }

        // ---- Empty hint ----
        function dfUpdateEmptyHint() {
            const hint = document.getElementById('dfEmptyHint');
            if (hint) hint.style.display = DF.nodes.length === 0 ? 'block' : 'none';
        }

        // ---- Clear Canvas ----
        function dfClearCanvas() {
            if (DF.nodes.length > 0 && !confirm('Clear all nodes and connections?')) return;
            // Clear active dashboard players, not the saved compilation records.
            if (typeof window.dfCloseAllCompilationPlayers === 'function') window.dfCloseAllCompilationPlayers();
            dfStopPlayback();
            DF.nodes = [];
            DF.edges = [];
            DF.selectedNodeId = null;
            // Remove all node elements
            const canvas = dfGetCanvas();
            canvas.querySelectorAll('.df-node').forEach(el => el.remove());
            dfRenderAllEdges();
            dfRenderSettings(null);
            dfUpdateEmptyHint();
        }

        function dfNewWorkflow() {
            if (DF.nodes.length > 0 && !confirm('Start a new workflow? Unsaved changes will be lost.')) return;
            dfClearCanvas();
            DF.activeWorkflowId = null;
            showSuccessToast('New workflow started ⚡');
        }

        // ---- Save / Load workflows via Supabase ----
        async function dfSaveWorkflow() {
            if (DF.nodes.length === 0) { showSuccessToast('Nothing to save — add some clips first!'); return; }
            // If no active workflow, prompt name
            let name = DF.activeWorkflowId ? null : prompt('Name this workflow:', 'My Workflow');
            if (name === null && !DF.activeWorkflowId) return; // cancelled
            try {
                let workflowId = DF.activeWorkflowId;
                if (!workflowId) {
                    // Create workflow
                    const { data: wf, error: wErr } = await supabaseClient.from('studiohub_df_workflows').insert({
                        name: name || 'Untitled Workflow',
                        canvas_x: DF.panX,
                        canvas_y: DF.panY,
                        canvas_zoom: DF.zoom,
                    }).select().single();
                    if (wErr) throw wErr;
                    workflowId = wf.id;
                    DF.activeWorkflowId = workflowId;
                } else {
                    // Update viewport
                    await supabaseClient.from('studiohub_df_workflows').update({
                        canvas_x: DF.panX,
                        canvas_y: DF.panY,
                        canvas_zoom: DF.zoom,
                        updated_at: new Date().toISOString(),
                    }).eq('id', workflowId);
                    // Delete old nodes + edges
                    await supabaseClient.from('studiohub_df_nodes').delete().eq('workflow_id', workflowId);
                }
                // Insert nodes — never include id, always let the DB generate UUIDs
                if (DF.nodes.length > 0) {
                    const localIds = DF.nodes.map(n => n.id); // snapshot before mutation
                    const nodeRows = DF.nodes.map(n => ({
                        workflow_id: workflowId,
                        clip_id: n.clipId,
                        pos_x: n.x, pos_y: n.y,
                        clip_title: n.title,
                        model_name: n.modelName,
                        thumbnail: n.thumbnail,
                        video_url: n.videoUrl,
                        tags: n.tags,
                    }));
                    const { data: savedNodes, error: nErr } = await supabaseClient.from('studiohub_df_nodes').insert(nodeRows).select();
                    if (nErr) throw nErr;
                    // Build old-local-id -> new-DB-uuid map
                    const idMap = {};
                    localIds.forEach((oldId, i) => { if (savedNodes[i]) idMap[oldId] = savedNodes[i].id; });
                    // Update local node ids to real DB UUIDs so re-saves work
                    DF.nodes.forEach((n, i) => { if (savedNodes[i]) n.id = savedNodes[i].id; });
                    // Insert edges using resolved UUIDs
                    const edgeRows = DF.edges.map(e => ({
                        workflow_id: workflowId,
                        source_node_id: idMap[e.sourceId] || e.sourceId,
                        target_node_id: idMap[e.targetId] || e.targetId,
                    })).filter(e => e.source_node_id && e.target_node_id);
                    if (edgeRows.length > 0) {
                        await supabaseClient.from('studiohub_df_edges').insert(edgeRows);
                    }
                }
                showSuccessToast('Workflow saved! ✓');
            } catch(e) {
                console.error('Dreamflow save error', e);
                showSuccessToast('Save failed — check console.');
            }
        }

        async function dfLoadWorkflow(workflowId) {
            try {
                const { data: wf } = await supabaseClient.from('studiohub_df_workflows').select('*').eq('id', workflowId).single();
                const { data: nodes } = await supabaseClient.from('studiohub_df_nodes').select('*').eq('workflow_id', workflowId);
                const { data: edges } = await supabaseClient.from('studiohub_df_edges').select('*').eq('workflow_id', workflowId);
                if (!wf) return;

                dfClearCanvas();
                DF.activeWorkflowId = workflowId;
                DF.panX = wf.canvas_x || 0;
                DF.panY = wf.canvas_y || 0;
                DF.zoom = wf.canvas_zoom || 1;
                dfApplyTransform();

                // Create nodes
                (nodes || []).forEach(n => {
                    const node = {
                        id: n.id,
                        clipId: n.clip_id,
                        title: n.clip_title || 'Untitled',
                        modelName: n.model_name || 'Unknown',
                        videoUrl: n.video_url || '',
                        thumbnail: n.thumbnail || '',
                        tags: Array.isArray(n.tags) ? n.tags : [],
                        x: n.pos_x,
                        y: n.pos_y,
                    };
                    DF.nodes.push(node);
                    dfRenderNode(node);
                });
                // Create edges
                (edges || []).forEach(e => {
                    DF.edges.push({ id: e.id, sourceId: e.source_node_id, targetId: e.target_node_id });
                });
                dfRenderAllEdges();
                dfUpdateEmptyHint();
                dfCloseWorkflowModal();
                showSuccessToast(`"${wf.name}" loaded ⚡`);
            } catch(e) {
                console.error('Dreamflow load error', e);
                showSuccessToast('Load failed — check console.');
            }
        }

        async function dfDeleteWorkflow(workflowId, event) {
            event.stopPropagation();
            if (!confirm('Delete this workflow permanently?')) return;
            await supabaseClient.from('studiohub_df_workflows').delete().eq('id', workflowId);
            if (DF.activeWorkflowId === workflowId) { dfClearCanvas(); DF.activeWorkflowId = null; }
            dfOpenWorkflowModal(); // refresh
        }

        // ---- Workflow Modal ----
        async function dfOpenWorkflowModal() {
            document.getElementById('dfWorkflowModal').classList.add('active');
            const listEl = document.getElementById('dfWorkflowList');
            listEl.innerHTML = '<div style="padding:30px;text-align:center;color:#334155;font-size:12px;font-weight:600;">Loading…</div>';
            try {
                const { data, error } = await supabaseClient.from('studiohub_df_workflows').select('*').order('updated_at', { ascending: false });
                if (!data || data.length === 0) {
                    listEl.innerHTML = '<div style="padding:30px;text-align:center;color:#334155;font-size:12px;font-weight:600;">No saved workflows yet. Save your first one below!</div>';
                    return;
                }
                listEl.innerHTML = data.map(wf => `
                    <div class="df-workflow-item" onclick="dfLoadWorkflow('${wf.id}')">
                        <div class="df-workflow-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 10.5l6-3M9 13.5l6 3"/></svg>
                        </div>
                        <div class="df-workflow-info">
                            <div class="df-workflow-name">${wf.name || 'Untitled'}</div>
                            <div class="df-workflow-meta">Updated ${new Date(wf.updated_at).toLocaleDateString()}</div>
                        </div>
                        <button class="df-workflow-del" onclick="dfDeleteWorkflow('${wf.id}', event)" title="Delete">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
                        </button>
                    </div>
                `).join('');
            } catch(e) {
                listEl.innerHTML = '<div style="padding:30px;text-align:center;color:#ff6b6b;font-size:12px;font-weight:600;">Error loading workflows.</div>';
            }
        }

        function dfCloseWorkflowModal() {
            document.getElementById('dfWorkflowModal').classList.remove('active');
        }

        async function dfSaveNewWorkflow() {
            const name = document.getElementById('dfNewWorkflowName').value.trim() || 'My Workflow';
            DF.activeWorkflowId = null; // force create new
            const origPrompt = window.prompt;
            window.prompt = () => name;
            await dfSaveWorkflow();
            window.prompt = origPrompt;
            document.getElementById('dfNewWorkflowName').value = '';
            dfOpenWorkflowModal();
        }

        // Close workflow modal on backdrop click
        document.getElementById('dfWorkflowModal').addEventListener('click', function(e) {
            if (e.target === this) dfCloseWorkflowModal();
        });

        // ---- Inject "Add to Workflow" button into clip cards ----
        function dfInjectAddToWorkflowButtons() {
            // Inject into ytClipsGrid cards via mutation-style approach in renderYTClipsGrid
            // This patches openYTPlayer to add button to player modal
        }

        // Patch renderYTClipsGrid to add "Add to Workflow" button
        (function() {
            const origRender = window.renderYTClipsGrid;
            if (origRender) {
                window.renderYTClipsGrid = function(clearFirst) {
                    origRender(clearFirst);
                    // Add buttons to freshly rendered cards
                    setTimeout(() => {
                        document.querySelectorAll('#ytClipsGrid > div').forEach(card => {
                            if (card.querySelector('.df-add-to-workflow-btn')) return; // already has button
                            // Find clip id from onclick attr of title/video
                            const clickEl = card.querySelector('[onclick*="openYTPlayer"]');
                            if (!clickEl) return;
                            const match = clickEl.getAttribute('onclick').match(/openYTPlayer\((\d+)\)/);
                            if (!match) return;
                            const clipId = match[1];
                            const footer = card.querySelector('.flex.flex-col.min-w-0');
                            if (footer) {
                                const btn = document.createElement('button');
                                btn.className = 'df-add-to-workflow-btn';
                                btn.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M12 5v14M5 12h14"/></svg> Add to Workflow';
                                btn.style.marginTop = '6px';
                                btn.onclick = (e) => { e.stopPropagation(); dfAddClipToWorkflow(clipId); };
                                footer.appendChild(btn);
                            }
                        });
                    }, 100);
                };
            }
        })();

        // Patch openYTPlayer to add "Add to Workflow" button in player modal
        (function() {
            const origOpen = window.openYTPlayer;
            if (origOpen) {
                window.openYTPlayer = function(clipId) {
                    origOpen(clipId);
                    setTimeout(() => {
                        const modal = document.getElementById('ytPlayerModal');
                        if (!modal) return;
                        if (modal.querySelector('.df-add-to-workflow-btn')) return;
                        const actionsArea = modal.querySelector('.flex.gap-2') || modal.querySelector('.flex.items-center.gap-2');
                        if (actionsArea) {
                            const btn = document.createElement('button');
                            btn.className = 'df-add-to-workflow-btn';
                            btn.innerHTML = '⚡ Add to Workflow';
                            btn.onclick = () => dfAddClipToWorkflow(clipId);
                            actionsArea.appendChild(btn);
                        }
                    }, 200);
                };
            }
        })();

