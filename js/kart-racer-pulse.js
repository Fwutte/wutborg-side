import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world } from "./kart-racer-world.js?v=depth24";

// The floating ammunition and the fired projectiles share these three
// geometries and materials for the lifetime of a scene.
const lensVertex=`
  varying vec3 surface,eyeNormal;
  void main(){
    surface=position;
    eyeNormal=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const lensFragment=`
  uniform float clock;
  varying vec3 surface,eyeNormal;
  float line(float d,float w){return exp2(-abs(d)/w);}
  void main(){
    vec3 n=normalize(eyeNormal),p=normalize(surface);
    vec2 q=n.xy;
    float r=length(q);
    float beat=.5+.5*sin(clock*4.5);
    // Flowing meridians bend around a luminous, suspended plasma core.
    float fold=sin(5.*p.x-clock*2.7+sin(4.*p.z+clock));
    float stream=p.y+.22*fold+.1*sin(p.z*8.+clock*3.);
    float thread=abs(sin(stream*5.4+clock*2.));
    float vein=line(thread,.13)+.34*line(thread,.42);
    vec3 col=mix(vec3(.026,.039,.30),vec3(.005,.62,.48),1.-smoothstep(.24,.84,r));
    col+=vec3(.01,.34,.39)*vein;
    col+=vec3(.02,.36,.33)*line(stream-.23,.052);
    float core=length(q+vec2(.035,-.02));
    col+=vec3(.34,.87,.61)*line(core,.25+.04*beat);
    col+=vec3(.7,1.,.87)*(1.-smoothstep(.18,.37+.04*beat,core));
    float surge=sin(q.x*11.+p.z*6.+clock*3.4)*.078+sin(q.x*28.-clock*4.)*.033;
    float arc=length(q*vec2(.9,1.))-.505-surge;
    col+=vec3(.32,.68,.44)*line(arc,.022);
    col+=vec3(.36,.55,.31)*line(arc-.038,.008);
    // A refracted inner edge, a saturated blue limbus and a fine outer rim.
    col+=vec3(.15,.83,.62)*line(r-.73-.042*fold,.048);
    col+=vec3(.35,.91,.93)*line(r-.935,.042);
    col=mix(col,vec3(.025,.19,.32),smoothstep(.974,1.,r));
    float catchlight=length((q-vec2(-.34,.52))*vec2(1.,1.36));
    col+=vec3(1.)*(1.-smoothstep(.12,.19,catchlight));
    col+=vec3(.88,1.,1.)*line(length(q-vec2(-.07,.69)),.068);
    col+=vec3(.56,1.,.93)*line(r-.82,.028)*smoothstep(.24,.69,n.y-.41*n.x);
    gl_FragColor=vec4(col,1.);
  }`;

const orbitFragment=`
  varying vec2 arc;
  varying vec3 shine;
  void main(){
    float u=fract(arc.x*3.);
    if(u>.84&&u<.95)discard;
    vec3 n=normalize(shine);
    float light=dot(n,normalize(vec3(-.2,.82,.59)));
    vec3 alloy=mix(vec3(.53,.19,.04),vec3(1.,.76,.18),smoothstep(-.85,.35,light));
    alloy+=vec3(.34,.52,.73)*pow(max(light,0.),6.);
    alloy+=vec3(.32,.44,.6)*pow(1.-abs(n.z),2.);
    if(u>.94||u<.035)alloy=vec3(.85,1.,1.);
    gl_FragColor=vec4(alloy,1.);
  }`;
const billboard=`
  varying vec2 point;
  void main(){
    point=position.xy;
    vec4 pos=modelViewMatrix*vec4(0.,0.,0.,1.);
    pos.xy+=point*length(modelMatrix[0].xyz);
    gl_Position=projectionMatrix*pos;
  }`;
const auraFragment=`
  varying vec2 point;
  uniform float clock;
  void main(){
    float r=length(point);
    float halo=exp2(-max(0.,r-1.)*3.1)*.52*(1.-smoothstep(1.7,2.4,r));
    float flare=0.;
    for(int i=0;i<5;i++){
      float a=float(i)*2.51+clock*(.8+float(i)*.08);
      vec2 d=abs(point-vec2(cos(a),sin(a))*(1.34+.23*sin(clock*2.+float(i))));
      flare+=max(0.,1.-sqrt(d.x*d.y)*13.-length(d)*3.);
    }
    float power=min(1.,halo+flare);
    gl_FragColor=vec4((vec3(.025,.93,.74)*halo+vec3(.91,1.,.85)*flare)/max(.001,power),power);
  }`;

function orbTemplate(clock){
  const orb=new THREE.Group(),uniforms={clock};
  function layer(geometry,vertexShader,fragmentShader,additive=false){
    const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,toneMapped:false,
      transparent:additive,depthWrite:!additive,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
    const mesh=new THREE.Mesh(geometry,material);
    orb.add(mesh);
    return mesh;
  }
  layer(new THREE.SphereGeometry(1,32,20),lensVertex,lensFragment);
  layer(new THREE.TorusGeometry(1.21,.081,8,72),`
    varying vec2 arc;
    varying vec3 shine;
    void main(){
      arc=uv;shine=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,orbitFragment);
  layer(new THREE.PlaneGeometry(5,5),billboard,auraFragment,true);
  return orb;
}

