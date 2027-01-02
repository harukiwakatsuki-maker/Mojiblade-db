import {CONFIG} from './config.js';
import {stageSurfaceHeight} from './stages.js';
export const FAN_STAGE_VERSION=8;
// Gothic M+ "文", normal size: GlyphLibrary.area and Rapier body mass including driver.
export const FAN_LIFT_REFERENCE=Object.freeze({area:1.4010910863450001,mass:2.092195510864258});
export function fanLiftFactor(area,mass,scale=1,reference=FAN_LIFT_REFERENCE){
 const values=[area,mass,scale,reference?.area,reference?.mass];
 if(!values.every(v=>Number.isFinite(v)&&v>0))return 1;
 const ratio=(area*scale*scale/mass)/(reference.area/reference.mass);
 return Number.isFinite(ratio)?Math.max(.8,Math.min(1.2,ratio)):1;
}
export function fanFieldWeight(stage,x,z){const f=stage.fan;if(!f)return 0;const radius=Math.hypot(x,z);if(radius>=f.radius)return 0;if(radius<=f.coreRadius)return 1;const u=(radius-f.coreRadius)/(f.radius-f.coreRadius);return 1-u*u*(3-2*u);}
export function fanAcceleration(stage,point,velocity,time=0,liftFactor=1){const f=stage.fan,weight=fanFieldWeight(stage,point.x,point.z);if(!weight)return {x:0,y:0,z:0};const height=Math.max(0,point.height),bob=.018*Math.sin(time*Math.PI*2/3.2),lift=9.81*(f.liftMultiplier??1)*liftFactor*Math.exp((f.floatHeight+bob-height)/f.falloffHeight)*weight,inward=(f.inwardStrength??0)*weight*Math.exp(-height/(f.floatHeight+f.falloffHeight));return {x:-point.x*inward-velocity.x*f.horizontalDrag*weight,y:lift-velocity.y*f.verticalDrag*weight,z:-point.z*inward-velocity.z*f.horizontalDrag*weight};}
export function applyFanWind(battle){if(!battle.running||!battle.stage.fan)return;for(const top of battle.tops){if(!top.body.isEnabled()||top.railRide)continue;const p=top.body.translation(),q=top.body.rotation(),axisY=1-2*(q.x*q.x+q.z*q.z),scale=top.scale||1,height=p.y-axisY*CONFIG.tipLength*scale-CONFIG.tipRadius*scale-stageSurfaceHeight(battle.stage,p.x,p.z),mass=top.body.mass(),liftFactor=fanLiftFactor(top.glyph.area,mass,scale),a=fanAcceleration(battle.stage,{x:p.x,z:p.z,height},top.body.linvel(),battle.time,liftFactor);if(a.x||a.y||a.z)top.body.applyImpulse({x:a.x*mass*CONFIG.step,y:a.y*mass*CONFIG.step,z:a.z*mass*CONFIG.step},true);}}
