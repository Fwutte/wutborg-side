import * as THREE from "./vendor/three/three.module.js";

const TAU=Math.PI*2;
const skies={
  // Zenith, upper sky, horizon, cloud light and shade, far and near ridges.
  garden:["#1245bf","#239afa","#ffefbf","#fffef4","#9ed5ff","#91c7e6","#509db0"],
  coast:["#163cad","#148af5","#ffe5ae","#fff9e2","#92cbff","#83c1e6","#569db2"],
  night:["#070922","#201854","#f968a9","#8170c3","#483779","#554681","#32366c"],
  volcano:["#221641","#984260","#ffb14d","#ffb67e","#773753","#a94b4a","#633146"],
  frost:["#19349a","#568aea","#fff8ed","#fffffa","#a0c8ff","#a1c8ff","#6a97c6"],
  jungle:["#0b537f","#33b2d8","#fff4b1","#fffce3","#83d7dd","#81c8be","#41888a"],
  water:["#1453bf","#10a8ef","#fff4bd","#ffffff","#92e1fa","#70cadb","#4ca5bc"],
  glide:["#5632b9","#a579f4","#ffecac","#fff4d5","#ed9dd8","#efafd7","#ca91db"],
  magnet:["#05091d","#13145e","#36edfe","#9c8bff","#48237a","#4339a2","#282661"]
};

