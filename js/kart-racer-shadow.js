import * as THREE from "./vendor/three/three.module.js";
import { SCALE } from "./kart-racer-world.js?v=depth24";
import { softSprite } from "./game-art-3d.js?v=20260911-art";
import { mergeGeometries } from "./vendor/three/addons/utils/BufferGeometryUtils.js";

// A single model per race, independent of the driver, kart and their LODs.
// Motion channel 0 is the hull, 1 the crystal and 2 the folding vanes.
function buildSkimmer(){
  const parts=[];
  const hull="#19133d",paint="#5932d6",edge="#b38aff",ice="#55faff",pink="#ff53d8";
  function part(geometry,color,x,y,z,channel=0,light=0){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.deleteAttribute("uv");
    g.translate(x,y,z);
    const n=g.attributes.position.count,c=new THREE.Color(color);
    const colors=new Float32Array(3*n),modes=new Float32Array(2*n);
    for(let i=0;i<n;i++){
      c.toArray(colors,3*i);
      modes[2*i]=channel;modes[2*i+1]=light;
    }
    g.setAttribute("color",new THREE.BufferAttribute(colors,3));
    g.setAttribute("mode",new THREE.BufferAttribute(modes,2));
    parts.push(g);
  }
  function panel(path,y,h,bevel,color,channel=0,light=0){
    const shape=new THREE.Shape(path.map(([x,z])=>new THREE.Vector2(x,-z)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:h,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    part(g.rotateX(-Math.PI/2),color,0,y,0,channel,light);
  }
  // Layered keel, light seam and arrow-shaped upper deck.
  const keel=[[0,1.56],[.74,.22],[.56,-.88],[0,-1.31],[-.56,-.88],[-.74,.22]];
  panel(keel,.19,.15,.07,hull);
  panel(keel,.37,.025,.039,ice,0,1);
  panel(keel,.46,.13,.075,paint);
  panel([[0,1.46],[.38,.29],[.29,-.71],[0,-1.15],[-.29,-.71],[-.38,.29]],.64,.06,.05,hull);
  panel([[0,1.53],[.09,.49],[0,.32],[-.09,.49]],.72,.02,.01,ice,0,1);
  for(const s of [-1,1]){
    const side=path=>path.map(([x,z])=>[x*s,z]);
    panel(side([[.32,.1],[.81,.94],[1.02,-.58],[.9,-1.23],[.48,-1.23]]),.27,.28,.065,hull);
    panel(side([[.41,.03],[.78,.85],[.94,-.6],[.83,-1.14],[.52,-1.14]]),.61,.12,.038,paint);
    panel(side([[.61,.34],[.78,.69],[.85,-.56],[.73,-.84]]),.755,.015,.01,edge);
    for(let i=0;i<3;i++){
      part(new THREE.BoxGeometry(.27,.036,.048),ice,s*.69,.761,-.75-i*.124,0,1);
    }
    // Swept blade and two inset running lights share the same hinge.
    panel(side([[.88,.44],[1.67,-1.28],[1.19,-.94],[.93,-.62]]),.57,.108,.038,paint,2);
    panel(side([[.938,.2],[1.61,-1.196],[1.46,-1.01]]),.696,.012,.008,ice,2,1);
    panel(side([[.965,-.3],[1.35,-1.01],[1.17,-.87]]),.696,.012,.008,pink,2,1);
    const x=s*.69;
    part(new THREE.CylinderGeometry(.294,.25,.49,12).rotateX(Math.PI/2),hull,x,.46,-1.158);
    for(const [radius,tube,z,color,glow] of [[.263,.032,-1.391,edge,0],[.202,.034,-1.432,ice,1],[.112,.018,-1.44,pink,1]]){
      part(new THREE.TorusGeometry(radius,tube,5,20),color,x,.46,z,0,glow);
    }
    part(new THREE.CircleGeometry(.079,16).rotateY(Math.PI),"#ffffff",x,.46,-1.445,0,1);
  }
  // Floating cut crystal inside an illuminated halo.
  part(new THREE.CylinderGeometry(.3,.4,.14,12),paint,0,.785,-.27);
  part(new THREE.TorusGeometry(.31,.032,5,24).rotateX(Math.PI/2),ice,0,.86,-.27,0,1);
  part(new THREE.TorusGeometry(.53,.047,6,36),hull,0,1.28,-.27);
  part(new THREE.TorusGeometry(.53,.019,5,36),pink,0,1.28,-.315,0,1);
  part(new THREE.OctahedronGeometry(.344).scale(1,1.31,1),ice,0,1.31,-.27,1,.42);
  part(new THREE.TorusGeometry(.364,.021,5,24).rotateX(1.34),edge,0,1.31,-.27,1,1);
  const merged=mergeGeometries(parts,false);
  merged.computeBoundingSphere();merged.boundingSphere.radius+=.7;
  return merged;
}

function createShadow(view,e){
  const rig=new THREE.Group(),model=new THREE.Group();
  e.group.add(rig);rig.add(model);
  const uniforms={clock:{value:0},power:{value:0},burst:{value:0},fold:{value:0}};
  const surface=new THREE.ShaderMaterial({
    uniforms,vertexColors:true,transparent:true,depthWrite:true,
    vertexShader:`
      attribute vec2 mode;
      uniform float clock,fold;
      varying vec3 eye,n,tint;
      varying float glow;
      mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        vec3 p=position,N=normal;
        if(mode.x>1.5){
          float side=sign(p.x);
          vec2 pivot=vec2(side*.91,.62);
          mat2 hinge=spin(side*(.42+fold*.94+.06*sin(clock*4.)));
          p.xy=pivot+hinge*(p.xy-pivot);
          N.xy=hinge*N.xy;
        }else if(mode.x>.5){
          mat2 rotation=spin(clock*2.);
          p.xz=rotation*(p.xz+vec2(0.,.27))-vec2(0.,.27);
          N.xz=rotation*N.xz;
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        eye=-mv.xyz;n=normalMatrix*N;tint=color;glow=mode.y;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float power,burst;
      varying vec3 eye,n,tint;
      varying float glow;
      void main(){
        vec3 N=normalize(n),V=normalize(eye);
        float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
        vec3 L=normalize(vec3(-.4,.72,.56));
        float spec=pow(max(0.,dot(N,normalize(L+V))),28.);
        vec3 c=tint*(.48+max(dot(L,N),0.)*.83);
        c+=edge*vec3(.21,.17,.54)+spec*.58;
        c=mix(c,tint*1.35,glow)+vec3(.45,.86,1.)*burst;
        gl_FragColor=vec4(c,power);
        #include <colorspace_fragment>
      }`
  });
  view.skimmerGeometry??=buildSkimmer();
  model.add(new THREE.Mesh(view.skimmerGeometry,surface));
  const disc=softSprite(view.artGlow,"#9569ff",4,.82);
  // A ground glow stays under the skimmer.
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
    strip.rotation.x=-Math.PI/2;strip.position.set(.69*side,.46,-3.23);model.add(strip);
    const jet=softSprite(view.artGlow,"#59fdff",.88,.84);
    jet.position.set(.69*side,.46,-1.47);model.add(jet);
  }
  disc.position.set(0,.94,0);disc.visible=false;rig.add(disc);
  rig.visible=false;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.028,5,44),
    new THREE.MeshBasicMaterial({color:0x9fffff,transparent:true,depthWrite:false}));
  ring.rotation.x=Math.PI/2;ring.position.y=.43;rig.add(ring);
  return {rig,model,uniforms,disc,ring};
}

export function syncShadow(view,e,k,time,motion){
  const live=k.decoyTimer>0&&!k.finished;
  const flash=!k.finished&&k.decoyFlash>0;
  if(!live&&!flash){
    if(e.skimmer)e.skimmer.rig.visible=false;
    return;
  }
  const fx=e.skimmer??=createShadow(view,e);
  const {rig,model,uniforms,disc,ring}=fx;
  const t=motion?time:0;
  const wasVisible=rig.visible;
  rig.visible=true;
  const offset=live?k.shadowOffset:null;
  const u=offset?offset.unfold:1;
  uniforms.fold.value=1-u;
  const side=k.decoySide||1;
  if(live){
    rig.position.set(-offset.side*SCALE,.16*u,offset.forward*SCALE);
  }else if(!wasVisible){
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
  model.rotation.y=side*(.12+.22*(1-u));
  model.rotation.z=motion?-.1*(k.steer||0):0;
  model.scale.setScalar(.85+.15*u);
  ring.visible=disc.visible=motion&&burst>0;
  ring.scale.setScalar(1+2.7*(1-burst));ring.material.opacity=burst;
  disc.material.opacity=burst;
}
