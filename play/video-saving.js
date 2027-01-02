import {VIDEO_LIMITS} from './match-video.js';
export const VIDEO_CHUNK_BYTES=49152;
export function createVideoSaving(host=globalThis){
 let pending=null,serial=0;
 const native=false;
 const send=(action,args)=>{host.location.href=`uniwebview://moji-${action}?`+new URLSearchParams(args);};
 function complete(id,status,code=''){
  if(!pending||pending.id!==id||!['success','failure','cancelled'].includes(status))return;
  const item=pending;pending=null;host.clearTimeout(item.timer);item.resolve({status,code});
 }
 const bridge={complete,
  // Encode only a single requested slice. Native pulls/acknowledges it before
  // requesting the next slice; no full-video base64 copy on either side.
  prepare(id,index){
   const item=pending;if(!item||item.id!==id||!Number.isInteger(index)||index<0||index!==item.next)return false;
   if(item.preparing||item.index===index)return true;
   const offset=index*VIDEO_CHUNK_BYTES;if(offset>=item.blob.size)return false;
   item.preparing=true;
   item.blob.slice(offset,offset+VIDEO_CHUNK_BYTES).arrayBuffer().then(buffer=>{
    if(pending!==item)return;const bytes=new Uint8Array(buffer);let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
    item.chunk=host.btoa(binary);item.index=index;item.preparing=false;
   }).catch(()=>complete(id,'failure','video_transfer_failed'));return true;
  },
  read(id,index){const item=pending;return item?.id===id&&item.index===index?item.chunk:'';},
  ack(id,index){const item=pending;if(item?.id!==id||item.index!==index)return false;item.chunk='';item.index=-1;item.next++;return true;}
 };
 if(native)host.mojiBladeVideo=bridge;
 return {bridge,async save(clip,name){
  if(!clip?.blob||!['video/mp4','video/webm'].includes(clip.blob.type)||clip.blob.size<=0||clip.blob.size>VIDEO_LIMITS.bytes)return {status:'failure',code:'invalid_video'};
  if(pending)return {status:'failure',code:'save_busy'};
  const extension=clip.blob.type==='video/mp4'?'mp4':'webm',filename=typeof name==='string'&&name.endsWith('.'+extension)?name:`文字ブレード.${extension}`;
  if(native){
   if(host.mojiBladeApp?.platform==='ios')return {status:'failure',code:'unsupported'};
   return new Promise(resolve=>{
    const id='video_'+Date.now().toString(36)+'_'+(++serial),item={id,resolve,blob:clip.blob,next:0,index:-1,chunk:'',preparing:false};pending=item;
    item.timer=host.setTimeout(()=>{try{send('cancel-video',{id});}catch{}complete(id,'failure','timeout');},180000);
    try{send('save-video',{id,length:String(clip.blob.size),type:clip.blob.type,filename});}catch{complete(id,'failure','bridge_unavailable');}
   });
  }
  let url;try{
   url=host.URL.createObjectURL(clip.blob);const link=host.document.createElement('a');link.href=url;link.download=filename;link.target='_blank';link.rel='noopener';
   host.document.body.append(link);try{link.click();}finally{link.remove();}
   host.setTimeout(()=>host.URL.revokeObjectURL(url),60000);return {status:'download_requested',code:''};
  }catch{if(url)host.URL.revokeObjectURL(url);return {status:'failure',code:'download_failed'};}
 }};
}
