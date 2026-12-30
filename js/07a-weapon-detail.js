'use strict';

// Arredonda os cantos das peças grandes sem subdividir os pequenos pinos.
function bevelWeaponPart(source){
  if(source.type!=='BoxGeometry') return source.clone();
  const {width:w,height:h,depth:d}=source.parameters;
  const size=Math.min(w,h,d);
  if(size<.016) return source.clone();
  const r=Math.min(size*.23,.012), core=V3(w/2-r,h/2-r,d/2-r);
  const geo=new T.BoxGeometry(w,h,d,3,3,3), p=geo.attributes.position,n=geo.attributes.normal;
  const point=V3(), center=V3(), normal=V3();
  for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i);
    for(const k of ['x','y','z']){
      const side=Math.sign(point[k]);
      center[k]=side*core[k];
      if(Math.abs(point[k])<core[k]) point[k]=center[k];
    }
    normal.subVectors(point,center).normalize();
    point.copy(center).addScaledVector(normal,r);
    p.setXYZ(i,point.x,point.y,point.z); n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return geo;
}

// Partes rígidas usam cores por vértice e uma malha por acabamento.
// A mão de apoio, o carregador e a ação preservam seus pivôs independentes.
function packWeaponParts(root,skip,finishes){
  const batches=new Map();
  function visit(o){
    if(skip.has(o)) return;
    if(o.isMesh){
      const material=finishes.get(o.material)||finishes.get('cloth');
      if(!batches.has(material)) batches.set(material,[]);
      batches.get(material).push(o);
    }
    for(const child of o.children) visit(child);
  }
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  visit(root);
  for(const [mat,parts] of batches){
    const pos=[],normals=[],tint=[],uv=[],indices=[];
    for(const mesh of parts){
      const geo=bevelWeaponPart(mesh.geometry).applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
      const {position:p,normal:n}=geo.attributes, c=mesh.material.color;
      const base=pos.length/3;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        pos.push(x,y,z); normals.push(n.getX(i),n.getY(i),n.getZ(i));
        uv.push((z+x*.24)*3,(y+x*.67)*9);
        tint.push(c.r,c.g,c.b);
      }
      if(geo.index){ for(const i of geo.index.array) indices.push(base+i); }
      else for(let i=0;i<p.count;i++) indices.push(base+i);
      mesh.parent.remove(mesh);
    }
    const out=new T.BufferGeometry();
    for(const [key,data] of [['position',pos],['normal',normals],['color',tint],['uv',uv]])
      out.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
    out.setIndex(indices);
    root.add(new T.Mesh(out,mat));
  }
}

