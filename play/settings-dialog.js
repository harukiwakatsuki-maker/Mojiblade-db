import {createDialogMotion} from './dialog-motion.js';

export function settingsDialogLayout(viewport,safe={}){
 const left=viewport.left+(safe.left||0),top=viewport.top+(safe.top||0);
 const width=Math.max(0,viewport.width-(safe.left||0)-(safe.right||0)),height=Math.max(0,viewport.height-(safe.top||0)-(safe.bottom||0));
 return {left:left+width/2,top:top+height/2,width:Math.max(0,Math.min(360,width-28)),maxHeight:Math.max(0,height-28)};
}

// Only presentation lives here. Existing sound/BGM/haptics handlers continue to
// own preferences, audio, native communication and setting-change telemetry.
export function initSettingsDialog(host=globalThis){
 const doc=host.document,dialog=doc.getElementById('settings-dialog'),trigger=doc.getElementById('settings-open');
 if(!dialog||!trigger)return null;
 const motion=createDialogMotion({reducedMotion:()=>host.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true});
 let frame=0;
 const position=()=>{
  if(!dialog.open)return;
  const viewport=host.visualViewport,style=host.getComputedStyle(dialog);
  const safe=Object.fromEntries(['top','right','bottom','left'].map(side=>[side,parseFloat(style.getPropertyValue(`--settings-safe-${side}`))||0]));
  const box=settingsDialogLayout({left:viewport?.offsetLeft||0,top:viewport?.offsetTop||0,width:viewport?.width||host.innerWidth,height:viewport?.height||host.innerHeight},safe);
  Object.assign(dialog.style,{left:`${box.left}px`,top:`${box.top}px`,width:`${box.width}px`,maxHeight:`${box.maxHeight}px`});
 };
 const schedule=()=>{if(dialog.open&&!frame)frame=host.requestAnimationFrame(()=>{frame=0;position();});};
 const close=()=>motion.close(dialog);
 trigger.addEventListener('click',()=>{
  if(doc.body.dataset.phase!=='setup'||dialog.open)return;
  motion.show(dialog);position();trigger.setAttribute('aria-expanded','true');
 });
 doc.getElementById('settings-close').addEventListener('click',close);
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  // A native select popup is a layer above the settings dialog. Chromium can
  // send cancel to the parent while that popup is still open.
  const select=doc.getElementById('language-select');let picking=false;
  try{picking=select?.matches(':open')===true;}catch{/* Older WebViews handle their native picker themselves. */}
  if(picking){select.blur();select.focus({preventScroll:true});return;}
  void close();
 });
 dialog.addEventListener('close',()=>{
  host.cancelAnimationFrame(frame);frame=0;trigger.setAttribute('aria-expanded','false');
  if(doc.body.dataset.phase==='setup')trigger.focus({preventScroll:true});
 });
 dialog.dataset.keyboardFocus='false';
 dialog.addEventListener('pointerdown',()=>{dialog.dataset.keyboardFocus='false';});
 dialog.addEventListener('keydown',event=>{if(event.key==='Tab')dialog.dataset.keyboardFocus='true';});
 host.addEventListener('moji-home-back',()=>{if(dialog.open)void close();});
 const observer=new host.MutationObserver(()=>{
  if(dialog.open&&doc.body.dataset.phase!=='setup')void close();
 });
 observer.observe(doc.body,{attributes:true,attributeFilter:['data-phase']});
 host.addEventListener('resize',schedule);host.visualViewport?.addEventListener('resize',schedule);host.visualViewport?.addEventListener('scroll',schedule);
 return {close};
}
