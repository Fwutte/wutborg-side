"use strict";

const SnakeView = (() => {
  const {size, mix} = SnakeEngine;
  const cell = 54, inset = 54, span = cell*size;
  const tau = Math.PI*2;
  const px = v => inset+(v+0.5)*cell;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sprites = new Image();
  sprites.src = "assets/snake/sprites.webp";

  function buffer(width,height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext("2d",{willReadFrequently:true});
  }

  // A repeating cylindrical strip. Stagger scales around the circumference
  // so they narrow towards the sides, with a bright keel and dark seams.
  function skin() {
    // Include the start of the next repeat for slices crossing a seam.
    const c = buffer(544,128);
    const pixels = c.createImageData(480,128);
    for (let x=0;x<480;x++) {
      for (let y=0;y<128;y++) {
        const v = (y-63.5)/64;
        const arc = Math.asin(v);
        const row = Math.round(arc*6.7);
        const across = arc*6.7-row;
        const along = ((x/20 + (row+12)*0.5 + 0.65*Math.abs(across)**1.5)%1);
        const band = Math.cos((x/160 + 0.31*Math.abs(v))*tau);
        const dark = band > 0.36 + 0.18*Math.cos(arc*13) && Math.abs(v)>0.12;
        const ridge = Math.max(0,1-Math.abs(across)*2);
        const edge = Math.min(1,along*11,(1-along)*14, ridge*8);
        const light = (0.32+Math.sqrt(1-v*v)*0.7-v*0.26) * (0.48+0.52*edge);
        const fleck = (Math.sin(x*927.43+y*152.82)+Math.cos(row*967+Math.floor(x/20)*653))*6;
        const shine = Math.exp(-((v+0.32)**2)*9)*Math.pow(ridge,2)*(1-along)*108;
        const yellow = Math.abs(v)>0.75 || Math.abs(v)<0.075 || Math.abs(band-0.36)<0.09;
        const base = dark ? [23,73,25] : yellow ? [178,214,44] : [98,180,22];
        const i = (y*480+x)*4;
        for (let k=0;k<3;k++) pixels.data[i+k] = (base[k]+fleck+ridge*17)*light+shine;
        pixels.data[i+3] = 255;
      }
    }
    c.putImageData(pixels,0,0);
    c.putImageData(pixels,480,0);
    return c.canvas;
  }
  const scales = skin();
  const shadow = buffer(128,128);
  aura(shadow,64,64,64,"#09050098");

  function circle(c,x,y,r,color) {
    c.fillStyle=color;
    c.beginPath();
    c.arc(x,y,r,0,tau);
    c.fill();
  }
  function aura(c,x,y,r,color) {
    const glow = c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color);
    glow.addColorStop(1,color.slice(0,7)+"00");
    circle(c,x,y,r,glow);
  }
  function box(c,x,y,w,h,r,color) {
    c.fillStyle=color;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }

  function terrain(arcade) {
    const c = buffer(1080,1080);
    if (arcade) {
      const bg = c.createLinearGradient(0,0,1080,1080);
      bg.addColorStop(0,"#081832");
      bg.addColorStop(.52,"#100932");
      bg.addColorStop(1,"#240c3a");
      c.fillStyle=bg;
      c.fillRect(0,0,1080,1080);
      aura(c,120,120,650,"#006dff32");
      aura(c,960,960,580,"#b800ff28");
      c.strokeStyle="#8b7eff38";
      c.lineWidth=1.6;
      for (let i=0;i<=size;i++) {
        const n = inset+i*cell;
        c.beginPath();
        c.moveTo(n,inset); c.lineTo(n,inset+span);
        c.moveTo(inset,n); c.lineTo(inset+span,n);
        c.stroke();
        for (let j=0;j<=size;j++) box(c,n-1.6,inset+j*cell-1.6,3.2,3.2,0,"#b6baff70");
      }
      for (let i=0;i<20;i++) {
        const col = i<10 ? "#20feff" : "#ff4fe1";
        for (let j=0;j<4;j++) {
          box(c,15+i*53,22,30,4,0,col+"61");
          c.translate(1080,0);
          c.rotate(Math.PI/2);
        }
      }
      c.strokeStyle="#80d6ffaa";
      c.lineWidth=2;
      c.strokeRect(inset,inset,span,span);
    } else {
      c.lineWidth=2;
      c.strokeStyle="#ffefa652";
      c.beginPath();
      c.roundRect(inset,inset,span,span,22);
      c.stroke();
      for (let i=0;i<4;i++) {
        c.beginPath();
        c.moveTo(54,118);
        c.lineTo(54,76);
        c.arcTo(54,54,76,54,22);
        c.lineTo(118,54);
        c.strokeStyle="#ffdf91b0";
        c.lineWidth=3;
        c.stroke();
        c.translate(1080,0);
        c.rotate(Math.PI/2);
      }
    }
    return c.canvas;
  }

  function sprite(c,x,y,id,w,h,angle) {
    if (!sprites.naturalWidth) return;
    const rects = {
      head:[65,6,277,339], mouse:[464,0,205,365],
      frog:[384,375,374,369], egg:[50,385,290,370]
    };
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.drawImage(sprites,...rects[id],-w/2,-h/2,w,h);
    c.restore();
  }

  function forestPreview(t) {
    const knots = [
      [11.8,5.3], [9.4,6.45,7.3,3.4,4.7,5.25],
      [1.5,7.6,5.6,9,8.5,9.1], [13.3,9.2,14.4,12.3,10.6,13.4],
      [7.6,14.3,5.8,11.3,2,13.9]
    ];
    const trail = [];
    let last = {x:knots[0][0],y:knots[0][1]};
    for (const [x1,y1,x2,y2,x3,y3] of knots.slice(1)) {
      for (let i=0;i<43;i++) {
        const a=i/43, b=1-a;
        const x=last.x*b**3+3*x1*b*b*a+3*x2*b*a*a+x3*a**3;
        const y=last.y*b**3+3*y1*b*b*a+3*y2*b*a*a+y3*a**3;
        trail.push({x:x+0.09*Math.sin(t+i*.09), y:y+0.13*Math.sin(t*1.6+x*.8+y)});
      }
      last={x:x3,y:y3};
    }
    return trail;
  }

  function forestSnake(c,points,t,preview,bulge) {
    const start = points[0];
    const path = [];
    let length=0;
    const amplitude = preview ? 0 : .095;
    for (let i=0;i<points.length;i++) {
      const p=points[i], a=points[Math.max(0,i-2)], b=points[Math.min(points.length-1,i+2)];
      const angle=Math.atan2(a.y-b.y,a.x-b.x);
      if (i) length+=Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)*cell;
      // Keep detail at the head and on tight curves. Straight sections
      // need fewer texture samples even when the tail gets very long.
      if (!preview && i>4 && i<points.length-2 && i%2 && Math.abs(
        (a.x-p.x)*(b.y-p.y)-(a.y-p.y)*(b.x-p.x))<.006) continue;
      const wave=cell*amplitude*Math.sin(length/61-t*4)*Math.min(1,length/70);
      path.push({x:px(p.x)-Math.sin(angle)*wave,y:px(p.y)+Math.cos(angle)*wave,length});
    }
    const width=preview ? 66 : 44;
    for(let i=0;i<path.length;i++) {
      const p=path[i], a=path[Math.max(0,i-2)], b=path[Math.min(path.length-1,i+2)];
      p.angle=Math.atan2(a.y-b.y,a.x-b.x);
      const tail=Math.min(1,(length-p.length)/(length*.31));
      const neck=Math.min(1,p.length/(width*1.35));
      p.width=width*(.72+.28*neck)*(.09+.91*Math.sin(tail*Math.PI/2));
      if (bulge>0) p.width*=1+.34*Math.exp(-(((p.length-bulge)/36)**2));
    }

    // Feathered contact shadow under the body, tapering to the tip.
    for(let i=0;i<path.length;i+=2) {
      const p=path[i];
      if (p.width<8) continue;
      const r=p.width*.97;
      c.drawImage(shadow.canvas,p.x+6-r,p.y+width*.28-r,2*r,2*r);
    }
    for (let i=path.length-1;i>0;i--) {
      const p=path[i], q=path[i-1];
      const d=p.length-q.length;
      const w=(p.width+q.width)/2;

      c.save();
      c.translate((p.x+q.x)/2,(p.y+q.y)/2);
      c.rotate(p.angle);
      // Overlap slices on the outside of tight bends.
      const bend=Math.abs(Math.sin(q.angle-p.angle))*w;
      const strip=d+2+bend;
      const x=480-((p.length+1+bend/2)/width*128)%480;
      c.drawImage(scales,x,0,strip/width*128,128,-strip/2,-w/2,strip,w);
      c.restore();
    }

    const x=px(start.x),y=px(start.y);
    const angle=path[0].angle, hw=width*1.59;
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    const flick=t%2.35;
    if (flick<.65 || preview) {
      const reach=hw*(preview ? .92+Math.sin(t*6)*.09 : .6+Math.sin(flick/.65*Math.PI)*.68);
      const offset=hw*.075*Math.sin(t*23);
      c.lineWidth=hw*.045;
      c.lineCap="round";
      c.strokeStyle="#ef3656";
      c.beginPath();
      c.moveTo(hw*.47,0);
      c.quadraticCurveTo(reach*.8,-offset,reach,offset);
      c.stroke();
      c.lineWidth=hw*.024;
      c.beginPath();
      c.moveTo(reach+hw*.19,offset-hw*.095);
      c.lineTo(reach,offset);
      c.lineTo(reach+hw*.21,offset+hw*.08);
      c.stroke();
    }
    c.shadowColor="#140800e0";
    c.shadowBlur=14;
    c.shadowOffsetY=9;
    sprite(c,0,0,"head",hw,hw*1.23,Math.PI/2);
    c.restore();
  }

  const art = {
    apple:["       gg ","     bgg  ","    b     ","  rrr rrr "," rssrrrrrr","rswrrrrrrr","rsrrrrrrrd","rrrrrrrrrd"," rrrrrrdd "," rrrrrddd ","  ddd dd  "],
    bolt:["     yy","    yyy","   ywy ","  ywy  "," yyyyyo","yyyyyo ","   yo  ","  yo   "," yo    ","y      "]
  };
  function food(c,f,t,preview,remaining) {
    const x=px(f.x), y=px(f.y);
    const pulse=1+.04*Math.sin(t*4);
    const bonus=remaining!==undefined;
    c.save();
    c.translate(x,y);
    const color=bonus ? "#ffcc32" : f.type==="apple" ? "#ff145e" : "#ffee9c";
    const radius=preview ? 53 : 32;
    aura(c,0,0,radius*2.7*pulse,color+(bonus||f.type==="apple" ? "68":"43"));
    if (bonus) {
      c.strokeStyle=color;
      c.lineWidth=4;
      c.beginPath();
      c.arc(0,0,radius,-Math.PI/2,-Math.PI/2+tau*remaining);
      c.stroke();
    }
    if (art[f.type]) {
      const colors={g:"#67ff43",b:"#ffc64e",r:"#ff2156",d:"#b8085e",s:"#ff898e",w:"#fff",y:"#ffef49",o:"#ff9027"};
      const pattern=art[f.type];
      const scale=(preview ? 8 : 4.4)*pulse;
      c.scale(scale,scale);
      pattern.forEach((row,i)=>[...row].forEach((ch,j)=>{
        if (colors[ch]) box(c,j-pattern[0].length/2,i-pattern.length/2,1.05,1.05,0,colors[ch]);
      }));
    } else {
      const hop=f.to && f.type==="frog" ? Math.sin(f.t*Math.PI) : 0;
      const h=(preview ? 110 : 78)*(bonus ? .68*pulse : 1+.17*hop+.016*Math.sin(6*t));
      const ratio=f.type==="mouse" ? .6 : bonus ? .8 : 1;
      c.shadowColor="#0d0802e8";
      c.shadowBlur=9;
      c.shadowOffsetY=8+hop*15;
      sprite(c,0,0,f.type,h*ratio,h,bonus ? .16 : f.angle+Math.PI/2+.065*Math.sin(t*4));
    }
    c.restore();
  }

  function arcadePreview() {
    const path=[];
    let x=11,y=5;
    for(const [dx,dy,n] of [[-1,0,7],[0,1,4],[1,0,9],[0,1,4],[-1,0,7]]) {
      for(let i=0;i<n;i++) {
        path.push({x,y});
        x+=dx; y+=dy;
      }
    }
    return path;
  }

  function arcadeSnake(c,body,angle,t,magnet) {
    c.save();
    c.lineJoin="round";
    c.lineCap="round";
    c.beginPath();
    body.forEach(p=>c.lineTo(px(p.x),px(p.y)));
    c.lineWidth=36;
    c.strokeStyle="#016785";
    c.shadowColor=magnet ? "#ffec22" : "#14ffe6";
    c.shadowBlur=22;
    c.stroke();
    c.shadowBlur=0;
    for(let i=body.length-1;i>=0;i--) {
      const x=px(body[i].x),y=px(body[i].y);
      const k=i/(body.length-1);
      const hue=magnet ? 62-k*33 : 159+k*83;
      const flash=Math.sin(i*.72-t*5);
      const w=i ? 45-6*k : 56;
      const r=i ? 9 : 13;
      box(c,x-w/2,y-w/2,w,w,r,`hsl(${hue} 96% 33%)`);
      box(c,x-w/2,y-w/2,w,w-6,r,`hsl(${hue} 97% ${60+7*flash}%)`);
      box(c,x-w/2+6,y-w/2+4,w-12,5,3,"#ffffff99");
      if(i) box(c,x-4,y-5,8,7,1,"#eeffff75");
    }
    c.translate(px(body[0].x),px(body[0].y));
    c.rotate(angle);
    for(const y of [-12,11]) {
      box(c,2,y-7,14,14,3,"#0b003a");
      box(c,8,y-6,5,5,0,"white");
    }
    box(c,28,-3,13,6,0,"#ff3092");
    box(c,40,-7,7,5,0,"#ff3092");
    box(c,40,2,7,5,0,"#ff3092");
    c.restore();
  }

  class Board {
    constructor(canvas) {
      this.c=canvas.getContext("2d",{willReadFrequently:true});
      this.scenes=[terrain(false),terrain(true)];
      this.effects=[];
    }
    burst(event) {
      this.effects.push({...event,age:0});
    }
    draw(round,preview,t,dt) {
      const {arcade,body,previous,progress,bonus} = round;
      const c=this.c;
      if (preview && reduced && sprites.complete && this.staticMode===arcade) return;
      this.staticMode=preview && reduced && sprites.complete ? arcade : null;
      c.clearRect(0,0,1080,1080);
      c.drawImage(this.scenes[Number(arcade)],0,0);
      if (preview && reduced) t=0;
      for(let i=1;i<=38;i++) {
        const x=540+490*Math.sin(i*42.1)+Math.sin(t*.36+i)*26;
        const y=540+490*Math.cos(i*13.4)+Math.sin(t*.55+i*5)*21;
        c.globalAlpha=.48+.42*Math.cos(t*1.8+i*9);
        if(arcade) box(c,x,y,3,3,0,"#fbdcff");
        else {
          aura(c,x,y,14,"#ffb62e96");
          circle(c,x,y,2+i%3,"#ffec82");
        }
      }
      c.globalAlpha=1;
      if(preview) {
        food(c,arcade ? {type:"apple",x:14,y:5} : {type:"mouse",x:14.25,y:3.85,angle:-.55},t,true);
        food(c,{type:arcade ? "bolt":"egg",x:arcade ? 3 : 3.2,y:arcade ? 13 : 10.1},t,true,.78);
      } else {
        if (round.aim) {
          const x=px(round.aim.x), y=px(round.aim.y);
          c.strokeStyle="#fffbb69c";
          c.lineWidth=2;
          c.beginPath();
          c.arc(x,y,21,0,tau);
          c.stroke();
          circle(c,x,y,4,"#fffbb69c");
        }
        if (round.food) {
          if (round.combo) {
            // Keep the remaining combo window in sight while chasing an apple.
            c.beginPath();
            c.arc(px(round.food.x),px(round.food.y),31,-tau/4,-tau/4+tau*(round.comboUntil-round.time)/4);
            c.lineWidth=4;
            c.strokeStyle=round.comboUntil-round.time<1 ? "#ff8c80" : "#6affeb";
            c.stroke();
          }
          food(c,round.food,t,false);
        }
        if(bonus) food(c,bonus,t,false,(round.bonusUntil-round.time)/6);
      }
      if(arcade) {
        const [dx,dy]=SnakeEngine.vectors[round.direction];
        const pts=preview ? arcadePreview() : body.map((p,i)=>mix(previous[i] || p,p,Math.min(1,progress*1.6)));
        arcadeSnake(c,pts,Math.atan2(dy,dx),t,round.magnetUntil>round.time);
      } else {
        const bite=this.effects.findLast(e=>e.type==="eat");
        forestSnake(c,preview ? forestPreview(t) : body,t,preview,bite ? bite.age*265 : 0);
      }
      if (!preview) {
        const {head}=round;
        const gap=Math.min(head.x,head.y,size-1-head.x,size-1-head.y);
        if (gap<1) {
          c.strokeStyle=`rgba(255,73,52,${.66*(1-gap)})`;
          c.lineWidth=6;
          c.strokeRect(inset,inset,span,span);
        }
      }
      for (const e of this.effects) {
        e.age+=dt;
        const x=px(e.item.x), y=px(e.item.y);
        const color=e.bonus || e.type==="spawn" ? "#ffe659" : arcade ? "#7afff9" : "#ddff9e";
        c.globalAlpha=Math.max(0,1-e.age*1.45);
        if (!reduced) for(let j=0;j<18;j++) {
          const d=25+e.age*(78+j*8);
          box(c,x+Math.sin(j*87)*d,y+Math.cos(j*87)*d,7,7,arcade ? 0 : 4,color);
        }
        if(e.points) {
          c.fillStyle=color;
          c.font="1000 43px DM, sans-serif";
          c.textAlign="center";
          c.shadowBlur=7;
          c.shadowColor="black";
          c.fillText("+"+e.points,x,Math.max(58,y-36-e.age*115));
          c.shadowBlur=0;
        }
        c.globalAlpha=1;
      }
      this.effects=this.effects.filter(e=>e.age<1.1);
    }
  }
  return {Board,inset,cell};
})();
