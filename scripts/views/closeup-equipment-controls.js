
(function(){
 function setup(){
  const bar=document.querySelector('#closeUpView .cu-avatar-bar');if(!bar||document.getElementById('cuEquipmentLink'))return;
  const btn=document.createElement('button');btn.id='cuEquipmentLink';btn.type='button';btn.innerHTML='◈ &nbsp; View Model Equipment';btn.title='Open the equipment profile of the currently selected model';
  bar.insertAdjacentElement('beforebegin',btn);
  btn.addEventListener('click',()=>{
   const selected=typeof currentActiveModelData!=='undefined'?currentActiveModelData:null;
   if(!selected?.id){alert('Select a model first.');return;}
   window.eqRequestedModelId=String(selected.id);
   const nav=document.querySelector('.nav-item[data-target="equipmentView"]');
   if(nav)nav.click();else alert('Model Equipment page is unavailable.');
  });
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

;

/* Add +/- controls to the existing slider rows; reuse existing persistence handlers. */
(function(){
  function updateButtons(row){
    const input=row.querySelector('input[type="range"]');
    if(!input)return;
    const v=Number(input.value);
    row.querySelectorAll('.rating-stepper button').forEach(b=>{b.disabled=b.dataset.delta==='-1'?v<=0:v>=100;});
  }
  function setup(){
    document.querySelectorAll('#closeUpView .reference-balance .rating-compact-row, #closeUpView .reference-skills .rating-compact-row').forEach(row=>{
      if(row.querySelector('.rating-stepper'))return;
      const input=row.querySelector('input[type="range"]');
      if(!input)return;
      const wrap=document.createElement('div');wrap.className='rating-stepper';
      for(const [label,delta] of [['−',-1],['+',1]]){
        const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.delta=String(delta);
        b.title=(delta>0?'Increase':'Decrease')+' by 1%';
        b.addEventListener('click',()=>{
          const next=Math.max(0,Math.min(100,Number(input.value)+delta));
          input.value=next;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          updateButtons(row);
        });
        wrap.appendChild(b);
      }
      row.appendChild(wrap);
      input.addEventListener('input',()=>updateButtons(row));
      updateButtons(row);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
  /* Model navigation updates slider values programmatically; refresh button bounds. */
  const observer=new MutationObserver(()=>document.querySelectorAll('#closeUpView .rating-compact-row').forEach(updateButtons));
  document.addEventListener('DOMContentLoaded',()=>{const view=document.getElementById('closeUpView');if(view)observer.observe(view,{subtree:true,characterData:true,childList:true});});
})();
