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
      series('mach19',R.mach,m=>F['c_'+m.id]);break;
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
