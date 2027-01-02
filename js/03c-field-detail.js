'use strict';

// A seleção afeta apenas o desenho de lotes fixos. A floresta já tem
// sua própria lista dinâmica e fica fora desta seleção.
function staticBatches(){
  const groups=[], matrix=new T.Matrix4();
  for(const m of scene.children){
    if(!m.isInstancedMesh||!m.userData.fixedSet||m.instanceColor||
       m.instanceMatrix.usage!==T.StaticDrawUsage||!m.count)continue;
    const geo=m.geometry;
    if(!geo.boundingBox)geo.computeBoundingBox();
    const bounds=new T.Box3(),cells=[];
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,matrix);
      const b=geo.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.08);
      bounds.union(b);cells.push(b);
    }
    // O Three.js lê a mesma BufferAttribute no render e nos raycasts.
    // Mantém um vetor compacto separado para o desenho e restaura os
    // índices completos ao sair, inclusive se o render lançar uma exceção.
    // Em lotes grandes, testa primeiro setores de 6 m. Não reordena
    // instâncias transparentes e não cria caixas durante a partida.
    const sectors=[],owner=[];
    if(cells.length>=48){
      const grid=new Map(),center=new T.Vector3();
      for(const cell of cells){
        cell.getCenter(center);
        const key=Math.floor(center.x/6)+','+Math.floor(center.y/6)+','+Math.floor(center.z/6);
        let sector=grid.get(key);
        if(!sector){
          sector={bounds:new T.Box3(),state:0};
          sectors.push(sector);grid.set(key,sector);
        }
        sector.bounds.union(cell);
        owner.push(sector);
      }
    }
    const original=m.instanceMatrix.array;
    groups.push({m,bounds,cells,sectors,owner,original,compact:original.slice(),last:m.instanceMatrix.version,
      full:true,
      previous:Int32Array.from(cells,(_,i)=>i)});
  }
  // No r128 o raycast de um lote testa todas as instâncias. Reutiliza a
  // caixa do lote completo e delega ao motor se o lote tiver mudado.
  const targets=new Set(W.shootables),identity=new T.Matrix4();
  for(const group of groups){
    const {m,bounds,original,cells}=group;
    if(!targets.has(m))continue;
    const exact=m.raycast;
    m.raycast=function(caster,hits){
      if(this.instanceMatrix.array===original&&this.count===cells.length&&
         this.instanceMatrix.version===group.last&&this.matrixWorld.equals(identity)&&
         !caster.ray.intersectsBox(bounds))return;
      exact.call(this,caster,hits);
    };
  }
  const changed=[];
  function select(frustum,full,covered,stats){
    for(const group of groups){
      const {m,cells,bounds,previous,original}=group;
      if(m.parent!==scene||group.last!==m.instanceMatrix.version)continue;
      if(m.position.lengthSq()||m.quaternion.w!==1||m.scale.x!==1||m.scale.y!==1||m.scale.z!==1)continue;
      if(m.count!==cells.length||m.instanceMatrix.array!==original)continue;
      if(full&&group.full)continue;
      changed.push(group);
      const dst=m.instanceMatrix.array=group.compact;
      if(!full&&!frustum.intersectsBox(bounds)){m.count=0;continue;}
      if(!full&&covered&&covered(bounds)){stats.decor+=cells.length;m.count=0;continue;}

      if(!full){
        for(const sector of group.sectors){
          sector.state=!frustum.intersectsBox(sector.bounds)?1:
            covered&&covered(sector.bounds)?2:0;
        }
      }
      let n=0,dirty=false;
      for(let i=0;i<cells.length;i++){
        if(!full){
          const sector=group.owner[i];
          if(sector&&sector.state){
            if(sector.state===2)stats.decor++;
            continue;
          }
          if(!frustum.intersectsBox(cells[i]))continue;
          if(covered&&covered(cells[i])){stats.decor++;continue;}
        }
        if(previous[n]!==i){
          for(let k=0;k<16;k++)dst[n*16+k]=original[i*16+k];
          previous[n]=i;dirty=true;
        }
        n++;
      }
      if(dirty){
        m.instanceMatrix.updateRange.count=n*16;
        m.instanceMatrix.needsUpdate=true;
        group.last=m.instanceMatrix.version;
      }
      m.count=n;
      group.full=n===cells.length;
    }
  }
  select.restore=()=>{
    for(const {m,original,cells} of changed){
      m.instanceMatrix.array=original;
      m.count=cells.length;
    }
    changed.length=0;
  };
  return select;
}

// Uma única passagem para todas as sombras de contato. Não cria mapas de
// sombra para as luzes locais, nem atores extras na lista de tiros.
function contactLayer(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(20,15,10,.57)');g.addColorStop(.52,'rgba(23,18,13,.29)');
  g.addColorStop(1,'rgba(28,21,18,0)');c.fillStyle=g;c.fillRect(0,0,64,64);
  const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const circles=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,96);
  const matrix=new T.Matrix4();
  circles.count=0;circles.frustumCulled=false;circles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(circles);
  return function update(frustum){
    let n=0;
    for(const a of G.actors){
      const root=a.dogMesh||a.h.root,p=root.position;
      if(!root.visible||root.parent!==scene||a.hidden||a.gone||a.dead||
         p.distanceToSquared(camera.position)>1600||!frustum.containsPoint(p))continue;
      const y=heightAt(p.x,p.z);
      if(Math.abs(p.y-y)>.25)continue;
      const radius=a.dogMesh?1.32:a.crouch>.5?1.16:.96;
      matrix.makeScale(radius,1,radius*.82);matrix.setPosition(p.x,y+.026,p.z);
      circles.setMatrixAt(n++,matrix);
      if(n===96)break;
    }
    circles.count=n;
    if(n){circles.instanceMatrix.updateRange.count=n*16;circles.instanceMatrix.needsUpdate=true;}
  };
}

const breezePhase={value:0};
function foliage(mat){
  if(mat.userData.breeze)return mat;
  mat.userData.breeze=true;
  mat.customProgramCacheKey=()=> 'foliage-066';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.breezePhase=breezePhase;
    shader.vertexShader='uniform float breezePhase;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 leaf = vec4(position,1.);
      #ifdef USE_INSTANCING
        leaf = instanceMatrix * leaf;
      #endif
      vec3 worldLeaf=(modelMatrix*leaf).xyz;
      float wave = breezePhase + dot(worldLeaf.xz,vec2(.49,.32));
      float sway=(sin(wave)+.38*sin(wave*1.73))*.025;
      transformed.x+=sway;
      transformed.z+=sway*.42;
    `);
  };
  mat.needsUpdate=true;
  return mat;
}
