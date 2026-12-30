'use strict';

// Apenas lotes decorativos fixos. As matrizes de colisão e a floresta,
// que já tem sua própria lista dinâmica, não entram nesta seleção.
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
    groups.push({m,bounds,cells,original:m.instanceMatrix.array.slice(),last:m.instanceMatrix.version,
      previous:Int32Array.from(cells,(_,i)=>i)});
  }
  return function select(frustum,full){
    for(const group of groups){
      const {m,cells,bounds,previous,original}=group;
      if(m.parent!==scene||group.last!==m.instanceMatrix.version)continue;
      if(m.position.lengthSq()||m.quaternion.w!==1||m.scale.x!==1||m.scale.y!==1||m.scale.z!==1)continue;
      const dst=m.instanceMatrix.array;
      if(!full&&!frustum.intersectsBox(bounds)){m.count=0;continue;}
      let n=0,dirty=false;
      for(let i=0;i<cells.length;i++){
        if(!full&&cells.length>=6&&!frustum.intersectsBox(cells[i]))continue;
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
    }
  };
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
