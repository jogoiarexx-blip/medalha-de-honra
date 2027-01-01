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

test('lotes preservam bordas e índices de tiro, mesmo após falha no desenho',()=>{
  const {ctx,wall}=fixture();
  const code=fs.readFileSync(path.join(__dirname,'../js/03c-field-detail.js'),'utf8');
  vm.runInContext(code.slice(0,code.indexOf('function contactLayer')),ctx);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),60);
  mesh.userData.fixedSet=true;
  const mat=new T.Matrix4();
  for(let i=0;i<60;i++)mesh.setMatrixAt(i,mat.makeTranslation(i===59?5:0,1,-9));
  ctx.scene.add(mesh);
  const original=mesh.instanceMatrix.array;
  const v=ctx.createVisibility();
  const draw=(count)=>{
    try{
      v.begin(1/60);
      assert.equal(mesh.count,count);
      if(count===1){
        mesh.getMatrixAt(0,mat);
        assert.equal(mat.elements[12],5);
        assert.equal(v.stats.decor,59);
      }
    }finally{v.end();}
    assert.equal(mesh.count,60);
    assert.equal(mesh.instanceMatrix.array,original);
    mesh.getMatrixAt(0,mat);assert.equal(mat.elements[12],0);
  };
  draw(1);
  const version=mesh.instanceMatrix.version;
  draw(1);assert.equal(mesh.instanceMatrix.version,version);
  wall.mesh.material[0].transparent=true;draw(60);
  wall.mesh.material[0].transparent=false;draw(1);
  ctx.camera.rotation.y=Math.PI;draw(0);
  ctx.camera.rotation.y=0;ctx.renderer.shadowMap.enabled=true;draw(60);
  draw(1);
  assert.throws(()=>{try{v.begin(.01);throw Error('desenho');}finally{v.end();}},/desenho/);
  assert.equal(mesh.instanceMatrix.array,original);
  assert.equal(mesh.count,60);
  const ray=new T.Raycaster(new T.Vector3(0,1,0),new T.Vector3(0,0,-1));
  assert.equal(ray.intersectObject(mesh)[0].instanceId,0);
});

test('Alto atualiza o sol 30 vezes em 60 quadros, com passe completo na depuração',()=>{
  const {ctx,v,root}=fixture();
  ctx.settings.quality='alto';ctx.renderer.shadowMap.enabled=true;
  let passes=0;
  for(let i=0;i<60;i++){
    v.begin(1/60);
    if(v.stats.shadowRefresh)passes++;
    assert.equal(root.visible,v.stats.shadowRefresh);
    v.end();
  }
  assert.equal(passes,30);
  ctx.APP.debug=true;v.begin(.001);assert.ok(v.stats.shadowRefresh);v.end();
});

test('volume à frente ou parcialmente visível nunca é descartado nos quatro sentidos',()=>{
  const {ctx}=fixture();
  const eye=new T.Vector3(0,1,0);
  for(const axis of ['x','z'])for(const sign of [-1,1]){
    const wall={minX:-2,maxX:2,minY:0,maxY:3,minZ:-2,maxZ:2};
    wall[axis==='x'?'minX':'minZ']=4*sign-.5;
    wall[axis==='x'?'maxX':'maxZ']=4*sign+.5;
    const face=ctx.prepareFace({},eye,wall,axis==='x'?3.5:0,axis==='z'?3.5:0);
    const box=(depth,side,y=1)=>{
      const center=new T.Vector3(side,y,side);center[axis]=depth*sign;
      return new T.Box3().setFromCenterAndSize(center,new T.Vector3(1,1,1));
    };
    assert.ok(ctx.faceCoversBox(face,box(9,0)));
    for(const b of [box(3,0),box(9,4.5),box(9,-4.5),box(9,0,6)])
      assert.ok(!ctx.faceCoversBox(face,b));
  }
});
