import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world, material } from "./kart-racer-world.js?v=depth24";
import { makeProp } from "./kart-racer-scenery.js?v=depth24";

const TAU=Math.PI*2;
const vertex=`
  varying vec2 coord;
  varying float depth;
  void main(){
    coord=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    depth=-p.z;
    gl_Position=projectionMatrix*p;
  }`;
const caustics=`
  uniform float clock;
  varying vec2 coord;
  varying float depth;
  float caustic(vec2 p){
    float t=.61*clock;
    p+=.32*vec2(sin(p.y*1.6+t),cos(p.x*1.4-t*.8));
    float a=sin(p.x+t)+cos(1.3*p.y-.76*t)+sin(.87*p.x+1.12*p.y+t*.52);
    float b=cos(p.x*1.7-t)+sin(1.6*p.y+.4*t)+cos(p.x-p.y*1.3);
    return exp2(-abs(a)*9.)*.72+exp2(-abs(b)*10.)*.44;
  }
`;

// The outer wall is an opaque ocean backdrop. The inner pane leaves a
// separate volume for the reef, rays and fish, all outside the driving tube.
function tankMaterials(clock){
  const film=(fragment,transparent=false)=>new THREE.ShaderMaterial({
    uniforms:{clock},side:THREE.DoubleSide,transparent,depthWrite:!transparent,
    vertexShader:vertex,fragmentShader:caustics+fragment,forceSinglePass:true
  });
  const sea=film(`
    void main(){
      float up=sin(3.14159*coord.x);
      float y=coord.y*.42+up*2.7;
      float sun=pow(max(0.,sin(y+.22*clock)*.5+.5),9.);
      float rays=pow(.5+.5*sin(y*4.+sin(y*2.1-.39*clock)),10.);
      vec3 blue=mix(vec3(.012,.115,.34),vec3(.01,.62,.78),smoothstep(.0,.68,up));
      blue=mix(blue,vec3(.51,1.,.92),smoothstep(.57,1.08,up));
      blue+=vec3(.38,.86,1.)*(sun*.34+rays*.16+caustic(vec2(coord.x*53.,coord.y))*.27)*max(0.,up);
      gl_FragColor=vec4(mix(blue,vec3(.025,.44,.60),smoothstep(42.,105.,depth)),1.);
    }`);
  const pane=film(`
    void main(){
      float x=abs(coord.x-.5);
      float streak=abs(x-.217+.009*sin(coord.y*.54)+.003*cos(clock+coord.y*1.25));
      float shine=exp2(-streak*88.)+.8*exp2(-abs(streak-.033)*245.);
      float ripple=caustic(vec2(coord.x*42.,coord.y*.9));
      float bevel=1.-smoothstep(.001,.004,abs(fract(coord.x*8.+.5)-.5));
      float a=.065+shine*.31+ripple*.16+bevel*.33;
      gl_FragColor=vec4(mix(vec3(.04,.62,.94),vec3(.82,1.,1.),min(1.,shine+ripple+bevel)),a*(1.-smoothstep(21.,74.,depth)));
    }`,true);
  const road=film(`
    void main(){
      float c=caustic(vec2(coord.x*21.,coord.y*.78));
      float beam=pow(.5+.5*sin(coord.y*.48+coord.x*4.+clock*.24),5.);
      float fade=smoothstep(0.,5.,coord.y)*(1.-smoothstep(49.,85.,depth));
      gl_FragColor=vec4(mix(vec3(.02,.24,.42),vec3(.52,1.,.98),min(1.,c*1.68+beam*.45)),fade*(.41+c*.18));
    }`,true);
  return {sea,pane,road};
}

