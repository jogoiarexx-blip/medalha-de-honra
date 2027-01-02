'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../js/vendor/three-r128.min.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function fixture(){
  const ctx=vm.createContext({T,console,Math,Set,V3:(...a)=>new T.Vector3(...a),clamp:T.MathUtils.clamp,lerp:T.MathUtils.lerp,
    W:{walk:[],solids:[],doors:{},lamps:[],pickups:[],nav:{nodes:[{x:0,z:5}]}},buildNav(){},
    G:{player:{pos:new T.Vector3(),yaw:0},ally:{pos:new T.Vector3()},objectives:[],stats:{},enemies:[],level:{},diff:'soldado'},
    save:{player:{x:0,z:0,hp:80,yaw:0,cur:'pistol',weapons:['pistol'],ammo:{pistol:{mag:8,reserve:12}}},obj:{},flags:{},doors:{},lamps:[],taken:[],enemies:[],ally:{x:0,z:5,mode:'WAIT',hp:120,joined:true,hidden:false}},
  });
  const w=read('js/03-world.js');vm.runInContext(w.slice(w.indexOf('function slab('),w.indexOf('/* --- luz ambiente')),ctx);
  vm.runInContext(read('js/06-actors.js'),ctx);
  const h=read('js/12-combat-extensions.js');vm.runInContext(h.slice(h.indexOf('function heightAt('),h.indexOf('function segClear2DH(')),ctx);
  const m=read('js/08-mission-framework.js');vm.runInContext(m,ctx);
  vm.runInContext('G=globalThis.G;',ctx);
  return {ctx,run:s=>vm.runInContext(s,ctx)};
}
const cases=[
 ['vertical de cima',[0,5,0],[0,-1,0],10,3.2],
 ['vertical de baixo',[0,-2,0],[0,1,0],10,2],
 ['vertical fora do raio',[1,5,0],[0,-1,0],10,-1],
 ['limite antes da cabeça',[0,5,0],[0,-1,0],3,-1],
 ['horizontal lateral',[0,1,5],[0,0,-1],10,4.5],
 ['acima sem cruzar corpo',[0,3,5],[0,0,-1],10,-1],
 ['origem dentro',[0,1,0],[0,0,1],10,0],
 ['direção vazia',[0,1,0],[0,0,0],10,-1],
 ['tangente',[.5,1,5],[0,0,-1],10,5],
 ['afastando',[0,1,5],[0,0,1],10,-1],
 ['quase vertical',[0,5,0],[1e-10,-1,0],10,3.2],
 ['fronteira no alcance',[0,5,0],[0,-1,0],3.2,3.2],
];
for(const [name,o,d,max,want] of cases)test('cilindro: '+name,()=>{
 const f=fixture();f.ctx.o=new T.Vector3(...o);f.ctx.d=new T.Vector3(...d);
 const t=f.run(`rayCylinder(o,d,${max},0,0,.5,0,1.8)`);
 assert.ok(Math.abs(t-want)<1e-9,`${name}: ${t} em vez de ${want}`);
});
test('cilindro oblíquo entra pelo topo antes da lateral',()=>{
 const f=fixture();f.ctx.o=new T.Vector3(0,5,0);f.ctx.d=new T.Vector3(.1,-1,0).normalize();
 assert.ok(Math.abs(f.run('rayCylinder(o,d,10,0,0,.5,0,1.8)')-3.2*Math.sqrt(1.01))<1e-9);
});
for(const mode of ['WAIT','FOLLOW'])test('save antigo sem Y restaura aliado no piso: '+mode,()=>{
 const f=fixture();f.ctx.save.ally.mode=mode;
 f.run('W.walk.push({active:true,minX:-2,maxX:2,minZ:4,maxZ:6,maxY:3}); applySave(save);');
 assert.equal(f.run('G.ally.pos.y'),3);assert.equal(f.run('G.ally.pos.z'),5);assert.equal(f.run('G.ally.mode'),mode);
 assert.equal(f.run('G.ally.hp'),120);assert.equal(f.run('G.player.ammo.pistol.mag'),8);
 if(mode==='WAIT')assert.equal(f.run('G.ally.waitPos.z'),5);
 assert.equal(Object.hasOwn(f.ctx.save.ally,'y'),false);
});
test('aliado preso se recupera no piso do ponto de navegação',()=>{
 const f=fixture();f.run('W.walk.push({active:true,minX:-2,maxX:2,minZ:4,maxZ:6,maxY:3}); Ally.prototype.recover.call(G.ally);');
 assert.equal(f.run('G.ally.pos.y'),3);assert.equal(f.run('G.ally.pos.z'),5);
});

test('índice espacial mantém ordem, tolerância e posições dos móveis',()=>{
  const {ctx,run}=fixture(),solids=ctx.W.solids;
  const box=x=>({minX:x,maxX:x+.5,minZ:-1,maxZ:1,minY:0,maxY:2,active:true});
  for(let i=0;i<70;i++)solids.push(box(i+40));
  solids[31]=box(4);solids[32]=box(4);solids[63]=box(4);
  for(const [i,key] of ['door','truck','tank','mobile'].entries())solids[i][key]=true;
  run('buildSolidIndex()');
  const hit=()=>ctx.segFirst(0,1,0,3.9999,1,0)?.solid;
  assert.equal(hit(),solids[31]);
  solids[31].active=false;
  assert.equal(hit(),solids[32]);
  assert.equal(ctx.segFirst(0,1,0,8,1,0,s=>{
    ctx.segFirst(200,1,200,210,1,210);
    return s!==solids[32];
  }).solid,solids[63]);
  for(let i=0;i<4;i++){
    Object.assign(solids[i],box(1));
    assert.equal(hit(),solids[i]);
    solids[i].active=false;
  }
  assert.equal(ctx.segClear2D(0,0,3.7,0,.35,true),false);
  solids.push(box(2));
  assert.equal(hit(),solids.at(-1));
  ctx.W.solids=[box(3)];
  assert.equal(hit(),ctx.W.solids[0]);
});

test('empurrões consecutivos podem sair da faixa inicial no mesmo passo',()=>{
  const {ctx,run}=fixture(),src=read('js/03-world.js');
  vm.runInContext(src.slice(src.indexOf('function resolveCircle('),src.indexOf('function slab(')),ctx);
  const wall=(a,b)=>({active:true,minX:a,maxX:b,minY:0,maxY:4,minZ:-40,maxZ:40});
  ctx.W.solids=[wall(-18,9),wall(9.1,9.4),wall(9.6,9.75)];
  const p={x:0,z:0},q={...p};
  ctx.resolveCircle(p,.35,0,1.7);
  run('buildSolidIndex()');
  ctx.resolveCircle(q,.35,0,1.7);
  assert.deepEqual(q,p);
  assert.equal(q.x,10.1);
});

test('rotas com escadas reaproveitam amostras após trajetos longos',()=>{
  const {ctx,run}=fixture(),src=read('js/12-combat-extensions.js');
  vm.runInContext(src.slice(src.indexOf('function segClear2DH('),src.indexOf('Actor.prototype.limbW')),ctx);
  const step={active:true,walk:true,minX:1,maxX:2,minZ:-2,maxZ:2,minY:0,maxY:.35};
  ctx.W.walk=[step];ctx.W.solids=[step];
  run('buildSolidIndex()');
  assert.equal(ctx.segClear2D(-150,0,160,0,.3,true),true);
  step.maxY=.5;
  assert.equal(ctx.segClear2D(0,0,3,0,.3,true),false);
  step.active=false;
  assert.equal(ctx.segClear2D(0,0,3,0,.3,true),true);
});
