        // ============================================================
        // MOBILE ONLYCLIPS FIX — JavaScript patches
        // All patches are mobile-only; desktop behaviour is untouched
        // ============================================================

        (function() {
            'use strict';

            // ── Detect mobile ────────────────────────────────────────
            function isMobile() {
                return window.innerWidth <= 767;
            }

            // ── FIX A: Make video thumbnails show on iOS/Android ────
            // iOS does NOT auto-load video metadata, so video elements
            // show a black box.  We seek to 0.1 s to force a frame.
            function fixVideoThumbnails() {
                const videos = document.querySelectorAll('#ytClipsGrid video');
                videos.forEach(function(vid) {
                    if (vid._mobilePosterFixed) return;
                    vid._mobilePosterFixed = true;

                    function trySeek() {
                        // Only seek if not already playing (avoid disrupting hover-play)
                        if (!vid.paused) return;
                        if (vid.readyState >= 1 && vid.duration > 0) {
                            vid.currentTime = 0.1;
                        }
                    }

                    // Trigger preload
                    if (vid.preload === 'none') {
                        vid.preload = 'metadata';
                    }

                    if (vid.readyState >= 1) {
                        trySeek();
                    } else {
                        vid.addEventListener('loadedmetadata', trySeek, { once: true });
                        // iOS sometimes needs a load() call
                        try { vid.load(); } catch(e) {}
                    }
                });
            }

            // Run thumbnail fix when clips are rendered
            // Patch renderYTClipsGrid to run the fix after each render
            var _origRenderYTClipsGrid = window.renderYTClipsGrid;
            if (typeof _origRenderYTClipsGrid === 'function') {
                window.renderYTClipsGrid = function(clearFirst) {
                    _origRenderYTClipsGrid.apply(this, arguments);
                    if (isMobile()) {
                        // Defer slightly so DOM is ready
                        setTimeout(fixVideoThumbnails, 100);
                    }
                };
            }

            // Also fix thumbnails whenever new videos appear in ytClipsGrid
            if (window.MutationObserver) {
                var thumbObserver = new MutationObserver(function(mutations) {
                    if (!isMobile()) return;
                    var hasNewVideos = mutations.some(function(m) {
                        return Array.from(m.addedNodes).some(function(n) {
                            return n.nodeType === 1 && (n.tagName === 'VIDEO' || n.querySelector && n.querySelector('video'));
                        });
                    });
                    if (hasNewVideos) {
                        setTimeout(fixVideoThumbnails, 80);
                    }
                });
                // Start observing once DOM is ready
                document.addEventListener('DOMContentLoaded', function() {
                    var grid = document.getElementById('ytClipsGrid');
                    if (grid) {
                        thumbObserver.observe(grid, { childList: true, subtree: true });
                    }
                });
            }

            // ── FIX B: openYTPlayer — mobile-safe tap handling ───────
            // On iOS, tapping a <div> with onclick doesn't always fire if
            // a child <video> or button captures the event first.
            // We patch openYTPlayer to ensure it always works on mobile.
            var _origOpenYTPlayer = window.openYTPlayer;
            if (typeof _origOpenYTPlayer === 'function') {
                window.openYTPlayer = function(id) {
                    // Always call the original — but also ensure modal is visible
                    _origOpenYTPlayer.apply(this, arguments);

                    if (!isMobile()) return;

                    var modal = document.getElementById('ytPlayerModal');
                    if (!modal) return;

                    // Force display on mobile — the generic .modal rule uses
                    // display:flex but may be overridden on some mobile browsers
                    modal.style.display = 'flex';
                    modal.style.flexDirection = 'column';
                    modal.style.overflowY = 'auto';
                    modal.style.webkitOverflowScrolling = 'touch';

                    // Scroll to top of modal
                    modal.scrollTop = 0;

                    // Ensure video plays (iOS requires user gesture)
                    var vid = document.getElementById('ytPlayerVideo');
                    if (vid && vid.src) {
                        var playPromise = vid.play();
                        if (playPromise && playPromise.catch) {
                            playPromise.catch(function() {
                                // Autoplay blocked — show play button overlay
                                vid.controls = true;
                            });
                        }
                    }
                };
            }

            // ── FIX C: Delegate tap from thumbnail container to openYTPlayer ─
            // On mobile, we add a touch-based delegation so tapping anywhere
            // on the clip thumbnail fires openYTPlayer even if events are absorbed
            // by the <video> element.
            document.addEventListener('touchend', function(e) {
                if (!isMobile()) return;

                // Walk up the touch target tree looking for a clip thumbnail container
                var target = e.target;
                var maxDepth = 6;
                while (target && maxDepth-- > 0) {
                    // Is this the thumbnail clickable div inside a clip card?
                    if (target.getAttribute && target.getAttribute('onclick') && target.getAttribute('onclick').indexOf('openYTPlayer') === 0) {
                        // Already has onclick — let it fire naturally
                        return;
                    }
                    // Is this the thumbnail container (div.relative.w-full.aspect-video) inside a [data-clip-id] card?
                    if (target.classList && target.classList.contains('aspect-video') && target.closest && target.closest('[data-clip-id]')) {
                        var card = target.closest('[data-clip-id]');
                        if (card) {
                            var clipId = card.getAttribute('data-clip-id');
                            // Don't fire if user tapped an action button (edit/bookmark)
                            var tappedButton = e.target.closest('button');
                            if (!tappedButton && clipId) {
                                e.preventDefault();
                                e.stopPropagation();
                                if (typeof openYTPlayer === 'function') {
                                    openYTPlayer(parseInt(clipId));
                                }
                            }
                        }
                        return;
                    }
                    target = target.parentElement;
                }
            }, { passive: false });

            // ── FIX D: closeYTPlayer on mobile — also reset modal styles ─
            var _origCloseYTPlayer = window.closeYTPlayer;
            if (typeof _origCloseYTPlayer === 'function') {
                window.closeYTPlayer = function() {
                    _origCloseYTPlayer.apply(this, arguments);
                    if (!isMobile()) return;
                    var modal = document.getElementById('ytPlayerModal');
                    if (modal) {
                        modal.style.display = '';
                        modal.style.flexDirection = '';
                        modal.style.overflowY = '';
                        modal.style.webkitOverflowScrolling = '';
                    }
                };
            }

            // ── FIX E: clipsView display mode fix ────────────────────
            // On mobile the sidebar scrolls naturally with the page, so we
            // let clipsView grow to fit content (no overflow:hidden trap).
            var _origNavSwitch = null;
            document.addEventListener('DOMContentLoaded', function() {
                // Hook the clipsView nav button
                var clipsBtn = document.querySelector('.nav-item[data-target="clipsView"]');
                if (clipsBtn) {
                    clipsBtn.addEventListener('click', function() {
                        if (!isMobile()) return;
                        setTimeout(function() {
                            var view = document.getElementById('clipsView');
                            if (view) {
                                view.style.display = 'flex';
                                view.style.flexDirection = 'column';
                                // Restore the mobile CSS values that were neutralised
                                // when a different tab was last active.
                                view.style.minHeight = '';
                                view.style.height    = '';
                                // Do NOT set overflow:hidden — sidebar must scroll off-screen naturally
                                view.style.overflow = '';
                                view.style.overflowX = 'hidden';
                            }
                            var scroll = document.getElementById('clipsMainScroll');
                            if (scroll) {
                                // Let main content flow naturally; page-level scroll handles it
                                scroll.style.overflowY = 'visible';
                                scroll.style.webkitOverflowScrolling = '';
                            }
                            // Trigger thumbnail fix after clips render
                            setTimeout(fixVideoThumbnails, 500);
                        }, 50);
                    });
                }
            });

            // ── FIX F: Hero section — fix click on mobile ────────────
            // heroCardHtml uses onclick="openYTPlayer(id)" on the .hero-shell div
            // On mobile we add a touchend fallback
            document.addEventListener('touchend', function(e) {
                if (!isMobile()) return;
                var shell = e.target.closest && e.target.closest('.hero-shell');
                if (!shell) return;
                var onclickAttr = shell.getAttribute('onclick');
                if (onclickAttr && onclickAttr.indexOf('openYTPlayer') === 0) {
                    // Let the onclick fire naturally
                    return;
                }
                // Walk up to find onclick
                var el = e.target;
                while (el && el !== shell) {
                    var oc = el.getAttribute && el.getAttribute('onclick');
                    if (oc && oc.indexOf('openYTPlayer') === 0) return; // natural onclick
                    el = el.parentElement;
                }
            }, { passive: true });

            // ── FIX G: Periodic thumbnail refresh on mobile ──────────
            // Run once after page init completes
            window.addEventListener('load', function() {
                if (isMobile()) {
                    setTimeout(fixVideoThumbnails, 1500);
                }
            });

        })();

        // ══════════════════════════════════════════════════════════════════════
        // FINAL MOBILE FIXES BLOCK
        // Re-renders categories when viewport crosses the mobile breakpoint,
        // and bootstraps lazy clip thumbs on initial page load.
        // ══════════════════════════════════════════════════════════════════════
        (function() {
            'use strict';

            // ── Re-render category sidebar when layout mode switches ──────────
            var _lastCatLayoutMobile = null;
            window.addEventListener('resize', function() {
                var nowMobile = window.innerWidth <= 767;
                if (nowMobile !== _lastCatLayoutMobile) {
                    _lastCatLayoutMobile = nowMobile;
                    if (typeof renderCategorySidebar === 'function') {
                        renderCategorySidebar();
                    }
                }
            });

            // ── Bootstrap lazy thumbs on DOMContentLoaded ────────────────────
            document.addEventListener('DOMContentLoaded', function() {
                // Lazy thumbs for any clips already in the DOM
                if (typeof initLazyClipThumbs === 'function') {
                    setTimeout(initLazyClipThumbs, 500);
                }
            });

            // ── Ensure categories show when clipsView is first visible ────────
            // The main nav click handler may fire before Supabase resolves.
            // Poll once after load in case the tab was active from the start.
            window.addEventListener('load', function() {
                setTimeout(function() {
                    var clipsView = document.getElementById('clipsView');
                    if (!clipsView || clipsView.classList.contains('hidden')) return;
                    var nav = document.getElementById('categorySidebarNav');
                    if (!nav) return;
                    var noButtons = nav.querySelectorAll('button').length === 0;
                    var stillLoading = nav.innerHTML.includes('Loading categories');
                    if ((noButtons || stillLoading) && typeof fetchCategories === 'function') {
                        fetchCategories();
                    }
                }, 1000);
            });

        })();

    