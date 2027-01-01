import * as THREE from "./vendor/three/three.module.js";

const TAU=Math.PI*2;

// All ribbons, spray and the slowdown mark use one indexed mesh per effect.
// The kart frame follows the bank and points down the track along local +Z.
function windShape(hit){
  const vertices=[],uv=[],types=[],indices=[];
  function strip(steps,type,point){
    for(let i=0;i<=steps;i++){
      const u=i/steps,a=vertices.length/3;
      for(const edge of [-1,1]){
        vertices.push(...point(u,edge));uv.push(u,edge);types.push(type);
      }
      if(i)indices.push(a-2,a-1,a,a,a-1,a+1);
    }
  }
  if(hit){
    // Offset two helical wakes. Leave a gap at head height so the pilot
    // remains legible even when the broad side of a ribbon faces the lens.
    for(let i=0;i<4;i++){
      for(const [delta,width,type] of [[0,.245,0],[.32,.031,1],[-.31,.016,1]]){
        strip(48,type,(u,e)=>{
          const a=i*TAU/4+u*3.86,flare=Math.sin(Math.PI*u)**.64;
          const radius=1.77+u*.56+e*flare*width*.66;
          const y=.18+.54*(i%2)+.55*u+delta+e*width*flare+.13*Math.cos(a*2);
          return [radius*Math.sin(a),Math.max(.085,y),radius*Math.cos(a)];
        });
      }
    }
    for(let i=0;i<2;i++){
      strip(16,2,(u,e)=>{
        const x=2*u-1,tip=Math.abs(x)**8;
        return [x*.61,2.87+i*.35+.27*Math.abs(x)+e*.136*(1-.66*tip),0];
      });
    }
    // A ground-level pressure ring flares out beneath the first curl.
    strip(64,3,(u,e)=>[(2.16+e*.49)*Math.sin(u*TAU),.13,(2.16+e*.49)*Math.cos(u*TAU)]);
  }else{
    // Split the front into swept wings with a clear channel through the middle.
    for(const side of [-1,1])for(let i=0;i<3;i++){
      for(const [delta,width,type] of [[0,.32,0],[.43,.045,1],[-.42,.022,1]]){
        strip(56,type,(u,e)=>{
          const a=u*4.85+i*.59,flare=Math.sin(u*Math.PI)**.57;
          const x=1.4+(i*.86+u*3.76)+Math.sin(a*1.6)*.57;
          const y=.84+Math.sin(a*1.75+i)*.56+i*.54+delta;
          return [side*(x+.36*width*e*flare),Math.max(.13,y+e*width*flare),u*(14.3-i*1.08)];
        });
      }
    }
    for(let i=0;i<3;i++){
      strip(56,i===1?0:1,(u,e)=>{
        const x=2*u-1;
        return [x*7.7,.58+.56*i+x*x*.48+e*(i===1?.29:.05)*Math.sin(u*Math.PI),14-4*x*x-i*.65];
      });
    }
  }
  // Pinpoints have a camera-facing core. Their centres move with the stream.
  for(let i=0;i<42;i++){
    const a=2.4*i,r=1.65+.37*(i%5);
    const x=hit?r*Math.sin(a):(i%2?1:-1)*(1.55+i%11*.49);
    const z=hit?r*Math.cos(a):i*7%15;
    strip(1,4+i%3,()=>[x,.28+(i*19%26)*.095,z]);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("kind",new THREE.Float32BufferAttribute(types,1));
  geo.setIndex(indices);
  // Include shader displacement for both split-screen frusta.
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,hit?0:10),hit?6:20);
  return geo;
}

