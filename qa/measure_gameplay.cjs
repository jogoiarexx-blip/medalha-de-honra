'use strict';
// Ex.: QA_ROOT=/copia/anterior node qa/measure_gameplay.cjs 01 05 09
// Mesma sequência e mesma resolução nas duas revisões. Não mede FPS.
const {withGame,errorsOf,finish}=require('./lib/harness.cjs');
const fs=require('node:fs');
withGame(async({page,logs})=>{
  const rows=[], selection=process.argv.slice(2);
  const ids=selection.length?selection:await page.evaluate(()=>[...LEVEL_ORDER,...SECRET_ORDER]);
  for(const id of ids){
    const row=await page.evaluate(id=>{
      Math.random=mulberry32(733);
      settings.autoRes=false; settings.quality='medio'; APP.noLock=true;
      resize(); startPlaying(null,id); MENU3D.on=false; CHEATS.god=true;
      const dt=1/60;
      for(let i=0;i<60;i++){simStep(dt);updateCamera(dt);}
      const row={id,calls:0,triangles:0,hidden:0,shadows:0};
      for(let i=0;i<3;i++){
        simStep(dt);updateCamera(dt);updateViewmodel(dt);updateLamps(dt);renderFrame(true,dt);
        row.calls+=renderer.info.render.calls;row.triangles+=renderer.info.render.triangles;
        row.hidden+=G.visibilityStats?.hidden||0;
        if(renderer.shadowMap.enabled&&G.visibilityStats?.shadowRefresh!==false) row.shadows++;
      }
      return row;
    },id);
    rows.push(row);console.log(JSON.stringify(row));
    if(process.env.QA_OUTPUT)fs.writeFileSync(process.env.QA_OUTPUT,JSON.stringify(rows));
  }
  finish('custo de três quadros por missão',errorsOf(logs),ids.length+' operações, perfil médio');
},{viewport:{width:640,height:360},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
