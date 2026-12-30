'use strict';

// Cada bloco permanece um alvo independente. Só reordenamos intervalos de
// índices da mesma malha, preservando as normais, UVs e materiais de cada face.
function compactBlockGroups(geo,materials){
  const byMaterial=new Map();
  for(const group of geo.groups){
    const mat=materials[group.materialIndex];
    if(!byMaterial.has(mat)) byMaterial.set(mat,[]);
    byMaterial.get(mat).push(group);
  }
  if(byMaterial.size===geo.groups.length) return;
  if(byMaterial.size===1){
    geo.clearGroups();
    geo.addGroup(0,geo.index.count,0);
    return;
  }
  const index=geo.index.array, source=index.slice();
  geo.clearGroups();
  let offset=0;
  for(const groups of byMaterial.values()){
    const from=offset;
    for(const {start,count} of groups){
      index.set(source.subarray(start,start+count),offset);
      offset+=count;
    }
    geo.addGroup(from,offset-from,groups[0].materialIndex);
  }
}

// Pigmento mais escuro junto ao chão e sob as saliências. A cor é calculada
// no carregamento, sem criar uma luz ou uma textura para cada construção.
function shadeWalls(mesh,cache){
  const geo=mesh.geometry, {position:p,normal:n}=geo.attributes;
  const h=geo.parameters.height;
  if(h<.5||mesh.material.some(m=>!m||m.transparent||m.vertexColors||m.isMeshBasicMaterial)) return;
  mesh.material=mesh.material.map(m=>{
    if(!cache.has(m)){
      const copy=m.clone();
      copy.vertexColors=true;
      cache.set(m,copy);
    }
    return cache.get(m);
  });
  const colors=new Uint8Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)+h*.5;
    const value=n.getY(i)>.5?1:n.getY(i)<-.5?.69:
      1-.27*Math.max(0,1-y/1.25)-.09*Math.max(0,1-(h-y)/.9);
    const v=Math.round(255*value);
    colors[3*i]=colors[3*i+1]=v; colors[3*i+2]=Math.min(255,v+Math.round(9*(1-value)));
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3,true));
}

// Um mapa de contato para os pisos da missão. Somente alvenaria fixa ao
// nível da rua pode projetar sombra. Portas e veículos móveis ficam de fora.
function shadeFloors(floors,walls){
  if(!floors.length||!walls.length) return;
  const bounds=new T.Box3();
  for(const m of floors){
    m.geometry.computeBoundingBox();
    bounds.union(m.geometry.boundingBox);
  }
  const w=bounds.max.x-bounds.min.x,d=bounds.max.z-bounds.min.z;
  if(!(w>0&&d>0)) return;
  const size=settings.quality==='baixo'?256:512;
  const c=document.createElement('canvas');
  c.width=c.height=size;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,size,size);
  ctx.scale(size/w,size/d);
  ctx.translate(-bounds.min.x,-bounds.min.z);
  for(const s of walls){
    const breadth=Math.min(1.25,s.maxY*.28);
    for(let i=5;i>=1;i--){
      const r=breadth*i/5;
      ctx.fillStyle='rgba(0,0,0,'+(.035+(5-i)*.033)+')';
      ctx.fillRect(s.minX-r,s.minZ-r,s.maxX-s.minX+2*r,s.maxZ-s.minZ+2*r);
    }
  }
  const map=new T.CanvasTexture(c);
  map.flipY=false;
  const cache=new Map();
  for(const m of floors){
    if(!cache.has(m.material)){
      const copy=m.material.clone();
      copy.aoMap=map;
      cache.set(m.material,copy);
    }
    m.material=cache.get(m.material);
    const p=m.geometry.attributes.position, uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){
      uv[2*i]=(p.getX(i)-bounds.min.x)/w;
      uv[2*i+1]=(p.getZ(i)-bounds.min.z)/d;
    }
    m.geometry.setAttribute('uv2',new T.BufferAttribute(uv,2));
  }
}

