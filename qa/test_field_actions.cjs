'use strict';
const {withGame,errorsOf,finish}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  await page.evaluate(()=>{
    APP.noLock=true;settings.quality='medio';startPlaying(null,'01');MENU3D.on=false;
  });
  await page.waitForFunction(()=>AudioSys.field.bank.size===22,null,{polling:80,timeout:20000});
  const failures=await page.evaluate(()=>{
    const issues=[];
    const loaded=AudioSys.field.bank.get('explosion');
    const P=G.player;
    updateCamera(.016);updateViewmodel(.016);
    const where=P.pos.clone().add(V3(0,.2,-3));
    FX.flash(where);updateViewmodel(.016);
    if(!G.flashLight.intensity||G.flashLight.position.distanceTo(where)>.001)issues.push('luz do disparo');
    explode(where,{kind:'nade',r:2,dmgE:0,dmgP:0,src:'player'});
    FX.update(.016);
    if(FX.chips.count<20||FX.chips.count>180||!FX.chips.isInstancedMesh)issues.push('lote da explosão');
    if(AudioSys.field.bank.get('explosion')!==loaded)issues.push('efeito recriado');
    for(const k of ['stone','wood','metal']){
      worldImpact(where,V3(0,0,1),k);
      if(!FX.decals[FX.di].material.map)issues.push('marca '+k);
    }
    renderFrame(true,.016);
    for(let i=0;i<210;i++)FX.update(1/60);
    if(FX.chips.count||FX.sprites.some(s=>s.sp.visible))issues.push('efeitos não expiraram');
    // Ensaio de decisão sem obstáculos. Os dados ficam nesta página de teste.
    W.solids=[];W.walk=[];G.enemies=G.enemies.slice(0,2);
    const [a,b]=G.enemies;
    for(const e of [a,b]){
      e.state='COMBAT';e.hasWeapon=true;e.hp=90;e.officer=false;e.def={};e.pos.set(0,0,0);
      e.suppression=0;e.armored=false;e.canSeeTarget=false;e.dead=false;
    }
    G.diff='soldado';a.pos.x=3;a.canSeeTarget=true;a.lastKnown={x:0,z:-13};b.lastKnown=null;
    relayContact(a);
    if(!b.lastKnown||b.lastKnown.z!==-13||!(b.flankUntil>simTime)||Math.abs(b.goal.x)<3)issues.push('comunicação e flanco');
    if(a.flankUntil>simTime)issues.push('sem cobertura do parceiro');
    P.pos.set(0,0,1);P.yaw=0;
    if(!clearAllyLane(b,P,.05)||Math.abs(b.pos.x)<.01)issues.push('desvio do aliado');
    return issues;
  });
  finish('efeitos, luzes, pré-carga, flanco, comunicação e desvio',failures.concat(errorsOf(logs)));
},{viewport:{width:480,height:270},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
