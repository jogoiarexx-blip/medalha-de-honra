'use strict';
// Renderização offline de áudio real pelo Chromium, sem microfone nem alto-falantes.
const {withGame,finish,errorsOf}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  const result=await page.evaluate(async()=>{
    const errors=[];
    W.solids=[]; // Retira obstáculos da cena do menu antes do ensaio controlado.
    async function render(x,blocked){
      const ctx=new OfflineAudioContext(2,48000,48000);
      const a=Object.create(AudioSys);
      a.ctx=ctx;a.sfx=ctx.createGain();a.sfx.connect(ctx.destination);a.field=createFieldSound(ctx);
      camera.position.set(0,1.6,0);
      if(blocked) W.solids.push({active:true,minX:-4,maxX:4,minY:0,maxY:4,minZ:-2,maxZ:-1});
      const pos={x,y:1.6,z:-4},s=a.spatial(pos);
      if(s.occ!==blocked)errors.push('oclusão sonora');
      a.play('rifle',pos);
      if(blocked) W.solids.pop();
      const output=await ctx.startRendering();
      return [0,1].map(ch=>output.getChannelData(ch).reduce((sum,v)=>sum+v*v,0));
    }
    const left=await render(-4,false),right=await render(4,false),occluded=await render(4,true);
    if(!(left[0]>left[1]*2&&right[1]>right[0]*2))errors.push('direção estéreo');
    if(!(occluded[1]>0&&occluded[1]<right[1]*.3))errors.push('atenuação atrás da parede');
    const ctx=new OfflineAudioContext(2,48000*3,48000);
    const a=Object.create(AudioSys);
    a.ctx=ctx;a.sfx=ctx.createGain();a.sfx.connect(ctx.destination);a.field=createFieldSound(ctx);
    const {bank,active}=a.field;
    for(const name of ['pistol','smg','mg','silenced','rifle','rocket','xbow','eshot','explosion','tankfire','dry','magin','magout','chamber','casing'])a.play(name);
    for(const surf of ['stone','wood','metal','grass','sand','snow','cloth']){a.surf=surf;a.play('step');}
    const pistol=bank.get('pistol');
    for(let i=0;i<90;i++)a.play('eshot');
    if(active.size!==24)errors.push('reserva de canais');
    for(let i=0;i<60;i++)a.play('pistol');
    if(active.size!==32||bank.get('pistol')!==pistol||bank.size!==22)errors.push('cache ou limite de vozes');
    let bytes=0;
    const signatures=new Set();
    for(const [key,buf] of bank){
      const d=buf.getChannelData(0);bytes+=d.byteLength;
      const energy=d.reduce((sum,v)=>sum+v*v,0);signatures.add(energy);
      if(!(energy>.001&&d.every(v=>Math.abs(v)<1)&&d[0]===0&&d[d.length-1]===0))errors.push(key);
    }
    if(bytes>2*1024*1024||signatures.size!==bank.size)errors.push('tamanho ou sons duplicados');
    await ctx.startRendering();
    await new Promise(resolve=>setTimeout(resolve,50));
    if(active.size)errors.push('fontes não liberadas');
    return {errors,bytes,count:bank.size,left,right,occluded};
  });
  console.log(result);
  finish('efeitos, cache, limite de fontes, oclusão e estéreo',[...result.errors,...errorsOf(logs)]);
},{initScript:()=>{window.requestAnimationFrame=()=>0;},viewport:{width:480,height:270}}).catch(e=>{console.error(e);process.exit(1);});
