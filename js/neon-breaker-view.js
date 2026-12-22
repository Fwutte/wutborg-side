"use strict";

// Keep the simulation in board coordinates. The renderer owns the glow,
// bevels, trails and impact effects, including their reduced-motion variants.
class BreakerView {
  constructor(canvas, reduced) {
    this.ctx = canvas.getContext("2d");
    this.reduced = reduced;
    this.tiles = new Map();
    this.stars = Array.from({length:56}, () => ({
      x: Math.random()*960, v:Math.random(), offset:Math.random()*6.28
    }));
  }

  preview(rows,index) {
    const canvas = document.createElement("canvas");
    canvas.width = 224;
    canvas.height = 72;
    const c = canvas.getContext("2d");
    const palette = ["#ff519d","#ffa954","#fff663","#35ffbc","#1adfff","#537cff","#a883ff","#f175ff"];
    rows.forEach((row,y) => [...row].forEach((ch,x) => {
      if (ch==="0") return;
      c.fillStyle = ({M:"#9eafd1",Y:"#ffd54a",P:"#fa33dd",E:"#ff4940"})[ch] || palette[(y+index*2)%8];
      c.fillRect(x*16, y*9+4, 14,7);
    }));
    return canvas;
  }

  rect(c,x,y,w,h,r,fill) {
    c.fillStyle=fill;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }

  gradient(c,y,h,colors) {
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }

