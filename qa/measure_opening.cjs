'use strict';
// Execute também com QA_ROOT apontando para a revisão de referência.
// Mede somente o primeiro quadro após posicionar a câmera. Não mede FPS.
const {withGame,errorsOf,finish}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  const ids=await page.evaluate(()=>[...LEVEL_ORDER,...SECRET_ORDER]);
  const rows=[];
  for(const id of ids){
    const row=await page.evaluate(id=>{
      Math.random=mulberry32(74747);
      settings.autoRes=false;settings.quality='medio';APP.noLock=true;resize();
      startPlaying(null,id);MENU3D.on=false;G.player.holster=false;
      updateCamera(.016);updateViewmodel(.016);renderFrame(true,.016);
      const {calls,triangles}=renderer.info.render;
      return {id,calls,triangles,weapon:G.player.cur,solid:W.solids.length,targets:W.shootables.length};
    },id);
    rows.push(row);
  }
  console.table(rows);
  console.log('Total de chamadas',rows.reduce((sum,r)=>sum+r.calls,0));
  finish('quadro de abertura',errorsOf(logs),ids.length+' operações');
},{viewport:{width:800,height:450},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
