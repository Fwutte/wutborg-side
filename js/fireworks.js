// Draw a deterministic night sky once per viewport size.
function drawSky() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const w = innerWidth, h = innerHeight, scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  let seed = 23;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.globalCompositeOperation = 'lighter';
  function glow(x,y,r,color) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=0;i<w*h/650;i++){
    const x=random()*w,y=random()*h,s=random()**5;
    ctx.fillStyle='rgba(255,215,146,'+(random()*.65)+')';
    ctx.fillRect(x,y,1+s,1+s);
    if(s>.87) glow(x,y,8,'#ffb14d66');
    if(s>.98){
      ctx.fillRect(x-5,y,11,.8);
      ctx.fillRect(x,y-5,.8,11);
    }
  }
  function burst(x,y,r,rgb) {
    glow(x,y,r,'rgba('+rgb+',.14)');
    glow(x,y,r*.2,'rgba('+rgb+',.55)');
    for(let i=0;i<165;i++){
      const a=random()*Math.PI*2, length=r*(.25+.75*Math.sqrt(random()));
      const dx=Math.cos(a)*length, dy=Math.sin(a)*length;
      const fall=length*random()*.32, intensity=random()**2;
      for(let j=1;j<=95;j++){
        const t=j/95, px=x+dx*t, py=y+dy*t+fall*t*t;
        if(random()<.18*t) continue;
        ctx.fillStyle='rgba('+rgb+','+intensity*(.14+random()*.86)*Math.sin(t*3)+')';
        ctx.fillRect(px,py,1+Math.abs(dx)/110,1+Math.abs(dy)/110);
        if(random()<.065) glow(px,py,4,'rgba('+rgb+',.56)');
      }
    }
  }
  const radius=Math.min(w*.18,h*.31);
  burst(w*.125,h*.32,radius,'255,168,75');
  burst(w*.895,h*.24,radius*.84,'255,185,92');
  burst(w*.99,h*.52,radius*.69,'113,155,255');
  burst(w*.01,h*.65,radius*.55,'110,148,255');
  for(let i=0;i<95;i++){
    const x=random()*w,y=random()*h;
    if(Math.abs(x-w/2)<Math.min(320,w*.36)) continue;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(random()*6);
    ctx.fillStyle=['#ffd384ba','#ffab3855','#829cff77'][i%3];
    ctx.fillRect(0,0,random()*4+1,random()*12+3);
    ctx.restore();
  }
}
drawSky();
window.addEventListener('resize',drawSky);