  glow(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+"00");
    c.fillStyle=g;
    c.fillRect(x-r,y-r,r*2,r*2);
  }

  line(c,color,width,...points) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.stroke();
  }

  // Cache glass tiles at double resolution. Glow and highlights are baked
  // once per material and damage state instead of per brick on every frame.
  tile(b) {
    const key=[b.width,b.height,b.color,b.solid,b.hits,b.explosive,b.hidden].join("/");
    if (this.tiles.has(key)) return this.tiles.get(key);
    const tile=document.createElement("canvas");
    const w=b.width,h=b.height,color=b.color;
    tile.width=Math.ceil((w+20)*2);
    tile.height=(h+20)*2;
    const c=tile.getContext("2d");
    c.scale(2,2);
    c.translate(10,10);
    c.lineJoin="round";
    c.lineCap="round";
    const draw=(pad,r,fill)=>this.rect(c,pad,pad,w-pad*2,h-pad*2,r,fill);
    c.shadowBlur=18;
    c.shadowColor=color+"a6";
    draw(0,5,color);
    c.shadowBlur=0;
    draw(1,4,"#100733");
    if (b.hidden) {
      draw(2,4,color+"23");
      c.fillStyle=color;
      c.font="bold 17px sans-serif";
      c.textAlign="center";
      c.fillText("?",w/2,h/2+6);
    } else {
      draw(1.7,3,color);
      draw(1.7,3,this.gradient(c,1,h,["#ffffffaa","#ffffff18","#27005b26","#09022d96","#09012220"]));
      draw(4.5,2,"#06012840");
      draw(5.5,1.8,color);
      draw(5.5,1.8,this.gradient(c,5,h-10,["#ffffff55","#ffffff01","#38002333","#ffffff1c"]));
      this.line(c,"#ffffffbc",1.3,4,2,w-5,2);
      this.line(c,"#ffffff66",1,2.4,4,2.4,h-6);
      this.line(c,"#ffffff55",1,6,h-3,w-7,h-3);
      for (const x of [3,w-3]) {
        const dx = x===3 ? 4 : -4;
        this.line(c,"#ffffff6b",1,x,3,x+dx,7);
        this.line(c,"#08053452",1,x,h-3,x+dx,h-7);
      }
      c.fillStyle="#ffffff25";
      c.beginPath();
      c.moveTo(w*.37,5);
      c.lineTo(w*.63,5);
      c.lineTo(w*.42,h-6);
      c.lineTo(w*.16,h-6);
      c.fill();
      if (b.solid || b.explosive) {
        const cx=w/2,cy=h/2;
        this.rect(c,8,5,w-16,h-10,3,"#171432ce");
        if (b.solid) {
          for (let j=-1;j<=1;j++) this.line(c,color,3,cx-3+j*9,cy+4,cx+3+j*9,cy-4);
        } else {
          for (const sign of [-1,1]) {
            this.line(c,"#ffdf95",3,cx-4,cy+4*sign,cx+4,cy-4*sign);
            this.line(c,color,2,cx+sign*11,cy-3,cx+sign*14,cy,cx+sign*11,cy+3);
          }
        }
      } else if (b.hits>1) {
        for(let i=0;i<b.hits;i++) {
          const x=w/2+(i-(b.hits-1)/2)*10;
          this.line(c,"#2103339e",5,x-1,h/2+3,x+1,h/2-3);
          this.line(c,"#fff",2,x-1,h/2+3,x+1,h/2-3);
        }
      }
    }
    this.tiles.set(key,tile);
    return tile;
  }

  guardian(c,b,clock) {
    const w=b.width,h=b.height, color=b.color;
    c.save();
    c.translate(b.x+w/2,b.y+h/2);
    this.glow(c,0,0,100,color+"45");
    if (b.glow>clock) c.globalAlpha=.6;
    for (let side=0;side<2;side++) {
      c.beginPath();
      c.moveTo(0,-h/2);
      c.lineTo(w*.18,-h*.35);
      c.lineTo(w*.48,-h/2);
      c.lineTo(w/2,h*.2);
      c.lineTo(w*.35,h*.48);
      c.lineTo(0,h*.32);
      c.closePath();
      c.fillStyle=this.gradient(c,-h/2,h,["#ece6ff","#6552be","#171545","#391166","#131044"]);
      c.fill();
      c.lineWidth=2;
      c.strokeStyle=color;
      c.stroke();
      for (const x of [51,70,89]) {
        this.line(c,"#150839",10,x+6,-10,x,7);
        this.line(c,color,4,x+6,-10,x,7);
      }
      this.line(c,"#fff",2,101,-h/2+3,113,-h/2+3);
      c.scale(-1,1);
    }
    const r=h*.56;
    this.rect(c,-r,-r,r*2,r*2,r,color);
    this.rect(c,-r+3,-r+3,2*r-6,2*r-6,r,"#130c39");
    const iris=this.reduced ? 12 : 13+Math.sin(clock*.008)*3;
    this.glow(c,0,0,r,color);
    this.rect(c,-iris,-iris,iris*2,iris*2,iris,color);
    this.rect(c,-6,-6,12,12,6,"white");
    for(let i=0;i<b.maxHits;i++) {
      this.rect(c,(i-b.maxHits/2)*32,-h/2-26,28,8,2,i<b.hits ? color : "#4d4469");
    }
    c.restore();
  }

  drawBricks(c,game,t) {
    for(const b of game.bricks) {
      if (!b.active) continue;
      if (b.guardian) {
        this.guardian(c,b,game.clock);
        continue;
      }
      const tile=this.tile(b);
      c.drawImage(tile,b.x-10,b.y-10,tile.width/2,tile.height/2);
      if (b.glow>game.clock) {
        c.globalAlpha=.72*(b.glow-game.clock)/130;
        this.rect(c,b.x,b.y,b.width,b.height,4,"white");
        c.globalAlpha=1;
      }
      if (!this.reduced && Math.sin(t*2+b.pulse*8)>.997 && !b.hidden) {
        this.glow(c,b.x+6,b.y+2,11,"#ffffffdf");
      }
    }
  }

  paddle(c,game) {
    const p=game.paddle, w=p.width, h=p.height;
    const laser=p.laserUntil>game.clock;
    const color=p.catchUntil>game.clock ? "#54ff89" : "#32f9ff";
    c.save();
    c.translate(p.x,p.y+(this.reduced ? 0 : game.recoil*4));
    if (laser) {
      for (const x of [17,w-17]) {
        this.rect(c,x-4,-11,8,h+6,3,"#fb378e");
        this.rect(c,x-2,-10,4,9,2,"#fff2a1");
        this.glow(c,x,-11,12,"#ff7728bd");
      }
    }
    c.shadowColor=color;
    c.shadowBlur=16;
    this.rect(c,0,0,w,h,7,"#47cdff");
    c.shadowBlur=0;
    this.rect(c,1,1,w-2,h-2,6,this.gradient(c,0,h,["#fff","#58caff","#242160","#130b34","#6b5bca"]));
    this.rect(c,10,3,w-20,h-6,5,"#0a0a35");
    this.rect(c,8,0,w-16,4,2,color);
    this.line(c,"white",1.8,11,1,w-11,1);
    for (let side=0;side<2;side++) {
      this.rect(c,1,0,16,h,6,this.gradient(c,0,h,["#ffe9ff","#ff49b3","#b60e75","#610764","#ed6dff"]));
      this.line(c,"#ffe1ff",2,4,4,10,4);
      for (const x of [w/2-21,w/2-15]) this.line(c,color,1.8,x,6,x+3,h*.55,x,h-4);
      c.translate(w,0);
      c.scale(-1,1);
    }
    c.fillStyle="#fff052";
    c.font="900 "+(h*.8)+"px sans-serif";
    c.textAlign="center";
    c.fillText("ϟ",w/2,h*.85);
    c.restore();
  }

  guide(c,ball,game) {
    const ratio=game.launchRatio(ball);
    const vy=-Math.sqrt(1-ratio*ratio);
    for(let i=1;i<=13;i++) {
      const d=(game.tall ? 24 : 13)*i+ball.radius;
      let x=ball.x+ratio*d;
      if (x<ball.radius) x=2*ball.radius-x;
      if (x>game.width-ball.radius) x=2*(game.width-ball.radius)-x;
      const y=ball.y+vy*d;
      c.globalAlpha=1-i/15;
      this.rect(c,x-2.5,y-2.5,5,5,2.5,"#a3ffff");
    }
    c.globalAlpha=1;
  }

  ball(c,b,game) {
    const r=b.radius, color=game.isFireActive() ? "#ff8024" : game.isThroughActive() ? "#ff70e7" : "#29edff";
    if (b.stuck) this.guide(c,b,game);
    if (!this.reduced) {
      const n=b.trail.length;
      for(let i=n-1;i>=0;i--) {
        const p=b.trail[i];
        const radius=r*(1-i/n);
        c.globalAlpha=.32*(1-i/n);
        this.rect(c,p.x-radius,p.y-radius,radius*2,radius*2,radius,color);
      }
      c.globalAlpha=1;
    }
    this.glow(c,b.x,b.y,3.2*r,color+"9c");
    this.rect(c,b.x-r,b.y-r,r*2,r*2,r,color);
    const g=c.createRadialGradient(b.x-r*.3,b.y-r*.4,2,b.x,b.y,r);
    g.addColorStop(0,"#fff");
    g.addColorStop(.64,"#f0ffff");
    g.addColorStop(1,color);
    this.rect(c,b.x-r+1,b.y-r+1,2*r-2,2*r-2,r-1,g);
  }

  draw(game) {
    const c=this.ctx, w=game.width,h=game.height,t=game.clock/1000;
    c.clearRect(0,0,w,h);
    c.save();
    c.lineCap="round";
    if (game.shake && !this.reduced) {
      c.translate((Math.random()-.5)*game.shake,(Math.random()-.5)*game.shake);
    }
    for (const s of this.stars) {
      c.globalAlpha=this.reduced ? .3 : .43+.35*Math.sin(t*1.8+s.offset);
      c.fillStyle="#b9aaff";
      c.fillRect(s.x,s.v*h,1.8,1.8);
    }
    c.globalAlpha=1;
    this.drawBricks(c,game,t);
    for(const ray of game.rays) {
      if(game.clock-ray.at>300) continue;
      c.globalAlpha=1-(game.clock-ray.at)/300;
      this.line(c,"#bd43ff99",10,ray.x,ray.y,ray.tx,ray.ty);
      this.line(c,"#fbdeff",3,ray.x,ray.y,ray.tx,ray.ty);
    }
    c.globalAlpha=1;
    for(const drop of game.powerUps) {
      const def=game.powerDefinitions[drop.type];
      const x=drop.x-drop.width/2, y=drop.y-drop.height/2;
      c.shadowBlur=14;
      c.shadowColor=def.color;
      this.rect(c,x,y,drop.width,drop.height,10,def.color);
      c.shadowBlur=0;
      this.rect(c,x+3,y+3,drop.width-6,drop.height-6,7,def.tone==="bad" ? "#6d0029" : "#080928");
      c.textAlign="center";
      c.font="1000 "+(drop.height*.68)+"px DM, sans-serif";
      c.fillStyle="#fff";
      c.fillText(def.label,drop.x,drop.y+drop.height*.24);
    }
    for (const b of game.bullets) {
      this.glow(c,b.x,b.y,14,"#ffbe29de");
      this.rect(c,b.x-2,b.y,4,17,2,"#fff389");
    }
    if (!this.reduced) {
      for(const p of game.particles) {
        c.globalAlpha=Math.min(1,p.life*2);
        this.line(c,p.color,p.size*.63,p.x,p.y,p.x-p.vx*.04,p.y-p.vy*.04);
      }
      c.globalAlpha=1;
      if(game.flash>0) {
        c.globalAlpha=game.flash*.15;
        c.fillStyle="#ff5c9e";
        c.fillRect(0,0,w,h);
        c.globalAlpha=1;
      }
    }
    if (game.popups.length) {
      c.save();
      c.fillStyle="#fff";
      c.font="900 "+(game.tall ? 28 : 18)+"px DM, sans-serif";
      c.textAlign="center";
      c.shadowBlur=6;
      c.shadowColor="#070128";
      for (const p of game.popups) {
        const a=(game.clock-p.at)/580;
        c.globalAlpha=1-a;
        c.fillText("+"+p.gain,p.x,Math.max(28,p.y-40*a));
      }
      c.restore();
    }
    this.paddle(c,game);
    for (const b of game.balls) this.ball(c,b,game);
    if(game.multiplier>1 && game.state==="playing") {
      const x=w/2, y=game.tall ? 46 : 26;
      c.fillStyle="#fff285";
      c.textAlign="center";
      c.font="italic 1000 "+(game.tall ? 33 : 20)+"px DM,sans-serif";
      c.fillText("KOMBO ×"+game.multiplier,x,y);
      const left=Math.max(0,1-(game.clock-game.lastHit)/3000)*56;
      this.line(c,"#ff6bae",3,x-left,y+6,x+left,y+6);
    }
    c.restore();
  }
}
