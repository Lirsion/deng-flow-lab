const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

class FlowField {
  constructor(canvas, palette, density = 110) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.palette = palette;
    this.density = reduceMotion ? Math.round(density * .45) : density;
    this.points = [];
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize, { passive: true });
    this.resize();
    this.seed();
    this.frame = 0;
    this.draw();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = rect.width; this.h = rect.height;
    this.canvas.width = Math.max(1, rect.width * dpr);
    this.canvas.height = Math.max(1, rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  seed() {
    this.points = Array.from({ length: this.density }, (_, i) => ({
      x: Math.random() * this.w, y: Math.random() * this.h,
      px: 0, py: 0, life: Math.random() * 180,
      color: this.palette[i % this.palette.length]
    }));
  }
  velocity(x, y, t) {
    const cx = this.w * .69, cy = this.h * .48;
    const dx = x - cx, dy = y - cy;
    const r2 = dx * dx + dy * dy + 1800;
    const vortex = 6200 / r2;
    return { x: .78 - dy * vortex + Math.sin(y * .012 + t) * .16, y: dx * vortex + Math.cos(x * .009 - t) * .12 };
  }
  draw() {
    const c = this.ctx;
    c.fillStyle = 'rgba(7,9,10,.055)';
    c.fillRect(0, 0, this.w, this.h);
    const t = this.frame * .009;
    for (const p of this.points) {
      p.px = p.x; p.py = p.y;
      const v = this.velocity(p.x, p.y, t);
      p.x += v.x * 2.2; p.y += v.y * 2.2; p.life++;
      if (p.x > this.w + 20 || p.x < -20 || p.y > this.h + 20 || p.y < -20 || p.life > 260) {
        p.x = -10; p.y = Math.random() * this.h; p.life = 0; p.px = p.x; p.py = p.y;
      }
      c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x, p.y);
      c.strokeStyle = p.color; c.globalAlpha = .55; c.lineWidth = .8; c.stroke();
    }
    c.globalAlpha = 1;
    this.frame++;
    if (!reduceMotion) requestAnimationFrame(() => this.draw());
  }
}

const flowField = document.querySelector('#flow-field');
const joinField = document.querySelector('#join-field');
if (flowField) new FlowField(flowField, ['#ff5b21','#ff7b48','#49d8d0','#e7e8dd'], 150);
if (joinField) new FlowField(joinField, ['#ff5b21','#49d8d0','#4a5b59'], 75);

const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
}), { threshold: .12 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav');
menu.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open));
});
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false');
}));
document.querySelector('#year').textContent = new Date().getFullYear();

const legacySections = {
  research: 'research.html',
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