// One seamless, camera-centred panorama. Paint it once per course so cloud
// shading, distant crags and the night sky cost a single texture lookup.
function horizon(r,kind,random){
  const [top,blue,low,white,shade,far,near]=skies[kind];
  const night=kind==="night"||kind==="magnet",frost=kind==="frost";
  const canvas=document.createElement("canvas"),w=4096,h=768,base=620;
  const scale=r.compact?.5:1;
  canvas.width=w*scale;canvas.height=h*scale;
  const ctx=canvas.getContext("2d");ctx.scale(scale,scale);
  const gradient=(y,end,...colors)=>{
    const g=ctx.createLinearGradient(0,y,0,end);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  };
  function oval(x,y,a,b,fill){
    ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,TAU);ctx.fill();
  }
  function bloom(x,y,size,c){
    const glow=ctx.createRadialGradient(x,y,0,x,y,size);
    glow.addColorStop(0,c);glow.addColorStop(.26,c+"65");glow.addColorStop(1,c+"00");
    oval(x,y,size,size,glow);
  }
  ctx.fillStyle=gradient(0,base,top,top,blue,blue,low);ctx.fillRect(0,0,w,h);
  if(night){
    for(let i=0;i<1900;i++){
      const x=random()*w,y=random()*base,a=.4+random()**6*1.6;
      if(a>1.8)bloom(x,y,12,"#8acfff");
      oval(x,y,a,a,"#e3faff");
    }
    for(let x=0;x<w;x+=2){
      const y=380+60*Math.sin(x*TAU*3/w)+29*Math.cos(x*TAU*7/w);
      ctx.fillStyle=gradient(y-230,y,"#07faff00","#12ffff13","#56ffec46","#28f4ff00");
      ctx.fillRect(x,y-230,2,230);
    }
  }
  const sunX=night?1810:2490,sunY=night?407:358;
  bloom(sunX,sunY,350,night?"#a8affe":"#ffe091");
  bloom(sunX,sunY,92,"#fffdf4");
  oval(sunX,sunY,night?49:30,night?49:30,"#fffde6");
  if(kind==="magnet"){
    ctx.strokeStyle="#ff8def";ctx.lineWidth=6;
    ctx.beginPath();ctx.ellipse(sunX,sunY,91,16,-.32,0,TAU);ctx.stroke();
  }
  for(let i=0;i<95;i++){
    const x=random()*w,y=100+random()*390;
    oval(x,y,20+random()*93,1+random()*3,white+"33");
  }
  // Banked clouds with a light rim, blue undersides and sunlit billows.
  for(let i=0;i<42;i++){
    const x=(i+.45)*w/42,y=base-8-random()*(night?85:106);
    const size=18+random()**2*(night?41:54);
    const puffs=[];
    for(let j=-4;j<=4;j++){
      const a=size*(.78-Math.abs(j)*.11)*(.69+random()*.43);
      puffs.push([j*size*.43,-a*(.4+random()*.5),a]);
    }
    for(const offset of [0,-w,w]){
      if(x+offset< -size*3||x+offset>w+size*3)continue;
      ctx.save();ctx.translate(x+offset,y);
      const body=gradient(-1.3*size,size*.4,white,white,shade);
      for(const [u,v,a] of puffs)oval(u,v,a*1.15,a,white);
      for(const [u,v,a] of puffs)oval(u-2,v+4,a*1.14,a,body);
      oval(0,0,size*2.15,size*.33,body);
      for(const [u,v,a] of puffs)oval(u*1.2,v*.21,a*.9,a*.54,gradient(v*.21-a*.54,size*.37,white+"b0",shade));
      ctx.restore();
    }
  }
  for(let layer=0;layer<2;layer++){
    const color=layer?near:far;
    const amplitude=(frost?206:kind==="coast"||kind==="water"?83:kind==="glide"?47:125)*(layer?.58:1);
    const heights=[],steps=32;
    for(let i=0;i<steps;i++)heights.push(amplitude*(.27+random()*.73));
    const ridge=x=>{
      x=(x+w)%w;
      const i=Math.floor(x/128),a=heights[i],b=heights[(i+1)%steps];
      const ripple=n=>Math.sin(TAU*n*x/w);
      return a+(b-a)*(x%128)/128+amplitude*(.058*ripple(61)+.03*ripple(124)+.012*ripple(262))+.86*ripple(508);
    };
    // Trace continuous ridges even at half resolution, where individual
    // subpixel paint strokes would otherwise leak the sky through the snow.
    const spacing=1/scale;
    ctx.beginPath();ctx.moveTo(0,h);
    for(let x=0;x<=w;x+=spacing)ctx.lineTo(x,base-ridge(x));
    ctx.lineTo(w,h);ctx.closePath();
    ctx.fillStyle=gradient(base-amplitude,base,color,layer?far:color);
    ctx.fill();
    ctx.save();ctx.clip();
    for(let x=0;x<=w;x+=spacing){
      const extent=ridge(x),y=base-extent,light=.5+.5*Math.tanh((ridge(x+14)-ridge(x-14))*.043);
      if(frost||(!layer&&kind==="garden")){
        const snow=extent-amplitude*.64+Math.sin(x*.17)*3+Math.sin(x*.46);
        if(snow>0){
          ctx.fillStyle=light>.5?"#fffdf5":"#d5eaff";
          ctx.fillRect(x,y-2,spacing,snow*.86+2);
        }
      }
    }
    // Long diagonal faces on the sunlit slopes.
    ctx.globalAlpha=.24;
    ctx.fillStyle=white;
    for(let x=-128;x<=w;x+=128){
      const y=base-ridge(x);
      if(ridge(x)<ridge(x-128))continue;
      ctx.beginPath();ctx.moveTo(x-134,y-51);ctx.lineTo(x,y-51);
      ctx.lineTo(x,y);ctx.lineTo(x-39,y+44);ctx.lineTo(x-35,y+42);
      ctx.lineTo(x-124,base);ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle=gradient(521,base,low+"00",low+"80");ctx.fillRect(0,521,w,h-521);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=THREE.RepeatWrapping;map.repeat.y=w/(2*h);map.offset.y=(h-base-w/4)/h;
  const dome=r.sky=r.mesh(new THREE.SphereGeometry(350,64,40),new THREE.MeshBasicMaterial({
    map,side:THREE.BackSide,depthWrite:false,toneMapped:false,fog:false
  }),r.scene);
  dome.castShadow=dome.receiveShadow=false;
  r.deepSky=null;
  if(kind==="water"){
    // The glass reef has its own skylight. Keep both textures resident so
    // entering the water in one seat never invalidates the other view.
    const water=document.createElement("canvas");
    water.width=1024;water.height=512;
    const c=water.getContext("2d"),depth=c.createLinearGradient(0,89,0,259);
    depth.addColorStop(0,"#cefff7");depth.addColorStop(.58,"#55ede5");depth.addColorStop(1,"#258cab");
    c.fillStyle=depth;c.fillRect(0,0,1024,512);
    const rays=c.createLinearGradient(0,125,0,254);
    rays.addColorStop(0,"#eaffff73");rays.addColorStop(1,"#d5fffa00");
    c.fillStyle=rays;
    for(let i=0;i<78;i++){
      const x=512+450*Math.sin(i*42.17),w=1+i%7;
      c.beginPath();c.moveTo(x,125);c.lineTo(x+w,125);
      c.lineTo(x+w*2+32,254);c.lineTo(x+32,254);c.fill();
    }
    const texture=new THREE.CanvasTexture(water);texture.colorSpace=THREE.SRGBColorSpace;
    const mat=dome.material.clone();mat.map=texture;
    r.deepSky=r.mesh(dome.geometry,mat,r.scene);
    r.deepSky.castShadow=r.deepSky.receiveShadow=false;
    r.deepSky.visible=false;
  }
}

// Build a coloured, indexed prototype for each prop. Repeated props share
// geometry and material, including details like window frames and roof trim.
function makeProp(){
  const vertices=[],normals=[],colors=[],indices=[];
  const transform=new THREE.Matrix4(),rotation=new THREE.Quaternion(),normal=new THREE.Matrix3();
  const v=new THREE.Vector3(),tint=new THREE.Color();
  function add(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const {position:p,normal:n}=shape.attributes,base=vertices.length/3;
    rotation.setFromEuler(new THREE.Euler(rx,ry,rz,"YXZ"));
    transform.compose(v.set(x,y,z),rotation,new THREE.Vector3(w,h,d));
    normal.getNormalMatrix(transform);
    tint.set(color);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(transform);vertices.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,i).applyNormalMatrix(normal).normalize();normals.push(v.x,v.y,v.z);
      const ao=.65+.35*THREE.MathUtils.clamp(p.getY(i)+.5,0,1);
      colors.push(tint.r*ao,tint.g*ao,tint.b*(.35+.65*ao));
    }
    const index=shape.index;
    for(let i=0;i<(index?.count??p.count);i++)indices.push(base+(index?index.getX(i):i));
  }
  const box=(...args)=>add(cube,...args),ball=(...args)=>add(sphere,...args);
  const column=(c,x,y,z,top,bottom,h,n=10,...angles)=>add(new THREE.CylinderGeometry(top,bottom,h,n),c,x,y,z,1,1,1,...angles);
  const ring=(c,x,y,z,a,b,...angles)=>add(new THREE.TorusGeometry(a,b,6,36),c,x,y,z,1,1,1,...angles);
  function finish(){
    const geo=new THREE.BufferGeometry();
    for(const [key,values] of [["position",vertices],["normal",normals],["color",colors]])geo.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
    geo.setIndex(indices);return geo;
  }
  return {add,box,ball,column,ring,finish};
}
const cube=new THREE.BoxGeometry(),sphere=new THREE.SphereGeometry(1,8,6);
const foliage=new THREE.SphereGeometry(1,7,5);

