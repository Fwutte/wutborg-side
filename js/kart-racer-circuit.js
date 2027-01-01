import * as THREE from "./vendor/three/three.module.js";
import { world, material } from "./kart-racer-world.js?v=circuit44";
import { makeProp } from "./kart-racer-scenery.js?v=circuit44";

// A continuous strip follows the road's own cross-sections, including camber.
// The fragment coordinates are lateral fraction and distance from the apex.
function strip(r,track,extent,point,uniforms,fragment,transparent=false){
  const pos=[],uv=[],indices=[];
  const count=Math.ceil(extent*2/12);
  for(let i=0;i<=count;i++){
    const d=extent*(2*i/count-1);
    for(const edge of [0,1]){
      const v=point(track.racingLine.apex+d,edge);
      pos.push(v.x,v.y,v.z);uv.push(edge,d);
    }
    const a=2*i;
    if(i)indices.push(a-2,a-1,a,a,a-1,a+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const shader=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent,depthWrite:!transparent,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform float clock,spacing;
      uniform vec3 accent;
      float ink(float d,float w){
        float aa=max(.001,fwidth(d)*.7);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        ${fragment}
        #include <colorspace_fragment>
      }`
  });
  shader.forceSinglePass=true;
  const mesh=r.mesh(geo,shader,r.scene);
  mesh.castShadow=mesh.receiveShadow=false;
}

function apexLights(r,track,time){
  const line=track.racingLine;
  const uniforms={clock:time,spacing:{value:line.marks[1]-line.marks[0]},
    accent:{value:new THREE.Color(track.palette.accent)}};
  strip(r,track,790,(s,i)=>world(track.at(s,line.offset(s)+(2*i-1)*line.halfWidth),.106),uniforms,`
    float x=abs(2.*v.x-1.);
    float y=v.y-spacing*clamp(floor(v.y/spacing+.5),-1.,1.);
    float tail=1.-smoothstep(635.,790.,abs(v.y));
    float sweep=pow(.5+.5*cos(.055*v.y-clock*5.),5.);
    float light=ink(x-.93,.024);
    float rail=ink(x-.92,.071);
    float d=y+52.*x-26.;
    float field=ink(d,62.)*ink(x,.91);
    float tip=ink(d-8.,16.)*ink(x,.81);
    float echo=ink(d+32.,5.)*ink(x,.67);
    float rim=ink(abs(d)-57.,3.5)*ink(x,.89);
    float glow=exp(-abs(d-7.)*.049);
    vec3 cyan=vec3(.01,1.,.85);
    vec3 c=mix(vec3(.006,.36,.44),vec3(.003,.034,.095),field);
    c+=cyan*(sweep*.33+glow*.52+rail*.34+echo+rim*.69);
    c=mix(c,vec3(.87,1.,.97),max(tip,light));
    float alpha=max(max(field,rail),.21+.26*sweep+.29*glow);
    gl_FragColor=vec4(c,alpha*tail);
  `,true);
  strip(r,track,1100,(s,i)=>world(track.at(s,-line.side*(track.widthAt(s)+74)),i?3.14:-.32),uniforms,`
    float h=abs(v.x-.54);
    float t=(v.y+1100.)/110.;
    float q=fract(t+h*.94)-.5;
    float sweep=pow(.5+.5*cos(t*1.14-clock*3.4),4.);
    float aa=min(.15,fwidth(t+h*.94)*.7);
    float led=(1.-smoothstep(.16-aa,.16+aa,abs(q)))*ink(h,.325);
    float frame=ink(h-.41,.026);
    float gap=1.-smoothstep(.006,.021,abs(fract(t*.25)-.5));
    vec3 c=mix(vec3(.009,.014,.047),accent,.1+.26*h+.16*sweep);
    c+=vec3(.97,.67,.085)*(led*(.77+.68*sweep)+.23*exp(-abs(q)*7.));
    c+=vec3(.17,.95,1.)*frame;
    gl_FragColor=vec4(c*(1.-gap*.6),1.);
  `);
}

// The grandstand is one shared model. Local +Z faces the track.
function pavilion(accent,trim){
  const p=makeProp(),lights=makeProp(),blue="#173465",ink="#101d41",ivory="#fff9e6";
  const {box}=p;
  box(ink,0,-.8,0,12.76,4.7,7.3);
  box(blue,0,2.1,-.8,12.72,3,5.1);
  box("#28658c",0,5,-2.81,12.72,3.8,1.65);
  box(ivory,0,1.19,3.75,12.78,.44,.47);
  box(accent,0,.62,3.72,12.8,.72,.44);
  box(ink,0,5.21,-1.7,12.78,.4,1.1);
  box(ink,0,7.36,-1.1,12.78,.58,5.3,-.17);
  box(accent,0,7.81,-.44,12.83,.41,7.2,-.17);
  box(ivory,0,8.48,3.12,12.79,.52,.56,-.17);
  lights.box(trim,0,8.19,3.31,12.65,.115,.18);
  for(let i=0;i<6;i++){
    const z=3.12-.79*i,y=1.47+.555*i;
    box(blue,0,y,z,12.72,.56,.89);
    box("#7093b3",0,y+.23,z+.45,12.72,.09,.08);
  }
  for(let i=-5;i<=5;i++){
    box(ink,1.14*i,6.1,-1.9,.075,1.61,.3);
    lights.box(i%2?ivory:trim,i*1.14,6.82,-1.7,.91,.08,.2);
  }
  for(const x of [-6.19,6.19]){
    box(ivory,x,3.76,-1.8,.28,7.5,.41);
    box(ivory,x,6.6,.24,.24,5.42,.24,1.02);
    box(blue,x,2.93,1.01,.36,.84,5.92,.605);
    box(accent,x,3.39,1.01,.26,.18,6.06,.605);
    for(let i=0;i<4;i++)box(ink,x,7.07+i*.22,-1.29+i*1.29,.21,.23,1.4,-.17);
  }
  // Economical faceted heads, caps and team shirts, arranged in blocks.
  const ico=new THREE.IcosahedronGeometry(1,0);
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=0;j<6;j++)for(let i=0;i<17;i++){
    const x=(i-8)*.674+rand()*.07,y=1.98+.555*j+rand()*.17,z=3.03-.79*j;
    const shirt=[accent,trim,"#ffe44e","#25c2fa","#ff515d",ivory][Math.floor(rand()*6)];
    const skin=["#e18e60","#ffd098","#a1563d"][Math.floor(rand()*3)];
    p.add(ico,shirt,x,y,z,.35,.47,.3);
    p.add(ico,skin,x,y+.42,z+.05,.249,.265,.249);
    p.add(ico,rand()<.52?shirt:ink,x,y+.55,z,.278,.208,.278);
    if(rand()<.26)box(shirt,x+.29,y+.32,z,.13,.61,.16,.3,0,-.52);
  }
  return [p.finish(),lights.finish()];
}

function stands(r,track,time){
  const seats=[],poles=[];
  for(const side of [-1,1])for(const s of [-565,-165,235,635]){
    const p=track.at(s,side*(track.widthAt(s)+284)),v=world(p);
    const road=track.nearest(p.x,p.y);
    if(road.distance-track.widthAt(road.s)<228)continue;
    const ry=(side>0?Math.PI:0)-p.heading;
    seats.push({x:v.x,y:v.y-.26,z:v.z,ry});
    poles.push({x:v.x,y:v.y+7.61,z:v.z,ry});
  }
  const [main,lights]=pavilion(track.palette.accent,track.palette.edge);
  r.instance(main,material("#ffffff",{vertexColors:true}),seats);
  r.instance(lights,new THREE.MeshBasicMaterial({vertexColors:true}),seats).castShadow=false;
  r.instance(new THREE.CylinderGeometry(.047,.079,4.5,6),material("#d0efff"),poles.map(p=>({...p,y:p.y+2.13})));
  const cloth=new THREE.PlaneGeometry(3.55,1.88,16,2).translate(1.775,3.21,0);
  const flags=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{clock:time,colour:{value:new THREE.Color(track.palette.accent)}},
    vertexShader:`uniform float clock; varying vec2 v; varying float light;
      void main(){
        v=uv;
        vec3 p=position;
        float phase=uv.x*7.-clock*4.+instanceMatrix[3].x;
        p.z+=uv.x*(.52*sin(phase)+.12*sin(2.*phase));
        p.y+=uv.x*(.19*sin(phase)-.28);
        light=.79+.23*cos(phase);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform vec3 colour; varying vec2 v; varying float light;
      void main(){
        float checkers=mod(floor(v.x*8.)+floor(v.y*4.),2.);
        vec3 c=mix(vec3(.015,.031,.087),vec3(1.),checkers);
        if(v.x<.235)c=colour;
        gl_FragColor=vec4(c*light,1.);
        #include <colorspace_fragment>
      }`
  });
  r.instance(cloth,flags,poles).castShadow=false;
}

// One batch for the entire course. Wind and lift are local to the verge,
// so flecks never fly towards the camera from the centre of the road.
function atmosphere(r,track,time){
  const [a,b,rise,span]={
    garden:["#ff98ba","#fff1d2",-.14,.155],
    coast:["#edfffa","#92edff",.21,.087],
    night:["#ffe880","#66ffff",.095,.083],
    volcano:["#ff6326","#ffd568",.32,.095],
    frost:["#d2f6ff","#ffffff",-.134,.088],
    jungle:["#b5ef47","#ffe655",-.18,.18],
    water:["#54f9ff","#f1ffff",.23,.116],
    glide:["#ffddf5","#fff695",-.066,.16],
    magnet:["#89eeff","#fc87ff",.25,.13]
  }[track.zone||track.theme];
  const flecks=[];
  let seed=689;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<78;i++){
    const s=track.length*(i+.5)/78,side=i%2?1:-1;
    if(track.inFork(s,side,150)||s>track.tunnel[0]*track.length&&s<track.tunnel[1]*track.length)continue;
    for(let j=0;j<(r.compact?10:17);j++){
      const d=s+rand()*380,p=track.at(d,side*track.widthAt(d)*(.74+rand()*.43));
      const v=world(p),w=span*(.54+rand()*.84);
      flecks.push({x:v.x,y:v.y,z:v.z,sx:w,sy:w*(.54+rand()*.54),color:rand()<.5?a:b});
    }
  }
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:time,rise:{value:rise}},
    vertexShader:`uniform float clock,rise; varying vec3 tint; varying float alpha; varying vec2 uv0;
      void main(){
        vec3 p=instanceMatrix[3].xyz;
        float seed=p.x*.91+p.z*1.3;
        float age=fract(seed+clock*rise);
        float a=seed+clock*1.81;
        p+=vec3(cos(a*.75)*1.25,age*6.+.47,sin(a*.81)*1.51);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 d=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        d.y*=.71+.28*cos(a*3.);
        mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
        gl_Position=projectionMatrix*mv;
        tint=instanceColor;uv0=uv*2.-1.;
        alpha=smoothstep(.0,.13,min(age,1.-age))*(1.-smoothstep(27.,62.,-mv.z));
      }`,
    fragmentShader:`varying vec3 tint; varying float alpha; varying vec2 uv0;
      void main(){
        float r=dot(uv0,uv0);
        gl_FragColor=vec4(tint*(1.3-.43*r),alpha*(1.-smoothstep(.38,1.,r)));
        #include <colorspace_fragment>
      }`
  });
  r.instance(new THREE.PlaneGeometry(1,1),mat,flecks).castShadow=false;
}

export function buildCircuit(r,track){
  const time={value:0};
  apexLights(r,track,time);
  stands(r,track,time);
  atmosphere(r,track,time);
  return t=>{time.value=t;};
}
