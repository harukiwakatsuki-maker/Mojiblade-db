import {stageSurfaceHeight} from './stages.js';
export const CHASE_RAILS_VERSION=1;
const cache=new WeakMap();
const rotate=(p,lane)=>{const sign=lane?-1:1;return {...p,x:p.x*sign,z:p.z*sign};};
function cubic(a,b,c,d,t){const u=1-t;return {x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,z:u*u*u*a.z+3*u*u*t*b.z+3*u*t*t*c.z+t*t*t*d.z};}
function base(stage){
 let result=cache.get(stage);if(result)return result;
 const r=stage.rails,angle=r.startAngle,point=(radius,a)=>({x:radius*Math.cos(a),z:radius*Math.sin(a)}),tangent=a=>({x:-Math.sin(a),z:Math.cos(a)}),root=point(r.entryRadius,angle-r.entrySweep),join=point(r.orbit,angle),t0=tangent(angle-r.entrySweep),t1=tangent(angle),arcEnd=point(r.orbit,angle+Math.PI),t2=tangent(angle+Math.PI),end=point(r.outletRadius,angle+Math.PI+r.exitTurn),target=point(r.exitOffset,angle+Math.PI+r.exitTurn+Math.PI/2),distance=Math.hypot(target.x-end.x,target.z-end.z),direction={x:(target.x-end.x)/distance,z:(target.z-end.z)/distance},startY=stageSurfaceHeight(stage,root.x,root.z)-r.radius+.004;
 const entryControl1={x:root.x+t0.x*.8,z:root.z+t0.z*.8},entryControl2={x:join.x-t1.x*.8,z:join.z-t1.z*.8},exitControl1={x:arcEnd.x+t2.x*1.1,z:arcEnd.z+t2.z*1.1},exitControl2={x:end.x-direction.x*1.0,z:end.z-direction.z*1.0},dense=[];
 for(let section=0;section<3;section++)for(let i=section?1:0;i<=512;i++){
  const t=i/512,p=section===0?cubic(root,entryControl1,entryControl2,join,t):section===1?point(r.orbit,angle+Math.PI*t):cubic(arcEnd,exitControl1,exitControl2,end,t);
  const y=section===0?startY+(r.cruiseHeight-startY)*t*t*(3-2*t):r.cruiseHeight,previous=dense.at(-1),distance=previous?previous.distance+Math.hypot(p.x-previous.x,y-previous.y,p.z-previous.z):0;dense.push({...p,y,distance,section});
 }
 const length=dense.at(-1).distance,entryEnd=dense[512].distance,arcEndDistance=dense[1024].distance,targets=[...Array.from({length:r.segments+1},(_,i)=>length*i/r.segments),entryEnd,arcEndDistance].sort((a,b)=>a-b).filter((d,i,a)=>!i||d-a[i-1]>1e-9),samples=[];let j=0;
 for(const distance of targets){while(j<dense.length-2&&dense[j+1].distance<distance)j++;const a=dense[j],b=dense[j+1],f=(distance-a.distance)/(b.distance-a.distance);samples.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,distance,u:distance/length});}
 result={samples,entryEnd:entryEnd/length,arcEnd:arcEndDistance/length};cache.set(stage,result);return result;
}
export function ringRailSamples(stage,lane){return base(stage).samples.map(p=>rotate(p,lane));}
export function ringRailMetadata(stage,lane){const r=stage.rails,b=base(stage);return {circle:{x:0,z:0,radius:r.orbit,startAngle:r.startAngle+lane*Math.PI,sweep:Math.PI,direction:1,height:r.cruiseHeight},entryEnd:b.entryEnd,arcEnd:b.arcEnd,hairpin:null};}
