import {createRecordedUI} from './recorded-ui.js';
import {createResultSharing,createResultActions} from './app-sharing.js';
import {createMatchVideo} from './match-video.js';
import {createVideoSaving} from './video-saving.js';
import {translate as t} from './i18n.js?v=1.2.5';
export function createMatchVideoUI({analytics=null,favorites=null}={}){
 const saving=createVideoSaving(),row=document.createElement('div');row.className='match-video-actions';row.hidden=true;
 const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',t('動画を保存'));button.title=t('動画を保存');button.className='result-icon-button match-video-save';button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4Z" fill="currentColor" stroke="none"/><path class="save-download-outline" d="M18.5 12.5v7m-2.8-2.8 2.8 2.8 2.8-2.8M14.5 20.5v2h8v-2"/><path d="M18.5 12.5v7m-2.8-2.8 2.8 2.8 2.8-2.8M14.5 20.5v2h8v-2"/></svg>';
 const favorite=document.createElement('button');favorite.type='button';favorite.className='result-icon-button result-favorite';favorite.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 3.8 12.6C-1 7.9 5.9.5 12 6.5 18.1.5 25 7.9 20.2 12.6Z"/></svg>';
 const image=document.getElementById('save-result'),share=document.getElementById('share-result');
 const home=image.parentElement?.parentElement;
 const status=document.createElement('span');status.className='opponent-copy-feedback result-save-feedback';status.setAttribute('role','status');status.setAttribute('aria-live','polite');row.append(favorite,image,button,share,status);home?.prepend(row);
 const sharing=createResultSharing();if(window.mojiBladeApp){window.mojiBladeApp.readImageChunk=sharing.readImageChunk;window.mojiBladeApp.completeShare=result=>sharing.complete(result.id,result.status,result.code);}
 let eligible=false,busy=false,meta=null,owner=null,result=null,overlay=null,feedbackTimer;
 function feedback(anchor,message){clearTimeout(feedbackTimer);status.textContent=t(message);status.classList.toggle('is-favorite-feedback',anchor===favorite);status.style.left=(anchor.offsetLeft+anchor.offsetWidth/2)+'px';status.style.bottom=(row.clientHeight-anchor.offsetTop+6)+'px';status.classList.remove('is-visible');void status.offsetWidth;status.classList.add('is-visible');feedbackTimer=setTimeout(()=>{status.classList.remove('is-visible');status.textContent='';},1600);}
 const actions=createResultActions({sharing,analytics:analytics||{common:()=>({}),share(){}},capture:()=>{if(result.isCurrent?.())try{result.image=result.capture()||result.image;}catch{}return result.image;},filename:()=>result.filename,
  context:()=>({token:result?.token,eventContext:result?.eventContext,button:action=>action==='save_image'?image:share,intent:()=>result.intent}),feedback});
 image.addEventListener('click',()=>{if(result?.image)void actions.save();});share.addEventListener('click',()=>{if(result)void actions.share();});
 const recorder=createMatchVideo({onChange:update});
 function updateFavorite(){
  const glyph=result?.glyph,active=Boolean(glyph&&favorites?.isFavorite(glyph));favorite.hidden=!glyph||!favorites;favorite.disabled=!glyph||!favorites;favorite.setAttribute('aria-pressed',String(active));const label=t(active?'お気に入りから解除':'お気に入りに登録');favorite.setAttribute('aria-label',glyph?`${label}：${glyph}`:label);favorite.title=glyph?`${label}：${glyph}`:label;
 }
 favorite.addEventListener('click',()=>{if(!eligible||!result?.glyph||!favorites)return;const enabled=!favorites.isFavorite(result.glyph);favorites.setFavorite(result.glyph,enabled);updateFavorite();if(favorites.isFavorite(result.glyph)===enabled)feedback(favorite,t(enabled?'{glyph}をお気に入りに\n登録しました':'{glyph}をお気に入りから\n解除しました').replace('{glyph}',()=>result.glyph));});
 favorites?.subscribe(updateFavorite);
 function update(){
  updateFavorite();
  row.hidden=!eligible||!result;image.hidden=false;share.hidden=false;image.disabled=!result?.image;button.hidden=false;button.disabled=busy||recorder.state!=='ready';const preparing=['recording','finishing'].includes(recorder.state);button.classList.toggle('is-preparing',preparing);button.setAttribute('aria-busy',String(preparing||busy));button.setAttribute('aria-label',t(preparing?'動画を準備中…':'動画を保存'));button.title=t(preparing?'動画を準備中…':'動画を保存');
  if(busy)return;
  if(!result?.image)image.title=t('直前の試合の画像はありません');else image.title=t('結果画像を保存');
  if(recorder.state==='empty')button.title=t('直前の試合の動画はありません');else if(recorder.state==='unsupported')button.title=t('この端末は動画保存に対応していません');else if(recorder.state==='failed')button.title=t('動画を作成できませんでした');
 }
 button.addEventListener('click',async()=>{
  if(busy||!recorder.clip)return;const before=meta,context={...meta.context};analytics?.share?.('save_video','request','',context);busy=true;button.disabled=true;feedback(button,'動画を保存中…');
  const outcome=await saving.save(recorder.clip,result?.filename?.replace(/\.png$/,'.'+recorder.clip.extension)).catch(()=>({status:'failure'}));busy=false;button.disabled=recorder.state!=='ready';analytics?.share?.('save_video',outcome.status,outcome.code||'',context);if(meta!==before){update();return;}
  feedback(button,outcome.status==='success'?'保存しました':outcome.status==='download_requested'?'保存を開始しました':outcome.status==='cancelled'?'保存をキャンセルしました':'保存できませんでした');
 });
 function paint(c,canvas){overlay?.(c,canvas);}
 const api={recorder,get hasResult(){return Boolean(result);},
  begin({view,token=null,prelaunch=false,armed=false,isPreparing=()=>true,players,title=()=>'',font,color=()=>boss?'#ff9e34':'#2869dc',boss=false,render=()=>{}}){
   if(token&&owner===view&&meta?.token===token){
    if(meta.armed&&!armed){meta.armed=false;meta.prelaunch=prelaunch;recorder.start({canvas:view.canvas,paint});return;}
    const live=recorder.state==='recording';
    // Cache unsupported/failed preparation while aiming. If its bounded clip
    // expired or failed, firing may start a fresh battle-only recording.
    if(prelaunch||live||recorder.state==='unsupported'){
     if(!prelaunch){meta.prelaunch=false;meta.context={...(boss?analytics?.bossCommon?.():analytics?.common?.())};}return;
    }
   }
   if(owner)owner.captureVideoFrame=null;
   // An unfinished/abandoned match is never advertised as a complete replay.
   eligible=false;result=null;clearTimeout(feedbackTimer);status.textContent='';status.classList.remove('is-visible');overlay=createRecordedUI(view.canvas,undefined,{title,font,color});row.hidden=true;owner=view;view.captureVideoFrame=null;meta={token,prelaunch,armed,isPreparing,players,title,font,boss,context:{...(boss?analytics?.bossCommon?.():analytics?.common?.())}};
   try{render();}catch{recorder.discard('capture');return;}
   const audio=view.videoSound?.videoOutput?.(armed?.5:0);
   recorder[armed?'arm':'start']({canvas:view.canvas,audio,paint});
   view.captureVideoFrame=(canvas,dt)=>{if(owner!==view||meta?.token!==token)return;if(meta?.prelaunch&&!meta.isPreparing()){api.abandon();return;}recorder.frame(canvas,dt);};
  },
  owns:token=>Boolean(token&&owner&&meta?.token===token),
  armedFor:token=>Boolean(token&&owner&&meta?.token===token&&meta.armed),
  preparingFor:token=>Boolean(token&&owner&&meta?.token===token&&meta.prelaunch),
  cancelPreparing(token){if(api.preparingFor(token)&&!meta.armed)api.abandon();},
  finish(){recorder.finish();},
  show(parent,details,{visible=true}={}){
   if(typeof parent==='function')parent=parent();if(!parent)return;
   if(details&&details.token!==result?.token){
    let imageData=null;try{imageData=details.capture();}catch{}
    result={token:details.token,glyph:details.glyph,capture:details.capture,isCurrent:details.isCurrent,image:imageData,filename:details.filename,intent:details.intent,eventContext:{...(meta?.context||analytics?.common?.())}};
   }
   if(parent.classList.contains('result-bottom'))parent.prepend(row);else parent.append(row);eligible=visible;update();
  },
  hide(){eligible=false;row.hidden=true;},
  clear(){if(owner)owner.captureVideoFrame=null;owner=null;result=null;meta=null;overlay=null;recorder.discard();api.hide();},
  abandon(){if(recorder.recording){if(recorder.ending)recorder.stop();else recorder.discard();}else if(recorder.state==='armed')recorder.discard();api.hide();if(owner)owner.captureVideoFrame=null;owner=null;},
  pause(value){if(value&&meta?.prelaunch){api.abandon();return;}recorder.pause(value);}
 };
 document.addEventListener('visibilitychange',()=>api.pause(document.hidden||Boolean(globalThis.mojiBladeApp?.paused)));
 window.addEventListener('moji-app-lifecycle',()=>api.pause(document.hidden||Boolean(globalThis.mojiBladeApp?.paused)));
 window.addEventListener('pagehide',()=>api.abandon());
 return api;
}
