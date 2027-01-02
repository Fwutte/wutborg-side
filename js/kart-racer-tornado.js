import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world } from "./kart-racer-world.js?v=circuit44";

const TAU=Math.PI*2;

// All lengths are fractions of the collision radius. Each layer shares the
// same curved axis, so the streamers never separate from the funnel on a bend.
function buildShapes(compact){
  const layers=[];
  let points=[],tex=[],faces=[];
  function grid(n,m,point){
    const base=points.length/3;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const u=i/n,v=j/m;
      points.push(...point(u,v));tex.push(u,v);
      const a=base+i*(m+1)+j;
      if(i&&j)faces.push(a-m-2,a-1,a,a-m-2,a,a-m-1);
    }
  }
  function finish(){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(tex,2));
    geo.setIndex(faces);
    geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.83,0),2);
    layers.push(geo);
    points=[];tex=[];faces=[];
  }
  // Polar angle, height, radial offset. The shaders revolve these profiles.
  grid(64,1,(u,v)=>[u*TAU,0,v*1.12]);
  finish();
  grid(compact?48:72,48,(u,v)=>[u*TAU,v,0]);
  finish();
  // Tapered bands with satellite filaments and a skirt sweeping the asphalt.
  for(let i=0;i<14;i++){
    const skirt=i<4,level=skirt?.035:(i-4)*.092+.015;
    for(const strand of [0,1]){
      grid(48,1,(u,v)=>{
        const w=Math.sin(u*Math.PI)**.62;
        const h=level+(skirt?.09:.18)*u+(v-.5)*w*(strand?.009:.062)+strand*.047;
        const r=skirt?.91-u*.75:.068+.079*Math.cos(u*4+i)+strand*.035;
        return [i*2.39+u*(skirt?3.9:4.7),h,r];
      });
    }
  }
  finish();
  // A fixed seed keeps the lightning forks and debris stable across views.
  let seed=103;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<5;i++){
    const jitter=Array.from({length:22},()=>rand()-.5);
    grid(21,1,(u,v)=>{
      const h=.085+u*.88;
      return [i*TAU/5+h*1.77+jitter[Math.round(u*21)]*.49+(v-.5)*.064,h,.12];
    });
  }
  finish();
  for(let i=0;i<(compact?82:138);i++){
    const a=TAU*rand(),h=rand()**1.5,r=.1+rand()*.45;
    grid(1,1,()=>[a,h,r]);
  }
  finish();
  return layers;
}

const vertexShader=`
  uniform float clock;
  varying vec2 v;
  varying vec3 info;
  varying float depth;
  void main(){
    v=uv;
    float h=position.y;
    float a=position.x;
    float offset=position.z;
    #if LAYER == 4
      h=fract(h+clock*(.38+.23*offset));
    #endif
    float speed=4.8-1.6*h;
    #if LAYER == 3
      speed=2.3;
    #elif LAYER == 4
      speed+=offset*2.;
    #endif
    a+=clock*speed;
    float r=.095+.204*h+.615*h*h*h;
    float fold=sin(a*3.-h*24.+clock*2.);
    float billow=sin(a*6.-h*28.+sin(a*3.));
    r+=.038*fold+.019*billow+.025*sin(34.*h-a*2.+clock);
    r+=offset;
    float y=h*1.76;
    float top=smoothstep(.72,1.,h);
    y+=top*(.038*billow+.028*fold);
    vec2 axis=vec2(sin(h*6.+clock*2.),cos(h*7.-clock))*sin(h*3.14)*.145;
    #if LAYER == 0
      r=offset;y=.026;axis=vec2(0.);
    #endif
    vec2 radial=vec2(cos(a),sin(a));
    vec2 xz=axis+radial*r;
    vec4 mv=modelViewMatrix*vec4(xz.x,y,xz.y,1.);
    info=vec3(h,dot(radial,vec2(-.8,.6)),fold);
    #if LAYER == 4
      float size=fract(position.x*73.7);
      float spin=a*1.37;
      vec2 q=(uv*2.-1.)*vec2(1.,.61);
      mv.xy+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*q*
        (.045+.26*size*size)*sin(3.14159*h);
      info.z=size;
    #endif
    depth=-mv.z;
    gl_Position=projectionMatrix*mv;
  }`;

