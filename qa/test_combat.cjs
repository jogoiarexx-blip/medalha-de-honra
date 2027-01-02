'use strict';
// Three.js/raycast e rotinas reais, com fronteiras de áudio/UI e atores mínimos.
// Não valida animação, navegador nem trajeto das fases.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),T=require('../js/vendor/three-r128.min.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function fixture(){
  const sounds=[],markers=[],tags=[],shotLogs=[], scene=new T.Scene();
  const ctx=vm.createContext({T,Math,Set,console,scene,settings:{helmetSave:true,hitmarkers:true},CHEATS:{oneshot:false},
    UP:new T.Vector3(0,1,0),V3:(...v)=>new T.Vector3(...v),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:T.MathUtils.lerp,
    W:{shootables:[],solids:[],glass:[]},G:{player:{pos:new T.Vector3(100,0,100),dead:false,vx:0,vz:0},enemies:[],flags:{},stats:{hits:0,heads:0,helmets:0}},
    AudioSys:{play:id=>sounds.push(id)},FX:{burst(){},puff(){},tracer(){},flash(){}},
    hitMarker:k=>markers.push(k),headTag:()=>tags.push('head'),limbTag:t=>tags.push(t),logShot:(...args)=>shotLogs.push(args),lastShotLog(){},
    worldImpact(){},lightAt:()=>1,angDiff:()=>0,DEG:Math.PI/180,D:()=>({spread:0,dmg:1}),pStance:a=>a,
    hurtPlayer(){},emitNoise(){},glassAlongSeg(){},removeShootables(){},addProp(){},rnd:(a,b)=>(a+b)/2,
  });
  const core=read('js/00-core.js');vm.runInContext(core.slice(core.indexOf('const CFG='),core.indexOf('const QUALITY=')),ctx);
  vm.runInContext(core.slice(core.indexOf('const REGIONS=')),ctx);
  vm.runInContext(read('js/06-actors.js'),ctx);
  const world=read('js/03-world.js');vm.runInContext(world.slice(world.indexOf('function slab('),world.indexOf('/* --- luz ambiente')),ctx);
  const combat=read('js/07-player-combat.js');vm.runInContext(combat.slice(combat.indexOf('const raycaster=')),ctx);
  const run=s=>vm.runInContext(s,ctx);
  const target=(extra={})=>({hp:100,maxHp:100,isEnemy:true,dead:false,pos:new T.Vector3(0,0,-5),state:'COMBAT',calls:[],
    takeDamage(o){this.calls.push(o);this.hp-=o.dmg;return this.hp<=0;},...extra});
  const mesh=(char,z=-5,region='chest',extra={})=>{const m=new T.Mesh(new T.BoxGeometry(1,1,.2),new T.MeshBasicMaterial());m.position.set(0,1,z);m.userData={char,region,...extra};scene.add(m);ctx.W.shootables.push(m);return m;};
  const shot=()=>run("matricesFresh=false;resolveShot({shooter:'player',origin:V3(0,1,0),dir:V3(0,0,-1),weapon:{dmg:20,falloff:[20,45,.7]},shotId:1})");
  return {ctx,run,target,mesh,shot,sounds,markers,tags,shotLogs};
}
test('armadura mantém feedback metálico, sem som de carne nem acerto na cabeça',()=>{
  const f=fixture(),c=f.target();f.mesh(c,-5,'head',{armor:true});f.shot();
  assert.equal(c.calls.length,1);assert.equal(c.hp,96.8);
  assert.equal(f.markers.at(-1),'equip');assert.equal(f.sounds.filter(s=>s==='body').length,0);
  assert.equal(f.ctx.G.stats.heads,0);
});
test('dano de capacete que neutraliza alvo mostra neutralização uma vez',()=>{
  const f=fixture(),c=f.target({hp:1,helmetDur:1000,react:{hx:0,hz:0},staggerT:0,reactionT:0,aimPenalty:0});
  // weak round keeps the helmet attached: test only transferred damage, not drop physics.
  f.mesh(c,-5,'equipment',{equip:'helmet'});
  f.run("CFG.helmet.detachThreshold=1000;");f.shot();
  assert.equal(c.calls.length,1);assert.ok(c.hp<=0);
  assert.equal(f.markers.at(-1),'kill equip');assert.equal(f.ctx.G.stats.hits,1);assert.match(f.shotLogs.at(-1).at(-1),/neutralizado/);
});
test('peito e proxies sobrepostos recebem um único dano; cobertura bloqueia',()=>{
  const f=fixture(),c=f.target();f.mesh(c);f.mesh(c,-5.1,'abdomen');f.shot();
  assert.equal(c.calls.length,1);assert.equal(c.hp,80);
  const wall=f.mesh(null,-2);wall.userData={mat:'stone'};f.shot();
  assert.equal(c.calls.length,1,'atravessou parede');
});
test('percepção do aliado usa altura absoluta, mantendo postura agachada',()=>{
  const f=fixture();f.ctx.ally={pos:new T.Vector3(1,5,2),crouch:1,speedNow:0};
  const r=f.run('Ally.prototype.targetInfo.call(ally)');
  assert.equal(r.head,6.1);assert.equal(r.chest,5.8);
});
test('tiros inimigos acertam aliado elevado e não um cilindro fantasma no chão',()=>{
  for(const y of [1.2,6.2]){
    const f=fixture();f.ctx.G.ally={pos:new T.Vector3(0,5,-5),crouch:0,dead:false,downed:false,damage:0,takeDamage(o){this.damage+=o.dmg;}};
    f.ctx.shooter={pos:new T.Vector3(0,y,0),muzzleWorld:()=>new T.Vector3(0,y,0),ew:{spread:0,dmg:10,noise:0},aimPenalty:0,suppression:0,reactionT:-2,tgtKind:'ally'};
    f.run(`Enemy.prototype.fireAt.call(shooter,{x:0,z:-5,chest:${y},head:${y+.4}})`);
    assert.equal(f.ctx.G.ally.damage,y>5?8:0,`tiro na altura ${y}`);
  }
});
test('capacete que absorve dano mantém acerto metálico e conta um único impacto',()=>{
  const f=fixture(),c=f.target({helmetDur:1000,react:{hx:0,hz:0},staggerT:0,reactionT:0,aimPenalty:0});
  f.mesh(c,-5,'equipment',{equip:'helmet'});f.run('CFG.helmet.detachThreshold=1000;');f.shot();
  assert.equal(c.calls.length,1);assert.equal(c.hp,91);assert.equal(f.ctx.G.stats.hits,1);assert.equal(f.ctx.G.stats.heads,0);assert.equal(f.markers.at(-1),'equip');
});
test('armadura letal sinaliza neutralização metálica sem fingir headshot',()=>{
  const f=fixture(),c=f.target({hp:1});f.mesh(c,-5,'head',{armor:true});f.shot();
  assert.equal(f.markers.at(-1),'kill equip');assert.equal(f.ctx.G.stats.heads,0);assert.equal(c.calls.length,1);
});
test('tiro na arma pode desarmar e atingir corpo, mas aplica dano corporal uma vez',()=>{
  const f=fixture(),c=f.target({aimPenalty:0,hasWeapon:true,disarms:0,disarm(){this.hasWeapon=false;this.disarms++;}});
  f.ctx.Math=Object.create(Math);f.ctx.Math.random=()=>0;
  f.mesh(c,-4,'equipment',{equip:'weapon'});f.mesh(c,-5,'chest');f.shot();
  assert.equal(c.disarms,1);assert.equal(c.calls.length,1);assert.equal(c.hp,80);
});
test('capacete sem proteção preserva regra de neutralização e desprende uma vez',()=>{
  const f=fixture(),c=f.target({helmetState:'ATTACHED'});const m=f.mesh(c,-5,'equipment',{equip:'helmet'});
  const group=new T.Group();f.ctx.scene.add(group);group.attach(m);c.h={helmet:group,helmetMeshes:[m],scalp:{visible:false}};
  f.ctx.settings.helmetSave=false;f.shot();
  assert.equal(c.helmetState,'DETACHED');assert.equal(f.ctx.G.stats.helmets,1);assert.equal(c.calls.length,1);assert.equal(f.markers.at(-1),'kill head');
});

