import * as THREE from "./vendor/three/three.module.js";

import { surfaceTexture } from "./game-art-3d.js?v=20260911-art";
export const SCALE=.032;
export const world=(p,y=0)=>new THREE.Vector3((p.x-2200)*SCALE,(p.elevation||0)*SCALE+y,(p.y-2100)*SCALE);
export const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.72,...extra});
const TAU=Math.PI*2,yaw=h=>Math.PI/2-h;
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const nearTunnel=(track,s,margin=0)=>s>=track.tunnel[0]*track.length-margin&&s<=track.tunnel[1]*track.length+margin;
const smooth=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};

// The scenery starts beyond the split. Keep the centre of each entrance
// clear for the chase camera, including the narrower portrait viewport.
function dressFork(r,track,route,mount){
  const {start,finish,width,side,at,offset}=route,span=finish-start;
  const random=rng(317),theme=track.theme;
  const stone=material("#344052"),light=color=>new THREE.MeshBasicMaterial({color});
  const tint=theme==="night"?light("#56ffef"):light("#ffeda3");
  const leaves=material("#378958"),blossom=material("#ff9298");
  const frost=material("#7dd9f6",{roughness:.22,metalness:.2}),snow=material("#e3faff");
  const lava=light("#ff7024"),glass=material("#202348",{metalness:.44}),pink=light("#ff61d6");
  const ledges=[],trail=[];
  for(let i=0;i<=40;i++){
    const s=start+span*i/40,d=Math.abs(offset(s));
    const separated=d-width>=track.widthAt(s)+30;
    const canopy=(theme==="night"||theme==="frost")&&i>=12&&i<=28;
    if(!separated&&!canopy)continue;
    const g=mount(at(s)),w=width*SCALE+.54;
    const step=span/40*SCALE;
    if(theme==="night"){
      g.scale.y=1.48;
      // Offices over the tunnel, with cyan light strips and a pink lintel.
      r.box(g,glass,0,6.6,0,w*2+1.6,4.35,step*1.65);
      for(const sign of [-1,1]){
        if(!separated&&sign===side)continue;
        r.box(g,glass,sign*w,2.1,0,.39,4.85,step*1.52);
        r.box(g,tint,sign*(w-.24),1.08,0,.12,.08,step*1.26);
        if(i%2===0)r.box(g,pink,sign*(w-.23),2.82,0,.11,3.54,.12);
        for(let j=0;j<3;j++)r.box(g,tint,sign*(w+.82),5.24+j*1.24,0,.045,.57,.62);
      }
      if(i%2===0)r.box(g,tint,0,4.33,0,w*2,.09,.16);
      if(i===12)for(let j=0;j<3;j++)r.box(g,j===1?pink:tint,0,4.69+j*.29,-step*.86,w*2+.9,.13,.09);
    }else if(theme==="frost"){
      g.scale.y=1.55;
      const roof=r.mesh(new THREE.DodecahedronGeometry(1),snow,g,0,5.86,0);
      roof.scale.set(w*1.55,1.66,step*1.7);
      for(const sign of [-1,1]){
        if(!separated&&sign===side)continue;
        const face=r.mesh(new THREE.IcosahedronGeometry(1,0),i%2?snow:frost,g,sign*(w+.93),2.05,0);
        face.scale.set(1.43,4.08,1.85);
        const shard=r.mesh(new THREE.ConeGeometry(.29,1.1+random(),6),frost,g,sign*(w-.68),4.21,.1);
        shard.rotation.z=Math.PI+sign*.16;
      }
    }else if(theme==="volcano"){
      r.box(g,stone,0,-.25,0,w*2,.54,step*1.35);
      // A low lava channel on the exposed flank. Loose chunks tumble off
      // the edge while the racing surface and guardrails stay continuous.
      r.box(g,lava,-side*(w+2.7),-1.6,0,10,.21,step*1.7);
      r.box(g,tint,-side*(w+1+random()*3),-1.48,0,.7,.04,step);
      const rock=r.mesh(new THREE.DodecahedronGeometry(.48,0),stone,g,-side*(w+.25),.11,0);
      rock.scale.set(1.1,.64,1.45);
      if(i%2===0)ledges.push(world(at(s,side*(width+38)),.12));
      const crack=r.box(g,lava,0,.093,0,width*SCALE*1.86,.014,.052);
      crack.rotation.y=(random()-.5)*.49;
    }
  }
  if(theme==="night"){
    const face=mount(at(route.mid));face.position.y+=4;
    for(let i=0;i<5;i++){
      r.box(face,glass,0,9+i*1.6,0,7.3,1.54,6.7);
      for(let j=-2;j<=2;j++)r.box(face,(i+j)%3?tint:pink,j*1.29,9+i*1.6,-3.39,.89,.73,.05);
    }
  }
  if(ledges.length){
    const debris=r.instance(new THREE.DodecahedronGeometry(.36),stone,ledges);
    r.routeMotion=t=>{
      ledges.forEach((v,i)=>{
        const q=(t*.63+i*.38)%1,obj=r.scratch;
        obj.position.set(v.x,v.y-q*q*1.88,v.z);
        obj.rotation.set(q*4,i+q*3,q);obj.scale.setScalar(Math.min(1,q*9));
        obj.updateMatrix();debris.setMatrixAt(i,obj.matrix);
      });
      debris.instanceMatrix.needsUpdate=true;
    };
  }
  if(theme==="garden"||theme==="jungle"){
    const garden=theme==="garden";
    for(let i=10;i<112;i++){
      const s=start+span*i/122;
      for(const edge of [-1,1]){
        if(edge!==side&&Math.abs(offset(s))-width<track.widthAt(s)+33)continue;
        const p=at(s,edge*(width+30)),g=mount(p);
        if(garden){
          r.box(g,leaves,0,.76,0,.88,1.7,1.23);
          r.mesh(new THREE.IcosahedronGeometry(.5,0),leaves,g,0,1.54,0);
          for(let n=0;n<3;n++)r.mesh(new THREE.IcosahedronGeometry(.125,0),n?blossom:tint,g,edge*.39,1.05+random()*.81,random()*.68-.34);
        }else{
          const bush=r.mesh(new THREE.IcosahedronGeometry(.83,0),leaves,g,0,.57,0);
          bush.scale.y=.74+random();
        }
      }
    }
    if(!garden){
      // A break in the descending water and coins behind it hint at a path.
      const s=start+span*.245,g=mount(at(s));
      g.scale.x=(width*SCALE+.55)/3;
      const spray=light("#c6fbff"),water=material("#35cedb",{transparent:true,opacity:.6,depthWrite:false});
      for(let i=-16;i<=16;i++){
        const x=i*.19,h=5.8+random()*.8;
        if(Math.abs(x)<.94)continue;
        r.box(g,water,x,h/2,0,.23,h,.20);
        for(let j=0;j<3;j++)trail.push(g.localToWorld(new THREE.Vector3(x,random()*5.9,-.17)));
        r.mesh(new THREE.IcosahedronGeometry(.24,0),spray,g,x,.21,-.16);
      }
      for(let i=-5;i<=5;i++){
        const x=i*.68,y=6.57+random()*.46;
        const rock=r.mesh(new THREE.DodecahedronGeometry(1.15),stone,g,x,y,.3*random());
        rock.rotation.set(random(),random(),random());
        const crown=r.mesh(new THREE.IcosahedronGeometry(.87),leaves,g,x,y+.48,-.66);
        crown.scale.y=.7+random();
        const length=.44+random()*1.66;
        r.box(g,leaves,x,y+.15-length/2,-1.13,.074,length,.074);
        r.mesh(new THREE.IcosahedronGeometry(.17),leaves,g,x,y+.15-length,-1.13);
      }
      for(let i=0;i<6;i++){
        const rock=r.mesh(new THREE.DodecahedronGeometry(1.4),stone,g,3.5+random()*.5,i*1.13,0);
        rock.rotation.set(random(),random(),random());
        r.mesh(new THREE.IcosahedronGeometry(.8),leaves,g,3.99,i*1.12,-.97);
      }
      const streaks=r.instance(new THREE.BoxGeometry(.045,.5,.04),spray,trail);
      r.routeMotion=t=>{
        trail.forEach((v,i)=>{
          const obj=r.scratch;obj.position.set(v.x,((v.y-t*6)%5.8+5.8)%5.8+g.position.y+.25,v.z);
          obj.rotation.set(0,0,0);obj.scale.setScalar(1);obj.updateMatrix();streaks.setMatrixAt(i,obj.matrix);
        });
        streaks.instanceMatrix.needsUpdate=true;
      };
    }
  }
  if(route.gap){
    const gap=route.gap;
    for(const s of [gap.from,gap.to]){
      const g=mount(at(s));
      r.box(g,stone,0,-.21,0,width*SCALE*2+.72,.46,.34);
      for(const sign of [-1,1]){
        r.mesh(new THREE.CylinderGeometry(.23,.26,2,9),stone,g,sign*(width*SCALE+.39),.28,0);
        r.mesh(new THREE.TorusGeometry(.36,.1,6,16),lava,g,sign*(width*SCALE+.37),.68,-.21);
      }
    }
  }
}

