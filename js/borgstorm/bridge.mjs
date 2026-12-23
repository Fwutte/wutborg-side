const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const danger = gate => ['enemy','hazard'].includes(gate.type);

function oval(c,x,y,w,h,color) {
  c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fillStyle=color; c.fill();
}
function shape(c,color,...points) {
  c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fillStyle=color; c.fill();
}
function metal(c,w) {
  const gradient=c.createLinearGradient(-w,0,w,0);
  ['#52607c','#acbdd5','#fafaff','#a4b8cb','#495774'].forEach((v,i)=>gradient.addColorStop(i/4,v));
  return gradient;
}
function knight(c,x,y,size,step,kind) {
  const foe=kind==='enemy', cloth=foe?'#bf1935':kind==='archer'?'#11856f':'#164dcc';
  c.save(); c.translate(x,y); c.scale(size/40,size/40);
  oval(c,0,0,16,5,'#35243866');
  for(const side of [-1,1]) oval(c,side*5,-3-Math.max(0,side*step*6),4,5,'#292035');
  c.translate(0,-Math.abs(step)*2);
  shape(c,'#22223a',-12,-26,12,-26,10,-7,-10,-7);
  for(const side of [-1,1]) oval(c,side*11,-20,5,6,'#7687a0');
  c.save(); c.translate(13,-15); c.rotate(.23+.16*step);
  if(kind==='archer'){
    c.strokeStyle='#6b3512'; c.lineWidth=3;c.beginPath();c.arc(-6,-8,14,-1.2,1.2);c.stroke();
  }else{
    shape(c,'#556885',-2,0,-3,-19,0,-25,3,-19,2,0);
    shape(c,'#fff',-2,-4,-2,-19,0,-25,0,-4);
    c.fillStyle='#ffcb53';c.fillRect(-5,-6,10,3);
  }
  c.restore();
  shape(c,cloth,-9,-23,9,-23,11,-6,0,-3,-11,-6);
  shape(c,'#ffde72',0,-19,4,-13,0,-8,-4,-13);
  if(kind==='shield'){oval(c,-12,-14,8,10,'#ffc752');oval(c,-12,-14,6,8,'#184993')}
  oval(c,0,-29,12,11,'#17243c');oval(c,0,-30,11,10,metal(c,11));
  c.fillStyle='#536589';c.fillRect(-11,-27,22,2);
  if(foe){c.fillStyle='#161527';c.fillRect(-9,-32,18,4)}
  shape(c,cloth,-3,-38,-2,-45,6,-47,10,-42,5,-43,3,-37);
  c.restore();
}

