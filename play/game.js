import { cpuAI } from './cpu.js';
const previewRankingSeason="v400";
const previewOnlineOrigin=()=>["https://tsukuruum.pages.dev"].includes(location.origin);
const appAnalytics={common:()=>({}),share:()=>{}};
import {createPhysicsWarmup} from './app-physics-warmup.js';
const warmAppPhysics=createPhysicsWarmup(Battle);
import {createHaptics} from './app-haptics.js';
const appHaptics=createHaptics();
import {FAN_STAGE_VERSION} from './fan-stage.js';
import {playJumpPadAudio} from './jump-pad-audio.js';
import {playRouletteAudio} from './roulette-audio.js';
import {ROULETTE_BOMBS_VERSION} from './roulette-bombs.js';
import {LOOP_RAILS_VERSION} from './loop-rails.js';
import {CHASE_RAILS_VERSION} from './ring-rails.js';
import {JUMP_PADS_VERSION} from './jump-pads.js';
import {SPIRAL_RAILS_VERSION} from './spiral-rails.js';
import {createChallengeCheckpoint,checkpointSettlement,canResumeChallengeRanking} from './challenge-checkpoint.js';
import {resetMatchSettings,normalizeMatchSettings,matchSettingsAllowed,matchTimeText,matchSpawns,MATCH_TIMES,TOP_SIZES} from './match-settings.js';
import {createValueCarousel} from './value-carousel.js';
import {initSettingsDialog} from './settings-dialog.js';
import {initDialogDismiss} from './dialog-dismiss.js';
import {trackFeature} from './feature-telemetry.js';
import {isQuickMatchGlyphRestricted,QUICK_MATCH_GLYPH_MESSAGE} from './match-glyph-restriction.js';
import {mountRoomEntryKeyboard} from './room-entry-keyboard.js';
import {createRecordedUI,captureRecordedImage,resultFilename as shortResultFilename} from './recorded-ui.js';
import {RESULT_URL,resultIntent} from './result-share.js';
import {createMatchVideoUI} from './match-video-ui.js';
import {makePullState,updatePullGesture,PULL_CANCEL_RADIUS} from './pull-gesture.js';
import {initHalloweenMissions} from './halloween-missions.js';
import {createHalloweenProgress} from './halloween-progress.js';
import {createSkinStore} from './skin-store.js';
import {createSkinPicker} from './skins.js';
import {applySkinVariables,skinById} from './skin-catalog.js';
import {setReadyControlVisible} from './ready-controls.js';
import {createArenaCameraInput} from './arena-camera-input.js';
import {initHomeNotices} from './home-notices.js';
import {acquireGameSession} from './game-session.js';
import {createEncyclopediaSupport} from './encyclopedia-support.js';
import {createEncyclopediaRewards,applyGlyphFinish} from './encyclopedia-rewards.js';
import {buildEncyclopediaCatalog} from './encyclopedia-catalog.js';
import {openEncyclopediaPersistence} from './encyclopedia-persistence.js';
import {createEncyclopediaStore,encyclopediaMatchId} from './encyclopedia-store.js';
import {createEncyclopedia} from './encyclopedia.js';

import {scoutGlyph} from './scout-variant.js';
import {drawChallengeEnemy} from './challenge-random.js';
import {readScoutBests as readScoutBestsForMenu} from './scout-run.js';
import {createScoutController} from './scout-controller.js';
import { GlyphLibrary, isRankedCharacter, isDeviceDependentCharacter } from './glyph.js?v=1.1.9';
import { FONTS, validFont } from './fonts.js';
import { EVENT_ID, EVENT_TITLE, isEventCharacter } from './events.js';
import { Battle, initPhysics, outcomeForWinner, launchAngleFromPull, canonicalRankedActions } from './physics.js';
import { randomCharacter, validateCharacter, firstCharacter, createComLaunch, statGauges, shuffled, COM_LEVELS, CONFIG, PHYSICS_VERSION } from './config.js';
import { ArenaView } from './render.js';
import { RenderRecovery } from './render-recovery.js';
import { getStage, stageForMode } from './stages.js';
import { createStageSelection, readSelectedStage, writeSelectedStage } from './stage-selection.js';
import { canChooseChallengeStage, readChallengeRecords, rememberChallengeBest } from './challenge-stages.js';
import { Sound } from './audio.js?v=mute-1';
import { initLanguageSwitcher, translate } from './i18n.js?v=4.0.0-rank-label';
import {matchRoom,privateRoomCode} from './kayac-room-client.js?v=0392e73dce97f9';
import {FreeMatchSession,FREE_PROTOCOL} from './free-match-session.js?v=9d952959969217';
import {createRoomLobbyUI} from './room-lobby-ui.js';
import {FREE_MATCH_BASE_URL,FREE_MATCH_APP_VERSION,freeMatchVersion,privateRoomVersion} from './free-match-config.js';
const BUDGET_PAUSED=true;
const resumeChallengeRanking=previewOnlineOrigin();
const $=id=>document.getElementById(id),KEY='tsukuruum.moji-blade.v2',RANKED_KEY='tsukuruum.moji-blade.ranked.v1.v400',RANKING_CACHE_KEY='tsukuruum.moji-blade.rankings.maintenance.20261004.v400',PENDING_CHALLENGE_KEY='tsukuruum.moji-blade.pending-challenge.v1.v400',RANKING_CLIENT_CACHE_MS=120000;
const ui={character:$('character'),opponent:$('opponent'),name:$('player-name'),error:$('input-error')};
mountRoomEntryKeyboard({dialog:$('room-dialog'),input:$('room-code')});
let settings={character:'文',opponent:'字',name:'',font:'gothic',comFont:'gothic',difficulty:'normal',sound:true,bgm:true,spinDirection:1,comSpinDirection:1};
try{
 const value=JSON.parse(localStorage.getItem(KEY)||'null');
 if(value&&typeof value==='object')settings={character:typeof value.character==='string'?value.character:'文',opponent:typeof value.opponent==='string'?value.opponent:'字',name:typeof value.name==='string'&&value.name!=='ゲスト'?value.name:'',font:validFont(value.font),comFont:validFont(value.comFont??value.font),difficulty:Object.hasOwn(COM_LEVELS,value.difficulty)?value.difficulty:'normal',sound:value.sound!==false,bgm:value.bgm!==false,spinDirection:value.spinDirection===-1?-1:1,comSpinDirection:value.comSpinDirection===-1?-1:1};
 else {const old=JSON.parse(localStorage.getItem('tsukuruum.moji-blade.v1')||'null');if(old)settings.sound=old.sound!==false;}
}catch{$('storage-note').hidden=false;}
ui.character.value=settings.character;ui.opponent.value=settings.opponent;ui.name.value=settings.name||'';
const regulation='mixed';
let fontId=settings.font,comFontId=settings.comFont,standardComFontId=settings.comFont,difficulty=settings.difficulty;
const sound=new Sound(settings.sound,settings.bgm),fontLibraries=new Map();let library,comLibrary,view,battle,cameraInput,phase='loading',angle=0,power=.8,aimVisible=false,last=null,drag=null,selectedPlayer=null,selectedCom=null,busy=false,metricTimer,finishElapsed=0,mode='standard',streak=0;
let encyclopediaUI,encyclopediaError=null,encyclopediaTrial=null,encyclopediaTrialMode=null;
const encyclopediaOptions={onError:kind=>{encyclopediaError=kind;encyclopediaUI?.saveError(kind);}};

initDialogDismiss();
initLanguageSwitcher();
initSettingsDialog();
const homeNotices=initHomeNotices();let halloweenMissions={phase(){}},halloweenChallengeId=null,halloweenBoss=null;
function startupNotice(message,retry){
 $('loading').hidden=false;$('loading').querySelector('p').textContent=translate(message);$('loading').querySelector('.loader').hidden=true;
 const button=$('retry-load');button.textContent=translate('再試行');button.hidden=false;button.onclick=retry;
}
function sessionLost(){sound.pause();last=null;startupNotice('別の画面で起動されました。この画面は停止しています。',()=>location.reload());}
let gameSession;
while(!gameSession?.active){
 gameSession=await acquireGameSession({name:encyclopediaOptions.namespace||'main',storage:encyclopediaOptions.storage,onLost:sessionLost,beforeRelease:()=>saveChallengeCheckpoint()});
 if(!gameSession.active)await new Promise(resolve=>startupNotice(gameSession.reason==='busy'?'別の画面で起動中です。その画面を閉じてから再試行してください。':'保存先を利用できません。設定を確認して再試行してください。',resolve));
}
encyclopediaOptions.guard=()=>gameSession.assert();encyclopediaOptions.strictRead=true;
async function restoreEncyclopedia(){
 for(;;){
  try{encyclopediaError=null;const persistence=await openEncyclopediaPersistence(encyclopediaOptions);if(!gameSession.assert())throw Error('Session ended');return persistence;}
  catch(error){
   if(!gameSession.assert()){sessionLost();await new Promise(()=>{});}
   await new Promise(resolve=>startupNotice(error.code==='newer-version'?'この図鑑データは新しいバージョンで保存されています。ゲームを更新して再試行してください。':'図鑑の保存データを読み込めません。データは初期化せず再試行します。',resolve));
  }
 }
}
const encyclopediaPersistenceReady=restoreEncyclopedia();
// Start the same four fonts while local records are restored, rather than waiting twice.
for(const id of Object.keys(FONTS))void GlyphLibrary.load(id).catch(()=>{});
const encyclopediaPersistence=await encyclopediaPersistenceReady;
$('retry-load').onclick=null;$('retry-load').hidden=true;$('loading').querySelector('.loader').hidden=false;
const challengeCheckpoint=createChallengeCheckpoint({storage:encyclopediaOptions.storage,namespace:encyclopediaOptions.namespace||'main',guard:()=>gameSession.assert(),onError:()=>{const note=$('storage-note');note.textContent=translate('連勝の復帰データを保存・確認できません。図鑑や獲得済みデータは初期化しません。');note.hidden=false;}});
const checkpointAtStartup=challengeCheckpoint.read();
const pendingCheckpointResult=checkpointSettlement(checkpointAtStartup,encyclopediaPersistence.initialData?.pending);
const encyclopediaStore=createEncyclopediaStore({...encyclopediaOptions,...encyclopediaPersistence,settlements:pendingCheckpointResult?[pendingCheckpointResult]:[]});
const matchVideo=createMatchVideoUI({analytics:appAnalytics,favorites:encyclopediaStore});
const encyclopediaSupport=createEncyclopediaSupport({libraries:()=>fontLibraries});
const encyclopediaRewards=createEncyclopediaRewards({availability:encyclopediaSupport,store:encyclopediaStore,catalog:()=>buildEncyclopediaCatalog(fontLibraries),storage:encyclopediaOptions.storage,onError:encyclopediaOptions.onError});
const skins=createSkinStore({rewards:encyclopediaRewards,storage:encyclopediaOptions.storage,onError:()=>{const note=$('storage-note');note.textContent=translate('スキンを保存できません。もう一度お試しください。');note.hidden=false;}});
const halloweenProgress=createHalloweenProgress({storage:encyclopediaOptions.storage,guard:encyclopediaOptions.guard,onError:()=>{$('storage-note').textContent=translate('ミッションの進捗を保存できません。');$('storage-note').hidden=false;}});
if(checkpointAtStartup?.state==='result'&&encyclopediaStore.data.receipts[checkpointAtStartup.trial]?.mode==='challenge')halloweenProgress.settle({id:checkpointAtStartup.trial,winner:checkpointAtStartup.result.winner});
halloweenMissions=initHalloweenMissions({progress:halloweenProgress,skins,libraries:()=>fontLibraries,onSkinReceived:()=>sound.scout('recruit'),onBossStart:beginHalloweenBoss});
const skinPickers=[createSkinPicker({skins,ready:()=>phase==='setup'&&!busy&&Boolean(library)}),createSkinPicker({skins,side:1,ready:()=>phase==='setup'&&!busy&&Boolean(comLibrary)})];
const lobbySkinPicker=createSkinPicker({skins,entryButton:$('lobby-skin-open'),ready:canEditRoomSkin});
const skinPicker={phase:next=>[...skinPickers,lobbySkinPicker].forEach(picker=>picker.phase(next))};
const collectionSkinFor=(top,index,localIndex)=>ranked&&['room','ranked'].includes(mode)?skinById(ranked.practice?(index===localIndex?ranked.initialPlayer?.skinId:null):ranked.players?.[index]?.skinId):['standard','local'].includes(mode)?skins.skinFor(top.glyph.char,index):['challenge','scout'].includes(mode)&&index===localIndex?(mode==='challenge'&&challengeSkin&&skins.owns(challengeSkin)?skinById(challengeSkin):skins.skinFor(top.glyph.char)):null;
const collectionGoldFor=(...args)=>collectionSkinFor(...args)?.id==='gold';
const collectionRainbowFor=(...args)=>collectionSkinFor(...args)?.id==='rainbow';
sound.preloadButton();
sound.preloadRope();

