'use strict';
// Exercita o equipamento em primeira pessoa sem depender de pickups nem alterar saves reais.
const {withGame,errorsOf,finish}=require('./lib/harness.cjs');
const fs=require('node:fs');
withGame(async({page,logs})=>{
  await page.evaluate(()=>{
    APP.noLock=true; settings.autoRes=false; startPlaying(null,'01'); MENU3D.on=false;
    G.player.holster=false; G.player.weapons=Object.keys(WEAPONS); updateCamera(.016);
  });
  const failures=[];
  const ids=await page.evaluate(()=>Object.keys(WEAPONS));
  for(const id of ids){
    const result=await page.evaluate(({id,capture})=>{
      const failures=[], check=(ok,label)=>{if(!ok)failures.push(id+': '+label);};
      const m=VM.models[id],w=WEAPONS[id],P=G.player,s=P.wpn;
      P.ammo[id]={mag:w.mag,reserve:w.mag};
      const a=P.ammo[id];
      if(P.cur!==id){
        switchWeapon(id);
        for(let i=0;i<36;i++) updatePlayerWeapon(1/60);
      }
      check(P.cur===id&&s.state==='READY'&&m.g.visible,'troca');
      P.adsT=0; updateCamera(.016); updateViewmodel(.016);
      check(m.mag.visible&&m.mag.position.distanceTo(m.magHome)<1e-5,'carregador ou projétil ausente');
      const draw=()=>{
        renderer.info.reset(); renderer.setRenderTarget(null);
        camera.updateMatrixWorld(true); renderer.clear(); renderer.render(vmScene,camera);
        return capture?canvas.toDataURL().split(',')[1]:null;
      };
      const hip=draw(),calls=renderer.info.render.calls;
      check(calls>0&&calls<=12,'custo de desenho '+calls);
      P.adsT=1;updateCamera(.016);updateViewmodel(.016);
      check(VM.root.visible===!w.scope,'visibilidade ao mirar');
      const aim=draw();
      if(w.scope){
        check(!$('#scope').hidden,'luneta ausente');
        P.holster=true;updateViewmodel(.016);
        check($('#scope').hidden,'luneta ao guardar a arma');
        P.holster=false;
      }
      P.adsT=0; updateCamera(.016); updateViewmodel(.016);
      s.cd=0; input.firePressed=true; updatePlayerWeapon(1/60); input.firePressed=false;
      updateViewmodel(.016);
      check(a.mag===w.mag-1,'consumo por tiro');
      check(AudioSys.field.bank.has(w.rocket?'rocket':id),'efeito de disparo');
      updateAmmo(P,w,a);
      check($('#magNum').textContent===String(a.mag),'contador');
      if(!a.mag)check($('#ammoPanel').classList.contains('empty'),'aviso de carregador vazio');
      check(VM.flash.visible===!w.silent,'clarão');
      if(VM.flash.visible){
        const tip=m.muzzle.position.clone().applyQuaternion(m.g.quaternion).add(m.g.position);
        check(VM.flash.position.distanceTo(tip)<1e-6,'posição do clarão');
      }
      if(w.bolt||w.rocket) check(!m.mag.visible,'projétil fantasma');
      startReload();
      let moved=false;
      for(let i=0;i<Math.ceil(60*w.reload.end)+2;i++){
        updatePlayerWeapon(1/60); updateViewmodel(1/60);
        if(i===Math.floor(30*w.reload.end)){
          updateAmmo(P,w,a);
          check($('#ammoPanel').classList.contains('working')&&Math.abs(parseFloat($('#magFill').style.transform.slice(7))-.5)<.025,'progresso');
        }
        if(m.mag.position.distanceTo(m.magHome)>.05) moved=true;
      }
      check(moved&&s.state==='READY'&&m.mag.visible,'animação de recarga');
      check(a.mag===w.mag&&a.reserve===w.mag-1,'conservação da munição');
      check(!VM.flash.visible&&m.mag.position.distanceTo(m.magHome)<1e-5,'repouso');
      m.g.updateMatrixWorld(true);
      m.g.traverse(o=>check(o.matrixWorld.elements.every(Number.isFinite),'matriz inválida'));
      return {failures,hip,aim,calls};
    },{id,capture:!!process.env.QA_WEAPON_SHOTS});
    if(result.hip){
      fs.mkdirSync('qa-shots',{recursive:true});
      for(const type of ['hip','aim']) fs.writeFileSync('qa-shots/'+id+'-'+type+'.png',Buffer.from(result[type],'base64'));
    }
    failures.push(...result.failures);
    console.log(id,result.calls);
  }
  failures.push(...errorsOf(logs));
  finish('armas em primeira pessoa',failures,ids.length+' modelos, troca, mira, disparo, clarão e recarga');
},{initScript:()=>{window.requestAnimationFrame=()=>0;},viewport:{width:960,height:540}}).catch(e=>{console.error(e);process.exit(1);});
