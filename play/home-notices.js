import {translate as t} from './i18n.js?v=1.2.5';
import {createUpdateNotice} from './update-notice.js';
import {initStoreNotice} from './store-notice.js';
import {createDialogMotion} from './dialog-motion.js';

export function initHomeNotices(){
 const $=id=>document.getElementById(id),release=$('release-dialog'),help=$('help-dialog'),update=$('app-update-dialog'),button=$('app-update-open'),noads=$('noads-dialog');
 if(!release||!help||!update||!button)return {phase(){}};
 const list=document.querySelector('.release-notes .release-list');if(list)$('release-content').append(list);
 const guide=document.querySelector('.guide>div');if(guide)$('help-content').append(guide);

 // Render one translated sentence around the exact in-game settings SVG.
 function renderHelpSettings(){
  const copy=$('help-stage-settings'),source=document.querySelector('#stage-select svg');if(!copy||!source)return;
  const icon=source.cloneNode(true),name=document.createElement('span');icon.classList.add('help-inline-gear');icon.setAttribute('aria-hidden','true');name.className='help-setting-name';
  name.append(icon,document.createTextNode(t('ゲーム設定')));
  const [before,after]=t('VS COM・VS 2Pでは、発射前の{settings}からステージを選べます。').split('{settings}');
  copy.replaceChildren(document.createTextNode(before),name,document.createTextNode(after||''));
 }
 renderHelpSettings();$('language-select')?.addEventListener('change',renderHelpSettings);
 const native=window.mojiBladeApp,supported=native?.updatesSupported===true;
 const storeNotice=initStoreNotice({dialog:noads,bridge:native});
 let autoQueued=false,alive=true,manual=false,manualPending=false,attempt=null,onlineRequest=null;
 const canPrompt=()=>alive&&document.body.dataset.phase==='setup'&&!document.hidden&&!native?.paused&&!document.querySelector('dialog[open]')&&document.getElementById('skin-panel')?.hidden!==false&&document.getElementById('skin-panel-2p')?.hidden!==false;
 const {show,close}=createDialogMotion();
 let storage;try{storage=localStorage;}catch{}
 button.hidden=!supported;button.dataset.updateAvailable='false';
 function renderUpdate(status){
  const kind=['available','current','error','checking'].includes(status)?status:'error';
  const titles={available:'アップデートがあります',current:'最新バージョンです',checking:'更新を確認中…',error:'更新を確認できませんでした'};
  const messages={available:'Google Playで更新できます。',current:'このままお楽しみください。',checking:'Google Playに確認しています。',error:'通信状況を確認して再試行してください。'};
  if(onlineRequest){titles.available='新しいバージョンがあります';messages.available='オンライン対戦を利用するには、ストアでアップデートしてください。';messages.error='通信状況を確認して再試行してください。確認できるまでオンライン対戦は開始しません。';}
  update.dataset.context=onlineRequest?'online':'home';
  update.dataset.state=kind;$('app-update-title').textContent=t(titles[kind]);$('app-update-message').textContent=t(messages[kind]);
  $('app-update-later').textContent=t(onlineRequest?'HOMEに戻る':kind==='available'?'あとで':'閉じる');
  $('app-update-store').textContent=t(onlineRequest?'ストアで更新する':'更新する');
  $('app-update-store').hidden=kind!=='available';$('app-update-retry').hidden=kind!=='error';$('app-update-error').hidden=true;
 }
 const model=createUpdateNotice({check:()=>native.checkForUpdate(),storage,onChange:state=>{
  button.dataset.updateAvailable=String(state.available);
  if(manual&&update.open){if(state.available)model.prompted();renderUpdate(state.available?'available':state.status);}
  else maybePrompt();
 }});
 function maybePrompt(){
  if(!supported||manualPending||autoQueued||!canPrompt()||!model.shouldPrompt())return;
  autoQueued=true;
  // Let synchronous HOME state changes and other modals settle first.
  queueMicrotask(()=>{autoQueued=false;if(!manualPending&&canPrompt()&&model.shouldPrompt()){manual=false;model.prompted();renderUpdate('available');show(update);}});
 }
 function finishOnline(allowed){const request=onlineRequest;onlineRequest=null;request?.resolve(allowed);}
 const dismiss=()=>{finishOnline(false);manual=false;if(attempt)attempt.cancelled=true;model.dismiss();void close(update);};
 async function checkManually(){
  if(!supported||manualPending)return;
  manual=true;manualPending=true;const current=attempt={cancelled:false};renderUpdate('checking');if(!onlineRequest||update.open)show(update);
  await model.check(true);manualPending=false;
  if(current.cancelled){model.dismiss();return;}
  if(onlineRequest&&(!alive||document.hidden||native?.paused||document.body.dataset.phase!=='setup')){dismiss();return;}
  if(onlineRequest&&model.state().status==='current'&&!model.state().available){manual=false;await close(update);finishOnline(true);return;}
  if(manual&&(update.open||onlineRequest)){if(model.state().available)model.prompted();renderUpdate(model.state().available?'available':model.state().status);if(!update.open)show(update);}
 }
 $('help-open').addEventListener('click',()=>{renderHelpSettings();show(help);});
 $('help-close').addEventListener('click',()=>void close(help));
 $('release-open').addEventListener('click',()=>show(release));
 $('release-close').addEventListener('click',()=>void close(release));
 $('noads-open')?.addEventListener('click',()=>{show(noads);storeNotice?.open();});
 $('noads-close')?.addEventListener('click',()=>void close(noads));
 button.addEventListener('click',checkManually);
 $('app-update-retry').addEventListener('click',checkManually);
 $('app-update-later').addEventListener('click',dismiss);
 $('app-update-store').addEventListener('click',async()=>{
  if(!model.state().available)return;
  const action=$('app-update-store');if(action.disabled)return;action.disabled=true;
  try{await native.openUpdateStore();finishOnline(false);manual=false;model.dismiss();void close(update);}catch{$('app-update-error').textContent=t('Google Playを開けませんでした。もう一度お試しください。');$('app-update-error').hidden=false;}finally{action.disabled=false;}
 });
 for(const dialog of [release,help,update,noads].filter(Boolean)){
  dialog.dataset.keyboardFocus='false';
  dialog.addEventListener('pointerdown',()=>{dialog.dataset.keyboardFocus='false';});
  dialog.addEventListener('keydown',event=>{if(event.key==='Tab')dialog.dataset.keyboardFocus='true';});
  dialog.addEventListener('close',()=>{dialog.dataset.keyboardFocus='false';});
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(dialog===update)dismiss();else void close(dialog);});
 }
 window.addEventListener('moji-home-back',()=>{if(release.open)void close(release);else if(help.open)void close(help);else if(update.open)dismiss();else if(noads?.open)void close(noads);});
 document.addEventListener('close',()=>{maybePrompt();},true);
 const refresh=()=>{if((document.hidden||native?.paused)&&onlineRequest){dismiss();return;}if(supported&&document.body.dataset.phase==='setup'&&!document.hidden&&!native?.paused){void model.check();maybePrompt();}};
 document.addEventListener('visibilitychange',refresh);
 document.addEventListener('moji-skin-closed',refresh);
 window.addEventListener('moji-app-lifecycle',refresh);
 window.addEventListener('online',()=>{if(supported&&canPrompt())void model.check(true);});
 window.addEventListener('pagehide',()=>{alive=false;if(onlineRequest)dismiss();});
 window.addEventListener('pageshow',()=>{alive=true;refresh();});
 return {allowOnline(){
  if(!supported||manualPending||onlineRequest||!canPrompt())return Promise.resolve(false);
  return new Promise(resolve=>{onlineRequest={resolve};void checkManually();});
 },phase(next){
  if(next!=='setup'){finishOnline(false);if(noads?.open)noads.close();if(help.open)help.close();if(release.open)release.close();if(update.open){manual=false;if(attempt)attempt.cancelled=true;model.dismiss();update.close();}return;}
  refresh();
 }};
}
