'use strict';
// Exercita os eventos e relógios das missões sem chamar missionComplete() no teste.
// Posicionamento, câmera e dano controlados. Não mede a travessia física nem a mira humana.
const {withGame,errorsOf,finish}=require('./lib/harness.cjs');
withGame(async({page,logs})=>{
  await page.evaluate(()=>{APP.noLock=true;settings.quality='baixo';settings.chars='classico';settings.difficulty='soldado';});
  const all=await page.evaluate(()=>[...LEVEL_ORDER,...SECRET_ORDER]);
  const ids=process.argv.length>2?process.argv.slice(2):all, failures=[];
  for(const id of ids){
    const result=await page.evaluate(id=>{
      const check=(v,msg)=>{if(!v)throw Error(msg);};
      const item=k=>W.interactables.find(i=>i.id===k);
      const use=(...keys)=>{
        for(const k of keys){
          const i=item(k);
          check(i&&i.label()&&!i.locked?.(),'interação bloqueada '+k+' '+i?.label());
          i.use();
          if(UI.isOpen('doc'))closeDoc();
        }
      };
      const move=(x,z,y=heightAt(x,z))=>G.player.pos.set(x,y,z);
      const escort=()=>G.ally.pos.copy(G.player.pos);
      const kill=re=>{for(const e of G.enemies)if(!e.dead&&re.test(e.id))e.killInstant();};
      const tick=(seconds=.05,each)=>{
        for(let n=0;n<Math.ceil(seconds*20)&&!G.ending;n++){
          each?.();simTime+=.05;updateDoors(.05);updateMission(.05);tickMissionTasks(.05);
        }
        check(APP.state==='PLAYING'&&!G.player.dead,'interrupção '+APP.state);
      };
      const photo=name=>{
        const t=W.photo.find(x=>x.id===name);
        camera.position.copy(t.pos).addScaledVector(t.normal,.8);
        camera.lookAt(t.pos);camera.updateMatrixWorld();
        takePhoto();check(t.taken,'foto '+name+' '+photoCandidate()?.reason);
      };
      const marker=(goal,ref,count)=>{
        const o=obj(goal),p=o.marker;
        check(p&&Math.hypot(p.x-ref.x,p.z-ref.z)<.05&&o.text.includes('('+count+')'),'marcador '+goal+' '+o.text);
      };
      const blocked=k=>{
        const i=item(k);check(i.locked?.(),'esperava bloqueio em '+k);
        const before=JSON.stringify(G.objectives);
        i.use();check(!G.ending&&before===JSON.stringify(G.objectives),'avanço indevido em '+k);
      };
      let resumed=false;
      const retry=()=>{
        const s=readStoredCheckpoint();
        check(s.cp?.mission===id&&s.source==='main'&&!s.repaired.length,'checkpoint '+JSON.stringify(s.repaired));
        startPlaying(s.cp);check(G.cp&&G.levelId===id,'falha ao retomar');
        check(W.photo.every(t=>!G.flags['photo_'+t.id]||t.taken),'foto perdida');
        check(G.objectives.every(o=>o.state===s.cp.obj[o.id]),'objetivos divergentes');
        resumed=true;tick();
      };
      try{
        localStorage.removeItem('sdp_checkpoint');localStorage.removeItem('sdp_checkpoint_bak');
        startPlaying(null,id);tick();
        switch(id){
          case '01':use('lucien','key');retry();use('garage');move(-12,-34);tick();check(!G.ending,'sem Lucien');escort();tick();break;
          case '02':item('ladder').use();check(!G.ending&&obj('plan').state==='active','saída antecipada');use('plan','cryptdoor','book');retry();use('slab','ladder');break;
          case '03':move(0,0);tick();photo('dossier');retry();photo('map');tick();use('gate');break;
          case '04':tick(120);retry();move(6,-5);tick();use('pzfcrate');move(4,-25);tick();tankRocketHit('rear');tankRocketHit('side');tick();use('barge');break;
          case '05':use('key12','suitedoor');move(12,2,4);tick();use('desk','painting','safe');retry();move(0,20,0);tick();use('car');break;
          case '06':use('gate');photo('schedule');use('stamp');blocked('radio6');photo('flak');use('radio6','radio6');tick(4);use('flare1');retry();marker('flares',G.refs.flares[0],'1/3');use('flare0','flare2','truck');break;
          case '07':move(0,12);tick();use('akey','arsdoor','charges');photo('cipher');use('plant0','plant1');retry();use('plant2','plant3');move(-38,12);use('det');tick(12);use('car7');break;
          case '08':use('celldoor','yas');blocked('pot0');use('radio8w','pot1');retry();use('pot0');tick(155);escort();use('board');break;
          case '09':use('sched');check(item('board9').locked(),'embarque sem mapa');use('stamp9');photo('map9');retry();use('board9');break;
          case '10':blocked('charge10');use('ledger','bull');photo('crates10');retry();blocked('charge10');use('van','charge10');tick(110);use('manolis');break;
          case '11':use('gc0','gc1','gc2');tick(4);retry();check(G.refs.guns.filter(g=>g.state==='ARMED').length===2,'cargas perdidas');tick(6);use('dinghy');break;
          case '12':use('tools12','chain12');blocked('lever12');use('radio12');retry();use('lever12');tick(24);break;
          case '13':use('case0','case0');retry();marker('arts',G.refs.cases[1],'1/3');for(const n of [1,2])use('case'+n,'case'+n);photo('plan13');use('rite13','exit13');break;
          case '14':use('charge14');retry();tick(15);use('house14');break;
          case '15':use('key15');retry();use('chT','chD');tick(15);use('grate15');break;
          case '16':use('key16','intr','lever16');retry();use('hale');escort();use('exit16');break;
          case '17':kill(/^mg2$/);tick();retry();marker('mgs',G.enemies.find(e=>e.id==='mg1').pos,'1/2');kill(/^mg1$/);tick();use('radio17','winch');tick(80);use('board');break;
          case '18':use('gen18','expl18');retry();use('plans18','train18');tick(7);break;
          case '19':kill(/^mestre$/);tick();use('key19','panel19','machm1');retry();marker('mach19',G.refs.mach[0],'1/3');use('machm2','machm0','depot19','evac19');break;
          case '20':tick(45,()=>kill(/^r\d/));retry();tick(150,()=>kill(/^[rp]\d/));break;
          case '21':use('cache21');retry();for(const h of G.refs.hts)htDamage(h,120);kill(/^p\d/);tick();use('enter21');break;
          case '22':kill(/^a\d/);tick();retry();kill(/^b\d/);tick();kill(/^c\d/);htDamage(G.refs.tank,500);tick(5);break;
          case '23':use('ch1');retry();marker('ch23',G.refs.charges[0],'1/3');use('ch2','ch0');kill(/./);tick(4);break;
          case '24':use('sw24');tick(145);kill(/^(rahn|rx)/);tick();use('car2');retry();marker('cars24',item('car0').pt(),'1/3');use('car0','car1');tick(4);break;
          case 'S1':use('s1doc');retry();use('s1exit');break;
          case 'S2':use('rel0');retry();marker('s2a',G.refs.relics[1],'1/3');check(!G.refs.relics[0].m.visible&&!item('rel0').label(),'frasco reapareceu');use('rel1','rel2','s2exit');break;
          case 'S3':coreHit25(G.refs.cores[0],120);retry();marker('s3a',G.refs.cores[1],'1/3');for(const c of G.refs.cores.slice(1))coreHit25(c,120);use('s3exit');break;
          default:throw Error('rota ausente');
        }
        check(resumed,'retomada ausente');
        check(G.ending&&APP.state==='PLAYING','sem extração');
        check(G.objectives.every(o=>o.optional||o.state==='done'),'pendências');
        return 'ok';
      }catch(e){return e.message+' '+e.stack.split('\n')[1]+' '+G.objectives.filter(o=>!o.optional&&o.state!=='done').map(o=>o.id+'='+o.state).join(',');}
    },id);
    console.log(id,result);if(result!=='ok')failures.push(id+' '+result);
  }
  finish('eventos de missão',failures.concat(errorsOf(logs)),ids.length+' rotas com posicionamento e dano controlados');
},{viewport:{width:480,height:270},initScript:()=>{window.requestAnimationFrame=()=>0;}}).catch(e=>{console.error(e);process.exit(1);});
