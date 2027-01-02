const pending=new WeakMap();
// Native disabled/inert/ARIA change now; opacity alone may finish 150ms later.
export function setReadyControlVisible(button,visible,{fade=true,afterPaint=false,reducedFade=false}={}){
 const previous=pending.get(button);
 if(!visible&&previous?.leaving&&fade)return;
 if(previous?.frame!=null)globalThis.cancelAnimationFrame?.(previous.frame);
 previous?.animation?.cancel();pending.delete(button);
 if(visible){button.hidden=false;button.inert=false;button.removeAttribute?.('aria-hidden');button.removeAttribute?.('aria-disabled');if(button.dataset)delete button.dataset.readyLeaving;button.style?.removeProperty?.('--ready-control-shadow');return;}
 const style=globalThis.getComputedStyle?.(button),opacity=Number(style?.opacity??1),shadow=style?.boxShadow||'none',wasHidden=button.hidden;
 button.inert=true;button.setAttribute?.('aria-hidden','true');button.setAttribute?.('aria-disabled','true');button.disabled=true;
 if(wasHidden||!fade||!button.animate||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&!reducedFade){button.hidden=true;if(button.dataset)delete button.dataset.readyLeaving;button.style?.removeProperty?.('--ready-control-shadow');return;}
 const item={leaving:true,animation:null,frame:null};pending.set(button,item);button.style?.setProperty?.('--ready-control-shadow',shadow);if(button.dataset)button.dataset.readyLeaving='true';
 const animation=button.animate([{opacity},{opacity:0}],{duration:150,easing:'ease-out',fill:'forwards'});item.animation=animation;
 // Boss rendering/recording startup can block consecutive frames. Advance
 // opacity only as frames can paint, rather than spending 150ms off-screen.
 if(afterPaint&&globalThis.requestAnimationFrame&&animation.pause&&animation.finish){
  animation.pause();let elapsed=0,last=null;
  const step=now=>{
   if(pending.get(button)!==item)return;item.frame=null;
   if(last!==null)elapsed=Math.min(150,elapsed+Math.max(0,Math.min(now-last,1000/60)));last=now;
   animation.currentTime=elapsed;
   if(elapsed>=150-1e-6){animation.finish();return;}
   item.frame=requestAnimationFrame(step);
  };
  item.frame=requestAnimationFrame(step);
 }
 animation.finished.then(()=>{if(pending.get(button)!==item)return;button.hidden=true;if(button.dataset)delete button.dataset.readyLeaving;button.style?.removeProperty?.('--ready-control-shadow');pending.delete(button);animation.cancel();}).catch(()=>{});
}
