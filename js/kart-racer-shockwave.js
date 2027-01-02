import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world } from "./kart-racer-world.js?v=circuit44";

const TAU=Math.PI*2;

// Shared, indexed profiles. A wave needs no scene capture or new geometry
// until it is visible. The same buffers serve every racer and both cameras.
function profiles(compact){
  const layers=[];
  let points=[],tex=[],faces=[];
  function strip(n,m,sample){
    const base=points.length/3;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const u=i/n,v=j/m;
      points.push(...sample(u,v));tex.push(u,v);
      const a=base+i*(m+1)+j;
      if(i&&j)faces.push(a-m-2,a-1,a,a-m-2,a,a-m-1);
    }
  }
  function finish(){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(tex,2));geo.setIndex(faces);
    geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),12);
    layers.push(geo);
    points=[];tex=[];faces=[];
  }
  const segments=compact?96:144;
  strip(segments,12,(u,v)=>[u*TAU,v,0]); // refracting pressure wall
  finish();
  strip(segments,1,(u,v)=>[u*TAU,v,0]); // reflected light on the road
  finish();
  let seed=279;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Torn sheets of condensation curl up and back from the leading edge.
  for(let i=0;i<34;i++){
    const a=TAU*i/34,height=.39+rand()*.78,span=.18+rand()*.44;
    strip(14,6,(u,v)=>[a+span*(u-.5),height,randSeed(i)]);
  }
  finish();
  // Tapered radial streaks and small tumbling fragments.
  for(let i=0;i<126;i++){
    const a=TAU*rand(),speed=.43+rand()*.74,arc=rand();
    strip(1,1,()=>[a,speed,arc]);
  }
  finish();
  // Star-shaped contact spray, placed only where the simulation registered a hit.
  for(let i=0;i<22;i++){
    const a=TAU*i/22,speed=.38+rand()*.86,seed=rand();
    strip(1,1,()=>[a,speed,seed]);
  }
  finish();
  return layers;
}
function randSeed(i){return (i*13%31)/31;}

const vertexShader=`
  uniform float age,radius;
  varying vec2 v,dir;
  varying float angle,seed,depth;
  void main(){
    v=uv;angle=position.x;seed=position.z;
    vec2 side=vec2(cos(angle),sin(angle));
    float t=age,dist=radius,y=.125;
    float fold=sin(angle*9.+t*9.)*.45+sin(angle*16.-t*7.)*.28+sin(angle*29.)*.16;
    #if LAYER == 0
      float h=uv.y;
      float rise=.43+.65*sin(min(1.,t*1.65)*2.65);
      y+=h*(2.88+fold*.48)*rise;
      dist*=1.-.33*h*h+.026*fold*h;
    #elif LAYER == 1
      dist*=uv.y*1.18;
    #elif LAYER == 2
      float crest=pow(max(0.,sin(uv.x*3.141593)),.78);
      float curl=uv.y*2.35;
      float lift=sin(min(1.,t*1.38)*2.8);
      y+=crest*position.y*(.24+lift*1.41)*(1.-cos(curl))*.69;
      dist*=.91-.17*seed+.085*sin(curl*2.)*crest-.16*uv.y*uv.y+.04*fold;
    #elif LAYER == 3
      float trail=(1.-uv.x)*(.62+seed*1.93)*(1.-t);
      dist=max(.23,radius*position.y+1.6*t-trail);
      y+=seed*seed*(.42+1.94*sin(3.14*t))*(.36+.64*uv.x);
    #endif
    vec3 local=vec3(side.x*dist,y,side.y*dist);
    vec4 mv=modelViewMatrix*vec4(local,1.);
    vec3 normal=normalMatrix*vec3(side.x,0.,side.y);
    dir=normal.xy;
    #if LAYER == 3
      mv.xy+=vec2(-dir.y,dir.x)*(uv.y-.5)*(.047+.096*seed)*(.52+.48*uv.x);
    #elif LAYER == 4
      mv=modelViewMatrix*vec4(0.,0.,0.,1.);
      float travel=(.16+1.73*t)*position.y;
      mv.xy+=side*travel*(.24+uv.x)+vec2(-side.y,side.x)*(uv.y-.5)*(.05+.22*seed)*(1.-uv.x);
    #endif
    depth=-mv.z;
    gl_Position=projectionMatrix*mv;
  }`;

