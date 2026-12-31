'use strict';
// Apenas no Chromium de QA. Mapa conservador para escolher o trajeto.
// A execução usa os comandos de movimento e a colisão do jogo a 60 Hz.
function walkProbe(){
  const scale=4, step=1/scale, radius=CFG.player.radius+.012;
  let meters=0, legs=0;
  function plan(label,t,reach,goal){
    const p=G.player.pos;
    const solids=W.solids.filter(s=>s.active);
    const extent=(key,v)=>Math.ceil(Math.max(...solids.map(s=>s[key]*v),v*p[key.slice(-1).toLowerCase()])+2);
    const x0=-extent('minX',-1), z0=-extent('minZ',-1);
    const w=(extent('maxX',1)-x0)*scale+1, h=(extent('maxZ',1)-z0)*scale+1;
    const X=i=>x0+(i%w)*step, Z=i=>z0+Math.floor(i/w)*step;
    const size=w*h, floor=new Float32Array(size),from=new Int32Array(size),queue=new Int32Array(size);
    const paint=(s,r,write)=>{
      const l=Math.max(0,Math.ceil((s.minX-r-x0)*scale)),right=Math.min(w-1,Math.floor((s.maxX+r-x0)*scale));
      const top=Math.max(0,Math.ceil((s.minZ-r-z0)*scale)),end=Math.min(h-1,Math.floor((s.maxZ+r-z0)*scale));
      for(let z=top;z<=end;z++)for(let x=l;x<=right;x++)write(z*w+x);
    };
    for(const s of W.walk)if(s.active)paint(s,0,i=>floor[i]=Math.max(floor[i],s.maxY));
    for(const s of solids)paint(s,radius,i=>{
      if(s.maxY>floor[i]+.28&&s.minY<floor[i]+1.7)from[i]=-1;
    });
    let first=-1,bd=1;
    for(let i=0;i<size;i++){
      if(from[i]||Math.abs(floor[i]-p.y)>.3)continue;
      const d=(X(i)-p.x)**2+(Z(i)-p.z)**2;
      if(d<bd){bd=d;first=i;}
    }
    if(first<0)throw Error(label+' início obstruído '+p.toArray());
    let a=0,b=0,nearest=1e8,near,best=-1;
    from[first]=-2;queue[b++]=first;
    while(a<b){
      const i=queue[a++],x=X(i),z=Z(i),y=floor[i],d=(x-t.x)**2+(z-t.z)**2;
      if(d<nearest){nearest=d;near=[x,y,z];}
      if(d<reach*reach&&goal(x,y,z)){best=i;break;}
      for(const j of [i+1,i-1,i+w,i-w]){
        if(from[j]!==0||Math.abs(floor[j]-y)>.28||Math.abs(X(j)-x)>.3)continue;
        from[j]=i+1;queue[b++]=j;
      }
    }
    if(best<0)throw Error(label+' sem acesso a '+[t.x,t.y,t.z]+' ponto mais próximo '+near);
    const path=[];
    for(let i=best;i>=0;i=from[i]-1)path.push([X(i),Z(i)]);
    return path.reverse();
  }
  function go(label,t,r,goal){
    updateDoors(5);
    const path=plan(label,t,r,goal),P=G.player,p=P.pos;
    const actors=G.actors;
    G.actors=[]; // Isola a geometria das colisões com personagens móveis.
    try{
      P.yaw=0;
      for(const [x,z] of path){
        for(let j=0;;j++){
          const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
          if(d<.04)break;
          if(j>75)throw Error(label+' travou em '+p.toArray().map(v=>v.toFixed(2))+' rumo a '+[x,z]);
          input.mx=dx*4-P.vx*.32;input.mz=-dz*4+P.vz*.32;
          const x1=p.x,z1=p.z;
          updatePlayer(1/60);
          meters+=Math.hypot(p.x-x1,p.z-z1);
        }
      }
      for(let n=0;n<20;n++){
        input.mx=-P.vx*.5;input.mz=P.vz*.5;updatePlayer(1/60);
      }
      legs++;
    }finally{G.actors=actors;input.mx=input.mz=0;}
  }
  function aim(x,y,z,t){
    const a=V3(x,y+CFG.player.eye,z);
    camera.position.copy(a);camera.lookAt(t);camera.updateMatrixWorld();
    return Math.abs(camera.rotation.x)<1.44;
  }
  function interact(i){
    const t=i.pt();
    go(i.id,t,i.r,(x,y,z)=>{
      if(!aim(x,y,z,t)||camera.position.distanceTo(t)>i.r-.09)return false;
      updateInteraction(0);return curInteract===i;
    });
    const p=G.player.pos;
    aim(p.x,p.y,p.z,t);
    input.use=false;updateInteraction(0);
    if(i.locked?.())throw Error('bloqueado '+i.id+' '+i.label());
    if(curInteract!==i)throw Error(i.id+' perdeu foco para '+curInteract?.id);
    input.use=true;
    for(let n=0;n<400&&!useLatch;n++)updateInteraction(1/60);
    input.use=false;
    if(!useLatch)throw Error('não usou '+i.id);
    updateInteraction(0);
  }
  function photo(t){
    go(t.id,t.pos,t.max,(x,y,z)=>{
      if(!aim(x,y,z,t.pos)||camera.position.distanceTo(t.pos)>t.max-.15)return false;
      const c=photoCandidate();return c?.t===t&&c.ok;
    });
    const p=G.player.pos;aim(p.x,p.y,p.z,t.pos);
  }
  function sight(t){
    go('visada',t,13,(x,y,z)=>{
      const h=segFirst(x,y+CFG.player.eye,z,t.x,t.y,t.z);
      return (!h||h.t>.97)&&aim(x,y,z,t);
    });
  }
  function approach(key){go(key,obj(key).marker,7,()=>true);}
  return {interact,photo,approach,sight,move:(x,z)=>go('área '+x+'/'+z,{x,z},1,()=>true),stats:()=>[legs,Math.round(meters)]};
}
