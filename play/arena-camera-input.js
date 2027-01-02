import {ARENA_CAMERA_LIMITS} from './arena-camera.js';
// Own only post-launch camera gestures. Launch input remains on its existing path.
export function createArenaCameraInput({canvas,getOrbit,canControl,doc=globalThis.document,win=globalThis.window,Observer=globalThis.ResizeObserver}){
 let surface=null,observer=null,disposed=false,lastX=0,lastY=0,lastDistance=0;const pointers=new Map();
 const finite=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
 function baseline(){const [a,b]=pointers.values();if(a){lastX=a.x;lastY=a.y;}lastDistance=a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
 function release(id){try{if(surface?.hasPointerCapture(id))surface.releasePointerCapture(id);}catch{}}
 function cancel(){const ids=[...pointers.keys()];pointers.clear();lastDistance=0;for(const id of ids)release(id);}
 function allowed(){if(disposed||!canControl()){cancel();return false;}return true;}
 function down(e){if(!allowed()||!finite(e)||(e.pointerType==='mouse'&&e.button!==0)||pointers.size>=2)return;e.preventDefault();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{surface.setPointerCapture(e.pointerId);}catch{}baseline();}
 function move(e){if(!pointers.has(e.pointerId))return;if(!allowed()||!finite(e))return;if(e.pointerType==='mouse'&&e.buttons===0){up(e);return;}e.preventDefault();const p=pointers.get(e.pointerId);p.x=e.clientX;p.y=e.clientY;const orbit=getOrbit();if(!orbit){cancel();return;}if(pointers.size===2){const [a,b]=pointers.values(),distance=Math.hypot(a.x-b.x,a.y-b.y);if(distance>2&&lastDistance>2)orbit.zoomBy(lastDistance/distance);lastDistance=distance;}else{orbit.drag(p.x-lastX,p.y-lastY);lastX=p.x;lastY=p.y;}}
 function up(e){if(!pointers.has(e.pointerId))return;e.preventDefault();pointers.delete(e.pointerId);release(e.pointerId);baseline();}
 function lost(e){if(pointers.has(e.pointerId))cancel();}
 function wheel(e){if(!allowed()||!Number.isFinite(e.deltaY))return;const unit=e.deltaMode===1?16:e.deltaMode===2?Math.max(1,surface.clientHeight||win?.innerHeight||1):1,delta=Math.max(-800,Math.min(800,e.deltaY*unit)),orbit=getOrbit();if(!orbit)return;e.preventDefault();orbit.zoomBy(Math.exp(delta*ARENA_CAMERA_LIMITS.wheelSensitivity));}
 const events=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel],['lostpointercapture',lost],['wheel',wheel]];
 function bind(next){cancel();observer?.disconnect();if(surface)for(const [type,fn]of events)surface.removeEventListener(type,fn);surface=next;if(!surface||disposed)return;for(const [type,fn]of events)surface.addEventListener(type,fn,{passive:false});if(Observer){observer=new Observer(cancel);observer.observe(surface.parentElement||surface);}}
 const sync=()=>{if(pointers.size&&!canControl())cancel();};
 const lifecycle=()=>cancel();
 doc?.addEventListener('visibilitychange',lifecycle);win?.addEventListener('resize',lifecycle);win?.addEventListener('moji-app-lifecycle',lifecycle);win?.addEventListener('pagehide',lifecycle);
 bind(canvas);
 return {bind,cancel,sync,get activePointers(){return pointers.size;},dispose(){cancel();disposed=true;observer?.disconnect();if(surface)for(const [type,fn]of events)surface.removeEventListener(type,fn);surface=null;doc?.removeEventListener('visibilitychange',lifecycle);win?.removeEventListener('resize',lifecycle);win?.removeEventListener('moji-app-lifecycle',lifecycle);win?.removeEventListener('pagehide',lifecycle);}};
}
