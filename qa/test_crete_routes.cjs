'use strict';
// Percurso em passos fixos com IA parada. Movimento por input e interações
// por mira e tecla. Não teleporta o jogador nem força missionComplete().
const {withGame,errorsOf,finish}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  for(const id of ['10','11']){
    const result=await page.evaluate(id=>{
      APP.noLock=true;settings.quality='baixo';settings.autoRes=false;
      startPlaying(null,id);
      const check=(v,why)=>{if(!v)throw Error(id+' '+why+' '+G.player.pos.toArray().join(','));};
      for(const e of G.enemies)check(!insideSolid(e.pos.x,e.pos.z,.32),'spawn '+e.id);
      const dt=1/60;
      let distance=0;
      function walk(...pts){
        const P=G.player;
        P.yaw=0;
        for(const [x,z] of pts){
          for(let k=0;k<2100;k++){
            const dx=x-P.pos.x,dz=z-P.pos.z,d=Math.hypot(dx,dz);
            if(d<.09)break;
            input.mx=dx/Math.max(.65,d);input.mz=-dz/Math.max(.65,d);
            const last=P.pos.clone();updatePlayer(dt);distance+=last.distanceTo(P.pos);
          }
          input.mx=input.mz=0;
          check(Math.hypot(x-P.pos.x,z-P.pos.z)<.12,'trecho bloqueado até '+x+','+z);
        }
        for(let k=0;k<25;k++)updatePlayer(dt);
      }
      function aim(p){
        camera.position.copy(G.player.pos);camera.position.y+=1.6;camera.lookAt(p);
      }
      function use(key){
        const it=W.interactables.find(i=>i.id===key);
        aim(it.pt());input.use=false;updateInteraction(dt);
        check(curInteract===it,'sem interação com '+key+' (atual '+curInteract?.id+')');
        input.use=true;
        for(let k=0;k<Math.ceil((it.hold?.()||0)*60)+2;k++)updateInteraction(dt);
        input.use=false;updateInteraction(dt);
      }
      function photo(key){
        const target=W.photo.find(t=>t.id===key);
        aim(target.pos);takePhoto();check(target.taken,'foto '+key);
      }
      function load(){
        const s=readStoredCheckpoint();
        check(s.cp&&!s.repaired.length,'checkpoint inválido');
        const pos=G.player.pos.clone();
        startPlaying(s.cp);
        check(G.player.pos.distanceTo(pos)<.1,'posição após recarga');
      }
      const connected=(x,z)=>!!astar(nearestNode(G.player.pos.x,G.player.pos.z),nearestNode(x,z));
      if(id==='10'){
        check(connected(95,-3),'central sem navegação');
        walk([1.4,45.6],[21,45.6],[21,31],[14,31]);photo('crates10');
        walk([74,31],[74,14],[95,14],[95,-3.4]);
        use('power10');load();
        check(G.sl.lamp.broken&&!G.refs.power.pilot.visible&&obj('power10').state==='done','central');
        walk([95,-1.6],[74,-1.6],[74,-9.8],[53,-9.8],[53,-11],[43,-11],[43,-5.6]);
        use('van');check(G.flags.vanDone,'furgão');
        walk([43,-3.5],[34,-3.5],[27,-3.5],[-8.5,-3.5],[-8.5,-21],[-6.8,-21.4]);
        use('ledger');closeDoc();walk([-10.8,-21.3]);use('bull');
        walk([-8.5,-21],[-8.5,-6],[-15.2,-6],[-15.2,-9]);photo('ammo10');
        walk([-16.5,-8.35],[-17.4,-8.35],[-18.09,-8.35],[-18.09,-9],[-20.6,-9]);use('charge10');
        check(G.flags.evN===4&&G.flags.armed,'provas e carga');
        walk([-18.09,-9],[-18.09,-8.35],[-16.5,-8.35],[-15.2,-9],[-15.2,-6],[-8.5,-6],[-8.5,-12],[9.5,-12],[9.5,-32],[38,-32],[61,-32],[61,-45]);
        for(let k=0;k<6400&&!G.flags.boomed;k++)update10(dt);
        check(G.flags.boomed,'relógio');use('manolis');
      }else{
        update11(dt);
        check(connected(-74,36),'paiol sem navegação');
        walk([-74,76],[-74,68],[-74,60],[-74,36.4]);use('cache11');load();
        check(G.flags.charges11===3&&!G.refs.cache.visible,'carga de reserva');
        walk([-74,37],[-80,37],[-80,10.5],[-54,10.5],[-54,12],[-39,12],[-39,7]);use('gc0');
        walk([-39,12],[-28,12]);updateGuns11(8.1);updateGuns11(1);
        check(obj('guns').text.includes('1/3')&&!G.refs.guns[0].stack.solid.active,'primeira bateria');
        walk([1,12],[1,5]);use('gc1');walk([1,12],[14,12]);checkpoint();load();
        check(G.refs.guns[1].state==='ARMED'&&G.flags.charges11===1&&obj('guns').marker.x===40,'carga em curso');
        updateGuns11(8.1);updateGuns11(1);
        walk([41,12],[41,7]);use('gc2');walk([41,12],[55,12]);updateGuns11(8.1);updateGuns11(1);
        check(obj('guns').state==='done'&&obj('cove').state==='active','enseada');
        walk([57.5,12],[57.5,-19],[57.5,-28.4],[52,-28.4]);
        G.ally.downed=true;use('dinghy');check(!G.ending,'embarcou sem aliado');
        G.ally.downed=false;use('dinghy');
      }
      check(G.ending&&!G.player.dead,'extração');
      return {id,distance:Math.round(distance),objectives:G.objectives.map(o=>o.id+'='+o.state)};
    },id);
    console.log(result);
    await page.waitForFunction(()=>APP.state==='RESULTS',null,{timeout:30000});
  }
  await page.evaluate(()=>{
    startPlaying(null,'11');update11(.01);
    const use=id=>W.interactables.find(i=>i.id===id).use();
    const check=(v,why)=>{if(!v)throw Error(why);};
    use('cache11');use('cache11');check(G.flags.charges11===3,'recompensa duplicada');
    const old=snapshot();delete old.flags.battery11;delete old.flags.cache11;delete old.obj.cache11;
    old.flags.charges11=2;
    startPlaying(old);check(obj('cache11').state==='active'&&G.refs.cache.visible,'checkpoint anterior');
    raiseAlarm();check(obj('quiet11').state==='failed','objetivo de sigilo');
    G.flags.charges11=0;G.player.nades=1;use('gc1');
    const stack=G.refs.guns[0].stack;
    onExplode11(V3(stack.x,Y11+.5,stack.z),{kind:'shell',r:3});
    checkpoint();startPlaying(readStoredCheckpoint().cp);
    check(G.refs.guns[0].stack.state==='BURN'&&G.refs.guns[1].state==='ARMED','incêndio e granada');
    updateGuns11(4);
    check(G.player.nades===0&&obj('guns').text.includes('2/3')&&obj('guns').marker.x===40,'alternativas de sabotagem');
    G.flags.convT=601;update11(.1);check(obj('convoy').state==='failed','fim da janela do comboio');
    use('dinghy');check(!G.ending,'extração antecipada');
  });
  finish('Rotas de Creta',errorsOf(logs),'movimento, mira, objetivos e extração com IA parada e temporizadores avançados');
},{viewport:{width:640,height:360}}).catch(e=>{console.error(e);process.exitCode=1;});
