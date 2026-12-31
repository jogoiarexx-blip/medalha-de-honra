'use strict';

// Um único streaming para o menu. Nas missões, o relógio de áudio controla
// os loops e as transições mesmo quando a taxa de quadros oscila.
const Soundtrack=(()=>{
  const menu={
    file:'audio/menu-principal.mp3?v=069',el:null,active:false,failed:false,serial:0,
    sync(want,now){
      if(this.failed||want===this.active)return;
      const token=++this.serial;
      if(!want){
        this.active=false;
        this.el.pause();
        return;
      }
      const fail=err=>{
        if(token!==this.serial)return;
        this.active=false;
        this.failed=true;
        this.error=String(err);
      };
      try{
        if(!this.el){
          const el=new Audio(this.file);
          el.loop=true;
          el.addEventListener('error',()=>{this.failed=true;this.active=false;});
          this.source=ctx.createMediaElementSource(el);
          this.gain=ctx.createGain();this.gain.connect(bed);
          this.source.connect(this.gain);
          this.el=el;
        }
        this.gain.gain.setValueAtTime(0,now);
        this.gain.gain.setTargetAtTime(1,now,.14);
        this.active=true;
        this.since=now;
        this.el.play()?.catch(fail);
      }catch(err){fail(err);}
    }
  };
  window.__MENU_PRINCIPAL_AUDIO=menu;
  let ctx,bed,decoder,volume,synthetic=false,scene=null,until=0;
  function track(name){
    return {name,buffer:null,source:null,offset:0,level:0,loading:false,failed:false};
  }
  const quiet=track('infiltracao'),action=track('combate');
  function load(t,now){
    if(t.loading||t.buffer||t.failed)return;
    t.loading=true;
    t.since=now;
    decode(t);
  }
  async function decode(t){
    try{
      const res=await fetch('audio/'+t.name+'.mp3?v=069');
      if(!res.ok)throw Error('HTTP '+res.status);
      const bytes=await res.arrayBuffer();
      // Dois loops estéreo a 24 kHz ocupam cerca de 21 MiB na memória.
      if(!decoder){
        try{decoder=new OfflineAudioContext(2,1,24000);}catch(_){decoder=ctx;}
      }
      t.buffer=await decoder.decodeAudioData(bytes);
    }catch(err){t.failed=true;t.error=String(err);}
    finally{t.loading=false;}
  }
  function stop(t,now){
    t.offset=(t.offset+Math.max(0,now-t.start))%t.buffer.duration;
    t.source.stop();t.source.disconnect();t.source=null;
    t.gain.disconnect();t.gain=null;t.level=0;
  }
  function mix(t,level,now,fade){
    if(level===t.level){
      if(t.source&&!level&&now>=t.stopAt)stop(t,now);
      return;
    }
    if(!t.source){
      t.gain=ctx.createGain();t.gain.gain.value=0;t.gain.connect(bed);
      t.source=ctx.createBufferSource();t.source.buffer=t.buffer;
      t.source.loop=true;t.source.connect(t.gain);
      t.start=now;t.source.start(now,t.offset);
    }
    t.level=level;
    t.gain.gain.setTargetAtTime(level,now,fade);
    if(!level)t.stopAt=now+fade*7;
  }
  function init(c,bus){
    ctx=c;bed=c.createGain();bed.connect(bus);
    MUS.out.connect(bed);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        menu.sync(false,ctx.currentTime);
        for(const t of [quiet,action])if(t.source)stop(t,ctx.currentTime);
        bed.gain.setTargetAtTime(0,ctx.currentTime,.025);volume=0;
      }
    });
    if(APP.state==='MENU')update('menu');
  }
  function update(state){
    const now=ctx.currentTime, inMenu=state==='menu';
    const over=!inMenu&&(APP.state!=='PLAYING'||G?.ending||G?.player?.dead);
    const enabled=!document.hidden&&settings.music>0&&!over;
    const recorded=enabled&&settings.score==='orquestral';
    if(scene!==G?.player){scene=G?.player;until=0;}
    if(inMenu||over)until=0;
    else if(state==='combat')until=now+2;
    const fighting=state==='combat'||now<until;
    const target=!enabled ? 0 : inMenu ? 1 : UI.frozen() ? .32 : radioT>0 ? .52 : 1;
    if(volume!==target){
      bed.gain.setTargetAtTime(target,now,target<volume ? .07 : .38);
      volume=target;
    }
    menu.sync(recorded&&inMenu,now);
    let fallback=enabled&&!recorded, q=0,a=0;
    if(recorded&&inMenu){
      fallback=menu.failed||(!menu.el?.readyState&&now-menu.since>2.5);
    }else if(recorded){
      const wanted=fighting?action:quiet;
      load(wanted,now);
      // O combate fica pronto após a primeira faixa ou ao surgir uma suspeita.
      if(!fighting&&(quiet.buffer||state==='tension'))load(action,now);
      if(wanted.buffer){
        if(fighting)a=1.04;
        else q=state==='tension'?1:.73;
      }else if(fighting&&quiet.buffer&&!wanted.failed&&now-wanted.since<2.5)q=1;
      else fallback=wanted.failed||now-wanted.since>=2.5;
    }
    const fade=(inMenu||!enabled) ? .06 : fighting ? .17 : .35;
    mix(quiet,q,now,fade);
    mix(action,a,now,fade);
    if(fallback!==synthetic){
      synthetic=fallback;
      MUS.out.gain.setTargetAtTime(fallback?2.4:0,now,.11);
      MUS.next=now+.10; // não acumular notas enquanto a gravação toca
    }
    return fallback;
  }
  return {init,update,quiet,action,get synthetic(){return synthetic;},get volume(){return volume;}};
})();
