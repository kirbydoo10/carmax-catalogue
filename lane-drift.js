/* Lane Drift: seeded flow-field light trails for the Carmax hero.
   LaneDrift.create(canvas, params, {pointerTarget}) -> {set, regenerate, destroy, params}
   Same seed + same size = same artwork. */
window.LaneDrift=(function(){
  const DEFAULTS={seed:4116,lines:1300,speed:1,trail:34,turbulence:0.55,push:170,opacity:0.5,goldShare:0.22,
    bg:"#03295f",ink:"#fcfaf1",gold:"#e0a91a"};

  function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
  function makeNoise(rand){
    const p=new Uint8Array(512),q=Array.from({length:256},(_,i)=>i);
    for(let i=255;i>0;i--){const j=Math.floor(rand()*(i+1));const t=q[i];q[i]=q[j];q[j]=t}
    for(let i=0;i<512;i++)p[i]=q[i&255];
    const fade=t=>t*t*t*(t*(t*6-15)+10),lerp=(a,b,t)=>a+t*(b-a);
    const grad=(h,x,y,z)=>{h&=15;const u=h<8?x:y,v=h<4?y:(h===12||h===14?x:z);return((h&1)?-u:u)+((h&2)?-v:v)};
    return function(x,y,z){
      const fx=Math.floor(x),fy=Math.floor(y),fz=Math.floor(z),X=fx&255,Y=fy&255,Z=fz&255;
      x-=fx;y-=fy;z-=fz;const u=fade(x),v=fade(y),w=fade(z);
      const A=p[X]+Y,AA=p[A]+Z,AB=p[A+1]+Z,B=p[X+1]+Y,BA=p[B]+Z,BB=p[B+1]+Z;
      return lerp(lerp(lerp(grad(p[AA],x,y,z),grad(p[BA],x-1,y,z),u),lerp(grad(p[AB],x,y-1,z),grad(p[BB],x-1,y-1,z),u),v),
                  lerp(lerp(grad(p[AA+1],x,y,z-1),grad(p[BA+1],x-1,y,z-1),u),lerp(grad(p[AB+1],x,y-1,z-1),grad(p[BB+1],x-1,y-1,z-1),u),v),w);
    };
  }

  function create(canvas,params,opts){
    opts=opts||{};
    const ctx=canvas.getContext("2d");
    const P=Object.assign({},DEFAULTS,params||{});
    const reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W=0,H=0,S=1,dpr=1,rand,noise,dir,lanes,parts=[],t=0,raf=0,visible=true,running=false;
    const mouse={x:-1e4,y:-1e4,on:0,target:0};

    function size(){
      const r=canvas.getBoundingClientRect();
      dpr=Math.min(window.devicePixelRatio||1,1.5);
      W=Math.max(1,Math.round(r.width));H=Math.max(1,Math.round(r.height));S=Math.min(W,H);
      canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    }
    function field(x,y){
      const nx=x/S,ny=y/S,z=t*0.0016;
      const n=noise(nx*1.5,ny*1.5,z)*1.35+noise(nx*4.2+31,ny*4.2,z*1.7+7)*0.38;
      return dir+n*P.turbulence;
    }
    function spawn(p,anywhere){
      p.x=anywhere?rand()*W*1.25-W*0.2:-8-rand()*W*0.15;
      p.y=rand()*(H*1.3)-H*0.15;
      p.lane=Math.min(lanes.length-1,Math.max(0,Math.floor((p.y/H+0.15)/1.3*lanes.length)));
      p.life=180+Math.floor(rand()*520);p.n=0;p.h=0;
    }
    function init(){
      rand=mulberry32(P.seed>>>0||1);noise=makeNoise(rand);
      dir=(rand()-0.5)*0.24;
      lanes=Array.from({length:11},()=>0.55+rand()*0.95);
      const L=Math.max(2,P.trail|0);
      parts=Array.from({length:Math.max(1,P.lines|0)},()=>{const p={hist:new Float32Array(L*2),gold:rand()<P.goldShare};spawn(p,true);return p});
      t=0;
      for(let i=0;i<L+40;i++)step(true);
    }
    function step(warm){
      t++;
      mouse.on+=(mouse.target-mouse.on)*0.08;
      const L=P.trail|0,base=P.speed*2.4*(S/800+0.35),R=P.push*(S/800*0.6+0.4),R2=R*R,push=mouse.on>0.01&&R>1;
      for(const p of parts){
        const a=field(p.x,p.y),v=base*lanes[p.lane];
        let vx=Math.cos(a)*v,vy=Math.sin(a)*v;
        if(push&&!warm){const dx=p.x-mouse.x,dy=p.y-mouse.y,d2=dx*dx+dy*dy;
          if(d2<R2&&d2>0.01){const d=Math.sqrt(d2),f=(1-d/R);const k=f*f*2.6*v*mouse.on/d;vx+=dx*k;vy+=dy*k}}
        p.x+=vx;p.y+=vy;
        const i=(p.h%L)*2;p.hist[i]=p.x;p.hist[i+1]=p.y;p.h++;if(p.n<L)p.n++;
        if(--p.life<=0||p.x>W+40||p.y<-H*0.3||p.y>H*1.3){spawn(p,false)}
      }
    }
    function draw(){
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;ctx.fillStyle=P.bg;ctx.fillRect(0,0,W,H);
      ctx.lineWidth=Math.max(0.9,Math.min(1.6,S/700));ctx.lineCap="round";ctx.lineJoin="round";
      const L=P.trail|0;
      /* each trail in three bands, dimmest at the tail, so it reads as a fading light streak */
      const bands=[[0,0.4,0.28],[0.4,0.75,0.6],[0.75,1,1]];
      for(const g of [false,true]){
        for(const [a,b,k] of bands){
          ctx.beginPath();
          for(const p of parts){if(p.gold!==g||p.n<3)continue;
            const start=p.h-p.n,k0=Math.floor(a*(p.n-1)),k1=Math.ceil(b*(p.n-1));
            for(let j=k0;j<=k1;j++){const i=((start+j)%L)*2;if(j===k0)ctx.moveTo(p.hist[i],p.hist[i+1]);else ctx.lineTo(p.hist[i],p.hist[i+1])}}
          ctx.strokeStyle=g?P.gold:P.ink;ctx.globalAlpha=Math.min(1,P.opacity*k*(g?1.6:1));ctx.stroke();
        }
      }
      ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
    }
    function frame(){raf=0;if(!running)return;step(false);draw();if(visible&&!document.hidden)raf=requestAnimationFrame(frame)}
    function start(){if(reduce||opts.static){draw();return}running=true;if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}

    const target=opts.pointerTarget||canvas;
    const onMove=e=>{const r=canvas.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;mouse.target=1};
    const onLeave=()=>{mouse.target=0};
    target.addEventListener("pointermove",onMove,{passive:true});
    target.addEventListener("pointerleave",onLeave);
    const onVis=()=>{if(!document.hidden&&running&&!raf&&visible)raf=requestAnimationFrame(frame)};
    document.addEventListener("visibilitychange",onVis);
    let io=null;if("IntersectionObserver" in window){io=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)onVis()});io.observe(canvas)}
    let lastW=0,lastH=0,rt=0;
    const ro=new ResizeObserver(()=>{clearTimeout(rt);rt=setTimeout(()=>{const r=canvas.getBoundingClientRect();
      if(Math.round(r.width)===lastW&&Math.round(r.height)===lastH)return;lastW=Math.round(r.width);lastH=Math.round(r.height);size();init();draw();start()},120)});
    ro.observe(canvas);

    size();lastW=W;lastH=H;init();draw();start();

    return {
      params:P,
      set(np){const rebuild=["seed","lines","trail","goldShare"].some(k=>k in np&&np[k]!==P[k]);Object.assign(P,np);if(rebuild)init();if(!running||reduce)draw()},
      regenerate(){init();draw()},
      checksum(){let h=0;for(const p of parts){h=(h*31+Math.round(p.x*100))|0;h=(h*31+Math.round(p.y*100))|0}return h},
      draw,
      destroy(){running=false;cancelAnimationFrame(raf);ro.disconnect();io&&io.disconnect();target.removeEventListener("pointermove",onMove);target.removeEventListener("pointerleave",onLeave);document.removeEventListener("visibilitychange",onVis)}
    };
  }
  return {create,DEFAULTS};
})();
