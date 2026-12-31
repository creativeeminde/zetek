
(()=>{
const frame=document.getElementById('ocVideoFrame'),surface=document.getElementById('ocVideoSurface'),video=document.getElementById('ytPlayerVideo');
if(!frame||!surface||!video)return;
const state={zoom:1,x:0,y:0,drag:false,pointer:null,startX:0,startY:0,baseX:0,baseY:0};
const active=()=>document.fullscreenElement===frame;
function apply(){video.style.transform=`translate3d(${state.x}px,${state.y}px,0) scale(${state.zoom})`;document.getElementById('ocZoomLabel').textContent=Math.round(state.zoom*100)+'%';surface.classList.toggle('oc-can-drag',active()&&state.zoom>1)}
window.ocZoomBy=(amount)=>{if(!active())return;state.zoom=Math.max(1,Math.min(5,Math.round((state.zoom+amount)*100)/100));if(state.zoom===1){state.x=0;state.y=0}apply()};
window.ocResetZoom=()=>{state.zoom=1;state.x=0;state.y=0;apply()};
window.ocToggleFullscreen=async()=>{try{if(active())await document.exitFullscreen();else await frame.requestFullscreen()}catch(err){console.warn('OnlyClips fullscreen unavailable',err)}};
frame.addEventListener('fullscreenchange',()=>{document.getElementById('ocFullscreenButton').textContent=active()?'⤢ Exit':'⛶ Fullscreen';apply()});
document.addEventListener('fullscreenchange',()=>{document.getElementById('ocFullscreenButton').textContent=active()?'⤢ Exit':'⛶ Fullscreen';apply()});
surface.addEventListener('wheel',e=>{if(!active())return;e.preventDefault();window.ocZoomBy(e.deltaY<0?.1:-.1)},{passive:false});
surface.addEventListener('pointerdown',e=>{if(!active()||state.zoom<=1||e.target.closest('button'))return;state.drag=true;state.pointer=e.pointerId;state.startX=e.clientX;state.startY=e.clientY;state.baseX=state.x;state.baseY=state.y;surface.setPointerCapture(e.pointerId);surface.classList.add('oc-dragging')});
surface.addEventListener('pointermove',e=>{if(!state.drag||state.pointer!==e.pointerId)return;state.x=state.baseX+e.clientX-state.startX;state.y=state.baseY+e.clientY-state.startY;apply()});
function stop(){state.drag=false;state.pointer=null;surface.classList.remove('oc-dragging')}
surface.addEventListener('pointerup',stop);surface.addEventListener('pointercancel',stop);surface.addEventListener('lostpointercapture',stop);
document.addEventListener('keydown',e=>{if(!active()||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;let handled=true;switch(e.key){case '+':case '=':window.ocZoomBy(.25);break;case '-':case '_':window.ocZoomBy(-.25);break;case '0':window.ocResetZoom();break;default:handled=false}if(handled){e.preventDefault();e.stopImmediatePropagation()}},true);
// Existing OnlyClips source swaps retain the same video node and transform.
apply();
})();
