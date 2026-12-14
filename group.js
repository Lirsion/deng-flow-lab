(() => {
  const $ = s => document.querySelector(s);
  const nav = $('#nav'), menu = $('.menu-toggle'), picker = $('.picker');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = open => {
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
  };
  document.documentElement.classList.add('js');
  $('#year').textContent = new Date().getFullYear();
  menu.addEventListener('click',() => toggle(!nav.classList.contains('open')));
  document.addEventListener('click',e => {
    if(!menu.contains(e.target)) toggle(false);
    if(picker && !picker.contains(e.target)) picker.open=false;
  });
  document.addEventListener('keydown',e => {
    if(e.key !== 'Escape')return;
    if(picker?.open){picker.open=false;picker.querySelector('summary').focus()}
    if(nav.classList.contains('open')){toggle(false);menu.focus()}
  });
  if($('.switcher')) {
    const modes = [...document.querySelectorAll('.switcher a')];
    function switchView(move) {
      const hash=location.hash.slice(1);
      const key=hash==='cases'?'cases':hash==='cross'||hash.startsWith('cross-')?'cross':'directions';
      for(const a of modes) {
        const active=a.hash==='#'+key;
        a.setAttribute('aria-current',String(active));
        $(a.hash).hidden=!active;
      }
      if(!move || !hash) return;
      const target=modes.some(a => a.hash==='#'+hash)?$('.view-bar'):document.getElementById(hash);
      if(target)requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
    }
    switchView(true);
    window.addEventListener('hashchange',()=>switchView(true));
    // Reveal the topic before scrolling, even when another research tab is open.
    for(const link of [...modes,...document.querySelectorAll('.topic-index a')])link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(location.hash!==link.hash) history.pushState(null,'',link.hash);
      switchView(!modes.includes(link) || window.innerWidth < 760 || $('.view-bar').getBoundingClientRect().top<0);
    });
    const input=$('.case-search input'),out=$('.case-search span');
    const list=[...document.querySelectorAll('[data-index]')];
    $('.case-search').hidden=false;
    function searchCases(){
      const words=input.value.toLowerCase().trim().split(/\s+/);
      let count=0;
      for(const row of list) {
        row.hidden=!words.every(w=>row.dataset.index.toLowerCase().includes(w));
        if(!row.hidden) count++;
      }
      out.textContent=count?'共 '+count+' 个案例':'没有匹配的案例，请尝试其他关键词';
    }
    input.addEventListener('input',searchCases);
    searchCases();
  }

  // In SVG coordinates y increases downward, and positive rotation raises the nose.
  if($('#motion-phase')){
    const foil=$('#moving-foil'),trace=$('#trace'),pause=$('#pause');
    const modeButtons=[...document.querySelectorAll('[data-mode]')];
    const caption=$('#motion-caption'),direction=$('#heave-direction');
    const phase=$('#motion-phase'),position=$('#cycle-position');
    const labels=[
      '翼片保持水平。转轴、前缘和后缘一起上下移动，位移始终相同。后缘沿竖直线往返。',
      '转轴固定，翼片交替抬头和低头。前缘和后缘朝相反的方向运动，后缘沿一段圆弧往返。',
      caption.textContent
    ];
    const pivotX=170,midY=120,strokeAmplitude=62,pitchAmplitude=24;
    const radius=Number($('#trailing-tip').getAttribute('cx'));
    const period=6000;
    let mode=2,cycle=.125,playing=!reduce.matches,frame,last,visible=true;

    function pose(fraction){
      const t=2*Math.PI*fraction;
      const y=midY-(mode===1?0:strokeAmplitude*Math.sin(t));
      const angle=mode===0?0:pitchAmplitude*Math.cos(t);
      return {y,angle,transform:`translate(${pivotX} ${y}) rotate(${angle})`};
    }
    // The locus and the foil share the same rigid-body transform and spatial scale.
    function tipAt(fraction){
      const {y,angle}=pose(fraction),a=angle*Math.PI/180;
      return [pivotX+radius*Math.cos(a),y+radius*Math.sin(a)].join(' ');
    }
    function draw(){
      const {y,transform}=pose(cycle);
      foil.setAttribute('transform',transform);
      const speed=mode===1?0:Math.cos(2*Math.PI*cycle);
      direction.setAttribute('visibility',Math.abs(speed)<.12?'hidden':'visible');
      direction.setAttribute('transform',`translate(87 ${y}) scale(1 ${speed<0?-1:1})`);
      const percent=Math.round(100*cycle);
      phase.value=percent;
      position.textContent=percent+'%';
    }
    function tick(now){
      if(last!=null)cycle=(cycle+(now-last)/period)%1;
      last=now;
      draw();
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(frame);
      last=null;
      pause.textContent=playing?'暂停':'播放';
      pause.setAttribute('aria-label',pause.textContent+'拍翼示意');
      if(playing && visible && !document.hidden)frame=requestAnimationFrame(tick);
    }
    function setMode(i){
      mode=i;
      modeButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      caption.textContent=labels[i];
      document.querySelectorAll('#wing-shadows use').forEach((node,j)=>{
        node.setAttribute('transform',pose((mode===1?0:.25)+j*.5).transform);
      });
      trace.setAttribute('d','M'+Array.from({length:360},(_,j)=>tipAt(j/360)).join('L')+'Z');
      draw();
    }
    modeButtons.forEach((b,i)=>b.addEventListener('click',()=>setMode(i)));
    pause.addEventListener('click',()=>{playing=!playing;sync()});
    phase.addEventListener('input',()=>{
      playing=false;
      sync();
      cycle=phase.valueAsNumber/100;
      draw();
    });
    if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(foil.ownerSVGElement);
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener?.('change',()=>{if(reduce.matches){playing=false;sync()}});
    $('.motion-tools').hidden=false;
    $('.motion-time').hidden=false;
    setMode(2);sync();
  }

