
function toggleMoreNav(force) {
 const menu=document.getElementById('moreNavMenu'), toggle=document.getElementById('moreNavToggle');
 const open=typeof force==='boolean'?force:menu.classList.contains('hidden');
 menu.classList.toggle('hidden',!open); toggle.setAttribute('aria-expanded',String(open));
}
document.addEventListener('click',function(e){
 if(e.target.closest('#moreNavMenu .nav-item')) toggleMoreNav(false);
 else if(!e.target.closest('#moreNavWrap')) toggleMoreNav(false);
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')toggleMoreNav(false)});
