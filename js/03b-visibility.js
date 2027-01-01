'use strict';

// Teste conservador de oclusão. Só vale quando a projeção de todo o volume
// do personagem cabe numa mesma face opaca entre ele e a câmera. Aberturas
// entre blocos, vidros, portas e objetos móveis nunca fecham uma passagem.
function coversProjection(eye,low,high,near,far,min,max){
  const a=eye+(low-eye)*near,b=eye+(low-eye)*far;
  const c=eye+(high-eye)*near,d=eye+(high-eye)*far;
  return Math.min(a,b)>min+.015&&Math.max(c,d)<max-.015;
}
function wallCoversActor(eye,point,wall){
  // Inclui a arma, os braços estendidos, o capacete e a interpolação.
  const radius=1.45, dx=point.x-eye.x,dz=point.z-eye.z;
  const alongX=(eye.x<wall.minX&&point.x-radius>wall.minX)||
    (eye.x>wall.maxX&&point.x+radius<wall.maxX);
  const alongZ=(eye.z<wall.minZ&&point.z-radius>wall.minZ)||
    (eye.z>wall.maxZ&&point.z+radius<wall.maxZ);
  if(!alongX&&!alongZ) return false;
  const x=alongX&&(!alongZ||Math.abs(dx)>Math.abs(dz));
  const distance=Math.abs(x?dx:dz);
  const gap=x?(dx>0?wall.minX-eye.x:eye.x-wall.maxX):(dz>0?wall.minZ-eye.z:eye.z-wall.maxZ);
  if(gap<.15) return false; // plano de corte da câmera e arredondamento
  const near=gap/(distance+radius), far=gap/(distance-radius);
  const lateral=x?point.z:point.x;
  return coversProjection(x?eye.z:eye.x,lateral-radius,lateral+radius,near,far,
    x?wall.minZ:wall.minX,x?wall.maxZ:wall.maxX)&&
    coversProjection(eye.y,point.y-.35,point.y+2.45,near,far,wall.minY,wall.maxY);
}

function solidWall(s){
  const m=s.mesh;
  if(!m||!m.userData.worldBlock||s.door||s.walk||s.maxY-s.minY<1.8) return false;
  if(!Array.isArray(m.material)||m.material.some(mat=>!mat||!mat.visible||mat.transparent||
    mat.alphaTest||!mat.depthWrite||mat.side===T.BackSide||mat.wireframe)) return false;
  const p=m.geometry.parameters;
  return m.geometry.type==='BoxGeometry'&&p.width>0&&p.depth>0&&p.height>0;
}
function wallStillFixed(s){
  const m=s.mesh,p=m.position,q=m.quaternion,k=m.scale,b=m.geometry.parameters;
  return s.active&&m.visible&&m.parent===scene&&q.x===0&&q.y===0&&q.z===0&&
    k.x===1&&k.y===1&&k.z===1&&
    Math.abs(p.x-s.minX-b.width/2)<.001&&Math.abs(p.x-s.maxX+b.width/2)<.001&&
    Math.abs(p.y-s.minY-b.height/2)<.001&&Math.abs(p.y-s.maxY+b.height/2)<.001&&
    Math.abs(p.z-s.minZ-b.depth/2)<.001&&Math.abs(p.z-s.maxZ+b.depth/2)<.001;
}

function createVisibility(){
  const walls=W.solids.filter(solidWall);
  const select=staticBatches(),contacts=contactLayer();
  const active=[],hidden=[],frustum=new T.Frustum(),clip=new T.Matrix4();
  const sphere=new T.Sphere(new T.Vector3(),2.1);
  const stats={hidden:0,outside:0,covered:0,shadowRefresh:false};
  let first=true,shadowAge=0;
  function begin(dt){
    stats.hidden=stats.outside=stats.covered=0;
    const shadows=renderer.shadowMap;
    // Sol fixo. Em Médio, reaproveita a sombra entre atualizações a 24 Hz.
    // Em Alto, ou ao entrar numa fase, faz o passe completo.
    if(shadows.enabled){
      const interval=1/24;
      shadowAge+=Math.max(0,dt);
      const refresh=first||settings.quality!=='medio'||shadowAge>=interval||!!APP.debug;
      shadows.autoUpdate=refresh;
      shadows.needsUpdate=refresh;
      if(refresh) shadowAge=first?0:shadowAge%interval;
      stats.shadowRefresh=refresh;
    }else stats.shadowRefresh=false;
    breezePhase.value=simTime*1.26;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const idle=APP.state!=='PLAYING'||APP.debug;
    select(frustum,idle||stats.shadowRefresh);
    if(idle){contacts(frustum);return;}
    if(first){
      for(const a of G.actors) if(a.h.lodFar) lodSoldier(a);
      first=false;
    }
    // Um personagem fora da tela ainda pode projetar sombra dentro dela.
    if(stats.shadowRefresh){contacts(frustum);return;}
    active.length=0;
    for(const wall of walls) if(wallStillFixed(wall)&&solidWall(wall)) active.push(wall);
    for(const a of G.actors){
      const root=a.dogMesh||a.h.root;
      if(a.dead||a.downed||a.armored||!root.visible||root.parent!==scene||
        root.scale.x>1||root.scale.y>1||root.scale.z>1) continue;
      const p=root.position;
      sphere.center.copy(p);sphere.center.y+=1;
      let skip=!frustum.intersectsSphere(sphere);
      if(skip) stats.outside++;
      else if(p.distanceToSquared(camera.position)>9){
        for(const s of active){
          if(wallCoversActor(camera.position,p,s)){
            stats.covered++;skip=true;break;
          }
        }
      }
      if(skip){hidden.push(root);root.visible=false;}
    }
    stats.hidden=hidden.length;
    contacts(frustum);
  }
  function end(){
    // Não vazar visibilidade para tiros, IA, câmera fotográfica ou saves.
    for(const root of hidden) root.visible=true;
    hidden.length=0;
    renderer.shadowMap.autoUpdate=true;
  }
  return {begin,end,stats};
}
