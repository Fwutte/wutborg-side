"use strict";

// Keep the simulation in board coordinates. The renderer owns the glow,
// bevels, trails and impact effects, including their reduced-motion variants.
class BreakerView {
  constructor(canvas, reduced) {
    this.ctx = canvas.getContext("2d");
    this.reduced = reduced;
    this.tiles = new Map();
    this.bursts = [];
    this.lights = document.querySelector(".title-lights").getContext("2d");
    this.lastTitle = -Infinity;
    this.bat = new Image();
    this.bat.src = document.querySelector(".hero-bat").src;
    this.sentinel = new Image();
    this.titan = new Image();
    this.sentinel.src = "assets/breaker/sentinel.webp";
    this.titan.src = "assets/breaker/titan.webp";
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
      draw(4.5,2,"#06012883");
      draw(5.5,1.8,color);
      draw(5.5,1.8,this.gradient(c,5,h-10,["#ffffff83","#ffffff25","#2903404a","#19054b3a","#ffffff52"]));
      this.line(c,"#ffffffbc",1.3,4,2,w-5,2);
      this.line(c,"#ffffff66",1,2.4,4,2.4,h-6);
      this.line(c,"#ffffff55",1,6,h-3,w-7,h-3);
      for (const x of [3,w-3]) {
        const dx = x===3 ? 4 : -4;
        this.line(c,"#ffffff6b",1,x,3,x+dx,7);
        this.line(c,"#08053452",1,x,h-3,x+dx,h-7);
      }
      this.line(c,"#ffffff7b",1,7,6,w-7,6);
      this.line(c,"#ffffff88",1,w-2.5,h-10,w-2.5,h-5);
      c.fillStyle="#ffffff32";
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

  // Angular pieces spin on two axes so their front and back catch different light.
  shard(c,x,y,size,angle,color) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    const r=size*(.1+.36*Math.abs(Math.cos(angle*1.6)));
    c.beginPath();
    c.moveTo(-size,0);
    c.lineTo(size*.62,-r);
    c.lineTo(size,r);
    c.closePath();
    c.fillStyle=color;
    c.fill();
    c.lineWidth=.85;
    c.strokeStyle="#fff";
    c.stroke();
    c.beginPath();
    c.moveTo(-size,0);
    c.lineTo(size*.62,-r);
    c.lineTo(size*.24,0);
    c.fillStyle="#ffffffaa";
    c.fill();
    c.restore();
  }

