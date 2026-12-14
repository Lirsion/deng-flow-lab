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
    for(const link of modes)link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(location.hash!==link.hash) history.pushState(null,'',link.hash);
      switchView(window.innerWidth < 760 || $('.view-bar').getBoundingClientRect().top<0);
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

  // Prescribed rigid foil kinematics. The orange curve plots trailing-edge height versus elapsed time.
  if($('#moving-foil')){
    const foil=$('#moving-foil'),tip=$('#trailing-tip'),trace=$('#trace'),pause=$('#pause');
    const modes=[...document.querySelectorAll('[data-mode]')];
    const caption=$('#motion-caption');
    const labels=['升沉 · 翼片上下平移','俯仰 · 翼片绕轴转动','复合运动 · 平移与转动叠加'];
    let mode=2,phase=.5,playing=!reduce.matches,frame,last,visible=true;
    function pose(t){
      const angle=mode===0?0:-17*Math.cos(t);
      const y=mode===1?97:97-46*Math.sin(t);
      const a=angle*Math.PI/180;
      return {angle,y,tx:188+150*Math.cos(a),ty:y+150*Math.sin(a)};
    }
    function draw() {
      const {angle,y,tx,ty}=pose(phase);
      foil.setAttribute('transform',`translate(188 ${y}) rotate(${angle})`);
      tip.setAttribute('cx',tx);tip.setAttribute('cy',ty);
      let d=`M${tx} ${ty}`;
      for(let i=1;i<=88;i++) d+=`L${(tx+(559-tx)*i/88).toFixed(1)} ${pose(phase-i*Math.PI/44).ty.toFixed(1)}`;
      trace.setAttribute('d',d);
    }
    function tick(t){
      if(last)phase+=Math.min(t-last,50)*Math.PI/2800;
      last=t;draw();frame=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(frame);last=0;
      pause.textContent=playing?'暂停':'播放';
      pause.setAttribute('aria-label',pause.textContent+'拍翼示意');
      if(playing && visible && !document.hidden) frame=requestAnimationFrame(tick);
    }
    function setMode(i){
      mode=i;
      modes.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      caption.textContent=labels[i]+'。橙线为翼尾高度的变化。';
      document.querySelectorAll('#wing-shadows use').forEach((node,j)=>{
        const p=pose((mode===1?0:Math.PI/2)+j*Math.PI);
        node.setAttribute('transform',`translate(188 ${p.y}) rotate(${p.angle})`);
      });
      draw();
    }
    modes.forEach((b,i)=>b.addEventListener('click',()=>setMode(i)));
    pause.addEventListener('click',()=>{playing=!playing;sync()});
    if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(foil.ownerSVGElement);
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener?.('change',()=>{if(reduce.matches){playing=false;sync()}});
    $('.motion-tools').hidden=false;
    setMode(2);sync();
  }

  // Hero illustration. Deform a family of streamlines through alternating vortex centres.
  const canvas=$('#wake');
  if(canvas){
    const c=canvas.getContext('2d');
    const paint=()=>{
      const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
      if(!w||!h)return;
      canvas.width=w*dpr;canvas.height=h*dpr;
      c.setTransform(w*dpr/910,0,0,h*dpr/520,0,0);
      const vortices=[[457,310,119,-1],[648,186,138,1],[860,304,153,-1]];
      let seed=731;
      function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
      const stream=(x,z)=>{
        const amp=Math.exp(-Math.pow((x-224)/113,2));
        let y=260+z+amp*(Math.sign(z)*34*Math.exp(-Math.abs(z)/82)-(x-226)*.23*Math.exp(-Math.abs(z)/133));
        y+=Math.sin((x-303)/69)*Math.min(1,Math.max(0,(x-298)/170))*Math.exp(-z*z/42000)*29;
        for(const [cx,cy,r,sign] of vortices){
          const dx=x-cx,dy=y-cy,q=(dx*dx+dy*dy)/(r*r);
          if(q>2.25)continue;
          const angle=sign*9.2*Math.exp(-3.0*q);
          x=cx+dx*Math.cos(angle)-dy*Math.sin(angle);
          y=cy+dy*Math.cos(angle)+dx*Math.sin(angle);
        }
        return [x,y];
      };
      c.lineCap='round';
      for(let i=0;i<205;i++){
        const z=(i-102)*2.42+.89;
        const opacity=Math.exp(-z*z/20100);
        c.lineWidth=.5+rnd()*.82;
        c.strokeStyle=(i%13===0?'#f6dcab':i%3===0?'#b6ece7':'#59d4c6');
        c.globalAlpha=(.08+.57*rnd())*opacity;
        c.beginPath();
        for(let j=-15;j<=990;j+=1.25)c.lineTo(...stream(j,z));
        c.stroke();
      }
      for(let i=0;i<2200;i++){
        const x=rnd()*914,z=(rnd()-.5)*460;
        const [px,py]=stream(x,z);
        c.fillStyle=i%12===0?'#f8ca84':'#ccfffa';c.globalAlpha=rnd()*.74*Math.exp(-z*z/34000);
        c.beginPath();c.arc(px,py,rnd()*1.2+.25,0,Math.PI*2);c.fill();
      }
      c.globalAlpha=1;
      c.translate(218,260);c.rotate(-.193);
      let foil=c.createLinearGradient(0,-16,0,18);
      foil.addColorStop(0,'#f0fffc');foil.addColorStop(1,'#7ac6bf');
      c.fillStyle=foil;c.beginPath();c.moveTo(-88,0);
      c.bezierCurveTo(-88,-27,-9,-27,127,0);c.bezierCurveTo(-9,27,-88,27,-88,0);c.fill();
    };
    paint();
    if('ResizeObserver' in window)new ResizeObserver(paint).observe(canvas);
    else window.addEventListener('resize',paint);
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
