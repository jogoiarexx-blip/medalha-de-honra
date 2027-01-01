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
  if(!Array.isArray(m.material)||m.material.length!==6||m.material.some(mat=>!mat||!mat.visible||mat.transparent||
    mat.alphaTest||mat.opacity<1||mat.displacementMap||!mat.depthWrite||mat.side===T.BackSide||mat.wireframe)) return false;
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

// Calcula uma vez por face as inclinações dos quatro limites da sombra
// projetada pelo bloco. Um volume só é descartado se couber inteiro.
function prepareFace(face,eye,w,dx,dz){
  const x=dx>dz,origin=x?eye.x:eye.z,side=x?eye.z:eye.x;
  const min=x?w.minX:w.minZ, gap=x?dx:dz;
  face.x=x;
  face.sign=origin<min?1:-1;
  face.origin=origin;face.side=side;face.y=eye.y;face.gap=gap+.02;
  face.left=((x?w.minZ:w.minX)+.015-side)/gap;
  face.right=((x?w.maxZ:w.maxX)-.015-side)/gap;
  face.bottom=(w.minY+.015-eye.y)/gap;
  face.top=(w.maxY-.015-eye.y)/gap;
  return face;
}
function faceCoversBox(f,box){
  const a=box.min,b=box.max;
  const lo=(f.x?a.x:a.z)-f.origin,hi=(f.x?b.x:b.z)-f.origin;
  const near=f.sign>0?lo:-hi;
  if(near<=f.gap)return false;
  const far=f.sign>0?hi:-lo;
  return (f.x?a.z:a.x)-f.side>f.left*(f.left>0?far:near)&&
    (f.x?b.z:b.x)-f.side<f.right*(f.right>0?near:far)&&
    a.y-f.y>f.bottom*(f.bottom>0?far:near)&&
    b.y-f.y<f.top*(f.top>0?near:far);
}

function createVisibility(){
  const walls=W.solids.filter(solidWall).map(w=>({
    w,face:{},box:new T.Box3(new T.Vector3(w.minX,w.minY,w.minZ),new T.Vector3(w.maxX,w.maxY,w.maxZ))
  }));
  // Limita o custo para milhares de detalhes. Paredes menores ainda podem
  // ocultar atores, mas só as seis de maior peso entram no teste dos lotes.
  const testFace=faceCoversBox,best=[],scores=new Float64Array(6);
  function covered(box){
    for(let i=0;i<best.length;i++)if(testFace(best[i],box))return true;
    return false;
  }
  function collectWalls(){
    active.length=best.length=0;
    const eye=camera.position;
    for(const wall of walls){
      const {w,box}=wall;
      if(box.min.x!==w.minX||box.max.x!==w.maxX||box.min.y!==w.minY||
         box.max.y!==w.maxY||box.min.z!==w.minZ||box.max.z!==w.maxZ)continue;
      if(!frustum.intersectsBox(box)||!wallStillFixed(w)||!solidWall(w))continue;
      active.push(wall);
      const dx=Math.max(0,w.minX-eye.x,eye.x-w.maxX),dz=Math.max(0,w.minZ-eye.z,eye.z-w.maxZ);
      if(dx<=.15&&dz<=.15)continue;
      const area=(w.maxY-w.minY)*(dx>dz?w.maxZ-w.minZ:w.maxX-w.minX);
      const score=area/(1+dx*dx+dz*dz);
      if(best.length===6&&score<=scores[5])continue;
      let i=Math.min(5,best.length);
      while(i>0&&score>scores[i-1]){
        best[i]=best[i-1];scores[i]=scores[i-1];i--;
      }
      scores[i]=score;best[i]=prepareFace(wall.face,eye,w,dx,dz);
    }
  }
  const select=staticBatches(),contacts=contactLayer();
  const active=[],hidden=[],frustum=new T.Frustum(),clip=new T.Matrix4();
  const sphere=new T.Sphere(new T.Vector3(),2.1);
  const stats={hidden:0,outside:0,covered:0,shadowRefresh:false};
  let first=true,shadowAge=0,lastQuality=null;
  function begin(dt){
    stats.hidden=stats.outside=stats.covered=stats.decor=0;
    const shadows=renderer.shadowMap;
    // Sol fixo. Em Médio, reaproveita a sombra entre atualizações a 24 Hz.
    // Em Alto, mantém 2048 px e limita a 30 Hz. Força ao mudar de perfil.
    if(shadows.enabled){
      const interval=settings.quality==='alto'?1/30:1/24;
      shadowAge+=Math.max(0,dt);
      const reset=first||lastQuality!==settings.quality||!!APP.debug;
      const refresh=reset||shadowAge>=interval;
      lastQuality=settings.quality;
      shadows.autoUpdate=refresh;
      shadows.needsUpdate=refresh;
      if(refresh) shadowAge=reset?0:shadowAge%interval;
      stats.shadowRefresh=refresh;
    }else {stats.shadowRefresh=false;lastQuality=null;}
    breezePhase.value=simTime*1.26;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const idle=APP.state!=='PLAYING'||APP.debug;
    const full=idle||stats.shadowRefresh;
    if(!full)collectWalls();
    select(frustum,full,best.length?covered:null,stats);
    if(idle){contacts(frustum);return;}
    if(first){
      for(const a of G.actors) if(a.h.lodFar) lodSoldier(a);
      first=false;
    }
    // Um personagem fora da tela ainda pode projetar sombra dentro dela.
    if(stats.shadowRefresh){contacts(frustum);return;}
    // Oculta só durante o desenho. Revalida a posição antes de usar a
    // caixa original e deixa o Three.js avaliar blocos móveis normalmente.
    for(const {w,box} of active){
      if(w.mesh.children.length||!covered(box))continue;
      hidden.push(w.mesh);w.mesh.visible=false;stats.decor++;
    }
    const blocks=hidden.length;
    for(const a of G.actors){
      const root=a.dogMesh||a.h.root;
      if(a.dead||a.downed||a.armored||!root.visible||root.parent!==scene||
        root.scale.x>1||root.scale.y>1||root.scale.z>1) continue;
      const p=root.position;
      sphere.center.copy(p);sphere.center.y+=1;
      let skip=!frustum.intersectsSphere(sphere);
      if(skip) stats.outside++;
      else if(p.distanceToSquared(camera.position)>9){
        for(const {w:s} of active){
          if(wallCoversActor(camera.position,p,s)){
            stats.covered++;skip=true;break;
          }
        }
      }
      if(skip){hidden.push(root);root.visible=false;}
    }
    stats.hidden=hidden.length-blocks;
    contacts(frustum);
  }
  function end(){
    // Não vazar visibilidade para tiros, IA, câmera fotográfica ou saves.
    for(const root of hidden) root.visible=true;
    hidden.length=0;
    if(select.restore)select.restore();
    renderer.shadowMap.autoUpdate=true;
  }
  return {begin,end,stats};
}
