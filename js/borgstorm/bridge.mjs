// Fixed-height perspective camera. Positive z points up the road.
// The deck, obstacles, and feet all share the same world coordinates.
import { clamp } from './core.mjs';

const H = 1000, GAP = 16, LANE = 3.46;
const TAU = Math.PI * 2;
const {sin, cos, abs, min, max, floor} = Math;
const hash = n => { const f = sin(n*33.19+42.7)*42754; return f - floor(f); };
const mix = (a,b,t) => a+(b-a)*t;
const themes = [
  [ '#1459d4','#c9a06e','#f7dda9'],
  [ '#146441','#8b8767','#e3dcb1'],
  [ '#871836','#604444','#cc9071'],
  [ '#225db8','#7588a5','#ddeefa'],
  [ '#6437b6','#c58347','#ffde90'],
];
function polygon(c,fill,...coords) {
  c.beginPath(); c.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath(); c.fillStyle=fill;c.fill();
}
function oval(c,x,y,rx,ry,fill) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();
}
function rect(c,x,y,w,h,r,fill) {
  c.beginPath(); c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
}
function gradient(c,x,y,x2,y2,...colors) {
  const g=c.createLinearGradient(x,y,x2,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function text(c,label,x,y,size,stroke='#15244f',color='#fff',maxWidth=1000) {
  c.font='1000 '+size+'px Storm, sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle=stroke;c.lineWidth=size*.092;c.lineJoin='round';
  c.strokeText(label,x,y+size*.045,maxWidth); c.strokeText(label,x,y,maxWidth);
  c.fillStyle=color;c.fillText(label,x,y,maxWidth);
}
function star(c,x,y,r,color) {
  polygon(c,color,x,y-r,x+.19*r,y-.2*r,x+r*.8,y,x+.19*r,y+.2*r,x,y+r,x-.19*r,y+.2*r,x-r*.8,y,x-.19*r,y-.2*r);
}
function coin(c,x,y,r,t) {
  const k=.48+.52*abs(cos(t));
  oval(c,x,y+2,r*k+1,r+1,'#944008');
  oval(c,x,y,r*k,r,'#fff797');
  oval(c,x,y,r*k*.86,r*.87,'#ffb300');
  oval(c,x,y,r*k*.7,r*.7,gradient(c,x,y-r,x,y+r,'#aa5003','#ff9d00','#ffdf32'));
  star(c,x,y,r*.54,'#fff394');
  star(c,x-r*k*.67,y-r*.63,r*.38,'white');
}
function sprite(name) {
  const img = new Image();
  img.src = new URL('../../assets/borgstorm-3d/'+name+'.webp',import.meta.url);
  return img;
}
export class Bridge {
  constructor(canvas){
    this.canvas=canvas; this.c=canvas.getContext('2d',{alpha:false});
    this.art=sprite('valley');this.keep=sprite('keep');this.actors=sprite('legion');
    this.portrait=sprite('portrait');this.realms=sprite('realms');
    this.ready=Promise.all([this.art,this.portrait,this.realms,this.keep,this.actors].map(img=>img.decode()));
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time=0; this.dust=[];this.volley=0;this.flash=0;this.growth=0;this.nextShot=0;
    this.resize();
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.canvas;
    if(!h || (w===this.width && h===this.height))return;
    this.width=w;this.height=h;
    const d=min(devicePixelRatio,2,2400/max(w,h));
    this.canvas.width=Math.round(w*d);this.canvas.height=Math.round(h*d);
    this.c.setTransform(this.canvas.height/H,0,0,this.canvas.height/H,0,0);
    this.w=w*H/h;this.cx=this.w/2;
    this.pointerLane=LANE*min(93,this.w*.073)*h/H;
    this.narrow=this.w<850;
    this.backdrop=null;
  }
  event(e,r){
    if(e.type==='start'){ this.dust=[];this.volley=this.growth=this.flash=this.nextShot=0; }
    if(e.type==='volley'||(e.type==='dodge'&&!r.combat?.hazard))this.volley=.55;
    if(e.type==='hit')this.flash=.42;
    if(['gain','banner'].includes(e.type))this.growth=.5;
    if(this.reduced||!['gain','hit','won','banner','dodge','clear','coin'].includes(e.type))return;
    const win=e.type==='won';
    const palette=e.type==='hit'?['#ff2a19','#ff7e33','#fff']:win?['#ffb200','#20ddff','#fb3b45','#50ff75']:['#fff599','#ffae00','white'];
    const count=win?160:e.type==='coin'?8:36;
    for(let i=0;i<count;i++)this.dust.push({
      x:win?this.w*Math.random():this.x(LANE*r.x,0), y:win?500:665,
      vx:(Math.random()-.5)*640, vy:-Math.random()*(win?880:490),t:0,color:palette[i%palette.length],
    });
  }
  scale(z){ return 1/(1+z*.073); }
  y(z){ return this.horizon+this.rise*this.scale(z); }
  x(x,z){
    const perspective=this.scale(z);
    return this.cx+(x-this.follow)*this.unit*perspective;
  }
  scenery(r){
    const c=this.c, w=this.w, cx=this.x(0,this.end), t=this.reduced?0:this.time;
    const region=r.level.region;
    // Select the landscape once per realm or viewport change.
    if(!this.backdrop || region!==this.region){
      this.region=region;this.theme=themes[region];
      this.backdrop=document.createElement('canvas');
      this.backdrop.width=this.canvas.width;this.backdrop.height=this.canvas.height;
      const b=this.backdrop.getContext('2d');
      const width=this.backdrop.width,height=this.backdrop.height;
      if (!region) b.drawImage(this.narrow?this.portrait:this.art,0,0,width,height);
      else {
        const col=(region-1)%2,row=floor((region-1)/2);
        const sw=this.realms.naturalWidth/2,sh=this.realms.naturalHeight/2;
        const crop=clamp(w/1550,.52,1);
        const margin=(1-crop)*sw/2+3;
        b.drawImage(this.realms,col*sw+margin,row*sh+3,sw-2*margin,sh-6,0,0,width,height);
      }
    }
    c.drawImage(this.backdrop,0,0,w,H);
    for(let i=0;i<80;i++){
      const x=hash(i)*w,y=260+hash(i+55)*740,k=sin(t*2.35+i*331);
      if(k>.25)star(c,x,y,k*k*(4+hash(i*14)*10),'#ffffffba');
    }
    // The keep grows as we cross the causeway. The last approach takes us right to the doors.
    if(region && !this.reduced){
      for(let i=0;i<42;i++){
        const x=(hash(i)*w+t*(9+i%9))%w, y=(hash(i+33)*H+t*(25+i%8))%H;
        oval(c,x,y,2+i%4,2+i%4,['','#c3ff78ba','#ffb22bda','#ffffffcf','#f99f42bd'][region]);
      }
    }
    const size=this.y(this.end)-this.horizon;
    const cw=min(w*1.12,size*2.12),cy=this.y(this.end);

    oval(c,cx,cy,cw*.52,cw*.09,'#14466e55');
    c.drawImage(this.keep,cx-cw/2,cy-cw*.786,cw,cw*.914);
    if(r.combat?.phase>0||r.state==='won'){
      const width=cw*.166,top=cy-cw*.20;
      rect(c,cx-width/2,top,width,cw*.208,[width/2,width/2,0,0],gradient(c,cx,top,cx,cy,'#170e1b','#2d1f24','#9f7243'));
      if(r.state==='won')star(c,cx,cy-width*.56,width*.5,'#ffdb3a');
    }
  }
  deck(){
    const c=this.c, end=this.end, y=z=>this.y(z), x=(a,z)=>this.x(a,z);
    const strip=(a,b,n,f,fill)=>polygon(c,fill,x(a,f),y(f),x(b,f),y(f),x(b,n),y(n),x(a,n),y(n));
    const near=-5.5;
    for(const s of [-1,1]){
      polygon(c,'#25688066',x(6*s,end),y(end),x(7.5*s,near),H,x(8.8*s,near),H,x(6*s,end),y(end)+30);
      polygon(c,'#785744',x(6*s,end),y(end),x(6.7*s,near),y(near),x(5.8*s,near),y(near)+140,x(5.7*s,end),y(end)+38);
    }
    strip(-6.48,6.48,near,end,this.theme[1]);
    // Stagger the joints between courses. World row indices never change as they pass the camera.
    const length=1.27;
    for(let i=floor((this.scroll+end)/length);i>=floor((this.scroll+near)/length);i--){
      const n=i*length-this.scroll, f=min(n+length,end);
      if(f<=n)continue;
      const dy=y(n)-y(f);
      for(let j=0;j<6;j++){
        const a=max(-5.83,-5.83+(j-(i%2?.5:0))*2.332);
        const b=min(5.83,-5.83+(j+1-(i%2?.5:0))*2.332);
        if(b-a<.08)continue;
        strip(a+.012,b-.012,n+.028,f,this.theme[2]);
        const shade=hash(i*7+j);
        strip(a+.01,b-.01,n+.02,f,'rgba(125,69,32,'+(.03+shade*.145)+')');
        if(dy<7)continue;
        strip(a+.03,b-.03,f-.065,f,'#ffffff6b');
        strip(a+.03,b-.03,n+.02,n+.08,'#a46b4538');
        const mid=a+(b-a)*(.25+.48*shade);
        if(shade>.58)strip(mid,mid+.32,n+.36,n+.46,'#79431c12');
        if(shade<.17)strip(mid,mid+.19,n+.78,n+.87,'#fff6d961');
      }
      for(const s of [-1,1]){
        strip(s*5.82,s*6.46,n+.04,f,i%2?'#b28256':'#916549');
        strip(s*5.84,s*6.39,n+.14,f,'#ffdc90');
        strip(s*5.86,s*6.37,n+.21,f,'#d59450');
        strip(s*5.42,s*5.81,n,f,'#4937392b');
      }
    }
    for(const s of [-1,1]){
      for(let i=floor((end+this.scroll)/4);i>=floor((near+this.scroll)/4);i--){
        const z=i*4-this.scroll; if(z>end)continue;
        this.rail(s,z,min(z+4,end),i);
      }
    }
  }
  rail(s,z,f,i){
    const c=this.c, u=this.unit, k=this.scale(z)*u, k2=this.scale(f)*u;
    const x=this.x(s*6.22,z),y=this.y(z),x2=this.x(s*6.22,f),y2=this.y(f);
    const bar=(h,d,color)=>polygon(c,color,x2,y2-k2*h,x,y-k*h,x,y-k*(h+d),x2,y2-k2*(h+d));
    bar(.02,.42,'#584235');bar(.4,.13,'#c0763c');bar(.54,.18,'#763f21');bar(.7,.065,'#ffd392');
    c.save();c.translate(x,y);c.scale(k*s,k);
    polygon(c,'#37233335',-.3,0,-1.05,.08,-1.45,-.03,.12,-.14);
    c.fillStyle='#563a25';c.fillRect(-.29,-1.03,.58,1.04);
    c.fillStyle='#a46933';c.fillRect(-.28,-1.03,.16,1.03);
    c.fillStyle='#29334c';c.fillRect(-.31,-.27,.62,.18);
    c.fillStyle='#ec9f34';c.fillRect(-.335,-.96,.67,.15);
    c.fillStyle='#744826';c.fillRect(-.36,-1.06,.72,.16);
    polygon(c,'#ffc460',-.36,-1.06,.36,-1.06,.26,-1.23,-.27,-1.23);
    if(i%4===1 && f-z>1 && z<31)this.banner(i);
    else if(i%2===0 && z<22){
      const g=gradient(c,-.16,0,.16,0,'#ffbd37','#fffe95','#b66204');
      oval(c,0,-1.29,.155,.17,g);
    }
    c.restore();
  }
  banner(i){
    const c=this.c, wave=this.reduced?0:.09*sin(this.time*3+i);
    c.fillStyle='#74351d';c.fillRect(-.06,-3.22,.12,2.1);
    c.fillStyle='#ffc53e';c.fillRect(-.06,-3.22,.043,2.1);
    polygon(c,'#ffb911',0,-3.59,.138,-3.28,0,-3.1,-.138,-3.28);
    polygon(c,'#fff5b9',0,-3.59,0,-3.12,-.138,-3.28);
    for(const [dy,col] of [[.06,'#ffbb25'],[0,this.theme[0]]]){
      c.beginPath();c.moveTo(.04,-3.09+dy);
      c.bezierCurveTo(.59,-3.34+wave,1,-2.84,1.69,-3.02+wave);
      c.lineTo(1.38+wave,-2.58);c.lineTo(1.68,-2.04+wave+dy);
      c.bezierCurveTo(1,-1.87,.63,-2.28+wave,.04,-2.09+dy);
      c.fillStyle=col;c.fill();
    }
    polygon(c,'#ffdb4b',.42,-2.79,.65,-2.62,.8,-2.85,.94,-2.6,1.15,-2.71,1.04,-2.38,.51,-2.41);
  }
  gate(r,side,z){
    const c=this.c, choice=r.gate[side], sign=side?1:-1;
    const k=this.scale(z), width=this.unit*5.48*k;
    const h=min(width*.84,268*k),active=r.x*sign>.2;
    const bad=['enemy','hazard'].includes(choice.type);
    const [light,mid,deep,ink]=bad?['#ff9b4c','#f32634','#910b40','#630e2a']:
      side?['#92ff7f','#0cd955','#009975','#025538']:['#74faff','#009dff','#0047ed','#072c84'];
    c.save();c.translate(this.x(sign*2.88,z),this.y(z));c.scale(width,h);
    // Fading the curtain just before impact keeps the leading rank visible.
    c.globalAlpha=clamp(z/1.6,.15,1);
    rect(c,-.5,-1,1,1,.04,gradient(c,0,-1,0,0,deep+'fa',mid+'f1',mid+'7c'));
    c.strokeStyle=light;c.lineWidth=.024;c.stroke();
    polygon(c,'#ffffff27',-.49,-.96,.21,-.96,-.48,-.26);
    rect(c,-.49,-.978,.98,.032,.01,'#f1ffff');
    rect(c,-.5,-.043,1,.033,.01,light);
    for(const s of [-1,1]){
      const x=s*.502;
      rect(c,x-.019,-1.03,.038,1.05,.012,ink);
      rect(c,x-.01,-1.005,.02,.99,.009,light);
      for(let j=0;j<2;j++)rect(c,x-.037,-.065-j*.98,.074,.09,.01,gradient(c,x-.04,0,x+.04,0,'#c6750b','#fff7a4','#ea8e1e'));
      polygon(c,active?'#fff':light,x,-1.17,x+.026,-1.087,x,-1.02,x-.026,-1.087);
    }
    if(active){rect(c,-.5,-1,1,1,.04,'#ffffff0d');c.lineWidth=.024;c.strokeStyle='#ffeb62';c.stroke()}
    for(let i=0;i<16;i++){
      const y=(hash(i)+.37*(this.reduced?0:this.time))%1;
      oval(c,hash(i+60)*.94-.47,-y*.9,.004,.012,'#ffffff99');
    }
    c.restore();
    c.save();c.globalAlpha=clamp((z-.8)/1.8,0,1);
    const x=this.x(sign*2.88,z),y=this.y(z);
    const special=bad||choice.type==='recruit';
    text(c,choice.label,x,y-h*(special?.63:.5),min(h*.72,width*.38),ink,'white',width*.85);
    if(special)text(c,choice.name,x,y-h*.192,min(width*.138,h*.205),ink,'white',width*.9);
    c.restore();
  }
  path(r){
    const c=this.c,z=(1-r.travel)*(r.gateIndex?GAP:9);
    // Small advance markers over the next pair reveal the route before the current gate vanishes.
    const next=r.level.gates[r.gateIndex+1];
    if(next && r.travel>.38){
      const zz=z+GAP;
      c.save();c.globalAlpha=clamp((r.travel-.38)*3,0,.92);
      for(let j=0;j<2;j++){
        const g=next[j], x=this.x(j?2.88:-2.88,zz), y=this.y(zz);
        const width=this.unit*5.48*this.scale(zz);
        rect(c,x-width/2,y-width*.37,width,width*.38,6,['enemy','hazard'].includes(g.type)?'#e51943':j?'#0cbd70':'#087dfc');
        text(c,g.label,x,y-width*.18,width*.29);
      }
      c.restore();
    }
    for(let s=0;s<2;s++)this.gate(r,s,z);
    for(let i=r.trail.length-1;i>=0;i--){
      const d=r.trail[i];
      if(r.travel>=d.at)continue;
      const dz=(d.at-r.travel)*(r.gateIndex?GAP:9);
      if(r.state==='ready')continue;
      const x=this.x(d.lane*LANE,dz),y=this.y(dz),k=this.scale(dz)*this.unit;
      oval(c,x,y,k*.42,k*.107,'#60291541');
      if(d.type==='coin')coin(c,x,y-k*.37,k*.237,this.reduced?0:this.time*2.8+i*.28);
      if(d.type==='recruits'){
        oval(c,x,y-k*.6,k*.56,k*.56,'#006141');
        oval(c,x,y-k*.65,k*.55,k*.54,'#2be477');
        text(c,'+6',x,y-k*.64,k*.57,'#05552b');
      }
      if(d.type==='spikes'){
        rect(c,x-1.68*k,y-.3*k,3.36*k,k*.39,k*.07,'#b51c26');
        for(let n=-3;n<=3;n++){
          const a=x+n*.466*k;
          polygon(c,'#4e3241',a-k*.22,y-.04*k,a+k*.22,y-.04*k,a,y-.89*k);
          polygon(c,'#ecf5f9',a-k*.17,y-.11*k,a,y-.11*k,a,y-.89*k);
        }
        text(c,'!',x,y-k*1.12,k*.58,'#b21e2c');
      }
    }
  }
  figure(role,x,y,size,phase){
    const c=this.c, frame=this.reduced?0:floor(phase)%12;
    c.drawImage(this.actors,frame*192,role*192,192,192,x-size/2,y-size*.824,size,size);
  }
  formation(r){
    const c=this.c, count=min(160,r.army);
    if(!count)return;
    const cols=Math.ceil(Math.sqrt(count*1.33)),rows=Math.ceil(count/cols);
    const mobile=this.narrow,menu=r.state==='ready';
    const spacing=min(1.05,(6.14-.72*abs(r.x))/cols);
    const depth=min(1.05,4.35/rows);
    const sizeFactor=mobile?1.66:1.55;
    const t=this.time;
    const figures=[];
    for(let i=0;i<count;i++){
      const row=floor(i/cols),n=min(cols,count-row*cols);
      const offset=(i%cols-(n-1)*.5)*spacing;
      const z=((rows-1)*.5-row)*depth;
      const lag=(r.targetX-r.x)*.12*row/max(rows-1,1);
      const x=this.x(offset+(r.x-lag)*LANE,z);
      const y=this.y(z),u=this.unit*this.scale(z)*spacing;
      const slot=i*r.army/count;
      const giant=slot<r.units.giant,shield=slot<r.units.giant+r.units.shield;
      const scale=giant?1.33:shield?1.08:1;
      const pop=this.reduced?1:1+.16*sin(TAU*this.growth);
      const phase=menu?0:t*(r.combat?13:23.5)+hash(i)*12;
      if(!this.reduced && !menu && !r.combat && row===rows-1){
        const f=(t*2.7+hash(i))%1;
        oval(c,x+u*(hash(i+3)-.5),y+u*f*.6,u*(.08+f*.23),u*.13,'rgba(255,235,203,'+(.65-.65*f)+')');
      }
      oval(c,x+u*.14,y,u*.51,u*.194,'#301e2350');
      oval(c,x,y,u*.35,u*.13,'#39181355');
      if(shield&&!giant)oval(c,x,y,u*.47,u*.16,'#00bcff8a');
      const idle=menu&&!this.reduced?sin(t*3+i*1.7)*.018*u:0;
      figures.push([slot>=r.army-r.units.archer?3:0,x,y+idle,u*scale*sizeFactor*pop,phase]);
    }
    for(const figure of figures)this.figure(...figure);
    if(r.shieldTime>0){
      const x=this.x(r.x*LANE,0),y=this.y(0)-35;
      oval(c,x,y,3.35*this.unit,152,'#00dfff4d');c.strokeStyle='#afffff';c.lineWidth=7;c.stroke();
    }
  }
  battle(r){
    const c=this.c,b=r.combat,t=this.time;
    const start=this.y(0);
    if(b.warning>0){
      const radius=LANE*(b.phase===2?.63:.53),a=b.lane*LANE-radius,d=a+radius*2;
      const k=this.reduced?0:sin(t*16)*.09;
      polygon(c,'rgba(239,32,31,'+(.55+k)+')',this.x(a,-3),this.y(-3),this.x(d,-3),this.y(-3),this.x(d,10),this.y(10),this.x(a,10),this.y(10));
      c.strokeStyle='#ff3728';c.lineWidth=5;c.stroke();
      text(c,'!',this.x(b.lane*LANE,4),this.y(4),60,'#a41128');
      if(!b.hazard){
        const f=1-clamp(b.warning/(r.difficulty.warning-.09*b.phase),0,1);
        const x=mix(this.x(0,8),this.x(LANE*b.lane,0),f),y=mix(320,start,f)-240*sin(f*Math.PI);
        for(let j=6;j>=0;j--)oval(c,x,y-j*6,25-j*2,25-j*2,'#ff630050');
        oval(c,x,y,21,21,'#ff3900');oval(c,x-2,y-2,14,14,'#ffed51');
      }
    }
    if(b.hazard)return;
    const siege=r.state==='siege'||r.state==='won';
    const ratio=b.health/b.maxHealth;
    if(siege&&b.phase===2&&ratio>0){
      const size=min(226,this.w*.37),x=this.x(0,8)+(this.reduced?0:sin(t*1.8)*this.unit*.65);
      const y=this.y(7);
      oval(c,x,y,size*.32,size*.075,'#442c2688');
      this.figure(2,x,y,size,t*17);
    }else if(!siege||b.phase===1){
      const count=Math.ceil(24*clamp(siege?(ratio-1/3)*3:ratio,0,1));
      for(let i=0;i<count;i++){
        const row=floor(i/8),z=(siege?8:11)-row*1.15;
        const x=this.x((i%8-(min(8,count-row*8)-1)/2)*1.12,z),y=this.y(z);
        const size=this.unit*1.77*this.scale(z);
        oval(c,x,y,size*.31,size*.084,'#35182766');
        this.figure(1,x,y,size,t*20+hash(i)*12);
      }
    }
  }
  effects(r,dt){
    const c=this.c;
    if(r.combat&&!r.combat.hazard&&r.active&&!this.reduced){
      this.nextShot-=dt;
      if(this.nextShot<=0){this.nextShot=.72;if(!this.volley)this.volley=.36}
    }
    if(this.volley){
      const f=1-this.volley/.55;
      for(let i=-6;i<=6;i++){
        const x=this.x(r.x*LANE*(1-f)+i*.31,f*8);
        const y=mix(680,448,f)-120*sin(f*Math.PI)+sin(i*12)*18;
        polygon(c,'#fff380',x-4,y,x,y-36,x+4,y,x,y-5);
      }
    }
    if(r.combat && !r.combat.hazard && !this.reduced && this.nextShot>.26 && this.nextShot<.4){
      const size=(.4-this.nextShot)*265;
      for(let i=0;i<7;i++)star(c,this.x(.8*sin(i*37),8),this.y(8)-60+sin(i)*33,size*.7,i%2?'#ffce3c':'white');
    }
    for(const p of this.dust){
      p.t+=dt;
      c.fillStyle=p.color;
      c.fillRect(p.x+p.vx*p.t,p.y+p.vy*p.t+490*p.t*p.t,7,11);
    }
    this.dust=this.dust.filter(p=>p.t<(r.state==='won'?1.5:.85));
    if(this.flash){
      c.fillStyle=gradient(c,0,0,0,1000,'#fa002686','#ff122200','#ff0026a6');c.globalAlpha=this.flash*1.8;
      c.fillRect(0,0,this.w,1000);c.globalAlpha=1;
    }
    this.flash=max(0,this.flash-dt);this.growth=max(0,this.growth-dt);this.volley=max(0,this.volley-dt);
  }
  draw(r,dt){
    this.resize(); this.time+=dt;
    const menu=r.state==='ready';
    if(menu && this.lastMenu===r && this.backdrop && (this.reduced || this.time-this.menuFrame<1/24))return;
    this.lastMenu=menu?r:null;
    this.menuFrame=this.time;
    this.unit=min(93,this.w*(menu ? .102 : .079));
    this.follow=r.x*clamp((1590-this.w)/460,0,1.15);
    this.horizon=this.narrow?210:150;
    this.rise=(menu?708:729)-this.horizon;
    if(this.height<480 && !this.narrow) this.rise-=34;
    const last=r.level.gates.length;
    const approach=clamp(1-r.breather/1.15,0,1);
    this.scroll=(r.gateIndex===0?9*r.travel:GAP*r.distance-7)+(r.state==='breather'?approach*7:r.gateIndex===last?7:0);
    const distance=max(0,last-r.distance);
    this.end=distance?15+min(34,distance*6.8):r.state==='breather'?15-approach*7:8;
    this.scenery(r);
    this.deck();
    this.gateCenter=this.x(0,(1-r.travel)*(r.gateIndex?GAP:9))*this.height/H;
    if(r.gate&&(r.state==='running'||menu))this.path(r);
    if(r.combat)this.battle(r);
    this.formation(r);
    this.effects(r,dt);
  }
}
