
/* Runway fullscreen uses the browser Fullscreen API, matching Equipment behavior. */
(()=>{
  const runway=document.getElementById('runwayView');
  const button=document.getElementById('runwayFullscreenBtn');
  if(!runway||!button)return;
  button.addEventListener('click',async event=>{
    event.stopPropagation();
    try {
      if(document.fullscreenElement===runway) await document.exitFullscreen();
      else {
        if(document.fullscreenElement) await document.exitFullscreen();
        await runway.requestFullscreen();
      }
    } catch(error) {console.error('Runway fullscreen failed:',error);}
  });
  // The Fullscreen API only paints descendants of the fullscreen element.
  // Move existing popups (not clones) into Runway while fullscreen, then back
  // to body on exit. This preserves all listeners, playback and viewer state.
  const popups=['runwayVideoPopup','runwayImagePopup'].map(id=>document.getElementById(id)).filter(Boolean);
  function syncPopupLayer(){
    const parent=document.fullscreenElement===runway ? runway : document.body;
    for(const popup of popups){if(popup.parentElement!==parent)parent.appendChild(popup);}
  }
  document.addEventListener('fullscreenchange',()=>{
    syncPopupLayer();
    const active=document.fullscreenElement===runway;
    button.textContent=active?'⤢ Exit Fullscreen':'⛶ Fullscreen';
    button.setAttribute('aria-label',active?'Exit fullscreen Runway':'Enter fullscreen Runway');
    button.title=active?'Exit fullscreen Runway':'Fullscreen Runway';
  });
})();

;

/* Preserve source proportions while making the media touch the frame bottom. */
(()=>{
 const runway=document.getElementById('runwayView');
 const carousel=document.getElementById('runwayCarouselContainer');
 if(!runway||!carousel)return;
 function fit(){
  if(document.fullscreenElement!==runway)return;
  const height=carousel.getBoundingClientRect().height;
  if(!height)return;
  carousel.querySelectorAll('.runway-item').forEach(slide=>{
   const media=slide.querySelector('video,img');
   if(!media)return;
   const w=media.tagName==='VIDEO'?media.videoWidth:media.naturalWidth;
   const h=media.tagName==='VIDEO'?media.videoHeight:media.naturalHeight;
   const ratio=w>0&&h>0?w/h:9/16;
   slide.style.setProperty('--runway-exact-width',`${height*ratio}px`);
  });
 }
 carousel.addEventListener('loadedmetadata',fit,true);
 carousel.addEventListener('load',fit,true);
 document.addEventListener('fullscreenchange',()=>requestAnimationFrame(fit));
 window.addEventListener('resize',fit);
 new MutationObserver(()=>{if(document.fullscreenElement===runway)requestAnimationFrame(fit)}).observe(carousel,{childList:true});
})();
