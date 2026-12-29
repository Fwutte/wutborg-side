import * as THREE from "./vendor/three/three.module.js";
import { SCALE, world, material } from "./kart-racer-world.js?v=flight23";

// UV.y follows the slope from the road to the lip. The arrows stay fixed
// while a band of light travels up the individual illuminated inlays.
function runway(clock){
  return new THREE.ShaderMaterial({
    uniforms:{clock},side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float clock;
      float line(float d,float w){
        float aa=max(.0006,fwidth(d)*.55);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        float x=abs(coord.x),y=coord.y;
        float phase=y+.32*x;
        float pulse=pow(.5+.5*cos(6.28318*(phase-clock*1.6)),4.);
        float d=abs(fract(phase*4.+.29)-.5);
        vec3 amber=vec3(1.,.26,.012),gold=vec3(1.,.73,.135),mint=vec3(.18,1.,1.);
        vec3 color=mix(vec3(.12,.008,.035),amber,.24+phase*.28+pulse*.29);
        color*=.72+.28*line(fract(y*42.)-.5,.37);
        float wings=1.-smoothstep(.64,.67,x);
        color=mix(color,vec3(.23,.015,.035),line(d,.245)*wings);
        color=mix(color,mix(gold,vec3(1.,1.,.85),pulse),line(d,.16)*wings);
        color+=gold*line(d-.24,.02)*wings;
        color+=gold*pulse*exp2(-d*5.)*wings;
        color=mix(color,vec3(.012,.027,.077),smoothstep(.69,.73,x));
        color+=line(x-.714,.012)*gold;
        color+=line(x-.84,.068)*line(fract(phase*16.)-.5,.30)*mix(amber,gold,pulse);
        color+=line(x-.966,.018)*mint+mint*.42*exp2(-abs(x-.965)*35.);
        color+=line(y-.978,.015)*vec3(1.,.94,.76);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}

// One billboard batch for the gate lights and the flecks swept up from the lip.
function buildBeacons(scene,lights,clock){
  const pos=[],uv=[],settings=[],indices=[];
  for(const [p,size,kind,seed] of lights){
    const n=pos.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(p.x,p.y,p.z);uv.push(x,y);settings.push(size,kind,seed);
    }
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("beacon",new THREE.Float32BufferAttribute(settings,3));
  geo.setIndex(indices);
  const mat=new THREE.ShaderMaterial({
    uniforms:{clock},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec3 beacon;
      uniform float clock;
      varying vec2 coord;
      varying vec3 tint;
      void main(){
        float phase=fract(beacon.z+clock*.72);
        vec3 p=position;
        float power=.8+.2*cos(6.28318*phase);
        if(beacon.y>1.5){
          p.y+=phase*2.9;
          power=sin(phase*3.14159);
        }
        vec4 v=modelViewMatrix*vec4(p,1.);
        power*=smoothstep(1.,5.,-v.z)*(1.-smoothstep(75.,145.,-v.z));
        v.xy+=uv*beacon.x;
        v.z+=min(.46,beacon.x*.36);
        gl_Position=projectionMatrix*v;
        coord=uv;
        tint=power*(beacon.y<.5?vec3(.05,.69,1.):vec3(1.,.51,.075));
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying vec3 tint;
      void main(){
        vec2 d=abs(coord);
        float halo=pow(max(0.,1.-length(d)),3.);
        float flare=exp2(-d.x*6.-d.y*54.)+exp2(-d.x*69.-d.y*9.);
        gl_FragColor=vec4((tint*halo+vec3(1.25)*tint*flare),1.);
      }`
  });
  const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=3;scene.add(mesh);
}

export function buildJumps(renderer,track,parts,frame,orange,yellow){
  const lights=[];
  const clock={value:0},deck=runway(clock),light=new THREE.MeshBasicMaterial({color:0xbfffff});
  const blue=material(0x12528a,{metalness:.45,roughness:.27});
  const beam=(a,b,width,depth,mat)=>{
    const dir=b.clone().sub(a),center=a.clone().lerp(b,.5);
    const bar=renderer.box(parts,mat,center.x,center.y,center.z,width,depth,dir.length()+.01);
    bar.lookAt(b);
  };
  function build(ramp,path,small){
    const steps=20,positions=[],uv=[],indices=[];
    const point=(u,t,lift=0)=>world(path(ramp.s-ramp.run*(1-t),u*ramp.halfWidth),
      .075+SCALE*window.WutborgKartData.rampHeight(ramp,t)+lift);
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      for(const side of [-1,1]){
        const v=point(side,t);
        positions.push(v.x,v.y,v.z);uv.push(side,t);
        if(i%2===0&&i){
          const a=t-2/steps,w=small?.1:.24;
          const depth=.11+SCALE*ramp.rise*t*t;
          beam(point(side,a,-depth*.5),point(side,t,-depth*.5),w,depth,frame);
          beam(point(side,a,.045),point(side,t,.045),w,.088,i%4?orange:yellow);
        }
      }
      if(i){const n=i*2;indices.push(n-2,n-1,n,n,n-1,n+1);}
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    renderer.mesh(geo,deck,parts);
    const height=ramp.rise*SCALE;
    beam(point(-1,1,-height*.5),point(1,1,-height*.5),.18,height,frame);
    if(small)return;
    // Swept pylons fan away from the kart, leaving the view of the road open.
    for(const side of [-1,1]){
      const foot=point(side*1.07,1,-height),tip=point(side*1.48,1,ramp.big?3.7:2.55);
      const at=t=>foot.clone().lerp(tip,t);
      beam(foot,tip,.52,.58,frame);
      beam(at(.36),at(.91),.55,.62,blue);
      for(const t of [.22,.32,.6,.71,.82])beam(at(t),at(t+.049),.57,.65,t>.7?light:orange);
      beam(at(.92),at(1.05),.47,.56,light);
      lights.push([tip,1.9,0,.2],[point(side*.89,.98,.14),1.25,1,.6]);
      for(let j=0;j<21;j++){
        const phase=(j*.618)%1;
        lights.push([point(side*(.55+.44*phase),.62+.38*((j*.328)%1)),.12+.14*phase,2,j*.379]);
      }
    }
    // Split the aerial gates into luminous arcs so even a low-speed takeoff
    // can fly below them. Nothing crosses the racing line or catches the camera.
    for(const [ahead,h,radius] of (ramp.big?[[410,7.3,7.4],[1030,9.3,8.5],[1580,6.6,9]]:[[440,5.4,6.8],[1050,5,7.6]])){
      const p=path(ramp.s+ahead,0),gate=new THREE.Group();
      gate.position.copy(world(p,h));gate.rotation.y=Math.PI/2-p.heading;parts.add(gate);
      for(const side of [0,Math.PI]){
        const arc=(r,thickness,mat,start,length,z=0)=>{
          const band=renderer.mesh(new THREE.TorusGeometry(r,thickness,6,24,length),mat,gate,0,0,z);
          band.rotation.z=side+start;
        };
        arc(radius,.216,frame,-.83,1.66);
        arc(radius-.15,.095,light,-.81,1.62,-.13);
        arc(radius+.32,.042,yellow,-.97,1.94);
        for(let i=-3;i<=3;i++)arc(radius,.12,i===0?light:orange,i*.23-.092,.184,-.18);
        for(const t of [-.87,.87]){
          const a=side+t;
          const jewel=renderer.mesh(new THREE.OctahedronGeometry(.42),yellow,gate,radius*Math.cos(a),radius*Math.sin(a),0);
          jewel.scale.y=1.6;jewel.rotation.z=a;
          lights.push([gate.localToWorld(jewel.position.clone()),1.75,1,t]);
        }
      }
    }
  }
  for(const ramp of track.ramps)build(ramp,track.at.bind(track),false);
  for(const route of track.routes)if(route.gap)build(route.gap.ramp,route.at,true);
  buildBeacons(renderer.scene,lights,clock);
  return clock;
}

// Four tapered slipstream filaments in one draw. Their curvature changes with
// vertical speed, trailing below the wheels on ascent and rising on descent.
export function makeWake(group){
  const positions=[],indices=[],uv=[];
  for(const side of [-1,1])for(const strand of [0,1]){
    for(let i=0;i<=24;i++){
      const t=i/24,n=positions.length/3;
      for(const edge of [-1,1]){
        positions.push(side*(.94+t*(.96+strand*.72)+edge*(strand?.092:.17)),.32+strand*.42,-.35-t*5.2);
        uv.push(edge,t);
      }
      if(i)indices.push(n-2,n-1,n,n,n-1,n+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const mat=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},strength:{value:0},climb:{value:0}},
    side:THREE.DoubleSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      uniform float climb,clock;
      void main(){
        coord=uv;
        vec3 p=position;
        p.y+=uv.y*(.14*sin(uv.y*8.-clock*10.+p.x)-climb*2.7);
        p.x+=.12*uv.y*sin(p.z*2.+clock*8.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float strength;
      void main(){
        float core=max(0.,1.-abs(coord.x));
        float fade=smoothstep(0.,.16,coord.y)*(1.-smoothstep(.25,1.,coord.y));
        gl_FragColor=vec4(mix(vec3(.025,.35,1.),vec3(.89,1.,1.),pow(core,5.)),strength*fade*core*core);
      }`
  });
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geo,mat);mesh.visible=false;group.add(mesh);
  return mesh;
}