function detailWeapons(gun,grip){
  const grain=wood=>canvasTex(128,64,(ctx,w,h)=>{
    const R=mulberry32(wood?45:82);
    ctx.fillStyle='#fafafa'; ctx.fillRect(0,0,w,h);
    for(let i=0;i<180;i++){
      const x=R()*w,y=R()*h;
      ctx.strokeStyle='rgba(42,31,19,'+R()*(wood?.33:.14)+')';
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+20,y+(wood?R()*8-4:0),x+10+R()*54,y);
      ctx.stroke();
    }
  });
  const steel=new T.MeshPhongMaterial({vertexColors:true,map:grain(false),specular:0x67727e,shininess:29});
  const walnut=new T.MeshPhongMaterial({vertexColors:true,map:grain(true),specular:0x251c14,shininess:13});
  const cloth=new T.MeshPhongMaterial({vertexColors:true,specular:0x101010,shininess:9});
  const alloy=c=>new T.MeshPhongMaterial({color:c});
  gun.color.setHex(0x424c55);
  const rim=alloy(0x859199), black=alloy(0x161c21), brass=alloy(0xc49549), blue=alloy(0x254c58);
  const finishes=new Map([[gun,steel],[rim,steel],[black,steel],[blue,steel],[brass,steel],[grip,walnut],['cloth',cloth]]);
  const box=(parent,w,h,d,x,y,z,mat)=>{
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    part.position.set(x,y,z); parent.add(part); return part;
  };
  const ring=(parent,r,d,x,y,z,mat)=>{
    const part=new T.Mesh(new T.CylinderGeometry(r,r,d,16),mat);
    part.rotation.x=Math.PI/2; part.position.set(x,y,z); parent.add(part); return part;
  };
  const light=new T.DirectionalLight(0xa4caff,.56);
  light.position.set(-2,1,-1); vmScene.add(light);
  for(const [id,m] of Object.entries(VM.models)){
    const {g,mag,lh}=m;
    const moving=new T.Group(); g.add(moving); m.action=moving;
    // As peças originais de madeira dos modelos longos recebem o mesmo veio.
    if(m.wood) finishes.set(m.wood,walnut);
    if(id==='pistol'){
      m.hip.set(.135,-.136,-.392);
      moving.add(m.slide);
      delete m.slide;
      box(g,.034,.019,.16,0,-.019,-.079,black);
      ring(g,.011,.17,0,.001,-.155,gun);
      for(const side of [-1,1]){
        box(moving,.002,.003,.168,.017*side,.016,-.095,rim);
        for(let j=0;j<8;j++) box(moving,.002,.027,.002,.017*side,0,-.009-j*.005,black);
        box(moving,.003,.003,.001,.009*side,.027,-.0075,brass);
      }
      box(moving,.021,.002,.041,0,.0205,-.078,black);
      box(moving,.015,.002,.029,0,.021,-.081,rim);
      box(g,.009,.017,.009,0,.007,.009,black);
      m.ads.y=-.033;
    }else if(id==='smg'||id==='silenced'){
      const smg=id==='smg';
      m.hip.set(.14,-.137,-.414);
      ring(g,.024,.018,0,0,smg?.054:.033,black);
      ring(g,.022,.005,0,0,smg?.064:.044,rim);
      for(let j=0;j<4;j++) ring(g,smg?.023:.022,.005,0,0,-.028-j*.01,black);
      for(const side of [-1,1]){
        box(g,.003,.005,.135,side*.021,.003,-.14,black);
        if(smg) for(let j=0;j<5;j++) box(g,.009,.005,.014,side*.01,.014,-.32-j*.025,black);
      }
      box(moving,.04,.009,.012,.032,0,-.075,rim);
      ring(moving,.009,.016,.052,0,-.075,black);
      if(smg){
        box(g,.074,.046,.052,-.035,0,-.15,gun);
        box(g,.068,.005,.004,-.038,.024,-.15,rim);
        m.ads.y=-.041;
      }else ring(g,.017,.018,0,0,-.304,black);
    }else if(id==='rifle'){
      ring(g,.024,.013,0,.075,.108,black);
      ring(g,.019,.003,0,.075,.115,blue);
      ring(g,.012,.002,0,.078,.117,black);
      for(const z of [-.18,.015]){
        ring(g,.025,.018,0,.075,z,rim);
        box(g,.032,.039,.02,0,.041,z,gun);
      }
      box(g,.022,.015,.022,0,.102,-.084,black);
      for(const z of [-.4,-.302]) box(g,.053,.076,.014,0,-.02,z,black);
      for(const o of m.boltParts) moving.add(o);
      delete m.boltParts;
      ring(moving,.016,.12,0,.02,-.014,rim);
    }else if(id==='mg'){
      box(g,.074,.013,.274,0,.03,-.092,gun);
      for(const side of [-1,1]){
        box(g,.003,.006,.26,side*.036,.034,-.09,rim);
        box(g,.009,.031,.009,side*.012,.05,-.034,black);
      }
      for(const z of [-.34,-.79,-.83]) ring(g,.032,.016,0,.01,z,gun);
      for(let j=0;j<6;j++) ring(mag,.007,.075,-.05-j*.015,.052,-.138,brass);
      box(moving,.059,.014,.017,.045,.003,-.08,gun);
      box(g,.006,.03,.009,0,.054,-.785,black);
      box(g,.076,.095,.014,0,-.02,.107,black);
      for(let j=0;j<5;j++) box(g,.048,.003,.004,0,.026,.043+j*.012,rim);
      m.ads.y=-.07;
    }else if(id==='pzf'){
      for(const z of [-.29,-.165,.08,.24]) ring(g,.033,.015,0,0,z,black);
      ring(g,.031,.025,0,0,-.09,brass);
      for(let i=0;i<3;i++) box(g,.021,.002,.004,0,.031,-.191+i*.014,rim);
      m.ads.y=-.101;
    }else if(id==='xbow'){
      for(const side of [-1,1]){
        box(g,.006,.014,.42,side*.014,.007,-.177,rim);
        box(g,.029,.029,.046,side*.288,0,-.38,brass);
        const cord=box(g,1,.003,.003,side*.146,.019,-.21,black);
        m.cords.push({cord,side});
        box(mag,.018,.002,.062,side*.009,.03,-.107,brass);
      }
      box(g,.042,.027,.096,0,.005,.04,gun);
      for(const side of [-1,1]) box(g,.006,.026,.009,side*.014,.031,.064,black);
      m.ads.y=-.048;
    }
    if(id==='pistol'||id==='silenced'||id==='smg'){
      for(const sign of [-1,1]){
        const z=id==='silenced'?0:-.053;
        box(g,.002,.008,.017,.017*sign,-.017,z,gun);
        box(g,.002,.004,.004,.018*sign,-.017,z,rim);
      }
    }
    if(id==='rifle'||id==='mg'){
      for(const sign of [-1,1])for(let i=0;i<3;i++)
        box(g,.003,.006,.006,sign*(id==='mg'?.036:.026),.007,-.053-i*.044,rim);
    }
    packWeaponParts(g,new Set([mag,lh,moving,...(m.cords||[]).map(c=>c.cord)]),finishes);
    if(lh) packWeaponParts(lh,new Set(),finishes);
    if(moving.children.length) packWeaponParts(moving,new Set(),finishes);
    if(mag.isGroup) packWeaponParts(mag,new Set(),finishes);
  }
}

