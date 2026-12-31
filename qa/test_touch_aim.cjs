'use strict';
const {withGame,finish,errorsOf}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  const f=[];
  await page.evaluate(()=>{
    settings.quality='baixo';settings.hud='classic';startPlaying(null,'07');MENU3D.on=false;
    G.player.holster=false;updateCamera(.016);updateHUD(.016);
  });
  for(const [width,height] of [[360,800],[568,320],[844,390]]){
    await page.setViewportSize({width,height});
    f.push(...await page.evaluate(()=>{
      const failures=[],buttons=Array.from(document.querySelectorAll('#touch button:not([hidden])'));
      const rects=buttons.concat([$('#objective'),$('#ammoPanel')]).map(b=>b.getBoundingClientRect());
      for(const [i,b] of buttons.entries()){
        const r=rects[i];
        if(r.left<0||r.top<0||r.bottom>innerHeight||r.right>innerWidth||r.width===0)failures.push('fora da tela '+b.dataset.t);
        for(const q of rects.slice(i+1))if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)failures.push('sobreposição '+b.dataset.t+' em '+innerWidth);
      }
      return failures;
    }));
  }
  const client=await page.context().newCDPSession(page);
  const send=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const fire=await page.evaluate(()=>{
    const r=$('[data-t="fire"]').getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2,id:1};
  });
  const stick={x:104,y:235,id:0},forward={...stick,y:165};
  await send('touchStart',[stick]);await send('touchMove',[forward]);
  const yaw=await page.evaluate(()=>{pollKeyboard();pollTouch();return G.player.yaw;});
  await send('touchStart',[forward,fire]);await send('touchMove',[forward,{...fire,x:fire.x-88}]);
  await page.waitForFunction(x=>touchState.trigger&&touchState.trigger.x<x-50,fire.x,{polling:30,timeout:3000});
  const state=await page.evaluate(()=>{
    pollKeyboard();pollTouch();updatePlayer(1/60);
    return {yaw:G.player.yaw,fire:input.fire,sprint:input.sprint,mz:input.mz,shots:G.stats.shots};
  });
  if(!(state.yaw>yaw+.15&&state.fire&&!state.sprint&&state.mz>.9&&state.shots===1))f.push(JSON.stringify({yaw,state}));
  await send('touchCancel',[]);
  if(await page.evaluate(()=>{pollKeyboard();pollTouch();return !!(input.fire||input.mz||touchState.trigger);}))f.push('comando preso ao cancelar');
  const tap=async name=>{
    const point=await page.evaluate(name=>{
      const r=document.querySelector('[data-t="'+name+'"]').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2,id:3};
    },name);
    await send('touchStart',[point]);await send('touchEnd',[]);
  };
  await page.evaluate(()=>{checkpoint();updateHUD(.01);});
  if(!await page.evaluate(()=>!$('#saveNotice').hidden&&G.savedLocally))f.push('aviso de checkpoint');
  for(const [width,height] of [[360,800],[568,320],[844,390]]){
    await page.setViewportSize({width,height});
    await tap('journal');
    const coords=await page.evaluate(()=>{
      const r=$('#jClose').getBoundingClientRect(), j=$('#journal');
      if(j.hidden||j.scrollWidth>j.clientWidth||j.getBoundingClientRect().bottom>innerHeight||
        !$('#jObj li.focus')||!$('#jSave').textContent.includes('Checkpoint'))return null;
      return {x:r.left+r.width/2,y:r.top+r.height/2,id:5};
    });
    if(!coords)throw Error('diário em '+width);
    await send('touchStart',[coords]);await send('touchEnd',[]);
    await page.waitForFunction(()=>$('#journal').hidden,null,{polling:30,timeout:2000});
  }
  await tap('jump');
  if(!await page.evaluate(()=>{updatePlayer(1/60);edgeReset();return G.player.vy>0;}))f.push('salto');
  await page.evaluate(()=>{G.lastFireT=-10;G.player.sprinting=false;});
  await tap('inspect');
  if(!await page.evaluate(()=>{updateViewmodel(.12);return VM.inspectT>0;}))f.push('inspeção');
  await page.evaluate(()=>{
    const p=G.player,e=G.enemies[0];
    p.yaw=0;p.pitch=0;p.adsT=1;
    e.pos.copy(p.pos);e.pos.z-=1.9;e.yaw=0;e.dead=false;e.surrender=false;
    e.state='IDLE';updateHUD(.016);
  });
  if(!await page.evaluate(()=>!!surrenderTarget()&&!$('[data-t="surrender"]').hidden))f.push('alvo de rendição');
  else{
    await tap('surrender');
    if(!await page.evaluate(()=>G.enemies[0].surrAskT===simTime))f.push('pedido de rendição');
  }
  finish('toque, mira e tiro',f.concat(errorsOf(logs)),'3 telas e gesto com dois dedos');
},{touch:true,mobile:true,viewport:{width:844,height:390},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
