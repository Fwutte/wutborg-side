window.loadKartView=()=>import("./kart-racer-3d.js?v=skimmer43");
(() => {
  "use strict";
  // A production origin must be configured explicitly. Never accept a server URL from a query string.
  const local=["localhost","127.0.0.1"].includes(location.hostname)&&new URLSearchParams(location.search).get("rooms")==="local";
  const endpoint=local?"ws://127.0.0.1:8787":document.querySelector('meta[name="kart-rooms"]')?.content;
  if(!endpoint||(!local&&!/^wss:\/\/[a-z0-9.-]+$/.test(endpoint)))return;
  window.KartLobby=class {
    constructor(game){
      this.game=game;
      const $=game.$;
      $("kart-rooms").hidden=false;
      $("room-create").onclick=()=>this.connect("new");
      $("room-join").onclick=()=>{
        const code=$("room-code").value.trim().toUpperCase();
        if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code))return this.status("Indtast rummets otte tegn.");
        this.connect(code);
      };
      $("room-leave").onclick=()=>this.leave();
      $("room-start").onclick=()=>this.send({type:"start"});
    }
    status(text){
      this.game.$("room-info").textContent=text;
      if(this.active)this.game.showToast(text);
    }
    send(data){
      if(this.ws?.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify(data));
    }
    leave(){
      clearTimeout(this.retry);
      const old=this.ws;this.ws=null;old?.close();
      this.active=false;this.seat=null;this.attempts=0;this.seq=0;this.tick=-1;this.recover=false;
      const $=this.game.$;
      $("room-start").hidden=$("room-leave").hidden=true;
      $("room-join").disabled=$("room-create").disabled=$("kart-start").disabled=false;
      $("kart-restart").hidden=false;
      this.status("Vælg en bane og opret et rum, eller brug en kode.");
      if(this.restore){
        Object.assign(this.game,this.restore);this.restore=null;
      }
    }
    connect(code,resuming=false){
      const g=this.game,$=g.$;
      if(!resuming){this.leave();g.audio.unlock();}
      $("room-leave").hidden=false;
      $("room-join").disabled=$("room-create").disabled=$("kart-start").disabled=true;
      this.status(resuming?"Genopretter forbindelsen…":"Forbinder…");
      const ws=this.ws=new WebSocket(endpoint+"/"+code);
      ws.onopen=()=>this.send({type:"join",track:g.selectedTrackId,driver:g.selectedDriver,token:this.seat?.token});
      ws.onmessage=e=>{
        if(this.ws!==ws)return;
        const p=JSON.parse(e.data);
        if(p.type==="seat"){this.seat=p;this.attempts=0;return;}
        if(p.type==="roster"){
          const {DRIVERS,TRACKS}=window.WutborgKartData;
          const names=p.ids.map(id=>DRIVERS.find(d=>d.id===id).name);
          $("room-start").hidden=this.seat.id!==p.ids[0]||p.racing;
          $("room-start").disabled=p.connected<2||p.connected!==p.ids.length;
          $("room-code").value=this.seat.code;
          const description=this.seat.code+" · "+TRACKS.find(t=>t.id===p.track).name+" · "+p.connected+"/8 · "+names.join(", ");
          if(!p.racing)this.status(description);
          else if(!this.active){
            this.restore={mode:g.mode,selectedTrackId:g.selectedTrackId,selectedDriver:g.selectedDriver};
            this.active=true;this.ids=p.ids;this.host=p.ids[0];
            g.cup=null;g.mode="online";g.selectedDriver=this.seat.id;g.selectedTrackId=p.track;
            g.startRace();$("kart-restart").hidden=true;
          }
          if(p.racing&&this.active){
            $("race-label").textContent=g.race.player.driver.name+" · "+p.connected+" online";
            $("pause-race-status").textContent="Løbet fortsætter online. Rum "+description;
          }
          return;
        }
        if(p.type==="frame"&&this.active&&p.tick>this.tick)this.frame(p);
      };
      ws.onclose=e=>{
        if(this.ws!==ws)return;
        if(this.seat&&e.code!==1008&&e.code!==4003&&this.attempts++<5){
          this.retry=setTimeout(()=>this.connect(this.seat.code,true),400*this.attempts);
        }else{
          if(this.active)g.showMenu();else this.leave();
          this.status("Forbindelsen er lukket. Kontrollér koden, eller opret et nyt rum.");
        }
      };
    }
    input(cmd){
      if(this.ws?.readyState!==WebSocket.OPEN||this.ws.bufferedAmount>4096)return;
      if(!cmd.itemPressed&&!this.recover&&performance.now()-this.sentAt<33)return;
      this.sentAt=performance.now();
      this.send({...cmd,type:"input",seq:++this.seq,recover:this.recover});
      this.recover=false;
    }
    frame(p){
      const g=this.game,r=g.race;
      this.receivedAt=performance.now();this.duration=Math.max(16,Math.min(150,(p.tick-this.tick)*1000/60));
      r.elapsed=p.elapsed;r.state=p.state;r.countdown=p.countdown;
      p.karts.forEach((v,i)=>{
        const k=r.karts[i];
        k.previousPose=this.tick<0||k.recoveries!==v.recoveries?null:{x:k.x,y:k.y,elevation:k.elevation,heading:k.heading,airHeight:k.airHeight};
        Object.assign(k,v);k.road=r.track.nearest(k.x,k.y,k.road.index);
      });
      this.tick=p.tick;
      r.itemBoxes.forEach((b,i)=>b.cooldown=p.boxes[i]);r.coins.forEach((c,i)=>c.cooldown=p.coins[i]);
      r.traps=p.traps;r.shells=p.shells.map(s=>({...s,target:r.karts[s.target]}));
      r.startCharge=r.player.startCharge;r.startTooEarly=r.player.startTooEarly;r.updateRankings();
      if(p.state==="finished"&&!g.resultSaved){
        r.finish();g.paused=false;g.$("kart-pause").hidden=true;document.body.classList.remove("kart-paused");g.showResult();
      }
    }
    alpha(now){return this.tick<0?1:Math.max(0,Math.min(1,(now-this.receivedAt)/this.duration));}
  };
})();
