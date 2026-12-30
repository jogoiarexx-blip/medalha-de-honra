'use strict';

// Efeitos autorais em PCM mono. Ruído filtrado, transientes mecânicos e
// ressonâncias são misturados uma única vez. A posição é aplicada ao tocar.
function createFieldSound(c){
  const rate=Math.min(32000,c.sampleRate), bank=new Map();
  // duração, centro da pancada, brilho, corpo, reflexões, ciclo, nível
  const shots={
    pistol:  [.43,166,3800, .82,.17,.066,.82],
    smg:     [.32,194,2750, .65,.12,.050,.69],
    mg:      [.49,119,4600, .94,.23,.042,.79],
    rifle:   [.88,102,5400,1.08,.36,.385,.95],
    silenced:[.31,242, 920, .32,.04,.102,.37],
    eshot:   [.57,136,3060, .81,.23,.081,.71],
    explosion:[1.85,69,1850,1.25,.49,.14,.97],
    tankfire:[1.46,82,3800,1.14,.44,.17,.97]
  };
  // impacto, sola, atrito, nível
  const steps={
    stone:[153,680,3300,.20],wood:[119,400,1700,.21],metal:[227,930,4200,.21],
    snow:[98,850,2750,.16],sand:[93,540,2100,.15],grass:[106,730,3800,.15],
    cloth:[99,350,960,.11]
  };
  const mechanics={dry:1,magout:1,magin:1,chamber:1,casing:1};
  function synth(key){
    const shot=shots[key], step=steps[key];
    const duration=shot?shot[0]:step ? .28 : key==='rocket'?.94:key==='xbow'?.45:.24;
    const buffer=c.createBuffer(1,Math.ceil(rate*duration),rate), data=buffer.getChannelData(0);
    // Ruído determinístico, independente do gerador da simulação.
    let seed=2947;
    for(let i=0;i<key.length;i++) seed=Math.imul(seed^key.charCodeAt(i),16777619);
    const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)|0;return seed/2147483648;};
    function layer(at,len,level,hz,end,attack=.001,band=false){
      const start=Math.round(at*rate),n=Math.min(data.length-start,Math.round(len*rate));
      let phase=0,f=hz,lo=0,base=0,g=level;
      const slope=(end-hz)/n, decay=Math.exp(-6/n),rise=1/(rate*attack);
      for(let j=0;j<n;j++){
        let v;
        if(band){
          const k=Math.min(.94,5*f/rate);
          lo+=k*(noise()-lo);base+=k*.24*(lo-base);v=(lo-base)*2.4;
        }else{
          phase+=6.2831853*f/rate;v=Math.sin(phase);
        }
        data[start+j]+=g*v*Math.min(1,j*rise);
        g*=decay; f+=slope;
      }
    }
    function air(at,len,g,hz,end=hz,att){layer(at,len,g,hz,end,att,true);}
    function click(at,f,g){
      air(at,.037,g,5200,1100);
      layer(at,.041,g*.42,f,f*.93);
      layer(at+.002,.069,g*.18,f*2.34,f*2.33);
    }
    let peak;
    if(shot){
      const [len,f,h,body,tail,cycle,level]=shot,heavy=len>1;
      peak=level;
      air(0,heavy?.21:.046,heavy?.81:.59,h,h*.3,.0004);
      layer(.001,heavy?.76:.158,body*.74,f*1.48,f*.24);
      air(.002,len*.63,body*1.7,heavy?420:960,130);
      air(.024,len-.024,tail*3.2,heavy?280:810,90,.016);
      air(.069,len*.65,tail*1.1,1640,320,.005);
      if(heavy){
        for(let i=0;i<12;i++) air(.12+i*.072+noise()*.025,.09,.13-i*.009,1200+i*200,680);
      }else{
        click(cycle,930,.17); click(cycle+(key==='rifle'?.19:.023),1650,.13);
        if(key==='rifle') air(cycle+.05,.18,.17,2460,710,.025);
      }
    }else if(key==='rocket'){
      peak=.89;layer(0,.28,.54,150,34);air(0,.18,.8,3100,540);
      air(.02,.90,1.5,950,210,.048);air(.09,.83,.4,3600,680,.08);
    }else if(key==='xbow'){
      peak=.42;click(0,1720,.28);layer(.003,.27,.32,318,127);
      layer(.005,.19,.13,649,314);air(.01,.39,.34,3600,560,.027);
    }else if(step){
      const [f,sole,scuff,g]=step;peak=g;
      layer(0,.12,.34,f,f*.55,.004);air(0,.17,1,sole,270,.006);
      const soft=['sand','snow','grass'].includes(key);
      air(.044,.21,soft?.58:.19,scuff,850,.022);
      if(soft) for(let i=0;i<10;i++) air(.019+i*.012,.023,.09,scuff+noise()*440);
      if(key==='metal') layer(.012,.21,.16,845,823);
      if(key==='wood') layer(.014,.14,.18,257,191);
    }else{
      peak=key==='casing'?.072:key==='dry'?.16:.26;
      if(key==='magout'){click(0,1490,.6);air(.015,.21,.6,3200,670,.015);click(.092,870,.24);}
      if(key==='magin'){air(0,.09,.56,1000,3000);layer(.026,.09,.56,229,102);click(.025,790,.68);click(.056,1760,.24);}
      if(key==='chamber'){click(0,1090,.48);air(.006,.15,.51,830,3900);click(.104,746,.78);}
      if(key==='dry'){click(0,1590,.48);click(.021,870,.27);}
      if(key==='casing'){click(0,3290,.6);click(.097,2860,.27);click(.163,3080,.12);}
    }
    let max=.0001;
    for(let i=0;i<data.length;i++) max=Math.max(max,Math.abs(data[i]));
    for(let i=0;i<data.length;i++) data[i]*=peak/max*Math.min(1,(data.length-1-i)/64);
    return buffer;
  }
  let foot=0;
  const active=new Set();
  function play(audio,name,o,g,weapon){
    const key=name==='step'?(Object.prototype.hasOwnProperty.call(steps,audio.surf)?audio.surf:audio.surf==='sandbag'?'cloth':'stone'):name;
    if(!(Object.prototype.hasOwnProperty.call(shots,key)||Object.prototype.hasOwnProperty.call(mechanics,key)||name==='step'||key==='rocket'||key==='xbow')) return false;
    // Reserva canais para ações locais em rajadas e limita o total simultâneo.
    if(g<.012||active.size>=32||(active.size>=24&&(name==='eshot'||o.distance>5))) return true;
    if(!bank.has(key)) bank.set(key,synth(key));
    const src=c.createBufferSource(), gain=c.createGain();
    src.buffer=bank.get(key);
    const pitch=mechanics[key]?({rifle:.86,mg:.76,smg:.93,silenced:1.12,pzf:.66,xbow:.71}[weapon]||1):1;
    // A variação de timbre não consome o gerador usado pela IA.
    src.playbackRate.value=pitch*(1+.032*Math.sin(c.currentTime*157+active.size*4));
    if(name==='step'){foot^=1;o.pan=foot?-.072:.072;src.playbackRate.value*=foot?.967:1.032;}
    gain.gain.value=g;
    src.connect(gain);audio.route(gain,o);
    active.add(src);src.onended=()=>{active.delete(src);src.disconnect();gain.disconnect();};
    src.start(c.currentTime+Math.min(.12,(o.distance||0)/343));
    return true;
  }
  // Preparar um efeito por intervalo ocioso. Um disparo antecipado reutiliza
  // exatamente o mesmo cache e nunca espera pela fila.
  const queue=[],requested=new Set();
  let pending=false;
  function pump(){
    pending=false;
    while(queue.length){
      const key=queue.shift();
      if(bank.has(key))continue;
      bank.set(key,synth(key));
      break;
    }
    if(queue.length)schedule();
  }
  function schedule(){
    if(pending)return;
    pending=true;
    if(typeof requestIdleCallback==='function') requestIdleCallback(pump,{timeout:400});
    else setTimeout(pump,36);
  }
  function prepare(keys){
    for(const k of keys){
      const key=k==='pzf'?'rocket':k;
      if(requested.has(key)||bank.has(key))continue;
      if(![shots,steps,mechanics].some(o=>Object.prototype.hasOwnProperty.call(o,key))&&key!=='rocket'&&key!=='xbow')continue;
      requested.add(key);queue.push(key);
    }
    if(queue.length)schedule();
  }
  return {play,bank,active,prepare};
}
