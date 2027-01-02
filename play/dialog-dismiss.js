const controllers=new WeakMap();
const outsideRect=(element,event)=>{
 const r=element.getBoundingClientRect();
 return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;
};
const consume=event=>{event.preventDefault();event.stopImmediatePropagation();};

// Dispatch cancel rather than closing directly: owners retain animation, cleanup,
// update-gate cancellation and purchase locks. Native dialogs supply the hit-tested
// topmost layer, even when their DOM order differs from their opening order.
export function initDialogDismiss(doc=globalThis.document){
 if(controllers.has(doc))return controllers.get(doc);
 const panels=[];let gesture=null;
 function layerAt(event){
  const dialog=event.target.closest?.('dialog');
  if(dialog?.open&&dialog.matches(':modal'))return {element:dialog,outside:e=>e.target===dialog&&outsideRect(dialog,e),dismiss(){
   if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
  }};
  if(doc.querySelector('dialog:modal'))return null;
  return panels.findLast(panel=>panel.active())||null;
 }
 const down=event=>{
  gesture=null;if(event.isPrimary===false||event.button!==0)return;
  const layer=layerAt(event);if(!layer)return;
  gesture={element:layer.element,id:event.pointerId,x:event.clientX,y:event.clientY,outside:layer.outside(event),released:false,moved:false};
  if(gesture.outside)consume(event);
 };
 const move=event=>{if(gesture?.id===event.pointerId&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>8)gesture.moved=true;};
 const up=event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const layer=layerAt(event);gesture.released=layer?.element===gesture.element&&layer.outside(event);
  if(gesture.outside||gesture.released)consume(event);
 };
 const click=event=>{
  const start=gesture;gesture=null;const layer=layerAt(event);
  if(!layer||!layer.outside(event))return;
  // Also swallow clicks produced by a drag out of the content; they must neither
  // dismiss the dialog nor reach a button in the layer underneath.
  consume(event);
  if(start?.element===layer.element&&start.outside&&start.released&&!start.moved)layer.dismiss();
 };
 const cancel=()=>{gesture=null;};
 const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,click};
 for(const [type,handler] of Object.entries(handlers))doc.addEventListener(type,handler,true);
 const controller={register(panel){panels.push(panel);return ()=>{const i=panels.indexOf(panel);if(i>=0)panels.splice(i,1);};},dispose(){
  for(const [type,handler] of Object.entries(handlers))doc.removeEventListener(type,handler,true);
  panels.length=0;gesture=null;controllers.delete(doc);
 }};
 controllers.set(doc,controller);return controller;
}

export function registerDialogPanel(element,{active,contains,dismiss}){
 return initDialogDismiss(element.ownerDocument).register({element,active,outside:event=>!contains(event.target),dismiss});
}
