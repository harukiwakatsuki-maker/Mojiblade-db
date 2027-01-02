import * as THREE from './vendor/three.js';
import {stageSurfaceHeight} from './stages.js';
import {jumpPadCenters,jumpPadLift} from './jump-pads.js';
export function createJumpPads(stage){
 if(!stage.jumpPads)return null;
 const group=new THREE.Group();group.name='jump-pads';const plates=[],centers=jumpPadCenters(stage),radius=stage.jumpPads.radius,thickness=.14;
 // All four mechanisms share meshes/materials. Local +z points out of the bowl;
 // a sampled curved top stores flush into the floor rather than hovering over it.
 const pad=centers[0],a=Math.atan2(pad.z,pad.x),c=Math.cos(a),s=Math.sin(a);
 const floor=(x,z)=>stageSurfaceHeight(stage,pad.x+s*x+c*z,pad.z-c*x+s*z)-pad.y;
 const green=new THREE.MeshStandardMaterial({color:0xb2ec35,roughness:.44,side:THREE.DoubleSide}),darkGreen=new THREE.MeshStandardMaterial({color:0x286b16,roughness:.58,side:THREE.DoubleSide}),wellMaterial=new THREE.MeshStandardMaterial({color:0x253028,roughness:.78,side:THREE.DoubleSide}),steel=new THREE.MeshStandardMaterial({color:0xe0e6d8,metalness:.12,roughness:.42}),pistonMaterial=new THREE.MeshStandardMaterial({color:0x57684e,metalness:.65,roughness:.38});
 const geometries=[],materials=[green,darkGreen,wellMaterial,steel,pistonMaterial];
 function geometry(vertices,indices){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));if(indices)g.setIndex(indices);g.computeVertexNormals();geometries.push(g);return g;}
 function surface(inner,outer,offset){const vertices=[],indices=[],segments=64,rings=8;for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2,r=inner+(outer-inner)*j/rings,x=r*Math.cos(a),z=r*Math.sin(a);vertices.push(x,floor(x,z)+offset,z);if(j<rings&&i<segments){const k=j*(segments+1)+i,n=k+segments+1;indices.push(k,n,k+1,k+1,n,n+1);}}return geometry(vertices,indices);}
 const topGeometry=surface(0,radius,.044),rimGeometry=surface(radius-.045,radius,.049),baseGeometry=surface(0,radius+.015,.031);
 const sideVertices=[],sideIndices=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,x=radius*Math.cos(a),z=radius*Math.sin(a),y=floor(x,z)+.044;sideVertices.push(x,y,z,x,y-thickness,z);if(i<64){const k=i*2;sideIndices.push(k,k+1,k+2,k+1,k+3,k+2);}}
 const sideGeometry=geometry(sideVertices,sideIndices),bottomGeometry=surface(0,radius,.044-thickness);
 const arrows=[];for(const u of [-.18,.14]){const shape=[[-.23,u+.1],[0,u-.12],[.23,u+.1],[.23,u-.015],[0,u-.24],[-.23,u-.015]];for(const i of [0,1,5,1,4,5,1,2,4,2,3,4]){const [x,z]=shape[i];arrows.push(x,floor(x,z)+.057,z);}}
 const arrowGeometry=geometry(arrows);
 class Coil extends THREE.Curve{getPoint(t,target=new THREE.Vector3()){const a=t*Math.PI*8;return target.set(Math.cos(a)*.31,t,Math.sin(a)*.31);}}
 const coilGeometry=new THREE.TubeGeometry(new Coil(),96,.035,6,false),pistonGeometry=new THREE.CylinderGeometry(.095,.095,1,12),mountGeometry=new THREE.CylinderGeometry(.39,.39,.045,32);geometries.push(coilGeometry,pistonGeometry,mountGeometry);
 for(const center of centers){
  const mechanism=new THREE.Group();mechanism.name='jump-mechanism-'+center.index;mechanism.position.set(center.x,center.y,center.z);mechanism.rotation.y=Math.PI/2-Math.atan2(center.z,center.x);
  const plate=new THREE.Group();plate.name='jump-pad-'+center.index;
  for(const [g,m,name] of [[topGeometry,green,'plate-top'],[rimGeometry,darkGreen,'plate-rim'],[sideGeometry,darkGreen,'plate-side'],[bottomGeometry,darkGreen,'plate-bottom'],[arrowGeometry,darkGreen,'direction-mark']]){const mesh=new THREE.Mesh(g,m);mesh.name=name;mesh.castShadow=name==='plate-side';mesh.receiveShadow=false;plate.add(mesh);}
  const base=new THREE.Mesh(baseGeometry,wellMaterial);base.name='recessed-housing';base.receiveShadow=true;
  const spring=new THREE.Mesh(coilGeometry,steel);spring.name='coil-spring';spring.position.y=.05;spring.castShadow=true;
  const piston=new THREE.Mesh(pistonGeometry,pistonMaterial);piston.name='center-piston';piston.castShadow=true;
  const mount=new THREE.Mesh(mountGeometry,pistonMaterial);mount.name='spring-seat';mount.position.y=.048;
  spring.visible=false;piston.visible=false;mount.visible=false;mechanism.add(base,mount,spring,piston,plate);group.add(mechanism);plates.push({plate,spring,piston,mount});
 }
 return {group,update(battle){for(const [i,p]of plates.entries()){const at=battle?.jumpPadTimes?.[i],lift=at==null?0:jumpPadLift(stage,battle.time-at),height=Math.max(0,lift-thickness-.006);p.plate.position.y=lift;p.spring.visible=p.piston.visible=p.mount.visible=height>.015;p.spring.scale.y=Math.max(.001,height);p.piston.scale.y=Math.max(.001,height);p.piston.position.y=.05+height/2;}},dispose(){group.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
