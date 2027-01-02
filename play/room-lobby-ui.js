import {applyGlyphFinish} from './encyclopedia-rewards.js';
import {skinById} from './skin-catalog.js';
import {translate as t} from './i18n.js?v=1.2.5';
import {shuffled} from './config.js';
// The lobby is a view of the current P2P connection, not a server room listing.
export function createRoomLobbyUI({document=globalThis.document,fonts,measure=()=>({}),onReady,onExit,onDraft=()=>{},randomGlyph=()=>null,rouletteChars=[...'文字刀火水木金月日山川空風雷光'],shuffleOrder=shuffled,schedule=globalThis.setInterval,cancel=globalThis.clearInterval,reducedMotion=()=>Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches),copy=code=>navigator.clipboard.writeText(code)}={}){
 const $=id=>document.getElementById(id),root=$('room-lobby'),glyph=$('lobby-character'),font=$('lobby-font'),button=$('lobby-ready'),error=$('lobby-error');
 let settingsError='',filled=false,current=null,rouletteTimer=null,rouletteIndex=0,rouletteOrder=shuffleOrder(rouletteChars);
 const stopRoulette=()=>{if(rouletteTimer!==null){cancel(rouletteTimer);rouletteTimer=null;}};
 const paintRandom=()=>{for(const visual of [0,1]){
  const preview=$('lobby-player-'+visual+'-glyph');if(preview.dataset.random!=='true')continue;
  const selectedFont=visual===0?font.value:current?.players[1-(current.localIndex||0)]?.font;
  preview.textContent=rouletteOrder[(rouletteIndex+visual*5)%rouletteOrder.length]||'？';preview.style.fontFamily=fonts[selectedFont]?.family||'';
 }};
 function syncRandomPreview(){
  const random=!glyph.value.trim(),preview=$('lobby-player-0-glyph');preview.dataset.random=String(random);
  const peerRandom=Boolean(current?.players[1-(current.localIndex||0)]?.random);$('lobby-player-1-glyph').dataset.random=String(peerRandom);
  if(peerRandom)for(const key of ['speed','power','balance'])$('lobby-player-1-'+key).value=0;
  if(random){for(const key of ['speed','power','balance'])$('lobby-player-0-'+key).value=0;}
  else{preview.textContent=[...glyph.value.trim()][0];preview.style.fontFamily=fonts[font.value]?.family||'';let values={};try{values=measure({glyph:glyph.value.trim(),font:font.value})||{};}catch{}for(const key of ['speed','power','balance'])$('lobby-player-0-'+key).value=values[key]||0;}
  for(const choice of fontButtons)choice.setAttribute('aria-pressed',String(choice.dataset.lobbyFont===font.value));
  paintRandom();const active=(random||peerRandom)&&current&&!current.error&&!root.hidden&&!document.hidden&&!reducedMotion();
  if(active&&rouletteTimer===null)rouletteTimer=schedule(()=>{rouletteIndex=(rouletteIndex+1)%Math.max(1,rouletteOrder.length);if(!rouletteIndex)rouletteOrder=shuffleOrder(rouletteChars);paintRandom();},120);
  else if(!active)stopRoulette();
 }
 const notifyDraft=()=>{onDraft(draft());syncRandomPreview();};
 document.addEventListener?.('visibilitychange',syncRandomPreview);
 const fontButtons=[...($('lobby-font-choice').querySelectorAll?.('[data-lobby-font]')||[])];
 for(const choice of fontButtons)choice.addEventListener('click',()=>{font.value=choice.dataset.lobbyFont;notifyDraft();});
 const draft=()=>({glyph:glyph.value,font:font.value});
 const shuffle=$('lobby-shuffle'),peerButtons=[...($('lobby-peer-font-choice').querySelectorAll?.('[data-peer-lobby-font]')||[])];
 shuffle.addEventListener('click',()=>{if(shuffle.disabled)return;const next=randomGlyph(font.value);if(next){glyph.value=next;error.textContent='';notifyDraft();}});
 $('lobby-form').addEventListener('submit',event=>{
  event.preventDefault();if(button.disabled)return;
  onReady(draft());
 });
 for(const field of [glyph,font]){
  field.addEventListener('input',event=>{if(!event.isComposing){error.textContent='';notifyDraft();}});
  field.addEventListener('change',notifyDraft);
  field.addEventListener('compositionend',notifyDraft);
 }
 $('lobby-exit').addEventListener('click',onExit);
 $('lobby-copy').addEventListener('click',async()=>{
  const code=current?.roomCode;if(!code)return;
  try{await copy(code);if(current?.roomCode===code)$('lobby-copy-status').textContent=t('ルーム番号をコピーしました。');}
  catch{$('lobby-copy-status').textContent=t('番号を相手に伝えてください。');}
 });
 return {
  reset(initialDraft){stopRoulette();filled=Boolean(initialDraft);if(initialDraft){glyph.value=initialDraft.glyph;font.value=initialDraft.font;}current=null;settingsError='';error.textContent='';$('lobby-copy-status').textContent='';},
  hide(){root.hidden=true;stopRoulette();},
  error(message){settingsError='';error.textContent=t(message);},
  render(snapshot){
   current=snapshot;root.hidden=false;
   const summary=$('lobby-settings');if(summary)summary.textContent=`${t('時間制限')} ${snapshot.settings?.timeLimit??45} / ${t('コマの大きさ')} x${snapshot.settings?.topSize??1}`;
   if(settingsError&&error.textContent===t(settingsError))error.textContent='';settingsError=snapshot.settingsError||'';if(settingsError)error.textContent=t(settingsError);
   const local=snapshot.localIndex||0,localPlayer=snapshot.players[local];
   if(!filled&&localPlayer){glyph.value=localPlayer.glyph;font.value=localPlayer.font;filled=true;}
   const peer=snapshot.players[1-local];$('lobby-player-1').dataset.empty=String(!peer);$('lobby-peer-character').placeholder=peer?'ランダム':'';$('lobby-peer-character').value=peer?.random?'':peer?.glyph||'';
   for(const choice of peerButtons)choice.setAttribute('aria-pressed',String(choice.dataset.peerLobbyFont===peer?.font));
   $('lobby-code').textContent=snapshot.roomCode||'';$('lobby-copy').disabled=Boolean(snapshot.error);
   for(const visual of [0,1]){
    const side=visual===0?local:1-local,player=snapshot.players[side],ready=Boolean(snapshot.ready?.[side]),prefix='lobby-player-'+visual;
    $(prefix).dataset.ready=String(ready);$(prefix+'-role').textContent=t(side===0?'ホスト':'ゲスト');
    $(prefix+'-glyph').textContent=player?(player.glyph||'？'):'';$(prefix+'-glyph').style.fontFamily=fonts[player?.font]?.family||'';
    applyGlyphFinish($(prefix+'-glyph'),{skinFor:()=>skinById(player?.skinId)},player?.glyph,Boolean(player));
    $(prefix+'-font').textContent=player?t(fonts[player.font]?.label||''):'';
    let values={};try{if(player)values=measure(player)||{};}catch{}
    for(const key of ['speed','power','balance'])$(prefix+'-'+key).value=values[key]||0;
    $(prefix+'-state').textContent=t(!player?(snapshot.error?'退室':'入室待ち'):snapshot.busy?.[side]?'手続き中':ready?'準備完了':'選択中');
   }
   const localReady=Boolean(snapshot.ready?.[local]),locked=localReady||snapshot.starting||Boolean(snapshot.error);
   glyph.disabled=locked;font.disabled=locked;shuffle.disabled=locked;$('lobby-skin-open').disabled=locked;for(const choice of fontButtons){choice.disabled=locked;choice.setAttribute('aria-pressed',String(choice.dataset.lobbyFont===font.value));}button.disabled=!snapshot.connected||snapshot.starting||Boolean(snapshot.error);
   if(snapshot.busy?.some(Boolean)&&!localReady)button.disabled=true;
   button.textContent=t(snapshot.starting?'対戦を準備しています…':localReady?'準備を解除':'準備完了');
   $('lobby-status').textContent=t(snapshot.error||(!snapshot.connected?'相手の入室を待っています…':snapshot.starting?'対戦を準備しています…':localReady?'相手の準備を待っています…':'文字を選んで準備完了を押してください。'));if(snapshot.error)$('lobby-status').textContent+='\n'+t('退室して新しいルームを作ってください。');
   if(!snapshot.error&&snapshot.busy?.some(Boolean))$('lobby-status').textContent=t(snapshot.busy[local]?'広告・購入の手続き中です…':'相手が広告・購入の手続き中です…');
   syncRandomPreview();
  }
 };
}
