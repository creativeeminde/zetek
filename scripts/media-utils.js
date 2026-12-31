
        // ==========================================
        // VIDEO HOVER UTILITIES
        // ==========================================
        window.safePlayVideo = function(vid) {
            if (!vid) return;
            vid._playPromise = vid.play();
            if (vid._playPromise !== undefined) {
                vid._playPromise.catch(error => { /* Suppress AbortError */ });
            }
        };

        window.safePauseVideo = function(vid) {
            if (!vid) return;
            if (vid._playPromise !== undefined) {
                vid._playPromise.then(() => {
                    vid.pause();
                }).catch(() => {
                    vid.pause();
                });
            } else {
                vid.pause();
            }
        };