function makeWind(view,entry,hit){
  const name=hit?"vortex":"front";
  const shape=view.windShapes[name]??=windShape(hit);
  const material=new THREE.ShaderMaterial({
    defines:hit?{VORTEX:1}:{},
    uniforms:{phase:{value:0},opacity:{value:1}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      attribute float kind;
      uniform float phase;
      varying vec2 v;
      varying float part;
      void main(){
        v=uv;part=kind;
        vec3 p=position;
        #ifdef VORTEX
          if(kind==2.){
            p.y+=.23*exp(-phase*7.)+.07*cos(phase*13.);
          }else{
            float turn=phase*8.6+sin(phase*3.14)*.79;
            float radius=.86+.16*smoothstep(0.,.16,phase)+.43*smoothstep(.57,1.,phase);
            if(kind==3.)radius=.59+1.16*smoothstep(0.,.68,phase);
            if(kind>=4.){
              turn*=.62+.16*(kind-4.);
              p.y+=.47*sin(p.z*8.+turn)+phase;
            }
            p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz*radius;
          }
        #else
          p.z=1.5+phase*12.+p.z*(.32+.68*smoothstep(0.,.45,phase));
          p.x*=.84+.54*phase;
          p.y+=.24*sin(phase*10.+p.z*.65);
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);
        if(kind>=4.){
          vec2 offset=vec2(uv.x*2.-1.,uv.y);
          float size=.072+(kind-4.)*.044;
          mv.xy+=offset*size*(.84+.34*sin(phase*18.+position.z*7.));
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float phase,opacity;
      varying vec2 v;
      varying float part;
      void main(){
        float d=abs(v.y),u=v.x;
        vec3 blue=vec3(.008,.21,.97),aqua=vec3(.015,.94,1.),ice=vec3(.91,1.,1.);
        vec3 c=aqua;
        float alpha=1.;
        if(part<1.5){
          float flow=fract(1.7*u-.94*phase+.037*sin(v.y*7.));
          float glint=exp(-85.*pow(abs(flow-.5),2.));
          float seam=abs(v.y-.43+.12*sin(6.*u));
          c=mix(blue,aqua,smoothstep(-.91,.54,v.y));
          c=mix(c,ice,.87*exp(-seam*8.)+.42*glint);
          alpha=(.46+.47*exp(-seam*6.)+.23*glint)*(1.-smoothstep(.76,1.,d));
          if(part>.5){c=mix(aqua,ice,.73);alpha=.91;}
          alpha*=smoothstep(0.,.17,u)*(1.-smoothstep(.82,1.,u));
        }else if(part<2.5){
          float edge=max(d,abs(2.*u-1.)*.79);
          c=mix(ice,aqua,smoothstep(-.83,.9,v.y));
          c=mix(c,vec3(.004,.064,.24),smoothstep(.58,.8,edge));
        }else if(part<3.5){
          alpha=(.64*exp(-d*5.)+.52*exp(-d*43.))*(1.-smoothstep(.16,.68,phase));
        }else{
          vec2 q=abs(vec2(2.*u-1.,v.y));
          alpha=max(0.,1.-length(q))*(.44+1.65*exp(-min(q.x,q.y)*16.));
          c=mix(ice,aqua,length(q)*.8);
        }
        gl_FragColor=vec4(c,min(1.,alpha)*opacity);
        #include <colorspace_fragment>
      }`
  });
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(shape,material);
  mesh.name="gust-"+name;mesh.renderOrder=5;
  entry.group.add(mesh);
  return mesh;
}

export function syncGust(view,entry,k,motion){
  if(!k.gustCast&&!k.gustTimer&&!entry.gustFront&&!entry.gustVortex)return;
  const spec=window.WutborgKartData.ITEM_TYPES.gust;
  function show(key,hit,remaining,duration){
    if(!remaining||k.finished){
      if(entry[key])entry[key].visible=false;
      return;
    }
    const mesh=entry[key]??=makeWind(view,entry,hit);
    const age=1-remaining/duration;
    mesh.visible=true;
    mesh.material.uniforms.phase.value=motion?age:.27;
    mesh.material.uniforms.opacity.value=1-THREE.MathUtils.smoothstep(age,.65,1);
  }
  show("gustFront",false,k.gustCast,spec.cast);
  show("gustVortex",true,k.gustTimer,spec.duration);
}