// Sweep the same lane boundaries as the simulation. The deck ends at the
// actual edges of the water gap, with open guardrails at both junctions.
function createForks(r,track){
  const parts=new THREE.Group(),beams=[],posts=[];
  const steel=material("#20324b"),white=new THREE.MeshBasicMaterial({color:"#fffbe3"});
  const line=(a,b,color,height)=>{
    const d=b.clone().sub(a),m=a.clone().lerp(b,.5);
    beams.push({x:m.x,y:m.y+height,z:m.z,sz:d.length()+.018,
      ry:Math.atan2(d.x,d.z),rx:-Math.atan2(d.y,Math.hypot(d.x,d.z)),color});
  };
  for(const route of track.routes){
    const {side,start,finish,width,offset,gap,color,bonus}=route;
    const base=bonus?"#155f80":"#9d4619",accent=new THREE.MeshBasicMaterial({color});
    const [paint,kind]={
      garden:["#d1a96e","grass"],coast:bonus?["#407690","stone"]:["#b37946","stone"],
      night:["#3d325e","road"],volcano:["#514447","stone"],frost:["#adf0ff","ice"],jungle:["#a1703e","grass"]
    }[track.theme];
    const surface=material(paint,{map:surfaceTexture(kind,3,1),roughness:kind==="ice"?.21:.83});
    const sections=gap?[[start,gap.from],[gap.to,finish]]:[[start,finish]];
    const point=(s,lane,h=0)=>world(route.at(s,lane),h);
    for(const [from,to] of sections){
      const count=Math.ceil((to-from)/16),step=(to-from)/count;
      const strip=(left,right,lift,mat)=>{
        const positions=[],indices=[],uv=[];
        for(let i=0;i<=count;i++){
          const s=from+i*step;
          for(const lane of [left,right]){
            const p=point(s,lane,lift);
            positions.push(p.x,p.y,p.z);uv.push(lane===left?0:1,s/120);
          }
          if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
        g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
        g.setIndex(indices);g.computeVertexNormals();
        r.mesh(g,mat,r.scene).castShadow=false;
      };
      strip(-width-12,width+12,.078,surface);
      strip(-width-7,-width,.096,accent);strip(width,width+7,.096,accent);
      for(let i=0;i<count;i++){
        const s=from+i*step,next=s+step,d=Math.abs(offset(s+step*.5));
        const rail=(a,b)=>{
          line(a,b,color,.74);line(a,b,"#243850",.25);
          if(i%3===0)posts.push({x:a.x,y:a.y+.4,z:a.z});
        };
        // Follow the outside envelope, then add a pair of divider rails.
        const outer=x=>world(route.at(x,side*track.outsideRail(route,x)-offset(x)));
        rail(outer(s),outer(next));
        if(d-width>track.widthAt(s+step*.5)+26){
          rail(point(s,-side*(width+13)),point(next,-side*(width+13)));
          rail(world(track.at(s,side*(track.widthAt(s)+13))),world(track.at(next,side*(track.widthAt(next)+13))));
        }
        if(i%9===0&&d>track.widthAt(s)){
          for(const edge of [-1,1]){
            const p=point(s,edge*(width-5));
            posts.push({x:p.x,y:p.y/2-.75,z:p.z,sy:(p.y+1.5)/.9,sx:2,sz:2});
          }
        }
      }
    }
    const mount=(p,h=0)=>{
      const g=new THREE.Group();
      g.position.copy(world(p,h));g.rotation.set(-Math.atan(p.slope),yaw(p.heading),0,"YXZ");parts.add(g);return g;
    };
    const arrow=(group,z,span,mat)=>{
      for(const sign of [-1,1])r.box(group,mat,sign*span*.5,.02,z,span*1.22,.034,.18).rotation.y=sign*.53;
    };
    dressFork(r,track,route,mount);
    if(route.hidden)continue;
    const signGroup=mount(track.at(start-75,side*(track.widthAt(start-75)+65)));
    const label=bonus?"‹ HAVNEKAJ":gap?"150 KM/T ›":side<0?"‹ "+route.name.toUpperCase():route.name.toUpperCase()+" ›";
    const sign=r.sign(label,base,"#ffffff",4.45,1.07);
    r.box(signGroup,steel,0,1.45,0,.19,2.9,.19);
    r.box(signGroup,accent,0,2.95,0,4.65,1.26,.15);
    sign.position.set(0,2.95,-.09);sign.rotation.y=Math.PI;signGroup.add(sign);
    for(const t of [.06,.12,.18,.24,.77,.83,.89]){
      const group=mount(route.at(start+(finish-start)*t),.115);
      arrow(group,0,.79,accent);
    }
    if(gap){
      const board=mount(gap.ramp,.31);board.rotation.x-=.16;
      r.box(board,accent,0,0,0,gap.halfWidth*2*SCALE,.17,1.62);
      for(const z of [-.48,0,.48]){const group=new THREE.Group();group.position.y=.095;board.add(group);arrow(group,z,.74,white);}
      for(const edge of [-1,1]){
        const mast=mount(route.at(gap.to+15,edge*width));
        r.box(mast,steel,0,1.8,0,.16,3.6,.16);
        r.box(mast,accent,0,3.17,0,.21,.94,.21);
      }
    }
  }
  r.instance(new THREE.BoxGeometry(.145,.16,1),material("#ffffff"),beams);
  r.instance(new THREE.BoxGeometry(.16,.9,.16),steel,posts);
  r.scene.add(r.bake(parts));
}

// Clear both the approach sightline and the drivable deck.
const nearFork=(track,road)=>track.inFork(road.s,Math.sign(road.lateral),120)&&road.distance<track.halfWidth+640;

// All terrain, structures and decorations use the same road height as the karts.
export function createLandscape(r,track){
  const random=rng(track.theme==="garden"?27:track.theme==="coast"?61:91);
  const frost=track.theme==="frost",volcano=track.theme==="volcano",jungle=track.theme==="jungle";
  const night=track.theme==="night",coast=track.theme==="coast",scene=r.scene;
  const bridgeAt=s=>{const t=s/track.length;return t>track.bridge[0]&&t<track.bridge[1];};
  const terrainHeight=(p,road=track.nearest(p.x,p.y))=>{
    const falloff=1-smooth((road.distance-track.widthAt(road.s)-70)/390);
    if(nearFork(track,road)&&road.distance>track.widthAt(road.s)+70){
      if(coast)return -1.3;
      if(volcano)return road.elevation*SCALE-3;
    }
    if(bridgeAt(road.s))return coast?-1.3:0;
    return (coast?-1.3:0)+(road.elevation*SCALE+(coast?1.3:0))*falloff-.12;
  };
  r.groundHeight=p=>terrainHeight(p);
  const terrain=new THREE.PlaneGeometry(track.width*SCALE+80,track.height*SCALE+80,144,144);
  terrain.rotateX(-Math.PI/2);terrain.translate((track.cx-2200)*SCALE,0,(track.cy-2100)*SCALE);
  const position=terrain.attributes.position,colors=[];
  const grass=new THREE.Color(track.palette.grass),darkGrass=new THREE.Color(track.palette.grassDark);
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),p={x:x/SCALE+2200,y:z/SCALE+2100};
    const road=track.nearest(p.x,p.y);
    position.setY(i,terrainHeight(p,road));
    const color=grass.clone().lerp(darkGrass,.12+(Math.sin(x*.17)*Math.cos(z*.23)+1)*.08);
    color.multiplyScalar(.96+random()*.08);colors.push(color.r,color.g,color.b);
  }
  terrain.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
  const ground=r.mesh(terrain,material("#ffffff",{vertexColors:true,map:surfaceTexture(frost?"ice":"grass",70,70),roughness:frost?.62:.95}),scene);ground.castShadow=false;
  if(coast){
    const waterMat=material("#229eb5",{metalness:.32,roughness:.24});
    waterMat.onBeforeCompile=shader=>{
      shader.uniforms.waterTime=r.waterTime;
      shader.vertexShader="uniform float waterTime; varying vec2 vWaterUv;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n vWaterUv=position.xy; transformed.z += sin(position.x*.8+waterTime)*cos(position.y*.5+waterTime*.6)*.045;");
      shader.fragmentShader="uniform float waterTime; varying vec2 vWaterUv;\n"+shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n float wave=sin(vWaterUv.x*1.8+waterTime)*cos(vWaterUv.y*1.1+waterTime*.7); float glint=pow(max(0.,wave),9.); diffuseColor.rgb *= .97+wave*.075; diffuseColor.rgb += vec3(.32,.54,.61)*glint;");
    };
    const water=r.mesh(new THREE.PlaneGeometry(740,740,112,112),waterMat,scene,0,-.22,0);
    water.rotation.x=-Math.PI/2;water.castShadow=false;
    const foam=[];
    for(let i=0;i<160;i++){
      const p=track.at(random()*track.length,(i%2?1:-1)*(track.halfWidth+380)),v=world(p);
      if(terrainHeight(p)>-.3)continue;
      foam.push({x:v.x,y:-.15,z:v.z,ry:random()*TAU,sx:1+random()*2});
    }
    const f=r.instance(new THREE.BoxGeometry(1,.01,.035),new THREE.MeshBasicMaterial({color:"#b5f2e3",transparent:true,opacity:.5}),foam);f.castShadow=false;
  }
  // The sky follows each camera, including both seats in split screen.
  const zenith=volcano?"#523764":frost?"#4189db":jungle?"#168899":night?"#070d2b":coast?"#0075ef":"#1384ed";
  const sky=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,toneMapped:false,
    uniforms:{top:{value:new THREE.Color(zenith)},bottom:{value:new THREE.Color(track.palette.sky)},
      sun:{value:new THREE.Color(night?"#a7c7ff":"#fff7c2")}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 top,bottom,sun;
      void main(){
        vec3 dir=normalize(ray);
        float h=clamp(dir.y*2.35,0.,1.);
        float light=max(0.,dot(dir,normalize(vec3(-.62,.31,.76))));
        vec3 sky=mix(bottom,top,sqrt(h));
        sky+=sun*(.23*pow(light,14.)+.42*pow(light,180.));
        gl_FragColor=vec4(mix(sky,sun,smoothstep(.9991,.9993,light)),1.);
        #include <colorspace_fragment>
      }`
  });
  const dome=r.sky=r.mesh(new THREE.SphereGeometry(350,32,20),sky,scene);
  dome.castShadow=dome.receiveShadow=false;
  const trunks=[],crowns=[],rocks=[],flowers=[],stems=[],clouds=[],mountains=[],fences=[],posts=[];
  for(let i=0;i<570;i++){
    const p=track.at(random()*track.length,(i%2?1:-1)*(track.halfWidth+125+random()*510));
    const road=track.nearest(p.x,p.y);if(nearFork(track,road)||road.distance<track.halfWidth+105||bridgeAt(road.s))continue;
    if(nearTunnel(track,road.s,110)&&road.distance<track.halfWidth+212)continue;
    if(coast&&cityStreet(road.s/track.length))continue;
    const v=world(p),base=terrainHeight(p,road),height=2.3+random()*2.8;if(coast&&base<-.1)continue;
    trunks.push({x:v.x,y:base+height*.5,z:v.z,sx:coast?.14:.22,sy:height,sz:coast?.14:.22});
    if(coast){
      for(let leaf=0;leaf<7;leaf++){
        const a=leaf/7*TAU+i;
        crowns.push({x:v.x+Math.cos(a)*1.05,y:base+height+.12,z:v.z+Math.sin(a)*1.05,sx:1.85,sy:.19,sz:.52,ry:-a,rz:.12,color:i%2?"#25946e":"#56b77d"});
      }
    }else for(let n=0;n<3;n++){
      crowns.push({x:v.x+(n-1)*.62,y:base+height+.5+(n===1?.7:0),z:v.z+Math.sin(n*3)*.5,
        sx:1.25+height*.16,sy:1.4+height*.14,sz:1.3+height*.13,ry:random()*TAU,
        color:frost?(i%2?"#daeafa":"#a9ccdf"):volcano?"#56434a":jungle?(i%2?"#28664d":"#45845c"):night?(i%2?"#436a82":"#557c98"):["#379f68","#62b667","#95c969"][i%3]});
    }
    if(i%4===0)rocks.push({x:v.x+1.8,y:base+.4,z:v.z-1.5,sx:1.5,sy:.9,sz:1.2,ry:random()*TAU});
  }
  r.scatter(new THREE.CylinderGeometry(.65,1,1,7),material(coast?"#bd9267":"#81624c"),trunks);
  // Shade the undersides of tree crowns without an extra shadow pass.
  const canopy=new THREE.SphereGeometry(1,r.compact?8:12,r.compact?6:8),leafColors=[];
  for(let i=0;i<canopy.attributes.position.count;i++){
    const light=canopy.attributes.position.getY(i)*.5+.5;
    leafColors.push(.47+.53*light,.59+.41*light,.63+.31*light);
  }
  canopy.setAttribute("color",new THREE.Float32BufferAttribute(leafColors,3));
  r.scatter(canopy,material("#ffffff",{roughness:.88,vertexColors:true}),crowns);
  r.scatter(new THREE.DodecahedronGeometry(.7,0),material(night?"#69849d":"#b1b5a0"),rocks);
  if(!coast&&!frost&&!volcano)for(let i=0;i<1300;i++){
    const p=track.at(random()*track.length,(i%2?1:-1)*(track.halfWidth+85+random()*155));
    const road=track.nearest(p.x,p.y);if(nearFork(track,road)||road.distance<track.halfWidth+78||bridgeAt(road.s))continue;
    const v=world(p),base=terrainHeight(p,road),h=.15+random()*.23;
    stems.push({x:v.x,y:base+h/2,z:v.z,sy:h});
    flowers.push({x:v.x,y:base+h,z:v.z,sx:.09,sy:.07,sz:.09,color:night?"#a1c6f5":["#fff3a3","#ffadc9","#f9f5df","#c4a1f5"][i%4]});
  }
  r.instance(new THREE.CylinderGeometry(.012,.022,1,3),material("#368151"),stems);
  r.instance(new THREE.IcosahedronGeometry(1,0),material("#ffffff",{emissive:night?"#7189bd":"#000000",emissiveIntensity:.35}),flowers);
  // Keep the entire skyline beyond the new perimeter, including branch decks.
  const extent=(p,width)=>Math.hypot(p.x-2200,p.y-2100)+width;
  const perimeter=Math.max(...track.samples.map(p=>extent(p,p.halfWidth)),
    ...track.routes.flatMap(route=>route.path.map(p=>extent(p,route.width))))*SCALE;
  for(let i=0;i<34;i++){
    const a=i/34*TAU,rad=perimeter+46+random()*31,h=coast?5+random()*9:12+random()*27;
    mountains.push({x:Math.cos(a)*rad,y:h*.2-3,z:Math.sin(a)*rad,sx:19+random()*14,sy:h,sz:18+random()*15,ry:a,
      color:frost?"#c5dfed":volcano?"#604455":jungle?"#4d7d70":night?"#283d62":coast?"#45ad83":i%2?"#6faf96":"#7bbc9f"});
  }
  r.instance(new THREE.IcosahedronGeometry(1,1),material("#ffffff",{flatShading:true}),mountains);
  for(let i=0;i<45;i++){
    const a=i/45*TAU,rad=perimeter*.55+random()*125,x=Math.cos(a)*rad,z=Math.sin(a)*rad,y=17+random()*16;
    for(let n=0;n<4;n++)clouds.push({x:x+(n-1.5)*4,y:y+Math.sin(n)*2,z,sx:4+n*.7,sy:2+random()*2,sz:4.6});
  }
  const cm=r.instance(new THREE.SphereGeometry(1,10,7),material(night?"#344767":"#fff6e5",{roughness:1}),clouds);cm.castShadow=false;
  if(night){
    const stars=[];
    for(let i=0;i<220;i++){
      const a=random()*TAU,b=.2+random()*1.2;
      stars.push({x:240*Math.cos(a)*Math.cos(b),y:240*Math.sin(b),z:240*Math.sin(a)*Math.cos(b),sx:.14+random()*.14,sy:.14,sz:.14});
    }
    const st=r.instance(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial({color:"#d8e6ff"}),stars);st.castShadow=false;
  }
  if(!coast)for(let s=0;s<track.length;s+=42)for(const side of [-1,1]){
    if(track.inFork(s,side,21))continue;
    const p=track.at(s,side*(track.widthAt(s)+68)),v=world(p,.45);
    const next=world(track.at(s+42,side*(track.widthAt(s+42)+68)),.45);
    const mid=v.clone().lerp(next,.5),d=next.sub(v);
    fences.push({x:mid.x,y:mid.y,z:mid.z,rx:-Math.atan2(d.y,Math.hypot(d.x,d.z)),ry:Math.atan2(d.x,d.z),sz:(d.length()+.04)/1.4,color:Math.floor(s/210)%2?track.palette.edge:track.palette.accent});
    if(Math.floor(s/42)%4===0)posts.push({x:v.x,y:v.y-.12,z:v.z,ry:yaw(p.heading)});
  }
  r.instance(new THREE.BoxGeometry(.19,.38,1.4),material("#ffffff",{metalness:night?.3:.05}),fences);
  r.instance(new THREE.BoxGeometry(.18,.72,.18),material("#526878"),posts);
  if(night){
    const glow=fences.map(p=>({...p,y:p.y+.21}));
    const rail=r.instance(new THREE.BoxGeometry(.08,.045,1.4),new THREE.MeshBasicMaterial({color:"#8cf3ff"}),glow);rail.castShadow=false;
  }
  createForks(r,track);
  createBridge(r,track);
  createSuspension(r,track);
  if(track.tunnel)createTunnel(r,track);
  createLandmarks(r,track,terrainHeight,random);
  dressCourse(r,track,terrainHeight,random);
  // Mark the outside of a long turn in groups, leaving route entrances clear.
  // All chevrons share three materials and bake into three draws.
  const signs=new THREE.Group(),steel=material("#203449");
  const trim=material(track.palette.accent,{emissive:track.palette.accent,emissiveIntensity:.46});
  const light=new THREE.MeshBasicMaterial({color:night?"#a8fff5":"#ffef87",toneMapped:false});
  for(let s=450;s<track.length-240;s+=245){
    const bend=window.WutborgKartData.angleDelta(track.at(s-160).heading,track.at(s+265).heading);
    const side=Math.sign(bend);
    if(Math.abs(bend)<.155||nearTunnel(track,s,75)||bridgeAt(s)||track.inFork(s,-side,230))continue;
    const p=track.at(s,-side*(track.widthAt(s)+87)),g=new THREE.Group();
    for(const x of [-1.25,1.25])r.box(g,steel,x,1.1,0,.13,2.4,.15);
    r.box(g,trim,0,2.35,0,4.08,1.64,.18);
    r.box(g,steel,0,2.35,.098,3.98,1.50,.08);
    for(const x of [-1.23,0,1.23])for(const dy of [-1,1]){
      const arm=r.box(g,light,x,2.35+dy*.253,.155,.86,.27,.055);
      arm.rotation.z=-side*dy*.77;
    }
    g.position.copy(world(p));g.rotation.y=yaw(p.heading)+Math.PI+side*.86;signs.add(g);
  }
  scene.add(r.bake(signs));
}
function dressCourse(r,track,groundHeight,random){
  const frost=track.theme==="frost",lava=track.theme==="volcano",night=track.theme==="night",coast=track.theme==="coast";
  const grass=[],petals=[],leaves=[],cliffs=[],caps=[],crystals=[];
  const count=r.compact?650:1300;
  for(let i=0;i<count;i++){
    const p=track.at(random()*track.length,(i%2?1:-1)*(track.halfWidth+82+random()*245));
    const road=track.nearest(p.x,p.y);if(nearFork(track,road)||road.distance<track.halfWidth+77||road.distance>track.halfWidth+410)continue;
    const f=road.s/track.length;if(f>track.bridge[0]&&f<track.bridge[1])continue;
    const v=world(p),base=groundHeight(p);if(coast&&(base<-.1||cityStreet(road.s/track.length)))continue;
    const h=.12+random()*.34;
    if(frost){
      if(i%6===0)for(let n=0;n<3;n++)crystals.push({x:v.x+(n-1)*.2,y:base+.3+n*.07,z:v.z,sy:.6+n*.23,sx:.12,sz:.18,rz:(n-1)*.3,ry:i,color:i%2?"#a9edff":"#77b5eb"});
    }else if(lava){
      if(i%12===0)cliffs.push({x:v.x,y:base+.45,z:v.z,sx:.6,sy:.7,sz:.6,ry:i});
    }else{
      for(let n=0;n<3;n++)grass.push({x:v.x+(n-1)*.07,y:base+h*.45,z:v.z,sx:.035,sy:h,sz:.13,ry:i+n,rz:(n-1)*.35,color:night?"#5b8b96":coast?"#98b783":["#83b969","#599657","#b1ce75"][i%3]});
      if(i%10===0){
        for(let n=0;n<5;n++){const a=n/5*TAU;petals.push({x:v.x+Math.cos(a)*.12,y:base+.3,z:v.z+Math.sin(a)*.12,sx:.1,sy:.045,sz:.1,color:i%3?"#fff3cb":"#ffadbf"});}
        petals.push({x:v.x,y:base+.34,z:v.z,sx:.075,sy:.04,sz:.075,color:"#ffd866"});
      }
      if(i%13===0)for(let n=0;n<6;n++){
        const a=n/6*TAU;leaves.push({x:v.x+Math.cos(a)*.27,y:base+.23,z:v.z+Math.sin(a)*.27,sx:.46,sy:.075,sz:.14,ry:-a,rz:.3,color:night?"#698cb2":"#539469"});
      }
    }
  }
  if(grass.length)r.instance(new THREE.ConeGeometry(1,1,3),material("#ffffff",{roughness:1}),grass).castShadow=false;
  if(petals.length)r.instance(new THREE.SphereGeometry(1,6,4),material("#ffffff",{roughness:.75}),petals).castShadow=false;
  if(leaves.length)r.instance(new THREE.SphereGeometry(1,8,5),material("#ffffff",{roughness:.8}),leaves);
  if(crystals.length)r.instance(new THREE.ConeGeometry(1,1,5),material("#ffffff",{metalness:.25,roughness:.18,emissive:"#438ca5",emissiveIntensity:.15}),crystals);
  if(cliffs.length)r.instance(new THREE.DodecahedronGeometry(1),material("#4e3d4a",{map:surfaceTexture("stone"),roughness:.93}),cliffs);
  // Layered rock outcrops frame the route without entering the drivable corridor.
  const stone=material(frost?"#91b1c4":lava?"#514250":coast?"#d2c0a0":"#879994",{map:surfaceTexture("stone",2,3),bumpScale:.06});stone.bumpMap=stone.map;
  const outcrops=[];
  for(let i=0;i<40;i++){
    const p=track.at(track.length*i/40,(i%2?1:-1)*(track.halfWidth+420));
    const road=track.nearest(p.x,p.y);if(nearFork(track,road)||road.distance<track.halfWidth+250)continue;
    const v=world(p),base=groundHeight(p);if(coast&&base<-.1)continue;
    for(let n=0;n<3;n++)outcrops.push({x:v.x+n*.8,y:base+1.1+n*.12,z:v.z,sx:2.1-n*.3,sy:2.8+n*.3,sz:2.5,ry:i*.8});
    if(frost)caps.push({x:v.x+.7,y:base+3.1,z:v.z,sx:2.8,sy:.5,sz:2.7,ry:i*.8});
  }
  r.instance(new THREE.DodecahedronGeometry(1,0),stone,outcrops);
  if(caps.length)r.instance(new THREE.SphereGeometry(1,12,8),material("#f3faff",{roughness:.65}),caps);
  // Streetlights give the neon course a stronger racing silhouette.
  if(night){
    const poles=[],arms=[],lights=[];
    for(let i=0;i<44;i++){
      if(nearTunnel(track,track.length*i/44,30)||track.inFork(track.length*i/44,i%2?1:-1,85))continue;
      const p=track.at(track.length*i/44,(i%2?1:-1)*(track.halfWidth+83)),v=world(p);
      poles.push({x:v.x,y:v.y+2.6,z:v.z,sy:5.2});
      const across=new THREE.Vector3(-Math.sin(p.heading),0,Math.cos(p.heading)).multiplyScalar(i%2?-1:1);
      arms.push({x:v.x+across.x*.55,y:v.y+5.15,z:v.z+across.z*.55,ry:yaw(p.heading)});
      lights.push({x:v.x+across.x*1.08,y:v.y+5.12,z:v.z+across.z*1.08,ry:yaw(p.heading)});
    }
    r.instance(new THREE.CylinderGeometry(.07,.12,1,6),material("#42526f",{metalness:.7,roughness:.3}),poles);
    r.instance(new THREE.BoxGeometry(1.3,.1,.13),material("#536681",{metalness:.6}),arms);
    r.instance(new THREE.BoxGeometry(.5,.075,.8),new THREE.MeshBasicMaterial({color:"#b2f4ff"}),lights).castShadow=false;
  }
}
function createBridge(r,track){
  const deck=[],supports=[],rails=[],[start,end]=track.bridge,night=track.theme==="night";
  for(let s=start*track.length;s<end*track.length;s+=80){
    const p=track.at(s),v=world(p),width=(track.widthAt(s)+68)*2*SCALE;
    deck.push({x:v.x,y:v.y-.23,z:v.z,rx:-Math.atan(p.slope),ry:yaw(p.heading),sx:width});
    if(Math.floor((s-start*track.length)/80)%3===0)for(const side of [-1,1]){
      const q=track.at(s,side*(track.widthAt(s)+48)),w=world(q),height=w.y+1;
      supports.push({x:w.x,y:height/2-1,z:w.z,sy:height});
    }
    for(const side of [-1,1]){
      const q=track.at(s,side*(track.widthAt(s)+72)),w=world(q,1.2);
      rails.push({x:w.x,y:w.y,z:w.z,rx:-Math.atan(p.slope),ry:yaw(p.heading)});
    }
  }
  r.instance(new THREE.BoxGeometry(1,.38,2.63),material(night?"#344663":"#c3ac8a"),deck);
  r.instance(new THREE.CylinderGeometry(.35,.6,1,8),material(night?"#516582":"#d3c6a7"),supports);
  r.instance(new THREE.BoxGeometry(.14,.14,2.67),material(track.palette.accent,{emissive:night?"#c168ee":"#000000",emissiveIntensity:.8}),rails);
}
// Sweep beams through the same cross sections as the road. Chords between
// pylons would cut across the racing line on the tighter bends.
function beam(r,group,mat,a,b,width,depth=width){
  const axis=b.clone().sub(a),mid=a.clone().lerp(b,.5);
  const piece=r.box(group,mat,mid.x,mid.y,mid.z,width,axis.length()+.016,depth);
  piece.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
}

function createSuspension(r,track){
  const {theme,length,bridge:[from,to]}=track,parts=new THREE.Group();
  const colors={garden:"#ee7252",coast:"#f04d32",night:"#4759ab",volcano:"#643948",frost:"#6fbeec",jungle:"#764730"};
  const pillar=material(colors[theme]),trim=material(theme==="jungle"?"#d3a565":track.palette.edge);
  const cable=material(theme==="jungle"?"#805133":"#293951");
  const lamp=new THREE.MeshBasicMaterial({color:theme==="night"?"#69faff":theme==="volcano"?"#ff8b38":"#fff2ad"});
  const s=i=>length*(from+(to-from)*i/32),span=i=>track.widthAt(s(i))+79;
  const point=(i,side,h)=>world(track.at(s(i),side*span(i)),h);
  const towerHeight=theme==="jungle"?8:10;
  for(const side of [-1,1]){
    let prev;
    for(let i=0;i<=32;i++){
      const u=Math.min(1,Math.abs(i-16)/10);
      const h=i<6||i>26?1.3+(towerHeight-1.3)*Math.min(i,32-i)/6:2.6+(towerHeight-2.6)*u*u;
      const top=point(i,side,h);
      if(prev)beam(r,parts,theme==="night"?lamp:cable,prev,top,.16);
      if(i%2===0)beam(r,parts,trim,point(i,side,.35),top,.073);
      if(i>0)beam(r,parts,lamp,point(i-1,side,1.3),point(i,side,1.3),.10);
      prev=top;
    }
  }
  for(const i of [6,26]){
    const p=track.at(s(i)),g=new THREE.Group(),w=span(i)*SCALE;
    g.position.copy(world(p));g.rotation.y=yaw(p.heading);parts.add(g);
    for(const side of [-1,1]){
      const x=w*side;
      r.box(g,pillar,x,towerHeight/2-1,0,.84,towerHeight+3,1.14);
      for(const h of [1.1,towerHeight-3,towerHeight-.4,towerHeight+.5])r.box(g,trim,x,h,0,1.04,.23,1.36);
      r.box(g,lamp,x,towerHeight+1.12,0,.57,.34,.62);
      if(theme==="garden"||theme==="frost"){
        r.mesh(new THREE.ConeGeometry(1.05,2.4,6),pillar,g,x,towerHeight+2.35,0);
      }
      beam(r,g,pillar,new THREE.Vector3(x,4.7,0),new THREE.Vector3(x*.57,7,0),.46,.65);
    }
    r.box(g,pillar,0,7,0,w*2,.68,.86);
    r.box(g,lamp,0,6.6,0,w*2,.11,.5);
    for(let n=-3;n<=3;n++)r.box(g,trim,n*1.35,7.99,0,.18,2.16,.33).rotation.z=n%2?.63:-.63;
    r.box(g,pillar,0,8.9,0,w*2,.35,.64);
  }
  r.scene.add(r.bake(parts));
}

function createTunnel(r,track){
  const {theme,length,tunnel:[start,end]}=track;
  const [stone,rim,glow,secondary]={
    garden:["#1a5148","#508554","#ffd449","#ffa6bf"],
    coast:["#20465c","#397895","#76fffa","#fef2be"],
    night:["#151337","#31265b","#66edff","#df70ff"],
    volcano:["#352235","#693743","#ff6024","#ffcc53"],
    frost:["#3364a4","#94cffa","#a8ffff","#f2faff"],
    jungle:["#24382f","#627353","#ffb33a","#c4ff7c"]
  }[theme];
  const parts=new THREE.Group(),lining=material(rim),wall=material(stone,{side:THREE.DoubleSide});
  const light=new THREE.MeshBasicMaterial({color:glow}),second=new THREE.MeshBasicMaterial({color:secondary});
  const petal=theme==="garden"?material("#ffa6bf",{emissive:"#ce3565",emissiveIntensity:.35}):null;
  const segments=56,arches=12,radius=i=>(track.widthAt(section(i))+89)*SCALE;
  const section=i=>length*(start+(end-start)*i/segments);
  const vertex=(i,j,inset=0)=>{
    const a=THREE.MathUtils.clamp(j,0,arches)*Math.PI/arches;
    const h=j<0||j>arches?-.34:2.7+Math.sin(a)*(5.6-inset);
    return world(track.at(section(i),Math.cos(a)*(radius(i)-inset)/SCALE),h);
  };
  const pos=[];
  for(let i=0;i<segments;i++)for(let j=-1;j<=arches;j++){
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1);
    for(const v of [a,b,c,c,b,d])pos.push(v.x,v.y,v.z);
    if([0,3,9,12].includes(j))beam(r,parts,(j===3||j===9)?second:light,vertex(i,j,.22),vertex(i+1,j,.22),.11);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  const roof=r.mesh(geo,wall,r.scene);roof.castShadow=false;
  for(let i=0;i<=segments;i+=4){
    const portal=i===0||i===segments,lit=i%8?second:light;
    for(let j=-1;j<=arches;j++){
      beam(r,parts,lining,vertex(i,j),vertex(i,j+1),portal?.94:.34);
      if(portal||i%8===0)beam(r,parts,lit,vertex(i,j,portal?.58:.25),vertex(i,j+1,portal?.58:.25),portal?.19:.09);
    }
    const p=track.at(section(i)),g=new THREE.Group();
    g.position.copy(world(p));g.rotation.y=yaw(p.heading);parts.add(g);
    for(const side of [-1,1]){
      const x=side*(radius(i)-.28);
      r.box(g,lining,x,1.53,0,.54,3.2,.7);
      r.box(g,lit,x,2.04,0,.64,.59,.78);
      if(theme==="garden"){
        if(i%8)continue;
        for(let n=0;n<6;n++){
          const a=n*Math.PI/3;
          r.mesh(new THREE.IcosahedronGeometry(.41,1),petal,g,x*.72+.63*Math.cos(a),5+.63*Math.sin(a),0);
        }
        r.mesh(new THREE.IcosahedronGeometry(.45,1),light,g,x*.72,5,-.05);
      }else if(theme==="frost"||theme==="volcano"){
        for(let n=0;n<3;n++){
          const h=1+((i+n*3)%7)*.29;
          const spike=r.mesh(new THREE.ConeGeometry(.56,h,5),n===1?lit:lining,g,x*(.5+n*.12),7.42-h*.46-n*.36,0);
          spike.rotation.z=Math.PI+side*.17;
        }
      }else if(theme==="jungle"){
        for(let n=0;n<3;n++)r.box(g,lining,x,3.28+n*.8,0,1.2+n*.53,.77,1.34);
        r.box(g,lit,x,3.96,-.685,.51,.51,.12).rotation.z=Math.PI/4;
        if(side===1)r.box(g,lining,0,6.93,0,11,.48,1);
      }else{
        const shape=theme==="night"?new THREE.OctahedronGeometry(.55):new THREE.TorusGeometry(.61,.13,6,16);
        r.mesh(shape,lit,g,x*.81,4.7,0);
      }
    }
  }
  // Keep the roof from blacking out the course; the lamps stay legible on mobile.
  const shell=r.bake(parts);shell.children.forEach(m=>m.castShadow=false);r.scene.add(shell);
}
function createLandmarks(r,track,groundHeight,random){
  const coast=track.theme==="coast",night=track.theme==="night",parts=new THREE.Group();
  const stone=material(night?"#425575":"#ece3cb"),paint=material(track.palette.accent),dark=material("#30465b"),wood=material("#ac7f5c"),gold=material("#f7cf6a",{metalness:.45,roughness:.3});
  const place=(g,s,offset)=>{
    const p=track.at(s*track.length,offset),v=world(p);v.y=Math.max(coast?-.05:0,groundHeight(p));
    g.position.copy(v);g.rotation.y=yaw(p.heading);parts.add(g);return g;
  };
  // A filled grandstand gives the start straight scale and a recognizable home.
  for(const side of [-1,1]){
    const stand=new THREE.Group();
    for(let row=0;row<5;row++)r.box(stand,row%2?paint:dark,0,.35+row*.38,row*.62,14,.4,.68);
    for(const x of [-7,0,7])r.box(stand,stone,x,2.15,1.4,.13,4.3,.16);
    r.box(stand,paint,0,4.25,1.4,15,.16,4.7);
    const sign=r.sign("WUTBORG RACING CLUB",track.palette.accent,"#ffffff",12,.65);sign.position.set(0,4.03,-1);stand.add(sign);
    const audienceMat=material("#ffffff");
    for(let row=0;row<5;row++)for(let seat=0;seat<24;seat++){
      const spectator=r.mesh(new THREE.SphereGeometry(.12,6,5),audienceMat,stand,(seat-11.5)*.55,.83+row*.38,row*.62);
      // Per-mesh colours are baked with a vertex attribute to keep this a single batch.
      const col=new THREE.Color(["#ffe8a4","#ee799a","#65d4cf","#a492df"][Math.floor(random()*4)]);
      const arr=new Float32Array(spectator.geometry.attributes.position.count*3);
      for(let i=0;i<arr.length;i+=3){arr[i]=col.r;arr[i+1]=col.g;arr[i+2]=col.b;}
      spectator.geometry.setAttribute("color",new THREE.BufferAttribute(arr,3));audienceMat.vertexColors=true;
    }
    place(stand,.012,side*(track.halfWidth+190));stand.rotation.y+=side*Math.PI/2;
  }
  if(["volcano","frost","jungle"].includes(track.theme)){createWildLandmarks(r,track,place,parts);r.scene.add(r.bake(parts));return;}
  const landmark=new THREE.Group();
  if(coast){
    const island=r.mesh(new THREE.SphereGeometry(4,18,12),stone,landmark,0,-.65,0);island.scale.y=.28;
    r.mesh(new THREE.CylinderGeometry(1.0,1.75,10,20),stone,landmark,0,5,0);
    for(const y of [2,5,8])r.mesh(new THREE.CylinderGeometry(1.8-y*.075,1.82-y*.075,.8,20),paint,landmark,0,y,0);
    r.mesh(new THREE.CylinderGeometry(1.9,1.9,.22,24),dark,landmark,0,10,0);
    r.mesh(new THREE.CylinderGeometry(.9,.9,1.4,12),material("#ffeba5",{emissive:"#ffbd4f",emissiveIntensity:1}),landmark,0,10.8,0);
    r.mesh(new THREE.ConeGeometry(1.6,1.2,20),paint,landmark,0,12,0);
    r.box(landmark,wood,3,.8,0,3,1.6,2.4);const roof=r.mesh(new THREE.ConeGeometry(2.5,1.4,4),paint,landmark,3,2,0);roof.rotation.y=Math.PI/4;
    place(landmark,track.landmark,track.halfWidth+310);
    createHarbour(r,track);
    for(let i=0;i<22;i++){
      const umbrella=new THREE.Group(),canopy=material(i%2?"#ff927e":"#f9e5ae");
      r.mesh(new THREE.CylinderGeometry(.035,.035,1.9,6),wood,umbrella,0,.95,0);
      r.mesh(new THREE.ConeGeometry(1.1,.5,12),canopy,umbrella,0,2,0);
      place(umbrella,.59+i*.009,track.halfWidth+145+(i%3)*45);
    }
    for(let i=0;i<6;i++){
      const p=track.at((.44+i*.017)*track.length,-(track.halfWidth+650)),boat=new THREE.Group();
      const hull=r.mesh(new THREE.SphereGeometry(1,12,8),paint,boat);hull.scale.set(.6,.3,1.5);
      r.mesh(new THREE.CylinderGeometry(.025,.025,2.5,6),stone,boat,0,1.1,0);
      const sail=r.mesh(new THREE.ConeGeometry(.95,1.9,3),stone,boat,0,1.3,0);sail.scale.z=.025;
      boat.position.copy(world({...p,elevation:0},-.04));boat.rotation.y=i*.7;parts.add(boat);
    }
  }else if(!night){
    r.box(landmark,stone,0,2.4,0,6,4.8,4.3);
    r.box(landmark,dark,0,1,2.16,1.3,2,.03);
    for(const x of [-3.2,3.2])for(const z of [-2.3,2.3]){
      r.mesh(new THREE.CylinderGeometry(.86,1,6,16),stone,landmark,x,3,z);
      r.mesh(new THREE.ConeGeometry(1.25,2.2,16),paint,landmark,x,7.1,z);
      r.mesh(new THREE.SphereGeometry(.15,8,6),gold,landmark,x,8.27,z);
    }
    for(let x=-2.5;x<=2.5;x++)r.box(landmark,stone,x,5.1,2,.48,.6,.5);
    place(landmark,track.landmark,track.halfWidth+310);
    for(let i=0;i<5;i++){
      const mill=new THREE.Group();r.mesh(new THREE.CylinderGeometry(.6,1.1,4.8,12),stone,mill,0,2.4,0);
      r.mesh(new THREE.ConeGeometry(1.25,1.6,12),paint,mill,0,5.4,0);
      const blades=new THREE.Group();
      for(let j=0;j<4;j++){const blade=r.box(blades,wood,0,1.05,0,.24,2.5,.10);blade.rotation.z=j*Math.PI/2;blade.position.set(-Math.sin(j*Math.PI/2)*1.05,Math.cos(j*Math.PI/2)*1.05,0);}
      blades.position.set(0,4,1.03);mill.add(blades);place(mill,.19+i*.014,-(track.halfWidth+250));
      // Moving blades remain separate from the static geometry batches.
      mill.updateMatrixWorld(true);blades.removeFromParent();blades.position.applyMatrix4(mill.matrixWorld);blades.rotation.y=mill.rotation.y;r.scene.add(blades);r.rotors.push(blades);
    }
  }else{
    r.mesh(new THREE.CylinderGeometry(2.5,3,5,12),stone,landmark,0,2.5,0);
    r.mesh(new THREE.SphereGeometry(2.9,24,12,0,TAU,0,Math.PI/2),material("#8c85bd",{metalness:.45,roughness:.25}),landmark,0,5,0);
    const telescope=r.mesh(new THREE.CylinderGeometry(.5,.65,4,12),dark,landmark,0,7,0);telescope.rotation.x=.8;
    const ring=r.mesh(new THREE.TorusGeometry(3.4,.11,8,40),new THREE.MeshBasicMaterial({color:"#adf9ff"}),landmark,0,4.8,0);ring.rotation.x=Math.PI/2;
    place(landmark,track.landmark,-(track.halfWidth+260));
    const towers=[],windows=[];
    for(let i=0;i<100;i++){
      const p=track.at(random()*track.length,(i%2?1:-1)*(track.halfWidth+270+random()*600)),road=track.nearest(p.x,p.y);
      if(nearFork(track,road)||road.distance<track.halfWidth+240)continue;
      const v=world(p),base=groundHeight(p),h=5+random()*15,w=2+random()*2;
      towers.push({x:v.x,y:base+h/2,z:v.z,sx:w,sy:h,sz:w,color:i%2?"#304566":"#415272"});
      for(let y=1;y<h;y+=.9)for(const side of [-1,1])windows.push({x:v.x+side*(w/2+.012),y:base+y,z:v.z,sx:.018,sy:.16,sz:w*.68,color:i%3?"#91ccef":"#d798ef"});
    }
    r.instance(new THREE.BoxGeometry(1,1,1),material("#ffffff",{metalness:.2}),towers);
    const wm=r.instance(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:"#ffffff"}),windows);wm.castShadow=false;
  }
  r.scene.add(r.bake(parts));
  // Balloons mark upcoming districts, visible over the trees from the road.
  const ropes=material("#50383f"),basket=material("#dd8141");
  for(let i=0;i<8;i++){
    const p=track.at([.063,.104,.262,.376,.487,.646,.773,.945][i]*track.length,(i%2?1:-1)*(track.halfWidth+260));
    const g=new THREE.Group(),envelope=new THREE.SphereGeometry(3.1,32,18);
    const colors=[];
    const paint=new THREE.Color(["#ff423b","#f6a018","#7560ff","#05c5ad"][i%4]),stripe=new THREE.Color("#fff6d8");
    // Taper the lower half and add a scalloped silhouette along the seams.
    const panels=envelope.toNonIndexed(),v=panels.attributes.position;
    for(let j=0;j<v.count;j++){
      const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
      const radius=(1-.48*Math.max(0,-y/3.1)**1.4)*(.975-.025*Math.cos(Math.atan2(z,x)*16));
      v.setXYZ(j,x*radius,y*1.19,z*radius);
      const uv=panels.attributes.uv,base=j-j%3;
      const col=Math.floor((uv.getX(base)+uv.getX(base+1)+uv.getX(base+2))*16/3)%2?stripe:paint;
      colors.push(col.r,col.g,col.b);
    }
    panels.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    r.mesh(panels,material("#ffffff",{vertexColors:true}),g,0,4.52,0);
    r.mesh(new THREE.CylinderGeometry(.56,.44,.67,8),basket,g);
    for(const x of [-.4,.4])for(const z of [-.31,.31])r.mesh(new THREE.CylinderGeometry(.027,.027,1.25,4),ropes,g,x,.83,z);
    const balloon=r.bake(g);
    balloon.position.copy(world(p,9+i%3*3));r.scene.add(balloon);r.balloons.push({group:balloon,y:balloon.position.y});
  }
}

function createWildLandmarks(r,track,place,parts){
  const lava=track.theme==="volcano",snow=track.theme==="frost";
  const stone=material(lava?"#473748":snow?"#d4e9f4":"#8b9472"),glow=material(lava?"#ffad45":snow?"#b4edff":"#ffd17c",{emissive:lava?"#fc5122":snow?"#62c9ef":"#5c7c49",emissiveIntensity:lava?1.6:.35,metalness:snow?.35:0,roughness:snow?.15:.8});
  for(let i=0;i<12;i++){
    const fraction=.04+i*.077;
    if(nearTunnel(track,fraction*track.length,215)||track.inFork(fraction*track.length,i%2?1:-1,260))continue;
    const g=new THREE.Group();
    if(lava){
      r.mesh(new THREE.CylinderGeometry(1.7,7,10,11),stone,g,0,4.5,0);
      const pool=r.mesh(new THREE.CircleGeometry(1.6,24),glow,g,0,9.52,0);pool.rotation.x=-Math.PI/2;
      for(let n=0;n<5;n++){const crack=r.box(g,glow,Math.sin(n*2)*2,6-n,.6+n*.5,.2,2,.2);crack.rotation.z=n*.7;}
    }else if(snow){
      for(let n=0;n<5;n++){const crystal=r.mesh(new THREE.ConeGeometry(.65,4+n%3,5),n%2?stone:glow,g,(n-2)*.9,2+n%3*.4,Math.sin(n)*.7);crystal.rotation.z=(n-2)*.12;}
    }else{
      for(let n=0;n<5;n++)r.box(g,stone,0,n*.65,0,6-n,.65,6-n);
      for(const x of [-1.3,1.3])r.box(g,stone,x,4,0,.65,2,.7);
      r.box(g,stone,0,5.1,0,3.6,.65,1);r.box(g,glow,0,3.7,.45,.6,.8,.05);
    }
    place(g,fraction,(i%2?1:-1)*(track.halfWidth+185));
  }
  const main=new THREE.Group();
  if(lava){r.mesh(new THREE.CylinderGeometry(5,23,26,18),stone,main,0,12,0);const pool=r.mesh(new THREE.CircleGeometry(5,32),glow,main,0,25.05,0);pool.rotation.x=-Math.PI/2;}
  else if(snow){for(let i=0;i<6;i++){const peak=r.mesh(new THREE.ConeGeometry(7,18+i%3*4,5),i%2?glow:stone,main,(i-2.5)*6,9,Math.sin(i)*5);peak.rotation.z=(i-2.5)*.07;}}
  else{for(let i=0;i<7;i++)r.box(main,stone,0,i*1.2,0,19-i*2,1.2,19-i*2);r.box(main,glow,0,9,3,2,2,.1);}
  place(main,track.landmark,-(track.halfWidth+650));
}

const cityStreet=f=>f<.185||f>.805||(f>.266&&f<.425);

// Use the physical road width for the painted edge. The paving beyond it
// is still the slower runoff area, including the entrance to the shortcut.
export function createBoulevard(r,track){
  const w=track.halfWidth,canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d"),random=rng(54);
  const surface=ctx.createImageData(512,512);
  for(let x=0;x<512;x++){
    const u=x/512,edge=Math.abs(2*u-1);
    const rubber=8*Math.cos(u*8*TAU)+4*Math.cos(u*4*TAU);
    const shade=91-22*edge**8-rubber*.55+random()*3;
    for(let y=0;y<512;y++){
      const n=shade+(random()+random()-1)*28,i=(y*512+x)*4;
      surface.data[i]=n;surface.data[i+1]=n+10;surface.data[i+2]=n+26;surface.data[i+3]=255;
    }
  }
  ctx.putImageData(surface,0,0);
  ctx.fillStyle="#f6fbff";ctx.fillRect(250,123,12,231);
  for(const x of [6,500])ctx.fillRect(x,0,6,512);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.wrapT=THREE.RepeatWrapping;
  map.repeat.y=Math.round(track.length/158)*110/track.length;map.anisotropy=8;
  r.ribbon(track,-w,w,.048,material("#ffffff",{map,roughness:.86}));
  const curb=material("#ffffff",{vertexColors:true}),paving=material("#8896a3",{map:surfaceTexture("stone",3,1)});
  for(const side of [-1,1]){
    const strip=(a,b,h,mat,alternate=false)=>r.ribbon(track,side>0?a:-b,side>0?b:-a,h,mat,alternate);
    strip(w,w+13,.05,curb,true);
    strip(w+13,w+70,.032,paving);
  }
  // Sample both sides separately so the rails join even on banked bends.
  const posts=[],rails=[],gold=[],bases=[];
  for(const side of [-1,1]){
    const steps=Math.ceil(track.length/39),at=i=>world(track.at(i*track.length/steps,side*(track.widthAt(i*track.length/steps)+68)));
    for(let i=0;i<steps;i++){
      if(track.inFork((i+.5)*track.length/steps,side,20))continue;
      const a=at(i),b=at(i+1),mid=a.clone().lerp(b,.5),d=b.sub(a);
      const span={x:mid.x,z:mid.z,ry:Math.atan2(d.x,d.z),rx:-Math.atan2(d.y,Math.hypot(d.x,d.z)),sz:d.length()+.018};
      bases.push({...span,y:mid.y+.12});
      rails.push({...span,y:mid.y+.95});
      for(const lift of [.42,.65])gold.push({...span,y:mid.y+lift});
      if(i%2===0)posts.push({x:a.x,y:a.y+.51,z:a.z,ry:span.ry});
    }
  }
  r.instance(new THREE.BoxGeometry(.4,.31,1),material("#d7dde0"),bases);
  r.instance(new THREE.BoxGeometry(.15,.16,1),material("#0655bb"),rails);
  r.instance(new THREE.BoxGeometry(.10,.09,1),material("#ffb900"),gold);
  r.instance(new THREE.BoxGeometry(.14,.94,.13),material("#154683"),posts);
}

// One repeating storey per material. A window is drawn only once regardless
// of the number of storeys or the number of buildings sharing that finish.
function harbourFacade(color,tower){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext("2d");
  const rect=(fill,...args)=>{ctx.fillStyle=fill;ctx.fillRect(...args);};
  rect(color,0,0,512,128);
  const shade=ctx.createLinearGradient(0,0,0,45);
  shade.addColorStop(0,"#1c274c77");shade.addColorStop(1,"#112d4400");
  rect(shade,0,0,512,45);
  const size=tower?64:128;
  for(let x=0;x<512;x+=size){
    const w=tower?61:84,h=tower?113:81,l=x+(size-w)/2,y=tower?4:23;
    rect("#52343a66",l-5,y-3,w+12,h+15);rect("#fff7db",l-5,y-5,w+10,h+10);
    const glass=ctx.createLinearGradient(l,y,l+w/2,y+h);
    glass.addColorStop(0,tower?"#8ae5ff":"#163550");glass.addColorStop(.51,tower?"#2b8abf":"#245070");
    glass.addColorStop(.52,tower?"#166599":"#497b94");glass.addColorStop(1,tower?"#06457f":"#143a60");
    rect(glass,l,y,w,h);rect("#d3f6ff33",l+2,y,9,h);
    if(!tower){
      rect("#fff4d8",l+w/2-2,y,4,h);rect("#fff4d8",l,y+21,w,4);
      rect("#fffdf2",l-9,y+h+4,w+18,5);
    }
  }
  rect("#fffaf2",0,121,512,7);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
  return material("#ffffff",{map,roughness:tower?.22:.8,metalness:tower?.18:0});
}

function createHarbour(r,track){
  const block=new THREE.Group(),ivory=material("#fff5d8"),ink=material("#17314d");
  const coral=material("#fb4931"),blue=material("#008da8"),yellow=material("#ffc321");
  const foliage=material("#5bb733"),jade=material("#168255"),glass=material("#155579",{roughness:.13,metalness:.37,envMapIntensity:1.55}),wood=material("#714036");
  const paints=[coral,blue,yellow],walls=["#fa976f","#ffd177","#7adad7","#fff4da","#ea6962","#1069ab"].map((c,i)=>harbourFacade(c,i===5));
  // Setbacks are measured from the edge of the driveable asphalt.
  const place=(fraction,side,setback)=>{
    const g=new THREE.Group(),p=track.at(fraction*track.length,side*(track.widthAt(fraction*track.length)+setback/SCALE));
    g.position.copy(world(p));g.rotation.y=yaw(p.heading)+side*Math.PI/2;block.add(g);
    return g;
  };
  function building(f,side,setback,width,floors,style){
    const tower=style===5,depth=tower?width*.72:5.4,step=tower?1.5:1.88;
    const g=place(f,side,setback),h=step*floors,front=depth/2,paint=paints[style%3];
    // Carry the foundation down to the sea bed along the sloping quay.
    r.box(g,ink,0,-g.position.y/2-.2,0,width,g.position.y+4.4,depth);
    r.box(g,glass,0,1,front,width,1.9,.05);
    r.box(g,ivory,0,.03,front,width+.14,.26,2.9);
    for(let x=-3;x<=3;x++)r.box(g,ivory,x*width/6,1,front,.12,2,.19);
    if(tower){
      r.box(g,ink,0,-1.12,0,width+2.6,2.36,depth+2.6);
      r.box(g,ivory,0,.13,0,width+2.8,.26,depth+2.8);
      for(const sign of [-1,1]){
        r.box(g,jade,0,.45,sign*(front+.94),width+2,.5,.5);
        r.box(g,foliage,sign*(width/2+.92),.46,0,.48,.54,depth+1.6);
      }
    }
    const body=new THREE.BoxGeometry(width,h,depth),uv=body.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*floors);
    r.mesh(body,walls[style],g,0,2+h/2,0);
    for(let j=0;j<=floors;j+=tower?3:2){
      r.box(g,ivory,0,2+j*step,0,width+.36,.15,depth+.36);
    }
    r.box(g,ivory,0,h+2.1,0,width+.38,.25,depth+.4);
    r.box(g,ink,0,h+2.36,0,width*.96,.28,depth*.96);
    r.box(g,ivory,-width*.17,h+2.72,0,width*.43,.78,depth*.51);
    if(tower){
      for(const x of [-1,1])r.box(g,ivory,x*(width/2-.15),2+h/2,front,.24,h,.21);
      r.box(g,ink,0,h+3.9,0,.09,3.8,.09);
    }else{
      for(const sign of [-1,1]){
        const x=sign*width*.38;
        r.box(g,wood,x,.32,front+1.09,1.26,.49,.5);
        r.box(g,jade,x,.65,front+1.09,1.38,.35,.55);
        for(let i=-1;i<=1;i++)r.mesh(new THREE.IcosahedronGeometry(.15,0),sign>0?yellow:coral,g,x+i*.39,.86,front+1.09);
      }
      for(let j=0;j<13;j++){
        const awning=j%2?ivory:paint,x=(j-6)*width/13;
        r.box(g,awning,x,1.94,front+.45,width/13,.12,1.14).rotation.x=.31;
        r.box(g,awning,x,1.69,front+.97,width/13,.19,.085);
      }
      for(let j=1;j<floors;j+=2){
        r.box(g,ivory,0,2+j*step,front+.29,width*.88,.12,.8);
        r.box(g,paint,0,2.52+j*step,front+.64,width*.88,.075,.09);
        for(let k=-4;k<=4;k++)r.box(g,ink,k*.106*width,2.28+j*step,front+.64,.045,.53,.05);
      }
    }
  }
  // Outbound shopping street, a second tier of hotels, then the old port.
  for(const side of [-1,1]){
    for(let i=0;i<(side<0?9:1);i++){
      building(.052+i*.0156,side,7.4,side<0?8.35:7.7,[3,4,3,2,4,3,5,3,4][i],(i+(side>0?2:0))%5);
    }
  }
  for(const [f,d,w,n] of [[.06,-20,14,9],[.094,-17,12,14],[.145,-21,17,8],[.185,-15,12,15],[.21,-21,15,8],[.045,20,13,9],[.908,-18,14,12],[.946,-16,12,7],[.98,-17,11,10]]){
    building(f,Math.sign(d),Math.abs(d),w,n,5);
  }
  for(const i of [2,5,6,7,8])building(.81+i*.019,-1,8.2,6.6,2+i%3,(i*3)%5);
  for(let i=0;i<3;i++)building(.282+i*.019,-1,8.1,6,2+i%2,(i+2)%5);
  addPierWheel(r,place(.114,1,13),{ivory,coral,blue,yellow,ink});
  // Raised quays continue below the waterline on the inland bends.
  const quay=(f,side,w)=>{
    if(track.inFork(f*track.length,side,100))return;
    const g=place(f,side,6.85);
    r.box(g,ink,0,-3.56,0,w,7,7.8);
    r.box(g,ivory,0,.025,0,w,.17,7.9);
    r.box(g,jade,0,.4,2.38,w,.6,1.1);
    r.box(g,foliage,0,.7,2.38,w,.18,1.07);
    r.mesh(new THREE.CylinderGeometry(.115,.23,2.7,7),wood,g,0,1.4,1.45);
    for(let n=-1;n<=1;n++){
      const crown=r.mesh(new THREE.SphereGeometry(1,9,7),n===0?foliage:jade,g,n*.83,2.88+(n===0?.85:0),1.45+n*.24);
      crown.scale.set(1.13,1.22,1.04);
    }
  };
  for(let i=0;i<11;i++)quay(.069+i*.0105,1,5.92);
  for(const f of [.817,.838,.887,.905,.94,.967,.99,.033,.29,.327,.371])quay(f,1,5.2);
  const lamps=new THREE.MeshBasicMaterial({color:"#ffffda"});
  for(let i=0;i<40;i++){
    const f=i/40;
    if(!cityStreet(f))continue;
    for(const side of [-1,1]){
      if(track.inFork(f*track.length,side,80))continue;
      const g=place(f,side,2.58);
      r.mesh(new THREE.CylinderGeometry(.065,.115,5.25,8),ink,g,0,2.4,0);
      r.mesh(new THREE.CylinderGeometry(.15,.2,.9,8),ink,g,0,.38,0);
      r.box(g,ink,0,5.13,.77,.1,.11,1.72).rotation.x=-.19;
      r.box(g,ink,0,5.23,1.73,.41,.13,.86);
      r.box(g,lamps,0,5.15,1.73,.32,.05,.79);
      if(i%2){
        const flag=paints[i%3];
        r.box(g,ink,0,4.59,-.57,.1,.09,1.36);
        r.box(g,flag,0,3.52,-.65,.046,2.1,.94);
        for(const y of [2.85,3.21,3.57])r.box(g,ivory,0,y,-.65,.06,.15,.96).rotation.x=.36;
      }
    }
  }
  r.scene.add(r.bake(block));
}

// A fixed pier and axle carry a rotating rim. Only the suspension points
// move around the axle, so the gondolas stay upright as the wheel turns.
function addPierWheel(r,pier,{ivory,coral,blue,yellow,ink}){
  pier.rotation.y=-1.05;
  r.box(pier,ink,0,-1.37,0,17,3.2,6);
  r.box(pier,ivory,0,.28,0,17.4,.32,6.3);
  const hub=new THREE.Vector3(0,8.9,0);
  for(const sign of [-1,1]){
    for(const x of [-4,4])beam(r,pier,coral,new THREE.Vector3(x,.3,sign*2.35),new THREE.Vector3(0,hub.y,sign*1.1),.42);
    r.mesh(new THREE.CylinderGeometry(1.12,1.12,.51,20),yellow,pier,0,hub.y,sign*1.18).rotation.x=Math.PI/2;
  }
  const stand=new THREE.Group(),rim=new THREE.Group(),radius=6.9;
  stand.position.copy(pier.localToWorld(hub));stand.rotation.y=pier.rotation.y;
  for(const z of [-.65,.65]){
    r.mesh(new THREE.TorusGeometry(radius,.13,6,56),coral,rim,0,0,z);
    r.mesh(new THREE.TorusGeometry(radius-.75,.065,5,56),ivory,rim,0,0,z);
  }
  const anchors=[];
  for(let i=0;i<16;i++){
    const a=TAU*i/16,x=Math.cos(a)*radius,y=Math.sin(a)*radius;
    for(const z of [-.65,.65])beam(r,rim,ivory,new THREE.Vector3(0,0,z),new THREE.Vector3(x,y,z),.075);
    r.box(rim,blue,x,y,0,.16,.16,1.6);
    anchors.push(new THREE.Vector3(x,y,0));
  }
  // Draw all sixteen upright cabins in three batches.
  const cabin=new THREE.Group(),body=material("#ffffff");
  r.box(cabin,ink,0,-.8,0,1.16,.94,1.01);
  r.box(cabin,body,0,-1.13,0,1.32,.56,1.13);
  r.box(cabin,body,0,-.26,0,1.38,.23,1.23);
  for(const dx of [-.56,0,.56])r.box(cabin,ivory,dx,-.59,0,.075,.59,1.06);
  const cabins=r.bake(cabin).children.map(part=>{
    const mesh=r.instance(part.geometry,part.material,anchors);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if(part.material===body){
      const paints=[blue,yellow,coral,ivory];
      anchors.forEach((v,i)=>mesh.setColorAt(i,paints[i%4].color));
    }
    return mesh;
  });
  const wheel=r.bake(rim),transform=new THREE.Matrix4();
  stand.add(wheel,...cabins);r.scene.add(stand);
  r.pierWheel=angle=>{
    wheel.rotation.z=angle;
    const c=Math.cos(angle),s=Math.sin(angle);
    anchors.forEach(({x,y},i)=>{
      transform.makeTranslation(c*x-s*y,s*x+c*y,0);
      for(const mesh of cabins)mesh.setMatrixAt(i,transform);
    });
    for(const mesh of cabins)mesh.instanceMatrix.needsUpdate=true;
  };
}
