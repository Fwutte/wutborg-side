((window) => {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mod = (v, n) => ((v % n) + n) % n;
  const normalizeAngle = a => mod(a, TAU);
  const angleDelta = (a, b) => mod(b - a + Math.PI, TAU) - Math.PI;
  const lerp = (a, b, t) => a + (b - a) * t;
  const driftStages=[
    {time:0,boost:0,color:"#ecf6ff",name:"LADER"},
    {time:.5,boost:.5,color:"#56e2ff",name:"MINI-TURBO"},
    {time:1.05,boost:.9,color:"#ffac39",name:"SUPER-TURBO"},
    {time:1.8,boost:1.4,color:"#e483ff",name:"ULTRA-TURBO"}
  ];
  const driftLevel=time=>time>=driftStages[3].time?3:time>=driftStages[2].time?2:time>=driftStages[1].time?1:0;
  // Visual and audio feedback only. Never feed camera easing back into the kart.
  function speedCues(kart){
    const speed=Math.max(0,kart?.speed||0);
    const pace=clamp(speed/(kart?.driver?.maxSpeed||450),0,1);
    const turbo=kart?.boostTimer>0||kart?.starTimer>0;
    const rush=turbo?.35+.65*pace:0;
    const tow=pace*clamp(kart?.slipstream||0,0,1);
    return {pace,rush,tow,wind:pace*pace*(.78+.22*clamp((speed-420)/160,0,1))};
  }
  function rampHeight(ramp,t){
    return ramp.rise*t*t;
  }
  function chaseView(kart,portrait,reduced){
    const {pace,rush,tow}=speedCues(kart);
    // A lower, wider lens at speed makes the road rush past the kart.
    // Keep a fixed view and omit peripheral effects for reduced motion.
    const flow=reduced?0:pace*pace*(3-2*pace);
    const boost=reduced?0:rush,draft=reduced?0:tow;
    const turn=clamp((kart.yawRate||0)/1.6,-1,1);
    const fast=clamp((pace-.62)/.38,0,1);
    return {
      fov:(portrait?61:39)+(portrait?14:13)*flow+8*boost+2*draft,
      distance:(portrait?9.8:10.1)-(portrait?1.95:2.55)*flow+.28*boost,
      height:(portrait?5:4.7)-(portrait?1.15:1.55)*flow+.08*boost,
      aim:(portrait?10:10.8)+3.6*flow,
      bank:turn*flow*(kart.drifting?.043:.025),
      streaks:reduced?0:Math.min(1,.38*fast*fast+.66*boost+.18*draft),
      boost
    };
  }
  // Share the staggered starting grid between simulation and rendering.
  function gridSlot(track,slot){
    const lanes=track.gridLanes||[-38,38],column=slot%lanes.length,row=Math.floor(slot/lanes.length);
    return {s:-38-row*(lanes.length>2?138:65)-column*4,offset:lanes[column]};
  }
  // A uniform cubic B-spline rounds the control polygon without tight offset cusps.
  const spline = (a, b, c, d, t) => ((1-t)**3*a+(3*t**3-6*t*t+4)*b+(-3*t**3+3*t*t+3*t+1)*c+t**3*d)/6;
  // Branches share the main road's longitudinal coordinate. A shorter arc
  // therefore crosses exactly the same lap gates, in the same order.
  function makeRoute(track, {name,begin,end,reach,width,jump=false,bonus=false,hidden=false,rise=0,surface="asphalt"}) {
    const start=begin*track.length,finish=end*track.length,span=finish-start;
    const side=Math.sign(reach),entry=track.widthAt(start)*.53;
    const offset=s=>{
      const t=clamp((s-start)/span,0,1);
      // Elevated branches need a separated stretch before either deck starts climbing.
      const u=rise?Math.min(1,t/.32,(1-t)/.32):2*t;
      return side*lerp(entry,Math.abs(reach),Math.sin(u*Math.PI/2)**2);
    };
    // Only rise after the lanes separate. All road queries use the same height.
    const lift=s=>{
      const phase=clamp((s-start)/span,0,1);
      const turn=clamp((Math.min(phase,1-phase)-.32)/.18,0,1);
      return rise*turn*turn*(3-2*turn);
    };
    const at=(s,lane=0)=>{
      const p=track.at(s,offset(s)+lane);
      const a=track.at(s-6,offset(s-6)),b=track.at(s+6,offset(s+6));
      const length=Math.hypot(b.x-a.x,b.y-a.y);
      return {...p,elevation:p.elevation+lift(s),heading:Math.atan2(b.y-a.y,b.x-a.x),
        slope:(b.elevation+lift(s+6)-a.elevation-lift(s-6))/length};
    };
    const mid=(start+finish)/2;
    const path=Array.from({length:129},(_,i)=>at(start+span*i/128));
    return {name,start,finish,mid,width,side,bonus,hidden,surface,lift,offset,at,path,
      color:bonus?"#59deff":"#ffba43",
      gap:jump?{from:mid-108,to:mid+166,ramp:{...at(mid-176),run:116,rise:14,halfWidth:34,launch:176},minSpeed:285,halfWidth:34,maxAngle:.32}:null};
  }
  // Three times the original 2.35 by 1.8 deck. Project the surface onto
  // the map so the visual rim and contact patch agree on slopes and banks.
  const padShape={halfWidth:110.15625,halfLength:84.375,cut:.115};
  function padExtent(pad){
    return {across:padShape.halfWidth*Math.cos(pad.bank||0),
      along:padShape.halfLength/Math.hypot(1,pad.slope||0)};
  }
  function onBoostPad(k,pad){
    const dx=k.x-pad.x,dy=k.y-pad.y;
    if(dx*dx+dy*dy>padShape.halfWidth**2+padShape.halfLength**2)return false;
    const c=Math.cos(pad.heading||0),s=Math.sin(pad.heading||0),{across,along}=padExtent(pad);
    const u=Math.abs(dy*c-dx*s)/across,v=Math.abs(dx*c+dy*s)/along;
    return u<=1&&v<=1&&u+v<=2-padShape.cut;
  }
  // Arc-length samples are shared by physics, AI, rendering and the minimap.
  const COURSE_SCALE=1.5, SPEED_SCALE=1.25;
  function makeTrack(config) {
    // Stretch the centreline only. Preserve lane widths, kerb profiles and
    // the spacing of samples used for collisions, road meshes and AI.
    config={...config,scale:config.scale*COURSE_SCALE};
    // Smooth the control polygon before enlarging it so the inside edges
    // of bends and branch roads still have a positive turning radius.
    const raw=[],count=config.points.length;
    const points=config.points.map((point,i)=>point.map((v,k)=>{
      const origin=k===0?2200:2100;
      const neighbours=config.points[(i+count-1)%count][k]+config.points[(i+1)%count][k];
      return origin+config.scale*(v-origin+config.rounding*(neighbours-2*v));
    }));
    for (let i = 0; i < count * 80; i++) {
      const n = Math.floor(i / 80), t = (i % 80) / 80;
      const p = [-1, 0, 1, 2].map(o => points[mod(n + o, count)]);
      raw.push({ x: spline(...p.map(v => v[0]), t), y: spline(...p.map(v => v[1]), t) });
    }
    raw.push({ ...raw[0] });
    const distances = [0];
    for (let i = 1; i < raw.length; i++) distances.push(distances[i-1] + Math.hypot(raw[i].x-raw[i-1].x, raw[i].y-raw[i-1].y));
    const length = distances.at(-1), samples = [], segments = 2048*COURSE_SCALE;
    let cursor = 0;
    for (let i = 0; i < segments; i++) {
      const s = i * length / segments;
      while (distances[cursor+1] < s) cursor++;
      const t = (s-distances[cursor]) / (distances[cursor+1]-distances[cursor]);
      samples.push({ x: lerp(raw[cursor].x, raw[cursor+1].x, t), y: lerp(raw[cursor].y, raw[cursor+1].y, t), s });
    }
    samples.forEach((p,i) => {
      const a=samples[mod(i-1,segments)],b=samples[(i+1)%segments];
      p.heading=Math.atan2(b.y-a.y,b.x-a.x);
    });
    const xs=samples.map(p=>p.x),ys=samples.map(p=>p.y),padding=Math.max(config.halfWidth+160,...config.forks.map(r=>Math.abs(r.reach)+r.width+35));
    const bounds={minX:Math.min(...xs)-padding,maxX:Math.max(...xs)+padding,minY:Math.min(...ys)-padding,maxY:Math.max(...ys)+padding};
    const track = { revision:44, ...config, length, samples, bounds, step:length/segments,
      cx:(bounds.minX+bounds.maxX)/2,cy:(bounds.minY+bounds.maxY)/2,width:bounds.maxX-bounds.minX,height:bounds.maxY-bounds.minY };
    // Cosine hills join the start/finish seamlessly and keep every gradient driveable.
    track.elevationAt = function(s) {
      const t=mod(s,length)/length;
      return 12+bankLift*bankProfile(s)+this.hills.reduce((height,[center,radius,rise])=>{
        const d=Math.abs(mod(t-center+.5,1)-.5)/radius;
        return height+(d<1?rise*(1+Math.cos(d*Math.PI))/2:0);
      },0);
    };
    // Lateral coordinates stay in the road map. Height and the local frame
    // are shared by the tyre contacts, the deck, the camera and pickups.
    track.zoneAt=s=>config.zone&&mod(s,length)/length>=.17&&mod(s,length)/length<.30?config.zone:null;
    // Tilt the outside edge of selected curves, easing back to level before junctions.
    const cambers={
      garden:[.546,.072], coast:[.372,.051], night:[.38,.069],
      volcano:[.34,.073], frost:[.621,.058], jungle:[.676,.073],
      water:[.396,.065],glide:[.81,.083]
    };
    const [curve,span]=cambers[config.zone||config.theme]||[.235,.155];
    const bend=Math.sign(angleDelta(samples[Math.floor((curve-span*.42)*segments)].heading,
      samples[Math.floor((curve+span*.42)*segments)].heading));
    const originalGrade=config.zone==="magnet"?s=>{
      const phase=(mod(s,length)/length-.235)/.155;
      return Math.abs(phase)<1?1.12*(1+Math.cos(Math.PI*phase))*.5:0;
    }:s=>{
      const phase=(mod(s,length)/length-curve)/span;
      return Math.abs(phase)<1?bend*.20*(1+Math.cos(Math.PI*phase))*.5:0;
    };
    // Each course gets a second, banked racing line. Keep it apart from
    // ramp landings, bridge joints, route entrances and special surfaces.
    const sector={
      garden:[.38,-1,.29],coast:[.94,1,.26],night:[.195,1,.32],
      volcano:[.926,1,.31],frost:[.738,1,.27],jungle:[.937,1,.28],
      water:[.607,1,.22],glide:[.607,-1,.30],magnet:[.428,1,.31]
    }[config.zone||config.theme];
    const apex=sector[0]*length,side=sector[1],run=1550;
    // Lift low decks above the sea. The night bend already climbs a steep hill.
    const bankLift=config.zone?66:config.theme==="night"?0:config.theme==="coast"?82:66;
    const bankProfile=s=>{
      const phase=(mod(s,length)-apex)/run;
      return Math.abs(phase)<1?(1+Math.cos(Math.PI*phase))*.5:0;
    };
    track.gradeAt=s=>{
      return originalGrade(s)+side*sector[2]*bankProfile(s);
    };
    track.heightAt=(s,lateral=0)=>track.elevationAt(s)-track.gradeAt(s)*lateral;
    track.slopeAt=(s,lateral=0)=>(track.heightAt(s+8,lateral)-track.heightAt(s-8,lateral))/16;
    track.frameAt=(s,lateral=0)=>{
      const {heading,slope}=track.at(s,lateral),c=Math.cos(heading),d=Math.sin(heading),g=track.gradeAt(s);
      const unit=(x,y,z)=>{const n=Math.hypot(x,y,z);return [x/n,y/n,z/n];};
      return {forward:unit(c,slope,d),normal:unit(-slope*c-g*d,1,-slope*d+g*c),bank:Math.atan(g)};
    };
    track.at = function(s, offset = 0) {
      const f = mod(s, length)/this.step, i = Math.floor(f), a = samples[i], b = samples[(i+1)%segments];
      const heading = a.heading+angleDelta(a.heading,b.heading)*(f-i);
      return { x: lerp(a.x,b.x,f-i)-Math.sin(heading)*offset, y: lerp(a.y,b.y,f-i)+Math.cos(heading)*offset, heading, s: mod(s,length), elevation:this.heightAt(s,offset), slope:this.slopeAt(s,offset), bank:Math.atan(this.gradeAt(s)) };
    };
    // Half-width in simulation units. Blend curvature over the approach
    // and exit so the kerbs taper into bends without sudden steps.
    const widths=samples.map(({s})=>{
      const turn=Math.abs(angleDelta(track.at(s-340*COURSE_SCALE).heading,track.at(s+340*COURSE_SCALE).heading));
      const u=clamp((turn-.14)/.55,0,1);
      return lerp(track.halfWidth,track.bendWidth,u*u*(3-2*u));
    });
    const radius=Math.round(430*COURSE_SCALE/track.step);
    for(let i=0;i<segments;i++){
      let total=0;
      for(let j=-radius;j<=radius;j++)total+=widths[mod(i+j,segments)]*(radius+1-Math.abs(j));
      samples[i].halfWidth=total/(radius+1)**2;
    }
    track.widthAt=s=>{
      const f=mod(s,length)/track.step,i=Math.floor(f);
      return lerp(samples[i].halfWidth,samples[(i+1)%segments].halfWidth,f-i);
    };
    track.racingLine={apex,side,run,halfWidth:94,
      offset(s){
        const t=clamp(Math.abs(s-apex)/820,0,1);
        return side*track.widthAt(s)*(.43-.54*t*t*(3-2*t));
      },
      marks:[apex-545,apex,apex+545]
    };
    track.gridLanes=[-.57,-.19,.19,.57].map(f=>f*track.widthAt(0));
    // A block cannot contain a closer point if even its bounding box
    // is farther away. This keeps full terrain queries cheap on long laps.
    const blocks=[];
    for(let i=0;i<segments;i+=32){
      const group=samples.slice(i,i+33);
      if(group.length===32)group.push(samples[0]);
      const x=group.map(p=>p.x),y=group.map(p=>p.y);
      blocks.push({i,minX:Math.min(...x),maxX:Math.max(...x),minY:Math.min(...y),maxY:Math.max(...y)});
    }
    track.nearest = function(x, y, hint) {
      let bestD=Infinity,index=0,fraction=0,px=0,py=0;
      const scan=(first,end)=>{
        for(let j=first;j<end;j++){
          const i=j<0?j+segments:j>=segments?j-segments:j;
          const a=samples[i],b=samples[(i+1)%segments];
          const dx=b.x-a.x,dy=b.y-a.y;
          const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1);
          const cx=a.x+dx*t,cy=a.y+dy*t,d=(x-cx)**2+(y-cy)**2;
          if(d<bestD){bestD=d;index=i;fraction=t;px=cx;py=cy;}
        }
      };
      const projection=()=>{
        const a=samples[index],b=samples[(index+1)%segments],dx=b.x-a.x,dy=b.y-a.y;
        return {x:px,y:py,s:mod((index+fraction)*this.step,length),index,heading:Math.atan2(dy,dx),
          lateral:((y-py)*dx-(x-px)*dy)/Math.hypot(dx,dy),distance:Math.sqrt(bestD)};
      };
      // A kart normally stays in the same neighbourhood. For terrain and
      // scenery, seed the search with the closest bounding box first.
      let best=null;
      if(Number.isInteger(hint)){
        const start=mod(hint,segments);
        scan(start-12,start+13);
        best=projection();
        if(best.distance>this.halfWidth*2){
          const branch=this.routeAt(best);
          if(!branch||best.distance>Math.abs(branch.offset(best.s))+branch.width+25)best=null;
        }
      }
      if(!best){
        const lowerBound=block=>{
          const dx=Math.max(0,block.minX-x,x-block.maxX),dy=Math.max(0,block.minY-y,y-block.maxY);
          return dx*dx+dy*dy;
        };
        let closest,minimum=Infinity;
        for(const block of blocks){
          const d=lowerBound(block);
          if(d<minimum){minimum=d;closest=block;}
        }
        scan(closest.i,closest.i+32);
        for(const block of blocks)if(block!==closest&&lowerBound(block)<bestD)scan(block.i,block.i+32);
        best=projection();
      }
      best.elevation=this.heightAt(best.s,best.lateral);best.slope=this.slopeAt(best.s,best.lateral);best.bank=Math.atan(this.gradeAt(best.s));
      if(best.distance>this.widthAt(best.s)){
        const branch=this.routeAt(best);
        if(branch)best.elevation+=branch.lift(best.s);
      }
      return best;
    };
    track.routes=config.forks.map(spec=>makeRoute(track,spec));
    track.forkAt=(s,side)=>track.routes.find(r=>r.side===side&&s>=r.start&&s<=r.finish);
    track.routeAt=road=>{
      const r=track.forkAt(road.s,Math.sign(road.lateral));
      if(!r)return null;
      const edge=Math.abs(road.lateral-r.offset(road.s))-r.width;
      return edge<road.distance-track.widthAt(road.s)?r:null;
    };
    track.onPavement=road=>{
      if(road.distance<=track.widthAt(road.s))return true;
      const r=track.routeAt(road);
      return !!r&&Math.abs(road.lateral-r.offset(road.s))<=r.width;
    };
    track.isRoad = (x,y) => {
      const road=track.nearest(x,y),gap=track.routeAt(road)?.gap;
      return track.onPavement(road)&&!(gap&&road.s>gap.from&&road.s<gap.to);
    };
    track.inFork=(s,side,margin=0)=>track.routes.some(r=>r.side===side&&s>=r.start-margin&&s<=r.finish+margin);
    // Use the union of both surfaces through the mouth of a fork. Once
    // separated, the centre divider constrains each kart to its own route.
    track.outsideRail=(fork,s)=>{
      const approach=clamp(Math.min(s-fork.start,fork.finish-s)/145,0,1);
      const verge=lerp(68,13,approach);
      return Math.max(track.widthAt(s)+verge,Math.abs(fork.offset(s))+fork.width+13);
    };
    track.corridor=road=>{
      const side=Math.sign(road.lateral),fork=track.forkAt(road.s,side);
      const center=track.widthAt(road.s);
      if(!fork)return {limit:center+62,heading:road.heading};
      const d=Math.abs(fork.offset(road.s)),inner=d-fork.width;
      const split=inner>center+26;
      const branch=track.routeAt(road);
      if(split&&!branch)return {limit:center+10,heading:road.heading};
      const heading=branch?fork.at(road.s).heading:road.heading;
      const limit=track.outsideRail(fork,road.s)-3;
      return {limit,heading,min:split?inner-10:0};
    };
    track.surfaceAt = s => track.theme === "frost" && s / length > .16 && s / length < .72 ? "ice" : "asphalt";
    // Blend the inside lane into the asphalt at both ends. Physics, the
    // renderer and the map use the same path, including the entry and exit.
    const [from,to]=track.shortcut.map(f=>f*length);
    track.shortcutOffset = s => {
      const t=clamp(Math.min(s-from,to-s)/180,0,1);
      return -track.widthAt(s)+24-54*t*t*(3-2*t);
    };
    track.isShortcut = road => road.s>from && road.s<to && Math.abs(road.lateral-track.shortcutOffset(road.s))<26;
    track.shortcutPath = Array.from({length:65},(_,i)=>{
      const s=lerp(from,to,i/64);
      return track.at(s,track.shortcutOffset(s));
    });
    // s is the take-off lip. The renderer and simulation share the curved deck.
    track.ramps = config.ramps.map(t => {
      const big=t===config.bigJump;
      return {...track.at(t*length),fraction:t,big,run:big?282:230,rise:big?46:34,
        halfWidth:big?160:134,launch:big?380:296};
    });
    // A gate has one crossing plane. Its opening and reward use the same local coordinates.
    const gates={
      water:[[.192,-.25,0],[.225,.25,0],[.285,-.32,0]],
      glide:[[.197,0,158],[.24,.23,182],[.283,-.2,186]],
      magnet:[[.19,-.32,0],[.232,.24,0],[.281,-.36,0]]
    };
    track.gates=(gates[config.zone]||[]).map(([fraction,lane,height])=>{
      const s=fraction*length,offset=lane*track.widthAt(s);
      return {...track.at(s,offset),offset,height,radius:height?145:112};
    });
    track.obstacles = config.obstacles.map((t,i) => ({s:t*length,phase:i*2,radius:23,kind:config.hazard}));
    // Clock-based crossings keep every time trial reproducible.
    const crossings={
      garden:["Parkvogn","Havebold"], coast:["Havnebus","Badebold"], night:["Natbus","Patruljedrone"],
      volcano:["Minevogn","Lavasten"], frost:["Sneplov","Iskugle"], jungle:["Safaribil","Rullende stamme"]
    }[config.theme];
    for(const [i,name] of crossings.entries()){
      const s=length*(i?.589:.158);
      track.obstacles.push({name,s,phase:i?Math.PI:0,rate:(i?.96:.63)+Number(config.number)*.036,
        radius:i?23:29,kind:i?config.hazard:"van"});
    }
    track.obstacleOffset = (o,time) => Math.sin(time*(o.rate||1.3)+o.phase)*track.widthAt(o.s)*(o.rate?.84:.7);
    track.obstacleAt = (o,time) => track.at(o.s,track.obstacleOffset(o,time));
    track.start = track.at(0);
    track.heading = track.start.heading;
    // Seven lines leave a centre pickup and room to pass on either side.
    const lanes=[-.8,-.53,-.26,0,.26,.53,.8];
    track.itemBoxes = [.066,.163,.267,.363,.46,.553,.665,.763,.861,.963].flatMap((t,i) => lanes.map((lane,n) => ({
      ...track.at(t*length,lane*track.widthAt(t*length)),id:`box-${i}-${n}`,double:n===(i%2?0:lanes.length-1)
    })));
    track.coins = [.032,.137,.206,.29,.346,.44,.529,.615,.714,.795,.885,.939].flatMap((t,i) => [0,1,2,3,4].map(n => {
      const s=t*length+n*48;
      return {...track.at(s,(i%2?1:-1)*track.widthAt(s)*.42),id:`coin-${i}-${n}`};
    }));
    track.boostPads = [.049,.151,.236,.319,config.theme==="garden"?.417:.387,.49,.57,.633,.684,.81,.9,.976].map((t,i) => track.at(t*length,(i%2?1:-1)*track.widthAt(t*length)*.35));
    for(const route of track.routes){
      if(route.bonus){
        for(const lane of [-128,0,128])track.itemBoxes.push({...route.at(route.mid-150,lane),id:"quay-"+lane,double:true});
        // Four linked pads make the longer line useful even without item boxes.
        for(const delta of [-1230,-480,300,1080])track.boostPads.push({...route.at(route.mid+delta),quay:true});
      }else if(route.gap){
        track.boostPads.push({...route.at(route.gap.ramp.s-440),takeoff:true});
      }else{
        track.boostPads.push(route.at(route.mid+85));
      }
      for(let i=0;i<5;i++)track.coins.push({...route.at(route.mid-(route.gap?470:365)+i*56),id:route.name+i});
    }
    return track;
  }
  const DRIVERS = [
    { id:"max", name:"Maximus", color:"#f45140", accent:"#ffdb7c", className:"Allround", maxSpeed:562, acceleration:407, handling:2.5, weight:1 },
    { id:"luna", name:"Luna", color:"#8d76ef", accent:"#e2d8ff", className:"Smidig", maxSpeed:556, acceleration:432, handling:2.71, weight:0.91 },
    { id:"freja", name:"Freja", color:"#f080a8", accent:"#fff0d6", className:"Lynstart", maxSpeed:555, acceleration:455, handling:2.59, weight:0.88 },
    { id:"otto", name:"Otto", color:"#f0bc41", accent:"#ffedba", className:"Topfart", maxSpeed:572, acceleration:387, handling:2.35, weight:1.17 },
    { id:"nova", name:"Nova", color:"#46c59b", accent:"#d0ffeb", className:"Smidig", maxSpeed:557, acceleration:425, handling:2.68, weight:0.93 },
    { id:"bjorn", name:"Bjørn", color:"#5494e6", accent:"#d6ecff", className:"Stærk", maxSpeed:568, acceleration:399, handling:2.4, weight:1.24 },
    { id:"alma", name:"Alma", color:"#f88b43", accent:"#ffe5b8", className:"Allround", maxSpeed:560, acceleration:421, handling:2.54, weight:1 },
    { id:"storm", name:"Storm", color:"#aabacb", accent:"#f3fcff", className:"Topfart", maxSpeed:570, acceleration:389, handling:2.44, weight:1.1 },
  ].map(d=>({...d,maxSpeed:d.maxSpeed*SPEED_SCALE,acceleration:d.acceleration*SPEED_SCALE}));
  // Road units. Two pickup radii must fit inside the tightest pair of lanes.
  const itemBoxShape={edge:58,twin:45,stagger:8,spacing:48,pickup:43,cooldown:2.6};
  const ITEM_TYPES = {
    magnet:{name:"Magnetfelt",icon:"⊃",color:"#6fffd4",help:"Saml mønter på afstand i fem sekunder"},
    tornado:{name:"Tornado",icon:"🌪",color:"#75eeff",radius:192,height:338,speed:1220,duration:3.25,spin:1.05,help:"Send en bred tornado fremad. Alle rivaler, den rammer, snurrer rundt"},
    decoy:{name:"Skyggebil",icon:"◈",color:"#bcaaff",help:"Turbo nu. Skyggen tager én raket, Puls eller olieplet. Ellers får du turbo igen efter 6 sekunder."},
    mushroom:{ name:"Turbo", icon:"»", color:"#ffbe54", help:"Et ekstra skud fart" },
    banana:{ name:"Oliespor", icon:"●", color:"#b69cff", help:"Læg en fælde bag dig" },
    shell:{ name:"Puls", icon:"◉", color:"#38ffcf", help:"Tre kugler. Skyd én ad gangen, eller brug én til at blokere" },
    redShell:{ name:"Raket", icon:"➤", color:"#ff786b", help:"Følger en rival foran dig" },
    star:{ name:"Stjerneskjold", icon:"★", color:"#ffe27a", help:"Fart og beskyttelse i 5,5 sekunder. Vælt rivaler med skjoldet" },
    lightning:{ name:"Lyn", icon:"ϟ", color:"#8bdfff", help:"Sæt rivalerne ud af spil" },
    tripleTurbo:{ name:"Trippelturbo", icon:"»", color:"#ffc85f", help:"Tre turboer. Brug dem én ad gangen, også over græs" },
    horn:{ name:"Trykbølge", icon:"💥", color:"#ffad42", duration:.55, radius:210, reach:240, help:"Få biler tæt på dig til at snurre, og fjern raketter og pulskugler" },
  };
  const TRACKS = [
    makeTrack({ id:"clover-circuit", name:"Kløversløjfen", short:"Kløver", number:"01", theme:"garden",forks:[{name:"Havegangen",begin:.867,end:.986,reach:762,width:193,rise:94}],
      difficulty:"Let", subtitle:"Blomstertunnel · slotsbro · kæmpebold", halfWidth:510,bendWidth:370,scale:3.05,rounding:0.17,
      hills:[[.098,.066,170],[.225,.115,365],[.395,.065,178],[.54,.103,430],[.66,.046,103],[.81,.122,600]],bridge:[.78,.84],landmark:.79,
      tunnel:[.205,.287],shortcut:[.335,.414],ramps:[.115,.64],bigJump:.115,obstacles:[.515],hazard:"ball",
      palette:{ sky:"#b5e2e9", grass:"#77b98b", grassDark:"#458768", road:"#586879", edge:"#f9edcb", accent:"#ff725a", fog:"#b5dcd8" },
      points:[[1300,400],[2100,400],[3000,460],[3700,780],[4060,1390],[3880,1960],[3070,1940],[2790,2470],[3610,2720],[3770,3300],[3150,3570],[2340,3550],[1940,2990],[1240,3140],[640,2780],[400,2200],[800,1590],[470,1010],[740,440]] }),
    makeTrack({ id:"sunset-bay", name:"Solskinsbugten", short:"Bugten", number:"02", theme:"coast",forks:[{name:"Bugthoppet",begin:.699,end:.834,reach:740,width:211,jump:true},
        {name:"Havnekajen",begin:.699,end:.834,reach:-730,width:226,bonus:true}],
      difficulty:"Mellem", subtitle:"Havnekajen · hovedvej · Bugthoppet", halfWidth:530,bendWidth:385,scale:2.21,rounding:0.13,
      hills:[[.099,.068,213],[.227,.114,345],[.38,.076,217],[.49,.128,725],[.639,.054,168],[.76,.10,185],[.91,.057,158]],bridge:[.44,.54],landmark:.51,
      tunnel:[.185,.263],shortcut:[.31,.397],ramps:[.114,.64],bigJump:.114,obstacles:[.727,.88],hazard:"ball",
      palette:{ sky:"#c1eeff", grass:"#e9c789", grassDark:"#be986c", road:"#59697e", edge:"#fff2d5", accent:"#0080be", fog:"#b9e6ff" },
      points:[[1300,400],[2200,400],[3100,450],[3800,990],[4450,710],[4510,1430],[3650,1930],[3050,1630],[2710,2050],[3100,2700],[3830,3010],[3650,3600],[2850,3850],[2000,3620],[1600,2950],[1050,3350],[430,2900],[400,2200],[950,1750],[550,1150],[600,600]].map(([x,y])=>[2200+(x-2200)*1.32,2100+(y-2100)*1.32]) }),
    makeTrack({ id:"midnight-crown", name:"Midnatskronen", short:"Midnat", number:"03", theme:"night",forks:[{name:"Neonpasset",begin:.775,end:.873,reach:-703,width:167,rise:116}],
      difficulty:"Svær", subtitle:"Droner · stjernetunnel · himmelbro", halfWidth:475,bendWidth:335,scale:2.74,rounding:0.155,
      hills:[[.108,.074,305],[.229,.09,538],[.36,.063,258],[.509,.135,888],[.635,.051,154],[.727,.076,385],[.856,.085,259]],bridge:[.46,.55],landmark:.28,tunnel:[.68,.765],
      shortcut:[.27,.35],ramps:[.11,.64],bigJump:.11,obstacles:[.47,.815],hazard:"drone",
      palette:{ sky:"#141e39", grass:"#2f4260", grassDark:"#223149", road:"#46516d", edge:"#9cefff", accent:"#c98cff", fog:"#233752" },
      points:[[1500,450],[2450,400],[3400,650],[4250,1000],[4100,1740],[3400,1580],[2640,1250],[2040,1920],[2800,2540],[4070,2690],[4200,3370],[3500,4100],[2920,3900],[2730,3140],[2110,2990],[1880,3820],[1000,3770],[400,3250],[480,2570],[1100,2260],[1270,1700],[650,1460],[450,900],[750,450]] }),
  ];
  TRACKS.push(
    makeTrack({id:"volcano-run",name:"Vulkanpasset",short:"Vulkan",number:"04",theme:"volcano",forks:[{name:"Kraterkanten",begin:.654,end:.775,reach:729,width:184,rise:114}],
      difficulty:"Svær",subtitle:"Lavagrotte · klippeskred · kraterhop",halfWidth:485,bendWidth:350,scale:2.65,rounding:0.115,
      hills:[[.113,.069,288],[.213,.093,487],[.347,.072,310],[.455,.066,224],[.529,.111,634],[.647,.052,238],[.79,.098,478],[.91,.054,154]],bridge:[.48,.56],landmark:.51,
      tunnel:[.172,.237],shortcut:[.325,.402],ramps:[.12,.45,.78],bigJump:.78,obstacles:[.26,.64],hazard:"boulder",
      palette:{sky:"#d88965",grass:"#534147",grassDark:"#342e3c",road:"#494355",edge:"#ffbc69",accent:"#ff7542",fog:"#c08176"},
      points:[[1400,400],[2350,400],[3370,600],[4050,1200],[4180,1820],[3350,2020],[2700,1680],[2580,2480],[3510,2610],[3770,3320],[3010,3740],[2150,3600],[1600,3000],[850,3150],[400,2480],[650,1600],[430,970],[750,450]]}),
    makeTrack({id:"frost-peaks",name:"Frosttinderne",short:"Frost",number:"05",theme:"frost",forks:[{name:"Issprækken",begin:.858,end:.986,reach:726,width:168,rise:108,surface:"ice"}],
      difficulty:"Mellem",subtitle:"Isgrotte · snebolde · krystalbro",halfWidth:500,bendWidth:362,scale:2.98,rounding:0.11,
      hills:[[.097,.064,265],[.231,.13,730],[.357,.052,185],[.503,.139,845],[.665,.068,283],[.77,.073,240],[.866,.084,330]],bridge:[.46,.55],landmark:.5,
      tunnel:[.19,.28],shortcut:[.34,.414],ramps:[.1,.76],bigJump:.1,obstacles:[.32,.65],hazard:"snowball",
      palette:{sky:"#b9d9ec",grass:"#e0edf4",grassDark:"#9cb9d4",road:"#8ebbd1",edge:"#f7ffff",accent:"#648ddd",fog:"#b7d6e8"},
      points:[[1300,450],[2400,400],[3420,650],[4070,1280],[3810,2060],[3200,2270],[3400,3130],[2670,3700],[1770,3500],[1420,2650],[1610,2020],[820,2000],[530,2920],[30,2540],[220,1730],[840,1440],[500,850],[850,420]]}),
    makeTrack({id:"jungle-trail",name:"Junglestien",short:"Jungle",number:"06",theme:"jungle",forks:[{name:"Lianstien",begin:.325,end:.45,reach:-713,width:175,rise:75,hidden:true,surface:"dirt"}],
      difficulty:"Svær",subtitle:"Tempeltunnel · rebbro · rullende stammer",halfWidth:480,bendWidth:340,scale:2.69,rounding:0.105,
      hills:[[.088,.055,187],[.263,.132,600],[.394,.058,166],[.52,.118,638],[.689,.072,351],[.806,.065,268],[.912,.054,206]],bridge:[.49,.58],landmark:.53,
      tunnel:[.235,.307],shortcut:[.615,.704],ramps:[.1,.47,.8],bigJump:.1,obstacles:[.208,.68],hazard:"log",
      palette:{sky:"#b8d4bc",grass:"#528f65",grassDark:"#294c49",road:"#897b58",edge:"#e1cf92",accent:"#f6c75c",fog:"#9ec4a7"},
      points:[[1300,400],[2300,400],[3330,570],[4090,1110],[4170,1900],[3650,2160],[3040,1500],[2400,1970],[2630,2550],[3460,3370],[2750,3850],[1860,3570],[1460,2930],[750,3040],[390,2300],[860,1700],[460,1020],[710,490]]})
  );
  // Three new layouts. Each special section stays clear of the alternate lane.
  const expeditions=[
    ["reef","Ravrevet","Revet","Akvarietunnel · Perlepasset","water","garden","Perlepasset",
      ["#83dced","#77d6b3","#369698","#50809a","#defff9","#ff946a","#94e6ec"],
      [[1300,420],[2100,420],[3140,450],[3950,1030],[4200,1900],[3680,2600],[3040,2660],[2680,1780],[2050,2180],[2450,3120],[1960,3770],[1120,3820],[400,3150],[630,2440],[1350,1880],[520,1210],[510,600]]],
    ["updraft","Skysejlet","Skyen","Vindringe · brems for at lande","glide","garden","Solbuen",
      ["#d9b5fa","#9ac790","#73a0ad","#695981","#fff7d5","#ee91ce","#f3cdfc"],
      [[1350,410],[2200,410],[3200,440],[4100,950],[4140,1730],[3200,2330],[3710,3010],[3280,3790],[2330,3810],[1950,3120],[1420,2650],[1090,3510],[590,3800],[330,2900],[1050,2150],[1570,1610],[560,1310],[540,610]]],
    ["polarity","Polskiftet","Polskift","Magnetvæg · strømporte","magnet","night","Sydpolen",
      ["#211a50","#30436c","#262846","#393959","#adfcff","#ff6199","#322b60"],
      [[1400,380],[2400,380],[3350,470],[4110,1000],[3900,1860],[2900,1750],[2510,2330],[3240,2750],[4120,2470],[4260,3320],[3590,3960],[2630,3510],[1510,3840],[560,3360],[420,2500],[980,1980],[550,1370],[600,550]]]
  ];
  expeditions.forEach(([id,name,short,subtitle,zone,theme,pass,colors,points],i)=>{
    const [sky,grass,grassDark,road,edge,accent,fog]=colors;
    TRACKS.push(makeTrack({id,name,short,subtitle,zone,theme,points,number:"0"+(7+i),
      palette:{sky,grass,grassDark,road,edge,accent,fog},difficulty:i?"Svær":"Mellem",
      scale:[3.08,3.06,3.07][i],rounding:.15,halfWidth:495,bendWidth:348,
      hills:[
        [[.112,.074,268],[.235,.096,-465],[.376,.067,275],[.514,.115,705],[.674,.071,264],[.794,.087,358],[.907,.05,129]],
        [[.128,.104,651],[.317,.086,362],[.522,.13,812],[.677,.056,219],[.792,.074,488],[.908,.064,245]],
        [[.235,.155,754],[.39,.062,290],[.514,.117,821],[.683,.067,320],[.816,.091,495],[.921,.051,113]]
      ][i],bridge:[.48,.555],landmark:.52,
      tunnel:[.65,.71],shortcut:[[.766,.819],[.771,.818],[.304,.358]][i],ramps:[.115,.735],bigJump:.115,
      obstacles:[.465],hazard:["ball","ball","drone"][i],
      forks:[{name:pass,begin:i===1?.37:.83,end:i===1?.50:.96,reach:724,width:170,rise:[118,102,134][i]}]}));
  });
  const DIFFICULTIES = {
    relaxed:{name:"Hyggelig",speed:.88,cornerGrip:.70,driftCharge:.65,itemDelay:2.2,startBoost:0},
    normal:{name:"Sport",speed:1.06,cornerGrip:.86,driftCharge:1.05,itemDelay:1.25,startBoost:.8},
    expert:{name:"Ekspert",speed:1.17,cornerGrip:.94,driftCharge:1.05,itemDelay:.7,startBoost:1.25}
  };
  const CUP_POINTS = [15,12,10,8,6,4,2,1];
  window.WutborgKartData = { itemBoxShape, rampHeight, padShape, padExtent, onBoostPad, SPEED_SCALE, DRIVERS, ITEM_TYPES, TRACKS, DIFFICULTIES, CUP_POINTS, TAU, clamp, mod, lerp, normalizeAngle, angleDelta, gridSlot, speedCues, chaseView, driftStages, driftLevel };
})(typeof window==="undefined"?globalThis:window);
