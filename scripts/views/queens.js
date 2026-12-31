        // ==========================================
        // QUEENS VIEW — top-rated models (≥90)
        // ==========================================
        function renderQueensView() {
            const row         = document.getElementById('queensScrollRow');
            const emptyState  = document.getElementById('queensEmptyState');
            const countBadge  = document.getElementById('queensCountBadge');
            const countText   = document.getElementById('queensCountText');
            if (!row) return;

            // Filter: rating_hotness >= 90, sorted highest first
            const queens = allLoadedCards
                .filter(c => (c.rating_hotness ?? 0) >= 90)
                .sort((a, b) => (b.rating_hotness ?? 0) - (a.rating_hotness ?? 0));

            if (queens.length === 0) {
                row.innerHTML = '';
                row.classList.add('hidden');
                emptyState.classList.remove('hidden');
                if (countBadge) { countBadge.classList.add('hidden'); }
                return;
            }

            emptyState.classList.add('hidden');
            row.classList.remove('hidden');
            if (countBadge) {
                countBadge.classList.remove('hidden');
                countBadge.classList.add('inline-flex');
                countText.textContent = queens.length + (queens.length === 1 ? ' Queen' : ' Queens');
            }

            // Build star string based on rating bracket
            function getStars(rating) {
                if (rating >= 98) return 5;
                if (rating >= 95) return 4;
                if (rating >= 93) return 3;
                if (rating >= 91) return 2;
                return 1;
            }

            row.innerHTML = queens.map(card => {
                const rating   = card.rating_hotness ?? 0;
                const imgUrl   = optimizeMediaUrl(card.main_image_url, false, 600);
                const stars    = getStars(rating);
                const starHTML = Array.from({ length: 5 }, (_, i) =>
                    `<span class="queen-star" style="opacity:${i < stars ? 1 : 0.2}">★</span>`
                ).join('');

                return `
                    <div class="queen-card" onclick="openModelById(${card.id})" title="${card.title || ''}">
                        <div class="queen-card-glow"></div>
                        <img class="queen-card-img lazy-media opacity-0"
                             data-src="${imgUrl}"
                             alt="${card.title || 'Queen'}"
                             loading="lazy"
                             decoding="async">
                        <div class="queen-card-shimmer"></div>
                        <div class="queen-card-overlay"></div>
                        <div class="queen-crown-badge">👑</div>
                        <div class="queen-rating-badge">${rating}%</div>
                        <div class="queen-card-footer">
                            <div class="queen-card-name">${card.title || 'Unknown'}</div>
                            
                        </div>
                    </div>
                `;
            }).join('');

            // Lazy-load images via the global intersection observer
            row.querySelectorAll('.lazy-media').forEach(el => {
                if (typeof globalIntersectionObserver !== 'undefined') {
                    globalIntersectionObserver.observe(el);
                } else {
                    // Fallback: load immediately
                    if (el.dataset.src) { el.src = el.dataset.src; el.classList.add('loaded'); }
                }
            });
        }

        // Also refresh Queens when ratings are saved
        (function() {
            const origScheduleRatingSave = window.scheduleRatingSave;
            if (typeof scheduleRatingSave === 'function') {
                const _orig = scheduleRatingSave;
                window.scheduleRatingSave = function() {
                    _orig.apply(this, arguments);
                    // Debounce queens refresh alongside the rating save debounce
                    clearTimeout(window._queensRefreshTimer);
                    window._queensRefreshTimer = setTimeout(renderQueensView, 1200);
                };
            }
        })();

