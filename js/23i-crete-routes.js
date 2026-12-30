'use strict';

// Volumes simples com o mesmo material em todas as faces. A malha continua
// individual para raios e colisões. Os adornos são unidos em mergeDress().
function creteBlock(x0,x1,z0,z1,y,h,mat,surf='stone',cover=false){
  const s=addBlock(x0,x1,z0,z1,h,{y0:y,mat,surf,cover,seg:4});
  s.mesh.material=mat;
  s.dressed=true;
  return s;
}
function creteTrim(x,y,z,w,h,d,mat){
  const m=new T.Mesh(BOX(w,h,d),mat);
  m.position.set(x,y,z);
  return dressAdd(m);
}
function creteSign(x,y,z,label,width=3){
  const sign=poster(x,y,z,0,width,.68,(g,w,h)=>{
    g.fillStyle='#243331';g.fillRect(0,0,w,h);
    g.strokeStyle='#d7b685';g.lineWidth=3;g.strokeRect(3,3,w-6,h-6);
    g.font='bold 27px sans-serif';g.fillStyle='#ffe6b4';g.textAlign='center';
    g.fillText(label,w/2,h/2+9,w-16);
  });
  sign.material.emissiveMap=sign.material.map;
  sign.material.emissive.setHex(0x777065);
}
// Edifício de serviço com duas saídas. Origem no meio da parede de fundo.
function creteStation(x,y,z,M,wall,title){
  const stone=(a,b,c,d,h,dy=0)=>creteBlock(x+a,x+b,z+c,z+d,y+dy,h,wall);
  stone(-5,5,0,.4,3.4);
  stone(-5,-4.6,.4,3,3.4);stone(-5,-4.6,5.5,10,3.4);
  stone(-5,-4.6,3,5.5,.9,2.5);
  stone(4.6,5,.4,10,3.4);
  for(const side of [-1,1]){
    const a=side<0?-4.6:1.4;
    stone(a,a+3.2,9.6,10,1.1);stone(a,a+3.2,9.6,10,1.1,2.3);
    for(const dx of [0,2.6])stone(a+dx,a+dx+.6,9.6,10,1.2,1.1);
    for(const dx of [.6,1.6,2.6])creteTrim(x+a+dx,y+1.7,z+9.8,.09,1.2,.24,M.wood);
  }
  stone(-1.4,1.4,9.6,10,.9,2.5);
  stone(-5.35,5.35,-.3,10.6,.22,3.4);
  for(let k=-5;k<=5;k++)creteTrim(x+k,y+3.28,z+5.1,.12,.22,11.6,M.wood);
  for(const dx of [-4.88,-1.32,1.32,4.88])creteTrim(x+dx,y+1.44,z+10.04,.14,2.88,.14,M.wood);
  for(const h of [.22,2.38,3.52])creteTrim(x,y+h,z+10.03,10,.1,.14,M.wood);
  creteSign(x,y+2.97,z+(y===0?10.14:13.27),title,3.8);
  for(const side of [-1,1]){
    const cx=x+side*3.5;
    creteBlock(cx-.8,cx+.8,z+.4,z+2.3,y,1.24,M.wood,'wood',true);
    for(let k=0;k<3;k++)creteTrim(cx,y+.2+k*.4,z+2.31,1.65,.06,.08,M.board);
  }
}
function buildPowerStation10(M,Q,N){
  // Baía de 16 × 48 m para além do antigo limite x=88.
  const cliff=(x0,x1,z0,z1)=>creteBlock(x0,x1,z0,z1,0,6,M.rock);
  cliff(88,108,-74,-24);cliff(88,108,24,74);cliff(104,108,-24,24);
  floorPlane(12,70,74,5,M.road,'stone',.018);
  floorPlane(29,7,89.5,14,M.road,'stone',.021);
  creteStation(95,0,-6,M,Q.ochre,'CENTRAL ELÉTRICA');
  for(const [x,z,w,d,h] of [[35,29,7,1,1.2],[47,24,1,7,1.6],[65,19,7,1,1.2],
    [78,8,1,11,1.45],[84,18,6,1,1.1],[86,-9,1,9,1.65],[74,-17,8,1,1.2],[60,-14,1,7,1.65]]){
    creteBlock(x-w/2,x+w/2,z-d/2,z+d/2,0,h,Q.stone,'stone',true);
  }
  creteSign(35,.74,29.53,'CENTRAL   →');
  creteSign(84,.68,18.53,'CENTRAL   ↗');
  // Isoladores e cabos até a central. Sem luzes adicionais por poste.
  const poles=[[68,14],[80,6],[90,4]];
  for(const [i,[x,z]] of poles.entries()){
    if(i<2)creteBlock(x-.16,x+.16,z-.16,z+.16,0,5.9,M.wood,'wood');
    else creteTrim(x,4.65,z,.26,2.5,.26,M.wood);
    creteTrim(x,5.6,z,.22,.18,2.1,M.wood);
    for(const side of [-1,1]){
      creteTrim(x,5.82,z+side*.8,.18,.32,.18,Q.cream);
      if(!i)continue;
      const [a,b]=poles[i-1],wire=new T.QuadraticBezierCurve3(
        V3(a,5.94,b+side*.8),V3((a+x)/2,4,(b+z)/2+side*.8),V3(x,5.94,z+side*.8));
      dressAdd(new T.Mesh(new T.TubeGeometry(wire,10,.032,4,false),Q.dark));
    }
  }
  for(const side of [-1,1])for(let j=0;j<5;j++){
    creteTrim(95+side*3,.32+j*.135,4.16,2.45,.09,.13,Q.shutter);
  }
  // Painel com fusíveis, cabos e lâmpada piloto.
  creteBlock(94,96,-5.6,-5.24,.65,1.5,M.board,'metal');
  for(const dx of [-.66,-.22,.22,.66]){
    creteTrim(95+dx,2.7,-5.51,.055,1.12,.055,M.drum);
    creteTrim(95+dx,1.45,-5.18,.17,.62,.1,Q.cream);
    for(const h of [1.14,1.76])creteTrim(95+dx,h,-5.13,.23,.1,.12,M.drum);
  }
  const pilot=addMesh(BOX(.44,.12,.05),M.red,95,1.98,-5.19,null);
  const lamp=new T.PointLight(0xffbc68,1.35,10,1.3);
  lamp.position.set(95,2.8,-2);scene.add(lamp);
  for(let x=86;x<104;x+=3)for(let z=-22;z<24;z+=3)N.push({x,z});
  for(const [x,z] of [[95,5],[95,2],[95,-1],[95,-4],[91,-1.6],[89,-1.6],[87,-1.6]])N.push({x,z});
  return {pilot,lamp};
}
function cutPower10(){
  const power=G.refs.power;
  power.pilot.visible=false;power.lamp.intensity=0;
  breakLamp(G.sl.lamp,false);
}
function powerInteraction10(){
  W.interactables.push({id:'power10',pt:()=>V3(95,1.45,-5.06),r:2.4,hold:()=>1.5,
    label:()=>G.flags.powerCut?null:'Retirar os fusíveis do holofote (segure)',
    use:()=>{
      if(G.flags.powerCut)return;
      G.flags.powerCut=true;cutPower10();complete('power10');
      G.radioMsg('ÉLISE','Rede desligada. A torre perdeu o holofote. Pela saída lateral, sigo para o furgão.');
      cp10();
    }});
}
function buildWestFlank11(M,Q,N){
  // Entrada de serviço pela encosta, ligada à trilha do portão sul.
  creteBlock(-90,-82,-40,90,0,9,M.rock);
  const wing=addWalk(-82,-66,-10,62,Y11,{mat:M.rock,top:M.dune,seg:5});
  wing.dressed=true;
  creteBlock(-82,-66,-10.4,-10,Y11,1.5,M.rock);
  for(const [a,b] of [[-82,-76],[-72,-66]])creteBlock(a,b,62,62.4,Y11,1.3,M.rock);
  const steps=stairSteps('z',62,1,-76,-72,Y11-.2,19,M.rock,M.rock);
  for(const s of steps)s.mesh.material=M.rock;
  floorPlane(68,5,-43,75,M.road,'stone',.02);
  creteStation(-74,Y11,33,M,Q.quay,'PAIOL OESTE');
  for(const [x,z,w,d] of [[-14,70,6,1],[-31,79,8,1],[-52,71,7,1],[-70,79,6,1]]){
    creteBlock(x-w/2,x+w/2,z-d/2,z+d/2,0,1.35,M.rock,'stone',true);
  }
  creteSign(-14,.82,70.53,'←   PAIOL');
  for(const [x,z,w,d] of [[-78,52,7,1],[-65,48,1,9],[-59,37,7,1],[-72,26,11,1],[-60,17,1,10],[-70,8,9,1]]){
    creteBlock(x-w/2,x+w/2,z-d/2,z+d/2,Y11,1.4,MAT.sandbag,'sandbag',true);
  }
  // Abrigo de lona sobre a entrada do paiol, com caixas fora do corredor.
  for(const side of [-1,1]){
    const x=-74+side*3;
    creteBlock(x-.09,x+.09,45.85,46.05,Y11,2.65,M.wood,'wood');
    for(let k=0;k<3;k++){
      const cx=x+side*(k%2)*1.2,cy=Y11+(k===2?1:0);
      creteBlock(cx-.56,cx+.56,43.4,44.55,cy,1,MAT.crate,'wood',true);
    }
  }
  for(let k=0;k<10;k++){
    const x=-77.24+k*.72;
    creteTrim(x,Y11+2.94,44.55,.72,.075,3.32,k%2?M.cot:Q.shutter).rotation.x=.17;
    creteTrim(x,Y11+2.55,46.15,.72,.25,.07,k%2?M.cot:Q.shutter);
  }
  creteBlock(-75.2,-72.8,34,35,Y11,.92,M.wood,'wood',true);
  const caseMesh=addMesh(BOX(1.25,.38,.65),Q.shutter,-74,Y11+1.12,34.5,'metal');
  for(const dx of [-.46,.46])addMesh(BOX(.08,.4,.68),Q.cream,dx,0,0,null,caseMesh);
  creteSign(-74,Y11+1.8,33.43,'CARGAS',2.4);
  for(let x=-80;x<=-62;x+=3)for(let z=-8;z<=61;z+=3)N.push({x,z});
  for(let x=-79;x<-18;x+=3)for(let z=70;z<=82;z+=3)N.push({x,z});
  for(let k=0;k<19;k++)N.push({x:-74,z:62+(k+.5)*.36});
  for(const [x,z] of [[-74,69.5],[-74,61],[-74,44],[-74,42],[-74,39],[-74,36],[-78,37],[-80,37]])N.push({x,z});
  return caseMesh;
}
function cacheInteraction11(){
  W.interactables.push({id:'cache11',pt:()=>V3(-74,Y11+1.12,34.85),r:2.35,hold:()=>1.2,
    label:()=>G.flags.cache11?null:'Recolher uma carga de reserva (segure)',
    use:()=>{
      if(G.flags.cache11)return;
      G.flags.cache11=true;G.refs.cache.visible=false;
      G.flags.charges11=(G.flags.charges11??2)+1;
      complete('cache11');pickupMsg('Paiol oeste · +1 carga-relógio');cp11();
    }});
}
function rescueBoats11(Q){
  const mtb=new T.Group(),dinghy=new T.Group();
  mtb.position.set(52,-.5,-49);mtb.rotation.y=.42;
  dinghy.position.set(52,-.18,-31.35);dinghy.rotation.y=.25;scene.add(mtb,dinghy);
  harborHull09(mtb,19,4.3,Q.hull,Q.hullW,1.1,-.6);
  harborHull09(dinghy,3.8,1.65,Q.shutter,Q.wood,.36,-.25);
  for(const z of [-.85,0,.85])addMesh(BOX(1.42,.12,.32),Q.cream,0,.44,z,null,dinghy);
  for(const s of [-1,1]){
    harborBeam09(dinghy,[s*.48,.56,1.35],[s*.7,.56,-1.15],.046,Q.wood);
    for(let k=0;k<2;k++)addMesh(BOX(.48,.56,.07),Q.shutterB,s*(.31+.65*k),2.52,.97,null,mtb);
  }
  for(const side of [-1,1]){
    for(const z of [-4,-1,2,5])harborBeam09(mtb,[side*1.86,1.1,z],[side*1.86,1.83,z],.035,Q.dark);
    harborBeam09(mtb,[side*1.86,1.83,-4],[side*1.86,1.83,5],.04,Q.dark);
    harborBeam09(mtb,[side*1.86,1.83,5],[side*1.42,1.2,8],.04,Q.dark);
  }
  addMesh(BOX(2.75,1.9,4.4),Q.hull,0,2.05,-1.3,null,mtb);
  addMesh(BOX(3.1,.18,4.8),Q.hullW,0,3.07,-1.3,null,mtb);
  harborBeam09(mtb,[0,1.1,2.3],[0,6.2,2.3],.07,Q.dark);
  harborBeam09(mtb,[-1.6,5,2.3],[1.6,5,2.3],.05,Q.dark);
  addMesh(BOX(.05,.7,1.2),Q.hullB,0,5.74,2.95,null,mtb);
  return {mtb,dinghy};
}

// addBlock reserva um grupo por face. Se as seis usam o mesmo material,
// basta um desenho. Preserva malhas, UVs, colisores e alvos de tiro.
function compactCreteMaterials(){
  for(const s of W.solids){
    const mats=s.mesh?.material;
    if(Array.isArray(mats)&&mats.length===6&&mats.every(m=>m===mats[0]))s.mesh.material=mats[0];
  }
}
