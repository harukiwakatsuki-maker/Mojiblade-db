// One compressed match plus a bounded 0.5-second render ring. Never request a microphone,
// screen-recording permission, or send a recording to a server.
export const VIDEO_LIMITS=Object.freeze({fps:30,pixels:720*1280,longEdge:1280,bytes:24*1024*1024,seconds:65});
export function videoSize(width,height){
 const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1),s=Math.min(1,VIDEO_LIMITS.longEdge/Math.max(w,h),Math.sqrt(VIDEO_LIMITS.pixels/(w*h)));
 return {width:Math.max(2,Math.floor(w*s/2)*2),height:Math.max(2,Math.floor(h*s/2)*2)};
}
export function videoFrameRect(source,target){
 const scale=Math.min(target.width/Math.max(1,source.width),target.height/Math.max(1,source.height)),width=source.width*scale,height=source.height*scale;
 return {x:(target.width-width)/2,y:(target.height-height)/2,width,height};
}
function drawFrame(context,source,canvas){
 const rect=videoFrameRect(source,canvas);context.fillStyle='#161923';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(source,rect.x,rect.y,rect.width,rect.height);
}
export function recordingType(Recorder){
 for(const mime of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'])try{if(Recorder?.isTypeSupported(mime))return mime;}catch{}
 return null;
}
export function createMatchVideo({host=globalThis,onChange=()=>{}}={}){
 let current=null,prepared=null,latest=null,state='empty',error='';
 function frameRing(source,paint){
  const size=videoSize(source.width,source.height),frames=[];let clock=0,last=-Infinity;
  const time=()=>host.performance?.now?.()/1000||clock;
  return {
   capture(source,dt=0){clock+=Math.max(0,dt);const at=time();if(at-last<1/VIDEO_LIMITS.fps-.001)return;
    let frame;if(frames.length===16)frame=frames.shift();else{const canvas=host.document.createElement('canvas');Object.assign(canvas,size);frame={canvas,context:canvas.getContext('2d',{alpha:false})};if(!frame.context)throw Error('capture');}
    drawFrame(frame.context,source,frame.canvas);paint(frame.context,frame.canvas);frame.at=at;frames.push(frame);last=at;
   },
   get span(){return frames.length?Math.min(.5,Math.max(0,time()-frames[0].at)):0;},
   sample(delay){const target=time()-delay;let best=frames[0];for(const frame of frames){if(frame.at>target)break;best=frame;}return best?.canvas;},
   clear(){for(const frame of frames)frame.canvas.width=frame.canvas.height=1;frames.length=0;},
  };
 }
 function arm({canvas:source,audio=null,paint=()=>{}}){
  discard();if(!recordingType(host.MediaRecorder)||!source?.captureStream){audio?.disconnect();change('unsupported','unsupported');return false;}
  const buffer=frameRing(source,paint);prepared={source,audio,paint,buffer};
  try{buffer.capture(source);change('armed');return true;}catch{discard('capture');return false;}
 }
 const change=(next,code='')=>{state=next;error=code;onChange({state,error,clip:latest});};
 function release(item){
  host.clearTimeout(item.timer);for(const track of item.stream?.getVideoTracks()||[])track.stop();
  item.audio?.disconnect();item.buffer?.clear();item.chunks.length=0;item.canvas.width=item.canvas.height=1;
 }
 function discard(code=''){
  const item=current;current=null;latest=null;
  if(prepared){prepared.audio?.disconnect();prepared.buffer.clear();prepared=null;}
  if(item){item.invalid=true;try{if(item.recorder.state!=='inactive')item.recorder.stop();}catch{}release(item);}
  change(code?'failed':'empty',code);
 }
 function start({canvas:source,audio=null,paint=()=>{}}){
  const armed=prepared?.source===source?prepared:null;if(armed)prepared=null;
  discard();if(armed)audio=armed.audio;const mime=recordingType(host.MediaRecorder);
  if(!mime||!source?.captureStream){armed?.buffer.clear();audio?.disconnect();change('unsupported','unsupported');return false;}
  const canvas=host.document.createElement('canvas'),size=videoSize(source.width,source.height);Object.assign(canvas,size);
  const item={canvas,source,paint,chunks:[],bytes:0,elapsed:0,last:-Infinity,audio,invalid:false,ending:false,tail:0,buffer:armed?.buffer,delay:armed?.buffer.span||0};
  let capturing=true;
  try{
   item.context=canvas.getContext('2d',{alpha:false});if(!item.context)throw Error();
   audio?.setDelay?.(item.delay);
   drawFrame(item.context,item.buffer?.sample(item.delay)||source,canvas);if(!item.buffer)paint(item.context,canvas);capturing=false;
   item.stream=canvas.captureStream(VIDEO_LIMITS.fps);
   for(const track of audio?.stream?.getAudioTracks()||[])item.stream.addTrack(track);
   item.recorder=new host.MediaRecorder(item.stream,{mimeType:mime,videoBitsPerSecond:2200000,audioBitsPerSecond:96000});
   item.recorder.ondataavailable=event=>{
    if(item.invalid||!event.data?.size)return;item.bytes+=event.data.size;
    if(item.bytes>VIDEO_LIMITS.bytes){if(current===item)discard('limit');return;}
    item.chunks.push(event.data);
   };
   item.recorder.onerror=()=>{if(current===item)discard('encoder');};
   item.recorder.onstop=()=>{
    if(item.invalid)return;
    if(current!==item){release(item);return;}
    current=null;
    if(!item.chunks.length){release(item);change('failed','empty_recording');return;}
    const type=item.recorder.mimeType.split(';')[0];
    latest={blob:new host.Blob(item.chunks,{type}),extension:type==='video/mp4'?'mp4':'webm',duration:item.elapsed};
    release(item);change('ready');
   };
   current=item;item.recorder.start(500);item.timer=host.setTimeout(()=>{if(current===item)discard('limit');},VIDEO_LIMITS.seconds*1000);change('recording');return true;
  }catch{if(current===item)current=null;release(item);change(capturing?'failed':'unsupported',capturing?'capture':'encoder');return false;}
 }
 // Call directly after WebGLRenderer.render: the drawing buffer need not be
 // preserved, so normal rendering keeps its existing memory/performance profile.
 function frame(source,dt=0){
  if(prepared?.source===source){try{prepared.buffer.capture(source,dt);}catch{discard('capture');}return;}
  const item=current;if(!item||item.source!==source||item.recorder.state!=='recording')return;
  item.elapsed+=Math.max(0,Math.min(.1,dt));if(item.elapsed>VIDEO_LIMITS.seconds){discard('limit');return;}
  if(item.ending)item.tail+=Math.max(0,dt);
  if(item.elapsed-item.last>=1/VIDEO_LIMITS.fps-.001){
   try{const {context:c,canvas}=item;if(item.buffer)item.buffer.capture(source,dt);drawFrame(c,item.buffer?.sample(item.delay)||source,canvas);if(!item.buffer)item.paint(c,canvas);item.last=item.elapsed;}
   catch{discard('capture');return;}
  }
  if(item.ending&&item.tail>=3+item.delay)stop();
 }
 function stop(){const item=current;if(!item)return;host.clearTimeout(item.timer);change('finishing');item.timer=host.setTimeout(()=>{if(current===item)discard('encoder');},10000);try{if(item.recorder.state!=='inactive')item.recorder.stop();}catch{discard('encoder');}}
 return {arm,start,frame,stop,discard,get state(){return state;},get error(){return error;},get clip(){return latest;},get recording(){return Boolean(current);},get ending(){return Boolean(current?.ending);},finish(){if(current&&!current.ending){current.ending=true;current.tail=0;}},pause(value){if(value&&prepared){discard();return;}const recorder=current?.recorder;if(!recorder)return;try{if(value&&recorder.state==='recording')recorder.pause();else if(!value&&recorder.state==='paused')recorder.resume();}catch{discard('encoder');}}};
}
