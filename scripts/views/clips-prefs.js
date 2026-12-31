
// OnlyClips browse preferences; sorting happens at the database level before pagination.
window.onlyClipsSortOrder = localStorage.getItem('onlyClipsSortOrder') === 'oldest' ? 'oldest' : 'newest';
function setOnlyClipsSort(value) {
 window.onlyClipsSortOrder = value === 'oldest' ? 'oldest' : 'newest';
 localStorage.setItem('onlyClipsSortOrder', window.onlyClipsSortOrder);
 if (typeof fetchYTClips === 'function') fetchYTClips(true);
}
function toggleOnlyClipsFeatured(show) {
 localStorage.setItem('onlyClipsShowFeatured', show ? '1' : '0');
 const hero = document.getElementById('clipsHeroSection');
 if (hero) hero.style.display = show ? '' : 'none';
}
document.addEventListener('DOMContentLoaded', () => {
 const sort = document.getElementById('onlyClipsSort');
 if (sort) sort.value = window.onlyClipsSortOrder;
 const show = localStorage.getItem('onlyClipsShowFeatured') !== '0';
 const toggle = document.getElementById('onlyClipsFeaturedToggle');
 if (toggle) toggle.checked = show;
 toggleOnlyClipsFeatured(show);
});