const fragmentShader=`
  uniform float age,opacity,bend;
  uniform sampler2D frame;
  uniform vec4 viewport;
  varying vec2 v,dir;
  varying float angle,seed,depth;
  // Display-space palette to match the already tone-mapped scene copy.
  const vec3 hot=vec3(1.,.98,.82),gold=vec3(1.,.69,.105);
  const vec3 coral=vec3(1.,.23,.12),pink=vec3(1.,.14,.47);
  void main(){
    float t=age;
    float ripple=sin(angle*13.+t*8.)*.50+sin(angle*29.-t*13.)*.25+sin(angle*47.+t*9.)*.16;
    float a=1.;
    vec3 c;
    #if LAYER == 0
      float h=v.y;
      float peak=.29+.089*ripple+.055*sin(angle*7.+t*8.);
      float d=h-peak;
      float line=exp(-abs(d)*27.);
      float wake=exp(-abs(d-.21-.035*ripple)*51.);
      float halo=exp(-abs(d)*5.);
      vec2 uv=clamp((gl_FragCoord.xy-viewport.xy)/viewport.zw,.002,.998);
      vec2 shift=(dir+vec2(0.,.54))*(.019*sin(d*16.)+.003*ripple)*halo*bend;
      vec3 scene=texture2D(frame,clamp(uv+shift,.002,.998)).rgb;
      vec3 edge=mix(coral,gold,smoothstep(-.17,.03,d));
      c=mix(scene,edge,.49*halo)+hot*(line*.97+.15*halo)+vec3(.48,.86,1.)*wake*.67;
      a=(.92-.28*h)*(1.-smoothstep(.41,.97,h))*smoothstep(.0,.09,h);
      if(bend==0.){c=mix(edge,hot,line);a*=halo*.7;}
    #elif LAYER == 1
      float r=v.y*1.18;
      float front=exp(-abs(r-.987)*22.);
      float echo=exp(-abs(r-.71-.026*ripple)*38.);
      float rays=pow(.5+.5*cos(angle*54.+ripple*5.),7.);
      float core=exp(-r*r*5.)*(1.-smoothstep(.01,.34,t));
      c=mix(pink,gold,smoothstep(.35,1.,r))+hot*(.8*front+core+.25*rays);
      a=core+.91*front+.32*echo+.42*rays*smoothstep(.16,.88,r)*(1.-smoothstep(.82,1.15,r))+.23*(1.-smoothstep(.66,1.,r));
    #elif LAYER == 2
      float w=v.y+.042*sin(angle*71.+t*8.);
      float plume=sin(v.x*3.14159);
      float lip=exp(-abs(w-.77)*19.);
      c=mix(coral,hot,smoothstep(.12,.79,w))+.25*lip;
      a=plume*(.29+.59*lip+.12*ripple)*smoothstep(.02,.35,w)*(1.-smoothstep(.8,1.,w));
    #elif LAYER == 3
      c=mix(coral,hot,v.x)+gold*.21;
      a=smoothstep(.0,.78,v.x)*(1.-smoothstep(.82,1.,v.x))*(1.-abs(v.y*2.-1.))*(.41+seed);
    #else
      c=mix(hot,seed>.42?gold:pink,v.x);
      a=(1.-v.x*v.x)*(1.-abs(2.*v.y-1.));
    #endif
    gl_FragColor=vec4(c,clamp(a,0.,1.)*opacity*smoothstep(2.4,7.8,depth));
  }`;

// Capture the current seat only, at most once per render. Sampling outside
// its viewport would pull the other driver's image into the compression front.
function refract(cache,uniforms,renderer){
  const vp=renderer.getCurrentViewport(uniforms.viewport.value);
  const w=Math.min(vp.z,renderer.domElement.width-vp.x);
  // Odd pixel heights can differ by one between the seats. Keep the
  // same texture size for both halves instead of reallocating every pass.
  const limit=renderer.getScissorTest()?Math.floor(renderer.domElement.height/2):renderer.domElement.height;
  const h=Math.min(vp.w,renderer.domElement.height-vp.y,limit);
  vp.z=w;vp.w=h;
  if(!cache.motion||w<1||h<1||w*h>4200000){
    uniforms.bend.value=0;return;
  }
  const frame=renderer.info.render.frame;
  if(cache.frame!==frame){
    if(cache.capture?.image.width!==w||cache.capture.image.height!==h){
      cache.capture?.dispose();
      cache.capture=new THREE.FramebufferTexture(w,h);
      cache.capture.minFilter=cache.capture.magFilter=THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(cache.capture,vp);
    cache.frame=frame;
  }
  uniforms.frame.value=cache.capture;uniforms.bend.value=1;
}

function create(view,cache,contact){
  const group=new THREE.Group(),uniforms={
    age:{value:0},radius:{value:0},opacity:{value:0},bend:{value:0},
    viewport:{value:new THREE.Vector4()},frame:{value:null}
  };
  cache.shapes.forEach((shape,i)=>{
    if((i===4)!==contact)return;
    const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,
      defines:{LAYER:i},side:THREE.DoubleSide,transparent:true,depthWrite:false});
    material.forceSinglePass=true;
    const mesh=new THREE.Mesh(shape,material);
    mesh.renderOrder=10+i;
    if(i===0)mesh.onBeforeRender=renderer=>refract(cache,uniforms,renderer);
    group.add(mesh);
  });
  group.name=contact?"Shock impact":"Pressure front";
  view.scene.add(group);
  return {group,uniforms};
}

export function syncShockwaves(view,race,motion){
  const events=race.shockwaves||[];
  if(!events.length&&!view.pressure)return;
  const cache=view.pressure??={shapes:profiles(view.compact),waves:[],hits:[]};
  cache.motion=motion;
  const spec=window.WutborgKartData.ITEM_TYPES.horn;
  let index=0,hitIndex=0;
  for(const event of events){
    const age=THREE.MathUtils.clamp((race.elapsed-event.time)/spec.duration,0,1);
    const fx=cache.waves[index++]??=create(view,cache,false);
    fx.group.visible=true;
    fx.group.position.copy(world(event));
    fx.group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...event.normal));
    fx.uniforms.age.value=motion?age:.33;
    fx.uniforms.radius.value=SCALE*spec.reach*(motion?1-(1-age)**5:.93);
    fx.uniforms.opacity.value=(motion?1:.6)*(1-THREE.MathUtils.smoothstep(age,.38,1));
    for(const hit of event.hits){
      const t=age*1.75;
      if(t>=1)continue;
      const fx=cache.hits[hitIndex++]??=create(view,cache,true);
      fx.group.visible=true;
      fx.group.position.copy(world(hit,hit.projectile ? .64 : .97));
      fx.uniforms.age.value=motion?t:.33;
      fx.uniforms.opacity.value=1-t*t;
    }
  }
  for(let i=index;i<cache.waves.length;i++)cache.waves[i].group.visible=false;
  for(let i=hitIndex;i<cache.hits.length;i++)cache.hits[i].group.visible=false;
}
