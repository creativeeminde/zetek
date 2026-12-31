        // ==========================================
        // LAZY LOADING & RENDER STATE ENGINE
        // ==========================================
        const renderState = {
            gallery: { items: [], index: 0, chunkSize: 24, containerId: 'modelsGrid' },
            assets: { items: [], index: 0, chunkSize: 20, containerId: 'globalAssetsGrid' },
            fullAssets: { items: [], index: 0, chunkSize: 20, containerId: 'fullAssetsGridInner' },
            fullClips: { items: [], index: 0, chunkSize: 12, containerId: 'fullClipsGridInner' }
        };

        const videoPlaybackObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) safePlayVideo(entry.target);
                else safePauseVideo(entry.target);
            });
        }, { rootMargin: '0px', threshold: 0.1 });

        const globalIntersectionObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    if (entry.target.classList.contains('sentinel')) {
                        const type = entry.target.getAttribute('data-type');
                        renderMore(type);
                    } else if (entry.target.classList.contains('lazy-media')) {
                        const el = entry.target;
                        const src = el.getAttribute('data-src');
                        if (src) {
                            if (!el.hasAttribute('loading') && el.tagName === 'IMG') el.setAttribute('loading', 'lazy');
                            el.src = src;
                            el.removeAttribute('data-src');
                            el.onload = () => el.classList.add('loaded');
                            if (el.tagName === 'VIDEO') {
                                el.load(); 
                                el.classList.add('loaded');
                                if (el.classList.contains('gallery-video')) videoPlaybackObserver.observe(el);
                            }
                        }
                        observer.unobserve(el);
                    }
                }
            });
        }, { rootMargin: '350px' });

        function optimizeMediaUrl(url, isVideo = false, width = null) {
            if (!url) return '';
            if (url.startsWith('data:')) return url;
            try {
                const u = new URL(url);
                ['t', 'cb', 'v', 'timestamp', 'nocache'].forEach(param => u.searchParams.delete(param));
                if (!isVideo) {
                    if (!url.includes('.avif') && !url.includes('.webp')) u.searchParams.set('format', 'avif');
                    if (width) { u.searchParams.set('tr', `w-${width}`); u.searchParams.set('w', width); }
                }
                return u.toString();
            } catch(e) { return url; }
        }
        function scrollCarousel(direction) {
    const carousel = document.getElementById('clipsModelCarousel');
    if (carousel) {
        const scrollAmount = 300; // Adjust how far arrows scroll
        carousel.scrollBy({ left: direction * scrollAmount, behavior: 'smooth' });
    }
}

function initCarouselDrag() {
    const slider = document.getElementById('clipsModelCarousel');
    if (!slider) return;
    
    let isDown = false;
    let startX;
    let scrollLeft;
    let isDragging = false;

    slider.addEventListener('mousedown', (e) => {
        isDown = true;
        isDragging = false;
        slider.classList.add('cursor-grab');
        slider.classList.remove('snap-x', 'scroll-smooth'); // Disable snap while dragging
        startX = e.pageX - slider.offsetLeft;
        scrollLeft = slider.scrollLeft;
    });

    slider.addEventListener('mouseleave', () => {
        isDown = false;
        slider.classList.remove('cursor-grab');
        slider.classList.add('snap-x', 'scroll-smooth');
    });

    slider.addEventListener('mouseup', () => {
        isDown = false;
        slider.classList.remove('cursor-grab');
        slider.classList.add('snap-x', 'scroll-smooth');
    });

    slider.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - slider.offsetLeft;
        const walk = (x - startX) * 2; // Scroll speed multiplier
        if (Math.abs(walk) > 5) isDragging = true; // Mark as drag if moved enough
        slider.scrollLeft = scrollLeft - walk;
    });

    // Prevent avatar click if the user was just dragging
    slider.addEventListener('click', (e) => {
        if (isDragging) {
            e.stopPropagation();
            e.preventDefault();
        }
    }, true); 
}

        function renderMore(type) {
            const state = renderState[type];
            if (!state) return;
            const sentinel = document.getElementById(type + 'Sentinel');
            
            if (state.index >= state.items.length) {
                if (sentinel) sentinel.style.display = 'none';
                return;
            }
            if (sentinel) sentinel.style.display = 'block';

            let htmlChunk = '';
            const end = Math.min(state.index + state.chunkSize, state.items.length);
            
            for (let i = state.index; i < end; i++) {
                const item = state.items[i];
                if (type === 'gallery') htmlChunk += generateGalleryCardHTML(item);
                else if (type === 'assets') htmlChunk += generateGlobalAssetCardHTML(item, i);
                else if (type === 'fullAssets') htmlChunk += generateFullAssetMasonryHTML(item, i);
                else if (type === 'fullClips') htmlChunk += generateClipCardHTML(item, i);
            }

            const container = document.getElementById(state.containerId);
            if (container) {
                container.insertAdjacentHTML('beforeend', htmlChunk);
                container.querySelectorAll('.lazy-media:not(.observed)').forEach(el => {
                    el.classList.add('observed');
                    globalIntersectionObserver.observe(el);
                });
            }
            state.index = end;
        }

        function setupSentinels() {
            document.querySelectorAll('.sentinel').forEach(s => globalIntersectionObserver.observe(s));
        }

