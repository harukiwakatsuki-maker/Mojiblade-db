import {CONFIG} from './config.js';
import {stageSurfaceHeight} from './stages.js';
export const JUMP_PADS_VERSION=1;
export function jumpPadCenters(stage){
 if(!stage.jumpPads)return [];
 return Array.from({length:4},(_,index)=>{const a=Math.PI/4+index*Math.PI/2,x=Math.cos(a)*stage.jumpPads.orbit,z=Math.sin(a)*stage.jumpPads.orbit;return {index,x,y:stageSurfaceHeight(stage,x,z),z,radius:stage.jumpPads.radius};});
}
export function jumpPadAt(stage,point){return jumpPadCenters(stage).find(p=>Math.hypot(point.x-p.x,point.z-p.z)<=p.radius);}
export function jumpPadVelocity(stage,position,scale=1){
 const y=stageSurfaceHeight(stage,0,0)+(CONFIG.tipLength+CONFIG.tipRadius)*scale,vy=stage.jumpPads.launchSpeed,g=9.81;
 const flight=(vy+Math.sqrt(vy*vy+2*g*Math.max(0,position.y-y)))/g;
 return {x:-position.x/flight,y:vy,z:-position.z/flight};
}
export function jumpPadLift(stage,elapsed){
 const p=stage.jumpPads;if(!p||elapsed<0||elapsed>=p.riseSeconds+p.returnSeconds)return 0;
 if(elapsed<p.riseSeconds){const u=elapsed/p.riseSeconds;return p.lift*u*u*(3-2*u);}
 const u=(elapsed-p.riseSeconds)/p.returnSeconds;return p.lift*(1-u*u*(3-2*u));
}
