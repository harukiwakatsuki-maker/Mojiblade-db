// Shared motion for centered HOME dialogs. Anchored skin pickers retain their own origin.
export function createDialogMotion({reducedMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true}={}){
 const closing=new WeakSet(),opening=new WeakMap();
 const animate=dialog=>!reducedMotion()&&typeof dialog.animate==='function';
 return {
  show(dialog){
   if(dialog.open||closing.has(dialog))return;
   dialog.showModal();
   if(animate(dialog)){
    const animation=dialog.animate([{opacity:0,transform:'translate(-50%,calc(-50% + 12px)) scale(.96)'},{opacity:1,transform:'translate(-50%,-50%)'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
    opening.set(dialog,animation);animation.finished.catch(()=>{});
   }
  },
  async close(dialog){
   if(!dialog.open||closing.has(dialog))return;closing.add(dialog);opening.get(dialog)?.cancel();
   if(animate(dialog))try{await dialog.animate([{opacity:1,transform:'translate(-50%,-50%)'},{opacity:0,transform:'translate(-50%,calc(-50% + 8px)) scale(.97)'}],{duration:150,easing:'ease-in'}).finished;}catch{}
   dialog.close();closing.delete(dialog);
  }
 };
}