function grove(kind,style){
  const m=makeProp(),{add,column,ball}=m;
  if(kind==="volcano"||kind==="magnet"){
    const lava=kind==="volcano";
    for(let i=0;i<5;i++){
      const x=Math.cos(i*2)*2,h=3+(i*3+style)%7;
      const color=lava?["#543546","#6b3b40","#443149"]:["#393d89","#334d91","#412874"];
      column(color[i%3],x,h/2-.6,i-2,1.1,1.6,h,6);
      column(lava?"#ff5626":style?"#43ecff":"#ff54d5",x,h-.6,i-2,1.1,1.1,.19,6);
      column(color[i%3],x,h-.25,i-2,.87,1.11,.55,6);
    }
  }else if(kind==="frost"){
    column("#844939",0,1.2,0,.24,.49,4,7);
    for(let i=0;i<4;i++){
      const w=2.7-i*.49,y=2.65+i*1.52;
      column("#13627a",0,y,0,.14,w,3.8,9);
      column(i===3?"#ffffff":"#e4faff",0,y+.49,0,.05,w*.98,3.65,9);
    }
  }else if(kind==="coast"||kind==="jungle"||kind==="water"&&!style){
    if(kind==="coast"){
      ball("#ffdd8f",0,-.55,0,4.73,1.15,4.73);
      ball("#7acd61",0,-.12,0,3.54,.99,3.54);
    }
    column("#885342",.55,3.6,0,.24,.56,8.5,9,0,0,-.14);
    for(let i=0;i<11;i++){
      const a=i*TAU/11,c=i%2?"#7ed442":"#1ba459";
      for(let j=0;j<3;j++){
        const d=.77+1.43*j;
        add(bud,c,1.1+d*Math.cos(a),8+[.24,.51,.02][j]+i%2*.47,d*Math.sin(a),1.25,.18,.72,0,-a,.57-.53*j);
      }
    }
    if(kind==="jungle"){
      for(let i=0;i<8;i++){
        const a=i*TAU/8,x=Math.cos(a),z=Math.sin(a);
        add(foliage,i%2?"#0c7049":"#22903b",x*2.35,.8,z*2.35,2.4,1.3+i%3*.42,2.36);
        add(bud,i%2?"#b8e63e":"#5bcc39",x*3.47,1.68,z*3.47,1.92,.31,.81,0,-a,.63);
        if(i%2)add(bud,"#ff5721",x*3.34,2.16,z*3.34,.39,.86,.37,0,-a,.48);
      }
    }
    for(let i=0;i<3;i++)ball("#e77f29",1+Math.cos(i*2)*.49,7.62,Math.sin(i*2)*.49,.4,.45,.4);
  }else if(kind==="water"){
    for(let i=-2;i<=2;i++){
      const c=i%2?"#ff5868":"#ff915f";
      column(c,i*.57,1.5,0,.23,.47,4,7,0,0,-i*.34);
      ball(c,i*1.14,1.5+2*Math.cos(i*.34),0,.26,.33,.26);
      column(c,i*1.14,2.1,0,.17,.22,1.75,6,0,0,-i*.34+.53);
    }
  }else{
    const palette=kind==="night"?["#392577","#af42b1","#ff71bc"]:
      kind==="glide"?["#8345aa","#ed82d5","#ffbadd"]:
      style===2?["#de4977","#ff89a3","#ffc0c1"]:style===1?["#08774b","#14a949","#6ad638"]:["#27943a","#85cb24","#c4e836"];
    column("#743c31",0,1.9,0,.28,.58,5,8);
    for(let i=0;i<5;i++){
      const a=i*TAU/5,x=Math.cos(a),z=Math.sin(a);
      column("#905136",x*.77,3,z*.77,.15,.28,2.35,6,0,-a,-.85);
      add(foliage,palette[0],x*1.5,4.35,z*1.5,1.63,1.55,1.65);
      add(foliage,palette[1],x*1.55,5.25+i%2*.43,z*1.55,1.77,1.47,1.73);
      add(foliage,palette[2],x*1.25,6.45,z*1.25,1.24,1,1.3);
    }
    add(foliage,palette[2],0,6.69,0,1.89,1.69,1.86);
  }
  return m.finish();
}