// Smooth, tapered wing sections, a pale belly and a flexible tail. Local X
// spans the wings. The front of the ray faces positive Z.
function manta(){
  const pos=[],tint=[],index=[];
  for(let i=0;i<=40;i++){
    const x=i/20-1,u=Math.abs(x),root=Math.exp(-u*u*22);
    const front=1.38+root*.52-u*u*2.56,back=-1.52-root*.9+u*.36;
    for(let j=0;j<=16;j++){
      const a=j*TAU/16,h=Math.sin(a);
      pos.push(x*5.2,h*(.08+.25*(1-u)+root*.33),THREE.MathUtils.lerp(back,front,.5+.5*Math.cos(a)));
      const c=new THREE.Color(h<-.08?(u>.87?0x3487b6:0xb5f5ff):0x143771);
      if(h<-.08&&u>.15&&u<.36&&j===14)c.set(0x277094);
      tint.push(c.r,c.g,c.b);
      if(i&&j){const k=i*17+j;index.push(k-18,k-1,k,k-18,k,k-17);}
    }
  }
  const m=makeProp(),body=new THREE.BufferGeometry();
  body.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  body.setAttribute("color",new THREE.Float32BufferAttribute(tint,3));
  body.setIndex(index);body.computeVertexNormals();
  for(const side of [-1,1]){
    m.ball("#2876aa",side*.75,0,1.68,.22,.21,.82,-.18,side*.18);
    m.ball("#132850",side*.88,-.08,1.13,.14,.18,.23);
    m.ball("#afffff",side*.94,-.15,1.23,.05,.06,.09);
  }
  m.column("#163361",0,0,-4.22,.095,.012,4.7,7,Math.PI/2);
  const g=new THREE.Group(),paint=material(0xffffff,{vertexColors:true,side:THREE.DoubleSide,roughness:.48});
  g.add(new THREE.Mesh(body,paint),new THREE.Mesh(m.finish(),paint));
  const phase={value:0};
  paint.onBeforeCompile=shader=>{
    shader.uniforms.beat=phase;
    shader.vertexShader="uniform float beat;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      vec3 transformed=position;
      float reach=abs(position.x)*.1923;
      transformed.y+=reach*reach*1.63*sin(beat-reach*1.5);
      transformed.x+=.10*max(0.,-position.z-2.1)*sin(beat+position.z);
    `);
  };
  return {g,phase};
}

function reefGarden(){
  const m=makeProp(),rock=new THREE.DodecahedronGeometry(1),leaf=new THREE.SphereGeometry(1,6,4);
  m.add(rock,"#125178",0,.45,0,3.8,1.65,2.4);
  for(let i=-3;i<=3;i++){
    m.add(leaf,i%2?"#22b88e":"#5ee598",i*.44,2.1,0,.3,1.6+.75*Math.cos(i*2),.18,0,i*.8,-i*.25);
    for(const side of [-1,1]){
      const x=side*1.98+i*.29,h=1.5+Math.cos(i*3)*.65,z=side*.51;
      const warm=side>0?"#ff5370":"#a684ff";
      m.column(warm,x,h*.5+.8,z,.13,.21,h,6);
      m.ball("#ffdc7f",x,h+.81,z,.14,.16,.14);
      m.column(warm,x+.18,h*.71+.82,z,.09,.16,.68,6,0,0,-.7);
    }
  }
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const x=side*(i*.5-.8),z=side*1.45,y=1.05+i*.16;
    m.column("#ff903d",x,y,z,.3,.16,1.2,8);
    m.ring("#fff28e",x,y+.6,z,.275,.05,Math.PI/2);
  }
  return m.finish();
}

function swimmers(r,track,group,updates){
  const paint=material(0xffffff,{vertexColors:true,roughness:.54});
  const shoal=makeProp(),fin=new THREE.OctahedronGeometry(1);
  for(let j=0;j<9;j++){
    const x=Math.sin(9*j)*1.44,y=Math.sin(j*4)*1.78,z=(j-4)*1.46;
    const c=j%3===0?"#ffe747":"#ff762a";
    shoal.ball(c,x,y,z,.41,.69,1.1);
    shoal.ball("#fff6e0",x,y,z+.23,.42,.69,.19);
    shoal.ball("#fff6e0",x,y,z-.59,.36,.57,.17);
    shoal.add(fin,c,x,y,z-1.11,.16,.63,.45);
    shoal.add(fin,"#ff9b24",x,y+.59,z-.23,.16,.29,.63);
    for(const side of [-1,1]){
      shoal.ball("#122958",x+side*.29,y+.12,z+.62,.105,.15,.15);
      shoal.add(fin,c,x+side*.4,y-.06,z-.19,.28,.13,.38,0,side*.67);
    }
  }
  const fish=shoal.finish(),garden=reefGarden(),corals=[];
  for(let i=0;i<60;i++){
    const side=i%2?1:-1,s=(.171+.127*i/60)*track.length;
    const p=world(track.at(s,side*(track.widthAt(s)+210)),.25);
    const size=.96+.48*Math.sin(i*18.62)**2;
    corals.push({...p,ry:i*1.3,sx:size,sy:size,sz:size});
  }
  // Short banks let the frustum drop entire stretches behind the driver.
  for(let i=0;i<corals.length;i+=6){
    const bed=r.instance(garden,paint,corals.slice(i,i+6));
    bed.castShadow=false;bed.name="reef-gardens";group.add(bed);r.registerSceneryCell?.(bed);
  }
  for(let j=0;j<18;j++){
    const side=j%2?1:-1,s=(.176+j*.0069)*track.length;
    const p=track.at(s,side*(track.widthAt(s)+201));
    const mesh=new THREE.Mesh(fish,paint);group.add(mesh);
    const start=world(p,5.6+j%3);
    updates.push(t=>{
      const d=Math.sin(t*.53+j)*3.2;
      mesh.position.set(start.x+Math.cos(p.heading)*d,start.y+.65*Math.sin(t*.91+j),start.z+Math.sin(p.heading)*d);
      mesh.rotation.y=Math.PI/2-p.heading+side*.61+.18*Math.sin(t*1.9+j);
    });
  }
  for(let i=0;i<8;i++){
    const p=track.at(track.length*(.184+i*.0156)),side=i%2?1:-1;
    const {g,phase}=manta();group.add(g);g.name="manta";
    const start=world(p,12.85);
    g.scale.setScalar(i%3===0?1.32:1);
    updates.push(t=>{
      const a=.27*t+i*1.87,x=Math.sin(a)*10,z=Math.cos(a)*3;
      phase.value=t*1.8+i;
      g.position.set(start.x-Math.sin(p.heading)*x+Math.cos(p.heading)*z,
        start.y+.58*Math.sin(a*3),start.z+Math.cos(p.heading)*x+Math.sin(p.heading)*z);
      g.rotation.y=Math.PI/2-p.heading-Math.atan2(8*Math.cos(a),-3*Math.sin(a));
      g.rotation.z=.14*Math.sin(a);
    });
  }
}

function bubbles(track,group,clock){
  const pos=[],seeds=[];
  for(let i=0;i<960;i++){
    const s=track.length*(.17+.13*((i*.618034)%1));
    const p=world(track.at(s,(i%2?1:-1)*(track.widthAt(s)+32+Math.sin(i)*50)),.3);
    pos.push(p.x,p.y,p.z);seeds.push((i*.4379)%1,1+(i%7)*.09);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("seed",new THREE.Float32BufferAttribute(seeds,2));
  const mat=new THREE.ShaderMaterial({uniforms:{clock},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec2 seed;
      uniform float clock;
      varying float alpha;
      void main(){
        float a=fract(seed.x+clock*.12*seed.y);
        vec3 p=position+vec3(sin(clock*1.2+seed.x*134.),a*10.,cos(clock+seed.x*71.))*.94;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(99.*seed.y/max(1.,-v.z),1.,20.);
        alpha=sin(3.14159*a)*(1.-smoothstep(22.,66.,-v.z));
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float rim=1.-smoothstep(.0,.3,abs(length(p)-.76));
        float glint=1.-smoothstep(.0,.32,length(p+vec2(.35)));
        gl_FragColor=vec4(.54,.91,1.,alpha*(rim*.52+glint));
      }`});
  group.add(new THREE.Points(geo,mat));
}

