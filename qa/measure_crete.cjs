'use strict';
// Compara câmeras fixas. Use QA_ROOT para medir outra cópia da campanha.
const {withGame}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
const result=await page.evaluate(()=>{
 APP.noLock=true;settings.quality='baixo';settings.autoRes=false;MENU3D.on=false;
 const rows=[];
 for(const id of ['10','11']){
 const old=Math.random; Math.random=mulberry32(20261230);startPlaying(null,id);Math.random=old;
 const P=G.player;VM.root.visible=false;
 const views=id==='10'?[[1.4,1.6,44,-2,1,22],[43,1.6,-3,95,1.6,2]]:[[0,1.6,76,0,5.6,50],[54,1.7,-24,52,1,-32]];
 const shots=views.map(([x,y,z,tx,ty,tz])=>{camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);setCameraFov(75);scene.updateMatrixWorld(true);renderFrame(false,.016);return [renderer.info.render.calls,renderer.info.render.triangles]});
 rows.push({id,nav:W.nav.nodes.length,solids:W.solids.length,spawnInside:G.enemies.filter(e=>insideSolid(e.pos.x,e.pos.z,.32)).map(e=>e.id),enemies:G.enemies.length,objs:G.objectives.length,shots});
 }
 return rows;
});console.log(JSON.stringify(result));console.log(logs.length,logs.slice(0,2))
},{viewport:{width:800,height:450}}).catch(e=>{console.error(e);process.exitCode=1;})