function flowerbed(kind){
  const m=makeProp(),{add}=m;
  const colors=kind==="night"||kind==="magnet"?["#46ecff","#fd57ec","#a096ff"]:
    kind==="water"||kind==="coast"?["#ff614b","#ffb862","#fff0d2"]:["#ff3672","#ffd126","#ffffea"];
  const leaves=kind==="glide"?"#9c60bd":kind==="night"?"#235193":kind==="water"?"#039c98":"#379832";
  for(let i=-1;i<=1;i++){
    add(bud,leaves,i*.95,.41,0,1.17,.77,1.1);
    add(bud,leaves,i*.95,.83,.33,.84,.57,.72);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      add(bud,colors[i+1],i*.95+.38*Math.cos(a),1.21+.23*Math.sin(a),.75*Math.sin(a),.24,.28,.24);
    }
  }
  return m.finish();
}
const bud=new THREE.IcosahedronGeometry(1);

function cottage(snow,style){
  const m=makeProp(),{box}=m;
  const trim=snow?"#663439":"#ffefd2",tile=snow?"#ecfaff":["#e33242","#1588b4","#e85424"][style];
  const wall=snow?"#ba6743":["#ffc258","#ff937c","#ffe2a2"][style];
  box(wall,0,2.48,0,6,6,5);
  box("#8e4a42",0,.45,0,6.24,1.15,5.18);
  box(trim,0,3.43,0,6.24,.27,5.21);
  box("#a04138",1.82,7,-.58,.82,3,.85);
  box(trim,1.82,8.49,-.58,1.19,.28,1.16);
  for(const side of [-1,1]){
    box(tile,0,6.17,side*1.58,7,.54,4.1,-side*.61);
    box(trim,0,4.96,side*3.18,7.1,.28,.19);
    for(const x of [-2.84,2.84])box(trim,x,2.61,side*2.52,.25,5.21,.23);
    for(const x of [-1.69,0,1.69]){
      box(trim,x,2.06,side*2.57,1.42,2.13,.14);
      box(snow?"#ffc957":"#27517a",x,2.06,side*2.68,1.13,1.87,.12);
      box(trim,x,2.06,side*2.77,.11,1.85,.13);
      box(trim,x,2.23,side*2.77,1.15,.1,.13);
      box("#774037",x,1.15,side*2.9,1.47,.38,.53);
      box("#4da444",x,1.46,side*2.93,1.37,.35,.47);
    }
    for(let j=-5;j<=5;j++)box(j%2?"#fff1c8":"#cd2740",j*.52,3.66,side*2.98,.52,.2,1.19,side*.37);
    box("#6c3432",side*3.01,1.48,0,.23,3.03,1.68);
    box(trim,side*3.04,4.12,0,.21,1.38,1.38);
    box("#225175",side*3.17,4.12,0,.09,1,1);
  }
  // Triangular gables close the ends of the pitched roof.
  box(wall,0,5.43,0,5.98,3.44,3.44,Math.PI/4);
  return m.finish();
}

function turret(){
  const m=makeProp(),{box,column,ball}=m;
  const stone="#fff0bd",gold="#ffb628",tile="#d7284a";
  column(stone,0,5,0,2.83,3.45,13,16);
  for(const y of [2,10.8,12.4])column(gold,0,y,0,3.18,3.36,.41,16);
  column("#f78b67",0,11.76,0,3.33,2.92,1.07,16);
  for(let j=0;j<8;j++){
    const a=TAU*j/8,x=Math.sin(a),z=Math.cos(a);
    box("#bc663e",x*3,8.1,z*3,1.1,2.72,.23,0,a);
    box("#30476f",x*3.13,8.08,z*3.13,.77,2.37,.19,0,a);
    box(stone,x*3.19,8.02,z*3.19,.1,2.4,.15,0,a);
  }
  for(let j=0;j<3;j++)column(tile,0,13.89+j*2.92,0,2.42-j*1.19,4.21-j*1.32,3.31,16);
  column(gold,0,22.17,0,.075,.11,3.41,8);
  ball(gold,0,21.13,0,.57,.57,.57);
  ball(gold,0,24,0,.21,.21,.21);
  box(tile,1.04,22.97,0,2.1,1.5,.1);
  box("#ff6642",2.69,22.64,.18,1.59,1.43,.1,0,-.24);
  return m.finish();
}

