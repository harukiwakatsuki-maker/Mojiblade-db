// Shared round-tube geometry; guide, sampling and rainbow use 3D arc length.
import {loopRailSamples,loopRailPoint,loopRailSurfaces} from './loop-rails.js';
import {ringRailSamples,ringRailMetadata} from './ring-rails.js';
import {CONFIG} from './config.js';
import {stageSurfaceHeight,stageFloorRadius} from './stages.js';
export const SPIRAL_RAILS_VERSION=3;
const cache=new WeakMap();
// Four quarter-turn copies of one hairpin share the same arc-length profile.
const layoutCache=new WeakMap();
function rotateXZ(p,lane,offset=0){const angle=lane*Math.PI/2+offset,c=Math.cos(angle),s=Math.sin(angle);return{x:p.x*c-p.z*s,z:p.x*s+p.z*c};}
function layout(stage){
 let result=layoutCache.get(stage);if(result)return result;
 const r=stage.rails,epsilon=.00001,start=stageSurfaceHeight(stage,r.rootX,r.rootZ)-r.radius+.004,startSlope=(stageSurfaceHeight(stage,r.rootX,r.rootZ-epsilon)-stageSurfaceHeight(stage,r.rootX,r.rootZ))/epsilon,entryLength=(r.cruiseHeight-start)/r.rampSlope+r.rampInDistance*(1-startSlope/r.rampSlope)/2+r.rampOutDistance/2,outboundLength=r.rootZ-r.turnZ,arcLength=r.turnRadius*r.sweep,returnLength=r.outletZ-r.turnZ,cx=r.rootX+r.turnRadius,returnX=r.rootX+2*r.turnRadius;
 result={start,startSlope,entryLength,outboundLength,arcLength,returnLength,cx,returnX,total:outboundLength+arcLength+returnLength};layoutCache.set(stage,result);return result;
}
// Straight/circle/straight positions and tangents match at both U-turn joins.
function plan(stage,u){
 const r=stage.rails,g=layout(stage),s=Math.max(0,Math.min(1,u))*g.total;let x,z;
 if(s<=g.outboundLength){x=r.rootX;z=r.rootZ-s;}
 else if(s<=g.outboundLength+g.arcLength){const angle=Math.PI+(s-g.outboundLength)/r.turnRadius;x=g.cx+r.turnRadius*Math.cos(angle);z=r.turnZ+r.turnRadius*Math.sin(angle);}
 else{x=g.returnX;z=r.turnZ+s-g.outboundLength-g.arcLength;}
 if(u<=0){x=r.rootX;z=r.rootZ;}if(u>=1){x=g.returnX;z=r.outletZ;}return{x,z};
}
// Resample the continuous centerline by distance before building the tube.
function samplesByLength(stage,lane){
 const r=stage.rails,g=layout(stage),arcStartU=g.outboundLength/g.total,arcEndU=(g.outboundLength+g.arcLength)/g.total,parameters=[...Array.from({length:2049},(_,i)=>i/2048),arcStartU,arcEndU].sort((a,b)=>a-b),dense=parameters.filter((u,i)=>!i||u-parameters[i-1]>1e-12).map(u=>({...plan(stage,u),planU:u}));let flatLength=0;dense[0].flatDistance=0;
 for(let i=1;i<dense.length;i++){flatLength+=Math.hypot(dense[i].x-dense[i-1].x,dense[i].z-dense[i-1].z);dense[i].flatDistance=flatLength;}
 const {start,startSlope}=layout(stage),integral=t=>2.5*t**4-3*t**5+t**6,inGain=r.rampInDistance*(startSlope+r.rampSlope)/2,outGain=r.rampOutDistance*r.rampSlope/2,mainLength=(r.cruiseHeight-start-inGain-outGain)/r.rampSlope,inEnd=r.rampInDistance,mainEnd=inEnd+mainLength,rampEnd=mainEnd+r.rampOutDistance;
 for(const p of dense){const s=p.flatDistance;if(s<inEnd){const t=s/r.rampInDistance;p.y=start+startSlope*s+(r.rampSlope-startSlope)*r.rampInDistance*integral(t);}else if(s<mainEnd)p.y=start+inGain+(s-inEnd)*r.rampSlope;else if(s<rampEnd){const t=(s-mainEnd)/r.rampOutDistance;p.y=start+inGain+mainLength*r.rampSlope+r.rampOutDistance*r.rampSlope*(t-integral(t));}else p.y=r.cruiseHeight;
 }
 let length=0;dense[0].distance=0;for(let i=1;i<dense.length;i++){length+=Math.hypot(dense[i].x-dense[i-1].x,dense[i].y-dense[i-1].y,dense[i].z-dense[i-1].z);dense[i].distance=length;}
 // Keep straight sections cheap, but give the tiny U-turn enough segments.
 const arcStart=dense.find(p=>Math.abs(p.planU-arcStartU)<1e-12).distance,arcEnd=dense.find(p=>Math.abs(p.planU-arcEndU)<1e-12).distance,targets=[...Array.from({length:r.segments+1},(_,i)=>length*i/r.segments).filter(d=>d<arcStart||d>arcEnd),...Array.from({length:r.turnSegments+1},(_,i)=>arcStart+(arcEnd-arcStart)*i/r.turnSegments)].sort((a,b)=>a-b),distances=targets.filter((d,i)=>!i||d-targets[i-1]>1e-8);
 let j=0;return distances.map(distance=>{while(j<dense.length-2&&dense[j+1].distance<distance)j++;const a=dense[j],b=dense[j+1],f=(distance-a.distance)/(b.distance-a.distance);const p=rotateXZ({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f},lane,r.rotationOffset);return{...p,y:a.y+(b.y-a.y)*f,distance,u:distance/length};});
}
function data(stage){
 if(!stage.rails)return null;let result=cache.get(stage);if(result)return result;
 const r=stage.rails,paths=(['ring','loop'].includes(r.kind)?[0,1]:[0,1,2,3]).map(lane=>{
  const samples=r.kind==='loop'?loopRailSamples(stage,lane):r.kind==='ring'?ringRailSamples(stage,lane):samplesByLength(stage,lane),length=samples.at(-1).distance;
  if(r.kind!=='loop')for(let i=0;i<samples.length;i++){const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)],n=Math.hypot(b.x-a.x,b.z-a.z);samples[i].tx=(b.x-a.x)/n;samples[i].ty=(b.y-a.y)/n;samples[i].tz=(b.z-a.z)/n;}
  return {lane,samples,length};
 });
 result={paths};cache.set(stage,result);return result;
}
export function railCaptureZones(stage){
 const d=data(stage);if(!d)return [];return d.zones??=d.paths.map(({lane,samples})=>({lane,x:samples[0].x,z:samples[0].z,captureRadius:stage.rails.captureRadius,displayRadius:stage.rails.markerRadius}));
}
export function railLength(stage,lane=0){return data(stage).paths[lane].length;}
export function railPoint(stage,lane,u){
 if(stage.rails.kind==='loop')return loopRailPoint(stage,lane,u);
 const points=data(stage).paths[lane].samples,t=Math.max(0,Math.min(1,u));let lo=0,hi=points.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(points[m].u<t)lo=m;else hi=m;}const a=points[lo],b=points[hi],f=(t-a.u)/(b.u-a.u),dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);
 return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,tx:dx/n,ty:(b.y-a.y)/n,tz:dz/n,u:t,lane};
}
export function nearestRailPoint(stage,lane,point){
 const points=data(stage).paths[lane].samples;let best=null,distance=Infinity;
 for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy+(point.z-a.z)*dz)/(dx*dx+dy*dy+dz*dz))),x=a.x+dx*t,y=a.y+dy*t,z=a.z+dz*t,d=(x-point.x)**2+(y-point.y)**2+(z-point.z)**2;if(d<distance){const n=stage.rails.kind==='loop'?Math.hypot(dx,dy,dz):Math.hypot(dx,dz);distance=d;best={x,y,z,tx:dx/n,ty:dy/n,tz:dz/n,u:a.u+(b.u-a.u)*t,lane};}}
 return stage.rails.kind==='loop'&&best?loopRailPoint(stage,lane,best.u):best;
}
export function railSurfaces(stage){
 if(stage.rails?.kind==='loop')return loopRailSurfaces(stage);
 const d=data(stage);if(!d)return [];if(d.surfaces)return d.surfaces;const r=stage.rails;
 d.surfaces=d.paths.map(({lane,samples})=>{
  const vertices=[],normals=[],indices=[],progress=[];
  for(const p of samples){const s=Math.hypot(1,p.ty),nx=-p.tz,nz=p.tx,bx=-p.tx*p.ty/s,by=1/s,bz=-p.tz*p.ty/s;for(let j=0;j<r.radialSegments;j++){const a=j/r.radialSegments*Math.PI*2,c=Math.cos(a),sn=Math.sin(a),x=nx*c+bx*sn,y=by*sn,z=nz*c+bz*sn;vertices.push(p.x+x*r.radius,p.y+y*r.radius,p.z+z*r.radius);normals.push(x,y,z);progress.push(p.u);}}
  const sides=r.radialSegments;for(let i=0;i<samples.length-1;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=(i+1)*sides+j,c=i*sides+(j+1)%sides,d=(i+1)*sides+(j+1)%sides;indices.push(a,b,c,c,b,d);}
  // A true hemisphere shares the tube's equator and radial normals.
  const end=samples.at(-1),norm=Math.hypot(1,end.ty),axis={x:end.tx/norm,y:end.ty/norm,z:end.tz/norm},nx=-end.tz,nz=end.tx,bx=-end.tx*end.ty/norm,by=1/norm,bz=-end.tz*end.ty/norm,endCapStart=(samples.length-1)*sides;let previous=endCapStart;
  for(let k=1;k<4;k++){const latitude=k*Math.PI/8,c=Math.cos(latitude),sn=Math.sin(latitude),next=vertices.length/3;for(let j=0;j<sides;j++){const angle=j/sides*Math.PI*2,ca=Math.cos(angle),sa=Math.sin(angle),x=c*(nx*ca+bx*sa)+axis.x*sn,y=c*by*sa+axis.y*sn,z=c*(nz*ca+bz*sa)+axis.z*sn;vertices.push(end.x+x*r.radius,end.y+y*r.radius,end.z+z*r.radius);normals.push(x,y,z);progress.push(1);}for(let j=0;j<sides;j++){const a=previous+j,b=next+j,c=previous+(j+1)%sides,d=next+(j+1)%sides;indices.push(a,b,c,c,b,d);}previous=next;}
  const endCapPole=vertices.length/3;vertices.push(end.x+axis.x*r.radius,end.y+axis.y*r.radius,end.z+axis.z*r.radius);normals.push(axis.x,axis.y,axis.z);progress.push(1);for(let j=0;j<sides;j++)indices.push(previous+j,endCapPole,previous+(j+1)%sides);
  const first=samples[0],startCenter=vertices.length/3;vertices.push(first.x,first.y,first.z);const startNorm=Math.hypot(1,first.ty);normals.push(-first.tx/startNorm,-first.ty/startNorm,-first.tz/startNorm);progress.push(0);for(let j=0;j<sides;j++)indices.push(startCenter,j,(j+1)%sides);
  const metadata=r.kind==='ring'?ringRailMetadata(stage,lane):(()=>{const g=layout(stage),circle={...rotateXZ({x:g.cx,z:r.turnZ},lane,r.rotationOffset),radius:r.turnRadius,startAngle:Math.PI+lane*Math.PI/2+(r.rotationOffset||0),sweep:r.sweep,direction:1,height:r.cruiseHeight},hairpin={rootX:r.rootX,rootZ:r.rootZ,root:rotateXZ({x:r.rootX,z:r.rootZ},lane,r.rotationOffset),outlet:rotateXZ({x:g.returnX,z:r.outletZ},lane,r.rotationOffset),quarterTurn:lane,entryLength:g.entryLength,outboundLength:g.outboundLength,returnX:g.returnX,outletZ:r.outletZ,laneSpacing:2*r.turnRadius};return {circle,hairpin};})();const {circle,hairpin}=metadata;return {kind:'rod',lane,...metadata,circle,hairpin,samples,endCapStart,endCapPole,endCapCenter:end,vertices:new Float32Array(vertices),normals:new Float32Array(normals),indices:new Uint32Array(indices),progress};
 });return d.surfaces;
}
// Cubic Hermite boarding preserves the incoming pose and joins the root tangent.
export function railBoardPosition(start,velocity,target,speed,duration,f){
 const a=2*f*f*f-3*f*f+1,b=f*f*f-2*f*f+f,c=-2*f*f*f+3*f*f,d=f*f*f-f*f,result={};
 for(const [key,tangent]of [['x',target.tx],['y',target.ty],['z',target.tz]])result[key]=a*start[key]+b*duration*velocity[key]+c*target[key]+d*duration*tangent*speed/Math.hypot(1,target.ty);
 return result;
}
function multiply(a,b){return {x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};}
export function railRideRotation(start,spin,elapsed,boardingSeconds){
 const ax=2*(start.x*start.y-start.w*start.z),ay=1-2*(start.x*start.x+start.z*start.z),az=2*(start.y*start.z+start.w*start.x),n=Math.hypot(ax,az,1+ay),tilt=n<.00001?{x:1,y:0,z:0,w:0}:{x:-az/n,y:0,z:ax/n,w:(1+ay)/n},upright=multiply(tilt,start),f=Math.min(1,elapsed/boardingSeconds),smooth=f*f*(3-2*f);
 let dot=start.x*upright.x+start.y*upright.y+start.z*upright.z+start.w*upright.w;if(dot<0){for(const k of ['x','y','z','w'])upright[k]*=-1;dot=-dot;}
 const angle=Math.acos(Math.min(1,dot)),den=Math.sin(angle),a=den>.00001?Math.sin((1-smooth)*angle)/den:1-smooth,b=den>.00001?Math.sin(smooth*angle)/den:smooth,base={};for(const k of ['x','y','z','w'])base[k]=a*start[k]+b*upright[k];
 const theta=spin*elapsed/2;return multiply(base,{x:0,y:Math.sin(theta),z:0,w:Math.cos(theta)});
}