function animateOrb(orb,t,phase,radius){
  orb.scale.setScalar(radius*(1+.024*Math.sin(4.5*t+phase)));
  orb.children[0].rotation.set(.3*Math.sin(t*1.7+phase),t*1.14+phase,phase*.24);
  orb.children[1].rotation.set(.84+.17*Math.sin(t*2.36+phase),.16*Math.sin(t+phase),.44+.23*Math.cos(t*1.8+phase),"ZXY");
  orb.children[1].rotateZ(t*1.85+phase);
}

// Index 2 is the centre shot. Its neighbours stay on either side until
// the second shot, when the final orb glides to the centre.
function seat(index,count,guard,t,out,view){
  if(guard)return out.set(0,.63,-52*SCALE);
  const side=index===2||count===1?0:index===0?-1:1;
  const phase=index*2.09;
  return out.set(side*(1.18+.055*Math.sin(t*2.6))+.052*Math.sin(1.86*t+phase),
    (side?2.09:view?.pilot?.eyes?2.81:2.32)+.078*Math.sin(t*2.9+phase),-.21+.12*Math.cos(t*2.2+phase));
}
const nextSeat=new THREE.Vector3();
export function syncAmmo(e,k,fx,dt,reduced){
  const count=k.item==="shell"?k.itemCharges:0;
  if(!count&&!e.ammo)return;
  if(!e.ammo){
    e.ammo=Array.from({length:3},()=>{
      const orb=fx.template.clone();orb.visible=false;e.group.add(orb);return orb;
    });
  }
  const t=fx.clock.value;
  e.ammo.forEach((orb,i)=>{
    const wasVisible=orb.visible;
    orb.visible=i<count;
    if(!orb.visible)return;
    const guard=k.defending&&i===count-1;
    seat(i,count,guard,t,nextSeat,e);
    if(!guard&&e.body)nextSeat.y+=Math.max(0,e.body.position.y)*.8;
    if(!wasVisible||reduced||guard)orb.position.copy(nextSeat);
    else orb.position.lerp(nextSeat,1-Math.exp(-15*dt));
    animateOrb(orb,t,i*2.09,guard?.33:.28);
  });
}

export function createPulseEffects(){
  const clock={value:0};
  return {clock,template:orbTemplate(clock),flights:new WeakMap(),bursts:[]};
}

