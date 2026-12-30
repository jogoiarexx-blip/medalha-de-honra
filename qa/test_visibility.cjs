'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../js/vendor/three-r128.min.js');
function fixture(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(75,1,.05,260);
  camera.position.y=1.6;
  const material=new T.MeshBasicMaterial();
  const mesh=new T.Mesh(new T.BoxGeometry(4,3,1),Array(6).fill(material));
  mesh.userData.worldBlock=true;mesh.position.set(0,1.5,-4);scene.add(mesh);
  const wall={minX:-2,maxX:2,minY:0,maxY:3,minZ:-4.5,maxZ:-3.5,mesh,active:true};
  const root=new T.Group();scene.add(root);root.position.set(0,0,-9);
  const actor={h:{root}},renderer={shadowMap:{enabled:false,autoUpdate:true}};
  const ctx=vm.createContext({T,simTime:0,breezePhase:{},staticBatches:()=>()=>{},contactLayer:()=>()=>{},scene,camera,G:{actors:[actor]},APP:{state:'PLAYING'},W:{solids:[wall]},renderer,settings:{quality:'medio'}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/03b-visibility.js'),'utf8'),ctx);
  return {ctx,wall,root,actor,v:ctx.createVisibility()};
}
test('face opaca só oculta um volume inteiro, nos dois eixos',()=>{
  const {ctx,wall}=fixture(),cover=ctx.wallCoversActor,eye=ctx.camera.position;
  assert.ok(cover(eye,{x:0,y:0,z:-9},wall));
  assert.ok(cover({x:-7,y:1.6,z:-4},{x:30,y:0,z:-4},wall));
  for(const x of [4,-4])assert.ok(!cover(eye,{x,y:0,z:-9},wall));
  assert.ok(!cover(eye,{x:0,y:0,z:-2},wall));
  assert.ok(!cover(eye,{x:0,y:0,z:-9},{...wall,maxY:1.6}));
});
test('restaura o ator após renderização e ignora parede móvel, removida ou transparente',()=>{
  const {v,wall,root}=fixture();
  v.begin(.016);assert.equal(v.stats.covered,1);assert.equal(root.visible,false);
  v.end();assert.equal(root.visible,true);
  for(const change of [()=>wall.mesh.position.x++,()=>{wall.mesh.position.x=0;wall.active=false;},()=>{wall.active=true;wall.mesh.material[0].transparent=true;}]){
    change();v.begin(.016);assert.equal(root.visible,true);v.end();
  }
});
test('preserva sombras e depuração, ignora cão e ator já oculto',()=>{
  const {v,ctx,root,actor}=fixture(),map=ctx.renderer.shadowMap;
  map.enabled=true;
  v.begin(1/60);assert.equal(map.autoUpdate,true);assert.ok(root.visible);v.end();
  v.begin(1/60);assert.equal(map.autoUpdate,false);assert.ok(!root.visible);v.end();
  assert.ok(map.autoUpdate);
  ctx.settings.quality='alto';v.begin(.016);assert.ok(root.visible);v.end();
  root.position.z=7;map.enabled=false;ctx.APP.debug=true;
  v.begin(.016);assert.ok(root.visible);v.end();
  ctx.APP.debug=false;actor.dogMesh=true;v.begin(.016);assert.ok(root.visible);v.end();
  actor.dogMesh=false;v.begin(.016);assert.equal(v.stats.outside,1);v.end();
  root.visible=false;v.begin(.016);v.end();assert.ok(!root.visible);
});