function windmill(blades){
  const m=makeProp(),{box,column,ball}=m;
  if(blades){
    for(let j=0;j<4;j++){
      const a=j*TAU/4,x=-Math.sin(a),y=Math.cos(a);
      box("#8b4430",x*3.51,y*3.51,0,.25,7.18,.27,0,0,a);
      box("#fff5d5",x*4.68,y*4.68,0,1.62,4.64,.17,0,0,a);
      for(const d of [5.94,6.65])box("#e13341",x*d,y*d,.01,1.67,.37,.22,0,0,a);
      box("#a65336",x*4.68-y*.81,y*4.68+x*.81,0,.15,4.77,.23,0,0,a);
    }
    ball("#ffb629",0,0,0,.84,.84,.52);
  }else{
    column("#fff0bd",0,5.14,0,1.98,3.43,12.31,16);
    column("#e03532",0,12.08,0,.34,3.11,3.89,16);
    column("#af5037",0,4.29,0,3.89,3.62,.45,16);
    ball("#ffba33",0,14.17,0,.43,.45,.43);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      box("#9c4a26",3.42*Math.sin(a),4.97,3.42*Math.cos(a),.16,1.07,.16);
      box("#31708b",2.72*Math.sin(a),6.23,2.72*Math.cos(a),.77,1.26,.14,0,a);
    }
    column("#9c4a26",0,5.48,0,3.54,3.54,.15,12);
  }
  return m.finish();
}

// Trackside spectators wear pit crew overalls and colour-matched headsets.
// Alternate groups cheer out of phase while sharing the same two meshes.
function supporters(row){
  const m=makeProp(),{box,ball}=m;
  for(let i=0;i<10;i++){
    const x=(i-4.5)*2.1,shirt=["#ff3841","#179dfd","#ffc72e","#29c895","#cd53ff"][(i+row)%5];
    const skin=["#ffb580","#bd6d43","#ffe1ac","#8a473d"][(i+row)%4];
    const ink="#152342";
    ball(shirt,x,.86,0,.39,.45,.32);
    box("#fff5d2",x,.76,.32,.49,.11,.08);
    ball(skin,x,1.42,0,.36,.38,.35);
    ball(shirt,x,1.63,-.03,.41,.26,.38);
    box(shirt,x,1.62,.31,.64,.062,.38);
    for(const side of [-1,1]){
      box(ink,x+side*.16,.41,0,.23,.47,.29);
      box(ink,x+side*.124,1.41,.331,.074,.121,.046);
      ball(ink,x+side*.36,1.42,-.01,.12,.19,.17);
      box(shirt,x+side*.4,1.12,0,.19,.51,.23,0,0,-side*.61);
      ball("#fffae8",x+side*.55,1.37,0,.15,.16,.15);
    }
    box(ink,x,1.257,.323,.14,.04,.027);
    if((i+row)%3===0){
      box(ink,x+.55,1.91,.05,.058,1.94,.062);
      box(shirt,x+.93,2.52,.05,.78,.62,.06);
      box("#fffadc",x+.93,2.53,.05,.79,.13,.08);
    }
  }
  return m.finish();
}

