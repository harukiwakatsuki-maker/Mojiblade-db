import {CONFIG} from './config.js';
import {stageSurfaceHeight} from './stages.js';
export const LOOP_RAILS_VERSION=1;
const cache=new WeakMap();
function base(stage){
 let result=cache.get(stage);if(result)return result;
 const r=stage.rails,entryLength=r.entryRadius-r.loopOrbit,exitLength=r.loopOrbit-r.outletRadius,angle=r.angle,d={x:-Math.cos(angle),z:-Math.sin(angle)},axis={x:-d.z,y:0,z:d.x},root={x:-d.x*r.entryRadius,z:-d.z*r.entryRadius},startY=stageSurfaceHeight(stage,root.x,root.z)-r.radius+.004,dense=[];
 function add(s,y,pitch){const previous=dense.at(-1),p={x:root.x+d.x*s,y,z:root.z+d.z*s,pitch};p.distance=previous?previous.distance+Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z):0;dense.push(p);}
 for(let i=0;i<=128;i++){const t=i/128,y=startY+(r.baseHeight-startY)*t*t*(3-2*t),slope=(r.baseHeight-startY)*6*t*(1-t)/entryLength;add(entryLength*t,y,Math.atan(slope));}
 const entryEnd=dense.at(-1).distance;
 for(let i=1;i<=1024;i++){const theta=i/1024*Math.PI*2;add(entryLength+r.loopRadius*Math.sin(theta),r.baseHeight+r.loopRadius*(1-Math.cos(theta)),theta);}
 const loopEnd=dense.at(-1).distance;
 for(let i=1;i<=128;i++)add(entryLength+exitLength*i/128,r.baseHeight,Math.PI*2);
 const length=dense.at(-1).distance,loopDistance=loopEnd-entryEnd,targets=[...Array.from({length:r.segments+1},(_,i)=>length*i/r.segments),...Array.from({length:5},(_,i)=>entryEnd+loopDistance*i/4)].sort((a,b)=>a-b).filter((d,i,a)=>!i||d-a[i-1]>1e-9),samples=[];let j=0;
 for(const distance of targets){while(j<dense.length-2&&dense[j+1].distance<distance)j++;const a=dense[j],b=dense[j+1],f=(distance-a.distance)/(b.distance-a.distance);samples.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,pitch:a.pitch+(b.pitch-a.pitch)*f,distance,u:distance/length});}
 result={samples,axis,d,length,entryEnd:entryEnd/length,loopEnd:loopEnd/length};cache.set(stage,result);return result;
}
function frame(stage,lane,p){const b=base(stage),sign=lane?-1:1,d={x:b.d.x*sign,z:b.d.z*sign},a={x:b.axis.x*sign,y:0,z:b.axis.z*sign},c=Math.cos(p.pitch),s=Math.sin(p.pitch);return {...p,x:p.x*sign,z:p.z*sign,tx:d.x*c,ty:s,tz:d.z*c,normal:{x:-d.x*s,y:c,z:-d.z*s},binormal:a,lane};}
export function loopRailSamples(stage,lane){return base(stage).samples.map(p=>frame(stage,lane,p));}
export function loopRailPoint(stage,lane,u){const b=base(stage),points=b.samples,t=Math.max(0,Math.min(1,u));let lo=0,hi=points.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(points[m].u<t)lo=m;else hi=m;}const a=points[lo],p=points[hi],f=(t-a.u)/(p.u-a.u);return frame(stage,lane,{x:a.x+(p.x-a.x)*f,y:a.y+(p.y-a.y)*f,z:a.z+(p.z-a.z)*f,pitch:a.pitch+(p.pitch-a.pitch)*f,distance:t*b.length,u:t});}
export function loopBodyPosition(stage,point,scale=1){const offset=stage.rails.radius+(CONFIG.tipLength+CONFIG.tipRadius)*scale;return {x:point.x+point.normal.x*offset,y:point.y+point.normal.y*offset,z:point.z+point.normal.z*offset};}
export function loopBodyRotation(point,q){const s=Math.sin(point.pitch/2),a={x:point.binormal.x*s,y:0,z:point.binormal.z*s,w:Math.cos(point.pitch/2)};return {x:a.w*q.x+a.x*q.w-a.z*q.y,y:a.w*q.y+a.z*q.x-a.x*q.z,z:a.w*q.z+a.x*q.y+a.z*q.w,w:a.w*q.w-a.x*q.x-a.z*q.z};}
export function loopRailMetadata(stage){const b=base(stage);return {entryEnd:b.entryEnd,loopEnd:b.loopEnd,loopRadius:stage.rails.loopRadius,sweep:Math.PI*2};}
export function loopRailSurfaces(stage){const b=base(stage);if(b.surfaces)return b.surfaces;const r=stage.rails;
 b.surfaces=[0,1].map(lane=>{const samples=loopRailSamples(stage,lane),vertices=[],normals=[],progress=[],indices=[],sides=r.radialSegments;
  const ring=(p,radius,advance=0,radial=1)=>{const start=vertices.length/3;for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,c=Math.cos(a)*radial,s=Math.sin(a)*radial,n={x:p.binormal.x*c+p.normal.x*s+p.tx*advance,y:p.normal.y*s+p.ty*advance,z:p.binormal.z*c+p.normal.z*s+p.tz*advance};vertices.push(p.x+n.x*radius,p.y+n.y*radius,p.z+n.z*radius);normals.push(n.x,n.y,n.z);progress.push(p.u);}return start;};
  const connect=(a,b)=>{for(let j=0;j<sides;j++){const c=(j+1)%sides;indices.push(a+j,b+j,a+c,a+c,b+j,b+c);}};
  for(const p of samples){const next=ring(p,r.radius);if(next)connect(next-sides,next);}
  const end=samples.at(-1),endCapStart=(samples.length-1)*sides;let previous=endCapStart;for(let k=1;k<4;k++){const a=k*Math.PI/8,next=ring(end,r.radius,Math.sin(a),Math.cos(a));connect(previous,next);previous=next;}
  const endCapPole=vertices.length/3;vertices.push(end.x+end.tx*r.radius,end.y+end.ty*r.radius,end.z+end.tz*r.radius);normals.push(end.tx,end.ty,end.tz);progress.push(1);for(let j=0;j<sides;j++)indices.push(previous+j,endCapPole,previous+(j+1)%sides);
  const first=samples[0],center=vertices.length/3;vertices.push(first.x,first.y,first.z);normals.push(-first.tx,-first.ty,-first.tz);progress.push(0);for(let j=0;j<sides;j++)indices.push(center,j,(j+1)%sides);
  return {kind:'rod',lane,...loopRailMetadata(stage),samples,endCapStart,endCapPole,endCapCenter:end,vertices:new Float32Array(vertices),normals:new Float32Array(normals),indices:new Uint32Array(indices),progress};
 });return b.surfaces;
}
