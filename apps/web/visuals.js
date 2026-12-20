const motion = matchMedia('(prefers-reduced-motion: reduce)');
const stages = [
  {label:'Classical signer', code:'ED25519 / SOURCE', text:'A classic Stellar account authorizes the move to the smart account.'},
  {label:'Contract policy', code:'ML-DSA / CONTRACT', text:'The smart account checks its post-quantum signature before allowing a spend.'},
  {label:'Rotate authority', code:'SUCCESSOR / POLICY', text:'The active key approves its replacement. The successor proves possession. The contract address stays fixed.'},
];

export function authorizationDemo() {
  return `<section class="auth-demo" aria-label="Illustrative authorization flow" data-visualizer>
    <div class="demo-top"><span><i></i> Authorization simulator</span><span class="mono">ILLUSTRATIVE</span></div>
    <div class="demo-visual">
      <canvas aria-hidden="true"></canvas>
      <span class="demo-coordinate mono" aria-hidden="true">AUTHORIZATION / STELLAR</span>
      <span class="demo-stage mono" data-demo-code>${stages[0].code}</span>
    </div>
    <div class="demo-controls" aria-label="Authorization stages">${stages.map((stage,index)=>`<button type="button" data-demo-step="${index}" aria-pressed="${index===0}"><span class="mono" aria-hidden="true">0${index+1}</span>${stage.label}</button>`).join('')}</div>
    <div class="demo-description"><p data-demo-description aria-live="polite">${stages[0].text}</p><button type="button" data-demo-play>Play flow <span aria-hidden="true">▷</span></button></div>
  </section>`;
}

function mountDemo(panel) {
  const canvas = panel.querySelector('canvas');
  const context = canvas.getContext('2d');
  const buttons = [...panel.querySelectorAll('[data-demo-step]')];
  const play = panel.querySelector('[data-demo-play]');
  let stage = 0, progress = 1, frame = 0, timer = 0, playing = false, generation = 0;
  const colors = ['#7b91cd','#6593ff','#75dcff'];

  function draw() {
    if (!context) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) {
      canvas.width = Math.round(w*dpr);
      canvas.height = Math.round(h*dpr);
    }
    context.setTransform(dpr,0,0,dpr,0,0);
    context.clearRect(0,0,w,h);
    const cx=w/2, cy=h*.47, radius=Math.min(w*.29,h*.37);
    const hue=colors[stage];
    context.save();
    context.translate(cx,cy);
    for(let i=0;i<4;i++){
      const r=radius*(.67+i*.16);
      context.beginPath();
      context.ellipse(0,0,r,r*.56,-.25,0,Math.PI*2);
      context.strokeStyle=hue;
      context.globalAlpha=.23+i*.08;
      context.stroke();
    }
    context.globalAlpha=.8;
    context.setLineDash([2,6]);
    context.beginPath();
    context.moveTo(-w*.48,0);
    context.lineTo(w*.48,0);
    context.strokeStyle=hue;
    context.stroke();
    context.setLineDash([]);
    const phase=progress*Math.PI*2*.92+stage*.85;
    for(let i=0;i<3;i++){
      const angle=phase+i*Math.PI*2/3;
      const x=Math.cos(angle)*radius*1.06,y=Math.sin(angle)*radius*.59;
      context.beginPath();
      context.fillStyle=hue;
      context.globalAlpha=.17;
      context.arc(x,y,10,0,Math.PI*2);
      context.fill();
      context.beginPath();
      context.globalAlpha=1;
      context.arc(x,y,3,0,Math.PI*2);
      context.fill();
    }
    context.restore();
  }

  function select(index) {
    stage=index;
    buttons.forEach((button,position)=>button.setAttribute('aria-pressed',String(position===index)));
    panel.dataset.demoStage=String(index);
    panel.querySelector('[data-demo-code]').textContent=stages[index].code;
    panel.querySelector('[data-demo-description]').textContent=stages[index].text;
    cancelAnimationFrame(frame);
    if (motion.matches) {progress=1;draw();return;}
    const start=performance.now();
    function tick(time) {
      progress=Math.min(1,(time-start)/850);
      draw();
      if(progress<1)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  function stop() {
    clearTimeout(timer);
    generation++;
    playing=false;
    play.innerHTML='Play flow <span aria-hidden="true">▷</span>';
  }
  buttons.forEach((button,index)=>button.addEventListener('click',()=>{stop();select(index);}));
  play.addEventListener('click',()=>{
    if(playing){stop();return;}
    playing=true;
    const run=++generation;
    play.textContent='Pause flow';
    let index=0;
    const advance=()=>{
      if (run!==generation) return;
      select(index++);
      timer=setTimeout(index<stages.length?advance:stop,1800);
    };
    advance();
  });
  const size=new ResizeObserver(draw);
  size.observe(canvas);
  select(0);
  return ()=>{stop();cancelAnimationFrame(frame);size.disconnect();};
}

export function mountVisuals(root) {
  const panel=root.querySelector('[data-visualizer]');
  const unmount=panel?mountDemo(panel):()=>{};
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        if(!motion.matches)entry.target.animate(
          [{opacity:.65,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:450,easing:'cubic-bezier(.22,.61,.36,1)'},
        );
        observer.unobserve(entry.target);
      }
    });
  },{threshold:.16});
  root.querySelectorAll('[data-reveal]').forEach(section=>observer.observe(section));
  const balanceResize = new ResizeObserver(entries=>entries.forEach(({target})=>drawBalancePlot(target)));
  root.querySelectorAll('.balance-plot').forEach(canvas=>balanceResize.observe(canvas));
  return ()=>{unmount();observer.disconnect();balanceResize.disconnect();};
}

export function drawBalancePlot(canvas) {
  const points = [canvas.dataset.balanceBefore,canvas.dataset.balanceAfter,canvas.dataset.balanceLive]
    .filter(value=>value!==undefined && /^\d+$/.test(value)).map(Number);
  const ctx=canvas.getContext('2d');
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!ctx||!width||!height||points.length<2)return;
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(width*dpr);
  canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const inset=8, min=Math.min(...points), max=Math.max(...points), span=max-min;
  const coords=points.map((value,index)=>[
    inset+index*(width-2*inset)/(points.length-1),
    span?height-inset-(value-min)*(height-2*inset)/span:height/2,
  ]);
  ctx.clearRect(0,0,width,height);
  ctx.strokeStyle='#2a3c60';
  for(let i=1;i<4;i++){
    ctx.beginPath();ctx.moveTo(inset,height*i/4);ctx.lineTo(width-inset,height*i/4);ctx.stroke();
  }
  ctx.lineWidth=2;
  ctx.strokeStyle='#91b7ff';
  ctx.beginPath();
  coords.forEach(([x,y],index)=>index===0?ctx.moveTo(x,y):ctx.lineTo(x,y));
  ctx.stroke();
  coords.forEach(([x,y],index)=>{
    ctx.beginPath();ctx.fillStyle=index===2?'#9ce8cb':'#a8caff';ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
  });
}