const weatheredMaps=new WeakSet();
function weatherSurface(tex,wood){
  if(!tex||weatheredMaps.has(tex)) return;
  weatheredMaps.add(tex);
  const {width:w,height:h}=tex.image, g=tex.image.getContext('2d');
  const R=mulberry32(w*37+h);
  g.save();
  for(let i=0;i<w*h/15;i++){
    g.fillStyle=R()>.54?'rgba(255,242,204,.065)':'rgba(32,21,12,.083)';
    g.fillRect(Math.floor(R()*w),Math.floor(R()*h),wood?4+R()*13:1+R()*3,1);
  }
  // Veios, marcas de infiltração e fissuras no próprio mapa compartilhado.
  for(let i=0;i<Math.ceil(w*h/12500);i++){
    let x=R()*w,y=R()*h;
    const r=(.045+R()*.17)*Math.min(w,h);
    const wash=g.createRadialGradient(x,y,0,x,y,r);
    wash.addColorStop(0,wood?'rgba(64,26,10,.17)':'rgba(54,41,25,.12)');
    wash.addColorStop(1,'rgba(45,34,21,0)');
    g.fillStyle=wash;g.fillRect(x-r,y-r,r*2,r*2);
    if(i%3)continue;
    g.beginPath();g.moveTo(x,y);
    const tilt=R()-.5;
    for(let j=0;j<10;j++){
      x+=wood?R()*8:(R()-.5+tilt)*5;y+=wood?R()-.5:1+R()*4;
      g.lineTo(x,y);
      if(!wood&&j===5){g.lineTo(x+6,y+4);g.lineTo(x+8,y+11);g.moveTo(x,y);}
    }
    g.strokeStyle='rgba(39,28,20,.31)';g.lineWidth=.85;g.stroke();
    g.save();g.translate(1,0);g.strokeStyle='rgba(255,247,212,.16)';g.stroke();g.restore();
  }
  g.restore(); tex.needsUpdate=true;
}

function finishSurfaces(){
  for(const key of ['cobble','concrete','mstone','plaster','lime','dust5','stone9','rock6','tfloor','terra5','sandbag','wood','floorWood']){
    weatherSurface(TEX[key],key==='wood'||key==='floorWood');
  }
  const walls=[], floors=[], cache=new Map();
  for(const m of W.shootables){
    if(m.parent!==scene) continue;
    const geo=m.geometry, mat=m.material;
    if(!geo||!mat) continue;
    if(m.userData.worldBlock&&Array.isArray(mat)){
      compactBlockGroups(geo,mat);
      const s=m.userData.solid;
      if(!m.visible||!s||s.door||s.walk||!s.active||s.minY>.06||s.maxY<.55) continue;
      if(m.userData.mat==='stone'||m.userData.mat==='sandbag'){
        shadeWalls(m,cache);
        walls.push(s);
      }
    }else if(geo.type==='PlaneGeometry'&&geo.attributes.normal.getY(0)>.99&&
      Math.abs(geo.attributes.position.getY(0))<.06&&m.position.lengthSq()===0&&
      (mat.isMeshPhongMaterial||mat.isMeshLambertMaterial)&&!mat.transparent&&!mat.aoMap){
      floors.push(m);
    }
  }
  shadeFloors(floors,walls);
}

// Nuvens com bordas difusas em camadas, desenhadas uma vez na cúpula do céu.
function paintClouds(g,w,h,R,count,night){
  g.save();
  const tint=night?'118,138,166':'255,247,222';
  for(let i=0;i<count;i++){
    const x=R()*w, y=h*(.32+R()*.16), width=50+R()*124;
    for(let j=0;j<9;j++){
      const u=j/8, px=x+(u-.5)*width, py=y+R()*7;
      const ry=(3+R()*12)*(1-.7*Math.abs(2*u-1)), rx=width*(.17+R()*.24);
      const a=(night?.045:.105)*(.5+R());
      for(const dx of [-w,0,w]){
        if(px+dx+rx<0||px+dx-rx>w) continue;
        g.save(); g.translate(px+dx,py); g.scale(rx,ry);
        const haze=g.createRadialGradient(0,0,0,0,0,1);
        haze.addColorStop(0,'rgba('+tint+','+a+')');
        haze.addColorStop(1,'rgba('+tint+',0)');
        g.fillStyle=haze; g.fillRect(-1,-1,2,2); g.restore();
      }
    }
  }
  g.restore();
}