export function buildAquarium(r,track){
  const group=new THREE.Group(),parts=new THREE.Group(),clock={value:0},updates=[];
  group.name="ravrevet";r.scene.add(group);
  const {sea,pane,road}=tankMaterials(clock);
  const lining=material(0x0a365a,{metalness:.55,roughness:.26});
  const copper=material(0xf89140,{metalness:.36,roughness:.32});
  const light=new THREE.MeshBasicMaterial({color:0x9affef});
  const frame=(a,b,w,mat)=>{
    const dir=b.clone().sub(a),center=a.clone().lerp(b,.5);
    const bar=r.box(parts,mat,center.x,center.y,center.z,w,w,dir.length()+.018);
    bar.lookAt(b);
  };
  const slices=160,sides=26,start=.17*track.length,length=.13*track.length;
  const point=(i,j,inset=0,outer=false)=>{
    const s=start+i*length/slices,a=THREE.MathUtils.clamp(j,0,sides)*Math.PI/sides;
    const radius=track.widthAt(s)+(outer?550:86)-inset/SCALE;
    const height=j<0||j>sides?-.55:(outer?6.6:3.4)+Math.sin(a)*((outer?18:6.25)-inset);
    return world(track.at(s,Math.cos(a)*radius),height);
  };
  function sweep(count,mat,fn){
    const positions=[],indices=[],uv=[];
    for(let i=0;i<=slices;i++){
      for(let j=0;j<=count;j++){
        const p=fn(i,j);positions.push(p.x,p.y,p.z);uv.push(j/count,length*SCALE*i/slices);
        if(i&&j){const k=i*(count+1)+j,a=k-count-2;indices.push(a,k-1,k,a,k,a+1);}
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    const mesh=new THREE.Mesh(geo,mat);group.add(mesh);return mesh;
  }
  sweep(sides+2,sea,(i,j)=>point(i,j-1,0,true));
  sweep(sides+2,pane,(i,j)=>point(i,j-1)).renderOrder=2;
  // Sample the projected light at road tessellation density on steep descents.
  const positions=[],indices=[],uv=[];
  for(let i=0;i<track.samples.length;i++){
    const s=track.samples[i].s;
    if(s<start||s>start+length)continue;
    const k=positions.length/3;
    for(const side of [-1,1]){
      const p=world(track.at(s,side*track.widthAt(s)),.065);
      positions.push(p.x,p.y,p.z);uv.push((side+1)/2,(s-start)*SCALE);
    }
    if(k)indices.push(k-2,k-1,k,k-1,k+1,k);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  group.add(new THREE.Mesh(geo,road));
  for(let i=0;i<=slices;i++){
    if(i)for(const j of [0,5,21,26]){
      frame(point(i-1,j,.07),point(i,j,.07),.13,lining);
      frame(point(i-1,j,.17),point(i,j,.17),.066,light);
    }
    if(i%10)continue;
    const end=i===0||i===slices;
    for(let j=-1;j<=sides;j++){
      frame(point(i,j),point(i,j+1),end?.75:.34,lining);
      frame(point(i,j,end?.5:.23),point(i,j+1,end?.5:.23),end?.17:.082,light);
      if(j<5||j>sides-6)frame(point(i+.22,j),point(i+.22,j+1),.18,copper);
    }
    for(const side of [0,sides]){
      const p=point(i,side,.17);
      r.mesh(new THREE.CylinderGeometry(.39,.55,3.8,8),lining,parts,p.x,p.y-1.6,p.z);
      for(const h of [.4,.8,2.4])r.mesh(new THREE.CylinderGeometry(.55,.55,.18,8),copper,parts,p.x,p.y-h,p.z);
    }
  }
  const skeleton=r.bake(parts);skeleton.children.forEach(o=>o.castShadow=false);group.add(skeleton);
  swimmers(r,track,group,updates);
  bubbles(track,group,clock);
  return t=>{clock.value=t;for(const move of updates)move(t);};
}
