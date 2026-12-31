
(function(){
 function setup(){
  document.querySelectorAll('[data-home-target]').forEach(function(tile){
   tile.addEventListener('click',function(){
    var nav=document.querySelector('.nav-item[data-target="'+tile.getAttribute('data-home-target')+'"]');
    if(nav)nav.click();
   });
  });
  // Start on Home rather than Models, after the application's own navigation handlers are installed.
  var home=document.querySelector('.nav-item[data-target="homeView"]');
  if(home)home.click();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(setup,0)});
 else setTimeout(setup,0);
})();
