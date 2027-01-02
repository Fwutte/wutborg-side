((window) => {
  "use strict";
  const data=window.WutborgKartData;
  if(!data)return;
  const {SPEED_SCALE,DRIVERS,ITEM_TYPES,TRACKS,DIFFICULTIES,CUP_POINTS,TAU,clamp,mod,lerp,angleDelta,driftStages,driftLevel}=data;
  const STEP=1/60,STORAGE_KEY="wutborg.kart.v2";
  const EMPTY={steer:0,accelerate:false,brake:false,drift:false,itemPressed:false,lookBack:false,defend:false,launch:false};
  const storm=ITEM_TYPES.tornado;
  function shockMessage(k){
    return k.waveHit?"Ramt af trykbølge":k.waveTimer?"Trykbølge!":"";
  }
  function tornadoMessage(k){
    if(k.tornadoSpin)return "Fanget i tornadoen!";
    if(k.tornadoWarning)return "Tornado bagfra!";
    if(k.tornadoCast)return k.tornadoHits?"Tornado · "+k.tornadoHits+" ramt":"Tornado!";
    return "";
  }
  // Start in the firing lane. Drift back towards the centre of that road,
  // following a branch only if the shooter was already on it.
  function moveTornado(t,track){
    const s=mod(t.start+storm.speed*t.age,track.length);
    if(t.branch&&(s>t.branch.finish||s<t.branch.start)){
      t.lane=t.branch.offset(t.branch.finish)+t.lane*Math.exp(-t.age*1.35);
      t.join=t.age;t.branch=null;
    }
    const lane=t.lane*Math.exp(-(t.age-t.join)*1.35);
    const p=t.branch?t.branch.at(s,lane):track.at(s,lane);
    Object.assign(t,p);
    t.lateral=lane+(t.branch?t.branch.offset(s):0);
    t.radius=storm.radius*(.32+.68*smooth(clamp(t.age/.2,0,1)))*
      smooth(clamp((storm.duration-t.age)/.28,0,1));
  }
  const airTricks=[
    null,
    {name:"Siderulning",hold:0,duration:.8,color:"#79efff"},
    {name:"Baglæns salto",hold:.3,duration:1.2,color:"#ffcd62"},
    {name:"Skruesalto",hold:.7,duration:1.65,color:"#edaaff"}
  ];
  const landingSpinDuration=.8;
  const smooth=t=>t*t*(3-2*t);
  // All three share the take-off pose. Each branch begins where the previous
  // one left off, so holding the button never snaps the kart to a new angle.
  function trickPose(level,time){
    const first=airTricks[2].hold,second=airTricks[3].hold;
    const turn=(from,to)=>smooth(clamp((time-from)/(to-from),0,1));
    const duration=airTricks[level].duration;
    if(time<first){
      const lift=Math.sin(time/first*Math.PI/2);
      return {pitch:-.47*lift,roll:.66*lift};
    }
    if(level===1){
      const t=turn(first,duration);
      return {pitch:-.47*(1-t),roll:lerp(.66,TAU,t)};
    }
    if(time<second){
      const t=(time-first)/(second-first);
      return {pitch:lerp(-.47,-2.36,t*t),roll:lerp(.66,.38,smooth(t))};
    }
    const t=clamp((time-second)/(duration-second),0,1);
    // Hermite interpolation matches the somersault's entry speed and
    // decelerates to a level, wheels-down finish.
    const slope=2*(2.36-.47)/(second-first)*(duration-second);
    const pitch=lerp(-2.36,-TAU,smooth(t))-slope*t*(1-t)*(1-t);
    return {pitch,roll:lerp(.38,level===3?TAU:0,smooth(t))};
  }
  const roadWidth=(track,s)=>track.widthAt?.(s)??track.halfWidth;
  const TURBO_SPEED=185*SPEED_SCALE,TRACTION=980;
  const boostPower=k=>k.quayTimer>0?310*SPEED_SCALE:TURBO_SPEED;
  // Race distances and driver stats use the same conversion. The 3D model has its own scale.
  const KMH_PER_UNIT=.52;
  const kmh=speed=>Math.round(Math.abs(speed)*KMH_PER_UNIT);
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const formatTime=seconds=>{
    const cs=Math.round(Math.max(0,Number(seconds)||0)*100);
    return `${Math.floor(cs/6000)}:${String(Math.floor(cs/100)%60).padStart(2,"0")}.${String(cs%100).padStart(2,"0")}`;
  };
  const readSave=storage=>{
    try {
      const raw=JSON.parse(storage.getItem(STORAGE_KEY)||"{}");
      const ghosts=Object.fromEntries(Object.entries(raw?.ghosts||{}).filter(([key,value])=>key.length<100&&RaceGhost.valid(value)).sort((a,b)=>b[1].savedAt-a[1].savedAt).slice(0,4));
      return {records:raw&&typeof raw.records==="object"&&raw.records&&!Array.isArray(raw.records)?raw.records:{},settings:raw&&typeof raw.settings==="object"&&raw.settings&&!Array.isArray(raw.settings)?raw.settings:{},ghosts};
    }catch{return {records:{},settings:{},ghosts:{}};}
  };
  class RaceGhost {
    constructor(saved=null){this.saved=RaceGhost.valid(saved)?saved:null;this.frames=[];this.nextSample=0;}
    static valid(saved){
      if(!saved||!Number.isFinite(saved.time)||saved.time<=0||saved.time>600||!Number.isFinite(saved.savedAt)||!Array.isArray(saved.frames)||saved.frames.length<2||saved.frames.length>6002)return false;
      let previous=-1,progress=-Infinity;
      for(const f of saved.frames){
        if(!Array.isArray(f)||f.length!==7||!f.every(Number.isFinite)||f[0]<=previous||f[0]<0||f[0]>saved.time+.002||Math.abs(f[1])>20000||Math.abs(f[2])>20000||Math.abs(f[3])>10000||Math.abs(f[4])>2000||f[5]<0||f[5]>1000||f[6]<progress||Math.abs(f[6])>1000000)return false;
        previous=f[0];progress=f[6];
      }
      return saved.frames[0][0]===0&&Math.abs(previous-saved.time)<.002;
    }
    capture(time,kart,force=false){
      if(time>600||this.frames.length>=6002||(!force&&time+1e-6<this.nextSample))return;
      const rounded=value=>Math.round(value*1000)/1000,last=this.frames.at(-1);
      if(last&&rounded(time)<=last[0])return;
      this.frames.push([rounded(time),rounded(kart.x),rounded(kart.y),rounded(kart.heading),rounded(kart.elevation),rounded(kart.airHeight),Math.max(last?.[6]??-Infinity,rounded(kart.progress))]);
      this.nextSample=time+.1;
    }
    pose(time){
      if(!this.saved||time>this.saved.time)return null;
      const frames=this.saved.frames;
      let low=0,high=frames.length-1;
      while(low+1<high){const mid=(low+high)>>1;if(frames[mid][0]<=time)low=mid;else high=mid;}
      const a=frames[low],b=frames[high],alpha=clamp((time-a[0])/(b[0]-a[0]),0,1);
      return {x:lerp(a[1],b[1],alpha),y:lerp(a[2],b[2],alpha),heading:a[3]+angleDelta(a[3],b[3])*alpha,elevation:lerp(a[4],b[4],alpha),airHeight:lerp(a[5],b[5],alpha),progress:lerp(a[6],b[6],alpha)};
    }
    timeAtProgress(progress){
      if(!this.saved)return null;
      const frames=this.saved.frames;if(progress<=frames[0][6])return 0;
      let low=0,high=frames.length-1;
      while(low+1<high){const mid=(low+high)>>1;if(frames[mid][6]<progress)low=mid;else high=mid;}
      const a=frames[low],b=frames[high],span=b[6]-a[6];
      return lerp(a[0],b[0],span>0?clamp((progress-a[6])/span,0,1):0);
    }
    complete(time,recoveries=0){
      if(recoveries||this.saved&&time>=this.saved.time)return null;
      const saved={time,savedAt:Date.now(),frames:this.frames};return RaceGhost.valid(saved)?saved:null;
    }
  }
  class Kart {
    constructor(driver,index=0,isAI=false){this.driver=driver;this.index=index;this.isAI=isAI;this.radius=19;}
    reset(track,slot=this.index){
      this.decoySide=1;this.decoyFlash=0;this.decoySaved="";
      this.magnetPulls=0;this.magnetFlash=0;
      this.zone=null;this.gatePasses=[];this.lineStep=0;this.lineLap=-1;this.gliding=false;this.magnetTimer=this.decoyTimer=this.tornadoSpin=this.tornadoCast=this.tornadoHits=this.tornadoWarning=0;
      this.exitDrift=this.heldTurn=this.kerbTimer=this.impactTimer=this.passTimer=0;
      const {s,offset}=data.gridSlot(track,slot),p=track.at(s,offset);
      Object.assign(this,{x:p.x,y:p.y,elevation:p.elevation,slope:p.slope,heading:p.heading,velocityHeading:p.heading,speed:0,steer:0,visualSteer:0,
        spinTimer:0,boostTimer:0,quayTimer:0,padIndex:-1,starTimer:0,starFlash:0,starRoll:0,invincibleTimer:0,driftTimer:0,driftDirection:0,drifting:false,
        coins:0,item:null,itemCharges:1,reserveItem:null,reserveCharges:1,pendingItem:null,pendingReserve:null,itemRoulette:0,defending:false,guardFlash:0,waveTimer:0,waveHit:false,finished:false,finishTime:0,lap:0,lapTimes:[],lapStarted:0,
        progress:s,raceDistance:s,nextGate:track.length/12,gateCount:0,lastS:p.s,lastX:p.x,lastY:p.y,
        road:track.nearest(p.x,p.y),aiRoute:null,aiChoiceLap:-1,foundPath:false,routeHintLap:-1,wrongWay:0,offroad:false,boosts:0,recoveries:0,stuckTime:0,hop:0,
        airHeight:0,airVelocity:0,rampCooldown:0,rampFlight:false,surface:"asphalt",shortcut:false,speedFactor:1,aiLane:offset*.72,aiItemTime:2+slot*.37,
        yawRate:0,steeringAngle:0,reverseHold:0,slipAngle:0,longitudinalAcceleration:0,lateralAcceleration:0,wheelTravel:0,previousPose:null,
        aiProfile:DIFFICULTIES.normal,aiPlanTimer:0,aiPlanLane:0,aiTargetLane:offset,aiDriftCooldown:0,aiHazardSpeed:Infinity,
        slipstream:0,slipstreamTarget:null,gear:1,rpm:1200,shiftTimer:0,throttle:0,braking:false,
        driftHeld:false,driftPressed:false,failedLanding:false,tricks:0,landingTimer:0,boostKind:"",overtakes:0,blocks:0});
      this.clearTrick();
    }
    clearTrick(){
      this.trickLevel=0;
      this.trickTime=0;
      this.trickLocked=false;
    }
    get trick(){return airTricks[this.trickLevel];}
    get trickComplete(){return Boolean(this.trick&&this.trickTime>=this.trick.duration);}
    get landingAngle(){
      return this.failedLanding&&this.spinTimer>0?TAU*smooth(1-this.spinTimer/landingSpinDuration):0;
    }
    airbornePose(){
      return this.trick&&!this.trickComplete?trickPose(this.trickLevel,this.trickTime):null;
    }
    updateTrick(dt){
      if(this.spinTimer||this.finished)return;
      if(!this.trickLevel){
        if(!this.driftPressed)return;
        this.trickLevel=1;
      }
      if(!this.driftHeld)this.trickLocked=true;
      this.trickTime+=dt;
      while(!this.trickLocked&&this.trickLevel<3&&this.trickTime+1e-9>=airTricks[this.trickLevel+1].hold){
        this.trickLevel++;
      }
      if(this.trickTime+1e-9>=this.trick.duration)this.trickTime=this.trick.duration;
    }
    land(held){
      this.gliding=false;
      this.rampFlight=false;
      this.airVelocity=0;
      this.landingTimer=.32;
      if(this.trick&&!this.trickComplete){
        // A bad landing is a driving error even on protected launch ramps.
        this.cancelDrift();
        this.exitDrift=0;
        this.yawRate=0;
        this.boostTimer=this.quayTimer=0;
        this.boostKind="";
        this.failedLanding=true;
        this.spinTimer=landingSpinDuration;
        this.speed*=.65;
      }else if((this.trickComplete||held)&&this.speed>120&&!this.spinTimer){
        this.boostTimer=Math.max(this.boostTimer,this.trickComplete?1.1:.45);
        this.boostKind=this.trickComplete?"TRICK-TURBO":"LANDINGSTURBO";
        if(this.trickComplete)this.tricks++;
        this.boosts++;
      }
      this.clearTrick();
    }
    cancelDrift(){this.drifting=false;this.driftTimer=0;this.driftDirection=0;}
    shadowBoost(returning){
      const seconds=returning?1.25:1.45;
      if(this.boostTimer<seconds){
        this.boostTimer=seconds;
        this.boostKind=returning?"RETURTURBO":"SKYGGETURBO";
        this.boosts++;
      }
    }
    blockWithShadow(name){
      if(!this.decoyTimer||this.finished)return false;
      this.decoyTimer=0;this.decoyFlash=.85;this.decoySaved=name;
      this.blocks++;
      return true;
    }
    get shadowOffset(){
      const unfold=smooth(clamp(Math.min(6-this.decoyTimer,this.decoyTimer)/.42,0,1));
      return {side:this.decoySide*99*unfold,forward:108*unfold,unfold};
    }
    applySpin(duration=.85){
      if(this.starTimer>0||this.invincibleTimer>0||this.finished)return false;
      this.exitDrift=0;this.cancelDrift();this.defending=false;this.clearTrick();this.failedLanding=false;this.yawRate=0;this.starRoll=0;this.tornadoSpin=0;this.waveHit=false;this.spinTimer=duration;this.invincibleTimer=duration+1.3;this.speed*=.38;this.coins=Math.max(0,this.coins-2);
      return true;
    }
    releaseDrift(){
      const {boost,name}=driftStages[driftLevel(this.driftTimer)];
      if(this.drifting&&boost){this.boostTimer=Math.max(this.boostTimer,boost);this.boostKind=name;this.boosts++;}
      this.exitDrift=this.drifting&&!this.isAI?.26:0;this.cancelDrift();return boost;
    }
    recover(track){
      this.exitDrift=this.heldTurn=0;this.gliding=false;
      const safe=Math.min(this.raceDistance,this.nextGate-12),p=track.at(safe);
      this.raceDistance=safe;this.progress=safe;
      this.x=p.x;this.y=p.y;this.elevation=p.elevation;this.slope=p.slope;this.heading=p.heading;this.velocityHeading=p.heading;
      this.lastS=p.s;this.lastX=p.x;this.lastY=p.y;this.road=track.nearest(p.x,p.y);
      this.airHeight=0;this.airVelocity=0;this.rampFlight=false;this.rampCooldown=0;this.speed=50;this.yawRate=0;this.steer=0;this.visualSteer=0;this.steeringAngle=0;this.reverseHold=0;this.slipAngle=0;
      this.defending=false;this.clearTrick();this.failedLanding=false;this.driftPressed=false;this.landingTimer=0;this.driftHeld=false;
      this.previousPose=null;this.braking=false;this.longitudinalAcceleration=0;this.lateralAcceleration=0;this.invincibleTimer=1.8;this.spinTimer=0;this.starRoll=0;this.tornadoSpin=0;this.waveHit=false;this.cancelDrift();this.slipstream=0;this.slipstreamTarget=null;this.gear=1;this.rpm=1200;this.shiftTimer=0;this.recoveries++;this.stuckTime=0;
    }
    rideRamp(ramp,lane,canLaunch,gap=false){
      const offset=this.road.s-ramp.s;
      if(offset < -ramp.run||offset>22||Math.abs(lane)>ramp.halfWidth||this.airHeight||this.rampCooldown)return false;
      const t=clamp(1+offset/ramp.run,0,1);
      const rise=data.rampHeight(ramp,t);
      if(offset<0||!canLaunch){
        this.elevation=this.road.elevation+rise;
        this.slope+=2*ramp.rise*t/ramp.run;
        return false;
      }
      this.elevation=this.road.elevation;
      this.airHeight=rise;
      this.airVelocity=ramp.launch*(gap?1:lerp(.86,1.04,clamp((this.speed-200)/640,0,1)));
      this.rampFlight=!gap;
      this.rampCooldown=2;
      if(this.driftPressed)this.updateTrick(0);
      return true;
    }
    velocity(){return {x:Math.cos(this.velocityHeading)*this.speed,y:Math.sin(this.velocityHeading)*this.speed};}
    setVelocity(x,y){
      // Keep speed signed for reverse, while preserving lateral collision momentum.
      const magnitude=Math.hypot(x,y),sign=x*Math.cos(this.heading)+y*Math.sin(this.heading)<0?-1:1;
      this.speed=magnitude*sign;
      if(magnitude>.001)this.velocityHeading=Math.atan2(y*sign,x*sign);
    }
    updateDrivetrain(dt,throttle){
      // Automatic gearbox with hysteresis: engine feedback follows load and each shift.
      const limits=[.24,.42,.60,.79,1.12],speed=Math.abs(this.speed);
      this.throttle=throttle;this.shiftTimer=Math.max(0,this.shiftTimer-dt);
      if(this.speed<-3){this.gear=-1;}
      else if(speed<3&&!throttle){this.gear=0;}
      else{
        if(this.gear<1)this.gear=1;
        if(!this.shiftTimer){
          const before=this.gear;
          if(this.gear<5&&speed>this.driver.maxSpeed*limits[this.gear-1]*.97)this.gear++;
          else if(this.gear>1&&speed<this.driver.maxSpeed*limits[this.gear-2]*.78)this.gear--;
          if(before!==this.gear)this.shiftTimer=.18;
        }
      }
      const limit=this.gear<0?95:this.driver.maxSpeed*limits[Math.max(0,this.gear-1)];
      let target=1200+clamp(speed/limit,0,1.05)*6400+throttle*400;
      if(this.airHeight>0||this.spinTimer>0)target=Math.max(target,1200+throttle*6400);
      if(this.shiftTimer>0)target*=.84;
      this.rpm=lerp(this.rpm,clamp(target,1200,8200),1-Math.exp(-12*dt));
    }
    driftYaw(speed,brake){
      // A sustained slide follows the driver's steering and momentum only.
      const side=this.driftDirection,lock=this.steer*side;
      const response=clamp(speed/375,.55,1.22)*this.driver.handling/2.5;
      return side*((.27+.47*lock)*response+brake*.36);
    }
    update(dt,input,track){
      this.previousPose={x:this.x,y:this.y,elevation:this.elevation,heading:this.heading,airHeight:this.airHeight};
      const returning=this.decoyTimer>0&&this.decoyTimer<=dt+1e-9;
      for(const key of ["magnetTimer","magnetFlash","decoyTimer","decoyFlash","spinTimer","boostTimer","quayTimer","starTimer","starFlash","invincibleTimer","hop","rampCooldown","guardFlash","waveTimer","tornadoCast","landingTimer","kerbTimer","impactTimer","passTimer"])this[key]=Math.max(0,this[key]-dt);
      if(returning){this.decoyTimer=0;this.shadowBoost(true);}
      if(!this.spinTimer){this.failedLanding=false;this.starRoll=0;this.tornadoSpin=0;this.waveHit=false;}
      this.driftPressed=Boolean(input.drift&&!this.driftHeld);
      this.driftHeld=Boolean(input.drift);
      const throttle=clamp(Number(input.accelerate)||0,0,1),brake=clamp(Number(input.brake)||0,0,1)*(this.drifting&&input.drift?.55:1),steer=clamp(Number(input.steer)||0,-1,1);
      this.braking=brake>0&&this.speed>0;
      const oldVelocity=this.velocity(),oldSpeed=this.speed,grounded=this.airHeight===0&&this.airVelocity<=0;
      const zone=track.zoneAt?.(this.road.s)||null;
      if(grounded&&zone==="glide"&&this.zone!==zone&&this.speed>170&&!this.spinTimer){
        this.airVelocity=244;this.airHeight=1;this.gliding=true;
      }
      this.zone=zone;
      const branch=track.routeAt(this.road);
      this.surface=branch?.surface||track.surfaceAt(this.road.s);
      this.shortcut=track.isShortcut(this.road);this.offroad=!track.onPavement(this.road)&&!this.shortcut;
      const ratio=clamp(Math.abs(this.speed)/this.driver.maxSpeed,0,1.5);
      // Quick countersteer and centering; gentler turn-in at high speed on digital controls.
      const digital=!this.isAI&&!input.analogSteer&&Math.abs(steer)===1;
      const reversing=this.steer*steer<0;
      this.heldTurn=digital&&!reversing?(this.heldTurn||0)+dt:0;
      const response=(1.16-this.driver.weight*.16)*(this.surface==="ice"?.8:1);
      const steerRate=digital?(reversing?32:22)*response:!this.isAI&&!steer?26*response:reversing?21:Math.abs(steer)<Math.abs(this.steer)?14:10-ratio*2;
      this.steer=lerp(this.steer,steer,1-Math.exp(-steerRate*dt));
      const boosting=this.boostTimer>0||this.starTimer>0;
      const tow=grounded&&!this.offroad&&this.speed>0?this.slipstream:0;
      const top=(this.driver.maxSpeed+this.coins*2.5)*this.speedFactor+(boosting?boostPower(this):0)+tow*22;
      let vx=oldVelocity.x,vy=oldVelocity.y;
      if(this.spinTimer>0){
        vx*=Math.exp(-1.8*dt);vy*=Math.exp(-1.8*dt);this.yawRate=0;
      }else{
        // A light brake tightens an established drift; it no longer cancels it.
        const brakeDrift=this.drifting&&this.speed>150&&brake<.85;
        const wants=grounded&&input.drift&&(!brake||brakeDrift)&&!this.offroad&&this.speed>130&&(this.drifting||Math.abs(this.steer)>.22);
        if(wants){
          if(!this.drifting){this.driftDirection=Math.sign(this.steer);this.hop=.25;}
          this.drifting=true;
          // Charge only a real slide through a turn, rather than a held button on a straight.
          if(Math.abs(this.slipAngle)>.1&&this.steer*this.driftDirection>-.35)this.driftTimer=clamp(this.driftTimer+dt,0,2.4);
        }else if(this.drifting&&grounded){
          if(brake||this.speed<120||this.offroad)this.cancelDrift();else this.releaseDrift();
        }
        const slide=!this.isAI&&grounded&&(this.drifting||this.exitDrift>0);
        const c=Math.cos(this.heading),s=Math.sin(this.heading);
        let forward=vx*c+vy*s,lateral=-vx*s+vy*c;
        // During a controlled slide the driven wheels propel the kart along
        // its travel direction. Projecting on the nose every tick loses speed.
        if(slide){forward=this.speed;lateral=0;}
        const surfaceGrip=this.offroad?.55:this.surface==="ice"?.55:this.surface==="dirt"?.79:1;
        const traction=TRACTION*(zone==="magnet"?1.24:zone==="water"?.83:1)*surfaceGrip*(.92+this.driver.handling*.032);
        let drive=0;
        if(grounded){
          if(brake){
            if(forward>4){drive=-715*SPEED_SCALE*brake;this.reverseHold=0;}
            else{
              if(forward>0)forward=0;
              this.reverseHold+=dt;
              if(this.reverseHold>=.25)drive=-this.driver.acceleration*.62*brake;
            }
          }else{
            this.reverseHold=0;
            if(throttle||boosting)drive=forward<-4?470*(throttle||1):(this.driver.acceleration+(boosting?385*SPEED_SCALE:0)+tow*30)*(boosting?1:throttle)*Math.max(.25,1-.59*(Math.max(0,forward)/top)**2);
          }
          const resistance=8*SPEED_SCALE+Math.abs(forward)*((throttle||boosting)?.08:.28)+forward*forward*.00015/SPEED_SCALE;
          if(forward>=top&&drive>0)drive=Math.min(drive,resistance);
          const slowdown=Math.min(Math.abs(forward),resistance*dt);
          forward-=Math.sign(forward)*slowdown;
          // Hills load the engine; the reverse input always brakes before selecting reverse.
          // The wet stretch behind the waterfall rewards saving a turbo.
          if(this.surface==="dirt"&&!boosting&&Math.abs(this.road.s-branch.mid)<115)forward*=Math.exp(-.48*dt);
          const hill=-this.slope*(zone==="magnet"?25:100);
          if(zone==="water")forward*=Math.exp(-.19*dt);
          const powered=forward+(clamp(drive,-traction,traction)+hill)*dt;
          forward=brake&&drive<0&&forward>0?Math.max(0,powered):throttle&&forward<0?Math.min(0,powered):powered;
          if(forward>top)forward=top+(forward-top)*Math.exp(-3*dt);
          forward=Math.max(-95,forward);
        }
        // Taps make a small line correction. Sustained lock opens up for hairpins.
        const tapLock=.56-.19*clamp(ratio,0,1);
        const lock=digital&&!input.drift?lerp(tapLock,1,clamp((this.heldTurn-.13)/.24,0,1)):1;
        this.steeringAngle=this.steer*lock*.62/(1+Math.abs(forward)/300*.95);
        let requestedYaw=forward/62*Math.tan(this.steeringAngle)*(this.driver.handling/2.5);
        if(slide&&this.drifting)requestedYaw=this.driftYaw(forward,brake);
        else if(this.drifting)requestedYaw+=this.driftDirection*.32*clamp(forward/200,0,1);
        // A bicycle steering model bounded by the tyres' lateral acceleration budget.
        const yawLimit=traction/Math.max(80,Math.abs(forward))*(this.drifting?1.12:1);
        requestedYaw=clamp(requestedYaw,-yawLimit,yawLimit);
        if(!grounded)requestedYaw=this.steer*(this.gliding?1.32:.18);
        this.yawRate=lerp(this.yawRate,requestedYaw,1-Math.exp(-(grounded?(this.isAI?9:(steer?20:27)*response):3)*dt));
        const rotation=this.yawRate*dt;
        if(slide){
          const travel=this.velocityHeading+rotation;
          const side=this.driftDirection;
          const slip=this.drifting?side*(.29+this.steer*side*.14+(this.surface==="ice"?.085:0)):0;
          const settle=this.drifting?9:17;
          this.heading+=rotation+angleDelta(this.heading,this.velocityHeading+slip)*(1-Math.exp(-settle*dt));
          const scrub=this.drifting?.055+.16*Math.abs(this.yawRate):0;
          const pace=forward*Math.exp(-dt*(this.offroad?2.1:scrub));
          vx=pace*Math.cos(travel);vy=pace*Math.sin(travel);
          this.exitDrift=Math.max(0,this.exitDrift-dt);
        }else{
          this.heading+=rotation;
          // Rotate the body axes without rotating its momentum. Tyres then pull the velocity
          // toward the new heading, with less rear grip during drift and on ice.
          const bodyForward=forward*Math.cos(rotation)+lateral*Math.sin(rotation);
          lateral=-forward*Math.sin(rotation)+lateral*Math.cos(rotation);forward=bodyForward;
          if(this.gliding){
            lateral*=Math.exp(-6*dt);
            forward*=Math.exp(-(.025+brake*.33)*dt);
          }
          if(grounded){
            const driftSlip=this.drifting?this.driftDirection*(.14+this.steer*this.driftDirection*.095):0;
            const targetLateral=-Math.abs(forward)*driftSlip;
            const grip=(this.drifting?7.6:this.landingTimer?18:this.surface==="ice"?13.5:15)*surfaceGrip;
            // Braking/acceleration and cornering share the available tyre grip.
            const remainingGrip=Math.sqrt(Math.max(0,traction*traction-Math.min(Math.abs(drive),traction*.9)**2));
            lateral+=clamp((targetLateral-lateral)*(1-Math.exp(-grip*dt)),-remainingGrip*dt,remainingGrip*dt);
            if(this.drifting)forward*=Math.exp(-.055*dt);
            if(this.offroad) {const drag=Math.exp(-(boosting?.15:2.1)*dt);forward*=drag;lateral*=drag;}
          }
          const nc=Math.cos(this.heading),ns=Math.sin(this.heading);
          vx=forward*nc-lateral*ns;vy=forward*ns+lateral*nc;
        }
      }
      if(this.rampFlight&&!this.spinTimer){
        // Bend the flight path with the course without snapping to its centre.
        // Steer to change lanes, release to settle parallel to the road.
        const heading=Math.atan2(vy,vx),pace=Math.hypot(vx,vy);
        const tangent=track.at(this.road.s+pace*.24).heading;
        const turn=angleDelta(heading,tangent+this.steer*.23)*(1-Math.exp(-4*dt));
        const path=heading+turn;
        vx=pace*Math.cos(path);vy=pace*Math.sin(path);
        this.heading+=angleDelta(this.heading,path)*(1-Math.exp(-7*dt));
      }
      this.setVelocity(vx,vy);
      this.x+=vx*dt;this.y+=vy*dt;
      this.road=track.nearest(this.x,this.y,this.road?.index);this.elevation=this.road.elevation;this.slope=this.road.slope;this.shortcut=track.isShortcut(this.road);this.offroad=!track.onPavement(this.road)&&!this.shortcut;
      if(this.shortcut){if(this.boostTimer<.28)this.boostKind="GENVEJ";this.boostTimer=Math.max(this.boostTimer,.28);}
      if(this.airHeight>0||this.airVelocity>0){
        if(this.gliding){
          const lift=zone==="glide"?clamp((this.speed-240)*.48,-55,74)-this.airHeight*.34:-152;
          this.airVelocity=lerp(this.airVelocity,lift-218*brake,1-Math.exp(-2.2*dt));
        }else this.airVelocity-=(zone==="water"?146:280)*dt;
        const height=this.airHeight+this.airVelocity*dt;
        // Count only the airborne fraction of the final physics step.
        this.updateTrick(height<0?this.airHeight/-this.airVelocity:dt);
        this.airHeight=Math.max(0,height);
        if(!this.airHeight)this.land(input.drift);
      }
      if(grounded&&!this.shortcut&&Math.abs(this.road.distance-roadWidth(track,this.road.s))<10&&this.speed>120)this.kerbTimer=.09;
      const wall=track.corridor(this.road);
      const excess=this.road.distance-clamp(this.road.distance,wall.min||0,wall.limit);
      if(excess){
        const side=Math.sign(this.road.lateral);
        this.x+=Math.sin(this.road.heading)*side*excess;this.y-=Math.cos(this.road.heading)*side*excess;
        const normal=side*Math.sign(excess);
        const nx=-Math.sin(wall.heading)*normal,ny=Math.cos(wall.heading)*normal,outward=vx*nx+vy*ny;
        // Remove only momentum into the barrier; glancing contacts retain forward speed.
        if(outward>75)this.impactTimer=.25;
        if(outward>0)this.setVelocity(vx-nx*outward*1.08,vy-ny*outward*1.08);
        this.road=track.nearest(this.x,this.y,this.road.index);this.elevation=this.road.elevation;this.slope=this.road.slope;
      }
      const route=track.routeAt(this.road);
      if(route)this.slope=route.at(this.road.s).slope;
      const finalVelocity=this.velocity(),ax=(finalVelocity.x-oldVelocity.x)/dt,ay=(finalVelocity.y-oldVelocity.y)/dt;
      this.longitudinalAcceleration=lerp(this.longitudinalAcceleration,ax*Math.cos(this.heading)+ay*Math.sin(this.heading),1-Math.exp(-8*dt));
      this.lateralAcceleration=lerp(this.lateralAcceleration,-ax*Math.sin(this.heading)+ay*Math.cos(this.heading),1-Math.exp(-8*dt));
      this.slipAngle=angleDelta(this.heading,this.velocityHeading);this.wheelTravel+=(oldSpeed+this.speed)*.5*dt;
      this.updateDrivetrain(dt,boosting?1:throttle);
      const alongRoad=finalVelocity.x*Math.cos(this.road.heading)+finalVelocity.y*Math.sin(this.road.heading);
      this.wrongWay=alongRoad<-65?this.wrongWay+dt:Math.max(0,this.wrongWay-dt*3);
      this.stuckTime=this.isAI&&Math.abs(this.speed)<45?this.stuckTime+dt:0;
      if(this.stuckTime>2.5)this.recover(track);
      this.visualSteer=lerp(this.visualSteer,this.steer,1-Math.exp(-10*dt));
    }
  }
  // Passing side, risk appetite and collection priority stay fixed throughout a race.
  const styles={
    max:[1,.50,1], luna:[-1,.72,.95], freja:[1,.38,1.35], otto:[-1,.85,.7],
    nova:[-1,.26,1.4], bjorn:[1,.14,.8], alma:[-1,.47,1.17], storm:[1,.96,.6]
  };
  class RaceAI {
    constructor(){this.plans=new WeakMap();}
    planFor(track){
      let plan=this.plans.get(track);if(plan)return plan;
      const count=track.samples.length,span=Math.max(1,Math.round(28/track.step));
      plan=track.samples.map((p,i)=>angleDelta(track.samples[mod(i-span,count)].heading,track.samples[mod(i+span,count)].heading)/(2*span*track.step));
      this.plans.set(track,plan);return plan;
    }
    curvature(track,s){
      const plan=this.planFor(track),position=mod(s,track.length)/track.step,index=Math.floor(position);
      return lerp(plan[index],plan[(index+1)%plan.length],position-index);
    }
    laneFor(kart,track,race,ideal,allowPickups=true){
      kart.aiHazardSpeed=Infinity;if(!race)return ideal;
      const [side,risk,collect]=styles[kart.driver.id]||styles.max;
      let passing=false,cover=null;
      const hazards=[],ahead=s=>mod(s-kart.road.s+track.length/2,track.length)-track.length/2;
      for(const other of race.karts){
        if(other===kart||other.finished)continue;
        const gap=ahead(other.road.s);
        if(gap>25&&gap<285&&kart.speed>other.speed&&Math.abs(ideal-other.road.lateral)<95)passing=true;
        if(gap<-85&&gap>-220&&risk<.5&&other.speed>kart.speed)cover=other.road.lateral;
        if(gap>-45&&gap<320)hazards.push({gap,lateral:other.road.lateral,radius:84-20*risk});
      }
      for(const obstacle of track.obstacles){
        const gap=ahead(obstacle.s);if(gap<-35||gap>400)continue;
        const arrival=race.elapsed+Math.max(0,gap)/Math.max(100,kart.speed);
        hazards.push({gap,lateral:track.obstacleOffset(obstacle,arrival),radius:obstacle.radius+kart.radius+17});
      }
      for(const trap of race.traps){
        const road=trap.road||(trap.road=track.nearest(trap.x,trap.y)),gap=ahead(road.s);
        if(gap>-25&&gap<320)hazards.push({gap,lateral:road.lateral,radius:45});
      }
      for(const hazard of hazards)if(hazard.gap>=0&&hazard.gap<130&&Math.abs(kart.road.lateral-hazard.lateral)<hazard.radius){
        kart.aiHazardSpeed=Math.min(kart.aiHazardSpeed,Math.sqrt(160*160+500*Math.max(0,hazard.gap-40)));
      }
      let pickup=null,pickupScore=0;
      const consider=(objects,priority)=>{
        for(const object of objects){
          if(object.cooldown>0)continue;
          const gap=ahead(object.s);if(gap<-25||gap>380)continue;
          // Pickups already carry their arc position and heading; avoid a
          // full road search in every rival's planning tick.
          const center=track.at(object.s),lateral=(object.y-center.y)*Math.cos(object.heading)-(object.x-center.x)*Math.sin(object.heading);
          const score=priority-gap*.002-Math.abs(lateral-ideal)*.008;
          if(score>pickupScore){pickupScore=score;pickup=lateral;}
        }
      };
      if(allowPickups){
        consider(track.boostPads,2.5);
        if(!kart.item&&!kart.itemRoulette)consider(race.itemBoxes,3);
        if(kart.coins<10)consider(race.coins,2);
      }
      const width=roadWidth(track,kart.road.s);
      const candidates=[ideal,kart.aiPlanLane,ideal-85,ideal+85,-width*.56,0,width*.56];
      if(pickup!==null)candidates.push(pickup);
      let best=ideal,bestCost=Infinity;
      for(const lane of candidates){
        let cost=Math.abs(lane-ideal)*.015+Math.abs(lane-kart.aiPlanLane)*.008;
        if(pickup!==null)cost+=Math.abs(lane-pickup)*.045*collect;
        if(passing)cost+=Math.abs(lane-ideal-side*95)*(.01+.018*risk);
        else if(cover!==null)cost+=Math.abs(lane-cover)*.026;
        for(const hazard of hazards){
          const separation=Math.abs(lane-hazard.lateral);
          if(separation<hazard.radius)cost+=(1-separation/hazard.radius)*(hazard.gap<180?12:7);
        }
        if(cost<bestCost){best=lane;bestCost=cost;}
      }
      return clamp(best,-width*.72,width*.72);
    }
    chooseRoute(kart,track,race){
      const turbo=kart.boostTimer>.4||kart.starTimer>.4||["tripleTurbo","mushroom","star"].includes(kart.item);
      const full=Boolean(kart.item&&kart.reserveItem),chasing=kart.rank>=4;
      const traffic=(race?.karts||[]).filter(k=>k!==kart&&!k.finished&&k.progress>kart.progress&&k.progress-kart.progress<480);
      let best=null,score=0;
      for(const r of track.routes){
        const busy=traffic.filter(k=>k.aiRoute===r||track.routeAt(k.road)===r).length;
        const crossing=Math.max(0,-kart.road.lateral*r.side)/roadWidth(track,kart.road.s);
        const handling=kart.driver.handling-2.5;
        let value=.55+handling+(turbo?.35:0)+(chasing?.2:0);
        if(r.gap){
          // Never send a struggling driver across water to make up places.
          if(kart.aiProfile===DIFFICULTIES.relaxed||kart.speed<r.gap.minSpeed||kart.spinTimer||kart.offroad||race?.incoming(kart))continue;
          if(kart.aiProfile!==DIFFICULTIES.expert&&!turbo&&kart.speed<335)continue;
          value=(chasing?.75:.05)+(turbo?.45:0)+handling+(kart.aiProfile===DIFFICULTIES.expert?.35:0);
        }else if(r.bonus){
          value=full?-.8:!kart.item?.85:.22;
          if(chasing&&!full)value+=.35;
        }else if(r.surface==="ice")value+=handling-.25;
        else if(r.hidden&&!turbo)value-=.48;
        const risk=(styles[kart.driver.id]||styles.max)[1];
        value+=(risk-.5)*.4-busy*(1.32-risk*.44)-crossing*.85;
        if(value>score){best=r;score=value;}
      }
      return best;
    }
    shouldUseItem(kart,race,cornerSpeed,cruise){
      if(!kart.item||kart.aiItemTime>0||kart.spinTimer>0||kart.airHeight>0)return false;
      if(kart.item==="mushroom"||kart.item==="tripleTurbo")return kart.boostTimer<.1&&cornerSpeed>cruise*.94&&!kart.offroad;
      if(kart.item==="star")return kart.starTimer<.1;
      if(!race)return true;
      if(kart.item==="magnet")return !kart.magnetTimer;
      if(kart.item==="decoy")return !kart.decoyTimer&&Boolean(race.incoming(kart)||!kart.boostTimer||kart.aiItemTime<-3);
      if(kart.item==="tornado")return race.karts.some(k=>!k.finished&&!k.starTimer&&
        k.progress>kart.progress&&k.progress-kart.progress<1700&&Math.abs(k.road.lateral-kart.road.lateral)<storm.radius+80);
      if(kart.item==="horn")return Boolean(race.incoming(kart)||race.karts.some(k=>k!==kart&&distance(k,kart)<160));
      const rivals=race.karts.filter(k=>k!==kart&&!k.finished&&k.starTimer<=0&&k.invincibleTimer<=0);
      if(kart.item==="lightning")return rivals.length>0;
      if(kart.item==="redShell"){
        const target=race.karts.filter(k=>k!==kart&&!k.finished&&k.progress>kart.progress).sort((a,b)=>a.progress-b.progress)[0];
        return Boolean(target&&target.starTimer<=0&&target.invincibleTimer<=0);
      }
      if(kart.item==="banana")return rivals.some(k=>kart.progress-k.progress>0&&kart.progress-k.progress<300&&Math.abs(k.road.lateral-kart.road.lateral)<60);
      return rivals.some(k=>k.progress>kart.progress&&distance(k,kart)<650&&Math.abs(angleDelta(kart.heading,Math.atan2(k.y-kart.y,k.x-kart.x)))<.4);
    }
    inputFor(kart,track,race=null,dt=STEP){
      const profile=kart.aiProfile||DIFFICULTIES.normal,speed=Math.max(0,kart.speed),lookahead=80+speed*.34;
      const bend=this.curvature(track,kart.road.s+lookahead);
      const cruise=(kart.driver.maxSpeed+kart.coins*2.5)*kart.speedFactor+(kart.boostTimer>0||kart.starTimer>0?boostPower(kart):0)+kart.slipstream*22;
      let targetSpeed=cruise,cornerSpeed=Infinity;
      // Brake for the tightest upcoming corner, including reduced grip on future ice.
      for(let ahead=0;ahead<=900;ahead+=100){
        const s=kart.road.s+ahead,grip=track.surfaceAt(mod(s,track.length))==="ice"?.245:1;
        const limit=Math.sqrt(TRACTION*profile.cornerGrip*grip/Math.max(.0001,Math.abs(this.curvature(track,s))));
        cornerSpeed=Math.min(cornerSpeed,limit);
        targetSpeed=Math.min(targetSpeed,Math.sqrt(limit*limit+2*375*Math.max(0,ahead-80)));
      }
      // Airborne momentum cannot follow a curved road. Set up a controlled take-off
      // rather than arriving at a ramp at boost speed and running wide on landing.
      let launchAhead=false;
      for(const ramp of track.ramps){
        const gap=mod(ramp.s-kart.road.s+track.length/2,track.length)-track.length/2;
        if(gap<0||gap>675)continue;
        let landingBend=0;for(let ahead=0;ahead<=700;ahead+=100)landingBend=Math.max(landingBend,Math.abs(this.curvature(track,ramp.s+ahead)));
        const launchSpeed=clamp(Math.sqrt(roadWidth(track,ramp.s)*.85/Math.max(.0001,landingBend*.66)),300,510);
        targetSpeed=Math.min(targetSpeed,Math.sqrt(launchSpeed*launchSpeed+750*Math.max(0,gap-80)));
        if(gap<180)launchAhead=true;
      }
      kart.aiPlanTimer-=dt;kart.aiDriftCooldown=Math.max(0,kart.aiDriftCooldown-dt);
      if(kart.aiPlanTimer<=0){
        const ideal=launchAhead?0:kart.aiLane*.67+clamp(bend*750,-1,1)*roadWidth(track,kart.road.s)*.36;
        const safePickup=!launchAhead&&kart.airHeight===0&&kart.surface!=="ice"&&Math.abs(bend)<.0018;
        kart.aiPlanLane=this.laneFor(kart,track,race,ideal,safePickup);kart.aiPlanTimer=.14;
      }
      kart.aiTargetLane=lerp(kart.aiTargetLane,kart.aiPlanLane,1-Math.exp(-5*dt));
      targetSpeed=Math.min(targetSpeed,kart.aiHazardSpeed);
      // Plan once on the approach. After the divider, follow the lane we
      // actually entered, even if another driver knocked us off our line.
      const here=kart.road.s,actual=track.routeAt(kart.road),fork=track.routes[0];
      if(kart.index>0&&kart.aiChoiceLap!==kart.lap&&here>=fork.start-580&&here<fork.start){
        kart.aiRoute=this.chooseRoute(kart,track,race);
        kart.aiChoiceLap=kart.lap;
      }
      const planned=kart.aiChoiceLap===kart.lap?kart.aiRoute:null;
      const entering=planned&&here>=planned.start-550&&here<planned.mid;
      const route=actual||(entering&&Math.abs(planned.offset(here))-planned.width<roadWidth(track,here)+26?planned:null);
      let target=track.at(here+lookahead,kart.aiTargetLane);
      if(kart.gliding){
        // Plan further ahead while flying. Brake to descend only for the exit.
        const ring=track.gates.find(g=>g.s>here&&g.s-here<900);
        target=track.at(here+lookahead*1.35,ring?.offset||0);
        if(here<track.length*.284)targetSpeed=cruise;
      }
      if(route){
        const ahead=Math.min(here+lookahead*.88,route.finish);
        // Line up progressively before the split, including from the far grid lane.
        target=ahead<route.start?track.at(ahead,route.offset(route.start)*clamp((ahead-route.start+550)/550,0,1)):route.at(ahead);
        const limit=route.bonus?cruise:route.gap?500:route.surface==="ice"?469:569;
        targetSpeed=Math.min(targetSpeed,limit);
        launchAhead=true;
      }
      const dx=target.x-kart.x,dy=target.y-kart.y;
      const trackingHeading=kart.heading+clamp(kart.slipAngle,-.6,.6)*.35;
      const delta=angleDelta(trackingHeading,Math.atan2(dy,dx));
      const yaw=2*speed*Math.sin(delta)/Math.max(60,Math.hypot(dx,dy))-(kart.drifting?kart.driftDirection*.32:0);
      const wheelAngle=Math.atan(62*yaw/Math.max(speed,60)*2.5/kart.driver.handling);
      const steer=clamp(wheelAngle*(1+speed/300*.95)/.62,-1,1);
      const unsafe=kart.offroad||(!route&&Math.abs(kart.road.lateral)>roadWidth(track,here)*.77);
      if(unsafe)targetSpeed=Math.min(targetSpeed,180);
      const brake=speed>targetSpeed+12?clamp((speed-targetSpeed-8)/65,0,1):false;
      let drift=!brake&&!unsafe&&!launchAhead&&kart.airHeight===0&&kart.surface!=="ice"&&speed>210&&kart.boostTimer<.1&&kart.aiDriftCooldown===0&&Math.abs(bend)>.00064&&Math.abs(steer)>.17;
      if(kart.drifting){
        drift=!brake&&!unsafe&&!launchAhead&&Math.sign(bend)===kart.driftDirection&&Math.abs(bend)>.00048&&kart.driftTimer<profile.driftCharge;
        if(!drift)kart.aiDriftCooldown=1.1;
      }
      if(kart.airHeight>0){
        // Rivals tap on ascent. A drift carried off a ramp needs a release first.
        drift=!kart.trickLevel&&!kart.driftHeld&&kart.airVelocity>125;
      }
      const defend=Boolean(race?.incoming(kart)&&["banana","shell","redShell"].includes(kart.item));
      return {steer,accelerate:brake?false:clamp((targetSpeed-speed)/24+.35,0,1),brake,
        drift,defend,itemPressed:!defend&&this.shouldUseItem(kart,race,cornerSpeed,cruise)};
    }
  }
  class Race {
    constructor(track,drivers=DRIVERS,options={}){
      this.track=track;this.drivers=drivers;this.options=options;this.ai=new RaceAI();this.lapTarget=3;
      this.state="ready";this.elapsed=0;this.countdown=3;this.karts=[];this.lastRankings=[];this.traps=[];this.tornadoes=[];this.shells=[];this.pulseImpacts=[];this.shockwaves=[];
      this.itemBoxes=[];this.coins=[];this.player=null;this.result=null;this.events=[];this.startCharge=0;this.startTooEarly=false;this.startPressedAt=null;this.lastLightningAt=-30;this.lapFeedback=null;this.ghost=null;
    }
    start(driverId){
      const driver=this.drivers.find(d=>d.id===driverId)||this.drivers[0];
      const entrants=[driver];
      for(const id of this.options.entrants||[]){
        const d=this.drivers.find(v=>v.id===id);
        if(d&&!entrants.includes(d))entrants.push(d);
      }
      const lineup=this.options.mode==="time"?[driver]:[...entrants,...this.drivers.filter(d=>!entrants.includes(d))];
      this.karts=lineup.map((d,i)=>new Kart(d,i,i>=entrants.length));
      this.humans=this.karts.slice(0,entrants.length);
      this.karts.forEach((k,i)=>{
        k.reset(this.track,lineup.length===1?0:i<entrants.length?7-i:i-entrants.length);
        k.startPressedAt=null;k.startCharge=0;k.startTooEarly=false;
        k.aiProfile=DIFFICULTIES[this.options.difficulty]||DIFFICULTIES.normal;
        k.speedFactor=k.isAI?k.aiProfile.speed:1;
        k.aiItemTime=k.aiProfile.itemDelay*(1.4-styles[k.driver.id][1]*.8)+i*.13;
      });
      this.player=this.karts[0];this.state="countdown";this.elapsed=0;this.countdown=3;this.result=null;this.events=[];this.lapFeedback=null;
      this.traps=[];this.tornadoes=[];this.shells=[];this.pulseImpacts=[];this.shockwaves=[];this.startCharge=0;this.startTooEarly=false;this.startPressedAt=null;this.lastLightningAt=-30;
      this.itemBoxes=this.options.mode==="time"?[]:this.track.itemBoxes.map(p=>({...p,cooldown:0}));
      this.coins=this.track.coins.map(p=>({...p,cooldown:0}));this.updateRankings();
      this.ghost=this.options.mode==="time"?new RaceGhost(this.options.ghost):null;this.ghost?.capture(0,this.player);
      if(this.options.mode==="time")this.giveItem(this.player,"tripleTurbo");
    }
    update(dt,input=EMPTY){
      if(this.state!=="countdown"&&this.state!=="racing")return;
      const controlFor=k=>Array.isArray(input)?input[k.index]||EMPTY:input;
      if(this.state==="countdown"){
        for(const k of this.humans){
          const cmd=controlFor(k),launch=this.options.autoGas?cmd.launch:cmd.accelerate;
          if(launch){
            if(k.startPressedAt===null){k.startPressedAt=this.countdown;k.startTooEarly=this.countdown>2.15;}
            k.startCharge+=dt;
          }else{k.startTooEarly=false;k.startCharge=0;k.startPressedAt=null;}
        }
        this.startCharge=this.player.startCharge;this.startTooEarly=this.player.startTooEarly;this.startPressedAt=this.player.startPressedAt;
        this.countdown=Math.max(0,this.countdown-dt);
        if(this.countdown===0){
          this.state="racing";
          for(const k of this.karts){
            if(k.isAI){k.boostTimer=k.aiProfile.startBoost;continue;}
            if(!k.startTooEarly&&k.startCharge>.18){
              k.boostTimer=clamp(1.65-Math.abs(k.startPressedAt-1.95)*.5,.65,1.65);k.boostKind="STARTTURBO";
              if(k===this.player)this.events.push("Startturbo! Find din linje");
            }
            if(k.startTooEarly){k.spinTimer=.65;if(k===this.player)this.events.push("For tidligt! Giv gas ved 2 næste gang");}
          }
        }
        return;
      }
      this.elapsed+=dt;
      this.updateSlipstreams(dt);
      this.itemBoxes.forEach(o=>o.cooldown=Math.max(0,o.cooldown-dt));this.coins.forEach(o=>o.cooldown=Math.max(0,o.cooldown-dt));
      this.karts.forEach(k=>{
        if(k.finished){k.speed*=Math.exp(-2*dt);return;}
        k.aiItemTime-=dt;
        const controls=k.isAI?this.ai.inputFor(k,this.track,this,dt):controlFor(k);
        k.update(dt,controls,this.track);
        if(k.itemRoulette>0){k.itemRoulette=Math.max(0,k.itemRoulette-dt);if(!k.itemRoulette){this.giveItem(k,k.pendingItem);this.giveItem(k,k.pendingReserve);k.pendingItem=null;k.pendingReserve=null;}}
        if(controls.itemPressed&&this.useItem(k,Boolean(!k.isAI&&(controls.lookBack||controls.brake))))k.aiItemTime=k.aiProfile.itemDelay*(1.4-styles[k.driver.id][1]*.8);
        k.defending=Boolean(controls.defend&&["banana","shell","redShell"].includes(k.item)&&!k.spinTimer&&k.airHeight<22);
      });
      const previousRank=this.player.rank;
      this.resolveKartCollisions();this.updateObjects(dt);this.karts.forEach(k=>this.updateKartProgress(k));this.updateRankings();
      if(this.player.rank<previousRank&&this.elapsed>2){this.player.overtakes+=previousRank-this.player.rank;this.player.passTimer=.55;}
      this.ghost?.capture(this.elapsed,this.player,this.player.finished);
      if(this.player.finished&&this.humans.every(k=>k.finished))this.finish();
    }
    updateKartProgress(k){
      if(k.finished)return;
      const road=this.track.nearest(k.x,k.y,k.road?.index),L=this.track.length;
      const ds=mod(road.s-k.lastS+L/2,L)-L/2,movement=Math.hypot(k.x-k.lastX,k.y-k.lastY);
      // Reject teleports and skipped sectors. Backwards travel subtracts distance.
      if(movement<45&&Math.abs(ds)<60){
        k.raceDistance+=ds;
        const line=this.track.racingLine;
        if(ds>0&&line&&k.lineLap!==k.lap){
          const marks=line.marks;
          if(k.lastS<marks[0]&&road.s>=marks[0])k.lineStep=0;
          const next=marks[k.lineStep];
          if(k.lastS<next&&road.s>=next){
            const valid=!k.spinTimer&&k.airHeight<12&&Math.abs(road.lateral-line.offset(next))<=line.halfWidth;
            k.lineStep=valid?k.lineStep+1:0;
            if(k.lineStep===marks.length){
              k.lineLap=k.lap;k.lineStep=0;
              k.boostTimer=Math.max(k.boostTimer,1.6);k.boostKind="SVINGTURBO";k.boosts++;
            }
          }
        }
        if(ds>0&&k.zone&&!k.spinTimer)this.track.gates.forEach((gate,i)=>{
          if(k.lastS>=gate.s||road.s<gate.s||k.gatePasses[i]===k.lap)return;
          const across=(road.lateral-gate.offset)/Math.cos(gate.bank);
          const inside=gate.height?k.gliding&&Math.hypot(across,k.airHeight-gate.height)<=gate.radius:
            Math.abs(across)<=gate.radius&&k.airHeight<65;
          if(!inside)return;
          k.gatePasses[i]=k.lap;
          k.boostKind=k.gliding?"VINDRING":k.zone==="water"?"HAVSTRØM":"MAGNETTURBO";
          k.boostTimer=Math.max(k.boostTimer,1.15);k.boosts++;
          // The wheels are not driving the kart while gliding.
          if(k.gliding)k.speed+=clamp(k.driver.maxSpeed*1.16-k.speed,0,84);
        });
        const fork=this.track.routes[0];
        if(k===this.player&&ds>0&&k.lastS<fork.start-760&&road.s>=fork.start-760&&k.routeHintLap!==k.lap){
          k.routeHintLap=k.lap;
          if(!fork.hidden||k.foundPath){
            const hint=fork.side<0?"← "+fork.name:fork.name+" →";
            this.events.push(fork.gap?"← Havnekaj · Bugthop →":hint);
          }
        }
        const atGate=ds>0&&k.raceDistance>=k.nextGate&&k.raceDistance-k.nextGate<65;
        if(atGate&&road.distance<=this.track.corridor(road).limit+3){
          k.gateCount++;k.nextGate+=L/12;
          if(k.gateCount%12===0){
            const time=this.elapsed-k.lapStarted,best=Math.min(...k.lapTimes,Number.isFinite(this.options.bestLap)?this.options.bestLap:Infinity);
            k.lap++;k.lapTimes.push(time);k.lapStarted=this.elapsed;
            if(k===this.player)this.lapFeedback={lap:k.lap,time,delta:Number.isFinite(best)?time-best:null,isBest:time<best,at:this.elapsed};
            if(k===this.player&&k.lap<this.lapTarget)this.events.push(k.lap===2?"Sidste omgang!":`Omgang ${k.lap+1} · Godt kørt!`);
            if(k.lap>=this.lapTarget){k.finished=true;k.finishTime=this.elapsed;}
          }
        }
      }
      k.lastS=road.s;k.lastX=k.x;k.lastY=k.y;k.road=road;k.progress=Math.min(k.raceDistance,k.nextGate);
    }
    updateRankings(){
      this.lastRankings=[...this.karts].sort((a,b)=>a.finished&&b.finished?a.finishTime-b.finishTime:a.finished?-1:b.finished?1:b.progress-a.progress);
      this.lastRankings.forEach((k,i)=>k.rank=i+1);
    }
    updateSlipstreams(dt){
      // Read the whole field before integrating anyone, so player and AI get the same tow.
      for(const k of this.karts){
        let target=null,best=Infinity;
        if(!k.finished&&k.speed>140&&!k.offroad&&!k.spinTimer&&k.airHeight<4){
          for(const other of this.karts){
            if(other===k||other.finished||other.speed<140||other.offroad||other.spinTimer||other.airHeight>=4)continue;
            if(Math.abs((k.elevation+k.airHeight)-(other.elevation+other.airHeight))>15||Math.abs(angleDelta(k.velocityHeading,other.velocityHeading))>.25)continue;
            const dx=other.x-k.x,dy=other.y-k.y,forward=dx*Math.cos(k.velocityHeading)+dy*Math.sin(k.velocityHeading),lateral=-dx*Math.sin(k.velocityHeading)+dy*Math.cos(k.velocityHeading);
            if(forward>60&&forward<300&&Math.abs(lateral)<28+forward*.055&&Math.abs(angleDelta(k.heading,k.velocityHeading))<.25&&forward<best){target=other;best=forward;}
          }
        }
        k.slipstreamTarget=target;k.slipstream=clamp(k.slipstream+dt*(target?1/1.3:-2),0,1);
      }
    }
    proximity(k=this.player){
      if(!k)return [];
      const c=Math.cos(k.heading),s=Math.sin(k.heading);
      return this.karts.filter(o=>o!==k&&!o.finished&&Math.abs(o.elevation+o.airHeight-k.elevation-k.airHeight)<24).map(o=>{
        const dx=o.x-k.x,dy=o.y-k.y;return {kart:o,forward:dx*c+dy*s,lateral:-dx*s+dy*c};
      }).filter(o=>o.forward>-150&&o.forward<220&&Math.abs(o.lateral)<135);
    }
    resolveKartCollisions(){
      for(let i=0;i<this.karts.length;i++)for(let j=i+1;j<this.karts.length;j++){
        const a=this.karts[i],b=this.karts[j];if(a.finished||b.finished)continue;
        const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=a.radius+b.radius;
        if(Math.abs(a.elevation+a.airHeight-b.elevation-b.airHeight)>24)continue;
        // Match the visible shell (56 track units). A clean hit bypasses the
        // ordinary bumper impulse, so the protected kart keeps its momentum.
        if((a.starTimer>0)!==(b.starTimer>0)){
          const source=a.starTimer>0?a:b,target=source===a?b:a;
          if(d<56+target.radius){
            if(target.applySpin(.9)){
              source.starFlash=.32;
              const side=(target.y-source.y)*Math.cos(source.heading)-(target.x-source.x)*Math.sin(source.heading);
              target.starRoll=side<0?-1:1;
            }
            if(target.starRoll&&target.spinTimer)continue;
          }
        }
        if(d>=min)continue;
        const nx=d>.001?dx/d:1,ny=d>.001?dy/d:0,overlap=min-d+.1,total=a.driver.weight+b.driver.weight;
        a.x-=nx*overlap*b.driver.weight/total;a.y-=ny*overlap*b.driver.weight/total;
        b.x+=nx*overlap*a.driver.weight/total;b.y+=ny*overlap*a.driver.weight/total;
        const av=a.velocity(),bv=b.velocity(),closing=(av.x-bv.x)*nx+(av.y-bv.y)*ny;
        if(closing>0){
          if(closing>70)a.impactTimer=b.impactTimer=.25;
          const impulse=closing*(1.08+.10*clamp(closing/200,0,1))/(1/a.driver.weight+1/b.driver.weight);
          a.setVelocity(av.x-nx*impulse/a.driver.weight,av.y-ny*impulse/a.driver.weight);
          b.setVelocity(bv.x+nx*impulse/b.driver.weight,bv.y+ny*impulse/b.driver.weight);
        }
      }
    }
    itemForRank(rank,kart=null){
      const leader=this.lastRankings[0],gap=kart&&leader?Math.max(0,leader.progress-kart.progress):0;
      const chasing=rank>=6||rank>1&&gap>1200;
      const pool=chasing?["tripleTurbo","tripleTurbo","tripleTurbo","star","star","redShell","mushroom"]:rank>=3?["mushroom","mushroom","redShell","redShell","shell","tripleTurbo","horn","star"]:["banana","banana","shell","shell","mushroom","horn"];
      pool.push("magnet");
      if(rank<=5)pool.push("decoy");
      if(rank>=3||gap>650)pool.push("tornado");
      if(chasing&&rank>=5&&this.elapsed>12&&this.elapsed-this.lastLightningAt>18)pool.push("lightning");
      return pool[Math.floor(Math.random()*pool.length)];
    }
    giveItem(k,item){
      if(!ITEM_TYPES[item])return false;
      const charges=item==="tripleTurbo"||item==="shell"?3:1;
      if(!k.item){k.item=item;k.itemCharges=charges;return true;}
      if(!k.reserveItem){k.reserveItem=item;k.reserveCharges=charges;return true;}
      return false;
    }
    consumeItem(k){
      k.defending=false;
      if(k.itemCharges>1){k.itemCharges--;return;}
      k.item=k.reserveItem;k.itemCharges=k.reserveItem?k.reserveCharges:1;k.reserveItem=null;k.reserveCharges=1;
    }
    guardPosition(k){return {x:k.x-Math.cos(k.heading)*52,y:k.y-Math.sin(k.heading)*52,elevation:k.elevation};}
    incoming(k=this.player){
      if(!k||k.finished)return null;
      return this.shells.filter(s=>s.homing&&s.target===k&&s.life>0&&distance(s,k)<850).sort((a,b)=>distance(a,k)-distance(b,k))[0]||null;
    }
    useItem(k,backwards=false){
      if(this.state!=="racing"||!k.item||k.spinTimer>0||k.finished)return false;
      const item=k.item;
      if(item==="decoy"&&k.decoyTimer)return false;
      // Remember which floating orb was fired before decrementing the stack
      // or promoting the reserve. Rendering never decides a projectile hit.
      const launch=item==="shell"?{slot:k.itemCharges-1,guard:k.defending,air:k.airHeight,backwards}:null;
      this.consumeItem(k);
      if(item==="magnet")k.magnetTimer=5;
      if(item==="decoy"){
        k.decoyTimer=6;k.decoyFlash=0;k.decoySaved="";
        k.decoySide=k.road.lateral>0?-1:1;
        k.shadowBoost(false);
      }
      if(item==="tornado"){
        const branch=this.track.routeAt(k.road),start=k.road.s;
        const t={owner:k,start,age:0,join:0,branch,hits:new Set(),count:0,
          lane:k.road.lateral-(branch?branch.offset(start):0)};
        moveTornado(t,this.track);
        this.tornadoes.push(t);k.tornadoCast=.68;k.tornadoHits=0;
      }
      if(item==="mushroom"||item==="tripleTurbo"){k.boostTimer=Math.max(k.boostTimer,1.7);k.boostKind="ITEM-TURBO";}
      if(item==="star"){k.starTimer=5.5;k.boostTimer=5.5;k.boostKind="STJERNESKJOLD";}
      if(item==="lightning"){this.lastLightningAt=this.elapsed;this.karts.filter(v=>v!==k).forEach(v=>v.applySpin(1.1));}
      if(item==="horn"){
        const horn=ITEM_TYPES.horn,elevation=k.elevation+k.airHeight;
        k.waveTimer=horn.duration;
        // The impact is instantaneous. Keep its origin and contacts in world
        // space, even after the kart has driven away or used its reserve.
        const wave={x:k.x,y:k.y,elevation,time:this.elapsed,hits:[],
          normal:this.track.frameAt(k.road.s,k.road.lateral).normal};
        this.shockwaves.push(wave);
        this.shells=this.shells.filter(s=>{
          const height=s.elevation??this.track.nearest(s.x,s.y).elevation;
          if(distance(s,k)>horn.reach||Math.abs(height-elevation)>28)return true;
          wave.hits.push({x:s.x,y:s.y,elevation:height,projectile:true});
          return false;
        });
        for(const v of this.karts){
          if(v===k||distance(v,k)>=horn.radius||Math.abs(v.elevation+v.airHeight-elevation)>=28)continue;
          if(v.applySpin(.65)){
            v.waveHit=true;
            wave.hits.push({x:v.x,y:v.y,elevation:v.elevation+v.airHeight});
          }
        }
      }
      if(item==="banana"){
        const p={x:k.x-Math.cos(k.heading)*42,y:k.y-Math.sin(k.heading)*42};
        this.traps.push({...p,elevation:this.track.nearest(p.x,p.y,k.road?.index).elevation,owner:k,life:18});
      }
      if(item==="shell"||item==="redShell"){
        const target=this.lastRankings.filter(v=>v!==k&&!v.finished&&v.progress>k.progress).sort((a,b)=>a.progress-b.progress)[0]||null;
        const heading=k.heading+(backwards?Math.PI:0);
        this.shells.push({x:k.x+Math.cos(heading)*42,y:k.y+Math.sin(heading)*42,heading,speed:885*SPEED_SCALE,owner:k,life:7,launch,rocket:item==="redShell",homing:item==="redShell"&&!backwards,target:backwards?null:target,bounces:0,roadIndex:k.road?.index,elevation:k.elevation});
      }
      return true;
    }
    pulseImpact(shot,wall=false){
      if(!shot.launch)return;
      const {x,y,elevation}=shot;
      this.pulseImpacts.push({x,y,elevation,wall,time:this.elapsed});
    }
    updateTornadoes(dt){
      const track=this.track,length=track.length;
      for(const k of this.karts)k.tornadoWarning=0;
      if(!this.tornadoes.length)return;
      // Substeps keep the leading edge from skipping a kart on a tight bend.
      const steps=Math.max(1,Math.ceil(dt*storm.speed/25));
      for(const t of this.tornadoes){
        t.previous={x:t.x,y:t.y,elevation:t.elevation};
        for(let i=0;i<steps;i++){
          t.age+=dt/steps;
          if(t.age>=storm.duration)break;
          moveTornado(t,track);
          for(const k of this.karts){
            if(k===t.owner||k.finished||t.hits.has(k))continue;
            const gap=mod(k.road.s-t.s+length/2,length)-length/2;
            if(gap>690||gap< -350||gap+t.age*storm.speed<0)continue;
            const radius=t.radius+k.radius;
            if(Math.abs(k.road.lateral-t.lateral)>radius+35)continue;
            // Keep decks separated without treating the high side of a
            // banked turn as a different floor. Low jumps can be caught.
            const floor=track.heightAt(k.road.s,k.road.lateral)+(t.branch?.lift(k.road.s)||0);
            if(Math.abs(k.road.elevation-floor)>48||k.airHeight>storm.height*t.radius/storm.radius)continue;
            if(distance(t,k)>radius){
              if(gap>0&&!k.starTimer&&!k.invincibleTimer)k.tornadoWarning=1;
              continue;
            }
            t.hits.add(k);
            if(!k.applySpin(storm.spin))continue;
            k.tornadoSpin=k.road.lateral<t.lateral?-1:1;
            k.tornadoWarning=0;k.impactTimer=.35;
            t.owner.tornadoHits=++t.count;t.owner.tornadoCast=1;
          }
        }
      }
      this.tornadoes=this.tornadoes.filter(t=>t.age<storm.duration);
    }
    updateObjects(dt){
      while(this.shockwaves.length&&this.elapsed-this.shockwaves[0].time>=ITEM_TYPES.horn.duration)this.shockwaves.shift();
      this.updateTornadoes(dt);
      for(const coin of this.coins){
        const pull=coin.pull;
        if(!pull)continue;
        pull.elapsed+=dt;
        if(pull.elapsed<pull.duration)continue;
        const k=pull.owner;
        k.magnetPulls--;
        k.magnetFlash=.14;
        k.coins=Math.min(10,k.coins+1);
        coin.pull=null;
      }
      while(this.pulseImpacts.length&&this.elapsed-this.pulseImpacts[0].time>.32)this.pulseImpacts.shift();
      for(const k of this.karts){
        if(k.finished)continue;
        if(k.zone==="water"&&k.airHeight===0&&k.speed>185&&!k.spinTimer&&k.hop>.21&&k.drifting){
          k.airVelocity=62;k.airHeight=.1;k.hop=0;
        }
        for(const box of this.itemBoxes)if(k.airHeight<32&&box.cooldown<=0&&(!k.item||!k.reserveItem)&&!k.itemRoulette&&distance(k,box)<data.itemBoxShape.pickup){
          box.cooldown=data.itemBoxShape.cooldown;k.pendingItem=this.itemForRank(k.rank,k);k.pendingReserve=box.double&&!k.item&&!k.reserveItem?this.itemForRank(k.rank,k):null;k.itemRoulette=.8;
        }
        if(k.airHeight<32)for(const coin of this.coins){
          if(coin.cooldown>0||coin.pull)continue;
          const range=distance(k,coin);
          if(range>=(k.magnetTimer?260:29))continue;
          // Reserve the pickup now. Only its owner gets the point on arrival.
          coin.cooldown=5;
          if(k.magnetTimer){
            const lateral=(coin.y-k.y)*Math.cos(k.heading)-(coin.x-k.x)*Math.sin(k.heading);
            coin.pull={owner:k,side:lateral<0?-1:1,elapsed:0,duration:.22+range*.001};
            k.magnetPulls++;
          }else k.coins=Math.min(10,k.coins+1);
        }
        const route=this.track.routeAt(k.road),gap=route?.gap;
        if(route?.hidden&&!k.foundPath&&k.road.distance>this.track.widthAt(k.road.s)+60){
          k.foundPath=true;
          if(k===this.player)this.events.push("Du fandt Lianstien!");
        }
        if(gap){
          const aligned=Math.abs(k.road.lateral-route.offset(k.road.s))<=gap.halfWidth&&
            Math.abs(angleDelta(k.velocityHeading,gap.ramp.heading))<gap.maxAngle;
          if(k.rideRamp(gap.ramp,k.road.lateral-route.offset(k.road.s),k.speed>=gap.minSpeed&&aligned,true)){
            // Protect a clean take-off until touchdown. A mid-air spin
            // would otherwise remove momentum with no way to steer or defend.
            k.invincibleTimer=Math.max(k.invincibleTimer,1.34);
          }
          if(k.road.s>gap.from&&k.road.s<gap.to&&!k.airHeight){
            // Set back within the current sector so a miss never skips a gate.
            k.raceDistance=Math.min(k.raceDistance,Math.max(k.nextGate-this.track.length/12,k.raceDistance-215));
            k.recover(this.track);k.boostTimer=0;k.quayTimer=0;k.speed=0;k.spinTimer=.45;
            if(k===this.player)this.events.push("Hold gassen nede og ram midten af rampen");
          }
        }
        for(const ramp of this.track.ramps){
          if(k.rideRamp(ramp,k.road.lateral,k.speed>150&&!k.spinTimer&&Math.abs(angleDelta(k.velocityHeading,ramp.heading))<1)){
            break;
          }
        }
        for(const obstacle of this.track.obstacles)if(k.airHeight<28&&distance(k,this.track.obstacleAt(obstacle,this.elapsed))<k.radius+obstacle.radius)k.applySpin(.6);
        // A crossing starts one timed boost. Lingering on a larger pad
        // cannot continually refill it, but a second pad can renew the boost.
        const pads=this.track.boostPads;
        let index=-1;
        if(k.airHeight<4)for(let i=0;i<pads.length;i++){
          if(data.onBoostPad(k,pads[i])){index=i;break;}
        }
        if(index!==-1&&index!==k.padIndex&&!k.failedLanding){
          const quay=pads[index].quay,duration=quay?3.4:1.3;
          if(quay)k.quayTimer=duration;
          // The marked run-up protects a clean line during the last stretch over water.
          if(pads[index].takeoff&&!k.spinTimer)k.invincibleTimer=Math.max(k.invincibleTimer,duration);
          if(k.boostTimer<duration||quay)k.boostKind=quay?"KAJTURBO":"TURBOFELT";
          k.boostTimer=Math.max(k.boostTimer,duration);
        }
        k.padIndex=index;
      }
      this.traps=this.traps.filter(t=>{
        t.life-=dt;const elevation=t.elevation??this.track.nearest(t.x,t.y).elevation;
        const hit=this.karts.find(k=>k!==t.owner&&!k.finished&&k.airHeight<22&&Math.abs(k.elevation-elevation)<24&&distance(k,t)<k.radius+17);
        if(hit&&t.life>0&&!hit.blockWithShadow("oliepletten"))hit.applySpin();return t.life>0&&!hit;
      });
      for(const s of this.shells){
        s.life-=dt;
        if(s.life<=0)continue;
        if(s.homing&&s.target?.decoyTimer&&s.target!==s.owner&&distance(s,s.target)<175&&
           Math.abs((s.elevation??s.target.elevation)-s.target.elevation-s.target.airHeight)<28&&
           s.target.blockWithShadow("raketten")){
          s.life=0;continue;
        }
        if(s.homing&&s.target&&!s.target.finished){
          const road=this.track.nearest(s.x,s.y,s.roadIndex);s.roadIndex=road.index;
          const route=this.track.routeAt(road)||this.track.routeAt(s.target.road);
          const ahead=road.s+130;
          const guide=route&&ahead>=route.start&&ahead<=route.finish?route.at(ahead):this.track.at(ahead);
          const target=distance(s,s.target)<200?s.target:guide;
          s.heading+=clamp(angleDelta(s.heading,Math.atan2(target.y-s.y,target.x-s.x)),-dt*6.3,dt*6.3);
        }
        s.x+=Math.cos(s.heading)*s.speed*dt;s.y+=Math.sin(s.heading)*s.speed*dt;
        const road=this.track.nearest(s.x,s.y,s.roadIndex);s.roadIndex=road.index;s.elevation=road.elevation;
        if(!this.track.onPavement(road)){
          const route=this.track.routeAt(road),lane=route?route.offset(road.s):0;
          const width=route?route.width:this.track.widthAt(road.s);
          s.heading=2*(route?route.at(road.s).heading:road.heading)-s.heading;
          const p=this.track.at(road.s,lane+Math.sign(road.lateral-lane)*(width-3));s.x=p.x;s.y=p.y;
          this.pulseImpact(s,true);if(++s.bounces>4)s.life=0;
        }
      }
      this.shells=this.shells.filter(s=>{
        if(s.life<=0)return false;
        const defender=this.karts.find(k=>k!==s.owner&&!k.finished&&k.defending&&["banana","shell","redShell"].includes(k.item)&&k.airHeight<22&&Math.abs(k.elevation-s.elevation)<24&&distance(this.guardPosition(k),s)<35);
        if(defender){this.pulseImpact(s);this.consumeItem(defender);defender.guardFlash=.45;defender.blocks++;if(defender===this.player)this.events.push(s.launch?"BLOKERET! Du stoppede en puls":"BLOKERET! Dit item tog raketten");return false;}
        const hit=this.karts.find(k=>k!==s.owner&&!k.finished&&k.airHeight<28&&Math.abs(k.elevation-s.elevation)<24&&distance(k,s)<k.radius+15);
        if(hit){
          this.pulseImpact(s);
          if(!hit.blockWithShadow(s.rocket||s.homing?"raketten":"pulsen"))hit.applySpin(.9);
        }return s.life>0&&!hit;
      });
    }
    finish(){
      this.updateRankings();
      this.result={position:this.player.rank,time:this.player.finishTime,score:Math.max(1000,Math.round(150000-this.elapsed*450+(9-this.player.rank)*5000)),bestLap:Math.min(...this.player.lapTimes)};
      this.state="finished";
    }
  }
  class InputManager {
    constructor(){
      this.driftTaps=new Set();this.keys=new Set();this.pointers=new Map();this.stick=null;this.itemPressed=false;this.enabled=false;this.previousItem=false;this.recoveryPressed=false;this.commandPad=null;this.previousCommands={pause:false,recover:false};
      if(typeof document==="undefined")return;
      window.addEventListener("keydown",e=>{
        if(!this.enabled||/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target?.tagName))return;
        if(this.split&&["Enter","Slash","Period","Backspace"].includes(e.code)){
          e.preventDefault();if(e.code==="Enter"&&!e.repeat)this.secondItem=true;
          if(e.code==="Backspace"&&!e.repeat)this.secondRecover=true;
          this.keys.add(e.code);return;
        }
        if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","ShiftLeft","ShiftRight","KeyW","KeyA","KeyS","KeyD","KeyX","KeyZ","KeyC","KeyV"].includes(e.code)){
          if(!e.repeat&&["ShiftLeft","ShiftRight","KeyX"].includes(e.code))this.driftTaps.add(Boolean(this.split&&e.code==="ShiftRight"));
          e.preventDefault();if((e.code==="Space"||e.code==="KeyZ")&&!this.keys.has(e.code))this.itemPressed=true;this.keys.add(e.code);
        }
      });
      window.addEventListener("keyup",e=>this.keys.delete(e.code));
    }
    setControl(name,active,pointer=0){
      if(active&&name==="drift")this.driftTaps.add(false);
      if(active){this.pointers.set(pointer,name);if(name==="item")this.itemPressed=true;if(name==="recover")this.recoveryPressed=true;}else this.pointers.delete(pointer);
    }
    bindStick(base){
      base.addEventListener("contextmenu",e=>e.preventDefault());
      base.addEventListener("pointerdown",e=>{
        if(!this.enabled||this.stick||e.button!==0)return;
        e.preventDefault();
        base.setPointerCapture(e.pointerId);
        this.startStick(e.pointerId,e.clientX,base.getBoundingClientRect().width*.31,base);
      });
      base.addEventListener("pointermove",e=>this.moveStick(e.pointerId,e.clientX));
      for(const type of ["pointerup","pointercancel","lostpointercapture"]){
        base.addEventListener(type,e=>this.releaseStick(e.pointerId));
      }
    }
    startStick(pointer,origin,travel,base){
      if(this.stick||travel<=3)return;
      this.stick={pointer,origin,travel,base,steer:0};
      base?.classList.add("held");
    }
    moveStick(pointer,x){
      const stick=this.stick;
      if(!stick||stick.pointer!==pointer)return;
      // The landing point is neutral. Ignore vertical motion and tiny thumb tremors.
      const distance=x-stick.origin;
      const amount=clamp((Math.abs(distance)-3)/(stick.travel-3),0,1);
      const axis=amount?Math.sign(distance)*amount:0;
      stick.steer=axis*(.65+.35*amount);
      stick.base?.style.setProperty("--axis",axis);
    }
    releaseStick(pointer){
      if(!this.stick||this.stick.pointer!==pointer)return;
      const {base}=this.stick;
      this.stick=null;
      base?.classList.remove("held");
      base?.style.removeProperty("--axis");
      if(base?.hasPointerCapture(pointer))base.releasePointerCapture(pointer);
    }
    readCommands(){
      const commands={pause:false,recover:this.recoveryPressed};this.recoveryPressed=false;
      const pad=typeof navigator!=="undefined"?Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false):null;
      if(!pad){this.commandPad=null;return commands;}
      const signature=`${pad.index||0}:${pad.id||"gamepad"}`,pressed={pause:Boolean(pad.buttons[9]?.pressed),recover:Boolean(pad.buttons[1]?.pressed)};
      // Seed held buttons on connect; a held Start must not toggle again after pause/reset.
      if(this.commandPad===signature){commands.pause=pressed.pause&&!this.previousCommands.pause;commands.recover ||= pressed.recover&&!this.previousCommands.recover;}
      this.commandPad=signature;this.previousCommands=pressed;return commands;
    }
    readSeat(second,autoGas=false){
      const held=(...names)=>names.some(key=>{
        const isSecond=key.startsWith("Arrow")||key==="ShiftRight";
        if(this.split&&second!==isSecond)return false;
        return this.keys.has(key)||(!second&&[...this.pointers.values()].includes(key));
      });

      let steer=Number(held("ArrowRight","KeyD"))-Number(held("ArrowLeft","KeyA"));
      let accelerate=autoGas||held("ArrowUp","KeyW","accelerate"),brake=held("ArrowDown","KeyS","brake"),drift=held("ShiftLeft","ShiftRight","KeyX","drift"),lookBack=held("KeyC","lookBack");
      if(second)lookBack=this.keys.has("Slash");
      let defend=second?this.keys.has("Period"):held("KeyV","defend"),launch=held("ArrowUp","KeyW","accelerate","ShiftLeft","ShiftRight","KeyX","drift");
      const pads=typeof navigator!=="undefined"?Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false):[];
      const pad=pads[second?1:0];
      const edge=second?"previousSecond":"previousItem";
      let fired=second?this.secondItem:this.itemPressed;
      if(pad){
        const axis=clamp(Number(pad.axes[0])||0,-1,1),deadzone=.12;
        const normalized=Math.sign(axis)*Math.max(0,(Math.abs(axis)-deadzone)/(1-deadzone));
        const stick=normalized*.65+normalized**3*.35;
        const digital=Number(Boolean(pad.buttons[15]?.pressed))-Number(Boolean(pad.buttons[14]?.pressed));
        const padSteer=digital||stick;if(Math.abs(padSteer)>Math.abs(steer))steer=padSteer;
        const trigger=index=>clamp(Number(pad.buttons[index]?.value??Number(Boolean(pad.buttons[index]?.pressed)))||0,0,1);
        accelerate=Math.max(Number(accelerate),trigger(7),Number(Boolean(pad.buttons[0]?.pressed)));
        brake=Math.max(Number(brake),trigger(6));drift ||= pad.buttons[5]?.pressed;lookBack ||= pad.buttons[3]?.pressed;
        defend ||= pad.buttons[4]?.pressed;launch ||= trigger(7)>.1||pad.buttons[0]?.pressed||pad.buttons[5]?.pressed;
        const item=Boolean(pad.buttons[2]?.pressed);if(item&&!this[edge])fired=true;this[edge]=item;
      }else this[edge]=false;
      if(this.driftTaps.delete(second))drift=true;
      const input={steer,accelerate:brake?false:accelerate,brake,drift,itemPressed:Boolean(fired),lookBack:Boolean(lookBack),defend:Boolean(defend),launch:Boolean(launch)};
      if(!second&&!this.split&&this.stick&&Math.abs(this.stick.steer)>Math.abs(steer)){
        input.steer=this.stick.steer;input.analogSteer=true;
      }
      if(second)this.secondItem=false;else this.itemPressed=false;return input;
    }
    read(autoGas=false){return this.readSeat(false,autoGas);}
    reset(){this.driftTaps.clear();this.releaseStick(this.stick?.pointer);this.secondItem=this.secondRecover=this.previousSecond=false;this.keys.clear();this.pointers.clear();this.itemPressed=false;this.previousItem=false;this.recoveryPressed=false;}
  }
  class AudioManager {
    constructor(){this.enabled=true;this.context=null;this.mix={music:.7,engine:.85,effects:1};}
    unlock(){
      if(!this.enabled)return;
      try{
        const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
        if(!this.context){
          this.context=new AC();this.master=this.context.createGain();this.master.gain.value=.32;this.master.connect(this.context.destination);
          this.engine=this.context.createOscillator();this.engine.type="sawtooth";
          this.filter=this.context.createBiquadFilter();this.filter.type="lowpass";this.filter.frequency.value=380;
          this.gain=this.context.createGain();this.gain.gain.value=0;
          this.engine.connect(this.filter);this.filter.connect(this.gain);this.gain.connect(this.master);this.engine.start();
          const buffer=this.context.createBuffer(1,this.context.sampleRate*2,this.context.sampleRate),samples=buffer.getChannelData(0);
          for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
          this.tyres=this.context.createBufferSource();this.tyres.buffer=buffer;this.tyres.loop=true;
          this.tyreFilter=this.context.createBiquadFilter();this.tyreFilter.type="bandpass";this.tyreFilter.frequency.value=1300;this.tyreFilter.Q.value=.7;
          this.tyreGain=this.context.createGain();this.tyreGain.gain.value=0;
          this.tyres.connect(this.tyreFilter);this.tyreFilter.connect(this.tyreGain);this.tyreGain.connect(this.master);this.tyres.start();
          // Share the noise source but give airflow a separate, lower band.
          this.windFilter=this.context.createBiquadFilter();this.windFilter.type="bandpass";
          this.windFilter.Q.value=.55;
          this.windGain=this.context.createGain();this.windGain.gain.value=0;
          this.tyres.connect(this.windFilter);this.windFilter.connect(this.windGain);this.windGain.connect(this.master);
        }
        this.context.resume().catch(()=>{});
      }catch{/* Audio is optional. */}
    }
    tone(frequency,duration=.1,type="sine",volume=.2,channel="effects"){
      volume*=this.mix[channel];if(!volume)return;
      if(!this.enabled||!this.context)return;
      const t=this.context.currentTime,o=this.context.createOscillator(),g=this.context.createGain();
      o.type=type;o.frequency.setValueAtTime(frequency,t);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);
      o.connect(g);g.connect(this.master);o.start();o.stop(t+duration);o.onended=()=>{o.disconnect();g.disconnect();};
    }
    update(player,active,race=null){
      if(!this.context)return;
      const t=this.context.currentTime,speed=Math.abs(player?.speed||0);
      const audible=active&&this.enabled,load=player?.throttle||0;
      this.gain.gain.setTargetAtTime(audible ? this.mix.engine*(.035+load*.035)*(player?.shiftTimer>0?.7:1) : 0,t,.06);
      this.engine.frequency.setTargetAtTime((28+(player?.rpm||1200)/42)*(1.36-(player?.driver.weight||1)*.36),t,.035);
      const submerged=player?.zone==="water";
      this.filter.frequency.setTargetAtTime((350+load*850+speed*.8)*(submerged?.38:1),t,.18);
      const sliding=player&&player.airHeight===0&&speed>80?clamp((Math.abs(player.slipAngle)-.08)*2+Math.abs(player.lateralAcceleration)/1800,0,1):0;
      this.tyreGain.gain.setTargetAtTime(audible?this.mix.effects*(sliding*.085+(player?.kerbTimer?.05:player?.offroad?Math.min(speed/300,1)*.045:0)):0,t,.06);
      this.tyreFilter.frequency.setTargetAtTime(player?.offroad?550:player?.surface==="ice"?1900:1100+sliding*750,t,.1);
      const {wind,rush,tow}=data.speedCues(player);
      const flight=clamp((player?.airHeight||0)/130,0,1);
      // Sweep filtered air up on approach and down as the funnel passes.
      const other=race?.options?.mode==="split"?race.humans?.[1]:null;
      let proximity=0;
      for(const vortex of race?.tornadoes||[]){
        const d=Math.min(player?distance(vortex,player):Infinity,other?distance(vortex,other):Infinity);
        proximity=Math.max(proximity,clamp(1-d/1050,0,1)*vortex.radius/storm.radius);
      }
      const airflow=submerged?225+wind*118+35*Math.sin(t*5):190+wind*730+rush*560+flight*740;
      const pitch=220+proximity*(410+125*Math.sin(t*19));
      this.windFilter.frequency.setTargetAtTime(lerp(airflow,pitch,proximity),t,(proximity||rush) ? .045 : .14);
      const volume=wind*.20+rush*.18+tow*.06+flight*.16+proximity*(.84+.13*Math.sin(t*29));
      this.windGain.gain.setTargetAtTime(audible?this.mix.effects*volume:0,t,audible&&!rush&&!proximity ? .16 : .045);
      // Original short race theme. The simulation clock freezes its rhythm on pause.
      if(race&&active&&this.enabled){
        const index=TRACKS.indexOf(race.track),tempo=4.2+index*.13;
        if(this.musicRace!==race){this.musicRace=race;this.musicStep=-1;this.beat=0;this.lastMusicTime=0;}
        this.beat+=Math.max(0,race.elapsed-this.lastMusicTime)*tempo*(player.lap===race.lapTarget-1?1.18:1);
        this.lastMusicTime=race.elapsed;
        const step=Math.floor(this.beat);
        if(step!==this.musicStep){
          this.musicStep=step;
          const melody=[
            [0,4,7,12,7,4,2,7],[7,9,12,14,9,7,4,2],[0,3,7,10,14,12,10,3],
            [0,7,3,0,10,8,7,3],[12,7,11,14,16,14,7,4],[4,7,9,4,12,9,7,2],
            [0,2,5,9,12,9,5,2],[12,16,19,14,16,14,12,7],[0,7,6,3,12,10,6,7]
          ][index];
          const root=[261.63,220,196,164.81,246.94,233.08,174.61,207.65,185][index];
          const bass=root*2**([0,5,7,0][(step>>3)%4]/12);
          this.tone(bass*2**(melody[step%8]/12),.16,"triangle",.033,"music");
          if(step%4===0)this.tone(bass*.5,.26,"sine",.075,"music");
          if(step%4===2)this.tone(bass*1.5,.075,"sine",.03,"music");
        }
      }
    }
  }
  class FallbackRenderer {
    constructor(canvas){
      this.canvas=canvas;this.ctx=canvas.getContext("2d");
      this.reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
      this.pulseIcon=new Image();this.pulseIcon.src="assets/kart/pulse.png?v=pulse21";
      this.rocketIcon=new Image();this.rocketIcon.src="assets/kart/blender/wutborg-rocket.png?v=rocket1";
    }
    draw(race,dt,options={}){
      if(!options.split)return this.view(race,false);
      for(const [i,player] of race.humans.entries())this.view({...race,player},true,i);
    }
    drawIsbryder(k){
      const ctx=this.ctx,blue=k.driver.color,ice=k.driver.accent,navy="#0b1930",orange="#ff651d";
      ctx.fillStyle=navy;ctx.fillRect(-28,-20,57,40);
      ctx.fillStyle=blue;ctx.fillRect(-26,-15,54,30);
      ctx.fillStyle=ice;ctx.fillRect(11,-6,16,12);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        for(const x of [-25,10]){
          ctx.fillStyle=navy;ctx.fillRect(x,14,16,12);
          ctx.fillStyle=ice;ctx.fillRect(x,14,16,7);
          ctx.fillStyle=blue;ctx.fillRect(x+2,14,12,4);
        }
        ctx.fillStyle=orange;ctx.fillRect(-19,12,8,7);
        ctx.fillStyle="#ffffc3";ctx.fillRect(-13,13,3,5);ctx.fillRect(26,11,4,7);
        ctx.fillStyle=k.braking?"#ff8b89":"#ef2a46";ctx.fillRect(-29,13,3,7);
        ctx.fillStyle="#8bf6ff";ctx.fillRect(k.boostTimer>0?-48:-32,10,k.boostTimer>0?19:3,7);
        ctx.beginPath();ctx.moveTo(28,0);ctx.lineTo(22,25);ctx.lineTo(29,25);
        ctx.lineTo(36,0);ctx.fillStyle="#536984";ctx.fill();
        ctx.beginPath();ctx.moveTo(36,0);ctx.lineTo(29,25);
        ctx.lineWidth=3;ctx.strokeStyle=orange;ctx.stroke();ctx.restore();
      }
      ctx.fillStyle=navy;ctx.fillRect(-31,-8,8,16);
      ctx.fillStyle=ice;ctx.fillRect(-30,-6,3,12);
      for(const x of [-7,6]){
        ctx.fillStyle=ice;ctx.beginPath();ctx.arc(-7,x,5,0,TAU);ctx.fill();
      }
      ctx.fillStyle=navy;ctx.beginPath();ctx.arc(-1,0,12,0,TAU);ctx.fill();
      ctx.fillStyle="#fffef3";ctx.beginPath();ctx.arc(-1,0,10,0,TAU);ctx.fill();
      ctx.fillStyle=ice;
      for(const y of [-9,9]){
        ctx.beginPath();ctx.arc(-2,y,4.6,0,TAU);ctx.fill();
      }
      ctx.fillStyle=orange;ctx.beginPath();ctx.ellipse(-5,0,8,7.5,0,0,TAU);ctx.fill();
      ctx.fillStyle="#ffb55b";ctx.beginPath();ctx.arc(-10,0,4.2,0,TAU);ctx.fill();
      ctx.fillStyle=ice;ctx.fillRect(-4,-7,2,14);
    }
    drawSkybrud(k){
      const ctx=this.ctx,blue="#163fcf",navy="#0c1631",ice="#55f2ff",gold="#ffca31";
      const oval=(x,y,w,h,color)=>{
        ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,TAU);ctx.fill();
      };
      const plate=(color,...points)=>{
        ctx.fillStyle=color;ctx.beginPath();
        for(const [x,y] of points)ctx.lineTo(x,y);
        ctx.closePath();ctx.fill();
      };
      if(k.boostTimer>0){
        oval(-43,0,19,7,blue);oval(-40,0,14,5,ice);oval(-37,0,10,3,"white");
      }
      oval(0,0,32,17,navy);oval(2,0,30,16,k.driver.color);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        oval(-16,18,10,6,navy);oval(16,18,10,6,navy);
        oval(-16,15,12,6,k.driver.color);
        plate(blue,[24,21],[33,4],[32,0],[11,0],[12,4],[27,7]);
        plate(ice,[28,5],[22,14],[25,8]);
        plate(blue,[-21,4],[-25,25],[-33,26],[-27,4]);
        plate(ice,[-26,6],[-32,26],[-29,24]);
        oval(-28,0,5,7,ice);
        plate(navy,[1,7],[-13,17],[-6,7]);
        oval(-7,10,3,2,gold);
        ctx.restore();
      }
      oval(0,0,12,11,"white");oval(-4,0,9,4,blue);oval(-6,0,7,2,ice);
      plate(gold,[15,2],[22,-3],[22,0],[30,-2],[20,4],[20,1]);
    }
    drawSolhale(k){
      const ctx=this.ctx,coral="#e92e54",cream=k.driver.accent,plum="#31132e";
      const oval=(x,y,w,h,angle,color)=>{
        ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,TAU);ctx.fill();
      };
      oval(0,0,32,18,0,coral);oval(2,0,30,16,0,k.driver.color);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        oval(-16,18,10,6,0,plum);oval(16,18,10,6,0,plum);
        oval(18,14,13,6,0,k.driver.color);oval(30,14,3,4,0,cream);
        oval(-17,15,14,6,0,k.driver.color);
        if(k.boostTimer>0){
          oval(-41,10,14,4,0,coral);oval(-37,10,10,3,0,"#ffdf67");
        }
        oval(-29,10,4,4,0,cream);
        oval(-29,16,5,3,0,k.braking?"#ff8873":"#fd184e");
        const angle=k.boostTimer>0?-.44:-.18;
        oval(-21,18,17,4,angle,coral);oval(-20,18,15,2,angle,cream);
        ctx.restore();
      }
      oval(-23,0,6,6,0,plum);oval(-23,0,4,4,0,"#ffbe41");
      ctx.fillStyle=cream;ctx.fillRect(10,-2,18,4);
      oval(10,0,4,10,0,"#3889ad");oval(-2,0,13,12,0,plum);
      for(let j=0;j<10;j++){
        const angle=j*TAU/10;
        oval(-3+8*Math.cos(angle),9*Math.sin(angle),5,3.8,angle,j%2?"#ffba42":"#f68134");
      }
      oval(0,0,9,8,0,"#ffcf6e");
      oval(6,0,5,4,0,cream);oval(8,0,2.4,2,0,plum);
    }
    drawJadevinge(k){
      const ctx=this.ctx,ink="#111531",light="#70ffd1",mint=k.driver.accent;
      const oval=(x,y,w,h,angle,color)=>{
        ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,TAU);ctx.fill();
      };
      const airborne=k.gliding||k.airHeight>12;
      oval(1,0,32,17,0,ink);
      oval(3,0,31,15,0,k.driver.color);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        ctx.fillStyle=ink;ctx.fillRect(-24,14,16,10);ctx.fillRect(11,14,15,9);
        oval(-16,15,13,6,0,k.driver.color);
        oval(22,11,8,5,-.4,k.driver.color);
        oval(27,11,2,4,-.4,mint);
        if(k.boostTimer>0){
          oval(-39,9,13,4,0,light);oval(-36,9,9,2,0,"white");
        }
        ctx.fillStyle=ink;ctx.fillRect(-31,5,7,9);
        ctx.fillStyle=light;ctx.fillRect(-32,6,3,7);
        oval(-26,16,2,4,0,k.braking?"#ff7585":"#e72b6d");
        for(const angle of [airborne?1.54:k.boostTimer>0 ? .66:1.04,airborne ? .89:.36]){
          ctx.save();ctx.translate(-13,9);ctx.rotate(-angle);
          oval(-12,0,14,5,0,ink);oval(-12,0,13,4,0,light);
          oval(-19,0,4,3,0,"#7349e1");oval(-19,0,2,1.5,0,mint);
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.fillStyle=mint;ctx.fillRect(9,-2,23,4);
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          oval(-5-j*2,side*(9+j*2),6,2.8,side*(.8-j*.19),"#b36ceb");
        }
      }
      oval(-1,0,13,11,0,ink);oval(-1,0,12,10,0,mint);
      oval(8,0,2.7,6,0,"#7ae7bd");
      ctx.rotate(Math.PI/4);ctx.fillStyle="#9b5bdb";ctx.fillRect(-6,-3,7,7);
      ctx.rotate(-Math.PI/4);
    }
    drawTordentyr(k){
      const ctx=this.ctx,black="#131d28",steel="#92adba",cyan="#60ffff";
      ctx.fillStyle=black;ctx.fillRect(-28,-19,59,38);
      ctx.fillStyle=k.driver.color;ctx.fillRect(-25,-15,52,30);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        ctx.fillStyle=black;ctx.fillRect(-27,13,19,12);ctx.fillRect(10,13,17,12);
        ctx.fillRect(10,1,18,4);
        ctx.fillStyle=k.driver.color;ctx.fillRect(-26,12,16,10);ctx.fillRect(11,12,16,9);
        ctx.fillStyle=steel;ctx.fillRect(-32,7,6,8);ctx.fillRect(31,0,3,14);
        ctx.fillStyle=cyan;ctx.fillRect(-33,8,2,6);ctx.fillRect(27,11,2,8);
        if(k.boostTimer>0){
          ctx.beginPath();ctx.moveTo(-32,7);ctx.lineTo(-53,11);ctx.lineTo(-32,15);ctx.fill();
          ctx.fillStyle="white";ctx.fillRect(-41,9,10,4);
        }
        ctx.fillStyle=k.braking?"#ff766b":"#df1529";ctx.fillRect(-28,15,3,7);
        ctx.fillStyle=black;ctx.fillRect(-21,9,10,9);
        ctx.fillStyle=k.driver.accent;ctx.beginPath();ctx.moveTo(-20,13);
        ctx.quadraticCurveTo(-22,22,-28,31);ctx.quadraticCurveTo(-12,25,-13,13);ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle=steel;ctx.fillRect(13,-7,9,14);
      ctx.fillStyle=black;ctx.beginPath();ctx.arc(-2,0,13,0,TAU);ctx.fill();
      ctx.fillStyle="#692f28";ctx.beginPath();ctx.arc(-2,0,12,0,TAU);ctx.fill();
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        ctx.fillStyle=k.driver.accent;ctx.beginPath();ctx.moveTo(-6,10);
        ctx.quadraticCurveTo(-3,19,4,21);ctx.quadraticCurveTo(0,16,1,10);ctx.fill();
        ctx.fillStyle=cyan;ctx.fillRect(-6,10,7,2);
        ctx.restore();
      }
      for(const y of [-6,0,6]){
        ctx.fillStyle="#e67929";ctx.beginPath();ctx.ellipse(1,y,7,4,0,0,TAU);ctx.fill();
      }
      ctx.fillStyle="#b95020";ctx.beginPath();ctx.ellipse(-12,0,6,3,0,0,TAU);ctx.fill();
      ctx.fillStyle=cyan;ctx.fillRect(-11,-3,2,6);
    }
    drawRosenfalk(k){
      const ctx=this.ctx,navy="#121c34",gold="#ffcb64",ruby="#ce1649";
      const oval=(x,y,w,h,paint)=>{
        ctx.fillStyle=paint;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,TAU);ctx.fill();
      };
      if(k.boostTimer>0){
        oval(-39,0,15,6,"#ff7b32");oval(-36,0,11,4,"#fff6bb");
      }
      oval(-1,0,32,18,navy);
      oval(0,0,31,16,k.driver.color);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        ctx.fillStyle=navy;ctx.fillRect(-23,14,15,10);ctx.fillRect(10,14,15,10);
        ctx.fillStyle=k.driver.accent;ctx.fillRect(-21,22,11,2);ctx.fillRect(12,22,11,2);
        oval(-14,15,15,5,k.driver.color);oval(21,13,9,4,k.driver.color);
        oval(29,13,2,3,"#fff5b4");oval(-28,15,2,3,k.braking?"#ff9379":ruby);
        ctx.fillStyle=ruby;ctx.fillRect(-27,0,8,26);
        ctx.fillStyle=k.driver.color;ctx.fillRect(-26,0,6,23);
        ctx.fillStyle=k.driver.accent;ctx.fillRect(-27,13,8,7);
        ctx.fillStyle=navy;ctx.fillRect(32,0,3,11);
        ctx.fillStyle=gold;ctx.fillRect(32,9,3,3);
        ctx.restore();
      }
      ctx.fillStyle=gold;ctx.fillRect(-32,-6,5,12);ctx.fillRect(26,-9,4,18);
      ctx.fillStyle=k.boostTimer>0?"white":"#ff286d";ctx.fillRect(-33,-5,3,10);
      oval(34,0,4,4,gold);oval(12,0,4,10,"#237ea1");
      oval(-3,0,13,13,navy);oval(-3,0,11,11,k.driver.color);
      oval(9,0,4,3,gold);
      for(const side of [-1,1]){
        oval(-9,side*5,8,3,ruby);oval(3,side*5,5,5,gold);
        oval(3,side*5,4,4,navy);oval(4,side*5,2,3,"#1acdd6");
      }
      oval(-10,0,9,3,"#ff5494");oval(-14,0,4,1,k.driver.accent);
    }
    drawMaanesegl(k){
      const ctx=this.ctx,ice="#86faff",pearl="#eeeaff";
      ctx.fillStyle="#10152e";ctx.fillRect(-28,-19,54,38);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        ctx.fillStyle="#10152e";ctx.fillRect(-26,15,17,10);ctx.fillRect(11,15,16,10);
        ctx.fillStyle=k.driver.color;ctx.beginPath();ctx.moveTo(-29,0);
        ctx.lineTo(-27,20);ctx.lineTo(-9,22);ctx.lineTo(5,14);ctx.lineTo(19,12);
        ctx.lineTo(34,0);ctx.fill();
        ctx.fillStyle=pearl;ctx.beginPath();ctx.moveTo(-26,15);ctx.lineTo(-11,21);
        ctx.lineTo(14,11);ctx.lineTo(27,20);ctx.lineTo(35,3);ctx.lineTo(10,8);ctx.fill();
        ctx.strokeStyle=ice;ctx.lineWidth=2;ctx.stroke();
        ctx.fillStyle=k.braking?"#ff606e":"#ae1748";ctx.fillRect(-27,10,3,9);
        ctx.fillStyle=k.boostTimer>0?"white":ice;ctx.fillRect(-31,5,4,7);
        ctx.lineWidth=5;ctx.strokeStyle=pearl;ctx.beginPath();ctx.moveTo(-22,0);
        ctx.quadraticCurveTo(-17,15,k.boostTimer>0?-32:-28,27);ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle="#272045";ctx.beginPath();ctx.arc(-2,0,13,0,TAU);ctx.fill();
      ctx.fillStyle=k.driver.color;ctx.beginPath();ctx.arc(-2,0,10,0,TAU);ctx.fill();
      for(const side of [-1,1]){
        ctx.fillStyle="#241b49";ctx.beginPath();ctx.moveTo(-2,side*9);
        ctx.lineTo(-14,side*17);ctx.lineTo(-10,side*4);ctx.fill();
        ctx.fillStyle=pearl;ctx.beginPath();ctx.moveTo(-4,side*9);
        ctx.lineTo(-11,side*13);ctx.lineTo(-8,side*6);ctx.fill();
      }
      ctx.fillStyle=pearl;ctx.beginPath();ctx.arc(-5,0,5,0,TAU);ctx.fill();
      ctx.fillStyle=k.driver.color;ctx.beginPath();ctx.arc(-2,1,4,0,TAU);ctx.fill();
    }
    drawRodlyn(k){
      const ctx=this.ctx,gold=k.driver.accent;
      const disc=(x,y,r,color)=>{
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
      };
      ctx.fillStyle="#10192a";ctx.fillRect(-28,-19,59,38);
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        ctx.fillStyle="#121628";ctx.fillRect(-25,15,16,9);ctx.fillRect(15,15,14,9);
        ctx.fillStyle=k.driver.color;ctx.beginPath();ctx.moveTo(-29,0);
        ctx.lineTo(-29,19);ctx.lineTo(-13,21);ctx.lineTo(1,15);ctx.lineTo(22,21);
        ctx.lineTo(32,16);ctx.lineTo(35,0);ctx.fill();
        ctx.fillStyle=gold;ctx.fillRect(9,1,25,3);ctx.fillRect(-29,15,19,3);
        ctx.fillStyle="#ddfaff";ctx.fillRect(29,9,3,7);
        ctx.fillStyle=k.braking?"#ff7359":"#ab1626";ctx.fillRect(-30,12,4,8);
        disc(-27,6,6,"#182338");disc(-27,6,4,k.boostTimer>0?"#57efff":"#ff9b2b");
        ctx.restore();
      }
      disc(0,0,13,"#152239");disc(-2,0,11,"#ef9421");
      ctx.fillStyle="#ffcf28";ctx.beginPath();
      for(const [x,y] of [[6,-10],[-11,-16],[-8,-8],[-18,-9],[-12,-2],[-20,4],[-10,6],[-13,15],[6,9]])ctx.lineTo(x,y);
      ctx.fill();ctx.fillStyle="#bf132f";ctx.fillRect(2,-12,6,24);
      for(const y of [-6,6]){disc(7,y,6,"#d92434");disc(8,y,4,"#34cff5");}
    }
    drawDriver(k){
      const ctx=this.ctx;
      if(k.driver.id==="max")this.drawRodlyn(k);
      else if(k.driver.id==="luna")this.drawMaanesegl(k);
      else if(k.driver.id==="freja")this.drawRosenfalk(k);
      else if(k.driver.id==="otto")this.drawTordentyr(k);
      else if(k.driver.id==="nova")this.drawJadevinge(k);
      else if(k.driver.id==="bjorn")this.drawIsbryder(k);
      else if(k.driver.id==="alma")this.drawSolhale(k);
      else if(k.driver.id==="storm")this.drawSkybrud(k);
      else{
        ctx.fillStyle="#192131";ctx.fillRect(-26,-24,16,48);ctx.fillRect(15,-24,14,48);
        ctx.fillStyle=k.driver.color;ctx.fillRect(-30,-17,65,34);ctx.fillStyle=k.driver.accent;ctx.fillRect(-5,-12,20,24);
      }
    }
    view(race,split,i=0){
      const c=this.canvas,w=c.clientWidth,h=c.clientHeight/(split?2:1),dpr=Math.min(window.devicePixelRatio||1,1.5);
      if(c.width!==Math.round(w*dpr)||c.height!==Math.round(c.clientHeight*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(c.clientHeight*dpr);}
      const ctx=this.ctx,t=race.track,p=race.player,scale=p?Math.min(w/1540,h/1630):Math.min(w/(t.width+200),h/(t.height+200));
      ctx.save();ctx.setTransform(dpr,0,0,dpr,0,h*i*dpr);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.fillStyle=t.palette.grass;ctx.fillRect(0,0,w,h);
      ctx.translate(w/2,h*.58);ctx.scale(scale,scale);ctx.translate(-(p?.x??t.cx),-(p?.y??t.cy));
      const road=(extra,color)=>{
        ctx.beginPath();
        for(const side of [-1,1]){
          t.samples.forEach((p,i)=>{
            const d=side*(p.halfWidth+extra),x=p.x-Math.sin(p.heading)*d,y=p.y+Math.cos(p.heading)*d;
            if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
          });
          ctx.closePath();
        }
        ctx.fillStyle=color;ctx.fill("evenodd");
      };
      road(13,t.palette.edge);road(0,t.palette.road);
      for(const r of t.routes){
        if(r.hidden&&!p?.foundPath&&(!p||Math.abs(p.road.s-r.start)>390))continue;
        ctx.beginPath();
        r.path.forEach((q,i)=>!i||r.gap&&q.s>=r.gap.from&&q.s<=r.gap.to?ctx.moveTo(q.x,q.y):ctx.lineTo(q.x,q.y));
        ctx.strokeStyle=r.color;ctx.lineWidth=r.width*2;ctx.stroke();
        ctx.strokeStyle="#39485c";ctx.lineWidth=r.width*2-15;ctx.stroke();
        if(r.gap){ctx.fillStyle="#ff8031";ctx.beginPath();ctx.arc(r.gap.ramp.x,r.gap.ramp.y,48,0,TAU);ctx.fill();}
      }
      ctx.beginPath();t.shortcutPath.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));
      ctx.strokeStyle="#24c6a2";ctx.lineWidth=52;ctx.stroke();
      for(const gate of t.gates){
        ctx.save();ctx.translate(gate.x,gate.y);ctx.rotate(gate.heading);
        const w=gate.radius*Math.cos(gate.bank);
        ctx.strokeStyle=t.zone==="magnet"?"#ff51c8":t.zone==="water"?"#45ffff":"#ffb426";
        ctx.lineWidth=16;ctx.beginPath();ctx.ellipse(0,0,38,w,0,0,TAU);ctx.stroke();
        ctx.lineWidth=5;ctx.strokeStyle="white";ctx.stroke();ctx.restore();
      }
      for(const pad of t.boostPads){
        const {along,across}=data.padExtent(pad),cut=data.padShape.cut;
        ctx.save();ctx.translate(pad.x,pad.y);ctx.rotate(pad.heading);ctx.scale(along,across);
        ctx.beginPath();ctx.moveTo(-1,-1+cut);ctx.lineTo(-1+cut,-1);ctx.lineTo(1-cut,-1);ctx.lineTo(1,-1+cut);
        ctx.lineTo(1,1-cut);ctx.lineTo(1-cut,1);ctx.lineTo(-1+cut,1);ctx.lineTo(-1,1-cut);ctx.closePath();
        ctx.fillStyle=pad.quay?"#183286":"#063551";ctx.fill();
        ctx.strokeStyle=pad.quay?"#76afff":"#47ffee";ctx.lineWidth=.07;ctx.stroke();
        for(const x of [-.54,0,.54]){
          ctx.beginPath();ctx.moveTo(x-.23,-.68);ctx.lineTo(x+.13,0);ctx.lineTo(x-.23,.68);
          ctx.lineWidth=.26;ctx.strokeStyle=pad.quay?"#17beff":"#ff8b23";ctx.stroke();
          ctx.lineWidth=.13;ctx.strokeStyle=pad.quay?"#edffff":"#fff7a6";ctx.stroke();
        }
        ctx.restore();
      }
      for(const s of t.racingLine.marks){
        const p=t.at(s,t.racingLine.offset(s));
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.heading);
        ctx.beginPath();ctx.moveTo(-26,-92);ctx.lineTo(22,0);ctx.lineTo(-26,92);
        for(const [color,w] of [["#093459",48],["#00ead7",36],["white",11]]){
          ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
        }
        ctx.restore();
      }
      for(const ramp of t.ramps){ctx.save();ctx.translate(ramp.x,ramp.y);ctx.rotate(ramp.heading);ctx.fillStyle=ramp.big?"#ff8033":"#13bfe8";ctx.fillRect(-ramp.run,-ramp.halfWidth,ramp.run,ramp.halfWidth*2);ctx.translate(-ramp.run*.5,0);ctx.scale(2,2);ctx.strokeStyle="#fff1b3";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-20,-32);ctx.lineTo(15,0);ctx.lineTo(-20,32);ctx.stroke();ctx.restore();}
      for(const o of t.obstacles){const q=t.obstacleAt(o,race.elapsed);ctx.fillStyle=o.kind==="snowball"?"#fffaf0":o.kind==="ball"?"#ff5738":o.kind==="drone"?"#f376ff":"#634e49";ctx.beginPath();ctx.arc(q.x,q.y,o.radius,0,TAU);ctx.fill();ctx.strokeStyle="#ffd27c";ctx.lineWidth=4;ctx.stroke();}
      const start=t.at(0);ctx.save();ctx.translate(start.x,start.y);ctx.rotate(start.heading);ctx.fillStyle="white";ctx.fillRect(-8,-t.widthAt(0),16,t.widthAt(0)*2);ctx.restore();
      for(const coin of race.coins){
        if(coin.cooldown&&!coin.pull)continue;
        const pull=coin.pull,angle=Math.cos(race.elapsed*2.6+(coin.heading||0));
        ctx.save();
        if(pull){
          const u=pull.elapsed/pull.duration,k=pull.owner;
          const x=lerp(coin.x,k.x,u)+pull.side*58*Math.sin(Math.PI*u);
          const y=lerp(coin.y,k.y-74,u)-42*Math.sin(Math.PI*u);
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(k.x,k.y-74);
          ctx.lineWidth=5;ctx.strokeStyle="#9ffffdcc";ctx.stroke();ctx.translate(x,y);
        }else ctx.translate(coin.x,coin.y);
        ctx.scale(.18+.82*Math.abs(angle),1);
        ctx.beginPath();ctx.arc(0,0,24,0,TAU);ctx.fillStyle="#ffbf27";ctx.fill();
        ctx.lineWidth=4;ctx.strokeStyle="#fff392";ctx.stroke();
        ctx.fillStyle="#953e03";ctx.font="1000 32px sans-serif";ctx.textAlign="center";
        ctx.fillText(angle>0?"W":"ϟ",0,11);ctx.restore();
      }
      for(const box of race.itemBoxes)if(!box.cooldown){
        const {edge,twin,stagger}=data.itemBoxShape;
        const size=box.double?twin:edge;
        const paint=(x,y)=>{
          ctx.save();ctx.translate(box.x+x,box.y+y);ctx.scale(size,size);
          const fill=ctx.createLinearGradient(-.2,-.5,.22,.5);
          fill.addColorStop(0,box.double?"#ffed59":"#30fdff");
          fill.addColorStop(.52,box.double?"#ff9623":"#1075ff");
          fill.addColorStop(1,box.double?"#cf333d":"#7334e9");
          ctx.fillStyle=fill;ctx.lineWidth=.064;ctx.strokeStyle=box.double?"#fffab9":"#c3ffff";
          ctx.beginPath();ctx.roundRect(-.46,-.46,.92,.92,.15);ctx.fill();ctx.stroke();
          ctx.font="1000 .81px sans-serif";ctx.textAlign="center";ctx.lineWidth=.085;
          ctx.strokeStyle=box.double?"#841f08":"#111e6a";ctx.strokeText("?",0,.31);
          ctx.fillStyle="#fff";ctx.fillText("?",0,.29);ctx.restore();
        };
        if(box.double){paint(stagger,-14);paint(-stagger,14);}
        else paint(0,0);
      }
      for(const trap of race.traps){ctx.beginPath();ctx.arc(trap.x,trap.y,20,0,TAU);ctx.fillStyle="#302443";ctx.fill();}
      for(const shell of race.shells){
        const rocket=shell.rocket||shell.homing;
        if(!rocket&&this.pulseIcon.naturalWidth){
          ctx.drawImage(this.pulseIcon,shell.x-23,shell.y-23,46,46);
        }else if(rocket&&this.rocketIcon.naturalWidth){
          ctx.save();ctx.translate(shell.x,shell.y);ctx.rotate(shell.heading+.76);
          ctx.drawImage(this.rocketIcon,-31,-31,62,62);ctx.restore();
        }else{
          ctx.beginPath();ctx.arc(shell.x,shell.y,13,0,TAU);ctx.fillStyle=rocket?"#ff695e":"#85ffa7";ctx.fill();
        }
      }
      for(const wave of race.shockwaves||[]){
        const age=clamp((race.elapsed-wave.time)/ITEM_TYPES.horn.duration,0,1);
        const u=this.reducedMotion?.matches ? .32 : age;
        const radius=ITEM_TYPES.horn.reach*(1-(1-u)**5);
        if(radius<1)continue;
        ctx.save();ctx.translate(wave.x,wave.y);ctx.globalAlpha=1-age*age;
        const glow=ctx.createRadialGradient(0,0,0,0,0,radius);
        for(const [t,col] of [[0,"#ff862200"],[.56,"#f837441a"],[.77,"#ff622384"],[.89,"#ffeca4"],[.94,"#fffdec"],[1,"#ff465500"]])glow.addColorStop(t,col);
        ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.fill();
        for(let i=0;i<60;i++){
          ctx.rotate(TAU/60);ctx.fillStyle=i%3?"#ffcd5ecc":"#fff7dd";
          ctx.beginPath();ctx.moveTo(radius*.55,-2);ctx.lineTo(radius*(.86+(i*17%11)*.03),0);
          ctx.lineTo(radius*.65,3);ctx.fill();
        }
        ctx.restore();
      }
      for(const t of race.tornadoes||[]){
        ctx.save();ctx.translate(t.x,t.y);ctx.scale(t.radius,t.radius);
        ctx.rotate(this.reducedMotion?.matches?0:t.age*9);
        const fog=ctx.createRadialGradient(0,0,.03,0,0,1);
        fog.addColorStop(0,"#2b1264");fog.addColorStop(.52,"#5430b997");fog.addColorStop(1,"#42efff35");
        ctx.fillStyle=fog;ctx.beginPath();ctx.arc(0,0,1,0,TAU);ctx.fill();
        ctx.strokeStyle="#81faff";ctx.lineWidth=.024;ctx.stroke();
        for(let n=0;n<6;n++){
          ctx.rotate(TAU/6);ctx.beginPath();ctx.moveTo(.1,0);
          ctx.bezierCurveTo(.47,.67,1.13,.37,.87,-.37);
          ctx.strokeStyle=n%2?"#52eaff":"#fff";ctx.lineWidth=n%2?.084:.038;ctx.stroke();
        }
        ctx.restore();
      }
      const ghost=race.ghost?.pose(race.elapsed);
      if(ghost){ctx.save();ctx.translate(ghost.x,ghost.y);ctx.rotate(ghost.heading);ctx.globalAlpha=.35;ctx.fillStyle="#a3f4ff";ctx.fillRect(-30,-17,65,34);ctx.strokeStyle="#efffff";ctx.lineWidth=3;ctx.strokeRect(-33,-27,71,54);ctx.restore();}
      for(const k of [...race.karts].reverse()){
        ctx.save();ctx.translate(k.x,k.y);ctx.rotate(k.heading+k.landingAngle+(k.starRoll?TAU*k.starRoll*(1-k.spinTimer/.9):0));ctx.scale(1+Math.min(.62,(k.airHeight||0)/360),1+Math.min(.62,(k.airHeight||0)/360));
        const pose=k.airbornePose();
        if(pose){
          ctx.rotate(Math.sin(pose.roll)*.28);
          ctx.scale(.18+.82*Math.abs(Math.cos(pose.pitch)),.18+.82*Math.abs(Math.cos(pose.roll)));
        }
        if(k.tornadoSpin&&!this.reducedMotion?.matches){
          ctx.rotate(k.tornadoSpin*2*TAU*smooth(1-k.spinTimer/storm.spin));
        }
        this.drawDriver(k);
        if(k.item==="shell"&&this.pulseIcon.naturalWidth){
          for(let n=0;n<k.itemCharges;n++){
            const defending=k.defending&&n===k.itemCharges-1;
            const side=n===2||k.itemCharges===1?0:n===0?-1:1;
            const x=defending?-52:side?-20:-39;
            const y=defending?0:side*39+3*Math.sin(race.elapsed*3+2*n);
            ctx.drawImage(this.pulseIcon,x-17,y-17,34,34);
          }
        }
        if(k===p){ctx.strokeStyle="white";ctx.lineWidth=3;ctx.strokeRect(-33,-27,71,54);}ctx.restore();
        if(k.decoyTimer&&!k.finished){
          const {side,forward,unfold}=k.shadowOffset;
          ctx.save();ctx.translate(k.x,k.y);ctx.rotate(k.heading);
          ctx.translate(forward,side);ctx.globalAlpha=.78*unfold;
          ctx.shadowColor="#883bff";ctx.shadowBlur=10;
          ctx.strokeStyle="#88fcff";ctx.lineWidth=4;
          for(const y of [-20,20]){
            ctx.beginPath();ctx.moveTo(-26,y);ctx.lineTo(-93,y);ctx.stroke();
          }
          ctx.fillStyle="#221454";ctx.strokeStyle="#aa80ff";ctx.lineWidth=3;
          ctx.beginPath();ctx.moveTo(49,0);
          for(const [x,y] of [[15,25],[-39,29],[-29,0],[-39,-29],[15,-25]])ctx.lineTo(x,y);
          ctx.closePath();ctx.fill();ctx.stroke();
          for(const sign of [-1,1]){
            ctx.beginPath();ctx.moveTo(14,sign*26);ctx.lineTo(-38,sign*(29+18*unfold));
            ctx.lineTo(-21,sign*26);ctx.fillStyle="#8349ff";ctx.fill();
            ctx.strokeStyle="#5ffbff";ctx.stroke();
          }
          ctx.beginPath();ctx.arc(-7,0,15,0,TAU);ctx.strokeStyle="#ff5bed";ctx.stroke();
          ctx.translate(-7,0);ctx.rotate(race.elapsed*2);
          ctx.fillStyle="#8fffff";ctx.fillRect(-8,-8,16,16);
          ctx.restore();
        }
        if(k.starTimer){
          ctx.save();ctx.translate(k.x,k.y);ctx.rotate(race.elapsed*2);
          ctx.shadowColor="#ffba23";ctx.shadowBlur=8;ctx.lineWidth=5;ctx.strokeStyle="#fff6a1";
          ctx.beginPath();ctx.arc(0,0,56,0,TAU);ctx.stroke();
          ctx.font="bold 33px sans-serif";ctx.fillStyle="#ffdc40";ctx.textAlign="center";
          for(let n=0;n<5;n++){ctx.rotate(TAU/5);ctx.fillText("★",0,-44);}
          ctx.restore();
        }
        if(k.magnetTimer||k.magnetPulls||k.magnetFlash){
          ctx.save();ctx.translate(k.x,k.y-74);ctx.lineWidth=17;
          ctx.beginPath();ctx.moveTo(-21,-18);ctx.arc(0,0,21,Math.PI,0,true);ctx.lineTo(21,-18);
          ctx.strokeStyle="#ff2445";ctx.stroke();ctx.fillStyle="#acffff";
          for(const side of [-1,1])ctx.fillRect(side*21-9,-30,18,14);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }
  // Each camera has an independent set of instruments. Build once and only
  // replace text when its value changes, especially for spoken warnings.
  function cornerPrompt(k,track){
    const line=track.racingLine;
    if(!line||k.lineLap===k.lap||k.speed<80||k.wrongWay>.2)return "";
    const s=k.road.s;
    if(s<line.marks[0]-1000||s>line.marks[2])return "";
    if(k.lineStep)return "Svingturbo · "+k.lineStep+"/3";
    return s<line.marks[0]?"Ram de tre turkise pile":"";
  }
  function createSeatHUD(root,index){
    root.append(document.getElementById("seat-template").content.cloneNode(true));
    const ui=Object.fromEntries([...root.querySelectorAll("[data-stat]")].map(el=>[el.dataset.stat,el]));
    const write=(el,value)=>{
      const text=String(value);
      if(el.textContent!==text)el.textContent=text;
    };
    const icon=(el,item,empty)=>{
      write(el,item?.icon||empty);
      el.classList.toggle("rocket-icon",item===ITEM_TYPES.redShell);
      el.classList.toggle("pulse-icon",item===ITEM_TYPES.shell);
      el.classList.toggle("tornado-icon",item===ITEM_TYPES.tornado);
      el.classList.toggle("shock-icon",item===ITEM_TYPES.horn);
      el.style.setProperty("--tint",item?.color||"#d9e8ff");
    };
    const types=Object.values(ITEM_TYPES);
    write(ui.player,"P"+(index+1));
    return (race,k,now,autoGas,pad)=>{
      const use=pad?"X":index?"Enter":"Mellemrum",block=pad?"LB":index?"punktum":"V";
      write(ui.name,k.driver.name);
      write(ui.rank,k.rank);write(ui.total,"/"+race.karts.length);
      write(ui.lap,Math.min(k.lap+1,race.lapTarget)+"/"+race.lapTarget);
      write(ui.coins,k.coins);
      const rolling=k.itemRoulette>0,front=rolling&&!k.item,back=rolling&&(k.item||k.pendingReserve);
      const spin=rolling?types[Math.floor(now/85)%types.length]:null;
      const item=front?spin:ITEM_TYPES[k.item],next=back?spin:ITEM_TYPES[k.reserveItem];
      icon(ui.icon,item,"?");icon(ui.next,next,"+");
      write(ui.item,front?"Trækker…":item?.name||"Intet item");
      write(ui.hint,k.defending?"Beskytter":front?"Vent":item?use:"Find en boks");
      ui.ammo.hidden=!k.item||!["shell","tripleTurbo"].includes(k.item);
      write(ui.ammo,"×"+k.itemCharges);
      ui.reserve.hidden=!next;
      write(ui.reserveName,back?"Trækker…":next?.name||"");
      ui.reserve.setAttribute("aria-label","Reserve, "+ui.reserveName.textContent);
      const countdown=race.state==="countdown";
      const go=race.state==="racing"&&race.elapsed<.7;
      ui.start.hidden=!countdown&&!go;
      write(ui.count,countdown?Math.ceil(race.countdown):"KØR!");
      const button=autoGas?"drift":"gas";
      write(ui.launch,go?"":k.startTooEarly?"Slip!":k.startCharge>.18?"Hold!":
        race.countdown<=2.15?(autoGas?"Hold drift nu":"Giv gas nu"):"Hold "+button+" ved 2");
      ui.launch.hidden=go;
      let message="",kind="warning";
      if(k.finished){
        message="I mål · "+formatTime(k.finishTime);kind="finish";
      }else if(!countdown&&!go){
        if(k.wrongWay>.7)message="Vend om!";
        else if(race.incoming(k)){
          const defend=["banana","shell","redShell"].includes(k.item);
          message=k.decoyTimer?"Skyggen dækker dig":k.item==="decoy"?"Raket · "+use:defend?"Raket · hold "+block:k.item==="horn"?"Raket · "+use:"Raket bag dig!";
        }else if(k.waveHit||k.waveTimer){message=shockMessage(k);kind="shock";}
        else if(k.tornadoSpin||k.tornadoWarning||k.tornadoCast){message=tornadoMessage(k);kind="wind";}
        else if(k.airHeight>0&&!k.trick&&!k.spinTimer){
          message=k.driftHeld?"Slip og tryk igen":"Hold drift for trick";kind="trick";
        }else{
          const crossing=race.track.obstacles.find(o=>o.name&&o.s>k.road.s&&o.s-k.road.s<Math.max(300,k.speed*1.7));
          if(crossing)message=crossing.name+" krydser!";
          else {message=cornerPrompt(k,race.track);kind="trick";}
        }
      }
      ui.notice.hidden=!message;ui.notice.dataset.kind=kind;write(ui.notice,message);
      const level=driftLevel(k.driftTimer),stage=driftStages[level];
      const effect=k.failedLanding?"Mislykket landing":k.trick?k.trick.name+(k.trickComplete?" ✓":""):
        k.decoyFlash?"Skyggen tog "+k.decoySaved+"!":k.guardFlash?"Blokeret!":k.drifting?level?stage.name+" · slip":"Lader turbo":
        k.decoyTimer?"Skyggebil · "+Math.ceil(k.decoyTimer)+" s":k.boostTimer?k.boostKind||"Turbo!":k.slipstream>.95?"Slipstrøm!":k.gliding?"Brems for at lande":"";
      ui.power.hidden=k.finished||!effect||countdown||go;
      write(ui.effect,effect);
      ui.power.style.setProperty("--charge",k.trick?.color||(k.drifting?stage.color:"#ffe05e"));
      ui.charge.hidden=!(k.drifting||k.trick);
      ui.charge.style.setProperty("--amount",k.trick?k.trickTime/k.trick.duration:Math.min(1,k.driftTimer/driftStages[3].time));
    };
  }

  class KartGame {
    constructor(renderer,canvas){
      this.renderer=renderer;this.canvas=canvas;this.input=new InputManager();this.audio=new AudioManager();
      try{this.save=readSave(localStorage);}catch{this.save={records:{},settings:{},ghosts:{}};}
      const s=this.save.settings;
      this.selectedDriver=DRIVERS.some(d=>d.id===s.driver)?s.driver:"max";
      this.selectedTrackId=TRACKS.some(t=>t.id===s.track)?s.track:TRACKS[0].id;
      this.mode=["single","cup","time","split"].includes(s.mode)?s.mode:"single";
      this.difficulty=DIFFICULTIES[s.difficulty]?s.difficulty:"normal";
      this.autoGas=typeof s.autoGas==="boolean"?s.autoGas:matchMedia("(pointer:coarse)").matches;
      this.audio.enabled=s.sound!==false;
      this.track=TRACKS.find(t=>t.id===this.selectedTrackId);this.race=new Race(this.track);
      this.paused=false;this.cup=null;this.lastTime=0;this.accumulator=0;this.lastUI=0;this.resultSaved=false;this.toastUntil=0;
      this.$=id=>document.getElementById(id);
      this.$("kart-autogas").checked=this.autoGas;this.$("kart-difficulty").value=this.difficulty;
      for(const slider of document.querySelectorAll("[data-mix]")){
        const key=slider.dataset.mix;
        slider.value=this.audio.mix[key]=clamp(s.mix?.[key]??this.audio.mix[key],0,1);
        slider.oninput=()=>{this.audio.mix[key]=Number(slider.value);this.persist();};
      }
      this.populateMenu();this.bindUI();if(window.KartLobby)this.lobby=new window.KartLobby(this);this.showMenu();requestAnimationFrame(t=>this.loop(t));
    }
    persist(){
      if(this.lobby?.active)return;
      this.save.settings={driver:this.selectedDriver,track:this.selectedTrackId,mode:this.mode,difficulty:this.difficulty,autoGas:this.autoGas,mix:this.audio.mix,sound:this.audio.enabled};
      try{localStorage.setItem(STORAGE_KEY,JSON.stringify(this.save));}catch(error){
        // Shed only cached replays on quota errors; records/preferences remain available.
        if(error?.name!=="QuotaExceededError")return;
        for(const [key] of Object.entries(this.save.ghosts||{}).sort((a,b)=>a[1].savedAt-b[1].savedAt)){
          delete this.save.ghosts[key];
          try{localStorage.setItem(STORAGE_KEY,JSON.stringify(this.save));break;}catch{/* Storage is optional. */}
        }
      }
    }
    trackSVG(track){
      const scale=Math.min(92/track.width,84/track.height),x=v=>50+(v-track.cx)*scale,y=v=>46+(v-track.cy)*scale;
      const path=track.samples.filter((_,i)=>i%6===0).map((p,i)=>`${i?"L":"M"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ")+" Z";
      const routes=track.routes.filter(r=>!r.hidden).map(r=>`<polyline points="${r.path.filter((_,i)=>i%4===0).map(p=>x(p.x).toFixed(1)+","+y(p.y).toFixed(1)).join(" ")}" fill="none" stroke="${r.color}" stroke-width="2.5"/>`).join("");
      return `<svg viewBox="0 0 100 92" aria-hidden="true">${routes}<path d="${path}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><circle cx="${x(track.start.x)}" cy="${y(track.start.y)}" r="4" fill="#eff8df"/></svg>`;
    }
    populateMenu(){
      this.$("track-select").innerHTML=TRACKS.map(t=>`<button type="button" class="track-choice" data-track="${t.id}" title="${t.name} · ${t.difficulty}" aria-pressed="false">${this.trackSVG(t)}<strong>${t.short}</strong><small>${(t.length*KMH_PER_UNIT/3600).toFixed(2).replace(".",",")} km</small></button>`).join("");
      this.$("driver-select").innerHTML=DRIVERS.map(d=>`<button type="button" class="driver-choice" data-driver="${d.id}" aria-label="${d.name} · ${d.className}" aria-pressed="false" style="--driver:${d.color};--accent:${d.accent}"><span class="driver-helmet"><i></i></span><strong>${d.name}</strong></button>`).join("");
      this.syncMenu();
    }
    syncMenu(){
      document.querySelectorAll("[data-track]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.track===this.selectedTrackId)));
      document.querySelectorAll("[data-driver]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.driver===this.selectedDriver)));
      document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===this.mode)));
      const d=DRIVERS.find(d=>d.id===this.selectedDriver);
      const carName={max:"Rødlyn",luna:"Månesegl",freja:"Rosenfalk",otto:"Tordentyr",nova:"Jadevinge",bjorn:"Isbryder",alma:"Solhale",storm:"Skybrud"}[d.id];
      this.$("driver-name").textContent=d.name;
      this.$("driver-class").textContent=carName?carName+" · "+d.className:d.className;
      this.$("kart-top-speed").textContent=kmh(d.maxSpeed)+" km/t";
      this.$("stat-speed").style.width=`${clamp((d.maxSpeed/SPEED_SCALE-450)*.64,0,100)}%`;
      this.$("stat-acceleration").style.width=`${clamp((d.acceleration/SPEED_SCALE-260)/2.4,0,100)}%`;
      this.$("stat-handling").style.width=`${(d.handling-1.7)/1.2*100}%`;
      this.$("track-name").textContent=this.track.name;this.$("track-subtitle").textContent=this.track.subtitle;
      this.$("hero-course").textContent=this.track.name;
      this.$("course-level").textContent=this.track.difficulty;
      this.$("kart-start").textContent=this.mode==="cup"?"Start Grand Prix":this.mode==="time"?"Start tidskørsel":"Start løb";
      this.$("mode-description").textContent=this.mode==="cup"?"Ni løb om pokalen. Første stop er Kløversløjfen.":this.mode==="time"?"Tre omgange og tre turboer. Slå din egen ghost.":"Tre omgange · Syv rivaler · To pladser til items";
      const split=this.mode==="split",seat=this.$("kart-second");
      this.$("split-setup").hidden=!split;
      const previous=seat.value;
      seat.replaceChildren(...DRIVERS.filter(v=>v!==d).map(v=>new Option(v.name,v.id)));
      if(previous&&previous!==d.id)seat.value=previous;
      if(split)this.$("mode-description").textContent="To spillere · seks rivaler · to gamepads eller ét tastatur";
      this.$("kart-difficulty").disabled=this.mode==="time";
      const record=this.save.records[this.recordKey()];
      this.$("kart-best").textContent=Number.isFinite(record?.time)&&record.time>0?`Din rekord · ${formatTime(record.time)}`:"Din første rekord venter";
      const ghost=this.save.ghosts?.[this.ghostKey()];if(this.mode==="time"&&ghost)this.$("kart-best").textContent+=` · ${d.name}s ghost ${formatTime(ghost.time)}`;
      this.$("kart-sound").textContent=this.audio.enabled?"Lyd til":"Lyd fra";this.$("kart-sound").setAttribute("aria-pressed",String(this.audio.enabled));
    }
    recordKey(){return `${this.track.id}:v${this.track.revision}:${this.mode==="time"?"time":this.mode==="split"?"split-"+this.difficulty:this.difficulty}`;}
    ghostKey(){return `${this.track.id}:v${this.track.revision}:time:${this.selectedDriver}`;}
    focusDriving(){if(this.input.enabled&&!this.paused)this.canvas.focus({preventScroll:true});}
    clearControls(){this.input.reset();this.lookBack=false;if(this.race.player)this.race.player.defending=false;document.querySelectorAll("[data-kart-control].pressed").forEach(button=>button.classList.remove("pressed"));}
    recoverPlayer(){if(this.input.enabled&&this.race.state==="racing"){if(this.lobby?.active)this.lobby.recover=true;else this.race.player.recover(this.track);this.showToast("Tilbage på banen");this.focusDriving();}}
    handleCommands(){
      const commands=this.input.readCommands();
      if(commands.pause){
        if(["racing","countdown"].includes(this.race.state))this.togglePause();
        else if(this.race.state==="ready")this.$("kart-start").click();
        else if(this.race.state==="finished"&&this.lobby?.active)this.showMenu();
        else if(this.race.state==="finished")this.$(this.cup&&this.cup.round<TRACKS.length-1?"kart-next":"kart-retry").click();
      }
      if(commands.recover)this.recoverPlayer();
    }
    bindUI(){
      this.$("track-select").addEventListener("click",e=>{
        const b=e.target.closest("[data-track]");if(!b)return;
        this.selectedTrackId=b.dataset.track;this.track=TRACKS.find(t=>t.id===this.selectedTrackId);this.race=new Race(this.track);this.syncMenu();this.persist();
      });
      this.$("driver-select").addEventListener("click",e=>{
        const b=e.target.closest("[data-driver]");if(!b)return;
        this.selectedDriver=b.dataset.driver;this.syncMenu();this.persist();
      });
      document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{this.mode=b.dataset.mode;this.syncMenu();this.persist();}));
      this.$("kart-difficulty").addEventListener("change",e=>{this.difficulty=e.target.value;this.syncMenu();this.persist();});
      this.$("kart-autogas").addEventListener("change",e=>{this.autoGas=e.target.checked;this.persist();});
      this.$("kart-start").addEventListener("click",()=>{this.cup=this.mode==="cup"?{round:0,points:Object.fromEntries(DRIVERS.map(d=>[d.id,0]))}:null;this.startRace();});
      this.$("kart-retry").addEventListener("click",()=>{if(this.cup)this.cup={round:0,points:Object.fromEntries(DRIVERS.map(d=>[d.id,0]))};this.startRace();});
      this.$("kart-next").addEventListener("click",()=>{if(this.cup&&this.cup.round<TRACKS.length-1){this.cup.round++;this.startRace();}});
      this.$("kart-resume").addEventListener("click",()=>this.togglePause(false));
      this.$("kart-restart").addEventListener("click",()=>this.startRace());
      this.$("kart-menu-button").addEventListener("click",()=>this.showMenu());
      this.$("kart-menu-button-result").addEventListener("click",()=>this.showMenu());
      this.$("kart-pause-button").addEventListener("click",()=>this.togglePause());
      this.$("kart-pause-floating").addEventListener("click",()=>this.togglePause());
      this.$("kart-sound").addEventListener("click",()=>{this.audio.enabled=!this.audio.enabled;this.audio.unlock();this.syncMenu();this.persist();this.focusDriving();});
      this.$("kart-fullscreen").addEventListener("click",async()=>{
        try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
        catch{this.showToast("Fuldskærm understøttes ikke i denne browser.");}
        finally{this.focusDriving();}
      });
      window.addEventListener("keydown",e=>{
        if(e.code==="Escape"&&!e.repeat){e.preventDefault();this.togglePause();}
        if(e.code==="Tab"&&(this.paused||this.race.state==="finished")){
          const panel=this.$(this.paused?"kart-pause":"kart-result");
          const buttons=[...panel.querySelectorAll("button")].filter(b=>!b.hidden&&!b.disabled);
          const first=buttons[0],last=buttons.at(-1);
          if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
          else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        }
        if(e.code==="KeyR"&&!e.repeat)this.recoverPlayer();
      });
      const pause=()=>{if(["countdown","racing"].includes(this.race.state))this.togglePause(true);this.clearControls();};
      window.addEventListener("blur",pause);
      document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
      this.input.bindStick(this.$("kart-stick"));
      window.matchMedia("(orientation: portrait)").addEventListener("change",()=>{
        if(this.input.stick||this.input.pointers.size)this.clearControls();
      });
      document.querySelectorAll("[data-kart-control]").forEach(b=>{
        b.addEventListener("pointerdown",e=>{e.preventDefault();if(!this.input.enabled)return;b.setPointerCapture(e.pointerId);this.input.setControl(b.dataset.kartControl,true,e.pointerId);b.classList.add("pressed");});
        const release=e=>{
          this.input.setControl(b.dataset.kartControl,false,e.pointerId);
          if(![...this.input.pointers.values()].includes(b.dataset.kartControl))b.classList.remove("pressed");
        };
        b.addEventListener("pointerup",release);b.addEventListener("pointercancel",release);b.addEventListener("lostpointercapture",release);
      });
      this.$("kart-item").addEventListener("click",()=>{if(this.input.enabled){this.input.itemPressed=true;this.canvas.focus({preventScroll:true});}});
    }
    startRace(){
      this.audio.unlock();
      this.track=this.cup?TRACKS[this.cup.round]:TRACKS.find(t=>t.id===this.selectedTrackId);
      const bestLap=this.save.records[this.recordKey()]?.lap;
      this.input.split=this.mode==="split";
      document.body.classList.toggle("kart-split",this.input.split);
      document.body.classList.toggle("kart-online",this.mode==="online");
      this.race=new Race(this.track,DRIVERS,{mode:this.mode,entrants:this.input.split?[this.$("kart-second").value]:this.lobby?.active?this.lobby.ids:[],difficulty:this.difficulty,autoGas:this.autoGas,bestLap:Number.isFinite(bestLap)&&bestLap>0?bestLap:undefined,ghost:this.save.ghosts?.[this.ghostKey()]});
      this.race.start(this.lobby?.active?this.lobby.host:this.selectedDriver);
      if(this.lobby?.active)this.race.player=this.race.karts.find(k=>k.driver.id===this.selectedDriver);
      this.paused=false;this.resultSaved=false;this.lookBack=false;this.accumulator=0;this.lastCountdown=4;
      this.clearControls();this.input.enabled=true;this.$("kart-menu").hidden=true;this.$("kart-result").hidden=true;this.$("kart-pause").hidden=true;
      document.body.classList.add("kart-racing");document.body.classList.remove("kart-paused");
      this.$("pause-race-status").textContent=this.mode==="online"?"Løbet fortsætter online.":"Løbet venter lige her.";
      this.$("race-label").textContent=this.cup?`GRAND PRIX · ${this.cup.round+1}/${TRACKS.length} · ${this.track.name}`:this.track.name;
      this.$("kart-pause-button").textContent="Pause";this.$("kart-pause-button").disabled=false;
      this.$("kart-touch-gas").hidden=this.autoGas;
      this.canvas.focus({preventScroll:true});this.updateUI(performance.now());this.$("kart-toast").classList.remove("visible");
    }
    showMenu(){
      this.lobby?.leave();this.input.split=false;document.body.classList.remove("kart-split","kart-online");
      this.paused=false;this.cup=null;this.clearControls();this.input.enabled=false;
      this.track=TRACKS.find(t=>t.id===this.selectedTrackId);this.race=new Race(this.track);
      this.$("kart-menu").hidden=false;this.$("kart-result").hidden=true;this.$("kart-pause").hidden=true;
      document.body.classList.remove("kart-racing","kart-paused","kart-boosting");
      this.$("kart-pause-button").disabled=true;this.$("kart-pause-button").textContent="Pause";
      this.$("kart-toast").classList.remove("visible");this.toastUntil=0;
      this.syncMenu();this.$("kart-start").focus({preventScroll:true});
    }
    togglePause(value){
      if(!["racing","countdown"].includes(this.race.state))return;
      this.paused=typeof value==="boolean"?value:!this.paused;
      this.clearControls();this.input.enabled=!this.paused;this.accumulator=0;
      this.$("kart-pause").hidden=!this.paused;document.body.classList.toggle("kart-paused",this.paused);
      this.$("kart-pause-button").textContent=this.paused?"Fortsæt":"Pause";
      if(this.paused&&this.lobby?.active)this.showToast("Løbet fortsætter online");
      if(this.paused)this.$("kart-resume").focus({preventScroll:true});else{this.audio.unlock();this.canvas.focus({preventScroll:true});}
    }
    showResult(){
      if(this.resultSaved)return;
      this.resultSaved=true;this.input.enabled=false;this.clearControls();
      const result=this.race.result,key=this.recordKey(),old=this.save.records[key];
      const record=!this.lobby?.active&&(!Number.isFinite(old?.time)||old.time<=0||result.time<old.time);
      if(!this.lobby?.active)this.save.records[key]={time:Math.min(Number.isFinite(old?.time)&&old.time>0?old.time:Infinity,result.time),lap:Math.min(Number.isFinite(old?.lap)&&old.lap>0?old.lap:Infinity,result.bestLap)};
      const ghost=this.race.ghost?.complete(result.time,this.race.player.recoveries);
      if(ghost){
        this.save.ghosts||={};this.save.ghosts[this.ghostKey()]=ghost;
        const keys=Object.keys(this.save.ghosts).sort((a,b)=>this.save.ghosts[b].savedAt-this.save.ghosts[a].savedAt);
        keys.slice(4).forEach(k=>delete this.save.ghosts[k]);
      }
      this.persist();
      if(this.cup)this.race.lastRankings.forEach((k,i)=>this.cup.points[k.driver.id]+=CUP_POINTS[i]);
      const finishingRank=id=>this.race.karts.find(k=>k.driver.id===id)?.rank||8;
      const cupDone=this.cup?.round===TRACKS.length-1,standings=this.cup?[...DRIVERS].sort((a,b)=>this.cup.points[b.id]-this.cup.points[a.id]||finishingRank(a.id)-finishingRank(b.id)):null;
      const cupRank=standings?standings.findIndex(d=>d.id===this.selectedDriver)+1:0;
      this.$("result-kicker").textContent=cupDone?"GRAND PRIX · SAMLET RESULTAT":record?"NY PERSONLIG REKORD":"MÅLFLAG";
      this.$("kart-result-title").textContent=cupDone?(cupRank===1?"Pokalen er din!":`Nr. ${cupRank} i Grand Prix`):this.mode==="time"?"Godt kørt!":result.position===1?"Sejren er din!":`Du blev nr. ${result.position}`;
      this.$("result-medal").textContent=cupDone?String(cupRank):String(result.position);
      this.$("kart-result-copy").textContent=`${this.track.name} · ${this.race.player.driver.name}`;
      this.$("result-time").textContent=formatTime(result.time);this.$("result-lap").textContent=formatTime(result.bestLap);
      this.$("race-achievements").innerHTML=[[this.race.player.boosts,"TURBOER"],[this.race.player.tricks,"TRICKS"],[this.race.player.blocks,"BLOKERINGER"],[this.race.player.overtakes,"OVERHALINGER"]].map(([value,label])=>`<span><b>${value}</b>${label}</span>`).join("");
      this.$("result-laps").innerHTML=this.race.player.lapTimes.map((time,i)=>`<li${time===result.bestLap?' class="best-lap"':""}><span>Omgang ${i+1}</span><b>${formatTime(time)}</b>${time===result.bestLap?"<small>BEDST</small>":""}</li>`).join("");
      const rows=this.cup?standings.map((d,i)=>({driver:d,rank:i+1,value:`${this.cup.points[d.id]} point`})):this.race.lastRankings.map(k=>({driver:k.driver,rank:k.rank,value:k.finished?formatTime(k.finishTime):"På banen"}));
      this.$("result-standings").innerHTML=rows.map(r=>`<li class="${r.driver.id===this.selectedDriver?"is-player":""}"><span>${r.rank.toString().padStart(2,"0")}</span><i style="--driver:${r.driver.color}"></i><strong>${r.driver.name}${r.driver.id===this.selectedDriver?" · dig":""}</strong><b>${r.value}</b></li>`).join("");
      this.$("kart-next").hidden=!this.cup||cupDone;this.$("kart-retry").hidden=Boolean(this.lobby?.active||this.cup&&!cupDone);
      this.$("kart-retry").textContent=cupDone?"Kør Grand Prix igen":"Kør igen";
      this.$("kart-result").hidden=false;this.$(this.lobby?.active?"kart-menu-button-result":this.cup&&!cupDone?"kart-next":"kart-retry").focus({preventScroll:true});
      this.audio.tone(523,.18);setTimeout(()=>this.audio.tone(659,.18),160);setTimeout(()=>this.audio.tone(784,.4),320);
      if(["cup","single"].includes(this.mode))try{
        const submission=window.WutborgHighscores?.submit({gameKey:"wutborg-kart",gameTitle:"Wutborg Kart",playerName:this.race.player.driver.name,score:result.score,outcome:result.position===1?"won":"completed",details:{version:this.track.revision,track:this.track.id,difficulty:this.difficulty,position:result.position,seconds:Math.round(result.time*100)/100}});
        submission?.catch(()=>{});
      }catch{/* Local results work offline. */}
    }
    update(dt){
      if(this.paused)return;
      const player=this.race.player,coins=player?.coins||0,boosts=player?.boosts||0,spin=player?.spinTimer||0,charge=player?.driftTimer||0,item=player?.item,state=this.race.state,lap=player?.lap;
      const previousTrick=player?.trickLevel,shadowFlash=player?.decoyFlash||0;
      const controls=this.input.enabled?this.input.read(this.autoGas):EMPTY;this.lookBack=controls.lookBack;
      if(this.lobby?.active)this.lobby.input(controls);
      else if(this.input.split){
        const second=this.input.readSeat(true,this.autoGas);
        if(this.input.secondRecover&&state==="racing"&&!this.race.karts[1].finished)this.race.karts[1].recover(this.track);
        this.input.secondRecover=false;this.lookBack2=second.lookBack;
        this.race.update(dt,[controls,second]);
      }else this.race.update(dt,controls);
      if(this.race.state==="countdown"){
        const n=Math.ceil(this.race.countdown);if(n!==this.lastCountdown){this.lastCountdown=n;this.audio.tone(420,.08,"sine",.14);}
      }
      if(state==="countdown"&&this.race.state==="racing")this.audio.tone(840,.3,"triangle");
      if(player?.decoyFlash>shadowFlash)this.audio.tone(1160,.24,"triangle",.16);
      if(player?.coins>coins)this.audio.tone(1200,.08);
      if(player?.boosts>boosts){this.audio.tone(720,.2,"triangle");this.showToast(player.boostKind||"TURBO!");}
      if(player?.trickLevel>previousTrick)this.audio.tone([0,550,735,980][player.trickLevel],.09,"triangle",.12);
      const stage=driftLevel(player?.driftTimer);
      if(stage>driftLevel(charge))this.audio.tone([0,660,880,1100][stage],.12,"triangle",.15);
      if(player?.item&&player.item!==item)this.audio.tone(990,.12,"triangle",.14);
      if(player?.lap===2&&lap!==2){this.audio.tone(880,.18);this.audio.tone(1320,.3,"triangle",.12);}
      if(player?.spinTimer>spin)this.audio.tone(120,.2,"sawtooth",.08);
      while(this.race.events.length)this.showToast(this.race.events.shift());
      if(this.race.state==="finished"&&!this.resultSaved)this.showResult();
    }
    showToast(text){this.$("kart-toast").textContent=text;this.$("kart-toast").classList.add("visible");this.toastUntil=performance.now()+2400;}
    updateUI(now){
      const p=this.race.player;if(!p)return;
      if(this.input.split){
        this.seatHUDs??=[0,1].map(i=>createSeatHUD(this.$("split-"+i),i));
        const pads=Array.from(navigator.getGamepads?.()||[]).filter(pad=>pad&&pad.connected!==false);
        this.race.humans.forEach((k,i)=>this.seatHUDs[i](this.race,k,now,this.autoGas,pads[i]));
        this.$("split-clock").textContent=formatTime(this.race.elapsed);
        return;
      }
      this.$("kart-position").textContent=this.mode==="time"?"TT":p.rank;this.$("position-total").textContent=this.mode==="time"?"TIDSKØRSEL":`/ ${this.race.karts.length}`;
      this.$("position-total").parentElement.classList.toggle("time-trial",this.mode==="time");
      this.$("kart-lap").textContent=`${Math.min(3,p.lap+1)} / 3`;this.$("kart-time").textContent=formatTime(this.race.elapsed);
      this.$("kart-coins").textContent=String(p.coins).padStart(2,"0");
      this.$("kart-lap-time").textContent=formatTime(this.race.elapsed-p.lapStarted);this.$("kart-wrong-way").hidden=p.wrongWay<.7;
      const best=Math.min(...p.lapTimes,Number.isFinite(this.race.options.bestLap)?this.race.options.bestLap:Infinity);
      this.$("kart-best-lap").textContent=Number.isFinite(best)?formatTime(best):"—";
      const feedback=this.race.lapFeedback,banner=this.$("lap-feedback");
      banner.hidden=!feedback||this.race.elapsed-feedback.at>5;
      if(feedback){
        this.$("lap-feedback-title").textContent=feedback.isBest?"BEDSTE OMGANG":`OMGANG ${feedback.lap}`;
        this.$("lap-feedback-time").textContent=formatTime(feedback.time);
        const delta=feedback.delta;
        this.$("lap-feedback-delta").textContent=delta===null?"Din første omgang":`${delta>0?"+":"−"}${Math.abs(delta).toFixed(2)} s mod bedste`;
        banner.dataset.faster=String(feedback.isBest);
      }
      this.$("draft-meter").hidden=p.slipstream<.02;
      this.$("draft-fill").style.width=`${p.slipstream*100}%`;
      this.$("draft-label").textContent=p.slipstream>.95?"SLIPSTRØM · OVERHAL!":"SLIPSTRØM";
      const ahead=this.race.lastRankings[p.rank-2];
      this.$("rival-gap").hidden=this.mode==="time";
      this.$("ghost-status").hidden=this.mode!=="time";
      const savedGhost=this.race.ghost?.saved;
      this.$("ghost-name").textContent=savedGhost?`DIN GHOST · ${formatTime(savedGhost.time)}`:"DIN FØRSTE GHOST";
      const reference=this.race.ghost?.timeAtProgress(p.progress),ghostDelta=reference===null||reference===undefined?null:this.race.elapsed-reference;
      this.$("ghost-delta").textContent=ghostDelta===null?"Kør tre omgange uden at bruge Tilbage":Math.abs(ghostDelta)<.005?"På niveau med din ghost":`${ghostDelta>0?"+":"−"}${Math.abs(ghostDelta).toFixed(2)} s · ${ghostDelta>0?"bagud":"foran"}`;
      this.$("ghost-status").dataset.faster=String(ghostDelta!==null&&ghostDelta<=0);
      const humanRival=this.mode==="online"&&ahead&&!ahead.isAI;
      this.$("rival-name").textContent=ahead?`${ahead.rank} · ${ahead.driver.name}${humanRival?" · Spiller":""}`:"Du fører løbet";
      this.$("rival-distance").textContent=ahead?(ahead.finished?"Har krydset målet":`≈ ${Math.max(0,(ahead.progress-p.progress)/Math.max(100,p.speed,ahead.speed)).toFixed(1)} s foran`):"Hold din linje";
      this.drawRadar();
      const roulette=p.itemRoulette>0,rouletteFront=roulette&&!p.item,types=Object.values(ITEM_TYPES),item=rouletteFront?types[Math.floor(now/85)%types.length]:ITEM_TYPES[p.item];
      this.$("kart-item").title=item?.help||"";this.$("kart-item").hidden=false;document.querySelector('[data-kart-control="item"]').hidden=false;
      for(const id of ["item-icon","touch-item-icon"]){
        this.$(id).classList.toggle("rocket-icon",item===ITEM_TYPES.redShell);
        this.$(id).classList.toggle("pulse-icon",item===ITEM_TYPES.shell);
        this.$(id).classList.toggle("tornado-icon",item===ITEM_TYPES.tornado);
        this.$(id).classList.toggle("shock-icon",item===ITEM_TYPES.horn);
      }
      const ammo=p.item==="shell"?p.itemCharges+" skud tilbage":"";
      this.$("item-icon").textContent=item?.icon||"?";this.$("item-name").textContent=rouletteFront?"Finder item…":item?.name||(this.mode==="time"?"Turboerne er brugt":"Saml en itemboks");
      this.$("kart-item").style.setProperty("--item",item?.color||"#a3b4bf");this.$("kart-item").classList.toggle("has-item",Boolean(p.item));
      this.$("item-hint").textContent=p.defending?"BESKYTTER BAG DIG":ammo?ammo.toUpperCase():p.item?(p.itemCharges>1?`${p.itemCharges} TILBAGE · SPACE` : "SPACE / TRYK"):roulette?"…":"PÅ BANEN";
      this.$("item-charges").hidden=!p.item||(!ammo&&p.itemCharges<2);this.$("item-charges").textContent=String(p.itemCharges);
      const reserve=ITEM_TYPES[p.reserveItem],reserveRoulette=roulette&&Boolean(p.item||p.pendingReserve);
      const reserveView=reserveRoulette?types[Math.floor(now/85)%types.length]:reserve;
      this.$("reserve-icon").classList.toggle("rocket-icon",reserveView===ITEM_TYPES.redShell);
      this.$("reserve-icon").classList.toggle("pulse-icon",reserveView===ITEM_TYPES.shell);
      this.$("reserve-icon").classList.toggle("tornado-icon",reserveView===ITEM_TYPES.tornado);
      this.$("reserve-icon").classList.toggle("shock-icon",reserveView===ITEM_TYPES.horn);
      this.$("reserve-icon").textContent=reserveView?.icon||"+";
      this.$("reserve-name").textContent=reserveRoulette?"Finder item…":reserve?.name||"RESERVE";
      this.$("item-reserve").style.setProperty("--item",reserve?.color||"#91b5b6");
      this.$("item-reserve").setAttribute("aria-label",reserve?`Næste item: ${reserve.name}`:"Tom reserveplads");
      this.$("item-reserve").hidden=this.mode==="time";
      this.$("kart-item").classList.toggle("defending",p.defending);
      const canDefend=["banana","shell","redShell"].includes(p.item);
      const touchOnline=this.mode==="online"&&matchMedia("(pointer:coarse)").matches;
      this.$("defend-hint").hidden=!canDefend;
      this.$("defend-hint").textContent=p.defending?"FORSVAR AKTIVT":touchOnline?"HOLD BESKYT":"HOLD V / LB · BESKYT";
      const threat=this.race.incoming(p),warning=canDefend?
        (touchOnline?"RAKET · HOLD BESKYT":"↯ RAKET BAG DIG · HOLD V / BESKYT"):
        p.item==="horn"?"↯ RAKET BAG DIG · BRUG TRYKBØLGE":"↯ RAKET BAG DIG!";
      const crossing=this.track.obstacles.find(o=>o.name&&o.s>p.road.s&&o.s-p.road.s<Math.max(300,p.speed*1.7));
      const shadowLabel="◈  SKYGGEBIL · "+Math.ceil(p.decoyTimer)+" s";
      const alert=threat?(p.decoyTimer?"SKYGGEN DÆKKER DIG":p.item==="decoy"?"RAKET · BRUG SKYGGEBIL":warning):crossing?"⚠ "+crossing.name+" krydser banen":p.decoyTimer?shadowLabel:p.magnetTimer?"MAGNETFELT":p.gliding?"SVÆV · BREMS FOR AT LANDE":p.zone==="water"?"UNDER VAND · DRIFT FOR OPDRIFT":p.zone==="magnet"?"MAGNETGREB":"";
      const warningBadge=this.$("incoming-warning");
      warningBadge.hidden=!alert;warningBadge.textContent=alert;
      warningBadge.classList.toggle("shadow-car",alert===shadowLabel||alert==="SKYGGEN DÆKKER DIG");
      warningBadge.classList.toggle("magnetic",alert==="MAGNETFELT");
      this.$("kart-touch-defend").hidden=this.mode==="time";this.$("kart-touch-defend").disabled=!canDefend;
      const airborne=p.airHeight>0&&!p.spinTimer;
      const driftButton=document.querySelector('[data-kart-control="drift"]');
      const action=airborne?"TRICK":"DRIFT";
      if(driftButton.textContent!==action){
        driftButton.textContent=action;
        driftButton.setAttribute("aria-label",airborne?"Hold for et længere lufttrick":"Drift");
      }
      if(!this.toastUntil){
        const approaching=!p.airHeight&&p.speed>150&&!p.rampCooldown&&this.track.ramps.some(ramp=>
          ramp.s>=p.road.s&&ramp.s-p.road.s<p.speed*.85&&Math.abs(p.road.lateral)<ramp.halfWidth&&
          Math.abs(angleDelta(p.velocityHeading,ramp.heading))<1);
        const corner=airborne||approaching?"":cornerPrompt(p,this.track);
        const prompt=this.race.state==="racing"&&!p.spinTimer&&!!(corner||approaching||airborne&&!p.trick);
        const toast=this.$("kart-toast");
        toast.classList.toggle("visible",prompt);
        if(prompt)toast.textContent=corner?corner:approaching?"Tryk DRIFT i luften":p.driftHeld?"Slip og tryk igen for trick":"Tryk for rulning · Hold for salto";
      }
      const moment=this.$("race-moment");
      const tornado=tornadoMessage(p),shock=shockMessage(p);
      moment.hidden=!(shock||tornado||p.decoyFlash||p.failedLanding||p.guardFlash||(!p.trick&&p.boostTimer));
      moment.textContent=shock?shock.toUpperCase():tornado?tornado.toUpperCase():p.decoyFlash?"SKYGGEN TOG "+p.decoySaved.toUpperCase()+"!":p.failedLanding?"SKÆV LANDING!":p.guardFlash?"BLOKERET!":p.boostKind||"TURBO!";
      moment.dataset.kind=shock?"shock":tornado?"wind":p.decoyFlash?"shadow":p.failedLanding?"miss":p.guardFlash?"guard":"boost";
      this.$("launch-hint").hidden=this.race.state!=="countdown";
      this.$("launch-hint").textContent=this.race.startTooEarly?"SLIP · Vent på 2":this.race.startCharge>.18?"HOLD!":this.race.countdown<=2.15&&this.race.countdown>1?"GIV GAS NU!":this.autoGas?"Hold DRIFT ved 2":"Hold GAS ved 2";
      document.querySelector('[data-kart-control="item"]').setAttribute("aria-label",ammo?"Skyd Puls, "+ammo:"Brug item");
      this.$("kart-item").setAttribute("aria-label",ammo?"Skyd Puls, "+ammo:item?`Brug ${item.name}: ${item.help}`:this.mode==="time"?"Alle tre turboer er brugt":"Ingen item. Saml en itemboks på banen.");
      this.$("touch-item-icon").textContent=item?.icon||"◆";
      const level=driftLevel(p.driftTimer),stage=driftStages[level],meter=this.$("drift-meter");
      const progress=p.trick?p.trickTime/p.trick.duration:Math.min(1,p.driftTimer/driftStages[3].time);
      this.$("drift-fill").style.width=(progress*100)+"%";
      meter.dataset.level=String(p.trickLevel||level);
      meter.classList.toggle("trick",Boolean(p.trick));
      meter.hidden=!moment.hidden&&!p.trick&&!p.drifting;
      meter.style.setProperty("--drift",p.trick?.color||stage.color);
      this.$("drift-label").textContent=p.trick?
        p.trickLevel+" · "+p.trick.name.toUpperCase()+(p.trickComplete?" ✓":""):
        p.drifting?(level?stage.name+" · SLIP":"LADER TURBO"):p.boostTimer>0?"TURBO!":p.offroad?"TILBAGE PÅ ASFALTEN":"DRIFT";
      meter.classList.toggle("active",Boolean(p.trick||p.drifting||p.boostTimer));
      this.$("kart-countdown").hidden=this.race.state!=="countdown"&&!(this.race.state==="racing"&&this.race.elapsed<.7);
      this.$("kart-countdown").textContent=this.race.state==="countdown"?Math.ceil(this.race.countdown):"KØR!";
      document.body.classList.toggle("kart-boosting",p.boostTimer>0&&!this.paused);this.drawMinimap();
    }
    drawRadar(){
      const canvas=this.$("kart-radar"),ctx=canvas.getContext("2d"),near=this.race.proximity();
      this.$("proximity-radar").hidden=this.mode==="time";
      ctx.clearRect(0,0,90,110);ctx.fillStyle="#ffffff0d";ctx.fillRect(24,0,42,110);
      ctx.setLineDash([3,5]);ctx.strokeStyle="#ffffff35";ctx.beginPath();ctx.moveTo(45,0);ctx.lineTo(45,110);ctx.stroke();ctx.setLineDash([]);
      for(const o of near){ctx.fillStyle=o.kart.driver.color;ctx.fillRect(45+o.lateral*.24-4,65-o.forward*.24-6,8,12);}
      ctx.fillStyle="#efffce";ctx.fillRect(40,59,10,14);ctx.strokeStyle="#fff";ctx.strokeRect(40,59,10,14);
      for(const side of [-1,1])this.$(side<0?"proximity-left":"proximity-right").hidden=!near.some(o=>Math.abs(o.forward)<70&&o.lateral*side>15&&Math.abs(o.lateral)<100);
    }
    drawMinimap(){
      const canvas=this.$("kart-minimap"),ctx=canvas.getContext("2d"),t=this.track;
      const scale=Math.min(196/t.width,176/t.height),x=v=>110+(v-t.cx)*scale,y=v=>100+(v-t.cy)*scale;
      ctx.clearRect(0,0,220,200);ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();
      t.samples.forEach((p,i)=>i?ctx.lineTo(x(p.x),y(p.y)):ctx.moveTo(x(p.x),y(p.y)));ctx.closePath();
      ctx.strokeStyle="#0d1d42dd";ctx.lineWidth=13;ctx.stroke();ctx.strokeStyle="#ffffffeb";ctx.lineWidth=7;ctx.stroke();
      for(const r of t.routes){
        if(r.hidden&&!this.race.player?.foundPath)continue;
        ctx.beginPath();r.path.forEach((p,i)=>i?ctx.lineTo(x(p.x),y(p.y)):ctx.moveTo(x(p.x),y(p.y)));
        ctx.strokeStyle=r.color;ctx.lineWidth=2.7;ctx.stroke();
      }
      ctx.beginPath();t.shortcutPath.forEach((p,i)=>i?ctx.lineTo(x(p.x),y(p.y)):ctx.moveTo(x(p.x),y(p.y)));
      ctx.strokeStyle="#48f5c2";ctx.lineWidth=3;ctx.stroke();
      for(const ramp of t.ramps){
        ctx.save();ctx.translate(x(ramp.x),y(ramp.y));ctx.rotate(ramp.heading);
        ctx.beginPath();ctx.moveTo(-3,-4);ctx.lineTo(3,0);ctx.lineTo(-3,4);
        ctx.strokeStyle="#ffb24c";ctx.lineWidth=2;ctx.stroke();ctx.restore();
      }
      ctx.fillStyle="#edffb1";ctx.fillRect(x(t.start.x)-3,y(t.start.y)-6,6,12);
      // Draw the local driver last when two online racers share a map position.
      const markers=[...this.race.karts].reverse();
      if(this.mode==="online"){
        markers.splice(markers.indexOf(this.race.player),1);
        markers.push(this.race.player);
      }
      for(const k of markers){
        ctx.beginPath();ctx.arc(x(k.x),y(k.y),k===this.race.player?5.5:3.7,0,TAU);ctx.fillStyle=k.driver.color;ctx.fill();
        if(k===this.race.player){ctx.strokeStyle="#fff";ctx.lineWidth=2.5;ctx.stroke();}
        else if(this.mode==="online"&&!k.isAI){ctx.strokeStyle="#55f4ff";ctx.lineWidth=2;ctx.stroke();}
      }
    }
    loop(timestamp){
      this.handleCommands();
      const dt=Math.min(.1,Math.max(0,(timestamp-(this.lastTime||timestamp))/1000));this.lastTime=timestamp;
      if(!this.paused){this.accumulator=Math.min(this.accumulator+dt,.1);while(this.accumulator>=STEP){this.update(STEP);this.accumulator-=STEP;}}
      this.audio.update(this.race.player,!this.paused&&this.race.state==="racing",this.race);
      this.renderer.draw(this.race,dt,{split:this.input.split,lookBack2:this.lookBack2,paused:this.paused,lookBack:Boolean(this.lookBack&&!this.paused&&this.race.state==="racing"),alpha:this.lobby?.active?this.lobby.alpha(timestamp):this.paused?1:this.accumulator/STEP,driver:DRIVERS.find(d=>d.id===this.selectedDriver)});
      if(timestamp-this.lastUI>65){this.updateUI(timestamp);this.lastUI=timestamp;}
      if(this.toastUntil&&timestamp>this.toastUntil){this.$("kart-toast").classList.remove("visible");this.toastUntil=0;}
      requestAnimationFrame(t=>this.loop(t));
    }
  }
  window.WutborgKart={data,formatTime,testHooks:{Kart,Race,RaceAI,RaceGhost,InputManager,AudioManager,KartGame,readSave,EMPTY}};
  if(typeof document!=="undefined")window.addEventListener("DOMContentLoaded",async()=>{
    let canvas=document.getElementById("kart-canvas");if(!canvas)return;
    let renderer;
    try{
      const loadView=window.loadKartView;
      const module=await loadView();
      const [kartModel,rocketModel]=await Promise.all([
        module.loadKartModel().catch(error=>{console.warn("Blender-bilen kunne ikke hentes. Bruger standardbilen.",error);return null;}),
        module.loadRocketModel().catch(error=>{console.warn("Raketten kunne ikke hentes. Bruger standardsymbolet.",error);return null;})
      ]);
      renderer=new module.KartRacer3DRenderer(canvas,kartModel,rocketModel);
    }catch(error){
      console.warn("3D er ikke tilgængelig. Starter 2D-visningen.",error);
      const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;
      renderer=new FallbackRenderer(canvas);document.getElementById("renderer-status").textContent="2D · Kompatibel visning";
    }
    window.wutborgKartGame=new KartGame(renderer,canvas);
    document.getElementById("kart-loading").hidden=true;
  });
})(typeof window==="undefined"?globalThis:window);
