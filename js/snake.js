"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const canvas = $("game");
  const board = new SnakeView.Board(canvas);
  const storage = window.WutborgGameStorage;
  const levels = [...document.querySelectorAll("[data-level]")];
  const directions = [...document.querySelectorAll("[data-direction]")];
  const held = new Set();
  const keys = {ArrowUp:"UP", ArrowDown:"DOWN", ArrowLeft:"LEFT", ArrowRight:"RIGHT",
    KeyW:"UP", KeyS:"DOWN", KeyA:"LEFT", KeyD:"RIGHT"};
  const saved = storage.getItem("snakeLevel");
  let level = levels.some(b=>b.dataset.level===saved) ? saved : "medium";
  let arcade = storage.getItem("snakeMode")==="neon";
  let muted = storage.getItem("snakeSound")==="off";
  let round, best, phase, countdown, pointer, audio, lastFrame;
  const theme = () => arcade ? "neon" : "realistic";
  const recordKey = () => "snakeHS_"+theme()+"_"+level;
  const labels = {let:"Let",medium:"Medium",svær:"Svær"};

  function setIcon(button,id,label) {
    button.querySelector("use").setAttribute("href","#"+id);
    button.title=label;
    button.setAttribute("aria-label",label);
  }
  function syncSound() {
    setIcon($("audio"), muted ? "mute":"sound", muted ? "Slå lyd til":"Slå lyd fra");
  }
  function unlockAudio() {
    if (muted || !window.AudioContext) return;
    audio ||= new AudioContext();
    if (audio.state==="suspended") void audio.resume();
  }
  function rustle() {
    if (!audio || muted) return;
    const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*.23),audio.sampleRate);
    const data=buffer.getChannelData(0);
    for (let i=0;i<data.length;i++) {
      const t=i/data.length;
      data[i]=(Math.random()*2-1)*Math.sin(Math.PI*t)**2;
    }
    const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
    source.buffer=buffer;
    filter.type="bandpass";
    filter.frequency.setValueAtTime(3800,audio.currentTime);
    filter.frequency.exponentialRampToValueAtTime(650,audio.currentTime+.23);
    gain.gain.value=.18;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }
  function sound(notes, duration=.12) {
    if (!audio || muted) return;
    notes.forEach((hz,i)=>{
      const tone=audio.createOscillator(), gain=audio.createGain();
      const when=audio.currentTime+i*duration*.72;
      tone.type=arcade ? "square" : "sine";
      tone.frequency.setValueAtTime(hz,when);
      if (!arcade) tone.frequency.exponentialRampToValueAtTime(hz*.65,when+duration);
      gain.gain.setValueAtTime(.0001,when);
      gain.gain.exponentialRampToValueAtTime(arcade ? .055 : .2,when+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
      tone.connect(gain).connect(audio.destination);
      tone.start(when);
      tone.stop(when+duration);
    });
  }

  function scores() {
    $("score").textContent=round.score;
    $("length-value").textContent=round.length;
    $("highscore").textContent=Math.max(best,round.score);
  }
  function updatePower() {
    const effects=[];
    if (round.combo) effects.push("Kombi ×"+round.combo+" · "+Math.ceil(round.comboUntil-round.time)+" s");
    if (round.magnetUntil>round.time) effects.push("Magnet · "+Math.ceil(round.magnetUntil-round.time)+" s");
    if (round.bonus) effects.push((arcade ? "Lyn" : "Guldæg")+" · "+Math.ceil(round.bonusUntil-round.time)+" s");
    const text=effects.join("   /   ");
    if ($("power").textContent!==text) {
      $("power").textContent=text;
      $("power").hidden=!text;
    }
  }
  function changePhase(next) {
    if (phase!=="countdown" || next!=="playing") {
      held.clear();
      pointer=null;
    }
    phase=next;
    document.body.dataset.phase=phase;
    const overlay=phase==="paused" || phase==="gameover";
    $("options").hidden=phase!=="menu";
    $("actions").hidden=phase==="menu" || overlay;
    $("overlay").hidden=!overlay;
    $("countdown").hidden=phase!=="countdown";
    $("power").hidden=phase!=="playing" || !$("power").textContent;
    if (overlay) {
      $("continue").querySelector("span").textContent=phase==="paused" ? "Fortsæt":"Spil igen";
      $("summary").textContent=round.score+" point · Længde "+round.length;
      $("continue").focus({preventScroll:true});
    }
    if (phase==="playing" || phase==="countdown") canvas.focus({preventScroll:true});
  }
  function menu() {
    document.body.dataset.theme=theme();
    $("logo").src=arcade ? "assets/snake/pixel.webp":"assets/snake/logo.webp";
    $("btn-realistic").setAttribute("aria-pressed",!arcade);
    $("btn-neon").setAttribute("aria-pressed",arcade);
    document.querySelector(".touch-help").textContent=arcade ? "Swipe på banen for at styre":"Tryk eller træk på banen for at styre";
    levels.forEach(b=>b.setAttribute("aria-pressed",b.dataset.level===level));
    // Older rounds had one record per difficulty, shared across both skins.
    // Keep that record as the starting benchmark in each new mode.
    best=Number(storage.getItem(recordKey()) ?? storage.getItem("snakeHS_"+level)) || 0;
    round=new SnakeEngine.Round(arcade,level);
    board.effects=[];
    scores();
    changePhase("menu");
  }
  function onEvent(e) {
    if (e.type==="finish") {
      const won=e.result==="won";
      $("reason").textContent=won ? "Hele banen er fyldt" :
        e.result==="wall" ? "Du ramte kanten":"Du ramte dig selv";
      $("outcome").textContent=won ? "Du vandt!" : round.score>best ? "Ny rekord!" : "Spillet er slut";
      if (round.score>best) {
        best=round.score;
        storage.setItem(recordKey(),best);
      }
      void window.WutborgHighscores?.submit({
        gameKey:"snake",gameTitle:"Snake",score:round.score,outcome:won ? "won":"gameover",
        details:{difficulty:level,theme:theme(),length:round.length}
      });
      changePhase("gameover");
      sound(won ? [523,659,784,1047] : [294,220,147,73],.19);
    } else {
      board.burst(e);
      if (e.type==="spawn") sound([988,1318],.07);
      else {
        if (!arcade) rustle();
        sound(e.bonus ? [523,659,784,1047] : arcade ? [330,440*2**(e.points/4)] : [420,760]);
        scores();
      }
    }
  }
  function start() {
    unlockAudio();
    round=new SnakeEngine.Round(arcade,level,onEvent);
    board.effects=[];
    scores();
    updatePower();
    $("mode-label").textContent=(arcade ? "Arkade":"Realistisk")+" · "+labels[level];
    countdown=1.6;
    $("countdown").textContent="3";
    changePhase("countdown");
    sound([330]);
  }
  function pause() {
    if (phase!=="playing" && phase!=="countdown") return;
    $("reason").textContent=(arcade ? "Arkade":"Realistisk")+" · "+labels[level];
    $("outcome").textContent="Pause";
    changePhase("paused");
  }
  function resume() {
    if (phase==="gameover") start();
    else if (phase==="paused") {
      lastFrame=performance.now();
      changePhase(countdown>0 ? "countdown" : "playing");
    }
  }
  function selectMode(neon) {
    arcade=neon;
    storage.setItem("snakeMode",theme());
    menu();
  }
  $("btn-neon").onclick=()=>selectMode(true);
  $("btn-realistic").onclick=()=>selectMode(false);
  levels.forEach(b=>b.onclick=()=>{
    level=b.dataset.level;
    storage.setItem("snakeLevel",level);
    menu();
  });
  $("audio").onclick=()=>{
    muted=!muted;
    storage.setItem("snakeSound",muted ? "off":"on");
    syncSound();
    unlockAudio();
    sound([523,784]);
    if (phase==="playing") canvas.focus({preventScroll:true});
  };
  $("guide").onclick=()=>{
    pause();
    $("instructions").showModal();
  };
  $("dismiss").onclick=()=>$("instructions").close();
  $("fullscreen").hidden=!document.fullscreenEnabled;
  $("fullscreen").onclick=async()=>{
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { $("fullscreen").hidden=true; }
  };
  document.addEventListener("fullscreenchange",()=>{
    setIcon($("fullscreen"),document.fullscreenElement ? "shrink":"expand",
      document.fullscreenElement ? "Afslut fuld skærm":"Fuld skærm");
  });
  $("start").onclick=$("restart-button").onclick=start;
  $("pause-button").onclick=pause;
  $("continue").onclick=resume;
  $("leave").onclick=$("menu").onclick=menu;

  const canSteer=()=>phase==="playing" || phase==="countdown";
  function steer(direction) {
    if (!canSteer()) return;
    round.steer(direction);
    if (!arcade && held.size>1) {
      let x=0,y=0;
      for (const dir of held) {
        x+=SnakeEngine.vectors[dir][0];
        y+=SnakeEngine.vectors[dir][1];
      }
      if (x || y) round.target=Math.atan2(y,x);
    }
  }
  directions.forEach(b=>{
    b.addEventListener("pointerdown",e=>{
      e.preventDefault();
      steer(b.dataset.direction);
    });
    b.onclick=e=>{ if (!e.detail) steer(b.dataset.direction); };
  });
  document.addEventListener("keydown",e=>{
    if ($("instructions").open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (keys[e.code] && canSteer()) {
      e.preventDefault();
      if (e.repeat) return;
      held.add(keys[e.code]);
      steer(keys[e.code]);
    } else if (e.code==="Escape" && canSteer()) pause();
    else if (e.code==="Space" || e.code==="Enter") {
      if (e.target.closest("button,a") && !(e.code==="Space" && canSteer())) return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase==="menu") start();
      else if (canSteer()) pause();
      else resume();
    }
  });
  document.addEventListener("keyup",e=>{
    if (held.delete(keys[e.code]) && held.size===1 && !arcade) steer([...held][0]);
  });
  window.addEventListener("blur",pause);
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) pause(); });

  function aim(e) {
    const rect=canvas.getBoundingClientRect();
    const scale=canvas.width/rect.width;
    const x=(e.clientX-rect.left)*scale-SnakeView.inset-(round.head.x+.5)*SnakeView.cell;
    const y=(e.clientY-rect.top)*scale-SnakeView.inset-(round.head.y+.5)*SnakeView.cell;
    if (Math.hypot(x,y)>12) {
      round.target=Math.atan2(y,x);
      round.aim={x:round.head.x+x/SnakeView.cell,y:round.head.y+y/SnakeView.cell};
    }
  }
  canvas.addEventListener("pointerdown",e=>{
    if (!canSteer() || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp};
    if (!arcade) aim(e);
  });
  function drag(e) {
    if (e.pointerId!==pointer?.id || !canSteer()) return;
    if (!arcade) return aim(e);
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    if (Math.max(Math.abs(dx),Math.abs(dy))<14) return;
    steer(Math.abs(dx)>Math.abs(dy) ? dx<0 ? "LEFT":"RIGHT" : dy<0 ? "UP":"DOWN");
    pointer.x=e.clientX;
    pointer.y=e.clientY;
  }
  canvas.addEventListener("pointermove",drag);
  canvas.addEventListener("pointerup",e=>{
    if (e.pointerId!==pointer?.id || !canSteer()) return;
    if (arcade) drag(e);
    else if (e.pointerType==="touch" && e.timeStamp-pointer.at<260) {
      const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
      if (Math.hypot(dx,dy)>32) {
        round.aim=null;
        round.target=Math.atan2(dy,dx);
      }
    }
    pointer=null;
  });
  canvas.addEventListener("pointercancel",()=>{ pointer=null; });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt=Math.max(0,Math.min(.1,(now-(lastFrame || now))/1000));
    if (phase==="menu" && dt<.03 && lastFrame) return;
    lastFrame=now;
    if (phase==="paused" || phase==="gameover") return;
    if (phase==="countdown") {
      countdown-=dt;
      if (countdown<=0) {
        changePhase("playing");
        sound([660]);
      } else {
        const label=String(Math.ceil(countdown/0.54));
        if ($("countdown").textContent!==label) sound([330]);
        $("countdown").textContent=label;
      }
    } else if (phase==="playing") {
      round.update(dt);
      if (!round.result) updatePower();
    }
    board.draw(round,phase==="menu",phase==="menu" ? now/1000 : round.time,dt);
  }
  syncSound();
  menu();
  requestAnimationFrame(frame);
})();
