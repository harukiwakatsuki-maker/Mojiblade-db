import RAPIER from './vendor/rapier.js';
import {CONFIG} from './config.js';
import {stageRadius,stageWallTop,stageSurfaceHeight} from './stages.js';
export const ROULETTE_BOMBS_VERSION=15;
export const validRouletteAimPhase=value=>Number.isFinite(value)&&value>=0&&value<=86400;
let lastFreshSeed;
export const validRouletteSeed=seed=>Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff;
// Entropy is sampled only at a new match boundary; physics uses the LCG below.
export function newRouletteSeed(){const data=new Uint32Array(1);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(data);else data[0]=Math.floor(Math.random()*0x100000000);if(data[0]===lastFreshSeed)data[0]=(data[0]+1)>>>0;return lastFreshSeed=data[0];}
export function createRouletteState(stage,seed=newRouletteSeed()){if(!validRouletteSeed(seed))throw Error('Invalid roulette seed');return {initialSeed:seed,aimPhase:0,aimPhaseLocked:false,randomState:seed>>>0,nextAt:stage.rouletteBombs.startDelay,sequence:0,eventSerial:0,balls:new Map(),handles:new Map(),events:[]};}
export function nextRouletteSource(state){state.randomState=(Math.imul(state.randomState,1664525)+1013904223)>>>0;state.sequence++;return state.randomState>>>30;}
export function peekRouletteSource(state){return ((Math.imul(state.randomState,1664525)+1013904223)>>>0)>>>30;}
export function rouletteCannonPresentation(stage,state,source,time=0){
 const r=stage.rouletteBombs,seed=state?.initialSeed??0,previous=state?.events?.findLast(e=>e.kind==='launch'&&e.source===source),scheduled=state&&Number.isFinite(state.nextAt)&&peekRouletteSource(state)===source,start=scheduled?Math.max(0,state.nextAt-r.windupSeconds):Infinity,duration=scheduled?state.nextAt-start:r.windupSeconds;
 // Resume the held oscillator phase, never fast-forward its two paused seconds.
 const motionTime=clock=>{if(!previous||clock<previous.time||!Number.isFinite(previous.aimTime))return clock+(state?.aimPhase||0);const age=clock-previous.time,d=r.aimResumeSeconds;return previous.aimTime+(age<d?age*age/(2*d):age-d/2);};
 const aimTime=motionTime(scheduled&&time>=start?start:time);
 return {pose:rouletteCannonPose(stage,source,aimTime,seed),charge:scheduled&&time>=start?Math.min(1,Math.max(0,(time-start)/duration)):0,aimTime};
}
// Stateless samples never advance the shot RNG, including render-only reads.
function poseNoise(seed,source,index){let x=((seed>>>0)^Math.imul(source+1,0x9e3779b9)^Math.imul(index+1,0x85ebca6b))>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/0x100000000;}
// One seed + simulation-clock pose drives the fixed pivot, projectile and FX.
export function rouletteCannonPose(stage,source,time=0,seed=0){
 const r=stage.rouletteBombs,a=source*Math.PI/2+(r.rotationOffset||0),c=Math.cos(a),s=Math.sin(a),speed=Math.hypot(r.tangentSpeed,r.entrySpeed),baseDx=-c,baseDz=-s,clock=Math.max(0,time)/(r.yawPeriod||1)+(r.yawAmplitude?poseNoise(seed,source,-2)*2:0),index=Math.floor(clock),u=clock-index,blend=u*u*(3-2*u),sway=index%2?1-2*blend:2*blend-1,angle=(r.yawAmplitude||0)*sway,dx=-c*Math.cos(angle)-s*Math.sin(angle),dz=-s*Math.cos(angle)+c*Math.sin(angle),phase=r.yawAmplitude?poseNoise(seed,source,-1)*Math.PI*2:0,pitch=r.pitchCenter+r.pitchAmplitude*Math.sin(time*Math.PI*2/r.pitchPeriod+source*Math.PI/2+phase),cp=Math.cos(pitch),sp=Math.sin(pitch),anchor={x:c*(stageRadius(stage)+r.portOffset),y:stageWallTop(stage)+r.radius+.06,z:s*(stageRadius(stage)+r.portOffset)},pivot={x:anchor.x-baseDx*r.pivotToMuzzle,y:anchor.y,z:anchor.z-baseDz*r.pivotToMuzzle},direction={x:dx*cp,y:sp,z:dz*cp};
 return {anchor,pivot,pitch,direction,yaw:Math.atan2(dx,dz),position:{x:pivot.x+direction.x*r.pivotToMuzzle,y:pivot.y+direction.y*r.pivotToMuzzle,z:pivot.z+direction.z*r.pivotToMuzzle},velocity:{x:direction.x*speed,y:direction.y*speed,z:direction.z*speed}};
}
export function rouletteLaunch(stage,source,time=0,seed=0){return rouletteCannonPose(stage,source,time,seed);}
function event(state,value){state.events.push({...value,serial:++state.eventSerial});}
export function removeRouletteBall(battle,ball,reason='expired'){const state=battle.roulette;state.handles.delete(ball.collider.handle);state.balls.delete(ball.id);battle.world.removeRigidBody(ball.body);event(state,{kind:'removed',id:ball.id,reason,time:battle.time});}
function recoverRouletteBall(battle,ball){
 const r=battle.stage.rouletteBombs,a=ball.source*Math.PI/2+(r.rotationOffset||0),radius=stageRadius(battle.stage)-r.radius*2.2,x=Math.cos(a)*radius,z=Math.sin(a)*radius,v={x:-Math.sin(a)*r.tangentSpeed,y:0,z:Math.cos(a)*r.tangentSpeed};
 ball.body.setTranslation({x,y:stageSurfaceHeight(battle.stage,x,z)+r.radius+.03,z},true);ball.body.setLinvel(v,true);ball.body.setAngvel({x:v.z/r.radius,y:0,z:-v.x/r.radius},true);ball.body.resetForces(true);ball.body.resetTorques(true);
 event(battle.roulette,{kind:'recover',id:ball.id,source:ball.source,time:battle.time});
}
export function updateRouletteBombs(battle){
 const state=battle.roulette,r=battle.stage.rouletteBombs;if(!state||!battle.running)return;
 // Existing balls persist; their count and collisions never shift the shot clock.
 for(const ball of state.balls.values()){const p=ball.body.translation();if(![p.x,p.y,p.z].every(Number.isFinite)||p.y< -2||p.y>10||Math.hypot(p.x,p.z)>stageRadius(battle.stage)+2)recoverRouletteBall(battle,ball);}
 while(Number.isFinite(state.nextAt)&&battle.time+1e-10>=state.nextAt){
 const at=state.nextAt,source=peekRouletteSource(state),aim=rouletteCannonPresentation(battle.stage,state,source,at);nextRouletteSource(state);const id=state.sequence,{position:p,velocity:v}=aim.pose,body=battle.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setLinearDamping(r.linearDamping).setAngularDamping(r.angularDamping).setCanSleep(false).setCcdEnabled(true)),collider=battle.world.createCollider(RAPIER.ColliderDesc.ball(r.radius).setCollisionGroups(0x00010003).setDensity(1.4).setFriction(r.friction).setRestitution(.14).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(.1),body);
 body.setLinvel(v,true);body.setAngvel({x:v.z/r.radius,y:0,z:-v.x/r.radius},true);const ball={id,source,born:at,body,collider};state.balls.set(id,ball);state.handles.set(collider.handle,id);state.nextAt=r.startDelay+state.sequence*r.reloadSeconds;event(state,{kind:'launch',id,source,time:at,aimTime:aim.aimTime,position:{...p},velocity:{...v}});
 }
}
// A short airborne return assistance preserves shaft spin and never snaps pose.
export function assistRouletteUpright(top,dt){
 const help=top.rouletteUpright;if(!help||!top.body.isEnabled())return false;help.remaining=Math.max(0,help.remaining-dt);
 const q=top.body.rotation(),axis={x:2*(q.x*q.y-q.w*q.z),y:1-2*(q.x*q.x+q.z*q.z),z:2*(q.y*q.z+q.w*q.x)},w=top.body.angvel(),spin=w.x*axis.x+w.y*axis.y+w.z*axis.z,tilt=Math.acos(Math.max(-1,Math.min(1,axis.y))),sine=Math.hypot(axis.x,axis.z),rate=Math.min(.8,Math.max(0,tilt-help.targetTilt)*10),blend=1-Math.exp(-40*dt),target=sine>1e-6?{x:-axis.z/sine*rate,y:0,z:axis.x/sine*rate}:{x:0,y:0,z:0};
 top.body.setAngvel({x:axis.x*spin+(w.x-axis.x*spin)*(1-blend)+target.x*blend,y:axis.y*spin+(w.y-axis.y*spin)*(1-blend),z:axis.z*spin+(w.z-axis.z*spin)*(1-blend)+target.z*blend},true);if(help.remaining<=0)top.rouletteUpright=null;return true;
}
export function rouletteContact(battle,a,b,force){
 const state=battle.roulette;if(!state||force<=.1)return;const id=state.handles.get(a)??state.handles.get(b),index=battle.owners.get(a)??battle.owners.get(b),ball=state.balls.get(id);if(!ball||ball.exploded||index===undefined)return;
 // A resolved force plus an actual collider contact is required. Floor/wall
 // contacts and nearby shafts cannot detonate a bomb. The small separation
 // tolerance is measured after the solver/CCD has already pushed the pair apart.
 const other=battle.world.getCollider(a===ball.collider.handle?b:a),contact=other?.contactCollider(ball.collider,.02);if(!contact||contact.distance>.02)return;
 ball.exploded=true;const position={...ball.body.translation()},targets=[];
 for(const top of battle.tops){if(!top.body.isEnabled()||top.railRide)continue;const p=top.body.translation(),dx=p.x-position.x,dz=p.z-position.z,distance=Math.hypot(dx,dz);if(top.index!==index&&distance>2.2)continue;
  // Reference mass is the actual normal-size M+ '文' rigid body, driver included.
  const r=battle.stage.rouletteBombs,factor=Math.max(r.blastMinFactor,Math.min(r.blastMaxFactor,Math.sqrt(r.blastReferenceMass/Math.max(top.body.mass(),1e-6))));
  const n=distance>.001?{x:dx/distance,z:dz/distance}:{x:top.index?-1:1,z:0},strength=3.4*factor*(1-.5*Math.min(distance,2.2)/2.2),v=top.body.linvel();top.body.setLinvel({x:v.x+n.x*strength,y:top.index===index?v.y+r.contactLaunchSpeed*factor:v.y,z:v.z+n.z*strength},true);
  if(top.index===index){const q=top.body.rotation(),axis={x:2*(q.x*q.y-q.w*q.z),y:1-2*(q.x*q.x+q.z*q.z),z:2*(q.y*q.z+q.w*q.x)},w=top.body.angvel(),spin=w.x*axis.x+w.y*axis.y+w.z*axis.z,entry=top.beforeImpactSpin,reference=Number.isFinite(entry)&&Math.sign(entry)===Math.sign(spin)?Math.sign(spin)*Math.max(Math.abs(spin),Math.abs(entry)):spin;if(Math.abs(spin)>1e-6){const gain=reference*r.contactSpinMultiplier-spin;top.body.setAngvel({x:w.x+axis.x*gain,y:w.y+axis.y*gain,z:w.z+axis.z*gain},true);}top.rouletteUpright={remaining:r.contactUprightSeconds*CONFIG.simulationRate,targetTilt:Math.acos(Math.max(-1,Math.min(1,axis.y)))*(1-r.contactUprightRatio)};}
  targets.push(top.index);
 }
 event(state,{kind:'explode',id,index,source:ball.source,time:battle.time,position,targets});removeRouletteBall(battle,ball,'exploded');
}
export function rouletteHashValues(state){const values=[state.randomState,state.sequence,state.nextAt,state.aimPhase,state.aimPhaseLocked?1:0];for(const b of state.balls.values()){const p=b.body.translation(),q=b.body.rotation(),v=b.body.linvel(),w=b.body.angvel();values.push(b.id,b.source,b.born,p.x,p.y,p.z,q.x,q.y,q.z,q.w,v.x,v.y,v.z,w.x,w.y,w.z);}return values;}
