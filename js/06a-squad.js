'use strict';

// Coordenação por contato confirmado. Só compartilha a última posição vista.
function relayContact(sender){
  if(!sender.canSeeTarget||!sender.lastKnown||sender.def.melee||simTime<(sender.relayAt||0))return;
  sender.relayAt=simTime+1.6;
  let partner=null;
  for(const e of G.enemies){
    if(e===sender||e.dead||e.def.melee||!e.hasWeapon||e.state!=='COMBAT'||
       (e.def.faction||'')!==(sender.def.faction||'')||e.pos.distanceToSquared(sender.pos)>196||
       Math.abs(e.pos.y-sender.pos.y)>2)continue;
    if(!e.canSeeTarget){
      const prev=e.lastKnown,t=sender.lastKnown;
      if(!prev||Math.abs(prev.x-t.x)+Math.abs(prev.z-t.z)>2){
        e.lastKnown={...t};
        if(!e.cover)e.repathT=Math.min(e.repathT,.18);
      }
    }
    if(!partner&&!e.officer&&!e.def.fixed&&!e.armored&&e.limbW('leg')<.5&&e.suppression<.45&&
       e.hp>35&&simTime>=(e.flankAfter||0))partner=e;
  }
  if(!partner||G.diff==='recruta'||simTime<(G.nextFlank||0))return;
  const target=sender.lastKnown,p=partner.pos;
  const x=target.x-p.x,z=target.z-p.z,d=Math.hypot(x,z);
  if(d<7||d>24)return;
  const dir=(sender.pos.x-p.x)*z-(sender.pos.z-p.z)*x>0?-1:1;
  // Mantém um atirador em posição e desloca só um parceiro por vez.
  G.nextFlank=simTime+1;
  for(const side of [dir,-dir]){
    const advance=Math.min(4,d*.28);
    const gx=p.x+(advance*x+side*5*z)/d,gz=p.z+(advance*z-side*5*x)/d;
    if(Math.abs(heightAt(gx,gz)-p.y)>.4||!segClear2D(p.x,p.z,gx,gz,.38,true))continue;
    partner.releaseCover();partner.setPath(gx,gz);
    partner.flankUntil=simTime+2.8;partner.flankAfter=simTime+13;
    partner.coverT=3;G.nextFlank=simTime+(G.diff==='veterano'?4:7);
    if(!partner.canSeeTarget)AudioSys.play('radio',sender.pos,.6);
    break;
  }
}

function sweepContact(e,point){
  if(!point||!W.nav||!W.nav.nodes.length)return;
  const nodes=W.nav.nodes,n=nodes.length;
  const start=e.sweepIndex??(e.id.length*17+e.id.charCodeAt(0))%n;
  let best=null,score=Infinity;
  for(let i=0;i<Math.min(n,64);i++){
    const p=nodes[(start+i)%n],d=Math.hypot(p.x-point.x,p.z-point.z);
    if(d<1.5||d>9||Math.hypot(p.x-e.pos.x,p.z-e.pos.z)<1.8||Math.abs(heightAt(p.x,p.z)-e.pos.y)>.6)continue;
    const rank=Math.abs(d-4.2)+i*.015;
    if(rank<score){score=rank;best=p;}
  }
  e.sweepIndex=(start+37)%n;
  if(best)e.setPath(best.x,best.z);
}

function clearAllyLane(a,player,dt){
  const x=player.pos.x,z=player.pos.z,fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  const vx=a.pos.x-x,vz=a.pos.z-z,along=vx*fx+vz*fz,side=vx*fz-vz*fx;
  if(along<-.25||Math.abs(side)>1.06||Math.abs(a.pos.y-player.pos.y)>.75)return false;
  if(simTime>=(a.checkLaneAt||0)){
    a.checkLaneAt=simTime+.24;a.laneSide=0;
    for(const dir of [Math.sign(side||1),-Math.sign(side||1)]){
      const gx=a.pos.x+fz*dir*.84,gz=a.pos.z-fx*dir*.84;
      if(segClear2D(a.pos.x,a.pos.z,gx,gz,.34,true)&&Math.abs(heightAt(gx,gz)-a.pos.y)<.38){
        a.laneSide=dir;break;
      }
    }
  }
  if(!a.laneSide)return false;
  a.moveDir(fz*a.laneSide,-fx*a.laneSide,player.adsT>.4?2.65:2.12,dt);
  return true;
}
