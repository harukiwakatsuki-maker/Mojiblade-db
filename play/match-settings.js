import {CONFIG} from './config.js';
import {DRIVER_TIERS} from './driver.js';
import {stageDistance,stageFloorRadius,stageRopeRadius} from './stages.js';
export const MATCH_TIMES=Object.freeze([30,45,60,90,120]);
export const TOP_SIZES=Object.freeze([.5,.75,1,1.5,2]);
const KEY='tsukuruum.moji-blade.match-settings.v1';
export function normalizeMatchSettings(value={}){return {timeLimit:MATCH_TIMES.includes(value?.timeLimit)?value.timeLimit:CONFIG.timeLimit,topSize:TOP_SIZES.includes(value?.topSize)?value.topSize:1};}
function storage(){try{return globalThis.localStorage;}catch{return null;}}
// Match choices live only until HOME. Remove legacy persisted choices without
// reading them or touching sound, language, stage, or other saved preferences.
export function resetMatchSettings(source=storage()){try{source?.removeItem(KEY);}catch{}return normalizeMatchSettings();}
export function matchSettingsAllowed(mode){return mode==='standard'||mode==='local';}
export function matchTimeText(battle){return Math.max(0,(battle?.timeLimit??CONFIG.timeLimit)-(battle?.time||0)).toFixed(1);}
// Keep the board fixed. Separate the full glyph/driver footprints, then check
// every contour vertex against the floor (and the ring's inner rope).
export function matchSpawns(glyphs,scale,stage,faceOpponent=false){
 if(scale===1)return null;
 const driver=Math.max(...DRIVER_TIERS.map(t=>Math.max(t.topRadius,t.bottomRadius)))*scale;
 const footprints=glyphs.map((glyph,index)=>{const sign=index&&faceOpponent?-1:1;return [...glyph.parts.flat().map(p=>({x:p.x*scale*sign,z:-p.y*scale*sign})),...Array.from({length:32},(_,i)=>({x:driver*Math.cos(i*Math.PI/16),z:driver*Math.sin(i*Math.PI/16)}))];});
 const near=[Math.max(0,-Math.min(...footprints[0].map(p=>p.z)))+.06,Math.max(0,Math.max(...footprints[1].map(p=>p.z)))+.06];
 const edge=(stage.ropes?stageRopeRadius(stage):stageFloorRadius(stage))-.06;
 const distances=footprints.map((points,i)=>{
  const sign=i?-1:1,desired=Math.max(CONFIG.spawnRadius,near[i]);
  for(let d=desired;d>=near[i]-1e-7;d=Math.max(near[i],d-.025)){
   if(points.every(p=>stageDistance(stage,{x:p.x,z:p.z+sign*d})<=edge))return d;
   if(d===near[i])break;
  }
  throw Error('この文字とステージでは、この大きさを配置できません。');
 });
 const spawns=[{x:0,z:distances[0]},{x:0,z:-distances[1]}];
 return spawns;
}
