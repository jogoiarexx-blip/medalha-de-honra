'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../js/vendor/three-r128.min.js');
function fixture(){
  const V3=(...args)=>new T.Vector3(...args),camera=new T.PerspectiveCamera(75,1,.05,260);
  const meshes=[];
  const ctx=vm.createContext({T,V3,MAT_HQ:true,hm:()=>new T.MeshLambertMaterial(),camera,
    mulberry32:()=>()=>.5,scene:new T.Scene(),G:{},
    instanced(geo,mat,list){
      const im=new T.InstancedMesh(geo,mat,list.length);
      list.forEach(([x,y,z],i)=>im.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)));
      meshes.push(im);return im;
    }});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/03a-surface-detail.js'),'utf8'),ctx);
  return {ctx,meshes};
}
test('blocos preservam o material, a distância e a normal de cada face dos tiros',()=>{
  const {ctx}=fixture(), base=new T.MeshPhongMaterial(), roof=base.clone(), inside=base.clone();
  for(const materials of [Array(6).fill(base),[base,inside,roof,base,base,inside]]){
    const g=new T.BoxGeometry(3,5,7,2,3,4),m=new T.Mesh(g,materials);
    const read=()=>['x','y','z'].flatMap(axis=>[-1,1].map(sign=>{
      const origin=new T.Vector3(); origin[axis]=sign*10;
      const hit=new T.Raycaster(origin,origin.clone().normalize().negate()).intersectObject(m)[0];
      return [materials[hit.face.materialIndex].uuid,hit.distance,hit.face.normal.toArray()];
    }));
    const before=read(); ctx.compactBlockGroups(g,materials);
    assert.equal(g.groups.length,new Set(materials).size);
    assert.equal(g.groups.reduce((n,row)=>n+row.count,0),g.index.count);
    assert.deepEqual(read(),before);
  }
});
test('floresta restaura tronco e copa ao virar, inclusive após zerar a contagem',()=>{
  const {ctx,meshes}=fixture();
  const trees=[-10,12,-204].map(z=>[0,2,z,1,6,1,0]);
  ctx.scene.fog=new T.FogExp2(0xffffff,.02);
  ctx.plantForest(trees,trees,true);
  const check=(yaw,expected)=>{
    ctx.camera.rotation.y=yaw;ctx.G.updateForest();
    for(const m of meshes){
      assert.equal(m.count,expected.length);
      const mat=new T.Matrix4();
      expected.forEach((z,i)=>{m.getMatrixAt(i,mat);assert.equal(mat.elements[14],z);});
    }
  };
  check(0,[-10]);check(Math.PI,[12]);check(Math.PI/2,[]);check(0,[-10]);
  ctx.scene.fog=null;check(0,[-10,-204]);check(Math.PI,[12]);
});
