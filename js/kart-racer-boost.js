import * as THREE from "./vendor/three/three.module.js";
import {world} from "./kart-racer-world.js?v=flight23";

// One conforming deck mesh and one batch of light trails for the entire course.
// UV coordinates run from -1 to +1 across the collision area. Positive Y
// points down the track. Only the soft pool of light extends beyond the rim.
const deckVertex=`
  #include <fog_pars_vertex>
  attribute vec2 pad;
  uniform float hits[PAD_COUNT];
  varying vec2 coord;
  varying float quay,hit;
  void main(){
    coord=uv;
    quay=pad.x;
    hit=hits[int(pad.y)];
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;

const deckFragment=`
  #include <fog_pars_fragment>
  uniform float clock,cut;
  varying vec2 coord;
  varying float quay,hit;

  // Screen-space filtering keeps the bright inlays stable in the distance.
  float inside(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
  float shine(float d,float width){return exp2(-abs(d)/width);}
  float frame(vec2 p){return max(max(p.x,p.y),.5*(p.x+p.y+cut));}
  void main(){
    vec2 p=abs(coord);
    float x=p.x,y=coord.y;
    float rim=frame(p);
    float aa=clamp(.65*fwidth(rim),.001,.04);
    float sweep=fract(clock*.96)*2.8-1.4;
    float charge=shine(y-sweep,.22);
    vec3 cyan=mix(vec3(.03,1.,.89),vec3(.21,.56,1.),quay);
    vec3 hot=mix(vec3(1.,.38,.025),vec3(.20,.53,1.),quay);
    vec3 ice=mix(vec3(1.,.95,.34),vec3(.36,1.,1.),quay);
    float halo=shine(max(0.,rim-1.),.067)*(.42+.24*charge+.32*hit);
    // Milled metal outer bevel, a dark gasket and a continuous perimeter light.
    float glint=pow(.5+.5*cos(coord.x*10.+y*4.-clock*1.6),6.);
    vec3 metal=vec3(.17,.24,.34)+vec3(.47,.52,.56)*(.36+.34*sin(rim*136.)+.3*glint);
    vec3 plate=vec3(.022,.048,.095);
    vec3 col=mix(plate,metal,inside(rim-.987,aa));
    col=mix(col,plate,inside(rim-.956,aa));
    col+=cyan*shine(rim-.95,.039)*.49;
    col=mix(col,cyan+vec3(.6),inside(abs(rim-.95)-.013,aa));
    float channel=frame(p*vec2(1.33,1.15));
    float edge=inside(channel-1.,aa);
    // Ceramic centre with a fine diamond lattice and recessed arrow sockets.
    vec2 lattice=vec2(y+x*1.3,y-x*1.3)*8.;
    vec2 grid=abs(fract(lattice)-.5);
    float grain=shine(min(grid.x,grid.y),.045)*(1.-smoothstep(.2,.8,fwidth(lattice.x)));
    vec3 enamel=mix(vec3(.012,.077,.145),vec3(.034,.12,.32),quay);
    enamel+=cyan*(.045+grain*.14+.22*shine(channel-.99,.095)+charge*.16);
    col=mix(col,enamel,edge);
    col+=cyan*.34*shine(channel-1.,.012)*inside(rim-.94,aa);

    // Three separate cast chevrons. Each facet catches the travelling light
    // in sequence, from the approach end to the far end of the plate.
    float v=y+.49*x-.16;
    float row=clamp(floor(v/.487+.5),-1.,1.);
    float face=v-row*.487;
    float blade=max(abs(face)-.135,x-.668);
    float bevelAA=clamp(fwidth(blade)*.60,.002,.055);
    float pulse=shine(row*.49-sweep,.34);
    float bevel=inside(blade,bevelAA);
    vec3 jewel=mix(hot,ice,smoothstep(-.105,.075,face));
    jewel*=.92+.14*step(.0,coord.x)+.33*pulse;
    jewel=mix(jewel,hot,.54*inside(.088-face,bevelAA)*inside(abs(face)-.115,bevelAA)*step(face,0.));
    jewel+=ice*.48*shine(blade+.017,.018);
    jewel+=vec3(.28,.29,.58)*inside(abs(face-.039)-.038,bevelAA);
    jewel+=vec3(.56)*shine(face-.088,.012);
    col=mix(col,plate,.91*inside(blade-.038,bevelAA));
    col+=hot*shine(blade,.07)*(.57+.41*pulse);
    col=mix(col,jewel,bevel);
    col+=ice*.18*shine(blade,.042);

    // Raised segmented rails, liquid-light strips and clipped corner caps.
    float rail=inside(max(abs(x-.849)-.081,p.y-.786),aa);
    col=mix(col,metal*.85,rail);
    col=mix(col,plate,rail*inside(abs(x-.849)-.063,aa));
    float tick=abs(fract((y+.067)*6.5-x*1.95)-.5);
    float led=inside(max(abs(x-.849)-.043,(tick-.346)*.15),aa);
    col+=rail*(cyan*(.21+charge*.71)+led*(cyan+vec3(.37+.54*charge)));
    float cap=inside(max(abs(x-.806)-.104,abs(p.y-.843)-.057),aa);
    col=mix(col,metal+vec3(.2),cap);
    col=mix(col,plate,cap*inside(length((p-vec2(.816,.843))*vec2(1.,.78))-.032,aa));
    col+=ice*shine(length(p-vec2(.816,.843)),.024);
    float dash=inside(max(abs(p.y-.901)-.011,x-.55),aa);
    col+=ice*dash*(.53+.47*step(.24,fract(x*9.)));
    col+=cyan*hit*(.36+shine(y-sweep,.25)*.35);
    float solid=inside(rim-1.,aa);
    float alpha=mix(halo,1.,solid)*(1.-smoothstep(1.17,1.26,rim));
    gl_FragColor=vec4(mix(cyan,col,solid),alpha);
    #include <fog_fragment>
  }`;

// Small tapered energy ribbons start at the outer rails. The strip mesh
// stays fixed to the road, including while the camera looks backwards.
const trailsVertex=`
  #include <fog_pars_vertex>
  attribute vec3 seed;
  attribute vec3 lift;
  uniform float clock,hits[PAD_COUNT];
  varying vec2 point;
  varying float brightness,quay;
  void main(){
    float hit=hits[int(seed.y)];
    float age=fract(seed.z+clock*(.93+.49*fract(seed.z*17.)));
    float extent=.24+.57*fract(seed.z*29.)+.47*hit;
    vec3 pos=position+lift*age*(extent+uv.y*.27);
    vec4 mvPosition=modelViewMatrix*vec4(pos,1.);
    mvPosition.x+=uv.x*(.085+.035*hit);
    gl_Position=projectionMatrix*mvPosition;
    brightness=sin(age*3.14159)*(.78+hit);
    point=uv;quay=seed.x;
    #include <fog_vertex>
  }`;
const trailsFragment=`
  #include <fog_pars_fragment>
  varying vec2 point;
  varying float brightness,quay;
  void main(){
    float fade=1.-smoothstep(24.,75.,vFogDepth);
    float ray=pow(max(0.,1.-abs(point.x)),3.)*(1.-abs(point.y));
    gl_FragColor=vec4(mix(vec3(.34,1.,.93),vec3(.46,.79,1.),quay),ray*brightness*fade);
  }`;

export function buildTurboPads(scene,track){
  const {padExtent,padShape}=window.WutborgKartData;
  const pads=track.boostPads,hits=new Float32Array(pads.length);
  const uniforms={...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),clock:{value:0},hits:{value:hits},cut:{value:padShape.cut}};
  const deck=new THREE.BufferGeometry(),trails=new THREE.BufferGeometry();
  const positions=[],coords=[],keys=[],indices=[],starts=[],points=[],seeds=[],lifts=[],faces=[];
  for(const [index,pad] of pads.entries()){
    const quay=Number(!!pad.quay),{along,across}=padExtent(pad);
    const c=Math.cos(pad.heading),s=Math.sin(pad.heading);
    const at=(u,v,h)=>{
      const x=pad.x+along*v*c-across*u*s,y=pad.y+along*v*s+across*u*c;
      const road=track.nearest(x,y);
      return world({x,y,elevation:road.elevation},h);
    };
    const columns=[-1.27,-1,-.97,-.93,-.9,-.79,-.755,-.71,-.47,-.23,0,.23,.47,.71,.755,.79,.9,.93,.97,1,1.27];
    const rows=[-1.27,-1,-.97,-.92,-.85,-.75,-.6,-.45,-.3,-.15,0,.15,.3,.45,.6,.75,.85,.92,.97,1,1.27];
    for(const v of rows)for(const u of columns){
      // A low chamfer around the deck, with raised outer light channels.
      const rail=Math.abs(u)>=.79&&Math.abs(u)<=.9&&Math.abs(v)<=.75;
      const h=Math.abs(u)>=1||Math.abs(v)>=1?.105:rail?.191:.143;
      const p=at(u,v,h),i=positions.length/3;
      positions.push(p.x,p.y,p.z);coords.push(u,v);keys.push(quay,index);
      if(u!==columns[0]&&v!==rows[0]){
        const a=i-columns.length-1;
        indices.push(a,a+1,i,a,i,i-1);
      }
    }
    for(let i=0;i<24;i++){
      const side=i%2?1:-1,v=(Math.floor(i/2)-5.5)*.136;
      const p=at(side*.85,v,.185),tip=at(side*.87,v+.18,1.185);
      const dir=tip.sub(p),j=starts.length/3;
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        starts.push(p.x,p.y,p.z);points.push(x,y);seeds.push(quay,index,(i*.618034)%1);lifts.push(dir.x,dir.y,dir.z);
      }
      faces.push(j,j+1,j+2,j,j+2,j+3);
    }
  }
  const attr=(geo,name,values,n)=>geo.setAttribute(name,new THREE.Float32BufferAttribute(values,n));
  attr(deck,"position",positions,3);attr(deck,"uv",coords,2);attr(deck,"pad",keys,2);deck.setIndex(indices);
  attr(trails,"position",starts,3);attr(trails,"uv",points,2);attr(trails,"seed",seeds,3);attr(trails,"lift",lifts,3);trails.setIndex(faces);
  const mesh=(geometry,vertexShader,fragmentShader,blending)=>{
    const mat=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines:{PAD_COUNT:pads.length},
      fog:true,transparent:true,depthWrite:false,blending,side:THREE.DoubleSide,toneMapped:false});
    mat.forceSinglePass=true;
    const m=new THREE.Mesh(geometry,mat);scene.add(m);return m;
  };
  const surface=mesh(deck,deckVertex,deckFragment,THREE.NormalBlending);
  const sparks=mesh(trails,trailsVertex,trailsFragment,THREE.AdditiveBlending);
  surface.renderOrder=-2;sparks.renderOrder=-1;
  return (time,dt,karts,reduced)=>{
    uniforms.clock.value=reduced?0:time;
    sparks.visible=!reduced;
    for(let i=0;i<hits.length;i++)hits[i]=Math.max(0,hits[i]-dt*3);
    if(!reduced)for(const k of karts)if(k.padIndex>=0)hits[k.padIndex]=1;
  };
}
