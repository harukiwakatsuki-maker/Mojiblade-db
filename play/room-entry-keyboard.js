// Keep keyboard avoidance local to the room-number dialog, never the game frame.
export function roomEntryBounds({height,baseline=height,visualHeight=height,visualTop=0,keyboardHeight=0}){
 const resized=visualHeight<baseline-80||height<baseline-80;
 const bottom=Math.min(height,resized?visualTop+visualHeight:height,keyboardHeight>0?height-keyboardHeight:height);
 const top=Math.max(12,visualTop+12);
 return {top,maxHeight:Math.max(52,bottom-top-12)};
}
export function mountRoomEntryKeyboard({dialog,input,host=globalThis}={}){
 if(!dialog||!input)return;
 let editing=false,baseline=host.innerHeight,width=host.innerWidth,frame=0;
 const clearLayout=()=>{dialog.removeAttribute('data-room-code-editing');dialog.style.removeProperty('--room-entry-height');dialog.style.removeProperty('--room-entry-offset');};
 const reset=()=>{editing=false;clearLayout();dialog.scrollTop=0;};
 const sync=()=>{
  frame=0;if(!editing||!dialog.open)return;
  if(Math.abs(host.innerWidth-width)>40){width=host.innerWidth;baseline=host.innerHeight;}
  const viewport=host.visualViewport,keyboardHeight=Number(host.navigator?.virtualKeyboard?.boundingRect?.height)||0;
  if(!(host.innerHeight<baseline-80||viewport?.height<baseline-80||keyboardHeight>0)){clearLayout();return;}
  const bounds=roomEntryBounds({height:host.innerHeight,baseline,visualHeight:viewport?.height??host.innerHeight,visualTop:viewport?.offsetTop||0,keyboardHeight});
  dialog.dataset.roomCodeEditing='true';dialog.style.setProperty('--room-entry-height',bounds.maxHeight+'px');
  const center=(host.innerHeight-dialog.offsetHeight)/2;
  dialog.style.setProperty('--room-entry-offset',Math.min(0,bounds.top-center)+'px');
  // The dialog scrolls independently when the create/join panel cannot all fit.
  const row=input.getBoundingClientRect(),panel=dialog.getBoundingClientRect();
  dialog.scrollTop+=Math.max(0,row.bottom-panel.top-dialog.clientHeight+12);
 };
 const schedule=()=>{if(!frame)frame=host.requestAnimationFrame(sync);};
 input.addEventListener('focus',()=>{editing=true;baseline=host.innerHeight;width=host.innerWidth;schedule();});
 input.addEventListener('blur',event=>{if(!dialog.contains(event.relatedTarget)){editing=false;clearLayout();}});
 dialog.addEventListener('close',reset);dialog.addEventListener('cancel',reset);
 host.navigator?.virtualKeyboard?.addEventListener('geometrychange',schedule);host.addEventListener('resize',schedule);host.visualViewport?.addEventListener('resize',schedule);host.visualViewport?.addEventListener('scroll',schedule);
 return {reset,sync};
}
