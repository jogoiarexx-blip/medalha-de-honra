'use strict';
const {withGame,finish,errorsOf}=require('./lib/harness.cjs');
withGame(async({page,logs,boot})=>{
  const failures=[],requests=[];
  page.on('request',r=>{if(/\.mp3\?/.test(r.url()))requests.push(r.url().split('/').pop().split('?')[0]);});
  const enter=()=>page.evaluate(()=>{
    APP.noLock=true;settings.quality='baixo';startPlaying(null,'01');
    window.tickScore=(danger=0,suspicion=false)=>AudioSys.update(.016,danger,suspicion);
    window.meter=AudioSys.ctx.createAnalyser();meter.fftSize=4096;AudioSys.mus.connect(meter);
    window.hasSound=()=>{
      const samples=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(samples);
      return samples.some(x=>Math.abs(x)>.0001);
    };
    tickScore();
  });
  const wait=condition=>page.waitForFunction(condition,null,{polling:60,timeout:12000});
  await page.evaluate(()=>unlockMedalhaAudio());
  await wait(()=>window.__MENU_PRINCIPAL_AUDIO.el?.currentTime>0);
  if(requests.some(n=>n!=='menu-principal.mp3'))failures.push('missão baixada no menu');
  await enter();
  await wait(()=>{tickScore();return Soundtrack.action.buffer&&Soundtrack.quiet.buffer&&hasSound();});
  failures.push(...await page.evaluate(async()=>{
    const f=[],q=Soundtrack.quiet,a=Soundtrack.action;
    const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
    const menu=window.__MENU_PRINCIPAL_AUDIO;
    if(menu.active||!menu.el.paused||Soundtrack.synthetic||!q.source.loop||a.source)f.push('início');
    const calm=q.level;
    tickScore(0,true);if(q.level<=calm)f.push('suspeita');
    tickScore(1);await delay(120);
    if(!a.source.loop||a.gain.gain.value<=0||q.gain.gain.value<=0)f.push('transição para combate');
    const first=a.source;
    for(let i=0;i<40;i++)tickScore(i%2);
    if(first!==a.source)f.push('reinício do combate');
    radioT=1;tickScore();if(Soundtrack.volume>=1)f.push('rádio');
    radioT=0;openPause();tickScore();if(Soundtrack.volume>=.5)f.push('pausa');
    resumeGame();tickScore();if(Soundtrack.volume!==1)f.push('retorno da pausa');
    await delay(1450);tickScore();
    if(q.source||!a.source||!hasSound())f.push('combate isolado');
    await delay(850);tickScore();
    if(!q.source||q.offset<=0||a.level!==0)f.push('retomada da infiltração');
    await delay(2600);tickScore();
    if(a.source||!q.source||!hasSound())f.push('fim da transição');
    const vol=$('#oMus');vol.value=0;vol.dispatchEvent(new Event('input'));tickScore();
    await delay(600);tickScore();if(hasSound()||q.source)f.push('mudo');
    vol.value=.5;vol.dispatchEvent(new Event('input'));tickScore();
    $('#oScore').value='sintetizada';$('#oScore').dispatchEvent(new Event('change'));
    if(!Soundtrack.synthetic)f.push('troca para sintetizada');
    return f;
  }));
  for(const name of ['combate.mp3','infiltracao.mp3'])if(requests.filter(n=>n===name).length!==1)failures.push('requisições de '+name);
  await boot();requests.length=0;await enter();
  if(!await page.evaluate(()=>Soundtrack.synthetic&&$('#oScore').value==='sintetizada')||requests.length)failures.push('preferência não restaurada');
  // Simula um MP3 indecodificável, sem causar um erro HTTP no servidor.
  await page.route('**/audio/infiltracao.mp3*',r=>r.fulfill({contentType:'audio/mpeg',body:'incompleto'}));
  await page.evaluate(()=>{$('#oScore').value='orquestral';$('#oScore').dispatchEvent(new Event('change'));});
  await wait(()=>{tickScore();return Soundtrack.quiet.failed&&Soundtrack.synthetic&&hasSound();});
  await wait(()=>{tickScore(1);return Soundtrack.action.source&&!Soundtrack.synthetic&&hasSound();});
  finish('trilha adaptativa',failures.concat(errorsOf(logs)),'carregamento, sinal, transições, rádio, pausa, mudo, preferência e recuperação');
},{viewport:{width:640,height:360},touch:true,mobile:true,initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