export class Bridge {
  constructor(canvas){
    this.canvas=canvas; this.c=canvas.getContext('2d',{alpha:false});
    this.art=new Image(); this.art.src=new URL('../../assets/borgstorm-3d/bridge.webp',import.meta.url);
    this.time=0; this.dust=[]; this.volley=0;
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.canvas;
    if(w===this.w&&h===this.h)return;
    const d=Math.min(devicePixelRatio,2);
    this.w=w;this.h=h;this.canvas.width=w*d;this.canvas.height=h*d;
    this.c.setTransform(d,0,0,d,0,0);
  }
  event(e,r){
    if(e.type==='volley'||e.type==='dodge'&&!r.combat?.hazard)this.volley=.55;
    if(e.type==='start'){this.dust=[];this.volley=0}
    if(this.reduced||!['banner','gain','hit','won','dodge','clear'].includes(e.type))return;
    for(let i=0;i<48;i++)this.dust.push({x:r.x*.19,y:.66,v:Math.random()-.5,u:Math.random()*.65,t:0,color:e.type==='hit'?'#ff5332':i%2?'#ffcf37':'#fffad1'});
  }
  gate(g,side,r,bottom,width){
    const c=this.c, hot=danger(g),active=r.x*side>.25;
    const hue=hot?'227,34,53':side<0?'13,99,252':'0,170,114';
    const w=width*.95,h=Math.min(w*.62,this.h*.18);
    c.save();c.translate(this.w/2+side*width*.51,bottom);
    const gradient=c.createLinearGradient(0,-h,0,0);
    gradient.addColorStop(0,'rgba('+hue+',.99)');gradient.addColorStop(1,'rgba('+hue+',.55)');
    c.fillStyle=gradient;c.strokeStyle=active?'#ffe891':'white';c.lineWidth=active?5:2;
    c.shadowBlur=active?20:8;c.shadowColor='rgb('+hue+')';
    c.beginPath();c.roundRect(-w/2,-h,w,h,8);c.fill();c.stroke();
    c.shadowColor='#081631';c.shadowBlur=4;c.fillStyle='#fff';c.textAlign='center';
    c.font='900 '+h*.51+'px system-ui';c.fillText(g.label,0,-h*.4,w*.9);
    c.font='bold '+clamp(h*.17,11,20)+'px system-ui';c.fillText(g.name,0,-h*.13,w*.91);
    c.restore();
  }
  draw(r,dt){
    this.resize();this.time+=dt;
    const {w,h,c}=this, t=this.time, battle=r.combat;
    const span=Math.min(w,h*1.24), lane=span*.19;
    const cx=w/2+r.x*lane, base=h*.69;
    const march=r.gateIndex+(r.state==='encounter'?1:r.travel);
    const zoom=this.reduced?1:1+.45*march/r.level.gates.length;
    const bw=Math.max(w,h*1.48)*zoom;
    c.fillStyle='#809abb';c.fillRect(0,0,w,h);
    if(this.art.naturalWidth){
      c.filter=['none','hue-rotate(43deg)','sepia(.7) saturate(2)','saturate(.55) hue-rotate(30deg)','sepia(.45)'][r.level.region];
      c.drawImage(this.art,(w-bw)/2,-h*(zoom-1)*.27,bw,h*zoom);
      c.filter='none';
    }
    const shade=c.createLinearGradient(0,0,0,h*.32);
    shade.addColorStop(0,'#06122dbb');shade.addColorStop(1,'#06122d00');
    c.fillStyle=shade;c.fillRect(0,0,w,h*.32);
    if(r.state==='running'){
      const depth=r.travel**1.6;
      r.gate.forEach((g,i)=>this.gate(g,i?1:-1,r,h*(.45+.22*depth),span*(.26+.2*depth)));
    }
    if(r.state==='running' && r.travel<.73){
      const x=w/2+lane*r.bannerLane,y=h*(.51+.21*r.travel);
      const radius=clamp(span*.03,16,28);
      oval(c,x,y,radius+2,radius+2,'#763c0c');
      oval(c,x,y,radius,radius,'#ffce50');
      c.fillStyle='#542508';c.textAlign='center';c.font='900 '+radius+'px system-ui';c.fillText('+4',x,y+radius*.34);
    }
    if(battle){
      if(battle.warning>0){
        const x=w/2+lane*battle.lane, radius=lane*(battle.phase===2?.63:.53);
        shape(c,'#ff183598',x-radius,h*.8,x+radius,h*.8,x+radius,h*.36,x-radius,h*.36);
        c.strokeStyle='#ff382c';c.lineWidth=4;c.stroke();
        c.fillStyle='white';c.textAlign='center';c.font='900 30px system-ui';c.fillText('!',x,h*.55);
      }
      if(battle.warning>0 && !battle.hazard){
        const f=clamp(1-battle.warning/r.difficulty.warning,0,1);
        const x=w/2+lane*battle.lane*f,y=h*(.39+.29*f-.17*Math.sin(f*Math.PI));
        for(let i=5;i>=0;i--)oval(c,x,y-i*5,12-i,12-i,'rgba(255,87,0,'+(.87-i*.14)+')');
        oval(c,x,y,8,8,'#ffec87');
      }
      if(!battle.hazard){
        const count=Math.ceil(16*battle.health/battle.maxHealth);
        for(let i=0;i<count;i++)knight(c,w*.5+((i%8)-3.5)*span*.044,h*(.415+.043*Math.floor(i/8)),span*.048,Math.sin(t*7+i),'enemy');
        if(battle.phase===2)knight(c,w/2,h*.49,span*.09,Math.sin(t*7),'enemy');
      }
    }
    const count=Math.min(100,r.army), cols=Math.ceil(Math.sqrt(count*1.5));
    const size=span*Math.min(.066,.55/cols);
    if(!this.reduced && r.state==='running'){
      for(let i=0;i<24;i++){
        const f=(t*1.6+i*.37)%1;
        oval(c,cx+size*cols*.37*Math.sin(i*37),base+size*(.6+f),size*(.06+.11*f),size*.09,'rgba(255,236,190,'+(.6-.6*f)+')');
      }
    }
    const step=this.reduced?0:t*13;
    for(let i=0;i<count;i++){
      const row=Math.floor(i/cols), n=Math.min(cols,count-row*cols);
      const x=cx+(i%cols-(n-1)/2)*size*.75;
      const y=base+(row-(Math.ceil(count/cols)-1)/2)*size*.46;
      const k=i*r.army/count;
      const kind=k<r.units.giant?'giant':k<r.units.giant+r.units.shield?'shield':k<r.army-r.units.archer?'soldier':'archer';
      knight(c,x,y,size*(kind==='giant'?1.32:1),this.reduced?0:Math.sin(step+i*1.7),kind);
    }
    if(r.shieldTime>0){oval(c,cx,base-size*.5,span*.25,span*.14,'#5bfaff50');c.strokeStyle='#cfffff';c.lineWidth=3;c.stroke()}
    this.volley=Math.max(0,this.volley-dt);
    if(this.volley)for(let i=-6;i<=6;i++){
      const f=1-this.volley/.55,x=cx+(w/2-cx)*f+i*span*.025,y=h*(.65-.22*f-.17*Math.sin(f*Math.PI));
      shape(c,'#ffef9a',x-3,y,x,y-19,x+3,y,x,y-4);
    }
    for(const p of this.dust){
      p.t+=dt;c.fillStyle=p.color;c.fillRect(w/2+span*(p.x+p.v*p.t),h*(p.y-p.u*p.t+.5*p.t**2),5,7);
    }
    this.dust=this.dust.filter(p=>p.t<.75);
  }
}
