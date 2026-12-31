
/* StudioHub performance: pause media outside the visible view without removing nodes. */
(function(){
  'use strict';
  let currentTarget = 'homeView';
  const suspended = new WeakSet();
  function insideActiveOverlay(video) {
    return !!video.closest('.modal.active, [role="dialog"]:not(.hidden)');
  }
  function stopInactiveMedia() {
    document.querySelectorAll('video').forEach(video => {
      const section = video.closest('.view-section');
      const inactive = (section && (section.id !== currentTarget || section.classList.contains('hidden'))) || document.hidden;
      if (!inactive || insideActiveOverlay(video)) return;
      if (!video.paused) { try { video.pause(); } catch(e) {} }
      // Preserve src and playback position so reopening the tab works normally.
      if (video.preload === 'auto') video.preload = 'metadata';
      suspended.add(video);
    });
  }
  let scheduled = false;
  function scheduleSweep(){
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled=false; stopInactiveMedia(); }, 120);
  }
  window.studioMediaOptimizer = {
    beforeNavigate(target) { currentTarget=target; scheduleSweep(); },
    sweep: scheduleSweep
  };
  document.addEventListener('visibilitychange', scheduleSweep);
  document.addEventListener('play', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    const section=video.closest('.view-section');
    if ((document.hidden || (section && section.id !== currentTarget)) && !insideActiveOverlay(video)) {
      try {video.pause();} catch(e){}
    }
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    // Observe only added/removed elements, not attributes (which change frequently).
    const root=document.querySelector('main') || document.body;
    const observer=new MutationObserver(scheduleSweep);
    observer.observe(root,{childList:true,subtree:true});
    scheduleSweep();
  });
})();
