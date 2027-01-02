import {allowsWebMatchReporting} from './web-match-analytics.js?v=82c34799ba4aa7';
import {WEB_MATCH_REPORT_ENDPOINT,WEB_ANALYTICS_OPTOUT} from './web-analytics-config.js?v=5125b0c54fc3c3';
import {FAN_STAGE_VERSION} from './fan-stage.js';
import {ROULETTE_BOMBS_VERSION,newRouletteSeed,validRouletteSeed,validRouletteAimPhase} from './roulette-bombs.js';
import {LOOP_RAILS_VERSION} from './loop-rails.js';
import {CHASE_RAILS_VERSION} from './ring-rails.js';
import {JUMP_PADS_VERSION} from './jump-pads.js';
import {SPIRAL_RAILS_VERSION} from './spiral-rails.js';
// Casual 1v1 protocol. No rating, identity cookie, ranking API or remote storage.
import {MATCH_TIMES,TOP_SIZES} from './match-settings.js';
import {trackFeature} from './feature-telemetry.js';
import {STAGES} from './stages.js';
import {skinById} from './skin-catalog.js';
export const FREE_PROTOCOL='moji-free-10';
const STAGE_IDS=new Set(STAGES.map(stage=>stage.id));
const CLOSE_CODES=new Set(['connection_closed','user_leave','app_background','page_hidden','peer_left','invalid_message','ticket_timeout','ticket_failed','result_timeout','ad_ack_timeout','preparation_timeout','rematch_timeout','preparation_failed']);
const FONT_IDS=new Set(['gothic','mincho','pop','brush']);
export function validFreePlayer(p,version,appVersion=''){
 return p&&(!appVersion||p.appVersion===appVersion)&&p.protocol===FREE_PROTOCOL&&p.physicsVersion===version&&p.stageId==='standard'&&FONT_IDS.has(p.font)&&
  typeof p.glyph==='string'&&[...p.glyph.normalize('NFC')].length===1&&typeof p.name==='string'&&p.name.length<=32&&
  (p.skinId===undefined||typeof p.skinId==='string'&&Boolean(skinById(p.skinId)));
}
export class FreeMatchSession{
 constructor(conn,{physicsVersion,roomCode='',appVersion='',now=Date.now,randomGlyph=()=>null,randomStageSeed=newRouletteSeed,readStageAimPhase=()=>0,localSpinDirection=()=>1,prepareTicket=async()=>true,abortTicket=()=>{},startTicket=()=>{},onClose=()=>{},onResult=()=>{},onComplete=()=>{},onAdState=()=>{},onLobby=()=>{},onStart=()=>{},validateSettings=()=>true}){
  this.validateSettings=validateSettings;this.matchSettings={timeLimit:45,topSize:1};this.settingsError='';this.localSpinDirection=localSpinDirection;this.prepareTicket=prepareTicket;this.abortTicket=abortTicket;this.startTicket=startTicket;
  this.conn=conn;this.randomGlyph=randomGlyph;this.randomStageSeed=randomStageSeed;this.readStageAimPhase=readStageAimPhase;this.version=physicsVersion;this.appVersion=roomCode?appVersion:'';this.now=now;this.onClose=onClose;this.onResult=onResult;this.onComplete=onComplete;this.onAdState=onAdState;this.onLobby=onLobby;this.onStart=onStart;this.roomCode=roomCode;this.lobbySerial=0;this.stageId='standard';this.privateRoom=Boolean(roomCode);this.closed=false;this.interrupted=false;
  if(conn.members.length!==2||conn.peers.size!==1)throw new Error('対戦相手が接続していません。');
  this.players=[conn.members.find(m=>m.pid===conn.host),conn.members.find(m=>m.pid!==conn.host)];
  if(this.players.some(m=>!validFreePlayer(m?.attrs,physicsVersion,this.appVersion)))throw new Error('ゲームのバージョンか対戦データが一致しません。');
  if(roomCode){
   if(!/^\d{6}$/.test(roomCode)||this.players.some(m=>m.attrs.roomCode!==roomCode)||this.players[0].attrs.roomRole!=='create'||this.players[1].attrs.roomRole!=='join')throw new Error('ルームの対戦相手を確認できませんでした。');
  }else if(this.players.some(m=>m.attrs.roomCode||m.attrs.roomRole))throw new Error('対戦ルームが一致しません。');
  this.supportsFanStage=this.players.every(m=>m.attrs.fanStageVersion===FAN_STAGE_VERSION);this.supportsRouletteBombs=this.players.every(m=>m.attrs.rouletteBombsVersion===ROULETTE_BOMBS_VERSION);this.supportsLoopRails=this.players.every(m=>m.attrs.loopRailsVersion===LOOP_RAILS_VERSION);this.supportsChaseRails=this.players.every(m=>m.attrs.chaseRailsVersion===CHASE_RAILS_VERSION);this.supportsJumpPads=this.players.every(m=>m.attrs.jumpPadsVersion===JUMP_PADS_VERSION);this.supportsSpiralRails=this.players.every(m=>m.attrs.spiralRailsVersion===SPIRAL_RAILS_VERSION);this.supportsFiniteRopes=this.players.every(m=>m.attrs.finiteRopes===true);this.supportsSettings=this.privateRoom&&this.players.every(m=>m.attrs.roomSettingsVersion===1);this.localIndex=conn.isHost?0:1;this.peer=this.players[1-this.localIndex].pid;
  this.searchId=/^s_[a-f0-9]{32}$/.test(conn.searchId||'')?conn.searchId:undefined;this.attemptId=null;this.attemptDone=true;
  this.telemetryNonce=null;try{if(conn.isHost)this.telemetryNonce=globalThis.crypto?.randomUUID?.().replaceAll('-','')||null;}catch{}this.key=this.players.map(m=>m.pid).join(':');this.nextRound(1);
  conn.onmessage=(pid,data)=>{if(pid!==this.peer||this.closed)return;try{if(typeof data!=='string'||data.length>4096)throw new Error('Invalid message');this.receive(JSON.parse(data));}catch{this.close('対戦データを確認できませんでした。','invalid_message');}};
  conn.onclose=(_,reason)=>{if(!this.privateRoom&&this.resultState==='confirmed')this.complete();else this.close(reason||'相手との接続が切れました。','connection_closed');};
 }
 nextRound(round){
  clearTimeout(this.actionTimer);clearTimeout(this.resultTimer);clearTimeout(this.rematchTimer);this.rematchTimer=null;this.round=round;this.stageSeed=null;this.stageAimPhase=null;this.matchId='free:'+this.key+':'+round;
  this.ticketReady=[false,false];this.ticketPreparing=false;this.ticketStarted=false;this.ticketPromise=null;this.ticketResolve=null;this.ticketReject=null;clearTimeout(this.ticketTimer);
  this.ready=[false,false];this.actions=[null,null];this.results=[null,null];this.peerReportsMatch=false;this.rematches=[false,false];this.actionDeadline=0;this.prepareDeadline=this.now()+60000;this.resultState='pending';this.peerConfirmed=false;this.adStates=['pending','pending'];this.selectionEditing=[false,false];this.inLobby=this.privateRoom&&round===1;this.lobbyReady=[false,false];this.selectionRevisions=[0,0];this.lobbyDrafts=[null,null];this.lobbyStarting=null;this.lobbySelections=null;this.lobbyLastOffer=0;clearTimeout(this.adTimer);
  if(this.attemptDone)this.beginAttempt();
  this.preparation(this.inLobby?'lobby':'preparing');
  if(this.rematchResolve){this.rematchResolve(this.status());this.rematchResolve=null;this.rematchReject=null;clearTimeout(this.rematchTimer);}
 }
 send(type,data={}){if(this.closed)throw new Error('接続が終了しています。');this.conn.broadcast(JSON.stringify({v:FREE_PROTOCOL,round:this.round,type,...(this.telemetryNonce?{telemetryNonce:this.telemetryNonce}:{}),...data}));}
 receive(m){
  if(!m||m.v!==FREE_PROTOCOL||m.round!==this.round||typeof m.type!=='string')return;
  if(!this.conn.isHost&&/^[a-f0-9]{32}$/.test(m.telemetryNonce||'')&&!this.telemetryNonce)this.telemetryNonce=m.telemetryNonce;
  const side=1-this.localIndex;
  if(this.privateRoom&&m.type.startsWith('lobby-')){this.receiveLobby(m,side);return;}
  if(m.type==='ready'&&!this.inLobby&&(!this.privateRoom||this.sameSettings(m.settings))){this.ready[side]=true;this.beginIfReady();}
  else if(m.type==='begin'&&!this.inLobby&&(!this.privateRoom||this.sameSettings(m.settings))&&!this.conn.isHost&&this.ready.every(Boolean)&&!this.actionDeadline){if(this.stageId==='roulette-bombs'){if(!validRouletteSeed(m.stageSeed))throw Error('爆弾ステージのseedを確認できませんでした。');this.stageSeed=m.stageSeed;}this.beginInput();}
  else if(m.type==='action'){
   if(!this.actionDeadline||this.actions[side])return;
   this.actions[side]=this.validateAction(m.action);
  }else if(m.type==='stage-phase'&&this.stageId==='roulette-bombs'){if(this.conn.isHost||!validRouletteAimPhase(m.stageAimPhase)||!this.actionDeadline)throw Error('Invalid cannon phase');if(this.stageAimPhase!==null&&this.stageAimPhase!==m.stageAimPhase)throw Error('Changed cannon phase');this.stageAimPhase=m.stageAimPhase;this.tryTicketStart();
  }else if(m.type==='ticket-ready'){
   this.ticketReady[side]=true;this.tryTicketStart();
  }else if(m.type==='result'){
   if(this.results[side]||!this.actions.every(Boolean))return;
   this.results[side]=this.validateResult(m.result);this.peerReportsMatch=m.reportMatch===true;this.compareResult();
  }else if(m.type==='result-confirmed'&&!this.privateRoom){
   this.peerConfirmed=true;this.completeIfConfirmed();
  }else if(m.type==='ad-status'&&this.privateRoom&&typeof m.showing==='boolean'){
   this.adStates[side]=m.showing?'showing':'ready';this.send('ad-status-ack',{showing:m.showing});this.updateAdState();
  }else if(m.type==='ad-status-ack'&&this.privateRoom&&m.showing===true){
   this.adResolve?.();this.adResolve=null;clearTimeout(this.adAckTimer);
  }else if(m.type==='selection-editing'&&this.privateRoom&&this.resultState==='confirmed'&&typeof m.editing==='boolean'){
   this.selectionEditing[side]=m.editing;this.updateAdState();
  }else if(m.type==='selection'&&this.privateRoom&&(this.inLobby||this.resultState==='confirmed')&&!this.rematches[side]){
   if(m.revision!==this.selectionRevisions[side]+1)throw new Error('対戦文字のデータを確認できませんでした。');
   this.applySelection(side,m.selection);this.selectionRevisions[side]=m.revision;if(this.inLobby)this.resetLobbyReady(true);
  }else if(m.type==='rematch'&&this.privateRoom&&!this.inLobby){
   if(this.attemptDone)this.beginAttempt();this.preparation('rematch');this.rematches[side]=true;this.tryRematch();
  }else if(m.type==='leave')this.close('相手が対戦を終了しました。','peer_left');
 }
 validateAction(a){
  if(!a||!Number.isInteger(a.angleQ)||Math.abs(a.angleQ)>31416||!Number.isInteger(a.powerQ)||a.powerQ<0||a.powerQ>1000||![1,-1].includes(a.spinDirection))throw new Error('Invalid action');
  return {angleQ:a.angleQ,powerQ:a.powerQ,spinDirection:a.spinDirection};
 }
 markReady(){this.preparation('preparing');if(this.inLobby)throw new Error('ロビーで準備完了を押してください。');this.ready[this.localIndex]=true;this.send('ready',this.settingsPayload());this.beginIfReady();return this.status();}
 beginIfReady(){if(this.conn.isHost&&this.ready.every(Boolean)&&!this.actionDeadline){if(this.stageId==='roulette-bombs'){const seed=this.randomStageSeed();if(!validRouletteSeed(seed))throw Error('Invalid roulette seed');this.stageSeed=seed;}this.send('begin',{...this.settingsPayload(),...(this.stageId==='roulette-bombs'?{stageSeed:this.stageSeed}:{})});this.beginInput();}}
 beginInput(){
  this.preparation('aim');this.actionDeadline=this.now()+15000;
  this.actionTimer=setTimeout(()=>{if(!this.closed&&!this.actions[this.localIndex])this.submitAction({angleQ:0,powerQ:0,spinDirection:this.localSpinDirection()===-1?-1:1});},15000);
 }
 submitAction(action){
  if(!this.actionDeadline)throw new Error('発射準備を待ってください。');
  if(!this.actions[this.localIndex]){this.actions[this.localIndex]=this.validateAction(action);this.send('action',{action:this.actions[this.localIndex]});clearTimeout(this.actionTimer);}
  return this.status();
 }
 authorizeStart(){
  if(this.closed||!this.actions.every(Boolean))return Promise.reject(new Error('対戦を開始できません。'));
  if(this.ticketPromise)return this.ticketPromise;
  this.preparation(this.privateRoom?'start_check':'ticket_check');const id=this.matchId,context=this.telemetryContext();
  this.ticketPromise=new Promise((resolve,reject)=>{this.ticketResolve=resolve;this.ticketReject=reject;});
  this.ticketTimer=setTimeout(()=>this.close('相手のチケットを確認できませんでした。','ticket_timeout'),30000);
  this.ticketPreparing=true;
  // Private rooms are free. Keep the bilateral start barrier for both hosts,
  // but never request a native wallet operation for a room battle.
  const needsTicket=!this.privateRoom;
  Promise.resolve().then(()=>needsTicket?this.prepareTicket(id,context):true).then(ok=>{
   if(this.closed||this.matchId!==id){if(needsTicket)this.abortTicket(id,context);return;}
   if(ok!==true)throw Error('チケットを確認できませんでした。');
   this.ticketReady[this.localIndex]=true;this.send('ticket-ready');this.tryTicketStart();
  }).catch(error=>{if(!this.closed)this.close(error.message||'チケットを確認できませんでした。','ticket_failed');});
  return this.ticketPromise;
 }
 tryTicketStart(){if(this.ticketResolve&&this.ticketReady.every(Boolean)){if(this.stageId==='roulette-bombs'&&!validRouletteAimPhase(this.stageAimPhase)){if(!this.conn.isHost)return;const phase=this.readStageAimPhase();if(!validRouletteAimPhase(phase))throw Error('Invalid cannon phase');this.stageAimPhase=phase;this.send('stage-phase',{stageAimPhase:phase});}clearTimeout(this.ticketTimer);this.ticketResolve(true);this.ticketResolve=null;this.ticketReject=null;}}
 markBattleStarted(){
  if(this.closed||!this.ticketReady.every(Boolean))throw Error('対戦の開始確認が完了していません。');
  if(this.ticketStarted)return;
  this.ticketStarted=true;
  if(!this.privateRoom)this.startTicket(this.matchId,this.telemetryContext());
 }
 markTelemetryLaunched(){this.preparation('launch','launched');}
 validateResult(r){if(!r||![0,1,null].includes(r.winner)||typeof r.hash!=='string'||!/^[a-f0-9]{8}$/.test(r.hash))throw new Error('Invalid result');return {winner:r.winner,hash:r.hash};}
 finish(result){clearTimeout(this.resultTimer);this.resultTimer=setTimeout(()=>this.close('相手の結果を確認できませんでした。','result_timeout'),120000);this.results[this.localIndex]=this.validateResult(result);this.send('result',{result:this.results[this.localIndex],...(allowsWebMatchReporting(globalThis,WEB_MATCH_REPORT_ENDPOINT,WEB_ANALYTICS_OPTOUT)?{reportMatch:true}:{})});this.compareResult();}
 compareResult(){
  if(this.resultState!=='pending'||!this.results.every(Boolean))return;
  clearTimeout(this.resultTimer);const [a,b]=this.results;this.resultState=a.winner===b.winner&&a.hash===b.hash?'confirmed':'mismatch';const confirmed=this.resultState==='confirmed';
  const peer=confirmed&&this.peerReportsMatch?this.players[1-this.localIndex].attrs:null;
  this.reportWebEnd({result:this.resultState,...(confirmed?{placement:a.winner===null?'draw':a.winner===this.localIndex?'win':'lose'} : {}),
   ...(peer?{peerPlay:{glyph:peer.glyph,font:peer.font}}:{})});this.onResult(this.resultState);
  if(this.resultState==='mismatch'&&this.rematchReject){this.rematchReject(new Error('対戦結果が一致しません。文字選びへ戻ってください。'));this.rematchReject=null;this.rematchResolve=null;clearTimeout(this.rematchTimer);}
  // Wait until the peer has our result before releasing the ordered UDP link.
  if(!this.privateRoom&&this.resultState==='confirmed'){this.send('result-confirmed');this.completeIfConfirmed();}
  else this.tryRematch();
 }
 get waitingForSelection(){return this.privateRoom&&this.selectionEditing.some(Boolean);}
 get waitingForAd(){return this.privateRoom&&this.adStates.some(state=>state!=='ready');}
 async setAdState(showing){
  if(!this.privateRoom||this.closed)return;
  this.adStates[this.localIndex]=showing?'showing':'ready';
  let ready;
  if(showing){ready=new Promise((resolve,reject)=>{this.adResolve=resolve;this.adReject=reject;});this.adAckTimer=setTimeout(()=>this.close('広告待機を相手に確認できませんでした。','ad_ack_timeout'),10000);}
  this.send('ad-status',{showing});this.updateAdState();return ready;
 }
 updateAdState(){
  this.conn.pauseReliability?.(this.adStates.includes('showing'));
  clearTimeout(this.adTimer);
  if(this.waitingForAd||this.waitingForSelection){clearTimeout(this.rematchTimer);this.rematchTimer=null;this.adTimer=setTimeout(()=>this.close('相手の準備が確認できませんでした。','preparation_timeout'),180000);}
  else if(this.rematches[this.localIndex])this.startRematchTimer();
  this.onAdState();if(this.inLobby)this.onLobby();this.tryRematch();
 }
 startRematchTimer(){if(!this.rematchTimer)this.rematchTimer=setTimeout(()=>this.close('再戦の準備が確認できませんでした。','rematch_timeout'),30000);}
 completeIfConfirmed(){if(this.resultState==='confirmed'&&this.peerConfirmed)this.complete();}
 complete(){if(this.closed)return;this.close();this.onComplete();}
 setSelectionEditing(editing){
  if(!this.privateRoom||this.closed||this.resultState!=='confirmed'||editing&&this.rematches[this.localIndex])return;
  editing=Boolean(editing);if(this.selectionEditing[this.localIndex]===editing)return;
  this.selectionEditing[this.localIndex]=editing;this.send('selection-editing',{editing});this.updateAdState();
 }
 applySelection(side,selection){
  if(!selection||typeof selection.glyph!=='string'||typeof selection.font!=='string')throw new Error('対戦文字のデータを確認できませんでした。');
  const attrs={...this.players[side].attrs,glyph:selection.glyph.normalize('NFC'),font:selection.font};
  if(!validFreePlayer(attrs,this.version,this.appVersion))throw new Error('対戦文字のデータを確認できませんでした。');
  this.settingsError='';this.players[side]={...this.players[side],attrs};this.lobbyDrafts[side]=null;
 }
 changeSelection(selection){
  if(!this.privateRoom||this.closed||(!this.inLobby&&this.resultState!=='confirmed')||this.rematches[this.localIndex]||this.lobbyStarting||this.inLobby&&this.lobbyReady[this.localIndex])throw new Error('対戦結果の確認後に変更してください。');
  const wasRandom=Boolean(this.lobbyDrafts[this.localIndex]),old=this.players[this.localIndex].attrs;this.applySelection(this.localIndex,selection);
  const {glyph,font}=this.players[this.localIndex].attrs;if(!wasRandom&&old.glyph===glyph&&old.font===font)return;
  const revision=++this.selectionRevisions[this.localIndex];this.send('selection',{selection:{glyph,font},revision});if(this.inLobby)this.resetLobbyReady();
 }
 changeSkin(skinId){
  if(!this.privateRoom||!this.inLobby||this.closed||this.lobbyStarting||this.lobbyReady[this.localIndex])throw Error('準備を解除してスキンを変更してください。');
  if(!skinById(skinId))throw Error('スキンを確認できませんでした。');
  if(this.players[this.localIndex].attrs.skinId===skinId)return;
  this.players[this.localIndex].attrs={...this.players[this.localIndex].attrs,skinId};
  this.send('lobby-skin',{skinId,revision:++this.selectionRevisions[this.localIndex]});this.resetLobbyReady();
 }
 customSettings(){return this.matchSettings.timeLimit!==45||this.matchSettings.topSize!==1;}
 settingsPayload(){return this.privateRoom&&this.supportsSettings?{settings:{...this.matchSettings}}:{};}
 sameSettings(value){
  if(value===undefined)return !this.customSettings()&&!this.supportsSettings;
  return value&&typeof value==='object'&&MATCH_TIMES.includes(value.timeLimit)&&TOP_SIZES.includes(value.topSize)&&value.timeLimit===this.matchSettings.timeLimit&&value.topSize===this.matchSettings.topSize;
 }
 validatePlacement(selections,settings=this.matchSettings,stage=this.stageId){return this.validateSettings(selections,settings,stage)!==false;}
 changeSettings(settings){
  if(!this.privateRoom||!this.conn.isHost||!this.inLobby||this.closed||this.lobbyStarting||this.lobbyReady[this.localIndex])throw Error('設定はホストがロビーで変更できます。');
  if(!settings||!MATCH_TIMES.includes(settings.timeLimit)||!TOP_SIZES.includes(settings.topSize))throw Error('ゲーム設定を確認できませんでした。');
  if(!this.supportsSettings&&(settings.timeLimit!==45||settings.topSize!==1))throw Error('相手のバージョンはゲーム設定の変更に対応していません。');
  if(settings.topSize===.75&&!this.supportsFiniteRopes)throw Error('相手のバージョンはx0.75に対応していません。');
  if(this.sameSettings(settings))return;
  if(this.lobbyDrafts.every(d=>!d)&&!this.validatePlacement(this.players.map(p=>p.attrs),settings))throw Error('この文字とステージでは、この大きさを配置できません。');
  this.matchSettings={timeLimit:settings.timeLimit,topSize:settings.topSize};this.settingsError='';this.send('lobby-settings',{...this.settingsPayload(),revision:++this.selectionRevisions[0]});this.resetLobbyReady();
 }
 changeStage(stageId){
  if(!this.privateRoom||!this.conn.isHost||!this.inLobby||this.closed||this.lobbyStarting||this.lobbyReady[this.localIndex])throw new Error('ステージはホストがロビーで変更できます。');
  if(!STAGE_IDS.has(stageId))throw new Error('ステージを確認できませんでした。');
  if(stageId==='roulette-bombs'&&!this.supportsRouletteBombs)throw Error('爆弾は、両方が対応バージョンの場合に選択できます。');
  if(stageId==='loop-rails'&&!this.supportsLoopRails)throw Error('ループレールは、両方が対応バージョンの場合に選択できます。');
  if(stageId==='chase-rails'&&!this.supportsChaseRails)throw Error('リングレールは、両方が対応バージョンの場合に選択できます。');
  if(stageId==='fan'&&!this.supportsFanStage)throw Error('扇風機は、両方が対応バージョンの場合に選択できます。');
  if(stageId==='jump-pads'&&!this.supportsJumpPads)throw Error('ジャンプ台は、両方が対応バージョンの場合に選択できます。');
  if(stageId==='spiral-rails'&&!this.supportsSpiralRails)throw Error('加速レールは、両方が対応バージョンの場合に選択できます。');
  if(this.stageId===stageId)return;
  if(this.customSettings()&&this.lobbyDrafts.every(d=>!d)&&!this.validatePlacement(this.players.map(p=>p.attrs),this.matchSettings,stageId))throw Error('この文字とステージでは、この大きさを配置できません。');
  this.settingsError='';this.stageId=stageId;this.send('lobby-stage',{stageId,revision:++this.selectionRevisions[0]});this.resetLobbyReady();
 }
 setLobbyRandom(font){
  if(!this.inLobby||this.closed||this.lobbyStarting||this.lobbyReady[this.localIndex])throw new Error('選択を変更できません。');
  if(!FONT_IDS.has(font))throw new Error('書体を確認できませんでした。');
  if(this.lobbyDrafts[this.localIndex]?.font===font)return;
  this.lobbyDrafts[this.localIndex]={random:true,font};
  this.send('lobby-draft',{font,random:true,revision:++this.selectionRevisions[this.localIndex]});this.resetLobbyReady();
 }
 requestRematch(){
  if(!this.privateRoom)return Promise.reject(new Error('フリーマッチは1戦で終了します。'));
  if(this.closed)return Promise.reject(new Error('接続が終了しています。'));
  if(this.resultState==='mismatch')return Promise.reject(new Error('対戦結果が一致しません。'));
  if(this.inLobby)return Promise.reject(new Error('ロビーで準備完了を押してください。'));
  if(this.rematchPromise)return this.rematchPromise;
  if(this.attemptDone)this.beginAttempt();this.preparation('rematch');
  this.rematchPromise=new Promise((resolve,reject)=>{this.rematchResolve=resolve;this.rematchReject=reject;});
  const promise=this.rematchPromise;
  if(!this.waitingForAd&&!this.waitingForSelection)this.startRematchTimer();
  this.rematches[this.localIndex]=true;this.send('rematch');this.tryRematch();return promise;
 }
 tryRematch(){if(this.privateRoom&&!this.inLobby&&!this.waitingForAd&&!this.waitingForSelection&&this.resultState==='confirmed'&&this.rematches.every(Boolean)){if(!this.validatePlacement(this.players.map(p=>p.attrs))){this.settingsError='この文字とステージでは、この大きさを配置できません。';this.openLobby();return;}this.rematchPromise=null;this.nextRound(this.round+1);}}
 openLobby(){
  if(!this.privateRoom||this.closed)throw new Error('接続が終了しています。');
  if(this.inLobby)return;
  if(this.resultState!=='confirmed')throw new Error('相手の結果を確認中…');
  this.send('lobby-return');this.enterLobby();
 }
 enterLobby(){
  if(this.inLobby)return;
  if(this.attemptDone)this.beginAttempt();this.preparation('lobby');
  this.inLobby=true;this.lobbyDrafts=[null,null];this.lobbyReady=[false,false];this.lobbyStarting=null;this.lobbySelections=null;this.selectionEditing=[false,false];this.rematches=[false,false];
  clearTimeout(this.rematchTimer);this.rematchTimer=null;clearTimeout(this.adTimer);
  this.rematchReject?.(Object.assign(new Error('ロビーに戻りました。'),{code:'LOBBY_RETURN'}));
  this.rematchPromise=null;this.rematchResolve=null;this.rematchReject=null;this.onLobby();
 }
 sameSelections(revisions){return Array.isArray(revisions)&&revisions.length===2&&revisions.every((v,i)=>Number.isSafeInteger(v)&&v===this.selectionRevisions[i]);}
 sendLobbyReady(ready){this.send('lobby-ready',{...this.settingsPayload(),ready,revisions:[...this.selectionRevisions]});}
 resetLobbyReady(preserveLocal=false){
  // The other player can still pick their own letter or skin. Confirm the
  // new revision without asking the player to confirm their own choice again.
  const localReady=preserveLocal&&!this.lobbyStarting&&this.lobbyReady[this.localIndex];
  this.lobbyReady=[false,false];this.lobbyReady[this.localIndex]=localReady;
  this.lobbyStarting=null;this.lobbySelections=null;
  if(localReady)this.sendLobbyReady(true);
  this.onLobby();
 }
 setLobbyReady(value){
  if(!this.inLobby||this.closed||this.lobbyStarting)return;
  if(value&&this.adStates.includes('showing'))return;
  this.lobbyReady[this.localIndex]=Boolean(value);this.sendLobbyReady(Boolean(value));this.onLobby();this.offerLobbyStart();
 }
 offerLobbyStart(){
  if(!this.conn.isHost||!this.inLobby||this.lobbyStarting||this.adStates.includes('showing')||!this.lobbyReady.every(Boolean))return;
  try{
   this.lobbySelections=this.players.map((m,i)=>{const draft=this.lobbyDrafts[i],font=draft?.font||m.attrs.font;return {glyph:draft?this.randomGlyph(font):m.attrs.glyph,font};});
   if(!this.validLobbySelections(this.lobbySelections))throw new Error();
  }catch{this.close('対戦するランダム文字を確定できませんでした。','preparation_failed');return;}
  this.lobbyStarting=++this.lobbySerial;
  if(!this.validatePlacement(this.lobbySelections)){this.settingsError='この文字とステージでは、この大きさを配置できません。';this.send('lobby-settings-error');this.resetLobbyReady();return;}
  this.send('lobby-offer',{...this.settingsPayload(),attempt:this.lobbyStarting,revisions:[...this.selectionRevisions],selections:this.lobbySelections});this.onLobby();
 }
 receiveLobby(m,side){
  if(m.type==='lobby-return'){if(this.resultState==='confirmed')this.enterLobby();return;}
  if(!this.inLobby)return;
  const validAttempt=Number.isSafeInteger(m.attempt)&&m.attempt>0;
  if(m.type==='lobby-skin'){
   if(!skinById(m.skinId)||m.revision!==this.selectionRevisions[side]+1||this.lobbyReady[side]||this.lobbyStarting)throw Error('スキンを確認できませんでした。');
   this.players[side].attrs={...this.players[side].attrs,skinId:m.skinId};this.selectionRevisions[side]=m.revision;this.resetLobbyReady(true);
  }else if(m.type==='lobby-settings'){
   if(side!==0||!this.supportsSettings||!m.settings||!MATCH_TIMES.includes(m.settings.timeLimit)||!TOP_SIZES.includes(m.settings.topSize)||m.revision!==this.selectionRevisions[0]+1)throw Error('ゲーム設定を確認できませんでした。');
   // A peer's simultaneous selection can be newer than the host saw. Accept
   // validated settings, clear readiness, and check placement on agreed offers.
   this.matchSettings={timeLimit:m.settings.timeLimit,topSize:m.settings.topSize};this.selectionRevisions[0]=m.revision;this.settingsError='';this.resetLobbyReady();
  }else if(m.type==='lobby-settings-error'){if(side!==0)throw Error('Invalid settings sender');this.settingsError='この文字とステージでは、この大きさを配置できません。';this.resetLobbyReady();
  }else if(m.type==='lobby-stage'){
   if(side!==0||!STAGE_IDS.has(m.stageId)||m.stageId==='roulette-bombs'&&!this.supportsRouletteBombs||m.stageId==='loop-rails'&&!this.supportsLoopRails||m.stageId==='chase-rails'&&!this.supportsChaseRails||m.stageId==='jump-pads'&&!this.supportsJumpPads||m.stageId==='fan'&&!this.supportsFanStage||m.stageId==='spiral-rails'&&!this.supportsSpiralRails||m.revision!==this.selectionRevisions[0]+1)throw new Error('ステージのデータを確認できませんでした。');
   this.settingsError='';this.stageId=m.stageId;this.selectionRevisions[0]=m.revision;this.resetLobbyReady();
  }else if(m.type==='lobby-draft'){
   if(m.random!==true||!FONT_IDS.has(m.font)||m.revision!==this.selectionRevisions[side]+1)throw new Error('対戦文字のデータを確認できませんでした。');
   this.lobbyDrafts[side]={random:true,font:m.font};this.selectionRevisions[side]=m.revision;this.resetLobbyReady(true);
  }else if(m.type==='lobby-ready'&&typeof m.ready==='boolean'&&this.sameSelections(m.revisions)&&this.sameSettings(m.settings)){
   this.lobbyReady[side]=m.ready;
   if(!m.ready&&this.lobbyStarting){if(this.conn.isHost)this.send('lobby-cancel',{attempt:this.lobbyStarting});this.resetLobbyReady();}
   else {this.onLobby();this.offerLobbyStart();}
  }else if(m.type==='lobby-offer'&&!this.conn.isHost&&validAttempt){
   this.lobbyLastOffer=m.attempt;
   if(this.lobbyReady.every(Boolean)&&this.sameSelections(m.revisions)&&this.sameSettings(m.settings)){
    if(!this.validLobbySelections(m.selections))throw new Error('対戦文字のデータを確認できませんでした。');
    if(!this.validatePlacement(m.selections)){this.send('lobby-reject',{attempt:m.attempt});this.settingsError='この文字とステージでは、この大きさを配置できません。';this.resetLobbyReady();return;}
    this.lobbySelections=m.selections.map(s=>({glyph:s.glyph,font:s.font}));this.lobbyStarting=m.attempt;this.send('lobby-accept',{...this.settingsPayload(),attempt:m.attempt,revisions:[...this.selectionRevisions]});this.onLobby();
   }else {this.send('lobby-reject',{attempt:m.attempt});this.resetLobbyReady();}
  }else if(m.type==='lobby-accept'&&this.conn.isHost&&this.lobbyStarting&&m.attempt===this.lobbyStarting&&this.lobbyReady.every(Boolean)&&this.sameSelections(m.revisions)&&this.sameSettings(m.settings)){
   this.send('lobby-commit',{...this.settingsPayload(),revisions:[...this.selectionRevisions],attempt:m.attempt});this.commitLobbyStart();
  }else if(m.type==='lobby-commit'&&!this.conn.isHost&&this.lobbyStarting&&m.attempt===this.lobbyStarting&&(!this.supportsSettings&&m.revisions===undefined||this.sameSelections(m.revisions))&&this.sameSettings(m.settings)){this.commitLobbyStart();
  }else if(m.type==='lobby-reject'&&this.conn.isHost&&this.lobbyStarting&&m.attempt===this.lobbyStarting){
   this.send('lobby-cancel',{attempt:m.attempt});this.resetLobbyReady();
  }else if(m.type==='lobby-cancel'&&!this.conn.isHost&&validAttempt&&m.attempt===this.lobbyLastOffer)this.resetLobbyReady();
 }
 validLobbySelections(selections){
  return Array.isArray(selections)&&selections.length===2&&selections.every((selection,i)=>{
   const attrs=this.players[i].attrs,draft=this.lobbyDrafts[i];
   return selection&&(selection.skinId===undefined||selection.skinId===attrs.skinId)&&selection.font===(draft?.font||attrs.font)&&validFreePlayer({...attrs,...selection},this.version)&&
    (Boolean(draft)||selection.glyph===attrs.glyph);
  });
 }
 commitLobbyStart(){
  if(!this.validLobbySelections(this.lobbySelections))throw new Error('対戦文字のデータを確認できませんでした。');
  this.lobbySelections.forEach((selection,i)=>this.applySelection(i,selection));
  if(this.resultState==='confirmed')this.nextRound(this.round+1);
  this.inLobby=false;this.lobbyStarting=null;this.lobbySelections=null;this.prepareDeadline=this.now()+60000;this.onStart(this.status());
 }
 beginAttempt(){
  this.attemptDone=false;this.preparationRound=this.resultState==='confirmed'?this.round+1:this.round;this.attemptAt=this.now();this.preparationStages=new Set();try{this.attemptId='a_'+globalThis.crypto.randomUUID().replaceAll('-','');}catch{this.attemptId=undefined;}
  this.preparation('connected','start');
 }
 preparation(stage,outcome='progress',errorCode){
  if(this.attemptDone||outcome==='progress'&&this.preparationStages.has(stage))return;
  const context=this.telemetryContext();if(this.preparationRound!==this.round)delete context.match_correlation_id;this.preparationStage=stage;this.preparationStages.add(stage);if(!['start','progress'].includes(outcome))this.attemptDone=true;
  trackFeature('matchmaking',{...context,mode:this.privateRoom?'room':'free',action:outcome==='start'?'preparation_start':outcome==='progress'?'preparation_progress':'preparation_end',search_stage:stage,wait_ms:Math.max(0,this.now()-this.attemptAt),...(!['start','progress'].includes(outcome)?{status:outcome}:{}),...(errorCode?{error_code:errorCode}:{})});
 }
 telemetryContext(){return {...(this.privateRoom?{time_limit_s:this.matchSettings.timeLimit,top_size:this.matchSettings.topSize}:{}),...(this.attemptId?{attempt_id:this.attemptId}:{}),...(this.searchId?{search_id:this.searchId}:{}),...(this.privateRoom?{room_role:this.conn.isHost?'create':'join'}:{}),...(this.telemetryNonce?{match_correlation_id:'m_'+this.telemetryNonce+'_'+this.round}:{}),local_side:this.localIndex===0?'p1':'p2'};}
 status(){
  return {finiteRopes:this.supportsFiniteRopes,state:this.closed?'closed':this.inLobby?'lobby':this.actions.every(Boolean)?'playing':'aim',matchId:this.matchId,roomCode:this.roomCode,stageId:this.stageId,...(this.stageId==='roulette-bombs'&&validRouletteSeed(this.stageSeed)?{stageSeed:this.stageSeed,...(validRouletteAimPhase(this.stageAimPhase)?{stageAimPhase:this.stageAimPhase}:{})}:{}),...(this.privateRoom?{settings:{...this.matchSettings}}:{}),ticketId:'',
   players:this.players.map((m,i)=>({...m.attrs,...(this.inLobby?this.lobbyDrafts[i]:null)})),localIndex:this.localIndex,serverNow:this.now(),prepareDeadline:this.prepareDeadline,
   ready:this.ready[this.localIndex],inputStarted:Boolean(this.actionDeadline),actionDeadline:this.actionDeadline,
   submitted:Boolean(this.actions[this.localIndex]),...(this.actions.every(Boolean)?{descriptor:{physicsVersion:this.version,stageId:this.stageId,...(this.stageId==='roulette-bombs'&&validRouletteSeed(this.stageSeed)?{stageSeed:this.stageSeed,...(validRouletteAimPhase(this.stageAimPhase)?{stageAimPhase:this.stageAimPhase}:{})}:{}),...(this.privateRoom?{settings:{...this.matchSettings}}:{}),actions:this.actions.map(a=>({...a}))}}:{})};
 }
 reportWebEnd(outcome){
  const {match_correlation_id,local_side}=this.telemetryContext();
  trackFeature('web_casual_end',{...outcome,mode:this.privateRoom?'room':'free',search_id:this.searchId,match_correlation_id,local_side});
 }
 close(reason='',errorCode=reason?'connection_closed':'user_leave'){
  if(this.closed)return;if(!CLOSE_CODES.has(errorCode))errorCode='connection_closed';if(this.resultState==='pending')this.reportWebEnd({reason:errorCode});this.closeCode=errorCode;this.preparation(this.preparationStage||'preparing',['user_leave','app_background','page_hidden'].includes(errorCode)?'cancelled':'failed',errorCode);this.interrupted=Boolean(reason);this.closed=true;clearTimeout(this.actionTimer);clearTimeout(this.rematchTimer);clearTimeout(this.resultTimer);clearTimeout(this.adTimer);clearTimeout(this.adAckTimer);this.adReject?.(new Error(reason||'対戦を終了しました。'));this.adResolve=null;this.adReject=null;
  clearTimeout(this.ticketTimer);this.ticketReject?.(new Error(reason||'対戦を終了しました。'));this.ticketReject=null;this.ticketResolve=null;
  if(this.ticketPreparing&&!this.ticketStarted&&!this.privateRoom)this.abortTicket(this.matchId,this.telemetryContext());
  this.rematchReject?.(new Error(reason||'対戦を終了しました。'));this.rematchReject=null;this.rematchResolve=null;
  this.conn.onclose=()=>{};this.conn.onmessage=()=>{};this.conn.close();if(reason)this.onClose(reason,errorCode);
 }
}
