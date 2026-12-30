'use strict';
const {withGame,finish,errorsOf}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  const issues=await page.evaluate(()=>{
    settings.quality='baixo';APP.noLock=true;
    const f=[],ids=arr=>arr.map(e=>e.id).sort().join(',');
    for(const late of [true,false]){
      startPlaying(null,'21');
      const e=G.enemies[0];
      e.wounds={legL:.46,legR:0,armL:0,armR:0};e.woundFloor={...e.wounds};
      G.flags.test={a:[1]};
      if(!late)raiseAlarm();
      checkpoint();
      const stored=readStoredCheckpoint().cp, frozen=JSON.stringify(G.cp);
      if(late)raiseAlarm();
      e.wounds.legL=1;e.woundFloor.legL=1;G.flags.test.a[0]=42;
      if(JSON.stringify(G.cp)!==frozen)f.push('checkpoint alterado na partida');
      if(stored.enemies.length!==(late?16:18))f.push('gravação incompleta');
      for(const source of [G.cp,stored]){
        startPlaying(source);
        if(ids(G.enemies)!==ids(stored.enemies)||G.alarm!==!late)f.push('reforços incorretos');
        if(G.enemies[0].wounds.legL!==.46)f.push('ferimento restaurado incorretamente');
        G.enemies[0].wounds.legL=.8;G.flags.test.a[0]=2;
        if(G.cp.enemies[0].wounds.legL!==.46||G.cp.flags.test.a[0]!==1)f.push('referências após retomar');
      }
    }
    // Aciona os eventos da missão sem simular deslocamento entre os objetivos.
    startPlaying(null,'21');
    const use=id=>W.interactables.find(i=>i.id===id).use();
    use('enter21');if(G.ending)f.push('entrada prematura na Prefeitura');
    use('cache21');
    if(G.player.nades<6||obj('cache21').state!=='done')f.push('garagem');
    for(const h of G.refs.hts)htDamage(h,110);
    update21(.016);
    if(obj('ht21').state!=='done')f.push('semilagartas');
    const snap=readStoredCheckpoint().cp;
    startPlaying(snap);
    if(!G.refs.hts.every(h=>h.dead)||!G.flags.cache21)f.push('objetivos após restauração');
    for(const e of G.enemies)if(/^p[0-9]/.test(e.id))e.killInstant();
    update21(.016);
    if(obj('enter21').state!=='active'||W.doors.pref.state==='LOCKED')f.push('portão');
    use('enter21');
    if(!G.ending||obj('enter21').state!=='done')f.push('extração');
    return f;
  });
  finish('checkpoint 21, alarme antes e depois da gravação, memória e disco',issues.concat(errorsOf(logs)));
},{viewport:{width:480,height:270},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
