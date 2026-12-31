import * as THREE from "./vendor/three/three.module.js";
import { SCALE } from "./kart-racer-world.js?v=depth24";
import { softSprite } from "./game-art-3d.js?v=20260911-art";

// Capture the rigid parts before attaching items, jets and shields. Keep the
// detailed pilot even when the last camera to draw this kart used the far LOD.
export function shadowParts(body){
  const parts=[];
  body.updateWorldMatrix(true,true);
  const inverse=body.matrixWorld.clone().invert();
  function visit(o){
    if(o.isLOD){visit(o.levels[0].object);return;}
    if(o.isMesh&&o.geometry.attributes.normal&&!o.material.map){
      parts.push({geometry:o.geometry,matrix:inverse.clone().multiply(o.matrixWorld),
        tone:o.material.color?.getHSL({}).l??.4});
    }
    o.children.forEach(visit);
  }
  visit(body);
  return parts;
}

// One indexed draw for the whole replica. Never modify or dispose source meshes.
function silhouette(parts){
  let vertices=0,count=0;
  for(const {geometry:g} of parts){
    vertices+=g.attributes.position.count;
    count+=g.index?.count??g.attributes.position.count;
  }
  const pos=new THREE.BufferAttribute(new Float32Array(vertices*3),3);
  const normals=new THREE.BufferAttribute(new Float32Array(vertices*3),3);
  const tone=new Float32Array(vertices);
  const index=vertices>65535?new Uint32Array(count):new Uint16Array(count);
  const v=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();
  let base=0,next=0;
  for(const {geometry:g,matrix,tone:light} of parts){
    const n=g.attributes.position.count;
    normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<n;i++){
      v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix);
      pos.setXYZ(base+i,v.x,v.y,v.z);
      v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normalMatrix);
      normals.setXYZ(base+i,v.x,v.y,v.z);
      tone[base+i]=Math.sqrt(light);
    }
    for(let i=0;i<(g.index?.count??n);i++)index[next++]=base+(g.index?g.index.getX(i):i);
    base+=n;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",pos);geo.setAttribute("normal",normals);
  geo.setAttribute("tone",new THREE.BufferAttribute(tone,1));
  geo.setIndex(new THREE.BufferAttribute(index,1));
  return geo;
}

function createShadow(view,e){
  const rig=new THREE.Group(),model=new THREE.Group();
  e.group.add(rig);rig.add(model);
  const uniforms={clock:{value:0},power:{value:0},burst:{value:0}};
  const surface=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:true,
    vertexShader:`
      attribute float tone;
      varying vec3 eye,n;
      varying float y,value;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;n=normalMatrix*normal;
        y=position.y;value=tone;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float clock,power,burst;
      varying vec3 eye,n;
      varying float y,value;
      void main(){
        vec3 N=normalize(n);
        float edge=pow(1.-abs(dot(N,normalize(eye))),2.);
        float key=max(0.,dot(N,normalize(vec3(-.4,.72,.56))));
        float band=pow(.5+.5*cos(y*5.-clock*4.),12.);
        float scan=.5+.5*cos(y*109.-clock*10.);
        vec3 ink=vec3(.039,.008,.18),violet=vec3(.41,.073,1.);
        vec3 ice=vec3(.18,1.,1.);
        vec3 c=mix(ink,violet,.56*value+.33*key);
        c+=vec3(.036,.024,.094)*scan+band*vec3(.065,.19,.3);
        c=mix(c,ice,clamp(edge*1.6+.25*pow(key,8.),0.,1.));
        c+=burst*.85;
        gl_FragColor=vec4(c,power*(.78+.22*edge));
        #include <colorspace_fragment>
      }`
  });
  const shell=new THREE.Mesh(silhouette(e.shadowParts),surface);
  model.add(shell);
  const disc=softSprite(view.artGlow,"#9569ff",4,.82);
  // A ground glow stays under the hovering copy.
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(3.9,5.3),new THREE.MeshBasicMaterial({
    map:view.artGlow,color:0x864aff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.095;model.add(floor);
  const trail=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,power;
      varying vec2 coord;
      void main(){
        float t=coord.y;
        float d=abs(coord.x-.5)*2.;
        float core=1.-smoothstep(.02,.19,d);
        vec3 c=mix(vec3(.32,.026,.92),vec3(.34,1.,1.),core);
        float streak=.8+.2*sin(t*24.-clock*15.);
        gl_FragColor=vec4(c,power*(1.-t)*(1.-d)*streak);
        #include <colorspace_fragment>
      }`
  });
  const ribbon=new THREE.PlaneGeometry(.61,3.8);
  for(const side of [-1,1]){
    const strip=new THREE.Mesh(ribbon,trail);
    strip.rotation.x=-Math.PI/2;strip.position.set(.66*side,.22,-3.04);model.add(strip);
    const jet=softSprite(view.artGlow,"#59fdff",.88,.84);
    jet.position.set(.66*side,.24,-1.47);model.add(jet);
  }
  disc.position.set(0,.94,0);disc.visible=false;rig.add(disc);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.028,5,44),
    new THREE.MeshBasicMaterial({color:0x9fffff,transparent:true,depthWrite:false}));
  ring.rotation.x=Math.PI/2;ring.position.y=.43;rig.add(ring);
  return {rig,model,uniforms,disc,ring};
}

export function syncShadow(view,e,k,time,motion){
  const live=k.decoyTimer>0&&!k.finished;
  const flash=!k.finished&&k.decoyFlash>0;
  if(!live&&!flash){
    if(e.copy)e.copy.rig.visible=false;
    return;
  }
  const fx=e.copy??=createShadow(view,e);
  const {rig,model,uniforms,disc,ring}=fx;
  const t=motion?time:0;
  rig.visible=true;
  const u=live?k.shadowOffset.unfold:1;
  const side=k.decoySide||1;
  if(live){
    const offset=k.shadowOffset;
    rig.position.set(-offset.side*SCALE,.16*u,offset.forward*SCALE);
  }else if(!fx.active){
    // A close projectile may be intercepted on the activation frame.
    rig.position.set(-side*2.35,.2,1.8);
  }
  if(flash&&fx.active&&motion){
    const point=rig.position.clone().applyQuaternion(e.group.quaternion).add(e.group.position);
    point.y+=.8;
    for(let i=0;i<24;i++){
      view.emitParticle(point,i%2?"#95ffff":"#b885ff",7*Math.cos(i*2.4),7*Math.sin(i*2.4));
    }
  }
  fx.active=live;
  const burst=flash?Math.max(0,1-(.85-k.decoyFlash)/.42):0;
  uniforms.clock.value=t;uniforms.burst.value=motion?burst:0;
  uniforms.power.value=live?u:burst*burst;
  model.visible=uniforms.power.value>.035;
  model.position.y=.06*Math.sin(t*4);
  model.rotation.y=side*(.08+.22*(1-u));
  model.scale.setScalar(.85+.15*u);
  ring.visible=disc.visible=motion&&burst>0;
  ring.scale.setScalar(1+2.7*(1-burst));ring.material.opacity=burst;
  disc.material.opacity=burst;
}