const fragmentShader=`
  varying vec2 v;
  varying vec3 info;
  varying float depth;
  uniform float clock,fade;
  void main(){
    vec3 cyan=vec3(.018,.85,1.),ice=vec3(.86,1.,1.);
    vec3 ink=vec3(.014,.007,.107),purple=vec3(.35,.051,1.);
    float alpha=1.;
    vec3 col;
    #if LAYER == 0
      float r=v.y*1.12;
      float edge=abs(r-.994);
      float rim=exp(-edge*24.)+.7*exp(-edge*140.);
      float races=pow(.5+.5*cos(v.x*50.2655-clock*4.),4.);
      col=mix(ink,cyan,clamp(rim,0.,1.))+ice*races*rim*.53;
      alpha=.54*(1.-smoothstep(.15,1.,r))+rim;
    #elif LAYER == 1
      float h=info.x,a=v.x*6.283185;
      float vortex=h*31.-a*2.+clock*2.7+.53*sin(h*12.+a*3.)+.32*info.z;
      float wisps=sin(vortex*3.+1.8*sin(a*4.-h*13.));
      float layer=.5+.5*cos(vortex+wisps*.21);
      float light=.55+.4*info.y;
      col=mix(ink,purple,.16+.55*layer*light);
      col=mix(col,cyan,(.31+.46*light)*pow(layer,4.)+.083*(1.+wisps));
      col+=vec3(.19,.084,.45)*(1.-abs(info.y))*.6;
      col+=ice*(.83*pow(h,26.)+.18*pow(layer,15.));
      col+=cyan*exp(-h*12.);
      alpha=(.80+.19*layer)*smoothstep(0.,.04,h);
    #elif LAYER == 2
      float d=abs(v.y*2.-1.);
      float streak=pow(1.-d,3.);
      float tip=sin(3.14159*v.x);
      col=mix(purple,cyan,.52+.45*info.y);
      col=mix(col,ice,.24+.69*streak);
      alpha=(.49+.58*streak)*smoothstep(.0,.31,tip);
    #elif LAYER == 3
      float d=abs(v.y*2.-1.);
      float pulse=.5+.5*sin(clock*7.+info.x*5.);
      col=mix(ice,vec3(.47,.37,1.),d);
      alpha=(1.-smoothstep(.28,1.,d))*(.34+.65*pulse)*sin(v.x*3.14159);
    #else
      vec2 q=abs(v*2.-1.);
      if(info.z>.7){
        col=mix(vec3(.09,.018,.23),vec3(.71,.32,1.),v.y*v.y);
        alpha=1.-smoothstep(.96,1.08,q.x+.49*q.y);
      }else{
        col=info.z>.42?vec3(1.,.69,.105):ice;
        alpha=1.-smoothstep(.28,1.,length(q)+min(q.x,q.y)*1.8);
      }
    #endif
    // Keep the road readable when a funnel overtakes the chase camera.
    alpha*=fade*smoothstep(3.,12.,depth);
    gl_FragColor=vec4(col,min(1.,alpha));
    #include <colorspace_fragment>
  }`;

function create(view){
  const group=new THREE.Group(),uniforms={clock:{value:0},fade:{value:1}};
  const shapes=view.tornadoPool[0]?.shapes||buildShapes(view.compact);
  shapes.forEach((geometry,i)=>{
    const mat=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,
      defines:{LAYER:i},transparent:true,side:i===1?THREE.BackSide:THREE.DoubleSide,depthWrite:false});
    mat.forceSinglePass=true;
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.renderOrder=i+2;group.add(mesh);
  });
  group.name="Tornado";view.scene.add(group);
  return {group,uniforms,shapes};
}

export function syncTornadoes(view,race,alpha=1,motion=true){
  const pool=view.tornadoPool,storms=race.tornadoes||[];
  const spec=window.WutborgKartData.ITEM_TYPES.tornado;
  while(pool.length<storms.length)pool.push(create(view));
  pool.forEach(({group,uniforms},i)=>{
    const t=storms[i];group.visible=Boolean(t);
    if(!t)return;
    group.position.copy(world(t));
    if(t.previous)group.position.lerp(world(t.previous),1-alpha);
    const {normal}=race.track.frameAt(t.s,t.lateral);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...normal));
    group.scale.setScalar(t.radius*SCALE);
    uniforms.clock.value=motion?t.age:.35;
    uniforms.fade.value=Math.min(1,(spec.duration-t.age)*5);
  });
}