export function createScenery(r,track,{random,world,scale,cityStreet}){
  const kind=track.zone||track.theme;
  horizon(r,kind,random);
  const shaded=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.79});
  const lit=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const occupied=[],batches=new Map(),moving=[];
  const onBridge=f=>f>track.bridge[0]&&f<track.bridge[1];
  function spot(f,side,distance,radius,reserve=true){
    const s=f*track.length;
    const p=track.at(s,side*(track.widthAt(s)+distance/scale)),road=track.nearest(p.x,p.y);
    // Test against all roads, even the returning side of a tight switchback.
    if((road.distance-track.widthAt(road.s))*scale<radius+2.25)return;
    for(const route of track.routes){
      const clearance=route.width+(radius+.85)/scale;
      if(route.path.some(q=>(q.x-p.x)**2+(q.y-p.y)**2<clearance**2))return;
    }
    const v=world(p);
    if(occupied.some(o=>(o.x-v.x)**2+(o.z-v.z)**2<(o.radius+radius)**2))return;
    if(reserve)occupied.push({x:v.x,z:v.z,radius});
    return {x:v.x,y:r.groundHeight(p),z:v.z,ry:-Math.PI/2-p.heading-side*.84};
  }
  function put(name,make,p,size=1,glow=false){
    if(!batches.has(name))batches.set(name,{shape:make(),entries:[],glow});
    batches.get(name).entries.push({...p,sx:size,sy:size,sz:size});
  }
  function animate(shape,p,size,update,glow=false){
    const obj=r.mesh(shape,glow?lit:shaded,r.scene,p.x,p.y,p.z);
    obj.scale.setScalar(size);obj.rotation.y=p.ry;obj.castShadow=false;
    moving.push(t=>update(obj,t));
  }
  for(let row=0;row<2;row++){
    const crowd=supporters(row);
    for(const side of [-1,1]){
      const s=245+row*33,p=track.at(s,side*(track.widthAt(s)+104)),v=world(p);
      const ry=Math.PI/2-p.heading+side*Math.PI/2;
      animate(crowd,{x:v.x,y:v.y,z:v.z,ry},1,(obj,t)=>{
        obj.position.y=v.y+.15*Math.abs(Math.sin(t*4+side+row*1.6));
      });
    }
  }
  if(kind==="garden"){
    for(const [f,side] of [[.139,-1],[.415,1],[.798,-1]]){
      const center=spot(f,side,34,16);
      if(!center)continue;
      for(let j=-2;j<=2;j++){
        const a=center.ry+Math.PI/2,d=j*5.61;
        put("castle",turret,{...center,x:center.x+d*Math.sin(a),z:center.z+d*Math.cos(a)},[1.04,.81,1.56,1.14,.86][j+2]);
      }
    }
    const sails=windmill(true);
    for(const [f,side] of [[.069,-1],[.166,1],[.339,-1],[.609,1],[.746,-1],[.943,-1]]){
      const p=spot(f,side,11,7.3);
      if(!p)continue;
      put("mill",()=>windmill(false),p);
      animate(sails,{...p,x:p.x+Math.sin(p.ry)*2.87,y:p.y+9.62,z:p.z+Math.cos(p.ry)*2.87},1,
        (o,t)=>o.rotation.z=t*.51+f*10);
    }
  }
  if(kind==="garden"||kind==="frost"){
    for(const [start,side] of [[.032,1],[.086,-1],[.311,1],[.463,-1],[.572,1],[.696,-1],[.849,1],[.91,-1]]){
      for(let j=0;j<5;j++){
        const p=spot(start+j*.0101,side,10+random()*5,5);
        if(!p)continue;
        p.ry+=side*.54;
        put("house"+j%3,()=>cottage(kind==="frost",j%3),p,.9+random()*.23);
      }
    }
  }
  specialDistricts({kind,spot,put,animate,track,world,random});
  // Roll the ground up beyond the shoulders. Leave views over open water.
  const hills=[],colors={
    garden:["#81d735","#49b759"],frost:["#ecfaff","#badbed"],volcano:["#613544","#813e39"],
    jungle:["#219658","#107764"],water:["#2597a8","#2db4b1"],glide:["#ab71d5","#ef96ce"]
  }[kind];
  if(colors)for(let i=0;i<136;i++){
    const f=i/136,side=i%3? -1:1;
    const w=10+random()*14,p=spot(f,side,w+11+random()*19,w,false);
    if(!p)continue;
    hills.push({...p,y:p.y-3,sx:w,sz:w,sy:5+random()*w*.73,color:colors[i%2]});
  }
  if(hills.length){
    const hill=new THREE.SphereGeometry(1,24,16),pos=hill.attributes.position,tones=[];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const wave=Math.sin(x*5+z*2)*.08+Math.sin(z*12+x*9)*.026;
      pos.setY(i,y+wave);
      const t=THREE.MathUtils.smoothstep(y+wave,.16,.96);
      tones.push(.22+.65*t,.48+.43*t,.75+.17*t);
    }
    hill.setAttribute("color",new THREE.Float32BufferAttribute(tones,3));hill.computeVertexNormals();
    r.instance(hill,shaded,hills).castShadow=false;
  }
  if(kind==="jungle"){
    const canopy=makeProp();
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      canopy.add(foliage,i%2?"#126c43":"#13883c",Math.cos(a)*4.2,4.7+i%3*2.25,Math.sin(a)*4.2,4.91,5.46,4.91);
      canopy.add(foliage,i%2?"#4dab32":"#6ec333",Math.cos(a)*4.2,8.35+i%3*2.25,Math.sin(a)*4.2,4.41,3.47,4.41);
    }
    for(let i=0;i<225;i++){
      const p=spot(i/225,i%2?1:-1,19+random()*11,11,false);
      if(p)put("jungle",canopy.finish,p,.78+random()*.42);
    }
  }
  const count=r.compact?335:480;
  for(let i=0;i<count;i++){
    const f=random(),side=i%2?1:-1;
    if(onBridge(f)||kind==="coast"&&cityStreet(f)||f<.022)continue;
    const size=.6+random()*.85;
    const coral=kind==="water"&&(i%2===1||f>.14&&f<.33);
    const palms=kind==="coast"||kind==="jungle"||kind==="water"&&!coral;
    const radius=palms?6.08:kind==="magnet"||kind==="volcano"?4.45:3.37;
    const p=spot(f,side,6+random()*21,radius*size);
    if(!p)continue;
    if(kind==="coast")p.y=-.12;
    const style=kind==="garden"?(Math.sin(f*42+side)>.4?2:i%2):
      kind==="water"?Number(coral):["volcano","magnet"].includes(kind)?i%2:0;
    put("grove"+style,()=>grove(kind,style),p,size);
  }
  if(!["frost","volcano","coast"].includes(kind)){
    for(let i=0;i<750;i++){
      const side=i%2?1:-1,f=i/750;
      if(f<.025||onBridge(f)||Math.sin(f*81+side)<-.24)continue;
      const p=spot(f,side,4.21,1.87,false);
      if(!p)continue;
      p.ry+=side*.84+Math.PI/2;
      put("flowers",()=>flowerbed(kind),p,.83+random()*.21);
    }
  }
  const cellsInView=[];
  for(const [name,{shape,entries,glow}] of batches){
    // Partition the heavier batches so the two split-screen views can cull independently.
    const cells=new Map();
    for(const p of entries){
      const key=entries.length>45?Math.floor(p.x/78)+","+Math.floor(p.z/78):"all";
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(p);
    }
    for(const cell of cells.values()){
      const mesh=r.instance(shape,glow?lit:shaded,cell);
      mesh.name=name;mesh.castShadow=!glow&&name!=="flowers";
      if(entries.length>45){
        mesh.computeBoundingSphere();
        cellsInView.push(mesh);
      }
    }
  }
  // Beyond opaque fog the projection still extends to the sky. Skip those
  // batches per lens, never sharing the first driver's visibility with seat two.
  r.cullScenery=(camera,far)=>{
    for(const mesh of cellsInView){
      const {center,radius}=mesh.boundingSphere;
      mesh.visible=center.distanceToSquared(camera.position)<(far+radius)**2;
    }
  };
  r.sceneryMotion=t=>{for(const update of moving)update(t);};
  r.sceneryMotion(0);
}