// One fixed framing per stage/size/viewport; center the swept bounds in the
// actual HUD-safe rectangle instead of reserving unused symmetric margins.
export function railCameraFrame(stage,tops,{width,height,safeTop}){
 const aspect=width/height,distance=Math.hypot(CONFIG.cameraHeight,CONFIG.cameraDistance),safe={left:8,right:width-8,top:safeTop??(width>850?140:116),bottom:height-10};
 safe.top=Math.min(safe.top,height-64);let radius=1.4,scale=1,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 if(tops?.length){radius=Math.max(...tops.map(t=>Math.max(...t.glyph.parts.flat().map(p=>Math.hypot(p.x,p.y)))*t.scale));scale=Math.max(...tops.map(t=>t.scale));}
 const include=p=>{const depth=distance-(p.y*CONFIG.cameraHeight+p.z*CONFIG.cameraDistance)/distance;if(depth<=.1)return;const x=p.x/depth,y=(p.y*CONFIG.cameraDistance-p.z*CONFIG.cameraHeight)/distance/depth;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);};
 for(let i=0;i<128;i++){const a=i*Math.PI/64,x=(stageFloorRadius(stage)+.14)*Math.cos(a),z=(stageFloorRadius(stage)+.14)*Math.sin(a);include({x,y:stageSurfaceHeight(stage,x,z)+.05,z});include({x,y:-.32,z});}
 for(const path of data(stage).paths)for(const p of path.samples){
  const y=p.y+stage.rails.radius+(CONFIG.tipRadius+CONFIG.tipLength+CONFIG.thickness/2)*scale;
  for(let j=0;j<32;j++){const a=j*Math.PI/16;include({x:p.x+Math.cos(a)*radius,y,z:p.z+Math.sin(a)*radius});}
  for(const dy of [-stage.rails.radius,stage.rails.radius])include({...p,y:p.y+dy});
 }
 const x0=2*safe.left/width-1,x1=2*safe.right/width-1,y0=1-2*safe.bottom/height,y1=1-2*safe.top/height,tangent=Math.max((maxX-minX)/(aspect*(x1-x0)),(maxY-minY)/(y1-y0))*1.02,cx=(minX+maxX)/2-tangent*aspect*(x0+x1)/2,cy=(minY+maxY)/2-tangent*(y0+y1)/2;
 return {fov:2*Math.atan(tangent)*180/Math.PI,offsetX:cx*width/(2*tangent*aspect),offsetY:-cy*height/(2*tangent),safe,bounds:{minX,maxX,minY,maxY},tangent};
}
export function railCameraFov(stage,tops,viewport){return railCameraFrame(stage,tops,viewport).fov;}
