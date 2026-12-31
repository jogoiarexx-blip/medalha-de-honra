'use strict';

// Executado na mudança de objetivo ou na retomada. As posições vêm da cena
// atual, sem gravar textos ou referências de objetos 3D no checkpoint.
function syncObjectiveGuide(){
  const F=G.flags,R=G.refs;
  function series(id,items,finished,point=x=>x){
    const o=obj(id);
    if(!o||o.state==='hidden'||!items.length)return;
    let next=null,n=0;
    items.forEach((item,i)=>{
      if(finished(item,i))n++;
      else if(!next)next=point(item,i);
    });
    o.text=o.text.replace(/\s*\(\d+\/\d+\)$/,'')+' ('+n+'/'+items.length+')';
    o.marker=next?{x:next.x,z:next.z}:null;
  }
  switch(G.levelId){
    case '06':series('flares',R.flares,(_,i)=>F['flare'+i]);break;
    case '08':
      if(F.boardOn){ const v=R.lrdg[1];obj('board').marker={x:v.x,z:v.z}; }
      break;
    case '10':{
      const o=obj('evid');
      o.text='Reúna provas do saque ('+Math.min(3,F.evN||0)+'/3)';
      if(o.state!=='active')break;
      const k=['ledger','bull','crates','ammo'].find(key=>!F['ev_'+key]);
      const p=W.interactables.find(i=>i.id===k)?.pt()||W.photo.find(t=>t.id===k+'10')?.pos;
      if(p)o.marker={x:p.x,z:p.z};
      break;
    }
    case '11':{
      series('guns',R.guns,g=>g.state==='DEAD');
      const next=R.guns.find(g=>g.state==='OK');
      obj('guns').marker=next?{x:next.x,z:next.z}:null;
      break;
    }
    case '12':obj('cable').marker=F.chainCut?{x:4.5,z:-35.5}:{x:0,z:-36.3};break;
    case '13':series('arts',R.cases,c=>F['art'+c.i]);break;
    case '17':series('mgs',G.enemies.filter(e=>e.id==='mg1'||e.id==='mg2'),e=>e.dead,e=>e.pos);break;
    case '19':
      if(F.keyPos)obj('key19').marker={x:F.keyPos[0],z:F.keyPos[1]};
      series('mach19',R.mach,m=>F['c_'+m.id],m=>m.charge.position);break;
    case '21':series('ht21',R.hts,h=>h.dead);break;
    case '23':series('ch23',R.charges,c=>F['ch'+c.i]);break;
    case '24':series('cars24',R.T_.cars.slice(1),(_,i)=>F['car'+i],c=>({x:c.x,z:c.z+1.6}));break;
    case 'S2':series('s2a',R.relics,(_,i)=>F['rel'+i]);break;
    case 'S3':series('s3a',R.cores,c=>c.dead);break;
  }
}

function objectiveProgress(){
  const list=G.objectives.filter(requiredObjective);
  const done=list.filter(o=>o.state==='done').length;
  return {done,total:list.length};
}

// Marcos intermediários da bússola. Não alteram o objetivo nem o save.
// A troca de andar usa o piso, de modo que um salto não inverte a indicação.
const ACCESS_POINTS={
  room7:{x:-4.6,z:-10,via:'PORTA'}, hotelExit:{x:6.9,z:-7.1,via:'ESCADA'},
  hotelDown:{x:.1,z:-7.1,via:'DESCER'}, hotelKey:{x:-6.02,z:13.24,via:'CHAVE'}, hotelBase:{x:.1,z:-7.1,via:'ESCADA'},
  hotelTop:{x:6.9,z:-7.1,via:'SUBIR'}, towerBase:{x:17.1,z:-7.2,via:'ESCADA'},
  towerTop:{x:9.4,z:-7.2,via:'SUBIR'}, towerExit:{x:9.4,z:-7.2,via:'ESCADA'},
  towerFoot:{x:17.1,z:-7.2,via:'DESCER'}, ridgeN:{x:-80.5,z:-28.4,via:'ESCADA'},
  ridgeS:{x:-80.5,z:25.6,via:'ESCADA'}, coast:{x:0,z:69,via:'ESCADA'},
  coastTop:{x:0,z:61,via:'SUBIR'}, cove:{x:57.5,z:-9.5,via:'ESCADA'},
  hut:{x:-29.1,z:58,via:'PORTA'}, officeKey:{x:-14,z:-3.1,via:'CHAVE'},
  office:{x:-10,z:-10,via:'PORTA'}
};
function guidancePoint(o){
  if(!o?.marker)return null;
  const p=G.player.pos,a=ACCESS_POINTS;
  switch(G.levelId){
    case '03':
      if(o.id==='dossier'&&W.doors.office.state==='LOCKED')return G.flags.officeKey?a.office:a.officeKey;
      break;
    case '05':
      if(o.id==='suite'){
        const stairs=p.z>=-8&&p.z<=-6.2&&p.x>-.6&&p.x<=8;
        if(!G.flags.key12&&W.doors.suite.state==='LOCKED'){
          if(p.z<-10&&p.x>-8&&p.x<-2.6)return a.room7;
          if(stairs)return a.hotelDown;
          return heightAt(p.x,p.z)>=3.55?a.hotelExit:a.hotelKey;
        }
        if(heightAt(p.x,p.z)<3.55)return stairs?a.hotelTop:a.hotelBase;
      }
      break;
    case '06':
      if(o.id==='photo2'||o.id==='radio'){
        if(p.z>=-8&&p.z<=-6.4&&p.x>=8.8&&p.x<=17.5)return p.x>10?a.towerTop:o.marker;
        if(heightAt(p.x,p.z)<3.95)return a.towerBase;
      }
      if(o.id==='flares'&&p.x>=8&&p.x<=20&&p.z>=-20&&p.z<=-6.4){
        if(p.z<-8)return a.towerExit;
        if(heightAt(p.x,p.z)>.1)return a.towerFoot;
      }
      break;
    case '08':if(o.id==='yasmina'&&p.x<-81)return p.z<0?a.ridgeN:a.ridgeS;break;
    case '11':
      if(o.id==='guns'&&p.z>62)return Math.abs(p.x)<2&&p.z<=69.5?a.coastTop:a.coast;
      if(o.id==='cove'&&p.z>-9.8)return a.cove;
      break;
    case '14':if(o.id==='house'&&W.doors.hut14.state==='CLOSED')return a.hut;break;
  }
  return o.marker;
}
