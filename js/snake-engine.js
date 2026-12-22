"use strict";

// Coordinates are in board units. Arcade uses integer cell centres, the
// forest keeps a trail sampled by distance, independent of the frame rate.
const SnakeEngine = (() => {
  const size = 18;
  const step = 0.1;
  const vectors = { UP: [0,-1], RIGHT: [1,0], DOWN: [0,1], LEFT: [-1,0] };
  const speeds = {
    let:    { forest: 3.3, arcade: 5, max: 1.45 },
    medium: { forest: 4.4, arcade: 6.7, max: 1.65 },
    svær:   { forest: 5.8, arcade: 9, max: 1.8 }
  };
  const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
  const same = (a,b) => a.x === b.x && a.y === b.y;
  const deltaAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
  const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t});

  class Round {
    constructor(arcade, level, emit = () => {}, random = Math.random) {
      this.arcade = arcade;
      this.pace = speeds[level];
      this.random = random;
      this.emit = emit;
      this.time = this.score = this.eaten = this.progress = this.travel = 0;
      this.combo = this.comboUntil = this.magnetUntil = 0;
      this.length = 6;
      this.bonusAt = 8;
      this.bonus = null;
      this.result = null;
      this.queue = [];
      this.direction = "RIGHT";
      this.angle = this.target = 0;
      this.aim = null;
      this.body = Array.from({length:arcade ? this.length : this.length/step},
        (_,i) => ({ x:7-i*(arcade ? 1 : step), y:9 }));
      this.previous = this.body;
      this.food = {x:12, y:9, type:arcade ? "apple" : "mouse", angle:1.9};
      this.fleeAt = 3;
    }

    get head() { return this.body[0]; }

    get speed() {
      const base = this.arcade ? this.pace.arcade : this.pace.forest;
      return base * Math.min(this.pace.max, 1 + this.eaten * 0.032);
    }

    steer(direction) {
      const [x,y] = vectors[direction];
      if (!this.arcade) {
        this.aim = null;
        this.target = Math.atan2(y,x);
        return;
      }
      const [dx,dy] = vectors[this.queue.at(-1) || this.direction];
      if (this.queue.length < 2 && dx*x + dy*y === 0) this.queue.push(direction);
    }

    // Only select vacant cells. A full board ends the round, even if a
    // pending bonus occupies the last slot for ordinary food.
    spawn(type) {
      const candidates = [];
      const near = [];
      const occupied = new Set();
      for (const p of this.body) {
        if (this.arcade) occupied.add(p.y*size+p.x);
        else {
          for (let x = Math.floor(p.x); x <= Math.ceil(p.x); x++) {
            for (let y = Math.floor(p.y); y <= Math.ceil(p.y); y++) {
              if (x >= 0 && x < size && y >= 0 && y < size && distance(p,{x,y}) < 1)
                occupied.add(y*size+x);
            }
          }
        }
      }
      for (let i=0; i<size*size; i++) {
        const p = {x:i%size,y:Math.floor(i/size)};
        if (occupied.has(i) || (this.food && distance(this.food,p)<1.2) ||
            (this.bonus && same(this.bonus,p))) continue;
        const edge = !this.arcade && (p.x===0 || p.y===0 || p.x===size-1 || p.y===size-1);
        (edge || distance(p,this.head)<3 ? near : candidates).push(p);
      }
      const spaces = candidates.length ? candidates : near;
      if (!spaces.length) return null;
      return {...spaces[Math.floor(this.random()*spaces.length)], type, angle:this.random()*6.28};
    }

    eat(bonus) {
      const item = bonus ? this.bonus : this.food;
      this.length++;
      this.eaten++;
      let points = 1;
      if (bonus) {
        points = 3;
        this.bonus = null;
        this.bonusAt = this.time + 8 + this.random()*4;
        if (this.arcade) this.magnetUntil = this.time + 6;
      } else {
        if (this.arcade) {
          this.combo = Math.min(4, this.combo+1);
          this.comboUntil = this.time + 4;
          points = this.combo;
        } else if (item.type === "frog") points = 2;
        this.food = null;
      }
      this.score += points;
      this.emit({type:"eat", item, points, bonus});
      if (!bonus) {
        const next = this.arcade ? "apple" : this.eaten%3 === 2 ? "frog" : "mouse";
        this.food = this.spawn(next);
        if (!this.food && this.bonus) {
          this.food = {...this.bonus, type:next};
          this.bonus = null;
        }
        this.fleeAt = this.time + 1.4;
        if (!this.food) this.finish("won");
      }
    }

    finish(result) {
      this.result = result;
      this.emit({type:"finish", result});
    }

    moveArcade() {
      if (this.queue.length) this.direction = this.queue.shift();
      const [dx,dy] = vectors[this.direction];
      const p = {x:this.head.x+dx, y:this.head.y+dy};
      if (p.x<0 || p.y<0 || p.x>=size || p.y>=size) return this.finish("wall");
      const bonus = this.bonus && same(p,this.bonus);
      const bite = same(p,this.food) || (this.magnetUntil > this.time && distance(p,this.food)<=1.5);
      const growing = bonus || bite;
      // Entering the tail is legal on the tick it vacates the cell.
      if (this.body.some((q,i) => (growing || i<this.body.length-1) && same(p,q)))
        return this.finish("self");
      this.previous = this.body;
      this.body = [p,...this.body];
      if (growing) this.eat(bonus);
      else this.body.pop();
    }

    movePrey(dt) {
      const f = this.food;
      if (f.to) {
        f.t = Math.min(1,f.t+dt/f.duration);
        const p = mix(f.from,f.to,f.t*f.t*(3-2*f.t));
        if (this.body.slice(12).some(q=>distance(q,p)<0.92)) f.to = null;
        else Object.assign(f,p);
        if (f.t===1) f.to = null;
        return;
      }
      if (this.time<this.fleeAt) return;
      const gap = distance(this.head,f);
      const frog = f.type === "frog";
      if (gap > 4 && !frog) return;
      this.fleeAt = this.time + (frog ? 2 : 3.2);
      const away = Math.atan2(f.y-this.head.y,f.x-this.head.x);
      for (let i=0; i<10; i++) {
        const a = away+(this.random()-0.5)*(i<5 ? 2.6 : 6.28);
        const stride = frog ? 1.65 : 1.15;
        const q = {x:f.x+Math.cos(a)*stride, y:f.y+Math.sin(a)*stride};
        if (Math.min(q.x,q.y)<0.5 || Math.max(q.x,q.y)>size-1.5 ||
            (this.bonus && distance(q,this.bonus)<1.3) ||
            this.body.some(p=>distance(p,q)<1.1)) continue;
        Object.assign(f,{from:{x:f.x,y:f.y}, to:q, angle:a, t:0, duration:frog ? 0.32 : 0.42});
        break;
      }
    }

    moveForest(dt) {
      this.movePrey(dt);
      const ds = dt*this.speed;
      const turn = ds*1.35;
      if (this.aim) {
        const gap = distance(this.head,this.aim);
        const heading = Math.atan2(this.aim.y-this.head.y,this.aim.x-this.head.x);
        // Release the waypoint as we pass it. A very close tap should
        // change direction without locking the snake into a tight orbit.
        if (gap<0.24 || (gap<0.8 && Math.abs(deltaAngle(heading-this.angle))>1.5))
          this.aim = null;
        else this.target = heading;
      }
      this.angle += Math.max(-turn,Math.min(turn,deltaAngle(this.target-this.angle)));
      const p = {x:this.head.x+Math.cos(this.angle)*ds, y:this.head.y+Math.sin(this.angle)*ds};
      if (Math.min(p.x,p.y)<-0.18 || Math.max(p.x,p.y)>size-0.82) return this.finish("wall");
      if (this.body.some((q,i)=>i>13 && distance(p,q)<0.74)) return this.finish("self");
      this.travel += ds;
      this.progress += ds;
      if (this.progress >= step) {
        this.progress -= step;
        this.body[0] = mix(p,this.head,this.progress/ds);
        this.body.unshift(p);
        if (this.body.length>this.length/step) this.body.pop();
      }
      this.body[0] = p;
      if (distance(p,this.food)<0.89) this.eat(false);
      else if (this.bonus && distance(p,this.bonus)<0.86) this.eat(true);
    }

    update(seconds) {
      // Small substeps prevent tunnelling past food and the tail on slow devices.
      while (seconds>0 && !this.result) {
        const dt = Math.min(1/120,seconds);
        seconds -= dt;
        this.time += dt;
        if (this.time >= this.comboUntil) this.combo = 0;
        if (this.bonus && this.time>=this.bonusUntil) {
          this.bonus = null;
          this.bonusAt = this.time + 8;
        }
        if (!this.bonus && this.time>=this.bonusAt) {
          this.bonus = this.spawn(this.arcade ? "bolt" : "egg");
          this.bonusUntil = this.time + 6;
          this.bonusAt = Infinity;
          if (this.bonus) this.emit({type:"spawn", item:this.bonus});
        }
        if (this.arcade) {
          this.progress += dt*this.speed;
          if (this.progress>=1) {
            this.progress--;
            this.moveArcade();
          }
        } else this.moveForest(dt);
      }
    }
  }

  return {Round, size, mix, vectors};
})();
if (typeof module !== "undefined") module.exports = SnakeEngine;