let challengeRound=null,challengeSkin=null,challengeRestoreAttempted=false;
let challengeFontBag=[],rankingSession=null,rankingBusy=false,rankingSetupMessage='',rankingPending=null,spinDirection=settings.spinDirection===-1?-1:1,comSpinDirection=settings.comSpinDirection===-1?-1:1;
let localActions=[null,null],localAim=[{angle:0,power:.8,visible:false},{angle:0,power:.8,visible:false}];
const localDrags=new Map(),pullCancelZones=[];
let matchSettings=resetMatchSettings();
let selectedStageId=readSelectedStage(),challengeStageId=selectedStageId,challengeStarted=false;
const challengeRecords=readChallengeRecords();
let ranked=null,rankedPollTimer=0,rankedActionTimer=0,pendingRankedResult=null,pendingRankedLeave=null,rankingView='streak',rankingPeriod='current',recoveryAttempted=false,currentRating=1500;
let rankedWaitStream=null;
let rankedIntroTimer=0,rankedIntroResolve=null,ratingFrame=0,ratingRevision=0,rankingRequestRevision=0,rankingRetryTimer=0;
let ratingRequestPending=false;
let opponentCopyTimer=0;
const RANKED_INTRO_MS=2500,RANKED_INPUT_MS=15000,RANKED_WAIT_FALLBACK_MS=30000,RATING_ANIMATION_MS=700;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const ROULETTE_CHARS=[...'文字刀火水木金月日山川空風雷光闇星花夢心力王龍猫犬愛和春夏秋冬天海森石雨雪剣盾鳥あいうえおかきくけこさしすせそたちつてとアイウエオカキクケコサシスセソタチツテトABCDE12345○△□☆◇＋×？！％'];
let rouletteOrder=shuffled(ROULETTE_CHARS),rouletteTimer=0,rouletteIndex=0;
function updateSelectionPreviews(){
 const player=firstCharacter(ui.character.value),opponent=firstCharacter(ui.opponent.value);
 $('glyph-preview').textContent=player||rouletteOrder[rouletteIndex];
 $('com-glyph-preview').textContent=opponent||rouletteOrder[(rouletteIndex+50)%rouletteOrder.length];
 applyGlyphFinish($('glyph-preview'),skins,player,Boolean(player));applyGlyphFinish($('com-glyph-preview'),skins,opponent,Boolean(opponent),1);applyGlyphFinish(document.querySelector('#opponent-highlight .active-character'),null,'',false);
 applySkinVariables(document.querySelector('.player-setup'),skins.selected());applyGlyphFinish(document.querySelector('#character-highlight .active-character'),null,'',false);
 $('glyph-preview').classList.toggle('is-random',!player);
 $('com-glyph-preview').classList.toggle('is-random',!opponent);
}
function syncSelectionRoulette(){
 const active=phase==='setup'&&!document.hidden&&!reducedMotion.matches&&(!firstCharacter(ui.character.value)||!firstCharacter(ui.opponent.value));
 if(active&&!rouletteTimer)rouletteTimer=setInterval(()=>{rouletteIndex=(rouletteIndex+1)%rouletteOrder.length;if(!rouletteIndex)rouletteOrder=shuffled(ROULETTE_CHARS);updateSelectionPreviews();},120);
 else if(!active&&rouletteTimer){clearInterval(rouletteTimer);rouletteTimer=0;}
}
async function beginHalloweenBoss(){
 if(busy||phase!=='setup'||!library||!halloweenProgress.active())return;
 let glyph;try{glyph=library.get(choosePlayer(),regulation);}catch(error){ui.error.textContent=error.message;return;}
 busy=true;let entry;
 try{const [{createHalloweenBoss},{createHalloweenEntry}]=await Promise.all([import('./halloween-boss.js'),import('./halloween-entry.js')]);entry=createHalloweenEntry();await entry.cover();
  mode='halloween-boss';document.body.dataset.mode=mode;showPhase('halloween-boss');document.querySelector('.arena-section').hidden=true;
  halloweenBoss ||=createHalloweenBoss({video:matchVideo,shareUrl:window.mojiBladeApp?.platform==='ios'?RESULT_URL:PRODUCTION_URL,libraries:()=>fontLibraries,progress:halloweenProgress,skins,sound,getSpinDirection:()=>spinDirection,onSpinDirectionChange:value=>{spinDirection=value===-1?-1:1;save();},guard:()=>gameSession.assert(),onExit:()=>{busy=false;void backToSetup();},onMissions:()=>queueMicrotask(()=>halloweenMissions.open())});
  const started=await halloweenBoss.start({glyph,font:fontId,skin:skins.skinFor(glyph.char)},{entry});if(!started&&!halloweenBoss.active)await backToSetup();
 }catch(error){await backToSetup();ui.error.textContent=error.message;}finally{entry?.dispose();busy=false;}
}
function choosePlayer(){return firstCharacter(ui.character.value)?validateCharacter(ui.character.value,regulation,library.supports):randomCharacter(regulation,library.randomPools);}
function isNetworkMatch(){return (mode==='ranked'||mode==='room')&&!ranked?.practice;}
function activeBattleLocalIndex(){return isNetworkMatch()?Number(ranked?.localIndex)||0:0;}
function cleanedName(){const value=ui.name.value.normalize('NFC').replace(/[\p{White_Space}\p{Cc}\p{Cf}]/gu,''),parts=[...new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(value)].map(part=>part.segment);let storedName='';for(const part of parts.slice(0,8)){if(storedName.length+part.length>32)break;storedName+=part;}const empty=storedName.length===0;return {name:empty?'ゲスト':storedName,storedName,empty,valid:parts.length<=8&&value.length<=32};}
function constrainPlayerName(){ui.name.value=cleanedName().storedName;}
function save(){if(!gameSession.assert())return;settings={character:ui.character.value,opponent:ui.opponent.value,name:cleanedName().storedName,font:fontId,comFont:standardComFontId,difficulty,sound:sound.enabled,bgm:sound.bgmEnabled,spinDirection,comSpinDirection};try{localStorage.setItem(KEY,JSON.stringify(settings));}catch{$('storage-note').hidden=false;}}
function soundLabel(){const label=sound.enabled?'音をオフにする':'音をオンにする';$('sound').setAttribute('aria-label',label);$('sound').title=label;$('sound').setAttribute('aria-pressed',String(sound.enabled));$('sound').classList.toggle('is-muted',!sound.enabled);}soundLabel();
function bgmLabel(){const label=sound.bgmEnabled?'BGMをオフにする':'BGMをオンにする';const button=$('bgm');button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-pressed',String(sound.bgmEnabled));button.classList.toggle('is-muted',!sound.bgmEnabled);}bgmLabel();

function updateChoices(){document.querySelectorAll('[data-font]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.font===fontId)));document.querySelectorAll('[data-com-font]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.comFont===comFontId)));document.querySelectorAll('[data-difficulty]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.difficulty===difficulty)));}updateChoices();
function showPhase(next){
 if(!['battle','finishing','result'].includes(phase)||!['battle','finishing','result'].includes(next))cameraInput?.cancel();if(['loading','setup','generating','ready','scout-select','scout-starter'].includes(next))view?.resetCamera();
 if(next==='ready'||next==='battle')sound.preloadStageEffects(battle?.stage?.id);
 if(['setup','generating','scout-select','scout-starter'].includes(next)||next==='ready'&&!matchVideo.preparingFor?.(battle)||mode==='scout'&&['scout-arriving','scout-departing'].includes(next))matchVideo.abandon();
 if(['setup','scout-starter'].includes(next))matchVideo.clear?.();
 if(next!=='ready')sound.stopRopes();
 if(['loading','setup','generating','ready'].includes(next)&&!(next==='ready'&&phase==='ready'&&isNetworkMatch()))sound.reset();
 if(['matchmaking','battle','finishing','result'].includes(next))sound.stopCue();
 for(const [index,id] of ['player-char','com-char'].entries())$(id).dataset.rare=String(mode==='scout'&&battle?.tops?.[index]?.glyph.rare===true);
 const battleSkins=mode==='challenge'?{skinFor:glyph=>collectionSkinFor({glyph:{char:glyph}},0,0)}:ranked&&['room','ranked'].includes(mode)?{skinFor:(glyph,side=0)=>collectionSkinFor({glyph:{char:glyph}},ranked.practice?side:side===0?ranked.localIndex:1-ranked.localIndex,ranked.practice?0:ranked.localIndex)}:skins;
 applyGlyphFinish($('player-char'),battleSkins,$('player-char').textContent,Boolean(ranked&&['room','ranked'].includes(mode))||['standard','challenge','scout','local'].includes(mode));applyGlyphFinish($('com-char'),battleSkins,$('com-char').textContent,Boolean(ranked&&['room','ranked'].includes(mode))||['standard','local'].includes(mode),1);
 recordEncyclopediaPhase(next);
 if(next==='battle'&&phase!==next)last=null;phase=next;document.body.dataset.phase=next;$('room-lobby').hidden=!ranked?.lobby;document.body.dataset.roomLobby=String(Boolean(ranked?.lobby));const returnToLobby=next==='result'&&ranked?.free&&ranked.privateRoom&&!ranked.expired;$('edit-character').textContent=returnToLobby?'ロビーへ戻る':'HOMEへ戻る';$('edit-character').dataset.roomLobbyReturn=String(Boolean(returnToLobby));homeNotices.phase(next);halloweenMissions.phase(next);skinPicker.phase(next);updatePullCancelZones();const setup=['loading','setup','generating'].includes(next);
 $('setup').hidden=!setup;document.querySelector('.arena-section').hidden=setup;
 document.querySelector('.controls').hidden=!setup;document.querySelector('.guide').hidden=!setup;document.querySelector('.release-notes').hidden=!setup;document.querySelector('.game-footer').hidden=!setup;$('result').hidden=next!=='result';
 $('phase-label').textContent=mode==='local'&&next==='ready'?localActions[0]?'2P の発射待ち':localActions[1]?'1P の発射待ち':'1P・2P 発射準備':mode==='local'&&next==='battle'?'VS 2P':mode==='challenge'&&['ready','battle','finishing'].includes(next)?`連戦 ${streak}勝`:mode==='room'&&ranked?.practice?(ranked.free&&!ranked.privateRoom?'お試し対戦':'ルーム待機中'):mode==='ranked'&&ranked?.practice?'お試し対戦':isNetworkMatch()&&next==='ready'?'発射入力':isNetworkMatch()&&next==='ranked-wait'?'発射待ち':isNetworkMatch()&&next==='ranked-intro'?'対戦相手決定':mode==='room'&&next==='battle'?(ranked?.free&&!ranked.privateRoom?'フリーマッチ':'ルームマッチ'):mode==='ranked'&&next==='battle'?(ranked?.eventId?EVENT_TITLE:'ランクマッチ'):({ready:'発射準備',battle:'対戦中',finishing:'決着',result:'決着',matchmaking:'対戦検索中','ranked-wait':'発射待ち'})[next]||'';
 const keepAim=next==='ready'||(isNetworkMatch()&&next==='ranked-wait');if(!keepAim)aimVisible=false;if(view){if(mode==='local')localAim.forEach((aim,index)=>view.aim(aim.angle,aim.power,next==='ready'&&aim.visible,index));else{view.aim(angle,power,keepAim&&aimVisible,0);view.aim(0,0,false,1);}if(!(mode==='scout'&&next==='result'))view.groups.forEach(group=>{group.visible=!setup;});if(!setup)view.resize();}
 $('arena').dataset.phase=next;$('arena').setAttribute('aria-label',['battle','finishing','result'].includes(next)?"3D競技場。対戦開始後は、決着後もドラッグで見回せます。2本指またはホイールでズームできます。":mode==='local'?'3D競技場。1Pと2Pの文字をそれぞれ引っ張って離すと入力が確定します。両方が確定すると対戦開始。':'3D競技場。発射準備後、青い文字を引っ張って離すと発射。矢印キーで方向と強さ、Enterで発射。');$('com-back').hidden=!['standard','local','challenge'].includes(mode)||!['ready','battle','finishing'].includes(next);updateSpinDirectionButton();syncSelectionRoulette();window.mojiBladeApp?.phase(next,mode);scout.sync();updateMatchClock();updateCameraHint();
}
function updateSpinDirectionButton(){
 const button=$('spin-direction'),submitted=isNetworkMatch()&&Boolean(ranked?.action);
 setReadyControlVisible(button,Boolean(battle&&(phase==='ready'||phase==='ranked-wait'&&submitted)&&!(mode==='local'&&localActions[0])));
 button.disabled=phase!=='ready'||submitted||mode==='local'&&Boolean(localActions[0]);
 button.classList.toggle('is-clockwise',spinDirection===-1);
 button.setAttribute('aria-pressed',String(spinDirection===-1));
 button.setAttribute('aria-label',`${mode==='local'?'1Pの':''}回転方向：${spinDirection===1?'左回転（反時計回り）':'右回転（時計回り）'}。押すと切り替え`);
 $('spin-direction-label').textContent=spinDirection===1?'左':'右';
 const comButton=$('com-spin-direction');
 setReadyControlVisible(comButton,Boolean(battle&&['standard','local'].includes(mode)&&phase==='ready'&&!(mode==='local'&&localActions[1])));comButton.disabled=phase!=='ready'||mode==='local'&&Boolean(localActions[1]);
 comButton.classList.toggle('is-opponent-facing',mode==='local');
 comButton.classList.toggle('is-clockwise',comSpinDirection===-1);
 comButton.setAttribute('aria-pressed',String(comSpinDirection===-1));
 comButton.setAttribute('aria-label',`${mode==='local'?'2P':'COM'}の回転方向：${comSpinDirection===1?'左回転（反時計回り）':'右回転（時計回り）'}。押すと切り替え`);
 if(mode!=='local'){comButton.disabled=true;comButton.style.opacity='0.55';comButton.style.pointerEvents='none';$('com-spin-direction-label').textContent='AI自動';}else{comButton.disabled=false;comButton.style.opacity='1';comButton.style.pointerEvents='auto';$('com-spin-direction-label').textContent=comSpinDirection===1?'左':'右';}
 if(mode==='room'&&ranked?.free&&ranked.privateRoom&&updateRoomStageSelection())return;
 $('stage-dialog-note').textContent=mode==='scout'?'最初の発射まで選択できます。挑戦中は同じステージで固定されます。':mode==='challenge'?'1戦目だけ選択できます。連勝中は同じステージで固定されます。':'変更すると、両方の発射準備をやり直します。';
 updateMatchSettingControls();
 stageSelection.update(mode,phase,busy||renderRecovery.blocked,mode==='scout'?scout.canChangeStage:mode==='challenge'&&canChooseChallengeStage(streak,challengeStarted),mode==='scout'?scout.run.stage:mode==='challenge'?challengeStageId:selectedStageId);
}
function toggleComSpinDirection(){
 if(!['standard','local'].includes(mode)||phase!=='ready'||busy||!battle||$('stage-dialog').open||renderRecovery.blocked||mode==='local'&&localActions[1])return;
 comSpinDirection*=-1;
 if(mode==='standard')return;
 updateSpinDirectionButton();save();
}
function toggleSpinDirection(){
 if(phase!=='ready'||busy||!battle||$('stage-dialog').open||renderRecovery.blocked||isNetworkMatch()&&ranked?.action||mode==='local'&&localActions[0])return;
 spinDirection*=-1;updateSpinDirectionButton();save();
}
const gaugeKeys=['speed','power','balance'],gaugeMotion=matchMedia('(prefers-reduced-motion: reduce)');
const gaugeFrames={stat:0,'com-stat':0};
function setGauges(metrics,prefix='stat'){
 const values=metrics?statGauges(metrics):{speed:0,power:0,balance:0};
 cancelAnimationFrame(gaugeFrames[prefix]);
 const from=gaugeKeys.map(key=>$(prefix+'-'+key).value),started=performance.now();
 function update(now){
  const progress=gaugeMotion.matches?1:Math.max(0,Math.min(1,(now-started)/320)),ease=1-(1-progress)**3;
  gaugeKeys.forEach((key,i)=>{$(prefix+'-'+key).value=from[i]+(values[key]-from[i])*ease;});
  gaugeFrames[prefix]=progress<1?requestAnimationFrame(update):0;
 }
 update(started);
}
function highlightInput(input){
 const mirror=$(input.id+'-highlight'),raw=input.value,leading=raw.length-raw.trimStart().length;
 const first=new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(raw.slice(leading))[Symbol.iterator]().next().value?.segment||'';
 const active=document.createElement('span');active.className='active-character';active.textContent=first;
 mirror.replaceChildren(document.createTextNode(raw.slice(0,leading)),active,document.createTextNode(raw.slice(leading+first.length)+'\u200b'));
 mirror.scrollTop=input.scrollTop;mirror.scrollLeft=input.scrollLeft;
}
function onlineCharacterError(glyph=firstCharacter(ui.character.value),lib=library){
 if(!lib||!glyph)return '';
 if(isDeviceDependentCharacter(glyph))return 'オンライン対戦では、絵文字や端末依存の文字は使えません。別の文字を選んでください。';
 if([...glyph].length!==1)return '1Pの文字は複数の文字コードで構成されているため、オンライン対戦では使えません。別の文字を選んでください。';
 if(!isRankedCharacter(glyph))return 'オンライン対戦では、結合文字や装飾記号は使えません。別の文字を選んでください。';
 return lib.hasBundledOutline(glyph)?'':'1Pの文字は、この書体ではオンライン対戦に使えません。別の書体や文字を選んでください。';
}

function updateOnlineFontEligibility(){
 const glyph=firstCharacter(ui.character.value);
 const restricted=isQuickMatchGlyphRestricted(glyph);
 document.querySelectorAll('#font-choice [data-font]').forEach(button=>{
  const badge=button.querySelector('.online-font-unavailable');if(!badge)return;
  const lib=fontLibraries.get(button.dataset.font),unavailable=restricted||Boolean(glyph&&lib&&onlineCharacterError(glyph,lib));
  badge.hidden=!unavailable;
  button.title=restricted?QUICK_MATCH_GLYPH_MESSAGE:unavailable?'1Pの文字は、この書体ではオンライン対戦に使えません':'';
  if(unavailable)button.setAttribute('aria-describedby',restricted?'quick-match-glyph-note':'online-font-unavailable-description');else button.removeAttribute('aria-describedby');
 });
}
function updateOnlineCharacterEligibility(){
 const note=$('online-eligibility-note');
 if(note){
  updateOnlineFontEligibility();
  const error=onlineCharacterError();note.textContent=error;note.hidden=!error;
  for(const id of ['free-start','room-start']){const button=$(id);button.classList.toggle('is-character-ineligible',Boolean(error));button.title=error;if(error)button.disabled=true;}
 }
 const restrictionNote=$('quick-match-glyph-note');if(!restrictionNote)return;
 const restricted=isQuickMatchGlyphRestricted(firstCharacter(ui.character.value));
 restrictionNote.hidden=!restricted;
 for(const id of ['free-start','ranked-start']){
  const button=$(id);
  button.classList.toggle('is-quick-glyph-restricted',restricted);
  button.querySelector('.quick-match-glyph-badge').hidden=!restricted;
  if(restricted){button.disabled=true;button.title=QUICK_MATCH_GLYPH_MESSAGE;button.setAttribute('aria-describedby',restrictionNote.id);}
  else button.removeAttribute('aria-describedby');
 }
}
function refreshInput(){
 highlightInput(ui.character);highlightInput(ui.opponent);
 clearTimeout(metricTimer);updateSelectionPreviews();syncSelectionRoulette();if(['loading','setup','generating'].includes(phase))$('com-char').textContent=firstCharacter(ui.opponent.value)||'？';
 let error='',playerError='';try{if(library&&firstCharacter(ui.character.value))validateCharacter(ui.character.value,regulation,library.supports);}catch(e){playerError=e.message;error=e.message;}
 let comError='';if(comLibrary&&ui.opponent.value.trim())try{validateCharacter(ui.opponent.value,regulation,comLibrary.supports);}catch(e){comError=e.message;if(!error)error=comError;}
 const nameState=cleanedName();if(!nameState.valid)$('ranking-note').textContent='ランキング名は空白を除いて8文字以内にしてください。';else if(!rankingBusy)$('ranking-note').textContent=rankingSetupMessage;
 const rankChar=firstCharacter(ui.character.value),rankShapeEligible=isRankedCharacter(rankChar),rankEligible=Boolean(library&&rankChar&&rankShapeEligible&&library.hasBundledOutline(rankChar)),showRankNotice=Boolean(library&&rankChar&&!playerError&&!rankEligible);
 const eventEligible=rankEligible&&isEventCharacter(rankChar,fontId);
 $('event-start').disabled=busy||rankingBusy||Boolean(playerError)||!eventEligible||!nameState.valid;
 $('event-start').title=eventEligible?'ひらがな限定・イベント専用レートで対戦':'選んだ書体のひらがな1文字で参加できます。';
 $('event-eligibility-note').textContent=eventEligible?'ひらがな1文字限定':'ひらがなを選んでください';
 $('event-eligibility-note').classList.toggle('is-ineligible',Boolean(library&&!eventEligible));
 $('ranked-eligibility-note').hidden=!showRankNotice;
 const rankReason=rankShapeEligible?'選んだ書体に収録された文字を使用してください。':'装飾文字や端末依存系の文字は使用できません。';$('ranked-eligibility-note').querySelector('span:last-child').textContent=rankReason;
 ui.error.textContent=error;$('free-start').disabled=busy||rankingBusy||freeMatchStarting||!library||Boolean(playerError);$('prepare').disabled=busy||!library||!comLibrary||Boolean(error);$('local-start').disabled=busy||!library||!comLibrary||Boolean(error);$('challenge-start').disabled=busy||rankingBusy||!library||!comLibrary||Boolean(playerError)||(!nameState.valid);$('ranked-start').disabled=busy||rankingBusy||!library||Boolean(playerError)||!rankEligible||!nameState.valid;$('room-start').disabled=busy||rankingBusy||!library||!rankChar||Boolean(playerError)||!nameState.valid;$('ranked-start').title=rankEligible?'':rankReason;$('room-start').title=playerError;$('glyph-preview').classList.toggle('invalid',Boolean(playerError));$('com-glyph-preview').classList.toggle('invalid',Boolean(comError));
 for(const id of ['event-start']){$(id).disabled=true;$(id).title='メンテナンス中';}
 $('room-start').disabled=busy||rankingBusy||freeMatchStarting||!library||Boolean(playerError);$('room-start').title=onlineCharacterError();
 $('scout-start').disabled=busy||!library||!comLibrary||!nameState.valid;$('scout-start').title='';

 
 
 if(!previewOnlineOrigin())$('ranked-eligibility-note').hidden=true;$('event-eligibility-note').hidden=true;
 updateOnlineCharacterEligibility();
 const measurePlayer=Boolean(library&&!playerError&&firstCharacter(ui.character.value)),measureCom=Boolean(comLibrary&&!comError&&ui.opponent.value.trim());
 if(!measurePlayer)setGauges(null);
 if(!measureCom)setGauges(null,'com-stat');
 if(!measurePlayer&&!measureCom)return;
 // Metrics use only the 2D outline. Meshes and physics colliders are built on Start.
 metricTimer=setTimeout(()=>{
  if(measurePlayer)try{setGauges(library.measure(ui.character.value,regulation));}catch(e){setGauges(null);ui.error.textContent=e.message;$('prepare').disabled=true;}
  if(measureCom)try{setGauges(comLibrary.measure(ui.opponent.value,regulation),'com-stat');}catch(e){setGauges(null,'com-stat');ui.error.textContent=e.message;$('prepare').disabled=true;}
 },100);
}
function chooseCOM(forceRandom=false,eventId=null){
 if(eventId===EVENT_ID){
  const available=comLibrary.randomPools.hiragana.filter(char=>isEventCharacter(char,comFontId));
  const different=available.filter(char=>char!==selectedCom),pool=different.length?different:available;
  if(!pool.length)throw new Error('この書体にはイベントで使えるひらがながありません。');
  return pool[Math.floor(Math.random()*pool.length)];
 }
 if(!forceRandom&&ui.opponent.value.trim())return validateCharacter(ui.opponent.value,regulation,comLibrary.supports);
 let next=randomCharacter(regulation,comLibrary.randomPools);
 if(forceRandom&&next===selectedCom){
  const alternatives=comLibrary.randomPools.all.filter(char=>char!==selectedCom);
  if(alternatives.length)next=alternatives[Math.floor(Math.random()*alternatives.length)];
 }
 return next;
}
function nextChallengeFont(){if(!challengeFontBag.length)challengeFontBag=shuffled(Object.keys(FONTS));return challengeFontBag.pop();}
function useComFont(id){comFontId=id;comLibrary=fontLibraries.get(id);document.body.style.setProperty('--com-glyph-font',`${FONTS[id].family},${FONTS[id].fallback}`);updateChoices();}
function cancelStageDrags(){
 sound.stopRopes();
 for(const id of [drag?.id,...localDrags.keys()])if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
 drag=null;localDrags.clear();updatePullCancelZones();
}
function matchOptions(selectedMode=mode){return matchSettingsAllowed(selectedMode)?{...matchSettings,faceOpponent:selectedMode==='local'}:{};}
function updateMatchClock(){
 const active=Boolean(phase==='battle'&&battle&&!battle.result);
 $('phase-label').dataset.countdown=String(active);$('clock').dataset.countdown=String(active);
 // The label owns the battle countdown; never revive the old elapsed clock.
 $('clock').hidden=true;
 if(active){const text=matchTimeText(battle);if($('clock').textContent!==text)$('clock').textContent=text;if($('phase-label').textContent!==text)$('phase-label').textContent=text;}
}
function changeMatchSetting(key,value){
 if(mode==='room'&&ranked?.free&&ranked.privateRoom){try{
  const session=freeMatchSession;if(!ranked.lobby||ranked.roomRole!=='create'||ranked.expired||busy||renderRecovery.blocked||session&&(session.closed||!session.inLobby||session.lobbyStarting||session.lobbyReady[session.localIndex]))return false;
  const previous=session?.matchSettings||ranked.roomSettings||{timeLimit:45,topSize:1},settings=normalizeMatchSettings({...previous,[key]:value});
  if(!['timeLimit','topSize'].includes(key)||settings[key]!==value)return false;
  const before=previous[key];if(session)session.changeSettings(settings);else{ranked.roomSettings=settings;showRoomLobby();}
  $('stage-error').textContent='';window.dispatchEvent(new CustomEvent('moji-app-setting',{detail:{name:key==='timeLimit'?'time_limit_s':'top_size',before,after:value}}));return true;
 }catch(error){$('stage-error').textContent=error.message;return false;}}
 if(!matchSettingsAllowed(mode)||phase!=='ready'||busy||!battle||renderRecovery.blocked)return false;
 const candidate=normalizeMatchSettings({...matchSettings,[key]:value});if(candidate[key]!==value)return false;
 if(candidate[key]===matchSettings[key])return true;
 const previous=battle;let next;
 try{
  next=new Battle(previous.tops.map(top=>top.glyph),{...previous.comLaunch},{stageId:previous.stage.id,...candidate,faceOpponent:mode==='local'});
  if(mode==='local')next.faceOpponent();view.setBattle(next);
 }catch(error){next?.dispose();view.setBattle(previous);$('stage-error').textContent=error.message;return false;}
 cancelStageDrags();battle=next;previous.dispose();const before=matchSettings[key];matchSettings=candidate;
 window.dispatchEvent(new CustomEvent('moji-app-setting',{detail:{name:key==='timeLimit'?'time_limit_s':'top_size',before,after:value}}));
 angle=0;power=.8;aimVisible=false;localActions=[null,null];localAim=[{angle:0,power:.8,visible:false},{angle:0,power:.8,visible:false}];
 $('player-label').textContent=mode==='local'?'1P':'あなた';$('opponent-label').textContent=mode==='local'?'2P':'COM';$('stage-error').textContent='';$('match-settings-notice').hidden=true;$('player-spin').value=1;$('com-spin').value=1;last=null;updateAim();showPhase('ready');return true;
}
function changeStage(stageId){
 if(mode==='room'&&ranked?.free&&ranked.privateRoom){
  const session=freeMatchSession;if(!ranked.lobby||ranked.roomRole!=='create'||ranked.expired||busy||renderRecovery.blocked||session&&(session.closed||!session.inLobby||session.lobbyStarting||session.lobbyReady[session.localIndex]))return false;
  stageId=getStage(stageId).id;if(stageId===ranked.roomStageId)return true;
  if(session)session.changeStage(stageId);else{ranked.roomStageId=stageId;startRankedPractice(true);showRoomLobby();}return true;
 }
 if(mode==='scout')return scout.changeStage(getStage(stageId).id);
 if(!(['standard','local'].includes(mode)||mode==='challenge'&&canChooseChallengeStage(streak,challengeStarted))||phase!=='ready'||busy||!battle||renderRecovery.blocked)return false;
 if(getStage(stageId).id===battle.stage.id)return true;
 const previous=battle,glyphs=previous.tops.map(top=>top.glyph),next=new Battle(glyphs,{...previous.comLaunch},{stageId,...matchOptions()});
 if(mode==='local')next.faceOpponent();
 try{view.setBattle(next);}catch(error){next.dispose();view.setBattle(previous);throw error;}
 cancelStageDrags();battle=next;previous.dispose();selectedStageId=next.stage.id;
 if(mode==='challenge')challengeStageId=next.stage.id;
 if(!writeSelectedStage(selectedStageId))$('storage-note').hidden=false;
 angle=0;power=.8;aimVisible=false;localActions=[null,null];localAim=[{angle:0,power:.8,visible:false},{angle:0,power:.8,visible:false}];
 $('player-label').textContent=mode==='local'?'1P':'あなた';$('opponent-label').textContent=mode==='challenge'?'CPU':mode==='local'?'2P':'COM';
 $('clock').textContent='00.0';$('player-spin').value=1;$('com-spin').value=1;last=null;updateAim();showPhase('ready');
 return true;
}
async function generate(reuse=false,seamless=false){
 if(busy||!library||!comLibrary)return;
 try{validateCharacter(selectedPlayer,regulation,library.supports);if(mode!=='challenge'&&ui.opponent.value.trim())validateCharacter(ui.opponent.value,regulation,comLibrary.supports);}catch{refreshInput();return;}
 busy=true;clearTimeout(metricTimer);ui.error.textContent='';$('setup-fields').disabled=true;$('prepare').disabled=true;$('local-start').disabled=true;$('challenge-start').disabled=true;if(!seamless)showPhase('generating');document.documentElement.dataset.appPreparing='true';$('loading').hidden=seamless;if(!seamless)$('loading').querySelector('p').textContent='文字を立体にしています…';$('retry-load').hidden=true;
 try{
  if(mode==='challenge')useComFont(nextChallengeFont());else useComFont(standardComFontId);
  const char=validateCharacter(selectedPlayer,regulation,library.supports),enemy=mode!=='challenge'&&reuse&&selectedCom?validateCharacter(selectedCom,regulation,comLibrary.supports):mode==='challenge'?(await drawChallengeEnemy([[comFontId,comLibrary]],{previous:selectedCom})).glyph:chooseCOM();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const glyphs=[library.get(char,regulation),comLibrary.get(enemy,regulation)];view ||= new ArenaView($('arena'),renderRecovery.quality,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});
  const comLaunch = (glyphs && glyphs.length >= 2)
  ? cpuAI.decideAction(glyphs[1], glyphs[0])
  : (() => {
      const c = createComLaunch(mode === 'challenge' ? 'strong' : difficulty);
      if (mode === 'standard') c.spinDirection = comSpinDirection;
      return c;
    })();
  const stageId=stageForMode(mode==='challenge'?challengeStageId:selectedStageId,mode).id;
  $('match-settings-notice').hidden=true;
  if(matchSettingsAllowed(mode)){try{matchSpawns(glyphs,matchSettings.topSize,getStage(stageId),mode==='local');}catch{matchSettings={...matchSettings,topSize:1};$('match-settings-notice').textContent='この組み合わせは配置できないため、大きさをx1に戻しました。';$('match-settings-notice').hidden=false;}}
  await warmAppPhysics(glyphs);const next=new Battle(glyphs,comLaunch,{stageId,...matchOptions()});if(mode==='local')next.faceOpponent();view.clearEffects();battle?.dispose();battle=next;selectedCom=enemy;if(mode==='challenge')challengeRound={player:{glyph:char,font:fontId},enemy:{glyph:enemy,font:comFontId},fontBag:[...challengeFontBag],skin:challengeSkin||skins.skinFor(char)?.id||'',trial:''};view.setBattle(battle);
  $('player-char').textContent=char;$('com-char').textContent=enemy;$('com-char').dataset.font=comFontId;
  $('player-label').textContent=mode==='local'?'1P':'あなた';$('opponent-label').textContent=mode==='challenge'?'CPU':mode==='local'?'2P':'COM';
  setGauges(glyphs[0]);$('clock').textContent='00.0';$('player-spin').value=1;$('com-spin').value=1;angle=0;power=.8;aimVisible=false;localActions=[null,null];localAim=[{angle:0,power:.8,visible:false},{angle:0,power:.8,visible:false}];localDrags.clear();busy=false;updateAim();save();showPhase('ready');if(!seamless)showRoundIntro();window.scrollTo({top:0,behavior:'instant'});$('arena').focus({preventScroll:true});
  $('loading').hidden=true;last=null;sound.scout('appear');void view.animateTops([0,1]);view.draw(battle,1,0);
 }catch(error){showPhase('setup');ui.error.textContent=error.message||'文字を生成できませんでした。別の文字を試してください。';}
 finally{document.documentElement.dataset.appPreparing='false';busy=false;$('setup-fields').disabled=false;refreshInput();$('loading').hidden=!renderRecovery.blocked;}
 updateSpinDirectionButton();
}
function updateAim(){updatePullCancelZones();if(mode==='local')localAim.forEach((aim,index)=>view?.aim(aim.angle,aim.power,phase==='ready'&&aim.visible,index));else{view?.aim(angle,power,phase==='ready'&&aimVisible,0);view?.aim(0,0,false,1);}}
function showRoundIntro(){const intro=$('round-intro'),enemy=['ranked','room'].includes(mode)?ranked?.players?.[1-(ranked.localIndex||0)]?.glyph:battle?.tops[1]?.glyph.char||selectedCom||'？';intro.textContent=mode==='challenge'?`${streak+1}戦目 ${enemy}`:mode==='local'?'1P VS 2P':['ranked','room'].includes(mode)?`${enemy||'？'}  VS`:'試合開始';intro.classList.remove('is-visible');void intro.offsetWidth;intro.classList.add('is-visible');}
let budgetRankingsPromise;
const liveRatingRankings=true;
const wait=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds));
let matchIdentityReady=false,matchIdentityRequest=null;
async function api(path,options={}){
 if(ranked?.free&&freeMatchSession){
  if(path==='ranked/ready')return freeMatchSession.markReady();
  if(path==='ranked/action')return freeMatchSession.submitAction(JSON.parse(options.body));
  if(path.startsWith('room/status?'))return freeMatchSession.status();
  throw new Error('フリーマッチではこの操作は利用できません。');
 }
 if(BUDGET_PAUSED&&(!previewOnlineOrigin()||!["identity","room/status","room/watch","rankings","rankings/me","rankings/rating","rankings/rating/self","rankings/scout","challenge/start","challenge/status","challenge/win","challenge/result","challenge/finish","room/create","room/join","room/rematch","room/leave","ranked/join","ranked/status","ranked/watch","ranked/match-watch","ranked/ready","ranked/action","ranked/result","ranked/leave","free/join","free/status","free/ready","free/action","free/result","free/leave"].includes(path.split("?")[0]))){
  const url=new URL(path,'https://local.invalid/');
  if((options.method||'GET')==='GET'&&(url.pathname==='/rankings'||url.pathname==='/rankings/rating')){
   budgetRankingsPromise??=fetch('./budget-rankings.json',{cache:'force-cache'}).then(response=>{if(!response.ok)throw new Error('読み込み中...');return response.json();}).catch(error=>{budgetRankingsPromise=null;throw error;});
   const snapshots=await budgetRankingsPromise,period=url.searchParams.get('period')||'current',type=url.pathname==='/rankings'?'streak':url.searchParams.has('event')?'event':'rating';
   const data=snapshots.rankings[`${period}:${type}`];
   if(data)return structuredClone(data);
  }
  const error=new Error('オンライン機能はメンテナンス中です。');error.status=410;throw error;
 }

 const {timeoutMs=25000,...fetchOptions}=options;
 const response=await fetch(previewRankingUrl(path),{credentials:'same-origin',signal:AbortSignal.timeout(timeoutMs),...fetchOptions,headers:{'content-type':'application/json',...(fetchOptions.headers||{})}});
 let data={};try{data=await response.json();}catch{}
 if(!response.ok){const error=new Error(data.error||'ランキングに接続できませんでした。');error.status=response.status;error.code=data.code;error.retryAfterMs=Math.min(path==='challenge/win'?60000:10000,Math.max(0,Number(response.headers.get('retry-after'))*1000||0));throw error;}return data;
}
const transientApiError=error=>!error?.status||error.status===429||error.status>=500;
function requestMatchIdentity(withRating=false){
 if(matchIdentityRequest)return matchIdentityRequest;
 const fetchIdentity=async()=>{
  const path=withRating?'rankings/me?connect=1':'identity';
  const fetchOnce=async()=>{
   const data=await api(path,{timeoutMs:8000,headers:{}});
   if(withRating?!Number.isFinite(data.rating):data.ok!==true)throw new Error('端末の接続を確認できませんでした。');
   if(!withRating||data.connected===true)matchIdentityReady=true;
   return data;
  };
  try{return await fetchOnce();}catch(error){
   if(!transientApiError(error))throw error;
   await wait(Math.max(500,error.retryAfterMs||0));
   return fetchOnce();
  }
 };
 // Let Set-Cookie take effect before another tab requests its first identity.
 const locks=globalThis.navigator?.locks;
 matchIdentityRequest=(locks?locks.request('moji-blade:player-identity',fetchIdentity):fetchIdentity())
  .finally(()=>{matchIdentityRequest=null;});
 return matchIdentityRequest;
}
async function connectMatch(path,body,isActive=()=>true,maxAttempts=5){
 const check=()=>{if(!isActive())throw new DOMException('接続をキャンセルしました。','AbortError');};
 check();
 if(!matchIdentityReady&&matchIdentityRequest)await matchIdentityRequest;
 check();if(!matchIdentityReady)await requestMatchIdentity();
 let lastError;
 for(let attempt=0;attempt<maxAttempts;attempt++){
  check();try{return await api(path,{method:'POST',body:JSON.stringify(body),timeoutMs:8000});}
  catch(error){lastError=error;if(error.code==='match_paused'||(error.code==='match_busy'&&attempt>0)||!transientApiError(error)||attempt===maxAttempts-1)break;await wait(Math.max(error.retryAfterMs||0,1500*(attempt+1))+previewRetryJitter());}
 }
 throw lastError;
}
function cacheRankings(type,data,period='current'){try{const cache=JSON.parse(localStorage.getItem(RANKING_CACHE_KEY)||'{}');cache[`${period}:${type}`]={savedAt:Date.now(),data};localStorage.setItem(RANKING_CACHE_KEY,JSON.stringify(cache));}catch{}}
function cachedRankings(type,period='current'){try{const value=JSON.parse(localStorage.getItem(RANKING_CACHE_KEY)||'{}')?.[`${period}:${type}`];return value?.data&&Array.isArray(value.data.rankings)?value:null;}catch{return null;}}
function invalidateRankings(type,stage){
 try{
  const cache=JSON.parse(localStorage.getItem(RANKING_CACHE_KEY)||'{}');
  for(const key of stage?[`current:${type}:${stage}`,`current:${type}`]:[`current:${type}`])if(cache[key])cache[key].savedAt=0;
  localStorage.setItem(RANKING_CACHE_KEY,JSON.stringify(cache));
 }catch{}
}
function queueChallengeResult(payload){try{localStorage.setItem(PENDING_CHALLENGE_KEY,JSON.stringify(payload));}catch{}}
function clearQueuedChallengeResult(){try{localStorage.removeItem(PENDING_CHALLENGE_KEY);}catch{}}
async function retryQueuedChallengeResult(){
 let payload;try{payload=JSON.parse(localStorage.getItem(PENDING_CHALLENGE_KEY)||'null');}catch{return;}
 if(!payload?.sessionId)return;
 try{await api('challenge/finish',{method:'POST',body:JSON.stringify(payload),keepalive:true});clearQueuedChallengeResult();invalidateRankings('streak',challengeStageId);}
 catch(error){if([400,401,404,409].includes(error.status))clearQueuedChallengeResult();}
}
const requestId=prefix=>`${prefix}:${crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)}`;
const quantizeAngle=value=>Math.round((((value+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI)*10000);
const quantizePower=value=>Math.round(Math.max(.15,Math.min(1,value))*1000);
const decodeAction=value=>({angle:value.angleQ/10000,power:value.powerQ/1000,spinDirection:value.spinDirection===-1?-1:1});
function updateRankedButtonRating(value,eventId=null){if(eventId)return;ratingRevision++;currentRating=Number.isFinite(Number(value))?Number(value):1500;$('ranked-rating').textContent=`レート ${currentRating}`;}
async function loadCurrentRating(){
 if(!liveRatingRankings||ratingRequestPending||ratingRevision!==0)return;
 const revision=ratingRevision;
 ratingRequestPending=true;
 try{
  const connection=matchIdentityReady?null:await requestMatchIdentity(true);
  const {rating}=Number.isFinite(connection?.rating)?connection:await api('rankings/me',{headers:{}});
  if(revision===ratingRevision&&Number.isFinite(rating))updateRankedButtonRating(rating);
 }catch{}finally{ratingRequestPending=false;}
}
function saveRanked(value){try{if(value)localStorage.setItem(RANKED_KEY,JSON.stringify(value));else localStorage.removeItem(RANKED_KEY);}catch{$('storage-note').hidden=false;}}
function rankedOverlay({kind='waiting',title='',detail='',deadline=0,cancel=true}={}){
 if((mode==='ranked'||ranked?.kind==='free')&&kind==='practice'&&title==='マッチング中...'){title='対戦相手を探しています';detail||='待機中は試し打ちできます';}
 const overlay=$('ranked-overlay'),host=$(['preparing','aim','submitted'].includes(kind)?'battle-hud':'viewport');if(overlay.parentElement!==host)host.append(overlay);overlay.hidden=false;overlay.classList.toggle('is-preparing',kind==='preparing');overlay.classList.toggle('is-aiming',kind==='aim');overlay.classList.toggle('is-submitted',kind==='submitted');overlay.classList.toggle('is-practice',kind==='practice');overlay.classList.toggle('is-failed',kind==='failed');$('ranked-spinner').hidden=['aim','submitted','preparing','failed'].includes(kind);$('ranked-status').textContent=title;$('ranked-detail').textContent=detail;$('ranked-cancel').hidden=!cancel;$('ranked-cancel').textContent=kind==='failed'?'戻る':'キャンセル';$('ranked-retry').hidden=kind!=='failed';$('ranked-practice-label').hidden=kind!=='practice';overlay.dataset.deadline=deadline||'';updateRankedCountdown();
}
function hideRankedOverlay(){$('free-room-number').hidden=true;$('ranked-practice-label').hidden=true;$('ranked-overlay').hidden=true;$('ranked-overlay').classList.remove('is-aiming','is-submitted','is-preparing','is-practice','is-failed');$('ranked-overlay').dataset.deadline='';$('ranked-retry').hidden=true;$('ranked-cancel').textContent='キャンセル';}
function cancelRankedVersus(){
 clearTimeout(rankedIntroTimer);rankedIntroTimer=0;const overlay=$('ranked-versus');overlay.classList.remove('is-visible');overlay.hidden=true;
 sound.stopCue('versus');
 if(rankedIntroResolve){const resolve=rankedIntroResolve;rankedIntroResolve=null;resolve(false);}
}
function playRankedVersus(data){
 cancelRankedVersus();const local=data.players[data.localIndex],opponent=data.players[1-data.localIndex],overlay=$('ranked-versus');
 sound.preloadMatchCue('countdown');
 $('versus-opponent-name').textContent=opponent.name;$('versus-opponent-glyph').textContent=opponent.glyph;$('versus-opponent-glyph').style.fontFamily=`${FONTS[opponent.font].family},${FONTS[opponent.font].fallback}`;$('versus-opponent-rating').textContent=mode==='ranked'?`レート ${opponent.rating}`:'';
 $('versus-local-name').textContent=local.name;$('versus-local-glyph').textContent=local.glyph;$('versus-local-glyph').style.fontFamily=`${FONTS[local.font].family},${FONTS[local.font].fallback}`;$('versus-local-rating').textContent=mode==='ranked'?`レート ${local.rating}`:'';
 for(const [side,player] of [['local',local],['opponent',opponent]])applyGlyphFinish($('versus-'+side+'-glyph'),{skinFor:()=>skinById(player.skinId)},player.glyph);
 const duration=ranked?.free&&ranked.privateRoom?1800:RANKED_INTRO_MS;overlay.style.setProperty('--versus-duration',duration+'ms');
 hideRankedOverlay();showPhase('ranked-intro');overlay.hidden=false;void overlay.offsetWidth;overlay.classList.add('is-visible');sound.versus();
 return new Promise(resolve=>{rankedIntroResolve=resolve;rankedIntroTimer=setTimeout(()=>{rankedIntroTimer=0;rankedIntroResolve=null;overlay.classList.remove('is-visible');overlay.hidden=true;sound.stopCue('versus');resolve(true);},duration);});
}
function resetResultRating(message=''){
 cancelAnimationFrame(ratingFrame);ratingFrame=0;const output=$('result-ranking-status');output.className='result-ranking-status';output.textContent=message;
}
function showRatingPending(message='レート集計中...'){resetResultRating(message);$('result-ranking-status').classList.add('is-pending');}
function showRankedRating(result,animate=true){
 if(result?.settlement==='unrated'){resetResultRating(translate(result.reason==='mismatch'?'勝敗の報告が一致しなかったため、レートは変わりません。':'両者の結果が揃わなかったため、レートは変わりません。'));return;}
 const rating=Number(result?.rating),delta=Number(result?.delta);if(!Number.isFinite(rating)||!Number.isFinite(delta)){resetResultRating('結果を確認できませんでした。');return;}
 const previous=rating-delta,output=$('result-ranking-status'),tone=delta>0?'positive':delta<0?'negative':'neutral',key=`${rating}:${delta}`;
 if(ranked?.ratingAnimationKey===key)animate=false;else if(ranked)ranked.ratingAnimationKey=key;
 cancelAnimationFrame(ratingFrame);output.className=`result-ranking-status rating-change is-${tone}`;output.replaceChildren();
 const flow=document.createElement('span'),before=document.createElement('span'),arrow=document.createElement('span'),after=document.createElement('strong'),change=document.createElement('b');flow.className='rating-flow';before.textContent=`レート ${previous}`;arrow.className='rating-arrow';arrow.textContent='→';after.textContent=String(animate?previous:rating);change.className='rating-delta';change.textContent=`${delta>=0?'+':''}${delta}`;flow.append(before,arrow,after);output.append(flow,change);
 if(!animate||reducedMotion.matches){after.textContent=String(rating);output.classList.add('is-complete');return;}
 const started=performance.now();function update(now){const progress=Math.min(1,(now-started)/RATING_ANIMATION_MS),ease=1-(1-progress)**3;after.textContent=String(Math.round(previous+(rating-previous)*ease));if(progress<1)ratingFrame=requestAnimationFrame(update);else{ratingFrame=0;output.classList.add('is-complete');}}ratingFrame=requestAnimationFrame(update);
}
function setRatingSaveNote(message){
 const output=$('result-ranking-status');let note=output.querySelector('.rating-save-note');
 if(!message){note?.remove();return;}
 if(!note){note=document.createElement('small');note.className='rating-save-note';output.append(note);}note.textContent=message;
}
function syncRankedResultActions(current=ranked){
 if(mode!=='ranked'||phase!=='result'||ranked!==current)return;
 $('edit-character').disabled=false;
 $('replay').disabled=Boolean(current?.resultUnavailable);
 $('replay').textContent='次のバトル';
}
function showLocalRankedRating(current,outcome=current?.pendingResult?.outcome){
 const local=current?.players?.[current.localIndex],opponent=current?.players?.[1-current.localIndex];
 if(!local||!opponent){showRatingPending();return;}
 const before=Number(local.rating),expected=1/(1+10**((Number(opponent.rating)-before)/400));
 const rounded=Math.round(32*((outcome==='win'?1:0)-expected));
 const delta=outcome==='draw'?0:outcome==='win'?Math.max(1,rounded):Math.min(-1,rounded),rating=Math.max(0,before+delta);
 showRankedRating({rating,delta:rating-before});setRatingSaveNote('保存中...');
}
// expiresAt is on the server clock. Compare it with Date.now() only through
// serverNow, otherwise a phone clock that runs ahead ends the wait at once.
// The server still sends the real expiry over the watch socket or status.
function rankedWaitDeadline(data){
 const expiresAt=Number(data?.expiresAt),serverNow=Number(data?.serverNow);
 if(!expiresAt)return Infinity;
 if(serverNow)return Date.now()+Math.max(0,expiresAt-serverNow);
 return ranked?.deadline?Infinity:Date.now()+RANKED_WAIT_FALLBACK_MS;
}
function expireRankedWait(verified=false){
 if(mode!=='ranked'||!ranked||ranked.matchId)return;
 if(verified&&ranked.waitWatch){ranked.waitClosed=true;saveRanked(null);}
 if(ranked.expired)return;
 stopRankedWatch(ranked);
 ranked.expired=true;clearTimeout(rankedPollTimer);drag=null;aimVisible=false;updateAim();sound.pause();
 if(battle)battle.running=false;showPhase('matchmaking');
 rankedOverlay({kind:'failed',title:'対戦相手と\nマッチしませんでした',cancel:true});
 // One final lookup accepts a match made just before expiry. Never hide the
 // buttons while waiting for it, and never automatically create another queue.
 if(!verified&&ranked.ticketId&&!ranked.polling)pollRanked();
}
async function closeExpiredRankedWait(current){
 if(current.waitClosed||!/^m[23][kt]:/.test(current.ticketId||''))return;current.waitClosed=true;
 try{
  const data=await api('ranked/leave',{method:'POST',body:JSON.stringify({ticketId:current.ticketId,waitingOnly:true}),timeoutMs:8000,keepalive:true});
  if(data.matchId)await handleRankedStatus(data,current);
 }catch{ /* The server expires the ticket even if this final cleanup fails. */ }
}
function updateRankedCountdown(){
 if(ranked?.preparingUntil&&Date.now()>ranked.preparingUntil+2000&&!ranked.inputStarted&&!ranked.expired){
  if(ranked.free)closeFreeMatch();ranked.expired=true;clearTimeout(rankedPollTimer);clearRankedActionTimer();if(battle)battle.running=false;showPhase('matchmaking');
  rankedOverlay({kind:'failed',title:'対戦の準備が\n間に合いませんでした',cancel:true});return;
 }
 const overlay=$('ranked-overlay');if(overlay.hidden)return;
 const deadline=Number(overlay.dataset.deadline||0),output=$('ranked-countdown'),remaining=Math.max(0,(deadline-Date.now())/1000);
 output.textContent=deadline?(overlay.classList.contains('is-practice')?String(Math.ceil(remaining)):remaining.toFixed(1)):'';
 if(deadline&&remaining===0&&overlay.classList.contains('is-practice')&&
    (!ranked?.waitSocket||Date.now()>=deadline+1500))expireRankedWait();
}
function clearRankedActionTimer(){clearTimeout(rankedActionTimer);rankedActionTimer=0;}
function beginRankedInputTimer(serverDeadline){
 if(ranked?.inputDeadline)return ranked.inputDeadline;
 const localDeadline=Date.now()+RANKED_INPUT_MS;ranked.inputDeadline=Math.min(Number(serverDeadline)||localDeadline,localDeadline);clearRankedActionTimer();
 rankedActionTimer=setTimeout(()=>{rankedActionTimer=0;if(isNetworkMatch()&&phase==='ready'&&ranked?.matchId)submitRankedAction(true);},Math.max(0,ranked.inputDeadline-Date.now()));return ranked.inputDeadline;
}
async function submitRankedReady(){
 const current=ranked;if(!current?.matchId||current.readySending)return;current.readySending=true;
 showPhase('ranked-wait');rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});
 try{await handleRankedStatus(await rankedMatchCommand(current,'ready',{matchId:current.matchId}),current);}
 catch(error){if(ranked===current&&!current.completed&&!['battle','finishing','result','ranked-intro'].includes(phase)){if(!current.inputDeadline&&!current.waitDeadline)rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});scheduleRankedPoll(2000);}}
 finally{current.readySending=false;}
}
function scheduleRankedPoll(delay=1500){
 if(ranked?.free)delay=Math.min(delay,150);
 clearTimeout(rankedPollTimer);const current=ranked;if(!current||current.completed||current.expired||current.waitSocket||current.waitSocketTimer)return;
 if(current.matchSocket){
  const deadline=current.inputStarted?current.deadline:current.preparingUntil;
  if(deadline)rankedPollTimer=setTimeout(()=>{
   if(ranked!==current)return;
   current.matchWatchFallback=true;stopRankedMatchWatch(current);void pollRanked();
  },Math.max(250,deadline-Date.now()+500));
  return;
 }
 if(current.kind==='room'&&!current.free&&!current.matchId&&!current.previewPolling){waitForRoomPreviewJoin(current);return;}
 rankedPollTimer=setTimeout(()=>{if(ranked===current)pollRanked();},current.kind==='room'&&!current.free?roomPreviewPollDelay(current,delay,document.hidden,Date.now()):globalThis.document?.hidden?Math.max(delay,5000):delay);
}
function stopRankedMatchWatch(current){
 const socket=current?.matchSocket;
 if(!socket)return;
 current.matchSocket=null;
 current.resultSocketReady=false;
 clearTimeout(current.matchSocketTimer);
 current.matchRequest?.settle(null);
 socket.close();
}
function waitForRankedResultNotice(current,remainingMs){
 if(current?.pushedResult||!current?.matchSocket)return Promise.resolve(current?.pushedResult||null);
 return new Promise(resolve=>{
  const settle=result=>{clearTimeout(timer);current.resultWatchWake=null;resolve(result);};
  const timer=setTimeout(()=>settle(null),Math.min(121000,Math.max(500,Number(remainingMs)+500||500)));
  current.resultWatchWake=settle;
 });
}
function watchRankedMatch(current){
 if(!current.matchWatch||current.matchWatchFallback||current.matchSocket||typeof WebSocket==='undefined')return;
 const url=new URL('/api/moji-blade/ranked/match-watch',location.href);
 url.protocol=url.protocol==='https:'?'wss:':'ws:';
 url.search=new URLSearchParams({match:current.matchId,season:'v400'});
 let socket;
 try{socket=current.matchSocket=new WebSocket(url);}
 catch{current.matchWatchFallback=true;current.resultWatchWake?.(null);return;}
 const active=()=>ranked===current&&current.matchSocket===socket&&!current.expired&&!current.completed;
 const reconnect=()=>{
  if(!active())return;
  stopRankedMatchWatch(current);
  if(current.matchRetried){
   current.matchWatchFallback=true;current.resultWatchWake?.(null);
   if(!current.matchStarted)scheduleRankedPoll(0);
   return;
  }
  current.matchRetried=true;
  watchRankedMatch(current);
  if(!current.matchStarted)scheduleRankedPoll(0);
 };
 current.matchSocketTimer=setTimeout(reconnect,2500);
 socket.addEventListener('open',()=>{if(active())clearTimeout(current.matchSocketTimer);});
 socket.addEventListener('close',reconnect);
 socket.addEventListener('message',event=>{
  if(!active())return;
  let message;
  try{message=JSON.parse(event.data);}catch{return;}
  if(message.id){
   if(current.matchRequest?.id===message.id)current.matchRequest.settle(message.status>=400?null:message.data);
   return;
  }
  const data=message.data;
  if(!data||data.matchId!==current.matchId)return;
  if(message.resultSocket===true)current.resultSocketReady=true;
  if(data.ownResolved&&data.result){
   current.pushedResult=data.result;
   current.resultWatchWake?.(data.result);
   if(current.matchStarted)return;
  }
  if(data.state==='aim'&&(!data.inputStarted||current.inputStarted))return;
  void handleRankedStatus(data,current).catch(()=>{
   if(active()){current.matchWatchFallback=true;stopRankedMatchWatch(current);scheduleRankedPoll(0);}
  });
 });
}
function rankedMatchSocketCommand(current,op,body,timeoutMs=1800){
 const socket=current.matchSocket;
 if(socket?.readyState!==1||current.matchRequest)return null;
 const id=current.matchRequestId=(current.matchRequestId||0)+1;
 return new Promise(resolve=>{
   const settle=value=>{clearTimeout(timer);current.matchRequest=null;resolve(value);};
   const timer=setTimeout(()=>settle(null),timeoutMs);
   current.matchRequest={id,settle};
   try{socket.send(JSON.stringify({op,id,...body}));}catch{settle(null);}
 });
}
async function rankedMatchCommand(current,op,body){
 const data=await rankedMatchSocketCommand(current,op,body);
 if(data)return data;
 return api(`ranked/${op}`,{method:'POST',body:JSON.stringify(body),timeoutMs:8000});
}
function stopRankedWatch(current,keepStream=false){
 if(!current)return;
 clearTimeout(current.waitSocketTimer);current.waitSocketTimer=0;
 const socket=current.waitSocket;current.waitSocket=null;
 const retained=rankedWaitStream?.socket;
 if(!keepStream){rankedWaitStream=null;retained?.close();}
 if(socket!==retained)socket?.close();
}
function handleRankedWaitNotice(current,{state,data}){
 if(!['matched','check','expired','closed','cancelled'].includes(state))return;
 stopRankedWatch(current,state==='matched');current.waitSocketRetried=false;
 if(state==='expired'){expireRankedWait(true);return;}
 if(state==='closed'||state==='cancelled'){void handleRankedStatus({state},current);return;}
 if(state==='matched'&&data?.ticketId===current.ticketId&&data.matchId){
  void handleRankedStatus(data,current).catch(()=>{if(ranked===current&&!current.completed)void pollRanked();});
  return;
 }
 void pollRanked();
}
function watchRankedWait(current){
 if(!current.waitWatch||current.waitFallback||typeof WebSocket==='undefined')return false;
 if(current.waitSocket||current.waitSocketTimer)return true;
 clearTimeout(rankedPollTimer);
 const stream=rankedWaitStream;
 if(current.waitRetained&&stream?.key===current.waitKey&&stream.socket.readyState===1){
  current.waitSocket=stream.socket;
  const notice=stream.notice;stream.notice=null;
  if(notice?.ticketId===current.ticketId)handleRankedWaitNotice(current,notice);
  return true;
 }
 current.waitRetained=false;
 stopRankedWatch(current);
 const url=new URL('/api/moji-blade/ranked/watch',location.href);
 url.protocol=url.protocol==='https:'?'wss:':'ws:';
 url.search=new URLSearchParams({ticket:current.ticketId,season:'v400',details:'1'});
 if(current.waitReuse)url.searchParams.set('reuse','1');
 let socket;
 try{socket=current.waitSocket=new WebSocket(url);}
 catch{current.waitFallback=2000;return false;}
 const active=()=>ranked?.waitSocket===socket&&!ranked.matchId&&!ranked.expired?ranked:null;
 const disconnected=()=>{
  const waiting=active();
  if(rankedWaitStream?.socket===socket)rankedWaitStream=null;
  if(!waiting)return;
  stopRankedWatch(waiting);
  if(waiting.waitSocketRetried){waiting.waitFallback=2000;scheduleRankedPoll(waiting.waitFallback);return;}
  waiting.waitSocketRetried=true;
  waiting.waitSocketTimer=setTimeout(()=>{waiting.waitSocketTimer=0;if(ranked===waiting&&!waiting.expired)watchRankedWait(waiting);},500);
 };
 current.waitSocketTimer=setTimeout(disconnected,3000);
 socket.addEventListener('open',()=>{if(active()){clearTimeout(current.waitSocketTimer);current.waitSocketTimer=0;}});
 socket.addEventListener('close',disconnected);
 socket.addEventListener('message',event=>{
  let notice;try{notice=JSON.parse(event.data);}catch{return;}
  if(!notice)return;
  const waiting=active();
  if(notice.state==='watch-ready'){
   if(waiting&&current.waitReuse&&/^[a-f0-9]{32}$/.test(notice.waitKey||''))rankedWaitStream={socket,key:notice.waitKey,notice:null};
   return;
  }
  const retained=rankedWaitStream?.socket===socket?rankedWaitStream:null;
  if(waiting&&(!retained||notice.ticketId===waiting.ticketId))handleRankedWaitNotice(waiting,notice);
  else if(retained&&ranked?.waitKey===retained.key&&!ranked.ticketId)retained.notice=notice;
 });
 return true;
}
async function pollRanked(){
 const current=ranked;if(!current||current.polling||current.completed)return;current.polling=true;
 try{
  const path=current.kind==='room'?`room/status?code=${encodeURIComponent(current.roomCode)}`:`ranked/status?ticket=${encodeURIComponent(current.ticketId)}${current.matchId?'&match='+encodeURIComponent(current.matchId):''}`;
  await handleRankedStatus(await api(path,{headers:{},timeoutMs:8000}),current);
 }catch(error){
  if(ranked!==current||current.expired||current.completed||['battle','finishing','result','ranked-intro'].includes(phase))return;
  if(!current.matchId)rankedOverlay({kind:'practice',title:'マッチング中...',detail:'通信を再試行しています',deadline:current.deadline||0,cancel:true});
  else if(!current.inputDeadline&&!current.waitDeadline)rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});
  if(current.waitWatch&&!current.matchId)current.waitFallback=Math.min(8000,Math.max(2000,current.waitFallback||1000)*2);
  scheduleRankedPoll(Math.max(current.waitFallback||0,error?.retryAfterMs||0,error?.status===429||error?.status>=500?6000:3000));
 }finally{current.polling=false;}
}
function startRankedPractice(keepOpponent=false){
 if(!ranked||ranked.matchId)return;
 if(ranked.free&&ranked.privateRoom){const local=freeMatchSession&&!freeMatchSession.closed?freeMatchSession.status().players[freeMatchSession.localIndex]:ranked.initialPlayer,selectedFont=local?.font||ranked.lobbyDraft?.font||fontId;if(fontLibraries.has(selectedFont)){fontId=selectedFont;library=fontLibraries.get(selectedFont);}}
 let char=ranked.practiceGlyph||validateCharacter(ui.character.value,regulation,library.supports);
 if(ranked.free&&ranked.privateRoom&&library.hasBundledOutline?.(char)===false){char=randomRoomLobbyGlyph(fontId);if(!char)throw Error('この書体では試し打ちの文字を読み込めません。');ranked.practiceGlyph=char;}
 if(!ranked.free)ranked.initialPlayer={skinId:skins.skinFor(char)?.id};
 const enemy=keepOpponent&&selectedCom?selectedCom:chooseCOM(true,ranked.eventId),glyphs=[library.get(char,regulation),comLibrary.get(enemy,regulation)];
 battle?.dispose();battle=new Battle(glyphs,(glyphs&&glyphs.length>=2?cpuAI.decideAction(glyphs[1],glyphs[0]):createComLaunch('normal')),{stageId:ranked.free&&ranked.privateRoom?ranked.roomStageId||'standard':'standard',...(ranked.free&&ranked.privateRoom?ranked.roomSettings:{})});ranked.practice=true;ranked.practiceFont=fontId;ranked.localIndex=0;selectedCom=enemy;drag=null;view ||= new ArenaView($('arena'),renderRecovery.quality,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});view.clearEffects();view.setBattle(battle,0);
 document.body.style.setProperty('--glyph-font',`${FONTS[fontId].family},${FONTS[fontId].fallback}`);document.body.style.setProperty('--com-glyph-font',`${FONTS[comFontId].family},${FONTS[comFontId].fallback}`);
 $('player-label').textContent=ranked.initialPlayer?.name||cleanedName().name;$('opponent-label').textContent='お試しCPU';$('player-char').textContent=char;$('com-char').textContent=enemy;$('player-spin').value=1;$('com-spin').value=1;$('clock').textContent='00.0';angle=0;power=.8;aimVisible=false;showPhase('ready');if(ranked.free)showFreeMatchWaiting();else rankedOverlay({kind:'practice',title:mode==='room'?`ルーム ${ranked.roomCode}・待機中`:'マッチング中...',deadline:mode==='room'?0:ranked.deadline||0,cancel:true});$('arena').focus({preventScroll:true});
}
async function prepareRankedBattle(data){
 if(battle&&ranked?.matchId===data.matchId)return;
 busy=true;$('loading').hidden=false;$('loading').querySelector('p').textContent='対戦する文字を立体にしています…';
 try{
  const local=data.players[data.localIndex],opponent=data.players[1-data.localIndex];if(mode==='ranked')updateRankedButtonRating(local.rating,ranked.eventId);document.body.style.setProperty('--glyph-font',`${FONTS[local.font].family},${FONTS[local.font].fallback}`);document.body.style.setProperty('--com-glyph-font',`${FONTS[opponent.font].family},${FONTS[opponent.font].fallback}`);
  const glyphs=data.players.map(player=>{const lib=fontLibraries.get(player.font);if(!lib||(mode!=='room'&&!lib.hasBundledOutline(player.glyph)))throw new Error('対戦文字のデータを読み込めません。');return lib.get(player.glyph,regulation);});
  battle?.dispose();battle=new Battle(glyphs,undefined,{stageId:ranked?.free&&ranked.privateRoom?data.stageId||'standard':'standard',...(ranked?.free&&ranked.privateRoom?{...data.settings,faceOpponent:true,finiteRopes:data.finiteRopes===true,stageSeed:data.stageSeed}:{})});battle.faceOpponent();ranked.practice=false;ranked.matchId=data.matchId;ranked.localIndex=data.localIndex;ranked.players=data.players;ranked.deadline=data.serverNow&&data.actionDeadline?Date.now()+Math.max(0,data.actionDeadline-data.serverNow):data.actionDeadline;drag=null;
  view ||= new ArenaView($('arena'),renderRecovery.quality,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});view.clearEffects();view.setBattle(battle,data.localIndex);
  $('player-label').textContent=mode==='ranked'?`${local.name||'ゲスト'}\nレート ${local.rating}`:local.name||'ゲスト';$('opponent-label').textContent=mode==='ranked'?`${opponent.name}\nレート ${opponent.rating}`:opponent.name;$('player-char').textContent=local.glyph;$('com-char').textContent=opponent.glyph;$('player-spin').value=1;$('com-spin').value=1;$('clock').textContent='00.0';angle=0;power=.8;aimVisible=false;if(mode==='ranked')saveRanked({ticketId:ranked.ticketId,matchId:data.matchId,eventId:ranked.eventId,...(ranked.pendingResult?{pendingResult:ranked.pendingResult}:{})});
 }finally{busy=false;$('loading').hidden=true;}
}
function rankedResultView(data){
 stopRankedMatchWatch(ranked);clearTimeout(rankedPollTimer);cancelRankedVersus();ranked.completed=Boolean(data.result);ranked.serverResult=data.result||null;if(data.result&&pendingRankedResult===ranked)pendingRankedResult=null;hideRankedOverlay();showPhase('result');
 const outcome=data.result?.outcome||ranked.pendingResult?.outcome||'loss',local=data.players[data.localIndex],opponent=data.players[1-data.localIndex],winner=outcome==='win'?local:outcome==='loss'?opponent:null,title=$('result-title');
 const unknownOutcome=data.result?.settlement==='unrated'&&!data.result.outcome&&!ranked.pendingResult;resetOpponentResultMessage();if(!unknownOutcome)showOpponentResultMessage(opponent.glyph,outcome==='draw'?null:outcome==='win');
 title.textContent=unknownOutcome?translate('対戦終了'):outcome==='loss'?`${local.glyph} LOSE`:winner?`${winner.glyph} WIN!`:'DRAW!';title.style.color=outcome==='win'?'#2869dc':outcome==='loss'?'#cc4735':'#405269';title.style.setProperty('--winner-font',winner?'var(--glyph-font)':'system-ui');
 $('result-actions').hidden=false;$('result-actions').classList.remove('challenge-ended');$('next-battle').hidden=true;$('replay').hidden=false;$('save-result').hidden=true;$('share-result').hidden=true;
 if(data.result){if(data.result.settlement!=='unrated'){invalidatePreviewRating(ranked.eventId);updateRankedButtonRating(data.result.rating,ranked.eventId);}showRankedRating(data.result);saveRanked(null);}
 else if(ranked.pendingResult){showRatingPending(translate('両者の対戦結果を確認中…'));reportRankedResult(outcome).catch(()=>{});}
 else{ranked.resultUnavailable=true;resetResultRating('結果を確認できませんでした。文字選びに戻ってください。');saveRanked(null);}
 syncRankedResultActions();sound.result(outcome==='win');title.focus({preventScroll:true});
}
async function handleRankedStatus(data,current=ranked){
 if(!current||ranked!==current||current.completed)return;
 if(data.ticketId&&current.ticketId&&data.ticketId!==current.ticketId)return;
 if(current.matchId&&data.matchId&&current.matchId!==data.matchId)return;
 if(Object.hasOwn(data,'eventId'))current.eventId=data.eventId;
 // Delayed polls must not rewind an active battle or overwrite its result.
 if(!current.practice&&['battle','finishing','result','ranked-intro'].includes(phase))return;
 if(current.matchId&&!current.recovering&&['waiting','matching','expired'].includes(data.state))return;
 if(data.state==='waiting'||data.state==='matching'){
  if(current.expired){closeExpiredRankedWait(current);return;}
  ranked.deadline=Math.min(rankedWaitDeadline(data),ranked.deadline||Infinity);
  if(!ranked.practice)startRankedPractice();
  rankedOverlay({kind:'practice',title:mode==='room'?`ルーム ${ranked.roomCode}・待機中`:'マッチング中...',deadline:mode==='room'?0:ranked.deadline,cancel:true});
  current.waitWatch||=data.watch===true;
  current.waitReuse||=data.watchReuse===true;
  current.waitRetained=data.waitRetained===true;
  if(!watchRankedWait(current)){
   if(current.waitFallback)current.waitFallback=Math.min(8000,current.waitFallback*2);
   scheduleRankedPoll(current.waitFallback||2500);
  }
  return;
 }
 if(data.state==='expired'){clearRankedActionTimer();clearTimeout(rankedPollTimer);if(mode==='ranked'){expireRankedWait(true);return;}ranked.expired=true;if(battle)battle.running=false;showPhase('matchmaking');rankedOverlay({kind:'failed',title:'ルームの有効期限が\n切れました',cancel:true});return;}
 if(['aim','playing','finished'].includes(data.state)){
  clearTimeout(rankedPollTimer);stopRankedWatch(current,true);current.waitFallback=0;current.expired=false;
  if(data.state==='aim'&&!data.inputStarted&&!current.preparingUntil)current.preparingUntil=Date.now()+Math.max(0,Number(data.prepareDeadline||Date.now()+60000)-Number(data.serverNow||Date.now()));
  if(data.inputStarted||data.state!=='aim')current.preparingUntil=0;
  if(current.practice||!current.matchId){drag=null;showPhase('ranked-wait');rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});}
  try{await prepareRankedBattle(data);}catch(error){if(ranked!==current)return;if(current.free)freeMatchSession?.preparation?.('preparing','failed','preparation_failed');current.expired=true;if(battle)battle.running=false;showPhase('matchmaking');rankedOverlay({kind:'failed',title:'対戦する文字を\n生成できませんでした',detail:error.message,cancel:true});return;}if(ranked!==current)return;
  if(data.state==='aim'&&data.matchWatch===true){current.matchWatch=true;watchRankedMatch(current);}
  if(data.ownResolved&&data.result){rankedResultView(data);return;}
  if(data.state==='finished'){rankedResultView(data);return;}
  const shouldIntroduce=['aim','playing'].includes(data.state)&&!data.submitted&&!ranked.recovering&&ranked.introMatchId!==data.matchId;
  if(ranked.recovering)ranked.introMatchId=data.matchId;
  ranked.recovering=false;
  if(shouldIntroduce){ranked.introMatchId=data.matchId;const completed=await playRankedVersus(data);if(!completed||ranked!==current||ranked.matchId!==data.matchId)return;if(data.state==='aim'){await submitRankedReady();return;}}
  if(data.state==='aim'){
   if(current.inputStarted&&!data.inputStarted){scheduleRankedPoll(current.action?900:1500);return;}
   if(current.readyAccepted&&!data.ready){scheduleRankedPoll(1500);return;}
   current.readyAccepted||=data.ready;current.inputStarted||=data.inputStarted;
   if(!data.ready){showPhase('ranked-wait');rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});submitRankedReady();return;}
   if(!data.inputStarted){showPhase(current.rematch&&!current.action?'ready':'ranked-wait');rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});scheduleRankedPoll(1500);return;}
   ranked.deadline=data.serverNow&&data.actionDeadline?Date.now()+Math.max(0,data.actionDeadline-data.serverNow):data.actionDeadline;
   if(current.action&&!data.submitted){sound.countdown();if(!current.actionSending)sendRankedAction(current);scheduleRankedPoll(2000);return;}
   if(data.submitted){clearRankedActionTimer();ranked.waitDeadline||=Math.min(Number(ranked.deadline)||Infinity,Date.now()+RANKED_INPUT_MS);showPhase('ranked-wait');sound.countdown();rankedOverlay({kind:'submitted',deadline:ranked.waitDeadline,cancel:false});scheduleRankedPoll(900);}
   else{showPhase('ready');sound.countdown();rankedOverlay({kind:'aim',title:'発射まで',deadline:beginRankedInputTimer(ranked.deadline),cancel:false});$('arena').focus({preventScroll:true});scheduleRankedPoll(1500);}
   return;
  }
  if(data.state==='playing'&&data.descriptor){
   clearRankedActionTimer();if(data.descriptor.physicsVersion!==PHYSICS_VERSION)throw new Error('物理バージョンが一致しません。再読み込みしてください。');
   const actions=canonicalRankedActions(data.descriptor.actions.map(decodeAction));
   if(current.free){
    const session=freeMatchSession;if(!session||session.closed||current.ticketAuthorizing)return;
    current.ticketAuthorizing=true;
    try{await session.authorizeStart();}catch(error){if(ranked===current&&!current.expired)freeMatchFailed(error.message);return;}finally{current.ticketAuthorizing=false;}
    if(ranked!==current||current.expired||session!==freeMatchSession||session.closed)return;
    session.markBattleStarted();
   }
   current.matchStarted=true;current.matchRetried=false;
   clearTimeout(rankedPollTimer);hideRankedOverlay();if(!battle.running&&!battle.result){if(battle.roulette){battle.setStageSeed(data.descriptor.stageSeed);battle.setStageAimPhase(data.descriptor.stageAimPhase??freeMatchSession?.stageAimPhase??0);}if(battle.launchPair(actions)&&current.free&&!current.practice&&freeMatchSession){const {search_id}=freeMatchSession.telemetryContext();const player=data.players[data.localIndex];trackFeature('web_casual_launch',{mode:current.privateRoom?'room':'free',search_id,glyph:player?.glyph,font:player?.font,stage:battle.stage.id});}}showPhase('battle');startMatchVideo();sound.launch();return;
  }
 }
 if(['cancelled','closed','none'].includes(data.state)){clearRankedActionTimer();clearTimeout(rankedPollTimer);stopRankedWatch(current);stopRankedMatchWatch(current);cancelRankedVersus();ranked.expired=true;if(battle)battle.running=false;saveRanked(null);showPhase('matchmaking');rankedOverlay({kind:'failed',title:data.cancelReason==='preparation-timeout'?'対戦の準備が\n間に合いませんでした':mode==='room'?'ルームが\n終了しました':'マッチング接続が\n切れました',detail:'戻るか、もう一度接続してください。',cancel:true});return;}
 scheduleRankedPoll(1500);
}
async function beginRanked(eventId=null){
 if(busy||rankingBusy||ranked)return;
 if(!eventId&&isQuickMatchGlyphRestricted(firstCharacter(ui.character.value))){updateOnlineCharacterEligibility();return;}
 sound.unlock();const char=validateCharacter(ui.character.value,regulation,library.supports),name=cleanedName();
 if(!isRankedCharacter(char)){ui.error.textContent='ランクマッチでは装飾文字や端末依存系の文字は使用できません。';return;}if(!library.hasBundledOutline(char)){ui.error.textContent='ランクマッチでは、選んだ書体に収録された文字を使ってください。';return;}if(!name.valid){ui.error.textContent='名前は8文字以内にしてください。';return;}
 if(eventId&&(eventId!==EVENT_ID||!isEventCharacter(char,fontId))){ui.error.textContent='ひらがな1文字を選んでください。';return;}
 sound.preloadMatchCue('versus');mode='ranked';window.scrollTo({top:0,behavior:'instant'});view ||= new ArenaView($('arena'),undefined,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});ranked={ticketId:'',eventId,completed:false,localIndex:0,practice:false,introMatchId:null,recovering:false,ratingAnimationKey:null,deadline:0};showPhase('matchmaking');startRankedPractice();
 const current=ranked;
 try{if(pendingRankedLeave)await pendingRankedLeave;if(pendingRankedResult&&!pendingRankedResult.completed){rankedOverlay({kind:'practice',title:'読み込み中...',cancel:true});await waitForRankedResult(pendingRankedResult);}if(ranked!==current||current.expired)return;current.deadline=Date.now()+30000;rankedOverlay({kind:'practice',title:'マッチング中...',deadline:current.deadline,cancel:true});
  current.waitKey=rankedWaitStream?.socket.readyState===1?rankedWaitStream.key:null;
  const data=await connectMatch('ranked/join',{name:name.name,glyph:char,font:fontId,physicsVersion:PHYSICS_VERSION,skinId:skins.skinFor(char)?.id,listed:true,eventId,...(current.waitKey&&{waitKey:current.waitKey})},()=>ranked===current&&!current.expired);
  if(ranked!==current){if(data.ticketId)api('ranked/leave',{method:'POST',body:JSON.stringify({ticketId:data.ticketId}),keepalive:true}).catch(()=>{});return;}ranked.ticketId=data.ticketId;saveRanked({ticketId:data.ticketId,eventId});await handleRankedStatus(data,current);}
 catch(error){if(ranked!==current||current.expired)return;if(!pendingRankedResult)saveRanked(null);if(ranked){ranked.expired=true;if(battle)battle.running=false;showPhase('matchmaking');rankedOverlay({kind:'failed',title:'マッチングに\n接続できませんでした',detail:error.message,cancel:true});}else{showPhase('setup');ui.error.textContent=error.message;refreshInput();}}
}
let freeMatchHandle=null,freeMatchSession=null,freeMatchTimeout=0,freeMatchStarting=false;
function freeMatchFailed(message,errorCode='connection_closed'){
 clearTimeout(freeMatchTimeout);
 if(!ranked?.free||ranked.completed&&!ranked.privateRoom)return;
 const preserveResult=ranked.privateRoom&&ranked.freeResultState==='confirmed'&&battle?.result&&phase==='finishing';
 closeFreeMatch(errorCode);ranked.expired=true;clearTimeout(rankedPollTimer);clearRankedActionTimer();cancelRankedVersus();if(battle)battle.running=false;
 ranked.freeConnectionMessage=message;if(preserveResult)return;
 if(phase==='result'){$('result-ranking-status').textContent=message;$('replay').disabled=true;$('edit-character').textContent='HOMEへ戻る';$('edit-character').dataset.roomLobbyReturn='false';$('edit-character').disabled=false;return;}
 if(ranked.lobby){showRoomLobby(message);return;}
 showPhase('matchmaking');rankedOverlay({kind:'failed',detail:message||'通信に接続できませんでした。',cancel:true});
}
function showFreeMatchWaiting(){
 if(!ranked?.free||ranked.expired)return;
 if(ranked.privateRoom){showRoomLobby();return;}
 const roomReady=ranked.privateRoom&&ranked.roomRole==='create'&&ranked.waitingRegistered;
 const title=roomReady?'参加を待っています':ranked.privateRoom?(ranked.roomRole==='create'?'ルームを準備しています':'ルームに接続しています'):'対戦相手を探しています';
 $('free-room-number').hidden=!roomReady;
 $('free-room-number-value').textContent=roomReady?ranked.roomCode:'';
 if(!roomReady)$('free-room-copy-feedback').textContent='';
 rankedOverlay({kind:'practice',title,deadline:ranked.waitDeadline,cancel:true});
}
function freeMatchResultStatus(){
 if(!ranked?.free)return;
 const state=ranked.freeResultState||freeMatchSession?.resultState;
 if(state==='mismatch'){$('result-title').textContent='対戦結果なし';$('result-title').style.color='#405269';resetOpponentResultMessage();}
 $('result-ranking-status').textContent=state==='confirmed'?'':state==='mismatch'?'対戦結果が一致しません。文字選びへ戻ってください。':'相手の結果を確認中…';
 $('replay').hidden=false;$('replay').textContent=ranked.privateRoom?'再戦':'再戦する';
 if(state==='confirmed'&&freeMatchSession?.selectionEditing?.[1-ranked.localIndex])$('result-ranking-status').textContent='相手が文字を選んでいます…';
 const canReturnToLobby=ranked.privateRoom&&!ranked.expired&&state!=='mismatch';$('edit-character').textContent=canReturnToLobby?'ロビーへ戻る':'HOMEへ戻る';$('edit-character').dataset.roomLobbyReturn=String(Boolean(canReturnToLobby));$('edit-character').disabled=canReturnToLobby&&state!=='confirmed';
 if(freeMatchSession?.inLobby)$('result-ranking-status').textContent='相手はロビーに戻りました。';
 if(ranked.expired&&ranked.freeConnectionMessage)$('result-ranking-status').textContent=ranked.freeConnectionMessage;
 $('replay').disabled=state!=='confirmed'||Boolean(ranked.expired)||Boolean(ranked.rematchSending)||(ranked.privateRoom?Boolean(freeMatchSession?.waitingForSelection)||Boolean(freeMatchSession?.inLobby):!ranked.completed);
}
// A waiting host owns room choices before the two-peer session exists.
// Snapshot them before onLobby callbacks replace the view with session defaults.
function canEditRoomSkin(){
 if(!ranked?.free||!ranked.privateRoom||!ranked.lobby||ranked.expired||busy||renderRecovery.blocked)return false;
 const session=freeMatchSession;return !session||session.inLobby&&!session.closed&&!session.lobbyStarting&&!session.lobbyReady[session.localIndex];
}
function syncRoomLobbySkin(){
 if(!canEditRoomSkin())return;
 const skinId=skins.skinFor(ranked.practiceGlyph||ranked.initialPlayer?.glyph)?.id||'blue';
 ranked.initialPlayer={...ranked.initialPlayer,skinId};
 if(freeMatchSession)freeMatchSession.changeSkin(skinId);
 if(ranked.practice&&battle)view?.setBattle(battle,0);
 showRoomLobby();
}
function configureRoomLobby(session,current){
 const stageId=current.roomStageId||'standard',settings={...(current.roomSettings||{timeLimit:45,topSize:1})},draft=current.lobbyDraft,local=session.status().players[session.localIndex];
 if(current.initialPlayer?.skinId&&current.initialPlayer.skinId!==local.skinId)session.changeSkin(current.initialPlayer.skinId);
 if(!draft.glyph)session.setLobbyRandom(draft.font);else if(local.glyph!==draft.glyph||local.font!==draft.font)session.changeSelection({glyph:draft.glyph,font:draft.font});
 if(current.roomRole==='create'){if(stageId!=='standard')session.changeStage(stageId);session.changeSettings(settings);}
}
async function beginFreeMatch(roomCode='',roomRole=''){
 if(!previewOnlineOrigin())return;
 if(busy||rankingBusy||ranked||freeMatchStarting)return;
 const inputError=roomCode?$('room-error'):ui.error;
 if(!roomCode){if(isQuickMatchGlyphRestricted(firstCharacter(ui.character.value))){updateOnlineCharacterEligibility();return;}const error=onlineCharacterError();if(error){inputError.textContent=error;updateOnlineCharacterEligibility();return;}}
 if(!globalThis.RTCPeerConnection||!globalThis.crypto?.subtle){inputError.textContent='この環境ではオンライン対戦を利用できません。';return;}

 freeMatchStarting=true;let current=null;
 try{
  if(globalThis.mojiBladeApp?.updatesSupported===true){
   if(roomCode)$('room-dialog').close();
   if(!await homeNotices.allowOnline()||phase!=='setup'||document.hidden||globalThis.mojiBladeApp.paused||busy||rankingBusy||ranked)return;
  }
  /* ONLINE_UPDATE_CHECKED */
  if(phase!=='setup'||document.hidden||globalThis.mojiBladeApp?.paused||busy||rankingBusy||ranked)return;
 let char;
 try{
  char=roomCode?randomRoomLobbyGlyph(fontId):choosePlayer();
  if(!roomCode&&isQuickMatchGlyphRestricted(char)){
   if(firstCharacter(ui.character.value)){updateOnlineCharacterEligibility();return;}
   const pools=library.randomPools,allowed=pool=>pool.filter(glyph=>!isQuickMatchGlyphRestricted(glyph));
   char=randomCharacter(regulation,{all:allowed(pools.all),kanji:allowed(pools.kanji),nonKanji:allowed(pools.nonKanji)});
  }
  if(!char)throw new Error('オンライン対戦に使う文字を選んでください。');
  const error=onlineCharacterError(char);if(error)throw new Error(error);
 }catch(error){inputError.textContent=error.message;return;}
 if(!cleanedName().valid){inputError.textContent='名前は8文字以内にしてください。';return;}
  if(roomCode)$('room-dialog').close();
 sound.unlock();save();mode='room';
 current=ranked={kind:'room',free:true,privateRoom:Boolean(roomCode),roomRole,roomCode:roomCode||'FREE',completed:false,localIndex:0,practice:false,practiceGlyph:char,introMatchId:null,recovering:false};
 current.roomStageId='standard';current.roomSettings={timeLimit:45,topSize:1};current.lobbyDraft={glyph:current.privateRoom?'':ui.character.value.trim(),font:fontId};current.initialPlayer={name:cleanedName().name,glyph:char,font:fontId,skinId:skins.skinFor(char)?.id||'blue',...(current.privateRoom?{random:true}:{})};if(current.privateRoom)roomLobbyUI.reset(current.lobbyDraft);
 const waitDeadline=Date.now()+60000;
 current.waitDeadline=waitDeadline;if(current.privateRoom)showRoomLobby();else startRankedPractice();
 const attrs={rouletteBombsVersion:ROULETTE_BOMBS_VERSION,loopRailsVersion:LOOP_RAILS_VERSION,chaseRailsVersion:CHASE_RAILS_VERSION,jumpPadsVersion:JUMP_PADS_VERSION,fanStageVersion:FAN_STAGE_VERSION,spiralRailsVersion:SPIRAL_RAILS_VERSION,finiteRopes:true,protocol:FREE_PROTOCOL,physicsVersion:PHYSICS_VERSION,stageId:'standard',appVersion:FREE_MATCH_APP_VERSION,name:cleanedName().name,glyph:char,font:fontId,skinId:current.initialPlayer.skinId,...(roomCode?{roomCode,roomRole,roomSettingsVersion:1}:{})};
 freeMatchTimeout=setTimeout(()=>{if(ranked===current){freeMatchHandle?.leave({reason:'timeout'});freeMatchFailed('対戦相手と接続できませんでした。時間をおいて再試行してください。');}},60000);
  const handle=matchRoom({baseUrl:FREE_MATCH_BASE_URL,gameId:'moji-blade',version:roomCode?privateRoomVersion(FREE_PROTOCOL,PHYSICS_VERSION):freeMatchVersion(FREE_PROTOCOL,PHYSICS_VERSION),capacity:2,minPlayers:2,
   roomCode,attrs,autoRetry:false,startWhenFull:roomRole==='create',onWaiting:w=>{
    if(ranked!==current||current.expired)return;
    if(!roomCode){current.waitingRegistered=true;showFreeMatchWaiting();return;}
    if(!w.leader)return;
    if(roomRole==='join'&&w.leader===w.you)throw new Error('部屋が見つからないか、すでに対戦を開始しています。');
    if(roomRole==='create'&&w.leader!==w.you)throw new Error('この番号は使用中です。もう一度ルームを作ってください。');
    current.waitingRegistered=true;showFreeMatchWaiting();
   }});
  freeMatchHandle=handle;current.telemetrySearchId=handle.searchId;
  const conn=await handle.connected;
  if(ranked!==current||current.expired){conn.close();await handle.leave();return;}
  clearTimeout(freeMatchTimeout);$('free-room-number').hidden=true;current.searchConnectedAt=Date.now();
  const session=freeMatchSession=new FreeMatchSession(conn,{physicsVersion:PHYSICS_VERSION,roomCode,appVersion:FREE_MATCH_APP_VERSION,validateSettings:(players,settings,stageId)=>{try{matchSpawns(players.map(player=>fontLibraries.get(player.font).get(player.glyph,regulation)),settings.topSize,getStage(stageId),true);return true;}catch{return false;}},randomGlyph:randomRoomLobbyGlyph,readStageAimPhase:()=>view?.rouletteBombs?.previewTime??0,localSpinDirection:()=>spinDirection,onClose:freeMatchFailed,onLobby:()=>{if(freeMatchSession!==session||!ranked?.free)return;if(phase==='result')freeMatchResultStatus();else if(ranked.lobby||!['battle','finishing'].includes(phase))showRoomLobby();},onStart:data=>{if(freeMatchSession===session&&ranked?.free)startRoomBattle(data).catch(error=>freeMatchFailed(error.message,'preparation_failed'));},onResult:state=>{if(!ranked?.free||freeMatchSession!==session)return;ranked.freeResultState=state;if(state==='confirmed'&&roomCode)session.setAdState(false).catch(error=>freeMatchFailed(error.message));if(phase==='result')freeMatchResultStatus();},onComplete:()=>{if(!ranked?.free||freeMatchSession!==session)return;ranked.completed=true;closeFreeMatch();if(phase==='result')freeMatchResultStatus();}});
  if(!current.privateRoom)current.localIndex=freeMatchSession.localIndex;current.roomSession=roomCode?session:null;
  if(current.privateRoom)configureRoomLobby(session,current);
  const data=freeMatchSession.status();
  for(const player of data.players)if(!player.random&&!fontLibraries.get(player.font)?.hasBundledOutline(player.glyph))throw new Error('対戦文字のデータが一致しません。');
  if(current.privateRoom)showRoomLobby();else await handleRankedStatus(data,current);
 }catch(error){if(current&&ranked===current&&!current.expired){
  if(!freeMatchSession&&current.searchConnectedAt)trackFeature('web_casual_end',{mode:current.privateRoom?'room':'free',search_id:current.telemetrySearchId,reason:'preparation_failed'});
  if(!freeMatchSession&&current.searchConnectedAt&&/^s_[a-f0-9]{32}$/.test(current.telemetrySearchId||'')){
   let attempt_id;try{attempt_id='a_'+crypto.randomUUID().replaceAll('-','');}catch{}
   const data={search_id:current.telemetrySearchId,attempt_id,mode:current.privateRoom?'room':'free',...(current.privateRoom?{room_role:current.roomRole}:{}),search_stage:'preparing',wait_ms:Math.max(0,Date.now()-current.searchConnectedAt)};
   trackFeature('matchmaking',{...data,action:'preparation_start'});trackFeature('matchmaking',{...data,action:'preparation_end',status:'failed',error_code:'preparation_failed'});
  }
  freeMatchHandle?.leave();freeMatchSession?.close('','preparation_failed');freeMatchFailed(error.message,'preparation_failed');
 }}
 finally{freeMatchStarting=false;refreshInput();}
}
async function rematchFreeMatch(){
 const previous=ranked;if(!previous?.free||previous.rematchSending)return;
 if(!previous.privateRoom){
  if(phase!=='result'||!previous.completed||previous.expired||previous.freeResultState!=='confirmed'||!previous.initialPlayer)return;
  previous.rematchSending=true;$('replay').disabled=true;
  try{
   const {glyph,font}=previous.initialPlayer;
   await leaveRanked();showPhase('setup');
   ui.character.value=glyph;fontId=font;library=fontLibraries.get(font);updateChoices();
   await beginFreeMatch();
  }finally{previous.rematchSending=false;}
  return;
 }
 if(!freeMatchSession)return;
 previous.rematchSending=true;$('replay').disabled=true;$('result-ranking-status').textContent='相手の再戦を待っています…';
 try{
  const data=await freeMatchSession.requestRematch();if(ranked!==previous)return;
  await startRoomBattle(data);
 }catch(error){if(error.code!=='LOBBY_RETURN'&&ranked===previous&&phase==='result'){$('result-ranking-status').textContent=error.message;$('replay').disabled=true;}}
 finally{previous.rematchSending=false;}
}
function closeFreeMatch(errorCode='user_leave'){
 roomLobbyUI.hide();
 $('free-room-number').hidden=true;
 clearTimeout(freeMatchTimeout);freeMatchSession?.close('',errorCode);freeMatchSession=null;
 freeMatchHandle?.leave().catch(()=>{});freeMatchHandle=null;
}
function showRoomLobby(message=''){
 if(!ranked?.free||!ranked.privateRoom)return;
 trackFeature('screen',{screen_name:'room_lobby',mode:'room'});
 clearRankedActionTimer();clearTimeout(rankedPollTimer);cancelRankedVersus();hideRankedOverlay();
 ranked.lobby=true;ranked.preparingUntil=0;ranked.inputDeadline=0;
 const session=freeMatchSession,connected=Boolean(session&&!session.closed&&!ranked.expired),data=connected?session.status():null,localIndex=connected?session.localIndex:ranked.roomRole==='join'?1:ranked.localIndex||0;
 if(connected)ranked.initialPlayer={...data.players[session.localIndex]};
 ranked.roomStageId=data?.stageId||ranked.roomStageId||'standard';ranked.roomSettings=data?.settings||ranked.roomSettings||{timeLimit:45,topSize:1};
 if(ranked.practice&&(ranked.practiceFont&&ranked.practiceFont!==(data?.players[localIndex]?.font||ranked.lobbyDraft?.font||ranked.initialPlayer?.font||fontId)||battle?.stage.id!==ranked.roomStageId||battle?.timeLimit!==ranked.roomSettings.timeLimit||battle?.tops[0]?.scale!==ranked.roomSettings.topSize))startRankedPractice(true);
 if(!ranked.practice){ranked.matchId=null;ranked.completed=false;ranked.practiceGlyph=freeMatchSession?.status().players[freeMatchSession.localIndex]?.glyph||ranked.initialPlayer?.glyph||ranked.practiceGlyph||ui.character.value;startRankedPractice();}

 const waitingPlayers=[null,null];waitingPlayers[localIndex]=ranked.roomSession?.status?.().players?.[localIndex]||ranked.initialPlayer||ranked.players?.[localIndex]||{glyph:ui.character.value,font:fontId};
 document.body.dataset.roomLobby='true';
 roomLobbyUI.render({roomCode:ranked.roomCode,localIndex,settings:ranked.roomSettings,settingsError:session?.settingsError,
  players:data?.players||waitingPlayers,
  ready:session?.lobbyReady||[false,false],busy:session?.adStates?.map(v=>v==='showing')||[false,false],starting:Boolean(session?.lobbyStarting),connected,error:message|| (ranked.expired?'相手との接続が切れました。':'')});
 updateRoomStageSelection();lobbySkinPicker.phase(phase);
}
function updateRoomStageSelection(){
 if(!ranked?.free||!ranked.privateRoom)return false;
 const session=freeMatchSession,selectable=Boolean(ranked.lobby)&&ranked.roomRole==='create'&&!ranked.expired&&(!session||session.inLobby&&!session.closed&&!session.lobbyStarting&&!session.lobbyReady[session.localIndex]);
 updateMatchSettingControls();$('stage-dialog-note').textContent='ホストが選んだステージで対戦します。変更すると、両方の準備完了を解除します。';
 stageSelection.update('room','ready',busy||renderRecovery.blocked,Boolean(ranked.lobby)&&ranked.roomRole==='create'&&!ranked.expired,ranked.roomStageId||'standard',!selectable);return true;
}
async function startRoomBattle(data){
 if(!ranked?.free||!ranked.privateRoom||!freeMatchSession||freeMatchSession.closed||freeMatchSession.inLobby)return;
 if(data.players.some(player=>!fontLibraries.get(player.font)?.hasBundledOutline(player.glyph)))throw new Error('対戦文字のデータが一致しません。');
 const previous=ranked;roomLobbyUI.hide();roomLobbyUI.reset();document.body.dataset.roomLobby='false';
 ranked={kind:'room',free:true,privateRoom:true,roomRole:previous.roomRole,roomCode:previous.roomCode,roomSession:freeMatchSession,initialPlayer:{...data.players[freeMatchSession.localIndex]},roomStageId:data.stageId||'standard',completed:false,practice:false,localIndex:freeMatchSession.localIndex,recovering:false,rematch:true};
 showPhase('ranked-wait');await handleRankedStatus(data);
}
function syncRoomLobbySelection(draft,report=false){
 const session=freeMatchSession;if(!ranked?.lobby||ranked.expired||session&&(!session.inLobby||session.closed))return false;
 try{
  const glyph=draft.glyph.trim().normalize('NFC'),font=draft.font;
  if(!fontLibraries.has(font))throw new Error('書体を確認できませんでした。');
  if(!glyph){const changed=fontId!==font;fontId=font;library=fontLibraries.get(font);ui.character.value='';ranked.lobbyDraft={glyph:'',font};ranked.initialPlayer={...ranked.initialPlayer,font};if(session)session.setLobbyRandom(font);if(changed&&ranked.practice&&ranked.practiceFont!==font)startRankedPractice(true);updateChoices();save();return true;}
  const error=onlineCharacterError(glyph,fontLibraries.get(font));if(error)throw new Error(error);
  ranked.lobbyDraft={glyph,font};const changed=ranked.practiceGlyph!==glyph||fontId!==font;ui.character.value=glyph;fontId=font;library=fontLibraries.get(font);ranked.practiceGlyph=glyph;ranked.initialPlayer={...ranked.initialPlayer,glyph,font};
  if(session)session.changeSelection({glyph,font});if(changed)startRankedPractice(true);updateChoices();save();return true;
 }catch(error){if(report)roomLobbyUI.error(error.message);return false;}
}
function readyRoomLobby(draft){
 const session=freeMatchSession;if(!session||!session.inLobby||session.closed)return;
 if(session.lobbyReady[session.localIndex]){session.setLobbyReady(false);return;}
 if(syncRoomLobbySelection(draft,true))session.setLobbyReady(true);
}
async function returnFromResult(){
 if(ranked?.free&&ranked.privateRoom&&!ranked.expired&&freeMatchSession&&!freeMatchSession.closed&&freeMatchSession.resultState!=='mismatch'){
  try{freeMatchSession.openLobby();showRoomLobby();}catch(error){$('result-ranking-status').textContent=error.message;}return;
 }
 await backToSetup();
}
function randomRoomLobbyGlyph(font){
 const lib=fontLibraries.get(font);if(!lib)return null;
 const eligible=glyph=>[...glyph].length===1&&isRankedCharacter(glyph)&&lib.hasBundledOutline(glyph);
 for(let attempt=0;attempt<32;attempt++){const glyph=randomCharacter(regulation,lib.randomPools);if(eligible(glyph)&&glyph!==ranked?.practiceGlyph)return glyph;}
 return lib.randomPools.all.find(glyph=>eligible(glyph)&&glyph!==ranked?.practiceGlyph)||null;
}
const roomLobbyUI=createRoomLobbyUI({fonts:FONTS,rouletteChars:ROULETTE_CHARS,randomGlyph:randomRoomLobbyGlyph,measure:player=>statGauges(fontLibraries.get(player.font).measure(player.glyph,regulation)),onReady:readyRoomLobby,onDraft:draft=>syncRoomLobbySelection(draft),onExit:()=>backToSetup()});
window.addEventListener('moji-room-lobby-return',returnFromResult);
window.addEventListener('moji-app-lifecycle',event=>{if(event.detail.paused&&ranked?.free){closeFreeMatch();freeMatchFailed('アプリが中断されたため、対戦を終了しました。');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ranked?.free){closeFreeMatch();freeMatchFailed('画面が閉じられたため、対戦を終了しました。');}});
window.addEventListener('pagehide',closeFreeMatch);
async function beginPrivateRoom(kind,input){
 try{const code=privateRoomCode(kind,input);if(kind==='join'){$('room-code').value=code;saveRoomCode();}$('room-error').textContent='';await beginFreeMatch(code,kind);}
 catch(error){$('room-error').textContent=error.message;}
}
$('free-room-copy').addEventListener('click',async()=>{
 if(!ranked?.privateRoom||ranked.roomRole!=='create'||!ranked.waitingRegistered||$('free-room-number').hidden)return;const current=ranked,code=current.roomCode;
 try{await navigator.clipboard.writeText(code);if(ranked===current&&!$('free-room-number').hidden)$('free-room-copy-feedback').textContent=translate('ルーム番号をコピーしました。');}
 catch{if(ranked===current&&!$('free-room-number').hidden)$('free-room-copy-feedback').textContent=translate('番号を相手に伝えてください。');}
});