  title(time) {
    if (this.reduced || time-this.lastTitle<33) return;
    this.lastTitle=time;
    const c=this.lights, surface=c.canvas;
    const w=Math.min(innerWidth,1600),h=Math.round(w*innerHeight/innerWidth);
    if (surface.width!==w || surface.height!==h) {
      surface.width=w;
      surface.height=h;
    }
    const mobile=w/h<=1.2, t=time/1000, unit=Math.min(w,h);
    c.clearRect(0,0,w,h);
    c.save();
    c.globalCompositeOperation="lighter";
    for (const side of [-1,1]) {
      const blue=side<0;
      const x=w*(blue ? (mobile ? .208 : .189) : .836);
      const y=h*(blue ? (mobile ? .762 : .478) : (mobile ? .746 : .442));
      const color=blue ? "#10bbff" : "#ff4229";
      const cycle=(t*.48+(blue ? 0 : .5))%1;
      const power=Math.pow(1-cycle,6);
      this.glow(c,x,y,unit*(.07+.14*power),color+"bd");
      c.globalAlpha=.32+.68*power;
      this.line(c,color+"ab",1,x-unit*.15,y,x+unit*.15,y);
      for (let i=0;i<32;i++) {
        const a=i*2.4, k=(cycle+i%4*.25)%1, d=unit*k*(.12+.05*(i%4));
        c.globalAlpha=(1-k)*.9;
        this.shard(c,x+Math.cos(a)*d,y+Math.sin(a)*d+unit*k*k*.09,
          unit*(.003+i%5*.003),a+k*6,i%3 ? color : "#9429fe");
      }
    }
    // A circular launch pad and rising motes sit just behind the menu paddle.
    const short=h<=580 && w>h;
    const radius=short ? h*.27 : mobile ? Math.min(w*.37,h*.31) : Math.min(w*.18,h*.31);
    const floor=h*(short ? .98 : mobile ? .94 : .955)-radius*.085;
    c.translate(w*.5,floor);
    for(let i=0;i<48;i++) {
      const k=(i*.382+t*(.3+i%3*.08))%1;
      const x=Math.sin(i*12)*radius*.72,y=-k*radius*.63;
      c.globalAlpha=Math.sin(k*Math.PI)*.82;
      this.line(c,i%2 ? "#59faff" : "#ff7dff",1.3,x,y,x,y+radius*.035*k);
    }
    c.scale(1,.12);
    c.globalAlpha=.8;
    this.glow(c,0,0,radius,"#29afff");
    for(let i=0;i<4;i++) {
      c.beginPath();
      c.arc(0,0,radius*(.61+i*.12),0,2*Math.PI);
      c.strokeStyle=i%2 ? "#50faff" : "#ff56f9";
      c.lineWidth=i===2 ? 8 : 3;
      c.lineDashOffset=radius*t*(i%2 ? .4 : -.6);
      c.setLineDash(i===2 ? [radius*.1,radius*.035] : []);
      c.stroke();
    }
    c.restore();
  }

  impact(x,y,color,at,scale) {
    if (this.reduced) return;
    if (this.bursts.length>=18) this.bursts.shift();
    this.bursts.push({x,y,color,at,scale});
  }

  drawImpacts(c,clock) {
    if (!this.bursts.length) return;
    this.bursts=this.bursts.filter(b=>clock-b.at<640);
    c.save();
    for (const b of this.bursts) {
      const k=(clock-b.at)/640;
      const r=b.scale*(8+73*(1-(1-k)**3));
      if (k<.53) {
        c.globalAlpha=(1-k/.53)**2;
        this.glow(c,b.x,b.y,r*1.45,b.color);
        this.glow(c,b.x,b.y,r*.64,"#ffffff");
        c.strokeStyle=b.color;
        c.lineWidth=4-6*k;
        c.beginPath();
        c.arc(b.x,b.y,r,0,Math.PI*2);
        c.stroke();
        this.line(c,"white",1.4,b.x-r*1.6,b.y,b.x+r*1.6,b.y);
      }
      c.globalAlpha=1-k;
      for (let i=0;i<6*b.scale;i++) {
        const a=i*2.4+b.x;
        const d=(r+38*k)*(.55+i%5*.17);
        this.shard(c,b.x+Math.cos(a)*d,b.y+Math.sin(a)*d+96*k*k,
          (4+i%4*2)*(1-k*.7),a+k*8,b.color);
      }
    }
    c.restore();
  }

