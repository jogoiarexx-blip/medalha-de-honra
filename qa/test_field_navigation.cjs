'use strict';
const {withGame,finish,errorsOf}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  const failures=await page.evaluate(()=>{
    const f=[];
    APP.noLock=true;settings.quality='baixo';startPlaying(null,'01');MENU3D.on=false;
    const P=G.player, r=CFG.player.radius;
    P.pos.set(0,0,0);P.yaw=0;
    W.solids=[{minX:r,maxX:r+.08,minY:0,maxY:4,minZ:-2,maxZ:2,active:true}];
    W.walk=[];G.enemies=[];
    const actor={pos:V3(-.1,4,0)};
    G.actors=[actor];updatePlayer(1/60);separateActor(actor);
    if(P.pos.x!==0||actor.pos.x!==-.1)f.push('contato entre andares');
    actor.pos.y=0;updatePlayer(1/60);separateActor(actor);
    if(Math.abs(P.pos.x)>.001||actor.pos.x>=-.1)f.push('empurrão junto à parede');
    G.actors=[];input.mx=1;P.stepAcc=0;
    for(let n=0;n<90;n++)updatePlayer(1/60);
    if(P.moving||P.stepAcc>.01||P.pos.x>.001)f.push('passos contra a parede');
    input.mx=0;
    startPlaying(null,'19');
    let hits=0;
    const target=id=>({id,pt:()=>V3(0,1.61,-1.4),label:()=>'Instalar carga na bancada de giroscópios (segure)',use:()=>hits++,r:2.5,hold:()=>1});
    W.solids=[];camera.position.set(0,1.61,0);camera.rotation.set(0,0,0);
    W.interactables=[target('a')];input.use=false;updateInteraction(0);
    input.use=true;updateInteraction(.8);
    W.interactables=[target('b')];updateInteraction(.3);
    if(hits||Math.abs(holdT-.3)>.001)f.push('progresso transferido');
    updateInteraction(.75);updateInteraction(1);
    if(hits!==1)f.push('uso repetido ou ausente');
    resetGameplayInput();
    if(holdT||curInteract||useLatch||!$('#prompt').hidden)f.push('ação pendente');
    input.use=true;updateInteraction(.5);updateHUD(.016);
    if(!$('.tbtns button.available')||!$('#prompt').classList.contains('timed'))f.push('indicadores de uso');
    return f;
  });
  for(const [width,height] of [[360,800],[568,320],[844,390]]){
    await page.setViewportSize({width,height});
    failures.push(...await page.evaluate(()=>{
      const r=$('#prompt').getBoundingClientRect(), f=[];
      if(!r.width||r.left<0||r.right>innerWidth||r.top<0||r.bottom>=innerHeight/2)f.push('aviso fora de posição '+innerWidth);
      for(const b of document.querySelectorAll('#touch button:not([hidden])')){
        const q=b.getBoundingClientRect();
        if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)f.push('sobreposição '+b.dataset.t+' em '+innerWidth);
      }
      return f;
    }));
    if(process.env.QA_PROMPT)await page.screenshot({path:process.env.QA_PROMPT+width+'.png'});
  }
  finish('navegação e interação',failures.concat(errorsOf(logs)),'contato, passos, troca de alvo e 3 telas de toque');
},{touch:true,mobile:true,viewport:{width:568,height:320},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