async function beginRoom(kind,code=''){
 return beginPrivateRoom(kind,code);
 saveRoomCode();
 if(busy||rankingBusy||ranked)return;sound.unlock();const char=validateCharacter(ui.character.value,regulation,library.supports),name=cleanedName();
 if(!name.valid){ui.error.textContent='名前は8文字以内にしてください。';return;}
 sound.preloadMatchCue('versus');
 $('room-error').textContent='';$('room-create').disabled=true;$('room-join').disabled=true;
 try{
  const data=await connectMatch(`room/${kind}`,{code,name:name.name,glyph:char,font:fontId,physicsVersion:PHYSICS_VERSION,skinId:skins.skinFor(char)?.id});
  $('room-dialog').close();mode='room';window.scrollTo({top:0,behavior:'instant'});view ||= new ArenaView($('arena'),undefined,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});ranked={kind:'room',roomCode:data.roomCode,completed:false,localIndex:0,practice:false,introMatchId:null,recovering:false,ratingAnimationKey:null,deadline:Number(data.expiresAt)||Date.now()+300000};showPhase('matchmaking');startRankedPractice();await handleRankedStatus(data);
 }catch(error){$('room-error').textContent=error.message;}
 finally{$('room-create').disabled=false;$('room-join').disabled=false;}
}
async function rematchRoom(){
 if(ranked?.free)return rematchFreeMatch();
 const previous=ranked;if(mode!=='room'||!previous?.matchId||previous.rematchSending)return;
 previous.rematchSending=true;$('replay').disabled=true;
 try{
  const data=await api('room/rematch',{method:'POST',body:JSON.stringify({code:previous.roomCode,matchId:previous.matchId}),timeoutMs:8000});
  if(ranked!==previous)return;
  ranked={kind:'room',roomCode:previous.roomCode,completed:false,practice:false,localIndex:previous.localIndex,recovering:true,rematch:true};
  showPhase('ranked-wait');await handleRankedStatus(data);
 }catch(error){if(ranked===previous){$('result-ranking-status').textContent=`再戦に接続できませんでした：${error.message}`;$('replay').disabled=false;}}
 finally{previous.rematchSending=false;}
}
async function retryRanked(){
 if(ranked?.free){const code=ranked.privateRoom?ranked.roomCode:'',role=ranked.roomRole;await backToSetup();return beginFreeMatch(code,role);}
 if(!ranked?.expired||busy)return;if(mode==='room'){backToSetup().then(()=>$('room-dialog').showModal());return;}const eventId=ranked.eventId||null;await leaveRanked();beginRanked(eventId);
}
async function submitRankedAction(useZeroPower=false){
 if(!isNetworkMatch()||phase!=='ready'||!ranked?.matchId)return;
 const current=ranked;clearRankedActionTimer();ranked.inputDeadline=0;const body={matchId:ranked.matchId,requestId:requestId('action'),angleQ:useZeroPower?0:quantizeAngle(angle),powerQ:useZeroPower?0:quantizePower(power),spinDirection};ranked.action=body;showPhase('ranked-wait');
 if(!current.inputStarted){rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});scheduleRankedPoll(1500);return;}
 ranked.waitDeadline=Math.min(Number(ranked.deadline)||Infinity,Date.now()+RANKED_INPUT_MS);rankedOverlay({kind:'submitted',deadline:ranked.waitDeadline,cancel:false});
 await sendRankedAction(current);
}
async function sendRankedAction(current){
 if(ranked!==current||current.actionSending||current.completed)return;current.actionSending=true;
 try{await handleRankedStatus(await rankedMatchCommand(current,'action',current.action),current);}
 catch(error){if(ranked===current&&!['battle','finishing','result'].includes(phase))scheduleRankedPoll(2000);}
 finally{current.actionSending=false;}
}
function waitForRankedResult(current){
 if(current.completed)return Promise.resolve(current.serverResult);
 if(current.resultUnavailable)return Promise.reject(current.resultError||new Error('前の対戦結果を保存できませんでした。'));
 if(current.resultAttempts>=5&&current.resultPromise&&!current.resultRetryTimer)return current.resultPromise.catch(()=>waitForRankedResult(current));
 if(current.resultAttempts>=5&&!current.resultPromise&&!current.resultRetryTimer)current.resultSettlement=null;
 if(!current.resultSettlement){
  current.resultSettlement=new Promise((resolve,reject)=>{current.resolveResultSettlement=resolve;current.rejectResultSettlement=reject;});
  if(!current.resultPromise&&!current.resultRetryTimer){current.resultAttempts=0;reportRankedResult(current.pendingResult.outcome,current).catch(()=>{});}
 }
 return current.resultSettlement;
}
async function reportRankedResult(outcome,current=ranked){
 if(!current?.matchId)return;if(current.resultUnavailable)return;if(current.completed)return current.serverResult;if(current.resultPromise)return current.resultPromise;
 clearTimeout(current.resultRetryTimer);current.resultRetryTimer=0;
 const body=current.pendingResult||{matchId:current.matchId,requestId:requestId('result'),outcome,stateHash:battle?.stateHash?.()||''};
 current.pendingResult=body;current.resultSubmitted=true;pendingRankedResult=current;saveRanked({ticketId:current.ticketId,eventId:current.eventId,pendingResult:body});
 const task=submitPreviewRankedOutcome(body,current).then(result=>{
  if(result.settlement!=='unrated')invalidatePreviewRating(current.eventId);current.serverResult=result;current.completed=true;current.resultError=null;
  stopRankedMatchWatch(current);
  if(pendingRankedResult===current)pendingRankedResult=null;
  if(result.settlement!=='unrated')updateRankedButtonRating(result.rating,current.eventId);if(!ranked||ranked===current||!ranked.ticketId)saveRanked(null);
  if(ranked===current&&phase==='result'){showRankedRating(result);setRatingSaveNote('');syncRankedResultActions(current);}
  current.resolveResultSettlement?.(result);
  return result;
 }).catch(error=>{
  current.resultSubmitted=false;current.resultError=error;current.resultAttempts=(current.resultAttempts||0)+1;
  const retry=navigator.onLine!==false&&(transientApiError(error)||error.status===409)&&current.resultAttempts<5;
  if([400,401,403,404,410].includes(error.status)){
   current.resultUnavailable=true;stopRankedMatchWatch(current);if(pendingRankedResult===current)pendingRankedResult=null;
   if(!ranked||ranked===current)saveRanked(null);
  }
  if(ranked===current&&phase==='result'){
   if(current.resultUnavailable)resetResultRating('結果を保存できませんでした。文字選びに戻ってください。');
   else{showRatingPending(translate('両者の対戦結果を確認中…'));setRatingSaveNote(retry?'保存を再試行中...':'未保存：通信を確認して保存を再試行してください。');}
  }
  if(retry)current.resultRetryTimer=setTimeout(()=>reportRankedResult(outcome,current).catch(()=>{}),Math.max(error.retryAfterMs||0,Math.min(15000,2000*2**(current.resultAttempts-1)))+previewRetryJitter());
  else{current.rejectResultSettlement?.(error);current.resultSettlement=null;current.resolveResultSettlement=null;current.rejectResultSettlement=null;}
  throw error;
 }).finally(()=>{if(current.resultPromise===task)current.resultPromise=null;syncRankedResultActions(current);});
 current.resultPromise=task;syncRankedResultActions(current);return task;
}
async function nextRankedBattle(){
 if(!ranked||ranked.resultUnavailable)return;
 // Enter practice now; beginRanked saves the pending result before queueing.
 const eventId=ranked.eventId||null;await leaveRanked({keepWaitStream:true});beginRanked(eventId);
}
async function leaveRanked({keepWaitStream=false}={}){
 stopRoomPreviewWatch();
 clearTimeout(rankedPollTimer);clearRankedActionTimer();cancelRankedVersus();cancelAnimationFrame(ratingFrame);ratingFrame=0;if(!ranked)return;const current=ranked;ranked=null;stopRankedWatch(current,keepWaitStream);stopRankedMatchWatch(current);current.resultWatchWake?.(null);if(current.free){closeFreeMatch();hideRankedOverlay();return;}if(!pendingRankedResult)saveRanked(null);hideRankedOverlay();
 if(current.kind==='room'&&current.roomCode)api('room/leave',{method:'POST',body:JSON.stringify({code:current.roomCode}),keepalive:true}).catch(()=>{});
 else if(current.ticketId&&!current.waitClosed&&!current.pendingResult&&!current.completed){
  const task=api('ranked/leave',{method:'POST',body:JSON.stringify({ticketId:current.ticketId,matchId:current.matchId}),keepalive:true,timeoutMs:8000}).catch(()=>{}).finally(()=>{if(pendingRankedLeave===task)pendingRankedLeave=null;});
  pendingRankedLeave=task;
 }
}
async function recoverRanked(){
 if(recoveryAttempted)return;recoveryAttempted=true;let saved=null;try{saved=JSON.parse(localStorage.getItem(RANKED_KEY)||'null');}catch{}if(!saved?.ticketId)return;
 ranked={ticketId:saved.ticketId,eventId:saved.eventId||null,completed:false,localIndex:0,pendingResult:saved.pendingResult||null,resultRequestId:saved.pendingResult?.requestId||null,introMatchId:null,recovering:true,ratingAnimationKey:null};mode='ranked';const current=ranked;
 showPhase('ranked-wait');rankedOverlay({kind:'preparing',title:'待機中...',cancel:false});
 if(saved.pendingResult){
  current.matchId=saved.pendingResult.matchId;pendingRankedResult=current;
  try{await submitPreviewRankedOutcome(saved.pendingResult);if(pendingRankedResult===current)pendingRankedResult=null;}catch{}
 }
 try{
  const path=`ranked/status?ticket=${encodeURIComponent(saved.ticketId)}`,options={headers:{},timeoutMs:8000};
  const matchId=saved.pendingResult?.matchId||saved.matchId;
  const direct=/^m3k:[a-f0-9]{32}$/.test(matchId||'')?`${path}&match=${encodeURIComponent(matchId)}`:path;
  let data=await api(direct,options);
  if(direct!==path&&data.state==='none')data=await api(path,options);
  await handleRankedStatus(data,current);
 }catch(error){if(ranked!==current)return;console.error('ランクマッチを復元できませんでした。',error);ranked=null;ui.error.textContent=`ランクマッチを復元できませんでした: ${error.message}`;showPhase('setup');}
}
async function beginRankingSession(){
 rankingBusy=true;rankingSession=null;$('setup-fields').disabled=true;$('ranking-note').textContent='ランキングへ接続中…';refreshInput();
 try{
  const data=await connectMatch('challenge/start',{requestId:requestId('challenge'),name:cleanedName().name,glyph:selectedPlayer,font:fontId,physicsVersion:PHYSICS_VERSION},()=>mode==='challenge',3);
  rankingSession={sessionId:data.sessionId,roundId:data.roundId,wins:Number(data.wins)||0};rankingSetupMessage='ランキングに参加中です。COMの強さは「強」で固定されます。';
 }catch(error){rankingSetupMessage=`ランキングへの接続に失敗しました：${error.message} 連勝チャレンジを押して再試行してください。`;}
 finally{rankingBusy=false;$('setup-fields').disabled=false;save();refreshInput();}
}
async function reportChallengeWin(){
 if(!rankingSession)return null;
 const current=rankingSession;
 if(resumeChallengeRanking&&current.wins===streak)return current;
 const data=await api('challenge/win',{method:'POST',body:JSON.stringify({sessionId:current.sessionId,roundId:current.roundId,expectedWins:streak,stageId:challengeStageId}),keepalive:true});
 if(rankingSession===current){current.roundId=data.roundId;current.wins=Number(data.wins);if(resumeChallengeRanking)current.held=Boolean(data.held);invalidateRankings('streak',challengeStageId);}
 return data;
}
function syncChallengeWin(){
 const current=rankingSession,expectedWins=streak;
 const task=(async()=>{for(let attempt=0;;attempt++){
  if(rankingSession!==current||streak!==expectedWins)return null;
  try{return await reportChallengeWin();}
  catch(error){if(attempt>=2||!transientApiError(error))throw error;await wait(Math.max(error.retryAfterMs||0,[2000,5000][attempt]));}
 }})();
 rankingPending=task;task.then(()=>{if(rankingPending===task)rankingPending=null;},()=>{if(rankingPending===task)rankingPending=null;});return task;
}
async function reportChallengeResult(result){
 if(!rankingSession)return null;
 if(streak<=0){rankingSession=null;return {wins:0,self:null};}
 try{
  const data=await api('challenge/result',{method:'POST',body:JSON.stringify({sessionId:rankingSession.sessionId,result}),keepalive:true});
  clearQueuedChallengeResult();invalidateRankings('streak',challengeStageId);rankingSession=null;
  return data;
 }catch(error){queueChallengeResult({sessionId:rankingSession.sessionId});rankingSession=null;throw error;}
}
function syncChallengeResult(result){
 const task=reportChallengeResult(result);rankingPending=task;task.then(()=>{if(rankingPending===task)rankingPending=null;},()=>{if(rankingPending===task)rankingPending=null;});return task;
}
async function finalizeChallenge(){
 if(mode!=='challenge')return;
 if(rankingPending)try{await rankingPending;}catch{}
 if(!rankingSession)return;if(streak<=0){rankingSession=null;return {wins:0,self:null};}const payload={sessionId:rankingSession.sessionId};
 try{const data=await api('challenge/finish',{method:'POST',body:JSON.stringify(payload),keepalive:true});clearQueuedChallengeResult();invalidateRankings('streak',challengeStageId);return data;}
 catch(error){queueChallengeResult(payload);throw error;}
 finally{rankingSession=null;}
}
function rankingRowClass(element,entry){if(entry.rank<=3)element.classList.add(`ranking-rank-${entry.rank}`);if(entry.isSelf)element.classList.add('ranking-own');}
function ownRankCell(data){
 const cell=document.createElement('span');
 if(!data.rankOnDemand||data.self.rank!==null){cell.textContent=data.self.rank??'—';return cell;}
 const button=document.createElement('button');button.type='button';button.className='ranking-own-rank';
 button.textContent=translate('順位\n取得');
 button.addEventListener('click',async()=>{
  button.disabled=true;button.textContent=translate('読み込み中...');
  const query=new URLSearchParams({period:data.period});if(data.eventId)query.set('event',data.eventId);
  try{
   const {rank}=await api('rankings/rating/self?'+query,{timeoutMs:12000});
   if(button.isConnected)cell.textContent=rank==='非公開'?translate(rank):rank??'—';
  }catch{if(button.isConnected){button.textContent=translate('再試行');button.disabled=false;}}
 });
 cell.append(button);return cell;
}
function renderRankings(data){
 $('ranking-review-note').hidden=!data.held;
 if(!data.type||data.type==='streak')if(data.self&&!rememberChallengeBest(challengeRecords,data.stageId||'standard',data.self))$('storage-note').hidden=false;
 const rows=$('ranking-rows');rows.replaceChildren();
 const rating=data.type==='rating'||data.type==='event',scoutRanking=data.type==='scout',compact=rating||scoutRanking;
 $('ranking-table').classList.toggle('rating-mode',compact);$('my-ranking').classList.toggle('rating-mode',compact);$('ranking-kicker').textContent=data.type==='event'?EVENT_TITLE:rating?'ランクマッチ':scoutRanking?'スカウトチャレンジ':'連戦チャレンジ';
 $('ranking-columns').innerHTML=compact?'<col class="rank-col"><col class="name-col"><col class="rating-col">':'<col class="rank-col"><col class="name-col"><col class="glyph-col"><col class="font-col"><col class="wins-col">';
 $('ranking-head').innerHTML=compact?`<tr><th scope="col">順位</th><th scope="col">名前</th><th scope="col">${rating?'レート':'連勝'}</th></tr>`:'<tr><th scope="col">順位</th><th scope="col">名前</th><th scope="col">文字</th><th scope="col">書体</th><th scope="col">連勝</th></tr>';
 for(const entry of data.rankings){
  const tr=document.createElement('tr');rankingRowClass(tr,entry);
  for(const value of [entry.rank,entry.name]){const td=document.createElement('td');td.textContent=value;tr.append(td);}
  if(compact){const value=document.createElement('td');value.textContent=rating?entry.rating:`${entry.wins}勝`;tr.append(value);rows.append(tr);continue;}
  const glyph=document.createElement('td');glyph.className='ranking-glyph';glyph.textContent=entry.glyph;const spec=FONTS[entry.font];if(spec)glyph.style.fontFamily=`${spec.family},${spec.fallback}`;tr.append(glyph);
  const font=document.createElement('td');font.className='ranking-font';font.textContent=spec?.label||entry.font;tr.append(font);
  const wins=document.createElement('td');wins.textContent=`${entry.wins}勝`;tr.append(wins);rows.append(tr);
 }
 $('ranking-empty').hidden=data.rankings.length>0;
 const mine=$('my-ranking');mine.replaceChildren();mine.classList.remove('ranking-rank-1','ranking-rank-2','ranking-rank-3');
 if(data.self){
  if(Number.isInteger(data.self.rank)&&data.self.rank<=3)mine.classList.add(`ranking-rank-${data.self.rank}`);
  const name=document.createElement('span');name.textContent=data.self.name;mine.append(ownRankCell(data),name);
  const spec=FONTS[data.self.font];
  if(compact){const value=document.createElement('span');value.className='ranking-wins';value.textContent=rating?data.self.rating:`${data.self.wins}勝`;if(data.type==='rating'&&Number.isFinite(Number(data.self.peakRating))){const peak=document.createElement('small');peak.className='ranking-peak';peak.textContent=`最高 ${Number(data.self.peakRating)}`;value.style.position='relative';peak.style.cssText='position:absolute;right:0;padding-inline:inherit;bottom:2px;font-size:10px;font-weight:600;line-height:1;opacity:.7;white-space:nowrap';value.append(peak);}mine.append(value);}
  else{
  const glyph=document.createElement('span');glyph.className='ranking-glyph';glyph.textContent=data.self.glyph;if(spec)glyph.style.fontFamily=`${spec.family},${spec.fallback}`;mine.append(glyph);
  const font=document.createElement('span');font.className='ranking-font';font.textContent=spec?.label||data.self.font;mine.append(font);
  const wins=document.createElement('span');wins.className='ranking-wins';wins.textContent=`${data.self.wins}勝`;mine.append(wins);
  }
 }else{const empty=document.createElement('span');empty.className='my-ranking-empty';empty.textContent=BUDGET_PAUSED&&!liveRatingRankings?'停止時点のランキングです。記録更新はメンテナンス中です。':rating?'対戦を終えるとランキングに掲載されます。':'あなたの記録はまだありません。1勝以上で登録されます。';mine.append(empty);}
}
async function loadRankings(type=rankingView,period=rankingPeriod){
 clearTimeout(rankingRetryTimer);rankingRetryTimer=0;
 const revision=++rankingRequestRevision;
 rankingView=type;rankingPeriod=period;$('ranking-period').value=period;$('ranking-period').hidden=true;$('event-ranking-tab')?.setAttribute('aria-selected',String(type==='event'));$('scout-ranking-tab')?.setAttribute('aria-selected',String(type==='scout'));$('streak-ranking-tab').setAttribute('aria-selected',String(type==='streak'));$('rating-ranking-tab').setAttribute('aria-selected',String(type==='rating'));$('ranking-loading').textContent='読み込み中...';$('ranking-loading').hidden=false;$('ranking-content').hidden=true;
 const scoreRanking=type==='streak'||type==='scout',requestedPeriod=type==='event'||type==='scout'?'current':period;
 const stageField=$('ranking-stage-field');
 if(stageField)stageField.hidden=!scoreRanking;
 const stage=scoreRanking?$('ranking-stage')?.value:null,cacheType=stage?`${type}:${stage}`:type;
 const stored=cachedRankings(cacheType,requestedPeriod);
 const cached=scoreRanking||Boolean(stored?.data.rankOnDemand)===liveRatingRankings?stored:null;
 if(cached){renderRankings(cached.data);$('ranking-loading').hidden=true;$('ranking-content').hidden=false;if(Date.now()-cached.savedAt<RANKING_CLIENT_CACHE_MS)return;}
 try{const path=type==='scout'?'rankings/scout?period=current':type==='event'?`rankings/rating?event=${EVENT_ID}&period=current`:type==='rating'?`rankings/rating?period=${period}`:`rankings?period=${period}`;const query=stage?'&stage='+encodeURIComponent(stage):liveRatingRankings&&!scoreRanking?'&deferRank=1':'';const data=await api(path+query,{headers:{},timeoutMs:12000});cacheRankings(cacheType,data,requestedPeriod);if(revision!==rankingRequestRevision)return;renderRankings(data);$('ranking-loading').hidden=true;$('ranking-content').hidden=false;}
 catch(error){if(revision!==rankingRequestRevision)return;if(!cached)$('ranking-loading').textContent='読み込み中...';if($('ranking-dialog').open)rankingRetryTimer=setTimeout(()=>{if($('ranking-dialog').open&&revision===rankingRequestRevision)loadRankings(type,period);},Math.max(20000,error.retryAfterMs||0));}
}
async function openRankings(){
 const dialog=$('ranking-dialog');dialog.showModal();$('ranking-loading').textContent='読み込み中...';$('ranking-loading').hidden=false;$('ranking-content').hidden=true;
 await loadRankings();
}
async function nextChallengeBattle(){
 if(mode!=='challenge'||phase!=='result'||busy)return;
 if(rankingSession&&rankingSession.wins<streak){
  $('next-battle').disabled=true;$('result-ranking-status').textContent='勝利を再送中…';
  try{const data=await syncChallengeWin();showChallengeSaveStatus(data);$('next-battle').textContent='次のバトル';}
  catch(error){$('result-ranking-status').textContent=`記録できませんでした: ${error.message}`;$('next-battle').textContent='記録を再試行';}
  finally{$('next-battle').disabled=false;}
  return;
 }
 const arenaSection=document.querySelector('.arena-section');
 view?.clearEffects();
 view?.groups.forEach(group=>{group.visible=false;});
 arenaSection.classList.add('is-changing');
 await wait(reducedMotion.matches?0:260);
 let nextReady=false;
 try{
  await generate(false,true);
  nextReady=mode==='challenge'&&phase==='ready';
  if(nextReady)view?.groups.forEach(group=>{group.visible=false;});
 }
 finally{
  arenaSection.classList.remove('is-changing');
  await wait(reducedMotion.matches?0:320);
  if(nextReady){view?.groups.forEach(group=>{group.visible=true;});showRoundIntro();}
 }
}
function startMatchVideo(prelaunch=false,armed=false){
 if(!view||!battle||ranked?.practice||prelaunch&&matchVideo.owns?.(battle)&&(armed||!matchVideo.armedFor?.(battle)))return;view.videoSound=sound;
 const current=battle,roster=current.tops.map((top,index)=>({char:top.glyph.char,font:getComputedStyle($(index?'com-char':'player-char')).fontFamily,color:collectionSkinFor(top,index,0)?.color|| (index?'#cc4735':'#2869dc')}));matchVideo.begin({view,token:current,prelaunch,armed,isPreparing:()=>battle===current&&['ready','ranked-wait'].includes(phase)&&!scout.paused&&!document.hidden&&!window.mojiBladeApp?.paused&&!renderRecovery.blocked&&!document.querySelector('dialog[open]'),render:()=>view.draw(current,1,0,prelaunch&&!current.running),players:()=>roster.map((player,index)=>({...player,spin:current.state(current.tops[index]).spin/(current.tops[index].initialOmega||1)})),font:()=>roster[current.result?.winner??0]?.font,color:()=>current.result?.winner===1?'#cc4735':'#2869dc',title:()=>current.result?(current.result.winner===null?'DRAW!':`${current.tops[current.result.winner].glyph.char} WIN!`):''});
}
function fire(){if(scout.paused||phase!=='ready'||busy||!battle||$('stage-dialog').open||renderRecovery.blocked||mode==='local')return;sound.unlock();drag=null;if(isNetworkMatch()){submitRankedAction();return;}if(!battle.launch(angle,power,spinDirection))return;startMatchVideo();sound.launch();if(mode==='challenge')challengeStarted=true;if(mode==='scout')scout.launch();showPhase('battle');}
function lockLocalAction(index){
 if(mode!=='local'||phase!=='ready'||busy||!battle||$('stage-dialog').open||renderRecovery.blocked||localActions[index])return;
 const aim=localAim[index];localActions[index]={angle:aim.angle,power:aim.power,spinDirection:index===0?spinDirection:comSpinDirection};aim.visible=true;updateAim();updateSpinDirectionButton();
 $('player-label').textContent=localActions[0]?'1P ✓':'1P';$('opponent-label').textContent=localActions[1]?'2P ✓':'2P';
 if(localActions.every(Boolean)){
  if(localActions[0])cpuAI.recordPlayerSpin(localActions[0].spinDirection);if(!battle.launchPair(localActions))return;
  $('player-label').textContent='1P';$('opponent-label').textContent='2P';startMatchVideo();sound.launch();showPhase('battle');
 }else $('phase-label').textContent=localActions[0]?'2P の発射待ち':'1P の発射待ち';
}

