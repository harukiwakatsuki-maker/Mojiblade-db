// Uniform tracks need fractional CSS widths: offsetLeft/offsetWidth round to
// pixels and otherwise center cloned stage cards differently from value cards.
export function carouselOffset(viewport,track,card,index,drag=0){
 const style=globalThis.getComputedStyle?.(card),layout=globalThis.getComputedStyle?.(track),width=parseFloat(style?.width),gap=parseFloat(layout?.columnGap);
 const precise=width>0&&Number.isFinite(gap),itemWidth=precise?width:card.offsetWidth,left=precise?index*(width+gap):card.offsetLeft;
 const limit=itemWidth*.9,bounded=Number.isFinite(limit)?Math.max(-limit,Math.min(limit,drag)):drag;
 return (viewport.getBoundingClientRect?.().width??viewport.clientWidth)/2-left-itemWidth/2+bounded;
}
// Three identical sets preserve the direction at either end. Repositioning
// between equivalent clones is synchronous, even if transitionend never fires.
export function createValueCarousel(root,{values,label,value,onApply}){
 const count=values.length,viewport=root.querySelector('.value-window'),track=root.querySelector('.value-track'),dialog=root.closest?.('dialog');
 let index=values.indexOf(value),position=index+count,selected=value,gesture=null,suppress=0,applying=false;
 const buttons=[];
 function draw(offset=0){
  viewport.scrollLeft=0;
  buttons.forEach((b,i)=>{const nearby=Math.abs(i-position)<=1;b.dataset.active=String(i===position);b.setAttribute('aria-pressed',String(values[i%count]===selected));b.setAttribute('aria-hidden',String(!nearby));b.tabIndex=i===position?0:-1;b.inert=!nearby;});
  const b=buttons[position];if(b)track.style.transform=`translateX(${carouselOffset(viewport,track,b,position,offset)}px)`;
 }
 function instant(){track.classList.add('repositioning');draw();void track.offsetWidth;track.classList.remove('repositioning');}
 function releaseCapture(){if(gesture&&viewport.hasPointerCapture(gesture.id))viewport.releasePointerCapture(gesture.id);gesture=null;track.classList.remove('dragging');}
 function middle(){
  if(position===index+count)return;
  const focused=buttons.includes(globalThis.document?.activeElement);position=index+count;instant();if(focused&&!buttons[position].disabled)buttons[position].focus({preventScroll:true});
 }
 function commit(){
  const next=values[index];if(next===selected||buttons[position].disabled)return;
  const previous=selected;let accepted=false;applying=true;
  try{accepted=onApply(next)!==false;}catch(cause){const error=dialog?.querySelector?.('#stage-error');if(error)error.textContent=cause.message||'設定を切り替えられませんでした。';}finally{applying=false;}
  if(accepted){selected=next;draw();}else{selected=previous;index=values.indexOf(previous);position=index+count;instant();}
 }
 function move(amount){middle();index=(index+amount+count)%count;position+=amount;draw();commit();}
 for(const v of [...values,...values,...values]){
  const b=document.createElement('button');b.type='button';b.textContent=label(v);b.dataset.value=String(v);
  b.addEventListener('click',()=>{if(b.disabled||Date.now()<suppress)return;if(v===selected)return;index=values.indexOf(v);position=buttons.indexOf(b);draw();commit();});track.append(b);buttons.push(b);
 }
 root.querySelector('.value-prev').addEventListener('click',()=>move(-1));root.querySelector('.value-next').addEventListener('click',()=>move(1));
 track.addEventListener('transitionend',e=>{if(!gesture&&e.target===track&&e.propertyName==='transform')middle();});
 root.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();
  if(e.key==='Home'||e.key==='End'){index=e.key==='Home'?0:count-1;position=index+count;instant();commit();}else move(e.key==='ArrowLeft'?-1:1);
  if(!buttons[position].disabled)buttons[position].focus({preventScroll:true});
 });
 viewport.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false)return;releaseCapture();middle();suppress=0;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0};});
 viewport.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x;if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(e.clientY-gesture.y)){gesture.dx=dx;viewport.setPointerCapture(e.pointerId);track.classList.add('dragging');suppress=Date.now()+400;draw(dx);}});
 function release(e,cancel=false){if(!gesture||gesture.id!==e.pointerId)return;const dx=gesture.dx;releaseCapture();if(!cancel&&Math.abs(dx)>=40)move(dx<0?1:-1);else draw();}
 viewport.addEventListener('pointerup',e=>release(e));viewport.addEventListener('pointercancel',e=>release(e,true));viewport.addEventListener('scroll',()=>{viewport.scrollLeft=0;});
 const reset=()=>{releaseCapture();position=index+count;instant();};
 if(globalThis.ResizeObserver)new ResizeObserver(()=>{if(!dialog||dialog.open)reset();}).observe(viewport);
 dialog?.addEventListener('moji-game-settings-open',()=>{index=values.indexOf(selected);reset();});
 dialog?.addEventListener('close',()=>{if(!dialog.open)reset();});
 instant();
 return {update(next){if(!values.includes(next))return;if(selected!==next){selected=next;if(!applying){index=values.indexOf(next);reset();}}else if(!dialog?.open)reset();},cancel:reset};
}