// A camera-facing ribbon follows actual flight samples. Keeping history on
// the shot rather than its draw slot prevents a streak when shots reorder.
const steps=12;
function makeTrail(){
  const geo=new THREE.BufferGeometry(),indices=[],uv=[];
  for(let i=0;i<steps;i++){
    const a=2*i;
    uv.push(-1,i/(steps-1),1,i/(steps-1));
    if(i)indices.push(a-2,a-1,a,a,a-1,a+1);
  }
  geo.setIndex(indices);geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  for(const name of ["position","tangent"])geo.setAttribute(name,new THREE.BufferAttribute(new Float32Array(steps*6),3).setUsage(THREE.DynamicDrawUsage));
  const mat=new THREE.ShaderMaterial({
    uniforms:{span:{value:1}},
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float span;
      attribute vec3 tangent;
      varying vec2 path;
      void main(){
        path=vec2(uv.x,uv.y/span);
        vec4 v=modelViewMatrix*vec4(position,1.);
        vec3 dir=mat3(modelViewMatrix)*tangent;
        vec3 right=cross(dir,v.xyz);
        v.xyz+=right/max(.001,length(right))*uv.x*.43*(1.-path.y*.92);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 path;
      void main(){
        float x=abs(path.x),fade=1.-path.y;
        float core=exp2(-x*8.);
        float spiral=exp2(-abs(path.x-.55*sin(path.y*15.))*17.);
        vec3 color=mix(vec3(.09,.42,1.),vec3(.02,1.,.71),fade);
        gl_FragColor=vec4(color+core,fade*((1.-x)*.41+.38*spiral+core));
      }`
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.frustumCulled=false;
  return mesh;
}
const delta=new THREE.Vector3();
function updateTrail(mesh,history,pos,age){
  if(age!==history.age){
    const sample=history.length===steps?history.pop():new THREE.Vector3();
    history.unshift(sample.copy(pos));history.age=age;
  }
  const {position,tangent}=mesh.geometry.attributes;
  for(let i=0;i<history.length;i++){
    const p=history[i];
    delta.subVectors(history[Math.max(0,i-1)],history[Math.min(history.length-1,i+1)]);
    for(let j=2*i;j<2*i+2;j++){
      position.setXYZ(j,p.x,p.y,p.z);
      tangent.setXYZ(j,delta.x,delta.y,delta.z);
    }
  }
  mesh.material.uniforms.span.value=Math.max(1,history.length-1)/(steps-1);
  mesh.geometry.setDrawRange(0,6*(history.length-1));
  position.needsUpdate=tangent.needsUpdate=true;
}

const normal=new THREE.Vector3(),forward=new THREE.Vector3(),lateral=new THREE.Vector3(),basis=new THREE.Matrix4();
export function placePulse(scene,fx,slot,shot,track,road,anchor,ownerView,reduced){
  if(!slot.pulse){
    slot.pulse=fx.template.clone();
    slot.trail=makeTrail();
    scene.add(slot.pulse,slot.trail);
  }
  const orb=slot.pulse,t=fx.clock.value,age=Math.max(0,7-shot.life);
  const launch=shot.launch;
  let flight=fx.flights.get(shot);
  if(!flight){
    const origin=new THREE.Vector3();
    if(launch){
      const previous=ownerView?.ammo?.[launch.slot];
      if(previous)origin.copy(previous.position);
      else seat(launch.slot,launch.slot+1,launch.guard,t,origin,ownerView);
    }
    flight={origin,history:[]};fx.flights.set(shot,flight);
  }
  normal.fromArray(track.frameAt(road.s,road.lateral).normal);
  forward.set(Math.cos(shot.heading),0,Math.sin(shot.heading)).projectOnPlane(normal).normalize();
  lateral.crossVectors(normal,forward);
  orb.quaternion.setFromRotationMatrix(basis.makeBasis(lateral,normal,forward));
  orb.position.copy(anchor).addScaledVector(normal,.59);
  // Start at the expended seat, then meet the physical projectile path.
  // Never pull an orb back towards the kart after a ricochet.
  if(launch&&age<.38&&!shot.bounces&&!reduced){
    const side=launch.backwards?-1:1,from=flight.origin;
    const rise=1-THREE.MathUtils.smoothstep(age,.085,.38);
    const align=1-THREE.MathUtils.smoothstep(age,0,.187);
    orb.position.addScaledVector(lateral,side*from.x*align)
      .addScaledVector(normal,(from.y+launch.air*SCALE-.55)*rise+.41*Math.sin(age*Math.PI/.38))
      .addScaledVector(forward,(side*from.z-42*SCALE)*align);
  }
  animateOrb(orb,t,launch?.slot||0,.39-.11*Math.max(0,1-age/.09));
  slot.trail.visible=!reduced;
  if(!reduced)updateTrail(slot.trail,flight.history,orb.position,age);
}

// Short radial wave with an asymmetric spray of fragments on contact.
function burst(){
  return new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{age:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:billboard,
    fragmentShader:`
      varying vec2 point;
      uniform float age;
      void main(){
        float r=length(point),angle=atan(point.y,point.x);
        float ray=fract(angle*3.82);
        float rim=.11+.76*(1.-pow(1.-age,3.));
        float wave=exp2(-abs(r-rim)*40.);
        float shard=exp2(-abs(ray-.5)*18.-abs(r-rim*(.64+.24*sin(floor(angle*3.82))))*12.);
        float light=exp2(-r*4.)*(1.-age);
        gl_FragColor=vec4(vec3(.05,.96,.85)+vec3(shard+wave*.42),(.76*wave+shard+light)*(1.-age));
      }`
  }));
}
export function syncImpacts(scene,fx,race,reduced){
  const events=reduced?[]:race.pulseImpacts||[];
  while(fx.bursts.length<events.length){
    const ring=burst();scene.add(ring);fx.bursts.push(ring);
  }
  fx.bursts.forEach((m,i)=>{
    const event=events[i];m.visible=Boolean(event);
    if(!event)return;
    m.position.copy(world(event,.62));
    m.scale.setScalar(event.wall?1.18:2.1);
    m.material.uniforms.age.value=THREE.MathUtils.clamp((race.elapsed-event.time)/.32,0,1);
  });
}