// Valores em radianos e metros. O tempo de cada evento vem da arma.
const VM_MOTION={
  pistol:{tilt:.65,pitch:-.21,travel:[-.03,-.19,.04],roll:.036,settle:16},
  silenced:{tilt:.46,pitch:-.12,travel:[0,-.18,.065],roll:.015,settle:18},
  rifle:{tilt:.38,pitch:-.30,travel:[-.04,-.16,.10],roll:.054,settle:10},
  smg:{tilt:-.34,pitch:-.17,travel:[-.245,-.035,.01],roll:.024,settle:19},
  mg:{tilt:-.49,pitch:-.13,travel:[-.155,-.105,.06],roll:.029,settle:15},
  pzf:{tilt:.24,pitch:-.39,travel:[-.14,.05,-.3],roll:.066,settle:9},
  xbow:{tilt:.23,pitch:-.28,travel:[-.05,.125,.07],roll:.018,settle:13}
};
function vmEase(t){t=clamp(t,0,1);return t*t*(3-2*t);}
const VM_RESPONSE={
  pistol:[.032,.11,.77],silenced:[.019,.045,0],smg:[.014,.043,.78],
  rifle:[.059,.135,1.3],mg:[.021,.057,1.12],pzf:[.08,.12,1.4],xbow:[.03,.034,0]
};

function animateAction(m,P,s,w){
  const id=P.cur, reload=s.state==='RELOAD', a=P.ammo[id];
  const loaded=!!a&&a.mag>0, single=w.rocket||w.bolt;
  const change=reload?clamp((s.t-w.reload.out)/(w.reload.in-w.reload.out),0,1):0;
  const travel=vmEase(change/.39)*(1-vmEase((change-.58)/.42));
  const move=VM_MOTION[id].travel;
  m.mag.position.copy(m.magHome);
  m.mag.visible=single?loaded||change>.58:true;
  m.mag.position.x+=move[0]*travel;
  m.mag.position.y+=move[1]*travel;
  m.mag.position.z+=move[2]*travel;
  m.mag.rotation.z=travel*(id==='mg'?-.38:id==='smg'?.13:-.11);
  if(m.lh){
    const grip=reload?vmEase(s.t/w.reload.out)*(1-vmEase((s.t-w.reload.in)/(w.reload.end-w.reload.in))):0;
    const side=id==='mg'?-.065:id==='smg'?-.025:id==='xbow'?0:.012;
    m.lh.position.set(move[0]*travel*.88+grip*side,move[1]*travel-.02*grip,move[2]*travel+grip*.04);
    m.lh.rotation.set(.35*travel,grip*.09,-grip*.15);
  }
  if(w.bolt){
    const draw=loaded?1:change;
    for(const {cord,side} of m.cords){
      const dz=.31*draw;
      cord.position.z=-.38+dz*.5;
      cord.rotation.y=side*Math.atan2(dz,.292);
      cord.scale.x=Math.hypot(.292,dz);
    }
  }
  const cycle=P.cur===VM.firedId?clamp(1-s.cd*w.rpm/60,0,1):1;
  const manual=id==='rifle'||id==='silenced';
  const slide=manual?Math.sin(Math.PI*clamp((cycle-.19)/.59,0,1)):VM.kick*20;
  const rack=reload?Math.sin(Math.PI*clamp((s.t-w.reload.in)/(w.reload.end-w.reload.in),0,1)):0;
  m.action.position.z=(manual?.066:.036)*Math.max(slide,rack,id==='pistol'&&!loaded?1:0);
  m.action.rotation.z=manual?slide*.64:0;
}