  guardian(c,b,clock) {
    const w=b.width,h=b.height, color=b.color;
    const ship=b.maxHits===4 ? this.sentinel : this.titan;
    const t=this.reduced ? 0 : clock*.001;
    const hit=Math.max(0,(b.glow-clock)/180);
    c.save();
    c.translate(b.x+w/2,b.y+h/2);
    this.glow(c,0,0,175,color+"52");
    for (let i=0;i<2;i++) {
      c.save();
      c.scale(1,.38);
      c.beginPath();
      c.arc(0,0,w*.55,t*1.7+i*Math.PI,t*1.7+i*Math.PI+2.55);
      c.lineWidth=3;
      c.strokeStyle=color+"bc";
      c.stroke();
      this.glow(c,Math.cos(t*1.7+i*Math.PI)*w*.55,Math.sin(t*1.7+i*Math.PI)*w*.55,17,color);
      c.restore();
    }
    // The projected shield outlines the actual collision surface.
    this.rect(c,-w/2,-h/2,w,h,13,color+"14");
    c.lineWidth=1.5;
    c.strokeStyle=color+"a0";
    c.stroke();
    if (ship.naturalWidth) c.drawImage(ship,-w*.53,-w*.53/3,w*1.06,w*1.06/3);
    else {
      this.rect(c,-w/2,-h/2,w,h,13,this.gradient(c,-h/2,h,[color,"#141338",color]));
    }
    const eye=b.maxHits===4 ? -4 : -14;
    const radius=17+4*Math.sin(t*6);
    this.glow(c,0,eye,radius,color);
    this.glow(c,0,eye,radius*.54,"#ffffff");
    if (hit && !this.reduced) {
      c.globalAlpha=hit;
      this.glow(c,0,0,115,"#ffffff");
      c.globalAlpha=1;
    }
    const spacing=192/b.maxHits;
    for(let i=0;i<b.maxHits;i++) {
      const x=i*spacing-96;
      this.rect(c,x,-72,spacing-3,11,3,i<b.hits ? color : "#43385d");
      if(i<b.hits) this.line(c,"white",2,x+4,-69,x+spacing-7,-69);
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
    this.glow(c,w/2,0,w*.5,color+"30");
    const phase=this.reduced ? .5 : .5+.5*Math.sin(game.clock*.012);
    for(const x of [w*.15,w*.85]) {
      this.glow(c,x,h,18+phase*6,"#ff29e55c");
      this.line(c,"#e74bff",2,x-4,h,x+4,h);
    }
    // Keep the end caps and the centre emblem proportional when the bat changes size.
    if(this.bat.naturalWidth) {
      const cap=Math.min(w*.21,h*1.6), mid=Math.min(w*.42,h*3.1);
      const side=(w-mid)/2-cap;
      const slice=(sx,sw,x,dw)=>c.drawImage(this.bat,sx,157,sw,122,x,0,dw,h);
      slice(8,201,0,cap);
      slice(209,116,cap,side);
      slice(325,310,cap+side,mid);
      slice(635,116,w-cap-side,side);
      slice(751,201,w-cap,cap);
    } else {
      this.rect(c,0,0,w,h,7,this.gradient(c,0,h,["#fff",color,"#221755","#fa2098"]));
    }
    this.line(c,color,3,w*.09,1,w*.91,1);
    this.line(c,"white",1.3,w*.1,1,w*.9,1);
    this.glow(c,w*(.1+.8*phase),1,10,"#ffffffbd");
    c.restore();
  }

  guide(c,ball,game) {
    const ratio=game.launchRatio(ball);
    const vy=-Math.sqrt(1-ratio*ratio);
    for(let i=1;i<=13;i++) {
      const d=(game.tall ? 20 : 13)*i+ball.radius;
      let x=ball.x+ratio*d;
      if (x<ball.radius) x=2*ball.radius-x;
      if (x>game.width-ball.radius) x=2*(game.width-ball.radius)-x;
      const y=ball.y+vy*d;
      c.globalAlpha=1-i/15;
      const r=game.tall ? 4.5 : 2.8;
      this.glow(c,x,y,r*3,"#38dfff");
      this.rect(c,x-r,y-r,r*2,r*2,r,"#fff");
    }
    c.globalAlpha=1;
  }

  ball(c,b,game) {
    const r=b.radius, color=game.isFireActive() ? "#ff8024" : game.isThroughActive() ? "#ff70e7" : "#29edff";
    if (b.stuck) this.guide(c,b,game);
    if (!this.reduced) {
      const n=b.trail.length;
      const hue=game.isFireActive() ? "#ff3311" : game.isThroughActive() ? "#9e12ff" : "#274aff";
      for(let i=n-1;i>0;i-=2) {
        const p=b.trail[i],q=b.trail[i-2] || b;
        const k=1-i/n;
        c.globalAlpha=k*.47;
        this.line(c,hue,r*(k*2.7+.3),p.x,p.y,q.x,q.y);
        c.globalAlpha=k;
        this.line(c,color,r*k*1.5,p.x,p.y,q.x,q.y);
        this.line(c,"white",r*k*.65,p.x,p.y,q.x,q.y);
      }
      c.globalAlpha=1;
    }
    this.glow(c,b.x,b.y,2.2*r,"#070322");
    this.glow(c,b.x,b.y,4.4*r,color+"ae");
    this.line(c,color+"ab",1.4,b.x-2.3*r,b.y,b.x+2.3*r,b.y);
    this.rect(c,b.x-r,b.y-r,r*2,r*2,r,color);
    const g=c.createRadialGradient(b.x-r*.3,b.y-r*.4,2,b.x,b.y,r);
    g.addColorStop(0,"#fff");
    g.addColorStop(.64,"#f0ffff");
    g.addColorStop(1,color);
    this.rect(c,b.x-r+1,b.y-r+1,2*r-2,2*r-2,r-1,g);
  }

  lightning(c,ray,age) {
    const {x,y,tx,ty}=ray;
    const points=[x,y];
    const n=Math.max(3,Math.floor(Math.hypot(tx-x,ty-y)/18));
    for (let i=1;i<n;i++) {
      const k=i/n, a=tx+ty+i*35.4+Math.floor(age/50);
      const jitter=this.reduced ? 0 : 14*Math.sin(k*Math.PI);
      points.push(x+(tx-x)*k+Math.cos(a)*jitter,y+(ty-y)*k+Math.sin(7*a)*jitter);
    }
    points.push(tx,ty);
    c.globalAlpha=1-age/300;
    this.line(c,"#803bff77",17,...points);
    this.line(c,"#12daffbe",7,...points);
    this.line(c,"#ffffff",2.4,...points);
    this.glow(c,tx,ty,42,"#75fcff");
  }

  draw(game) {
    const c=this.ctx, w=game.width,h=game.height,t=game.clock/1000;
    c.clearRect(0,0,w,h);
    c.save();
    c.lineCap=c.lineJoin="round";
    if (game.shake && !this.reduced) {
      c.translate((Math.random()-.5)*game.shake,(Math.random()-.5)*game.shake);
    }
    for (const s of this.stars) {
      c.globalAlpha=this.reduced ? .3 : .43+.35*Math.sin(t*1.8+s.offset);
      const drift=this.reduced ? 0 : t;
      if (game.levelIndex>=10) {
        const y=h-((s.v*h+drift*(18+s.offset*7))%h);
        const x=s.x+Math.sin(drift+s.offset)*13;
        this.line(c,"#ff9844",1.8,x,y,x-1,y+1+s.offset*.6);
      } else if (game.levelIndex>=3 && game.levelIndex<7) {
        c.fillStyle="#caffff";
        const size=1+s.offset*.37;
        c.fillRect(s.x+Math.sin(drift+s.offset)*16,(s.v*h+drift*size*7)%h,size,size);
      } else {
        c.fillStyle="#b9aaff";
        c.fillRect(s.x,s.v*h,1.8,1.8);
      }
    }
    c.globalAlpha=1;
    this.drawBricks(c,game,t);
    for(const ray of game.rays) {
      if(game.clock-ray.at>300) continue;
      this.lightning(c,ray,game.clock-ray.at);
    }
    c.globalAlpha=1;
    this.drawImpacts(c,game.clock);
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
      this.line(c,"#ff205485",7,b.x,b.y,b.x,b.y+30);
      this.glow(c,b.x,b.y,19,"#ff9629de");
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
        c.strokeStyle="#100429";
        c.lineWidth=game.tall ? 6 : 4;
        const y=Math.max(28,p.y-40*a);
        c.strokeText("+"+p.gain,p.x,y);
        c.fillText("+"+p.gain,p.x,y);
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