test('vidro quebra uma vez e permite atingir alvo sem duplicar o dano',()=>{
  const f=fixture(),src=read('js/12-combat-extensions.js');
  vm.runInContext(src.slice(src.indexOf('function breakGlass('),src.indexOf('function segAABB(')),f.ctx);
  const c=f.target();f.mesh(c);const pane=f.mesh(null,-2),g={id:'window',mesh:pane,broken:false,small:true,loud:10,solid:{active:true}};pane.userData={glass:g};
  f.shot();assert.equal(g.broken,true);assert.equal(g.solid.active,false);assert.equal(c.calls.length,1);assert.equal(c.hp,80);
  f.shot();assert.equal(c.calls.length,2);assert.equal(f.sounds.filter(x=>x==='glass').length,1);assert.equal(f.ctx.G.flags.glass.length,1);
});
test('cilindro do aliado acompanha agachamento e pisos abaixo do zero',()=>{
  for(const [floor,crouch,y,want] of [[5,1,5.8,8],[5,1,6.5,0],[-3,0,-2,8]]){
    const f=fixture();f.ctx.G.ally={pos:new T.Vector3(0,floor,-5),crouch,dead:false,downed:false,damage:0,takeDamage(o){this.damage+=o.dmg;}};
    f.ctx.shooter={pos:new T.Vector3(0,y,0),muzzleWorld:()=>new T.Vector3(0,y,0),ew:{spread:0,dmg:10,noise:0},aimPenalty:0,suppression:0,reactionT:-2,tgtKind:'ally'};
    f.run(`Enemy.prototype.fireAt.call(shooter,{x:0,z:-5,chest:${y},head:${y+.1}})`);
    assert.equal(f.ctx.G.ally.damage,want,JSON.stringify({floor,crouch,y}));
  }
});