function specialDistricts({kind,spot,put,animate,track,world,random}){
  if(kind==="frost"){
    // The gondolas travel between two towers. Both cables stay above jumps.
    const car=makeProp(),steel="#224773";
    car.box("#ff3529",0,-3.3,0,3.8,1.3,2.7);
    car.box("#193b66",0,-2.14,0,3.76,1.25,2.67);
    car.box("#f7ffff",0,-1.47,0,4,.34,2.98);
    car.box(steel,0,-.69,0,.19,1.47,.19);
    for(const x of [-1.77,0,1.77])car.box("#fa5738",x,-2,0,.18,1.21,2.71);
    for(const z of [-1.36,1.36])car.box("#ffdc62",0,-3.15,z,3.77,.27,.12);
    const cabin=car.finish();
    for(const f of [.079,.405,.736]){
      const a=spot(f-.017,-1,18,4),b=spot(f+.017,1,18,4);
      if(!a||!b)continue;
      const line=makeProp(),height=Math.max(a.y,b.y)+24;
      const distance=Math.hypot(b.x-a.x,b.z-a.z),ry=Math.atan2(a.z-b.z,b.x-a.x);
      for(const x of [-distance/2,distance/2]){
        line.column(steel,x,-14,0,.47,1.57,28,8);
        line.box(steel,x,0,0,.91,.7,7);
        line.box("#fff7eb",x,.47,0,1.06,.35,7.14);
      }
      for(const side of [-1,1]){
        line.box(steel,0,0,side*2.7,distance,.13,.13);
        animate(cabin,{x:0,y:height,z:0,ry},1,(obj,t)=>{
          const u=.5+side*.44*Math.sin(t*.21+f*10);
          obj.position.x=a.x+(b.x-a.x)*u+Math.sin(ry)*side*2.7;
          obj.position.z=a.z+(b.z-a.z)*u+Math.cos(ry)*side*2.7;
        });
      }
      put("cable"+f,line.finish,{x:(a.x+b.x)/2,y:height,z:(a.z+b.z)/2,ry});
    }
  }
  if(kind==="magnet"||kind==="night"){
    const city=kind==="night";
    for(let i=0;i<42;i++){
      const side=i%2?1:-1,p=spot((i+.5)/42,side,18+random()*17,12);
      if(!p)continue;
      const size=.68+random()*.51,style=i%3,c=["#3cfff6","#ff42ae","#ffc84b"][style];
      const body=makeProp(),glow=makeProp();
      if(city){
        const h=21+style*10;
        body.column("#1c224c",0,h/2-2,0,4.52,6,h+4,8);
        body.column("#36306c",0,h+1,0,3.04,3.52,4,8);
        body.column("#213358",0,h+5,0,.12,.57,8,8);
        glow.ball(c,0,h+9,0,.4,.4,.4);
        for(let j=2;j<=h;j+=2){
          const radius=6.11-1.48*(j+4)/(h+4);
          glow.column(j%6?"#488dfb":c,0,j,0,radius,radius,.21,8);
        }
        for(const y of [h,h+2])glow.ring(c,0,y,0,4.74,.22,Math.PI/2);
      }else{
        body.column("#403579",0,6,0,1.3,3.7,14,8);
        body.ring("#253667",0,19,0,7.2,1.2);
        glow.ring(c,0,19,0,7.2,1.24);
        glow.ring("#64fff9",0,19,0,5.32,.18);
        for(let j=0;j<12;j++){
          const a=j*TAU/12;
          body.box("#242958",Math.sin(a)*7.2,19+Math.cos(a)*7.2,0,2.14,3.6,3.1,0,0,-a);
        }
        glow.add(new THREE.OctahedronGeometry(),c,0,19,0,2.09,4,2.09);
      }
      put("core"+style,body.finish,p,size);
      put("neon"+style,glow.finish,p,size,true);
    }
  }
  if(kind==="coast"){
    for(let i=0;i<16;i++){
      const f=.414+i*.017,p=spot(f,i%3?-1:1,15+random()*22,8);
      if(!p||p.y>-.6)continue;
      const boat=makeProp(),c=i%2?"#ff3d39":"#16b4e1";
      boat.ball("#fff6e3",0,.46,0,6,1.43,1.93);
      boat.ball("#1d5281",0,.13,0,6.12,1.18,1.99);
      boat.column("#764931",0,7,0,.09,.16,14,8);
      for(let j=0;j<7;j++){
        const w=4.4-j*.57;
        boat.box(j%3?"#fffae5":c,-w/2,2.89+j*1.52,0,w,1.53,.14);
        boat.box("#fffdeb",w*.52,2.67+j*1.22,0,w*.85,1.23,.14);
      }
      boat.box(c,1,13.43,0,2,.85,.14);
      put("sail"+i%2,boat.finish,{...p,y:-.04,ry:i*.8},.66+random()*.69);
    }
  }
  if(kind==="volcano"||kind==="jungle"){
    const fire=kind==="volcano",cliff=makeProp(),flow=makeProp(),spray=makeProp();
    const stone=fire?"#592d42":"#33655b",cap=fire?"#923741":"#79c731",c=fire?"#ff4924":"#23c9eb",light=fire?"#ffce3d":"#affbff";
    for(let j=-3;j<=3;j++){
      const h=27-Math.abs(j)*3.76;
      cliff.column(stone,j*3,h/2-2,0,3.13,5.2,h+4,7);
      cliff.column(cap,j*3,h-.72,0,3.22,3.41,1.95,7);
      if(!fire)cliff.ball("#248b4b",j*3,h+.46,0,4.4,2.18,4.28);
    }
    for(let j=-2;j<=2;j++){
      const h=26-Math.abs(j)*3.83,width=fire?.79:2.99;
      flow.box(c,j*3,h/2,4.72,width,h,.64,-.088);
      flow.box(light,j*3,h/2,5.09,width*.35,h,.28,-.088);
      for(let n=0;n<6;n++)spray.ball(n%2?light:c,j*3+random()*2.2-1.1,random()*1.13,n*.28,1.31,1.08,1.31);
    }
    const foam=spray.finish();
    for(const f of [.089,.321,.533,.731,.928]){
      const p=spot(f,-1,24,15);
      if(!p)continue;
      put("bluff",cliff.finish,p);
      put("cascade",flow.finish,p,1,true);
      animate(foam,{...p,x:p.x+Math.sin(p.ry)*6.24,z:p.z+Math.cos(p.ry)*6.24},1,
        (obj,t)=>obj.position.y=p.y+.48+.41*Math.sin(t*2.6+f*10),true);
    }
  }
  if(kind==="glide"){
    const island=makeProp();
    for(let i=0;i<3;i++){
      island.column(["#6547a1","#9864be","#d28fb8"][i],0,-7.5+i*3.1,0,4+i*2,1+i*2,3.42,9);
    }
    island.ball("#ffb0dd",0,0,0,8.5,1.52,8.5);
    island.column("#fff5d8",0,5.31,0,1.47,2.33,10.17,10);
    for(let j=0;j<3;j++){
      island.ring("#ffba33",0,3+j*3,0,2.8-j*.28,.42,Math.PI/2);
    }
    island.column("#d0448e",0,12,0,.23,3.19,5,12);
    for(let i=0;i<5;i++)island.ball("#ffeff2",Math.sin(i)*6,.81,Math.cos(i)*6,3.16,2.07,3.61);
    for(let i=0;i<20;i++){
      const p=spot(.036+i*.05,i%2?1:-1,15+random()*15,11,false);
      if(p)put("islands",island.finish,{...p,y:15+random()*14},.59+random()*.68);
    }
  }
  if(kind==="water"){
    const kelp=makeProp();
    for(let i=-3;i<=3;i++){
      const h=3+Math.cos(i*3.2)*1.13;
      kelp.add(foliage,i%2?"#07be8e":"#4ee897",i*.56,h-.59,Math.sin(i),.42,h,.24,0,i*.7,-i*.17);
      kelp.add(bud,i%2?"#9460fa":"#ff8b44",i*.88,.86,.27,.54,1.3,.47,0,0,i*.16);
    }
    for(let i=0;i<30;i++){
      const p=spot(.16+i*.005,i%2?-1:1,7.77,4.76,false);
      if(p)put("kelp",kelp.finish,p,1.12);
    }
    const shoal=makeProp();
    for(let n=0;n<11;n++){
      const x=random()*5-2.5,y=random()*3,z=random()*9;
      const c=n%3?"#ff9933":"#ffdf31";
      shoal.ball(c,x,y,z,.34,.64,1.18);
      shoal.ball("#fff0bc",x,y,z,.36,.67,.26);
      shoal.add(bud,c,x,y,z-1.12,.17,.59,.51);
      for(const side of [-1,1])shoal.ball("#13244c",x+side*.25,y+.11,z+.59,.12,.13,.14);
    }
    const fish=shoal.finish();
    for(let i=0;i<8;i++){
      const s=(.175+i*.016)*track.length,side=i%2?-1:1;
      const p=track.at(s,side*track.widthAt(s)*.66),v=world(p,6);
      animate(fish,{x:v.x,y:v.y,z:v.z,ry:Math.PI/2-p.heading},1,(obj,t)=>{
        const travel=3*Math.sin(t*.48+i);
        obj.position.set(v.x+travel*Math.cos(p.heading),v.y+.81*Math.sin(t+i),v.z+travel*Math.sin(p.heading));
        obj.rotation.y=Math.PI/2-p.heading+side*.61+.21*Math.sin(t*1.9+i);
      });
    }
  }
}