// Symmetric Joukowski foil, map constant a=1, uniform speed U=1.
// C. E. Brennen, Joukowski Airfoils, equations Bged4-Bged6 (beta=0).
// Angles are measured in the circle plane. Rotate the mapped plane so U points right.
function joukowski(degrees) {
  const R=1.13, alpha=degrees*Math.PI/180;
  const ca=Math.cos(alpha),sa=Math.sin(alpha),k=2*R*sa; // Gamma = -2*pi*k.
  function map(r,theta) {
    const x=1-R+r*Math.cos(theta),y=r*Math.sin(theta),inv=1/(x*x+y*y);
    const X=x*(1+inv),Y=y*(1-inv);
    return [X*ca+Y*sa,Y*ca-X*sa];
  }
  const body=Array.from({length:601},(_,i)=>map(R,i*Math.PI/300));
  function contour(psi){
    // The two inverse-sine branches meet where sin(theta-alpha) = sign(psi).
    // For psi=0 they end separately at the stagnation point and the trailing edge.
    const side=Math.sign(psi);
    let lo=R, hi=10;
    if(side) {
      for(let i=0;i<48;i++){
        const r=(lo+hi)/2;
        if(r-R*R/r+side*k*Math.log(r/R)<Math.abs(psi))lo=r;
        else hi=r;
      }
    }
    const r0=side?(lo+hi)/2:R;
    const upstream=[],downstream=[];
    for(let i=0;i<=170;i++){
      const r=r0+(10-r0)*(i/170)**2;
      const s=i===0?(side||-sa):(psi-k*Math.log(r/R))/(r-R*R/r);
      const a=Math.asin(Math.max(-1,Math.min(1,s)));
      upstream.push(map(r,alpha+Math.PI-a));
      downstream.push(map(r,alpha+a));
    }
    return side?[upstream.reverse().concat(downstream.slice(1))]:[upstream.reverse(),downstream];
  }
  return {body,contour};
}
  const canvas=$('#wake');
  if(canvas){
    const c=canvas.getContext('2d'), control=$('#incidence');
    let pending;
    function paint(){
      const angle=control?Number(control.value):7;
      if(control)$('#degrees').textContent=(angle<0?'−'+Math.abs(angle):angle)+'°';
      const view=joukowski(angle);
      const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2.5);
      if(!w||!h)return;
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      // Preserve the aspect ratio of the physical coordinates even on small screens.
      const scale=canvas.width/880, centre=canvas.height/(2*scale);
      c.setTransform(scale,0,0,scale,0,0);
      const px=x=>440+89*x,py=y=>centre-89*y;
      const strokePath=points=>{
        c.beginPath();
        for(const [x,y] of points)c.lineTo(px(x),py(y));
      };
      const grad=c.createLinearGradient(0,0,880,0);
      ['#6a819a','#2d4869','#3b5879','#667f9e'].forEach((col,i)=>grad.addColorStop(i/3,col));
      c.lineCap='round';c.lineJoin='round';
      // Each line is a constant of the stream function, at uniform flux increments.
      // Plot both sides of the dividing streamline independently, without bridging the foil.
      for(let i=-60;i<=60;i++){
        const level=i*.068;
        for(const line of view.contour(level)){
          strokePath(line);
          c.globalAlpha=(i%5===0?.94:.65)*Math.exp(-.53*level**2);
          c.lineWidth=i%5===0?1.75:1.12;
          c.strokeStyle=i===0?'#a84329':grad;c.stroke();
          if(i%10===0){
            for(const x of [-3.45,3.45]){
              const j=line.findIndex(p=>p[0]>=x);
              if(j<1)continue;
              const [x0,y0]=line[j-1],[x1,y1]=line[j];
              const y=y0+(y1-y0)*(x-x0)/(x1-x0);
              c.save();
              c.translate(px(x),py(y));c.rotate(Math.atan2(y0-y1,x1-x0));
              c.fillStyle=i===0?'#a84329':'#233f64';
              c.beginPath();c.moveTo(6,0);c.lineTo(-5,-3.2);c.lineTo(-5,3.2);c.closePath();c.fill();
              c.restore();
            }
          }
        }
      }
      c.globalAlpha=1;
      const a=angle*Math.PI/180;
      const fill=c.createLinearGradient(440+30*Math.sin(a),centre-30*Math.cos(a),440-30*Math.sin(a),centre+30*Math.cos(a));
      fill.addColorStop(0,'#345276');fill.addColorStop(.56,'#233c5b');fill.addColorStop(1,'#1a2a3f');
      strokePath(view.body);c.closePath();c.fillStyle=fill;c.fill();
      c.strokeStyle='#182b43';c.lineWidth=.9;c.stroke();
      if(control){
        const value=angle+(Math.abs(angle)===1?' degree':' degrees');
        control.setAttribute('aria-valuetext',value);
        canvas.setAttribute('aria-label','Streamlines from left to right past a Joukowski airfoil at an angle of attack of '+value+'.');
      }
    }
    const schedule=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(paint)};
    control?.addEventListener('input',schedule);
    paint();
    if('ResizeObserver' in window)new ResizeObserver(schedule).observe(canvas);
    else window.addEventListener('resize',schedule);
  }

})();


const legacySections = {
  research: 'research.html', 'activity-5':'activities.html',
  publications: 'publications.html',
  people: 'people.html',
  'current-members': 'people.html',
  alumni: 'people.html',
  moments: 'activities.html',
  'activity-0': 'activities.html',
  'activity-1': 'activities.html',
  'activity-2': 'activities.html',
  'activity-3': 'activities.html',
  'activity-4': 'activities.html',
  join: 'join.html',
};

function openLinkedSection() {
  const key = window.location.hash.slice(1);
  if (document.body.classList.contains('home-page') && Object.hasOwn(legacySections, key)) {
    window.location.replace(legacySections[key] + window.location.search + window.location.hash);
    return;
  }
  const target = document.getElementById(key);
  if (target instanceof HTMLDetailsElement) target.open = true;
}

openLinkedSection();
window.addEventListener('hashchange', openLinkedSection);