test('lote de alvos descarta trajetórias distantes e volta ao teste exato ao mover',()=>{
  const {ctx,run}=fixture();
  const src=read('js/03c-field-detail.js');
  vm.runInContext(src.slice(0,src.indexOf('function contactLayer')),ctx);
  const group=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),2);
  group.userData.fixedSet=true;
  const transform=new T.Matrix4();
  group.setMatrixAt(0,transform.makeTranslation(10,0,-8));
  group.setMatrixAt(1,transform.makeTranslation(12,0,-8));
  ctx.scene.add(group);ctx.W.shootables.push(group);
  let tests=0;
  const exact=group.raycast;
  group.raycast=function(ray,hits){tests++;exact.call(this,ray,hits);};
  run('prepareShotBounds();staticBatches()');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  assert.equal(ray.intersectObject(group).length,0);assert.equal(tests,0);
  group.position.x=-12;group.updateMatrixWorld();
  assert.equal(ray.intersectObject(group)[0].instanceId,1);
  group.position.x=0;group.updateMatrixWorld();
  group.setMatrixAt(0,transform.makeTranslation(0,0,-5));group.instanceMatrix.needsUpdate=true;
  assert.equal(ray.intersectObject(group)[0].distance,4.5);
});

test('explosões reutilizam luzes e malhas sem misturar granadas simultâneas',()=>{
  const {ctx,run}=fixture(),src=read('js/10-heavy-weapons.js');
  Object.assign(ctx,{MAT_HQ:true,nadeAwareness(){},hm:()=>new T.MeshLambertMaterial(),BOX:(...s)=>new T.BoxGeometry(...s)});
  Object.assign(ctx.W,{nades:[],props:[],lamps:[],rockets:[]});
  Object.assign(ctx.G,{level:{},levelId:'06',combatT:0});
  Object.assign(ctx.G.player,{weapons:['pzf'],nades:2,shake:0,suppress:0});
  vm.runInContext(src.slice(src.indexOf('const NADE='),src.indexOf('function nadeAwareness(')),ctx);
  vm.runInContext(src.slice(src.indexOf('function prepareScorchMarks('),src.indexOf('function fireRocket(')),ctx);
  run('prepareCombatEffects()');
  const lights=()=>ctx.scene.children.filter(m=>m.isPointLight);
  const initial=lights();
  const launch=()=>run("spawnNade(V3(0,2,0),V3(1,0,0),'player','player')");
  const first=launch(),second=launch();
  assert.notEqual(first.mesh,second.mesh);
  assert.equal(first.mesh.children[0].geometry,second.mesh.children[0].geometry);
  first.fuse=0;run('updateNades(.016)');
  assert.equal(ctx.W.nades.length,1);assert.equal(ctx.W.nades[0],second);
  const third=launch();
  assert.equal(first.mesh,third.mesh);assert.notEqual(first,third);
  assert.equal(third.mesh.quaternion.w,1);assert.ok(!third.exploded&&third.fuse>0);
  for(let i=0;i<3;i++)assert.equal(ctx.fireLightAt(i,i,0),initial[i+1]);
  assert.equal(ctx.fireLightAt(3,0,0),null);
  assert.deepEqual(lights(),initial);
  second.fuse=third.fuse=0;run('updateNades(.016);updateNades(1)');
  assert.equal(ctx.W.nades.length,0);assert.equal(ctx.G.boomLight.intensity,0);
  assert.equal(ctx.G.projectiles.get('player').length,2);
});