// Cada copa tem três saias irregulares. Neve e folhagem usam a mesma
// geometria opaca, evitando uma segunda copa transparente por árvore.
function pineCanopy(snow){
  const pos=[], colors=[], R=mulberry32(2044);
  const vertex=(x,y,z,c)=>{pos.push(x,y,z);colors.push(c.r,c.g,c.b);};
  const n=MAT_HQ?9:6;
  for(let layer=0;layer<3;layer++){
    const base=-.5+layer*.257, radius=1-layer*.246;
    const rim=[], peak=new T.Color(snow?0xdceafa:0x466147);
    for(let j=0;j<n;j++){
      const angle=j*2*Math.PI/n+layer*.37, r=radius*(.84+R()*.16);
      const col=new T.Color(snow?0x243c3d:0x142d20);
      if(snow) col.lerp(peak,.08+R()*.35);
      rim.push([Math.cos(angle)*r,base+R()*.062,Math.sin(angle)*r,col]);
    }
    for(let j=0;j<n;j++){
      vertex(...rim[(j+1)%n]); vertex(...rim[j]); vertex(0,base+.5,0,peak);
      vertex(...rim[j]); vertex(...rim[(j+1)%n]); vertex(0,base+.1,0,new T.Color(0x14231e));
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

// Three r128 não descarta instâncias individuais. Somente os lotes visuais
// da floresta usam esta lista compacta. A física mantém todos os troncos.
function plantForest(trunks,tops,snow){
  if(!tops.length) return;
  const stem=instanced(new T.CylinderGeometry(.5,.65,1,6,1,true),hm(0x362821),trunks);
  const crown=instanced(pineCanopy(snow),new T.MeshLambertMaterial({vertexColors:true}),tops);
  if(typeof foliage==='function')foliage(crown.material);
  const boxes=tops.map(([x,y,z,w,h,d])=>new T.Box3(V3(x-w,0,z-d),V3(x+w,y+h*.55,z+d)));
  const batches=[stem,crown].map(mesh=>{
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return {mesh,original:mesh.instanceMatrix.array.slice()};
  });
  const frustum=new T.Frustum(), clip=new T.Matrix4(), previous=new Int32Array(boxes.length).fill(-1);
  G.updateForest=()=>{
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip);
    // Na névoa exponencial, a contribuição do objeto aqui já é menor que 1/255.
    if(scene.fog&&scene.fog.isFogExp2){
      frustum.planes[4].constant-=Math.max(0,camera.far-2.4/scene.fog.density);
    }
    let count=0, dirty=false;
    for(let i=0;i<boxes.length;i++){
      if(!frustum.intersectsBox(boxes[i])) continue;
      if(previous[count]!==i){
        previous[count]=i; dirty=true;
        for(const {mesh,original} of batches){
          const dst=mesh.instanceMatrix.array;
          for(let k=0;k<16;k++) dst[count*16+k]=original[i*16+k];
        }
      }
      count++;
    }
    for(const {mesh} of batches){
      mesh.count=count;
      if(dirty&&count){
        mesh.instanceMatrix.updateRange.count=count*16;
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
  };
}

function winterSurface(road){
  const key=road?'winterRoad':'snow';
  if(TEX[key]) return TEX[key];
  TEX[key]=canvasTex(256,256,(g,w,h)=>{
    const R=mulberry32(road?52:19);
    g.fillStyle=road?'#696965':'#c0cedb';g.fillRect(0,0,w,h);
    for(let i=0;i<2400;i++){
      g.fillStyle=R()<.5?'rgba(255,255,255,.11)':'rgba(42,56,88,.065)';
      g.fillRect(R()*w,R()*h,1+R()*6,1+R()*2);
    }
    if(road){
      for(const x of [0,256,62,113,143,194]){
        const edge=x===0||x===256, r=edge?46:9;
        const band=g.createLinearGradient(x-r,0,x+r,0);
        band.addColorStop(0,'rgba(100,110,130,0)');
        band.addColorStop(.5,edge?'#b6c4d1':'rgba(30,25,24,.45)');
        band.addColorStop(1,'rgba(100,110,130,0)');
        g.fillStyle=band;g.fillRect(x-r,0,2*r,h);
        if(!edge) for(let y=0;y<h;y+=5){
          g.fillStyle='rgba(212,218,222,.13)';g.fillRect(x-4,y,8,1);
        }
      }
    }
  },road?1:5);
  return TEX[key];
}