function finishBattle(){matchVideo.finish();if(phase!=='battle')return;if(ranked?.free&&!ranked.practice&&freeMatchSession)freeMatchSession.finish({winner:battle.result.winner,hash:battle.stateHash()});if(mode==='scout')scout.settle(battle.result);view.draw(battle,1,0);if(view.finish(battle))sound.shatter();finishElapsed=0;showPhase('finishing');if(mode==='ranked'&&!ranked?.practice)reportRankedResult(outcomeForWinner(battle.result.winner,ranked.localIndex)).catch(()=>{});}
function elementFont(element){const style=getComputedStyle(element);return `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;}
function resultScreenshot(){
 view.draw(battle,1,0);const width=innerWidth,height=innerHeight,scale=Math.min(devicePixelRatio||1,2),canvas=document.createElement('canvas'),context=canvas.getContext('2d');canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);context.scale(scale,scale);context.drawImage($('arena'),0,0,width,height);
 context.textAlign='center';context.textBaseline='middle';context.strokeStyle='#fff';context.lineJoin='round';
 function drawText(element){const rect=element.getBoundingClientRect(),style=getComputedStyle(element),text=element.textContent.trim(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;context.fillStyle=style.color;if(element.dataset?.skin||element.dataset?.glyphFinish){const selected=skinById(element.dataset?.skin);const colors=selected?.colors||(selected?[selected.color,selected.color]:element.dataset.glyphFinish==='rainbow'?['#dc4350','#e99b20','#4a9c57','#358bd1','#8b5ccb']:['#b77916','#ffd364','#d99a27']);const gradient=context.createLinearGradient(rect.x,0,rect.x+rect.width,0);colors.forEach((color,index)=>gradient.addColorStop(index/(colors.length-1),color));context.fillStyle=gradient;}context.font=elementFont(element);context.lineWidth=Math.max(2,Math.min(4,parseFloat(style.fontSize)*.08));context.strokeText(text,x,y);context.fillText(text,x,y);}
 drawText($('result-title'));
 const opponentMessage=$('result-opponent');if(!$('result-opponent-row').hidden&&!opponentMessage.hidden)drawText(opponentMessage);
 for(const id of ['result-stage','result-best'])if(!$(id).hidden)drawText($(id));
 return canvas;
}
const PRODUCTION_URL='https://tsukuruum.pages.dev/games/moji-blade/';
function resultFilename(){if(mode==='scout')return scout.filename;return `moji-blade-${challengeStageId}-${battle.tops[0].glyph.char}-${streak}wins.png`;}
function screenshotDataUrl(){return resultScreenshot().toDataURL('image/png');}
function dataUrlBlob(url){const [header,data]=url.split(','),bytes=atob(data),array=new Uint8Array(bytes.length);for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i);return new Blob([array],{type:header.match(/data:([^;]+)/)?.[1]||'image/png'});}
function downloadResultImage(imageUrl=screenshotDataUrl()){const objectUrl=URL.createObjectURL(dataUrlBlob(imageUrl)),link=document.createElement('a');link.href=objectUrl;link.download=resultFilename();link.target='_blank';link.rel='noopener';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),10000);}
function updateChallengeRecord(){
 if(streak<=(challengeRecords[challengeStageId]?.wins||0))return;
 const glyph=battle.tops[0].glyph;
 if(!rememberChallengeBest(challengeRecords,challengeStageId,{wins:streak,glyph:glyph.char,font:fontId}))$('storage-note').hidden=false;
 $('result-best').textContent=translate('自己ベスト {n}連勝 更新').replace('{n}',String(streak));
 $('result-best').hidden=false;
}
function showChallengeSaveStatus(data){
 $('result-ranking-status').textContent=data?.held?'ランキングへの反映を保留しました。':'';
}
function resultMedia(){
 const current=battle,winner=current.result?.winner,network=['ranked','room'].includes(mode),local=network?ranked.localIndex:0;
 const player=current.tops[local].glyph.char,opponent=current.tops[1-local].glyph.char,stage=getStage(mode==='scout'?scout.run.stage:mode==='challenge'?challengeStageId:current.stage?.id||selectedStageId).name;
 const details={mode,player,opponent,playerFont:current.tops[local].glyph.fontId,opponentFont:current.tops[1-local].glyph.fontId,winner:winner===null?null:winner===local?0:1,stage,streak};
 if(mode==='scout')details.scoutText=new URL(scout.intent(PRODUCTION_URL)).searchParams.get('text');
 const title=current.result?(winner===null?'DRAW!':`${current.tops[winner].glyph.char} WIN!`):'';
 return {token:current,glyph:player,intent:resultIntent(details,window.mojiBladeApp?.platform==='ios'?RESULT_URL:PRODUCTION_URL),filename:shortResultFilename(details),isCurrent:()=>battle===current&&['finishing','result'].includes(phase),capture:()=>current.result?captureRecordedImage(view,current,createRecordedUI(view.canvas,undefined,{title:()=>title,color:()=>winner===1?'#cc4735':'#2869dc'})):null};
}
function resetOpponentResultMessage(){
 $('result-opponent').hidden=true;$('result-opponent-row').hidden=true;
 clearTimeout(opponentCopyTimer);$('opponent-copy-feedback').textContent='';$('opponent-copy-feedback').classList.remove('is-visible');
}
function showOpponentResultMessage(glyph,won=false){
 $('result-opponent').textContent=won===null?`${glyph}と引き分け`:`${glyph} に${won?'勝った':'負けた'}`;$('result-opponent').dataset.glyph=glyph;$('result-opponent').hidden=false;$('result-opponent-row').hidden=false;$('result-opponent-row').dataset.outcome=won===null?'draw':won?'win':'loss';
 $('copy-opponent-label').textContent=translate('{glyph}をコピー').replace('{glyph}',()=>glyph);
}
function showOpponentCopyFeedback(message){
 const feedback=$('opponent-copy-feedback');clearTimeout(opponentCopyTimer);feedback.textContent=message;
 feedback.classList.remove('is-visible');void feedback.offsetWidth;feedback.classList.add('is-visible');
 opponentCopyTimer=setTimeout(()=>{feedback.classList.remove('is-visible');feedback.textContent='';},1600);
}
async function copyOpponentResultMessage(){
 if($('result-opponent-row').hidden)return;
 const value=$('result-opponent').dataset.glyph;
 try{
  if(!navigator.clipboard?.writeText)throw new Error('Clipboard API unavailable');
  await navigator.clipboard.writeText(value);
 }catch{
  const field=document.createElement('textarea'),previousFocus=document.activeElement;field.value=value;field.setAttribute('readonly','');field.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(field);field.select();
  let copied=false;try{copied=document.execCommand('copy');}catch{}field.remove();previousFocus?.focus?.({preventScroll:true});
  if(!copied){showOpponentCopyFeedback('コピーできませんでした');return;}
 }
 if(!$('result-opponent-row').hidden&&$('result-opponent').dataset.glyph===value)showOpponentCopyFeedback('コピーしました');
}
function end(){
 const practice=['ranked','room'].includes(mode)&&ranked?.practice;
 renderBattleResult();if(practice)return;
 matchVideo.show(()=>document.querySelector('#result .result-bottom'),resultMedia(),{visible:mode!=='scout'||scout.run?.phase==='ended'});
}
function renderBattleResult(){
 if(mode==='scout'){scout.outcome();return;}
 if(['ranked','room'].includes(mode)&&ranked?.practice){startRankedPractice();return;}
 showPhase('result');const winner=battle.result.winner,win=winner===0,title=$('result-title');applyGlyphFinish(title,null,'',false);resetOpponentResultMessage();resetResultRating();$('result-stage').hidden=true;$('result-best').hidden=true;
 if(mode==='ranked'){
  const local=ranked.players[ranked.localIndex],opponent=ranked.players[1-ranked.localIndex],outcome=outcomeForWinner(winner,ranked.localIndex),winnerPlayer=winner===null?null:ranked.players[winner];
  showOpponentResultMessage(opponent.glyph,outcome==='draw'?null:outcome==='win');
 title.textContent=outcome==='loss'?`${local.glyph} LOSE`:winnerPlayer?`${winnerPlayer.glyph} WIN!`:'DRAW!';title.style.color=outcome==='win'?'#2869dc':outcome==='loss'?'#cc4735':'#405269';title.style.setProperty('--winner-font',winner===null?'system-ui':'var(--glyph-font)');
  $('result-actions').hidden=false;$('result-actions').classList.remove('challenge-ended');$('next-battle').hidden=true;$('replay').hidden=false;$('save-result').hidden=false;$('share-result').hidden=false;
  if(ranked.serverResult)showRankedRating(ranked.serverResult);
  else if(ranked.resultUnavailable)resetResultRating('結果を保存できませんでした。文字選びに戻ってください。');
  else{showRatingPending(translate('両者の対戦結果を確認中…'));reportRankedResult(outcome).catch(()=>{});}
  syncRankedResultActions();sound.result(outcome==='win');title.focus({preventScroll:true});return;
 }
 if(mode==='room'){
  const outcome=outcomeForWinner(winner,ranked.localIndex),winnerPlayer=winner===null?null:ranked.players[winner];
  showOpponentResultMessage(ranked.players[1-ranked.localIndex].glyph,outcome==='draw'?null:outcome==='win');
  title.textContent=winner===null?'DRAW!':outcome==='loss'?`${ranked.players[ranked.localIndex].glyph} LOSE`:`${winnerPlayer.glyph} WIN!`;title.style.color=outcome==='win'?'#2869dc':outcome==='loss'?'#cc4735':'#405269';title.style.setProperty('--winner-font',winner===null?'system-ui':'var(--glyph-font)');
  $('result-ranking-status').textContent='レート変動なし';$('result-actions').hidden=false;$('result-actions').classList.remove('challenge-ended');$('next-battle').hidden=true;$('replay').hidden=false;$('replay').disabled=false;$('edit-character').disabled=false;$('replay').textContent='再戦';$('save-result').hidden=false;$('share-result').hidden=false;if(ranked?.free)freeMatchResultStatus();sound.result(outcome==='win');title.focus({preventScroll:true});return;
 }
 if(mode==='local'){
  if(winner===null)showOpponentResultMessage(battle.tops[1].glyph.char,null);
  title.textContent=winner===null?'DRAW!':`${battle.tops[winner].glyph.char} WIN!`;title.style.color=win?'#2869dc':winner===1?'#cc4735':'#405269';title.style.setProperty('--winner-font',winner===null?'system-ui':win?'var(--glyph-font)':'var(--com-glyph-font)');
  $('result-ranking-status').textContent=winner===null?'引き分け':`${winner+1}P の勝ち`;$('result-actions').hidden=false;$('result-actions').classList.remove('challenge-ended');$('next-battle').hidden=true;$('replay').hidden=false;$('replay').disabled=false;$('edit-character').disabled=false;$('replay').textContent='再戦';$('save-result').hidden=false;$('share-result').hidden=false;sound.result(win);title.focus({preventScroll:true});return;
 }
 if(mode==='challenge'){
  if(win&&!battle.challengeCounted)streak++;battle.challengeCounted=true;
  if(win){updateChallengeRecord();saveChallengeCheckpoint();}else challengeCheckpoint.clear();
  if(win){title.textContent=`${battle.tops[0].glyph.char} ${streak}連勝!`;title.style.color='#2869dc';title.style.setProperty('--winner-font','var(--glyph-font)');showOpponentResultMessage(battle.tops[1].glyph.char,true);$('result-actions').hidden=false;$('result-actions').classList.remove('challenge-ended');$('next-battle').hidden=false;$('replay').hidden=true;$('save-result').hidden=false;$('share-result').hidden=false;sound.result(true);title.focus({preventScroll:true});
   $('next-battle').textContent='次のバトル';
   if(rankingSession){$('next-battle').disabled=true;$('result-ranking-status').textContent='勝利を記録中…';syncChallengeWin().then(data=>{showChallengeSaveStatus(data);$('next-battle').disabled=false;}).catch(error=>{$('result-ranking-status').textContent=`記録できませんでした: ${error.message}`;$('next-battle').textContent='記録を再試行';$('next-battle').disabled=false;});}
   else{$('next-battle').disabled=false;$('result-ranking-status').textContent='ランキング未参加';}return;}
  title.textContent=`${battle.tops[0].glyph.char} ${streak}連勝`;title.style.color='#cc4735';title.style.setProperty('--winner-font','var(--glyph-font)');showOpponentResultMessage(battle.tops[1].glyph.char,winner===null?null:false);$('result-actions').hidden=false;$('result-actions').classList.add('challenge-ended');$('next-battle').hidden=true;$('replay').hidden=false;$('replay').disabled=Boolean(rankingSession);$('save-result').hidden=false;$('share-result').hidden=false;$('replay').textContent='再挑戦';$('result-ranking-status').textContent=rankingSession?'ランキングへ登録中…':'ランキング未参加';sound.result(false);title.focus({preventScroll:true});
  if(rankingSession)syncChallengeResult('loss').then(data=>{showChallengeSaveStatus(data);$('replay').disabled=false;}).catch(error=>{$('result-ranking-status').textContent=`記録できませんでした: ${error.message}`;$('replay').disabled=false;});return;
 }
 if(winner===null)showOpponentResultMessage(battle.tops[1].glyph.char,null);
 $('result-ranking-status').textContent='';
 $('replay').disabled=false;$('edit-character').disabled=false;
 $('result-actions').hidden=false;$('result-actions').classList.remove('challenge-ended');$('next-battle').hidden=true;$('replay').hidden=false;$('save-result').hidden=false;$('share-result').hidden=false;$('replay').textContent='再戦';
 title.textContent=winner===null?'DRAW!':`${battle.tops[winner].glyph.char} WIN!`;
 title.style.color=win?'#2869dc':winner===1?'#cc4735':'#405269';
 title.style.setProperty('--winner-font',winner===null?'system-ui':winner===1?'var(--com-glyph-font)':'var(--glyph-font)');
 sound.result(win);title.focus({preventScroll:true});
}
async function backToSetup(){if(mode==='scout'&&!scout.leaving){if(scout.run.phase==='ended')return scout.leave();scout.openMenu();return;}if(busy&&!ranked?.expired&&!['ranked','room'].includes(mode))return;if(ranked?.expired||['ranked','room'].includes(mode))busy=false;await finalizeChallenge();challengeCheckpoint.clear();challengeRound=null;challengeSkin=null;if(['ranked','room'].includes(mode))await leaveRanked();matchSettings=resetMatchSettings();drag=null;localDrags.clear();mode='standard';document.body.dataset.mode='';document.body.style.setProperty('--glyph-font',`${FONTS[fontId].family},${FONTS[fontId].fallback}`);$('copy-opponent-result').hidden=false;$('result-opponent').style.removeProperty('font-family');streak=0;rankingSession=null;rankingSetupMessage='';challengeFontBag=[];useComFont(standardComFontId);view?.clearEffects();battle?.dispose();battle=null;showPhase('setup');refreshInput();window.scrollTo({top:0,behavior:'instant'});document.activeElement?.blur();}
async function startMatch(nextMode){if(busy||rankingBusy)return;challengeCheckpoint.clear();challengeRound=null;challengeSkin=null;sound.unlock();selectedPlayer=choosePlayer();mode=nextMode;streak=0;rankingSession=null;rankingSetupMessage='';if(nextMode==='challenge'){halloweenChallengeId=encyclopediaMatchId();challengeSkin=skins.skinFor(selectedPlayer)?.id||'';challengeStageId=selectedStageId;challengeStarted=false;challengeFontBag=[];await beginRankingSession();if(!rankingSession){mode='standard';showPhase('setup');refreshInput();return;}}generate();}
$('free-start').addEventListener('click',e=>{e.preventDefault();beginFreeMatch();});
$('challenge-start').addEventListener('click',e=>{e.preventDefault();startMatch('challenge');});
$('local-start').addEventListener('click',e=>{e.preventDefault();startMatch('local');});
$('event-start').addEventListener('click',e=>{e.preventDefault();beginRanked(EVENT_ID);});
$('ranked-start').addEventListener('click',e=>{e.preventDefault();beginRanked();});
$('spin-direction').addEventListener('click',toggleSpinDirection);
$('com-spin-direction').addEventListener('click',toggleComSpinDirection);
const ROOM_CODE_KEY='tsukuruum.moji-blade.room-code';
try{$('room-code').value=(localStorage.getItem(ROOM_CODE_KEY)||'').replace(/\D/g,'').slice(0,6);}catch{}
function saveRoomCode(){try{localStorage.setItem(ROOM_CODE_KEY,$('room-code').value);}catch{}}
$('room-start').addEventListener('click',async e=>{e.preventDefault();if(!previewOnlineOrigin())return;if(onlineCharacterError()){updateOnlineCharacterEligibility();return;}if(globalThis.mojiBladeApp?.updatesSupported===true&&!await homeNotices.allowOnline())return;if(phase!=='setup'||busy||rankingBusy||ranked||freeMatchStarting)return;$('room-error').textContent='';$('room-dialog').showModal();});
$('room-create').addEventListener('click',()=>beginRoom('create'));
$('room-join').addEventListener('click',()=>beginRoom('join',$('room-code').value));
$('room-code').addEventListener('input',event=>{event.currentTarget.value=event.currentTarget.value.replace(/\D/g,'').slice(0,6);$('room-error').textContent='';saveRoomCode();});
$('room-code').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();beginRoom('join',event.currentTarget.value);}});
$('close-room').addEventListener('click',()=>$('room-dialog').close());

$('prepare').addEventListener('click',e=>{e.preventDefault();startMatch('standard');});
$('setup').addEventListener('submit',e=>{e.preventDefault();if(phase==='setup'&&$('match-mode-menu').dataset.activeMode==='offline')startMatch('standard');});
$('bgm').addEventListener('click',()=>{sound.setBgm(!sound.bgmEnabled);bgmLabel();save();});
$('sound').addEventListener('click',()=>{sound.set(!sound.enabled);soundLabel();save();});
document.addEventListener('click',event=>{const button=event.target instanceof Element?event.target.closest('button, #encyclopedia-star-filter'):null;if(button&&!button.disabled)queueMicrotask(()=>sound.button());},true);
for(const input of [ui.character,ui.opponent]){input.addEventListener('scroll',()=>highlightInput(input));input.addEventListener('input',e=>{highlightInput(input);if(!e.isComposing){refreshInput();save();}});input.addEventListener('compositionend',()=>{refreshInput();save();});}
let playerNameComposing=false;
const commitPlayerName=()=>{constrainPlayerName();refreshInput();save();};
ui.name.addEventListener('compositionstart',()=>{playerNameComposing=true;});
ui.name.addEventListener('input',event=>{if(!event.isComposing&&!playerNameComposing)commitPlayerName();});
ui.name.addEventListener('compositionend',()=>{playerNameComposing=false;commitPlayerName();});
ui.name.addEventListener('blur',()=>{playerNameComposing=false;commitPlayerName();});
ui.name.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&!playerNameComposing&&event.keyCode!==229){event.preventDefault();ui.name.blur();}});
constrainPlayerName();
document.querySelectorAll('[data-font]').forEach(button=>button.addEventListener('click',()=>{if(busy||button.dataset.font===fontId)return;fontId=button.dataset.font;updateChoices();boot();}));
document.querySelectorAll('[data-com-font]').forEach(button=>button.addEventListener('click',()=>{if(busy||button.dataset.comFont===standardComFontId)return;standardComFontId=button.dataset.comFont;comFontId=standardComFontId;updateChoices();boot();}));
document.querySelectorAll('[data-difficulty]').forEach(button=>button.addEventListener('click',()=>{difficulty=button.dataset.difficulty;updateChoices();save();}));
$('shuffle-player').addEventListener('click',()=>{ui.character.value=randomCharacter(regulation,library.randomPools);refreshInput();save();});
$('shuffle').addEventListener('click',()=>{ui.opponent.value=randomCharacter(regulation,comLibrary.randomPools);refreshInput();save();});
$('edit-character').addEventListener('click',()=>{return returnFromResult();backToSetup();});
$('com-back').addEventListener('click',backToSetup);
$('next-battle').addEventListener('click',nextChallengeBattle);
$('replay').addEventListener('click',async()=>{if(mode==='scout'){scout.entry();return;}if(mode==='challenge')startMatch('challenge');else if(mode==='ranked')await nextRankedBattle();else if(mode==='room'){await rematchRoom();}else generate(true);});
$('ranked-cancel').addEventListener('click',backToSetup);
$('ranked-retry').addEventListener('click',retryRanked);
$('open-ranking').addEventListener('click',openRankings);$('close-ranking').addEventListener('click',()=>$('ranking-dialog').close());
$('ranking-dialog').addEventListener('close',()=>{clearTimeout(rankingRetryTimer);rankingRetryTimer=0;rankingRequestRevision++;});
$('event-ranking-tab')?.addEventListener('click',()=>loadRankings('event'));
$('scout-ranking-tab')?.addEventListener('click',()=>loadRankings('scout'));
$('streak-ranking-tab').addEventListener('click',()=>loadRankings('streak'));$('rating-ranking-tab').addEventListener('click',()=>loadRankings('rating'));
$('ranking-period').addEventListener('change',event=>loadRankings(rankingView,event.target.value));
$('ranking-stage')?.addEventListener('change',()=>loadRankings());
document.querySelectorAll('.site-header a').forEach(link=>link.addEventListener('click',event=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;if(mode==='challenge'&&rankingSession){event.preventDefault();const href=link.href;finalizeChallenge().finally(()=>location.assign(href));}else if(['ranked','room'].includes(mode)&&ranked){event.preventDefault();const href=link.href;leaveRanked().finally(()=>location.assign(href));}}));
window.addEventListener('pagehide',()=>{
 if(BUDGET_PAUSED)return;
 if(!resumeChallengeRanking&&mode==='challenge'&&rankingSession&&!rankingPending&&streak>0){const payload={...rankingSession,wins:streak};queueChallengeResult(payload);fetch(previewRankingUrl('challenge/finish'),{method:'POST',credentials:'same-origin',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify(payload)}).then(response=>{if(response.ok||response.status===409)clearQueuedChallengeResult();}).catch(()=>{});}
 // Keep an unfinished ranked ticket on reload. Explicit Back/Cancel sends leave;
 // a genuinely closed tab is settled by the server deadline.
 if(mode==='ranked'&&ranked?.pendingResult&&!ranked.completed&&!ranked.resultAcknowledged)fetch(previewRankingUrl('ranked/result'),{method:'POST',credentials:'same-origin',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify(ranked.pendingResult)}).catch(()=>{});
});
// Result media UI owns image/video/X handlers for every mode.
$('copy-opponent-result').addEventListener('click',copyOpponentResultMessage);
let canvas=$('arena');
function pullState(e,point){return makePullState(e,point);}
function updatePullState(state,e){return updatePullGesture(state,e,PULL_CANCEL_RADIUS);}
function updatePullCancelZones(){
 const active=phase==='ready'&&!scout.paused&&!renderRecovery.blocked;
 const gestures=active?(mode==='local'?[...localDrags.values()]:drag?[{...drag,index:0}]:[]):[];
 for(let index=0;index<2;index++){
  const gesture=gestures.find(item=>item.index===index);let zone=pullCancelZones[index];
  if(!gesture){if(zone)zone.hidden=true;continue;}
  if(!zone){zone=document.createElement('div');zone.className='pull-cancel-zone';zone.dataset.player=String(index);zone.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=translate('キャンセル');zone.append(label);$('viewport').append(zone);pullCancelZones[index]=zone;}
  const rect=$('viewport').getBoundingClientRect(),group=view?.groups?.[index];let point=gesture.startClient;
  if(group&&view.camera){const projected=group.position.clone().project(view.camera),arena=canvas.getBoundingClientRect();point={x:arena.left+(projected.x+1)*arena.width/2,y:arena.top+(1-projected.y)*arena.height/2};}
  zone.hidden=!gesture.hasPulled||gesture.moved;
  zone.style.left=`${point.x-rect.left}px`;zone.style.top=`${point.y-rect.top}px`;
  zone.firstElementChild.textContent=translate('キャンセル');zone.firstElementChild.hidden=zone.hidden;
 }
}
function arenaPointerDown(e){
 if(busy||scout.paused||renderRecovery.blocked||$('stage-dialog').open||phase!=='ready'||e.pointerType==='mouse'&&e.button!==0)return;
 const p=view.pointFromPointer(e);if(!p)return;
 if(mode==='local'){
  const distances=view.groups.map(group=>Math.hypot(p.x-group.position.x,p.z-group.position.z)),index=distances[0]<=distances[1]?0:1;
  if(distances[index]>1.7*(battle.tops[index].scale||1)||localActions[index]||[...localDrags.values()].some(item=>item.index===index))return;
  e.preventDefault();sound.unlock();canvas.setPointerCapture(e.pointerId);localDrags.set(e.pointerId,{...pullState(e,p),index});localAim[index].visible=false;updateAim();return;
 }
 if(!e.isPrimary||Math.hypot(p.x-view.groups[activeBattleLocalIndex()].position.x,p.z-view.groups[activeBattleLocalIndex()].position.z)>1.7*(battle.tops[activeBattleLocalIndex()].scale||1))return;
 e.preventDefault();sound.unlock();canvas.setPointerCapture(e.pointerId);drag={...pullState(e,p),id:e.pointerId};aimVisible=false;updateAim();
}
function moveDrag(e,playSound=true){
 if(scout.paused||renderRecovery.blocked||$('stage-dialog').open)return;
 const localDrag=localDrags.get(e.pointerId);
 if(localDrag){
  if(phase!=='ready')return;const p=view.pointFromPointer(e);if(!p)return;
  const x=localDrag.start.x-p.x,z=localDrag.start.z-p.z,d=Math.hypot(x,z);if(!updatePullState(localDrag,e)){sound.stopRope(e.pointerId);localDrag.lastPoint=p;localAim[localDrag.index]={angle:0,power:.8,visible:false};updateAim();if(localDrag.hasPulled)cancelPreparingVideo();return;}
  if(playSound&&Math.hypot(p.x-localDrag.lastPoint.x,p.z-localDrag.lastPoint.z)>.015){sound.rope(e.pointerId,d/2.8,localDrag.index===0?-.4:.4);localDrag.lastPoint=p;}
  localAim[localDrag.index]={angle:localDrag.index===0?launchAngleFromPull(x,z):Math.atan2(x,z),power:Math.max(.15,Math.min(1,d/2.8)),visible:true};updateAim();startMatchVideo(true);return;
 }
 if(!drag||e.pointerId!==drag.id||phase!=='ready')return;
 const p=view.pointFromPointer(e);if(!p)return;
 const x=drag.start.x-p.x,z=drag.start.z-p.z,d=Math.hypot(x,z);if(!updatePullState(drag,e)){sound.stopRope(e.pointerId);drag.lastPoint=p;angle=0;power=.8;aimVisible=false;updateAim();if(drag.hasPulled)cancelPreparingVideo();return;}
 if(playSound&&Math.hypot(p.x-drag.lastPoint.x,p.z-drag.lastPoint.z)>.015){sound.rope(e.pointerId,d/2.8);drag.lastPoint=p;}
 aimVisible=true;angle=launchAngleFromPull(x,z);power=Math.max(.15,Math.min(1,d/2.8));updateAim();startMatchVideo(true);
}
function cancelPreparingVideo(){if(mode!=='local'||!localActions.some(Boolean)&&!localAim.some(aim=>aim.visible))matchVideo.cancelPreparing?.(battle);}
function releaseDrag(e){
 if(scout.paused||renderRecovery.blocked||$('stage-dialog').open)return;
 const localDrag=localDrags.get(e.pointerId);
 if(localDrag){
  moveDrag(e,false);sound.stopRope(e.pointerId);localDrags.delete(e.pointerId);
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  if(e.cancelable)e.preventDefault();
  if(localDrag.moved)lockLocalAction(localDrag.index);else{localAim[localDrag.index]={angle:0,power:.8,visible:false};updateAim();}
  return;
 }
 if(!drag||e.pointerId!==drag.id)return;
 moveDrag(e,false);sound.stopRope(e.pointerId);const shouldFire=drag.moved;drag=null;if(!shouldFire){angle=0;power=.8;aimVisible=false;}updateAim();
 if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
 if(e.cancelable)e.preventDefault();if(shouldFire)fire();else cancelPreparingVideo();
}
// Capture on the canvas normally retains the pointer; window listeners also
// cover releases over the header or after the browser loses pointer capture.
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.buttons===0&&(drag?.id===e.pointerId||localDrags.has(e.pointerId)))releaseDrag(e);else moveDrag(e);},true);
window.addEventListener('pointerup',releaseDrag,true);
window.addEventListener('pointercancel',e=>{sound.stopRope(e.pointerId);const localDrag=localDrags.get(e.pointerId);if(localDrag){localDrags.delete(e.pointerId);localAim[localDrag.index]={angle:0,power:.8,visible:false};updateAim();}if(drag?.id===e.pointerId){drag=null;angle=0;power=.8;aimVisible=false;updateAim();}cancelPreparingVideo();},true);
function arenaKeyDown(e){if(busy||scout.paused||renderRecovery.blocked||$('stage-dialog').open||phase!=='ready'||mode==='local')return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))e.preventDefault();else return;if(e.key==='ArrowLeft'){angle-=.08;aimVisible=true;}if(e.key==='ArrowRight'){angle+=.08;aimVisible=true;}if(e.key==='ArrowUp'){power=Math.min(1,power+.05);aimVisible=true;}if(e.key==='ArrowDown'){power=Math.max(.15,power-.05);aimVisible=true;}if(e.key==='Enter'||e.key===' ')fire();updateAim();if(phase==='ready'&&aimVisible)startMatchVideo(true);}
function canUseArenaCamera(){return ['battle','finishing','result'].includes(phase)&&Boolean(battle&&view)&&gameSession.active&&!document.hidden&&!window.mojiBladeApp?.paused&&!scout.paused&&!renderRecovery.blocked&&!halloweenBoss?.active&&!document.querySelector('dialog[open]');}
function updateCameraHint(){const hint=$('camera-hint');if(hint)setReadyControlVisible(hint,phase==='battle'&&canUseArenaCamera(),{fade:['finishing','result'].includes(phase)});}
function bindArenaCanvas(next){
 canvas.removeEventListener('pointerdown',arenaPointerDown);canvas.removeEventListener('keydown',arenaKeyDown);canvas.removeEventListener('webglcontextlost',arenaContextLost);
 canvas=next;cameraInput?.bind(next);canvas.addEventListener('pointerdown',arenaPointerDown);canvas.addEventListener('keydown',arenaKeyDown);canvas.addEventListener('webglcontextlost',arenaContextLost);
}
function arenaContextLost(e){matchVideo.abandon();e.preventDefault();renderRecovery.interrupt(e.currentTarget);}
bindArenaCanvas(canvas);
cameraInput=createArenaCameraInput({canvas,getOrbit:()=>view?.orbit,canControl:canUseArenaCamera});
window.addEventListener('moji-app-lifecycle',updateCameraHint);
document.addEventListener('visibilitychange',()=>{last=null;cameraInput?.cancel();updateCameraHint();if(document.hidden)saveChallengeCheckpoint();if(!gameSession.assert())return;drag=null;sound.stopRopes();aimVisible=false;for(const item of localDrags.values())localAim[item.index].visible=false;localDrags.clear();updateAim();$('paused').hidden=!document.hidden;if(document.hidden)sound.pause();else if(!renderRecovery.blocked&&!scout.paused)sound.resume();syncSelectionRoulette();if(isNetworkMatch()&&ranked&&(ranked.ticketId||ranked.roomCode)&&!ranked.completed&&!ranked.polling&&!['battle','finishing','result','ranked-intro'].includes(phase))scheduleRankedPoll(document.hidden?5000:0);});
function updateSpinGauges(localIndex){
 battle.tops.forEach((top,i)=>{const ratio=top.initialOmega>0?battle.state(top).spin/top.initialOmega:0;$(i===localIndex?'player-spin':'com-spin').value=Number.isFinite(ratio)?Math.max(0,Math.min(1,ratio)):0;});
}
function frame(now){requestAnimationFrame(frame);cameraInput?.sync();updateCameraHint();if(!gameSession.active){last=null;return;}if(halloweenBoss?.active){last=null;return;}if(scout.paused){last=null;if(!document.hidden&&!renderRecovery.blocked&&battle&&view)view.draw(battle,1,0);return;}if(document.hidden||window.mojiBladeApp?.paused){last=null;return;}if(renderRecovery.blocked){last=null;return;}const dt=last===null?0:Math.min(.1,(now-last)/1000);last=now;updateRankedCountdown();

 let alpha=1;if(phase==='battle'&&battle){alpha=battle.advance(dt);const localIndex=activeBattleLocalIndex();playRouletteAudio(battle.roulette,battle.time,sound,localIndex,CONFIG.arenaRadius);playJumpPadAudio(battle,battle.time,sound,localIndex,CONFIG.arenaRadius);for(const event of battle.boostEvents?.splice(0)||[]){view.boost(event);sound.boost((localIndex?-1:1)*event.position.x/CONFIG.arenaRadius);}for(const event of battle.ropeEvents?.splice(0)||[]){view.ropeHit(event);sound.ropeHit(event.index,(localIndex?-1:1)*event.position.x/CONFIG.arenaRadius);}for(const event of battle.ropeUpdates?.values()||[])view.ropeHit(event);battle.ropeUpdates?.clear();for(const event of battle.events.splice(0)){view.hit(event);sound.hit(event.strength,(localIndex?-1:1)*event.position.x/CONFIG.arenaRadius,event.critical);appHaptics.impact(event.strength);}updateSpinGauges(localIndex);if(battle.result){alpha=1;finishBattle();}}
 if(phase==='finishing'||phase==='result'||mode==='scout'&&phase==='scout-recruit'){
  if(mode==='scout'&&phase==='scout-recruit'&&!battle.result)battle.aftermathTime=(battle.aftermathTime||0)+dt;else if(!battle.restoredResult)battle.advanceAftermath(dt);alpha=1;
  const localIndex=activeBattleLocalIndex();for(const event of battle.ropeEvents?.splice(0)||[]){view.ropeHit(event);sound.ropeHit(event.index,(localIndex?-1:1)*event.position.x/CONFIG.arenaRadius);}for(const event of battle.ropeUpdates?.values()||[])view.ropeHit(event);battle.ropeUpdates?.clear();
  if(phase==='finishing'){finishElapsed+=dt;const delay=battle.result.reason==='場外'?CONFIG.ringOutResultDelay:CONFIG.resultDelay;if(finishElapsed>=delay)end();}
 }
 updateMatchClock();
 if(battle&&['battle','finishing','scout-recruit'].includes(phase)){const speeds=battle.tops.map(top=>top.body.isEnabled()?battle.state(top).spin:0);sound.updateSpin(Math.max(...speeds));}else sound.updateSpin(0);
 if(phase==='ready'&&!busy&&!scout.paused&&!document.hidden&&!window.mojiBladeApp?.paused&&!renderRecovery.blocked&&!document.querySelector('dialog[open]'))startMatchVideo(true,true);
 if(view&&!document.querySelector('.arena-section').hidden)view.draw(battle,alpha,dt,phase==='ready');
}
async function boot(){
 const fontIds=Object.keys(FONTS),allFontsReady=fontIds.every(id=>fontLibraries.has(id));
 if(allFontsReady){library=fontLibraries.get(fontId);comLibrary=fontLibraries.get(comFontId);document.body.style.setProperty('--glyph-font',`${FONTS[fontId].family},${FONTS[fontId].fallback}`);document.body.style.setProperty('--com-glyph-font',`${FONTS[comFontId].family},${FONTS[comFontId].fallback}`);save();refreshInput();if(!await restoreChallengeCheckpoint())recoverRanked();return;}
 if(busy)return;busy=true;clearTimeout(metricTimer);library=null;comLibrary=null;$('prepare').disabled=true;$('challenge-start').disabled=true;$('setup-fields').disabled=true;$('loading').hidden=false;$('loading').querySelector('p').textContent='フォントを読み込み中…';$('retry-load').hidden=true;
 try{const loaded=await Promise.all([...fontIds.map(id=>GlyphLibrary.load(id)),initPhysics(),renderRecovery.initializeDevice()]);fontIds.forEach((id,index)=>fontLibraries.set(id,loaded[index]));library=fontLibraries.get(fontId);comLibrary=fontLibraries.get(comFontId);document.body.style.setProperty('--glyph-font',`${FONTS[fontId].family},${FONTS[fontId].fallback}`);document.body.style.setProperty('--com-glyph-font',`${FONTS[comFontId].family},${FONTS[comFontId].fallback}`);save();$('setup-fields').disabled=false;showPhase('setup');$('loading').hidden=true;}
 catch(error){console.error(error);$('loading').querySelector('p').textContent='文字データを読み込めませんでした。再試行してください。';$('retry-load').hidden=false;}
 finally{busy=false;refreshInput();}
 if(fontLibraries.size===Object.keys(FONTS).length&&!await restoreChallengeCheckpoint())recoverRanked();
}
const renderRecovery=new RenderRecovery({
 rebuild:quality=>view.rebuildRenderer(quality,bindArenaCanvas),
 isLost:()=>!view?.renderer||view.renderer.getContext().isContextLost(),
 pause:()=>{
  cameraInput?.cancel();last=null;document.documentElement.dataset.renderRecovering='true';sound.stopRopes();sound.pause();stageSelection.close(false);updateSpinDirectionButton();
  for(const id of [drag?.id,...localDrags.keys()])if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  drag=null;localDrags.clear();aimVisible=false;for(const aim of localAim)aim.visible=false;updateAim();
  $('loading').hidden=false;$('retry-load').hidden=true;
 },
 progress:quality=>{$('loading').querySelector('p').textContent=quality.shadows?'3D表示を調整して再開しています…':'軽量表示に切り替えて再開しています…';},
 resume:()=>{
  last=null;document.documentElement.dataset.renderRecovering='false';$('loading').hidden=phase!=='generating';updateSpinDirectionButton();
  if(!document.hidden&&!window.mojiBladeApp?.paused&&!scout.paused){sound.resume();if(!document.querySelector('.arena-section').hidden)canvas.focus({preventScroll:true});}
 },
 failure:()=>{
  document.documentElement.dataset.renderRecovering='false';document.documentElement.dataset.renderFailed='true';$('loading').querySelector('p').textContent='3D表示を再開できませんでした。ページを再読み込みしてください。';
  $('retry-load').textContent='再読み込み';$('retry-load').hidden=false;
 }
});
function saveChallengeCheckpoint(savedPhase=phase){
 if(!gameSession?.active||mode!=='challenge'||!battle||!challengeRound||!halloweenChallengeId)return false;
 const trial=encyclopediaTrialMode==='challenge'&&encyclopediaTrial?encyclopediaTrial:challengeRound.trial;if(!trial)return false;challengeRound.trial=trial;
 const result=battle.result,finished=Boolean(result);if(finished&&result.winner!==0&&savedPhase!=='battle'){challengeCheckpoint.clear();return false;}const wins=streak+Number(finished&&result.winner===0&&!battle.challengeCounted);
 const ranking=resumeChallengeRanking&&rankingSession?{sessionId:rankingSession.sessionId,roundId:rankingSession.roundId}:undefined;
 return challengeCheckpoint.save({state:finished?'result':'ready',interrupted:!finished&&['battle','finishing'].includes(savedPhase),run:halloweenChallengeId,trial,wins,player:challengeRound.player,enemy:challengeRound.enemy,fontBag:challengeRound.fontBag,skin:challengeRound.skin,stage:battle.stage.id,...(battle.stage.id==='fan'?{stageVersion:FAN_STAGE_VERSION}:battle.stage.id==='roulette-bombs'?{stageVersion:ROULETTE_BOMBS_VERSION,stageSeed:battle.stageSeed}:battle.stage.id==='loop-rails'?{stageVersion:LOOP_RAILS_VERSION}:battle.stage.id==='chase-rails'?{stageVersion:CHASE_RAILS_VERSION}:battle.stage.rails?{stageVersion:SPIRAL_RAILS_VERSION}:battle.stage.jumpPads?{stageVersion:JUMP_PADS_VERSION}:{}),comLaunch:{...battle.comLaunch},aim:{angle:Math.atan2(Math.sin(angle),Math.cos(angle)),power},spinDirection,started:challengeStarted,wasRanked:Boolean(rankingSession),ranking,timeLimit:45,topSize:1,...(finished?{result:{winner:result.winner,reason:result.reason},time:battle.time,poses:battle.tops.map(top=>({position:{...top.body.translation()},rotation:{...top.body.rotation()}}))}:{})});
}
async function restoreChallengeRanking(saved){
 try{
  const status=await api(`challenge/status?session=${encodeURIComponent(saved.ranking.sessionId)}`,{timeoutMs:8000,headers:{}});
  return canResumeChallengeRanking(saved,status)?status:null;
 }catch(error){
  if(!transientApiError(error))return null;
  throw error;
 }
}
async function restoreChallengeCheckpoint(){
 if(challengeRestoreAttempted||fontLibraries.size!==Object.keys(FONTS).length||!gameSession.assert())return false;challengeRestoreAttempted=true;
 const saved=checkpointAtStartup;if(!saved)return false;if(saved.state==='result'&&saved.result.winner!==0){challengeCheckpoint.clear();return false;}
 busy=true;
 try{
  if(resumeChallengeRanking&&saved.ranking){
   rankingBusy=true;
   const loading=$('loading');loading.hidden=false;loading.querySelector('p').textContent=translate('連勝ランキングに再接続中…');$('retry-load').hidden=true;refreshInput();
   try{rankingSession=await restoreChallengeRanking(saved);}
   catch{
    challengeRestoreAttempted=false;
    loading.querySelector('p').textContent=translate('ランキングに再接続できませんでした。連勝は保存されています。');
    $('retry-load').hidden=false;
    return true;
   }
   rankingBusy=false;
  }
  const playerLibrary=fontLibraries.get(saved.player.font),enemyLibrary=fontLibraries.get(saved.enemy.font);
  const player=validateCharacter(saved.player.glyph,regulation,playerLibrary.supports),enemy=validateCharacter(saved.enemy.glyph,regulation,enemyLibrary.supports),glyphs=[playerLibrary.get(player,regulation),enemyLibrary.get(enemy,regulation)];
  if(!gameSession.assert())return false;
  mode='challenge';document.body.dataset.mode=mode;streak=saved.wins;selectedPlayer=player;selectedCom=enemy;fontId=saved.player.font;library=playerLibrary;useComFont(saved.enemy.font);challengeFontBag=[...saved.fontBag];challengeStageId=saved.stage;challengeStarted=saved.started;halloweenChallengeId=saved.run;challengeSkin=skins.owns(saved.skin)?saved.skin:'';
  challengeRound={player:{...saved.player},enemy:{...saved.enemy},fontBag:[...saved.fontBag],skin:challengeSkin,trial:saved.trial};
  document.body.style.setProperty('--glyph-font',`${FONTS[fontId].family},${FONTS[fontId].fallback}`);ui.character.value=player;
  view ||=new ArenaView($('arena'),renderRecovery.quality,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});view.clearEffects();battle?.dispose();battle=new Battle(glyphs,{...saved.comLaunch},{stageId:saved.stage,timeLimit:45,topSize:1,stageSeed:saved.stageSeed});
  if(saved.state==='result'){
   battle.result={...saved.result};battle.challengeCounted=true;battle.restoredResult=true;battle.time=saved.time;battle.aftermathTime=0;
   battle.tops.forEach((top,i)=>{top.body.setTranslation(saved.poses[i].position,true);top.body.setRotation(saved.poses[i].rotation,true);top.previous=top.current=battle.readPose(top);});battle.world.propagateModifiedBodyPositionsToColliders();
  }
  view.setBattle(battle);$('player-char').textContent=player;$('com-char').textContent=enemy;$('com-char').dataset.font=comFontId;$('player-label').textContent='あなた';$('opponent-label').textContent='CPU';setGauges(glyphs[0]);angle=saved.aim.angle;power=saved.aim.power;spinDirection=saved.spinDirection;aimVisible=false;localActions=[null,null];encyclopediaTrial=null;encyclopediaTrialMode=null;last=null;matchVideo.clear();
  if(saved.state==='result'){
   renderBattleResult();matchVideo.show(()=>document.querySelector('#result .result-bottom'),resultMedia());$('result-ranking-status').textContent+='\n'+translate('連勝を再開しました。直前の動画は復元できません。');
  }else{
   showPhase('ready');$('match-settings-notice').textContent=translate(saved.interrupted?'連勝数を保持して、同じ試合の発射準備から再開しました。':'連勝の発射準備を再開しました。');$('match-settings-notice').hidden=false;
  }
  if(saved.wasRanked&&!rankingSession){$('storage-note').textContent=translate('連勝は端末内で再開しました。以前のランキング通信は再開していません。');$('storage-note').hidden=false;}
  $('loading').hidden=true;updateAim();return true;
 }catch{
  rankingSession=null;rankingBusy=false;$('loading').hidden=true;
  $('storage-note').textContent=translate('連勝の復帰データを読み込めません。図鑑や獲得済みデータは変更していません。');$('storage-note').hidden=false;return false;
 }finally{busy=false;refreshInput();updateSpinDirectionButton();}
}
function recordEncyclopediaPhase(next){
 if(!['standard','challenge','local'].includes(mode)){if(encyclopediaTrial)encyclopediaStore.abandon(encyclopediaTrial);encyclopediaTrial=null;encyclopediaTrialMode=null;return;}
 if(next==='ready'&&battle){
  if(!encyclopediaTrial||encyclopediaTrialMode!==mode||!Object.hasOwn(encyclopediaStore.pending,encyclopediaTrial)||encyclopediaStore.pending[encyclopediaTrial]?.started){
   if(encyclopediaTrial)encyclopediaStore.abandon(encyclopediaTrial);
   encyclopediaTrial=encyclopediaMatchId();encyclopediaTrialMode=mode;
  }
  encyclopediaStore.prepare({id:encyclopediaTrial,mode,player:{glyph:battle.tops[0].glyph.char,font:fontId},enemy:{glyph:battle.tops[1].glyph.char,font:comFontId}});
 }
 if(next==='battle'&&encyclopediaTrial){encyclopediaStore.start(encyclopediaTrial);halloweenProgress.start({id:encyclopediaTrial,mode,glyph:battle.tops[0].glyph.char,run:mode==='challenge'?halloweenChallengeId||'':''});}
 if(next==='finishing'&&encyclopediaTrial&&battle?.result){if(mode==='challenge')saveChallengeCheckpoint();encyclopediaStore.settle({id:encyclopediaTrial,winner:battle.result.winner});halloweenProgress.settle({id:encyclopediaTrial,winner:battle.result.winner});if(mode==='challenge'&&battle.result.winner!==0)challengeCheckpoint.clear();}
 if(mode==='challenge'&&['ready','battle'].includes(next))saveChallengeCheckpoint(next);
}
function useEncyclopediaGlyph({glyph,font}){
 if(phase!=='setup'||busy||typeof glyph!=='string'||!glyph||!Object.hasOwn(FONTS,font)||!fontLibraries.has(font))return false;
 ui.character.value=glyph;fontId=font;updateChoices();boot();window.scrollTo({top:0,behavior:reducedMotion.matches?'auto':'smooth'});return true;
}
encyclopediaUI=createEncyclopedia({availability:encyclopediaSupport,rewards:encyclopediaRewards,skins,store:encyclopediaStore,libraries:()=>fontLibraries,onSkinReceived:()=>sound.scout('recruit'),ready:()=>phase==='setup'&&!busy&&Boolean(library&&comLibrary),onClose:updateSelectionPreviews,onUse:useEncyclopediaGlyph});
if(encyclopediaError)encyclopediaUI?.saveError(encyclopediaError);
skins.subscribe(()=>{updateSelectionPreviews();syncRoomLobbySkin();});
const scout=createScoutController({newRanking:newPreviewScoutRanking,rankProgress:syncPreviewScoutRanking,
 rewards:skins,collection:encyclopediaStore,
 missionStart:trial=>halloweenProgress.start({...trial,mode:'scout'}),missionResult:result=>halloweenProgress.settle(result),

 libs:()=>fontLibraries,ready:()=>!busy&&Boolean(library&&comLibrary),stage:()=>selectedStageId,active:()=>mode==='scout',phase:()=>phase,
 enter:()=>{mode='scout';document.body.dataset.mode='scout';cancelStageDrags();},
 showPhase,restage:stage=>{const previous=battle,next=new Battle(previous.tops.map(top=>top.glyph),{...previous.comLaunch},{stageId:stage});view.setBattle(next);battle=next;previous.dispose();cancelStageDrags();angle=0;power=.8;aimVisible=false;last=null;updateAim();},hidePlayer:hidden=>{if(view?.groups[0])view.groups[0].visible=!hidden;},cancelInput:cancelStageDrags,
 media:()=>{if(scout.run?.phase!=='ended'){matchVideo.hide();return;}matchVideo.show(()=>document.querySelector('#result .result-bottom'),matchVideo.hasResult?undefined:resultMedia());},
 pause:paused=>{cameraInput?.cancel();matchVideo.pause(paused);last=null;if(mode==='scout')window.dispatchEvent(new CustomEvent('moji-scout-analytics',{detail:{action:'pause',data:paused}}));if(paused){if(view)view.shake=0;sound.reset();sound.pause();}else if(!document.hidden&&!window.mojiBladeApp?.paused&&!renderRecovery.blocked)sound.resume();},
 cue:name=>sound.scout(name),result:win=>{sound.reset();sound.result(win);},stop:()=>{if(battle)battle.running=false;cancelStageDrags();},exit:backToSetup,
 analytics:(action,data)=>window.dispatchEvent(new CustomEvent('moji-scout-analytics',{detail:{action,data}})),
 depart:async indices=>{if(!view||!battle)return;cancelStageDrags();sound.reset();showPhase('scout-departing');await view.animateTops(indices,'exit');},
 prepare:async(member,enemy,stage,appearance={player:true,enemy:true},partyBonus=0)=>{
  showPhase('scout-arriving');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const glyphs=[scoutGlyph(fontLibraries.get(member.font).get(member.glyph,regulation),member,partyBonus),scoutGlyph(fontLibraries.get(enemy.font).get(enemy.glyph,regulation),enemy)];
  view ||= new ArenaView($('arena'),renderRecovery.quality,{goldFor:collectionGoldFor,rainbowFor:collectionRainbowFor,skinFor:collectionSkinFor});
  const next=new Battle(glyphs,{...enemy.launch},{stageId:stage});view.clearEffects();battle?.dispose();battle=next;view.setBattle(battle);
  document.body.style.setProperty('--glyph-font',`${FONTS[member.font].family},${FONTS[member.font].fallback}`);
  document.body.style.setProperty('--com-glyph-font',`${FONTS[enemy.font].family},${FONTS[enemy.font].fallback}`);
  $('player-label').textContent='あなた';$('opponent-label').textContent='CPU';$('player-char').textContent=member.glyph;$('com-char').textContent=enemy.glyph;
  $('clock').textContent='00.0';$('player-spin').value=1;$('com-spin').value=1;angle=0;power=.8;aimVisible=false;last=null;cancelStageDrags();
  view.groups[0].visible=appearance.player;if(appearance.player||appearance.enemy)sound.scout('appear');const motion=view.animateTops([...(appearance.player?[0]:[]),...(appearance.enemy?[1]:[])]);view.draw(battle,1,0);await motion;
 }
});
const timeCarousel=createValueCarousel($('match-time-carousel'),{values:MATCH_TIMES,label:v=>String(v),value:matchSettings.timeLimit,onApply:value=>changeMatchSetting('timeLimit',value)});
const sizeCarousel=createValueCarousel($('top-size-carousel'),{values:TOP_SIZES,label:v=>`x${v}`,value:matchSettings.topSize,onApply:value=>changeMatchSetting('topSize',value)});
function updateMatchSettingControls(){const room=mode==='room'&&ranked?.free&&ranked.privateRoom,allowed=matchSettingsAllowed(mode)||room;const values=room?(freeMatchSession?.matchSettings||ranked.roomSettings||{timeLimit:45,topSize:1}):matchSettings;$('match-time-setting').hidden=!allowed;$('top-size-setting').hidden=!allowed;if(allowed){timeCarousel.update(values.timeLimit);sizeCarousel.update(values.topSize);const locked=room&&(ranked.roomRole!=='create'||!ranked.lobby||ranked.expired||busy||renderRecovery.blocked||freeMatchSession&&(freeMatchSession.closed||!freeMatchSession.inLobby||freeMatchSession.lobbyReady[freeMatchSession.localIndex]||freeMatchSession.lobbyStarting));for(const id of ['match-time-carousel','top-size-carousel'])for(const button of $(id).querySelectorAll('.value-track button'))button.disabled=Boolean(locked);}}
const stageSelection=createStageSelection({button:$('stage-select'),dialog:$('stage-dialog'),selectedStage:selectedStageId,onApply:changeStage,onOpen:cancelStageDrags,bestWins:(id,selectedMode)=>selectedMode==='scout'?readScoutBestsForMenu((()=>{try{return localStorage;}catch{return null;}})())[id]||0:challengeRecords[id]?.wins||0});
window.addEventListener('pagehide',save);
window.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
window.addEventListener('moji-app-lifecycle',event=>{if(event.detail.paused)save();last=null;drag=null;localDrags.clear();sound.stopRopes();if(event.detail.paused)sound.pause();else if(!renderRecovery.blocked&&!scout.paused)sound.resume();$('paused').hidden=!event.detail.paused;});
window.addEventListener('moji-app-back',()=>{if($('stage-dialog').open){stageSelection.close();return;}if(!['loading','setup','generating'].includes(phase))backToSetup();});
$('retry-load').addEventListener('click',()=>renderRecovery.failed?location.reload():boot());
retryQueuedChallengeResult();boot();requestAnimationFrame(frame);



function roomPreviewPollDelay(current, delay, hidden, now) {
  if (!current.matchId && delay === 2500 && current.previewPolling) return 10000;
  if (hidden) return Math.max(delay, 5000);
  // Keep the fast first check after a throw, then check less often until
  // the input deadline. Ready and network-retry delays pass through unchanged.
  if (current.waitDeadline && delay === 900) {
    if (!current.previewCheckedAfterThrow) {
      current.previewCheckedAfterThrow = true;
      return delay;
    }
    const remaining = current.waitDeadline - now;
    return remaining > 0 ? Math.max(900, Math.min(2200, remaining)) : delay;
  }
  return delay;
}
function subscribeRoomWatch({url, deadline, onNotice, onFallback}) {
  let socket, retry, timeout, misses = 0, stopped = false;
  const expiry = setTimeout(fallback, Math.max(0, deadline - Date.now()) + 3000);
  function stop() {
    stopped = true;
    clearTimeout(expiry);
    clearTimeout(retry);
    clearTimeout(timeout);
    if (socket && socket.readyState < 2) socket.close();
  }
  function fallback() { if (!stopped) { stop(); onFallback(); } }
  function connect() {
    if (stopped) return;
    try { socket = new WebSocket(url); }
    catch { fallback(); return; }
    const current = socket;
    timeout = setTimeout(() => { if (current.readyState === 0) current.close(); }, 5000);
    current.onopen = () => { clearTimeout(timeout); misses = 0; };
    current.onmessage = event => {
      if (stopped) return;
      let state;
      try { ({state} = JSON.parse(event.data)); } catch { return; }
      if (!['joined','expired','closed'].includes(state)) return;
      stop(); onNotice(state);
    };
    current.onclose = () => {
      clearTimeout(timeout);
      if (stopped) return;
      if (++misses > 3) { fallback(); return; }
      retry = setTimeout(connect, Math.min(8000, 800 * 2 ** (misses - 1)));
    };
  }
  connect();
  return stop;
}
function schedulePreviewRankedReconnect(current, delay, isCurrent, resend) {
  if (!current?.pendingResult || current.completed || current.resultUnavailable ||
      current.resultReconnectTimer || (current.resultReconnects ?? 0) >= 2) return;
  current.resultReconnectTimer = setTimeout(async () => {
    await current.resultPromise?.catch(() => {});
    current.resultReconnectTimer = 0;
    if (!isCurrent(current) || current.completed || current.resultUnavailable) return;
    clearTimeout(current.resultRetryTimer);
    current.resultRetryTimer = 0;
    current.resultReconnects = (current.resultReconnects ?? 0) + 1;
    if (current.resultAttempts >= 5) current.resultAttempts = 0;
    resend(current);
  }, delay);
}
function previewRankingUrl(path){return '/api/moji-blade/'+path+(path.includes('?')?'&':'?')+'season='+previewRankingSeason;}
function previewRetryJitter(){return 250+Math.floor(Math.random()*750);}
function invalidatePreviewRating(eventId){
 try{
  const cache=JSON.parse(localStorage.getItem(RANKING_CACHE_KEY)||'{}');
  delete cache['current:'+(eventId?'event':'rating')];
  localStorage.setItem(RANKING_CACHE_KEY,JSON.stringify(cache));
 }catch{}
}
window.addEventListener('online',()=>{
 schedulePreviewRankedReconnect(pendingRankedResult,previewRetryJitter(),
  current=>current===pendingRankedResult&&navigator.onLine!==false,
  current=>{void reportRankedResult(current.pendingResult.outcome,current).catch(()=>{});});
});
async function submitPreviewRankedOutcome(body,current){
 const payload=JSON.stringify(body),stop=Date.now()+125000;
 let trySocket=current?.resultSocketReady;
 for(let delay=1000;;delay=Math.min(delay*2,12000)){
  if(current?.pushedResult)return current.pushedResult;
  let result;
  try{
   if(trySocket){
    trySocket=false;
    result=await rankedMatchSocketCommand(current,'result',body,3500);
   }
   result??=current?.pushedResult;
   if(!result)result=await api('ranked/result',{method:'POST',body:payload,keepalive:true,timeoutMs:8000});
  }
  catch(error){if(current?.pushedResult)return current.pushedResult;throw error;}
  if(result.settlement!=='pending')return result;
  if(current)current.resultAcknowledged=true;
  const notice=await waitForRankedResultNotice(current,result.remainingMs);
  if(notice)return notice;
  if(Date.now()>=stop)throw Error('対戦結果を引き続き確認しています。');
  const jitter=previewRetryJitter();
  await wait(Math.min(delay+jitter,Math.max(300,Number(result.remainingMs)+100+jitter||delay)));
 }
}
function newPreviewScoutRanking(){
 const name=cleanedName();
 return name.valid?{season:previewRankingSeason,id:requestId('scout'),name:name.name}:null;
}
let scoutRankingUpload;
function syncPreviewScoutRanking(run){
 const entry=run?.ranking;
 if(entry?.season!==previewRankingSeason||typeof entry.id!=='string'||!run.started||!run.last)return;
 if(scoutRankingUpload?.id!==entry.id)scoutRankingUpload={id:entry.id,stage:run.stage,wins:0,session:null,pending:false};
 const upload=scoutRankingUpload;
 upload.wins=Math.max(upload.wins,run.wins);
 if(upload.pending)return;
 upload.pending=true;
 void (async()=>{
  try{
   upload.session??=await connectMatch('challenge/start',{mode:'scout',requestId:entry.id,name:entry.name,glyph:run.last.glyph,font:run.last.font,physicsVersion:PHYSICS_VERSION},()=>scoutRankingUpload===upload,2);
   while(scoutRankingUpload===upload&&upload.session.wins<upload.wins){
    const {sessionId,roundId,wins}=upload.session;
    for(let attempt=0;attempt<3;attempt++){
     try{
      const score=await api('challenge/win',{method:'POST',body:JSON.stringify({sessionId,roundId,expectedWins:wins+1,stageId:upload.stage}),keepalive:true,timeoutMs:8000});
      upload.session={sessionId,roundId:score.roundId,wins:score.wins};
      invalidateRankings('scout',upload.stage);break;
     }catch(error){
      if(attempt===2||!transientApiError(error))throw error;
      await wait(Math.max(error.retryAfterMs||0,2500));
      if(scoutRankingUpload!==upload)return;
     }
    }
   }
  }catch{/* The local run can continue; resume or reconnect retries the recorded wins. */}
  finally{upload.pending=false;}
 })();
}
let pendingPreviewFreeLeave;
function previewQueuePath(current,action){return (current?.kind==='free'?'free/':'ranked/')+action;}
function leavePreviewFreeMatch(current){
 const task=(async()=>{
  const ticketId=current.ticketId||(await current.freeJoinPromise)?.ticketId;
  await current.freeResultPromise;
  if(ticketId&&!current.completed)await api('free/leave',{method:'POST',body:JSON.stringify({ticketId}),keepalive:true,timeoutMs:8000});
 })().catch(()=>{}).finally(()=>{if(pendingPreviewFreeLeave===task)pendingPreviewFreeLeave=null;});
 pendingPreviewFreeLeave=task;
}
function settlePreviewFreeResult(current,outcome){
 $('result-ranking-status').textContent='レート変動なし';$('edit-character').disabled=false;
 $('replay').textContent='再戦';$('replay').disabled=!current.completed;
 if(current.completed||current.freeResultPromise)return;
 current.freeResultPromise=api('free/result',{method:'POST',body:JSON.stringify({matchId:current.matchId,requestId:requestId('free-result'),outcome}),keepalive:true,timeoutMs:8000})
  .then(()=>{current.completed=true;}).catch(()=>{}).finally(()=>{if(ranked===current&&phase==='result')$('replay').disabled=false;});
}
let roomPreviewWatch;
function stopRoomPreviewWatch(){roomPreviewWatch?.stop();roomPreviewWatch=null;}
function waitForRoomPreviewJoin(current){
 if(roomPreviewWatch?.current===current)return;
 stopRoomPreviewWatch();
 const url=new URL(previewRankingUrl('room/watch'),location.href);
 url.protocol=location.protocol==='https:'?'wss:':'ws:';
 url.searchParams.set('code',current.roomCode);
 const watch={current};roomPreviewWatch=watch;
 watch.stop=subscribeRoomWatch({url,deadline:current.deadline,
  onNotice(state){
   if(ranked!==current||roomPreviewWatch!==watch)return;
   roomPreviewWatch=null;
   if(state==='joined')void pollRanked();else void handleRankedStatus({state},current);
  },
  onFallback(){
   if(ranked!==current||roomPreviewWatch!==watch)return;
   roomPreviewWatch=null;current.previewPolling=true;void pollRanked();
  }
 });
}
rankingView='rating';
const qaSeat=new URLSearchParams(location.search).get('qa-player');
if(['A','B'].includes(qaSeat)&&!ui.name.value.trim())ui.name.value='テスト'+qaSeat;

function setMatchModeMenu(active=''){
 const menu=$('match-mode-menu');
 const previous=menu.dataset.activeMode;
 if(previous===active)return;
 menu.dataset.activeMode=active;
 for(const trigger of menu.querySelectorAll('[data-mode-trigger]')){
  const kind=trigger.dataset.modeTrigger, open=kind===active;
  trigger.setAttribute('aria-expanded',String(open));
  const label=open?'戻る':kind==='online'?'オンライン対戦':'オフライン対戦';
  trigger.setAttribute('aria-label',label);
  trigger.textContent=label;
  trigger.inert=Boolean(active&&!open);
  const section=$(trigger.getAttribute('aria-controls'));
  if(kind===previous){
   const visibleModes=section.querySelectorAll('.match-mode-grid > button:not([hidden])').length;
   section.style.setProperty('--mode-last',Math.max(0,visibleModes-1));
  }
  section.inert=!open;
 }
 if(active==='online')void loadCurrentRating();
}
const matchModeMenuKey='tsukuruum.moji-blade.home-match-mode.v1';
try{
 const previous=localStorage.getItem(matchModeMenuKey);
 if(previous==='online'||previous==='offline')setMatchModeMenu(previous);
}catch{}
$('match-mode-menu').addEventListener('click',event=>{
 const trigger=event.target.closest('[data-mode-trigger]');
 if(phase!=='setup'||busy)return;
 if(trigger){
  setMatchModeMenu(trigger.getAttribute('aria-expanded')==='true'?'':trigger.dataset.modeTrigger);
  return;
 }
 const choice=event.target.closest('.match-mode-grid>button:not(:disabled)');
 if(choice)try{localStorage.setItem(matchModeMenuKey,event.currentTarget.dataset.activeMode);}catch{}
},{capture:true});
$('match-mode-menu').addEventListener('keydown',event=>{
 const trigger=event.currentTarget.querySelector('[data-mode-trigger][aria-expanded="true"]');
 if(event.key!=='Escape'||!trigger)return;
 event.preventDefault();
 setMatchModeMenu();
 trigger.focus({preventScroll:true});
});


if (typeof document !== 'undefined') {
  setInterval(() => {
    const comSpinRow = document.getElementById('com-spin-controls') || document.querySelector('[data-com-spin]');
    if (comSpinRow) comSpinRow.style.opacity = '0.4';
  }, 1000);
}

if(typeof document!=='undefined'&&!window.__mb_ai_obs){
  window.__mb_ai_obs=true;let done=false;
  setInterval(()=>{
    const r=document.getElementById('result');
    if(!r||r.hidden||!r.offsetParent){done=false;return;}
    if(done)return;
    const t=(document.getElementById('result-title')?.textContent||'').toUpperCase();
    const row=document.getElementById('result-opponent-row');
    if(t.includes('WIN')||row?.dataset.outcome==='win'){done=true;cpuAI.recordMatchOutcome(false);}
    else if(t.includes('LOSE')||row?.dataset.outcome==='lose'){done=true;cpuAI.recordMatchOutcome(true);}
  },400);
}
