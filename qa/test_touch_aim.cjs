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
  finish('toque, mira e tiro',f.concat(errorsOf(logs)),'3 telas e gesto com dois dedos');
},{touch:true,mobile:true,viewport:{width:844,height:390},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
