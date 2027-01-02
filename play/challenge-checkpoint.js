import {FAN_STAGE_VERSION} from './fan-stage.js';
import {ROULETTE_BOMBS_VERSION,validRouletteSeed} from './roulette-bombs.js';
import {LOOP_RAILS_VERSION} from './loop-rails.js';
import {CHASE_RAILS_VERSION} from './ring-rails.js';
import {JUMP_PADS_VERSION} from './jump-pads.js';
import {SPIRAL_RAILS_VERSION} from './spiral-rails.js';
// Small progress envelope. A Web ranking reference must be checked with the
// server before recovery. Counters, inventory and recorded media live elsewhere.
import {PHYSICS_VERSION,firstCharacter} from './config.js';
import {FONTS} from './fonts.js';
import {STAGES} from './stages.js';
export const CHALLENGE_CHECKPOINT_VERSION=1,CHALLENGE_CHECKPOINT_TTL=7*24*60*60*1000,CHALLENGE_CHECKPOINT_LIMIT=16384;
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,180}$/.test(x);
const rankingId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{24,64}$/.test(x);
const finite=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
const member=x=>x&&typeof x.glyph==='string'&&x.glyph.length>0&&x.glyph.length<=40&&x.glyph===x.glyph.normalize('NFC')&&x.glyph===firstCharacter(x.glyph)&&Object.hasOwn(FONTS,x.font);
const action=x=>x&&finite(x.angle,-Math.PI,Math.PI)&&finite(x.power,0,1)&&[undefined,-1,1].includes(x.spinDirection);
const pose=x=>x&&['x','y','z'].every(k=>finite(x.position?.[k],-100,100))&&['x','y','z','w'].every(k=>finite(x.rotation?.[k],-1,1))&&Math.abs(['x','y','z','w'].reduce((s,k)=>s+x.rotation[k]**2,0)-1)<.02;
export function validateChallengeCheckpoint(value,now=Date.now()){
 try{
  if(!value||value.version!==CHALLENGE_CHECKPOINT_VERSION||value.physics!==PHYSICS_VERSION||!finite(value.savedAt,now-CHALLENGE_CHECKPOINT_TTL,now+300000))return false;
  if(!validId(value.run)||!validId(value.trial)||!Number.isSafeInteger(value.wins)||value.wins<0||value.wins>10000000||!['ready','result'].includes(value.state)||typeof value.interrupted!=='boolean')return false;
  if(!member(value.player)||!member(value.enemy)||!STAGES.some(s=>s.id===value.stage)||!action(value.comLaunch)||!action(value.aim)||![-1,1].includes(value.spinDirection)||typeof value.started!=='boolean'||typeof value.wasRanked!=='boolean')return false;
  if(value.ranking!==undefined&&(!value.wasRanked||!rankingId(value.ranking?.sessionId)||!rankingId(value.ranking?.roundId)))return false;
  if(!Array.isArray(value.fontBag)||value.fontBag.length>4||value.fontBag.some(f=>!Object.hasOwn(FONTS,f))||typeof value.skin!=='string'||value.skin.length>80)return false;
  if(value.stage==='roulette-bombs'&&(value.stageVersion!==ROULETTE_BOMBS_VERSION||!validRouletteSeed(value.stageSeed)))return false;
  if(value.stage==='loop-rails'&&value.stageVersion!==LOOP_RAILS_VERSION)return false;
  if(value.stage==='chase-rails'&&value.stageVersion!==CHASE_RAILS_VERSION)return false;
  if(value.stage==='fan'&&value.stageVersion!==FAN_STAGE_VERSION)return false;
  if(value.stage==='jump-pads'&&value.stageVersion!==JUMP_PADS_VERSION)return false;
  if(value.stage==='spiral-rails'&&value.stageVersion!==SPIRAL_RAILS_VERSION)return false;
  if(value.timeLimit!==45||value.topSize!==1)return false; // Challenge's fixed rules.
  if(value.state==='result'&&(!value.result||![0,1,null].includes(value.result.winner)||typeof value.result.reason!=='string'||value.result.reason.length>80||!finite(value.time,0,600)||!Array.isArray(value.poses)||value.poses.length!==2||!value.poses.every(pose)))return false;
  return true;
 }catch{return false;}
}
export function checkpointSettlement(checkpoint,pending){
 if(!checkpoint||checkpoint.state!=='result')return null;const trial=pending?.[checkpoint.trial];
 if(!trial||trial.mode!=='challenge'||!trial.started||trial.player?.glyph!==checkpoint.player.glyph||trial.player?.font!==checkpoint.player.font||trial.enemy?.glyph!==checkpoint.enemy.glyph||trial.enemy?.font!==checkpoint.enemy.font)return null;
 return {id:checkpoint.trial,winner:checkpoint.result.winner};
}
export function canResumeChallengeRanking(saved,status){
 if(status.sessionId!==saved.ranking.sessionId||!rankingId(status.roundId)||!Number.isSafeInteger(status.wins)||status.wins<0)return false;
 if(status.stageId!==saved.stage&&!(status.stageId===null&&status.wins===0))return false;
 if(status.wins===saved.wins)return true;
 // A reload may interrupt the win POST. Only the same unfinished round can
 // be sent again, and only from its saved victory screen.
 return saved.state==='result'&&saved.result.winner===0&&saved.wins===status.wins+1&&saved.ranking.roundId===status.roundId;
}
export function createChallengeCheckpoint({storage,guard=()=>true,now=()=>Date.now(),namespace='main',onError=()=>{}}={}){
 if(storage===undefined)try{storage=globalThis.localStorage;}catch{}
 const key='tsukuruum.moji-blade.challenge-checkpoint.'+namespace+'.v1';let blocked=false;
 return {key,
  read(){try{const raw=storage?.getItem(key);if(!raw)return null;if(raw.length>CHALLENGE_CHECKPOINT_LIMIT)throw Error('invalid');const value=JSON.parse(raw);if(value?.version>CHALLENGE_CHECKPOINT_VERSION){blocked=true;throw Error('newer-version');}if(!validateChallengeCheckpoint(value,now()))throw Error('invalid');return value;}catch(error){onError(error.message==='newer-version'?'newer-version':'read');return null;}},
  save(progress){if(!guard())return false;try{if(blocked||!storage)throw Error('unavailable');const value={...progress,version:CHALLENGE_CHECKPOINT_VERSION,physics:PHYSICS_VERSION,savedAt:now()};if(!validateChallengeCheckpoint(value,now()))throw Error('invalid');const raw=JSON.stringify(value);if(raw.length>CHALLENGE_CHECKPOINT_LIMIT)throw Error('large');storage.setItem(key,raw);return true;}catch{onError('save');return false;}},
  clear(){if(!guard())return false;try{if(!storage)throw Error('unavailable');storage.removeItem(key);blocked=false;return true;}catch{onError('save');return false;}}
 };
}
