/** Rebuild the mechanical bust with node tools/eclipse.mjs. Coordinates in bind space. */
import * as T from '../src/vendor/three.module.min.js'
import {RoundedBoxGeometry} from '../src/vendor/geometries/RoundedBoxGeometry.js'
import {writeFileSync} from 'node:fs'
const V=(...a)=>new T.Vector3(...a), nodes=[], origins=[], batches=[]
const materials=['485d75','121b29','74899f','e87925','ff5706','42dcff'].map((hex,i)=>{
 const rgb=new T.Color('#'+hex).toArray()
 batches.push({positions:[],normals:[],bones:[],weights:[]})
 return {pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:i>=4?0:.78,roughnessFactor:i===1?.23:.34},emissiveFactor:i>=4?rgb:[0,0,0]}
})
function joint(name,parent,...p){
 const id=nodes.length
 origins.push(V(...p))
 nodes.push({name,translation:origins[id].clone().sub(origins[parent]||V()).toArray()})
 if(parent!=null)(nodes[parent].children??=[]).push(id)
 return id
}
function part(j,m,g,p,r=[]){
 if(g.index) g=g.toNonIndexed()
 const q=r.isQuaternion?r:new T.Quaternion().setFromEuler(new T.Euler(...r))
 g.applyQuaternion(q).translate(...p)
 const b=batches[m]
 b.positions.push(...g.attributes.position.array)
 b.normals.push(...g.attributes.normal.array)
 for(let i=0;i<g.attributes.position.count;i++){b.bones.push(j,0,0,0);b.weights.push(1,0,0,0)}
}
const box=(j,m,p,s,r,bevel=.045)=>part(j,m,new RoundedBoxGeometry(...s,1,bevel),p,r)
function rod(j,m,a,b,r,t=r,n=10){
 const d=V(...b).sub(V(...a))
 part(j,m,new T.CylinderGeometry(t,r,d.length(),n),V(...a).lerp(V(...b),.5).toArray(),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
}
const ball=(j,m,p,r)=>part(j,m,new T.SphereGeometry(r,12,8),p)
const base=joint('Base',null,1.55,-3,0),body=joint('Thorax',base,1.55,-2.25,0)
rod(base,1,[1.55,-3.6,0],[1.55,-1,0],.82,.92)
for(let k=0;k<5;k++) box(base,k%2?0:1,[1.55,-3.1+.31*k,.49],[1.45+k*.08,.29,.72],[.15,0,0])
rod(body,1,[1.52,-2,0],[1.52,.27,0],.72,.81)
rod(body,0,[1.55,.29,0],[1.55,.51,0],.71,.52,24)
rod(body,2,[1.5,.1,0],[1.5,1.18,0],.41,.32)
for(let i=0;i<6;i++)rod(body,1,[1.5,.18+i*.145,0],[1.5,.28+i*.145,0],.445)
// Sweep faceted armor around the joint. Each row defines height,
// half-width, depth, longitudinal offset and the rake of the front edge.
function shell(j,m,x,rows,segments=24,arc=Math.PI) {
 const positions=[],indices=[]
 rows.forEach(([y,w,d,z=0,rake=0],i)=>{
   for(let k=0;k<=segments;k++){
     const angle=arc*(2*k/segments-1), front=Math.cos(angle)
     positions.push(x+w*Math.sin(angle),y-rake*Math.max(0,front)**3,z+d*front)
     if(i&&k){
       const c=i*(segments+1)+k,a=c-segments-2
       indices.push(a,a+1,c,a,c,c-1)
     }
   }
 })
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 part(j,m,geometry,[0,0,0])
}
shell(body,0,1.55,[[-1.78,.78,.7],[-1.45,.94,.77],[-.62,1.17,.76],[-.06,1.24,.71],[.29,1.14,.54],[.42,.5,.5]])
for(let i=0;i<3;i++){
 const y=-1.18+i*.5,w=1.18+i*.13,d=1.01+i*.043
 shell(body,0,1.55,[[y,w-.15,d-.12,0,.32],[y+.09,w,d,0,.33],[y+.44,w+.06,d+.01,0,.31],[y+.51,w-.04,d-.14,0,.31]],24,1.46)
 shell(body,i===2?5:2,1.55,[[y+.092,w,d+.006,0,.33],[y+.116,w+.004,d+.008,0,.33]],24,1.05)
}
for(const s of [-1,1]){
 for(let i=0;i<3;i++){
   const x=1.5+s*(.26+i*.09)
   rod(body,i===1?2:1,[x,.98,.12],[x+s*.26,.12,.44],.043)
 }
 for(let i=0;i<4;i++)box(body,1,[1.55+s*(.91+i*.063),-.055+i*.012,.886-i*.031],[.038,.16,.08],[0,s*.6,-s*.39])
}
for(const [radius,z,m] of [[.345,1.13,1],[.294,1.18,2],[.25,1.19,1],[.184,1.21,5],[.142,1.23,1],[.077,1.24,5]])
 rod(body,m,[1.55,-.64,.88],[1.55,-.64,z],radius,radius,12)
const head=joint('Head',body,1.48,.91,0)
const helm=(m,rows,arc)=>shell(head,m,1.48,rows,32,arc)
helm(1,[[.88,.23,.36,.12],[1.2,.55,.62,.09],[1.69,.76,.94,.06,.17],[2.11,.79,.92],[2.38,.61,.61],[2.54,.02,.02]])
helm(0,[[1.08,.15,.24,.48,.18],[1.28,.52,.66,.19,.21],[1.67,.76,.94,.1,.25],[1.73,.76,.94,.1,.25]])
helm(1,[[1.69,.78,.97,.09,.21],[1.99,.83,1.04,.07,.22]])
helm(4,[[1.85,.836,1.055,.076,.23],[1.91,.838,1.068,.076,.245]],1.43)
helm(0,[[1.932,.85,1.12,.04,.23],[1.99,.875,1.1,.04,.22],[2.32,.82,.97,-.04,.14],[2.51,.64,.79,-.1,.055],[2.61,.34,.54,-.14],[2.64,0,0,-.14]])
helm(2,[[1.936,.856,1.126,.04,.23],[1.956,.868,1.126,.04,.23]],1.56)
for(const s of [-1,1]){
 const x=1.48+s*.775
 for(const [off,r,m] of [[0,.36,1],[.045,.29,2],[.062,.254,1],[.072,.209,4],[.085,.184,0],[.1,.116,1]])
 rod(head,m,[x+s*(off-.14),1.76,-.23],[x+s*off,1.76,-.23],r,r,24)
 rod(head,0,[x,1.62,.06],[1.48+s*.38,1.13,.52],.18,.09,6)
 for(let i=0;i<4;i++)rod(head,2,[x-s*.05,1.7+i*.026,.25+i*.052],[x-s*.15,1.51+i*.026,.35+i*.052],.017)
}
for(const s of [-1,1]){
 const left=s<0, tag=left?'Lift':'Rest', x=1.55+s*1.47
 const a=[x,-.04,0],e=left?[.26,-2.52,1.12]:[3.55,-2.2,.12],w=left?[-.94,-1.65,1.64]:[3.29,-4.18,.7]
 const shoulder=joint(tag+'Shoulder',body,...a),elbow=joint(tag+'Elbow',shoulder,...e),hand=joint(tag+'Wrist',elbow,...w)
 ball(shoulder,1,a,.59)
 rod(shoulder,1,a,e,.28,.23)
 shell(shoulder,0,x,[[-.65,.57,.56],[-.52,.69,.69],[.06,.7,.74],[.38,.55,.62],[.54,.29,.41],[.58,0,0]],16)
 shell(shoulder,2,x,[[-.48,.698,.71],[-.43,.703,.72]],16)
 shell(shoulder,5,x,[[-.385,.704,.724],[-.357,.704,.724]],16,1.35)
 for(const [j,start,end] of [[shoulder,a,e],[elbow,e,w]]){
 const pt=k=>V(...start).lerp(V(...end),k).toArray()
 rod(j,1,start,end,.29,.21)
 rod(j,0,pt(.23),pt(.8),.475,.329,16)
 for(let i=0;i<3;i++)rod(j,i===1?3:2,pt(.78+i*.06),pt(.82+i*.06),.32-i*.027)
 rod(j,2,pt(.17),pt(.23),.44,.476,16)
 }
 ball(elbow,1,e,.395)
 ball(hand,1,w,.205)
 const p=left?[-1.31,-1.52,1.64]:[3.27,-4.54,.7]
 box(hand,0,p,[.79,.24,.78],[0,0,-.18],.095)
 if(left)box(hand,5,[-1.31,-1.386,1.64],[.4,.025,.39],[0,0,-.18])
 for(let f=0;f<5;f++){
 let parent=hand,pos=[p[0]-(f===4?.04:.32),p[1]+.06,p[2]+(f-1.5)*.195]
 for(let k=0;k<3;k++){
 const bone=joint(tag+'Finger'+f+'_'+k,parent,...pos)
 const end=[pos[0]-(f===4?.11:.19-k*.025),pos[1]+.055+k*.062,pos[2]+(f===4?.1:(f-1.5)*.023)]
 ball(bone,2,pos,.092)
 rod(bone,1,pos,end,.079)
 rod(bone,0,V(...pos).lerp(V(...end),.2).toArray(),V(...pos).lerp(V(...end),.82).toArray(),.1,.09,7)
 parent=bone;pos=end
 }
 }
}
// Rigid skinning: each mechanical plate follows a single joint.
const accessors=[],bufferViews=[],chunks=[]
let size=0
function add(data,type,count,extra={}){
 const bytes=Buffer.from(data.buffer)
 const bufferView=bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length})-1
 chunks.push(bytes);size+=bytes.length
 return accessors.push({bufferView,componentType:data instanceof Uint8Array?5121:5126,count,type,...extra})-1
}
const primitives=batches.map(({positions:p,normals,bones,weights},material)=>{
 const n=p.length/3,min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity)
 p.forEach((v,i)=>{const k=i%3;min[k]=Math.min(min[k],Math.fround(v));max[k]=Math.max(max[k],Math.fround(v))})
 return {material,attributes:{POSITION:add(new Float32Array(p),'VEC3',n,{min,max}),NORMAL:add(new Float32Array(normals),'VEC3',n),JOINTS_0:add(new Uint8Array(bones),'VEC4',n),WEIGHTS_0:add(new Float32Array(weights),'VEC4',n)}}
})
const joints=nodes.map((_,i)=>i)
const inverseBindMatrices=add(new Float32Array(origins.flatMap(p=>new T.Matrix4().makeTranslation(p.clone().negate()).toArray())),'MAT4',nodes.length)
nodes.push({name:'Eclipse',mesh:0,skin:0})
const gltf={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,nodes.length-1]}],nodes,skins:[{joints,inverseBindMatrices,skeleton:0}],meshes:[{primitives}],materials,accessors,bufferViews,buffers:[{byteLength:size}]}
const json=Buffer.from(JSON.stringify(gltf))
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
const header=(...a)=>Buffer.from(new Uint32Array(a).buffer)
writeFileSync(new URL('../assets/models/eclipse.glb',import.meta.url),Buffer.concat([header(0x46546c67,2,28+padded.length+size,padded.length,0x4e4f534a),padded,header(size,0x004e4942),...chunks]))

