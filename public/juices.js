// Movimiento de la página: jugos en órbita (primero que se ve), jugo por dentro, hojas del logo, cursor y títulos.
// El scroll es el nativo del navegador: nada se fija ni secuestra la rueda.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const T = () => window.I18N.dyn[jd.lang];
  const G = window.gsap && window.ScrollTrigger ? window.gsap : null;
  const motion = !!G && !reduce;
  if (G) G.registerPlugin(ScrollTrigger);
  const rand = (a, b) => a + Math.random() * (b - a);

  // Ingredientes de cada jugo (mismo orden que los textos en i18n.js → juices.*.layers)
  const JUICES = {
    verde: ['espinaca', 'pepino', 'apio', 'manzana', 'pina', 'jengibre', 'limon'],
    rojo: ['remolacha', 'fresa', 'jengibre', 'limon'],
    blanco: ['leche-almendras', 'avena', 'banano', 'canela'],
  };
  const ORDER = ['verde', 'rojo', 'blanco'];
  const setJuice = (id) => {
    if (document.body.dataset.recipe !== id) document.body.dataset.recipe = id; // solo si cambia: evita recalcular estilos
    $('#orbit-desc').textContent = T().juices[id].desc;
  };
  let current = null; // jugo abierto por dentro

  // ---------- Hojas del logo ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  function leafEl(h) {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', 'leaf');
    s.setAttribute('viewBox', '0 0 60 100');
    const u = document.createElementNS(SVGNS, 'use');
    u.setAttribute('href', '#leaf-logo');
    s.append(u);
    if (h) { s.style.height = `${h}px`; s.style.width = `${h * 0.6}px`; }
    return s;
  }

  // Caída: un grupo fijo de hojas que se reutilizan
  const sky = $('#leaves');
  const pool = [];
  function dropLeaf(x, y, small) {
    if (!motion || document.hidden || current) return;
    let l = pool.find((p) => !p.busy);
    if (!l) { if (pool.length >= 18) return; l = { el: leafEl(), busy: false }; sky.append(l.el); pool.push(l); }
    l.busy = true;
    const size = small ? rand(0.35, 0.55) : rand(0.55, 1.15);
    const x0 = x ?? rand(-20, innerWidth);
    const y0 = y ?? -70;
    const fall = innerHeight + 140 - y0;
    const d = small ? rand(2.2, 3.2) : rand(6, 9.5);
    G.set(l.el, { x: x0, y: y0, rotation: rand(-60, 60), rotationY: 0, scale: size, opacity: 0 });
    G.timeline({ onComplete: () => { l.busy = false; } })
      .to(l.el, { opacity: small ? 1 : rand(0.55, 0.9), duration: 0.4 }, 0)
      .to(l.el, { y: y0 + fall, duration: d, ease: 'none' }, 0)
      .to(l.el, { x: x0 + rand(-160, 160), rotation: `+=${rand(-220, 220)}`, duration: d, ease: 'sine.inOut' }, 0)
      .to(l.el, { rotationY: 180, duration: rand(0.9, 1.6), ease: 'sine.inOut', yoyo: true, repeat: Math.ceil(d) }, 0)
      .to(l.el, { opacity: 0, duration: 0.8 }, d - 0.8);
  }

  // ---------- Scroll nativo: estado y hojas que caen al bajar ----------
  let scrollTimer = 0;
  let lastY = scrollY;
  let fallBudget = 0;
  addEventListener('scroll', () => {
    root.classList.add('is-scrolling');
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => root.classList.remove('is-scrolling'), 160);
    fallBudget += Math.abs(scrollY - lastY);
    lastY = scrollY;
    while (fallBudget > 170) { fallBudget -= 170; dropLeaf(); }
    vineFrame ||= requestAnimationFrame(drawVine);
  }, { passive: true });

  // Tallo de avance: una hoja baja por el borde a medida que recorres la página
  const vine = $('#vine');
  let vineFrame = 0;
  function drawVine() {
    vineFrame = 0;
    const p = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    vine.style.setProperty('--p', p.toFixed(4));
  }
  drawVine();

  // ---------- Brillo del vidrio que sigue al puntero ----------
  if (finePointer) {
    document.addEventListener('pointermove', (e) => {
      const g = e.target.closest?.('.glass');
      if (!g) return;
      const r = g.getBoundingClientRect();
      g.style.setProperty('--mx', `${e.clientX - r.left}px`);
      g.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  // Esquinas que florecen: al abrir la página (inicio) y al llegar a cada sección
  function bloom(section) {
    section.dataset.bloom.split(' ').forEach((corner) => {
      const g = document.createElement('div');
      g.className = `bloom ${corner}`;
      g.setAttribute('aria-hidden', 'true');
      const base = { tl: 135, tr: 225, bl: 45, br: 315 }[corner];
      const leaves = [0, 1, 2, 3, 4].map((i) => {
        const l = leafEl(rand(46, 96) * (innerWidth < 600 ? 0.7 : 1));
        l.dataset.rot = String(base + (i - 2) * 17 + rand(-5, 5));
        g.append(l);
        return l;
      });
      section.prepend(g);
      if (!motion) { leaves.forEach((l) => { l.style.transform = `rotate(${l.dataset.rot}deg)`; }); return; }
      G.set(leaves, { scale: 0, opacity: 0, rotation: (i, l) => Number(l.dataset.rot) });
      const grow = () => {
        G.to(leaves, { scale: 1, opacity: 1, duration: 1.4, stagger: 0.09, ease: 'back.out(1.8)' });
        leaves.forEach((l) => G.to(l, { rotation: `+=${rand(3, 6)}`, duration: rand(2.6, 3.8), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 }));
      };
      if (section.classList.contains('hero')) grow();
      else ScrollTrigger.create({ trigger: section, start: 'top 75%', once: true, onEnter: grow });
    });
  }
  $$('[data-bloom]').forEach(bloom);

  // ---------- Títulos: cada palabra entra girando en 3D ----------
  function split(el) {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.dataset.split = '';
    el.innerHTML = text.split(' ').map((w) => `<span class="w" aria-hidden="true"><span class="wi">${w.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch])}</span></span>`).join(' ');
    return $$('.wi', el);
  }
  // Al cambiar de idioma common.js reescribe el texto plano: quitamos la etiqueta vieja
  document.addEventListener('langchange', () => $$('[data-split]').forEach((el) => { el.removeAttribute('aria-label'); delete el.dataset.split; }));
  if (motion) {
    const from = { yPercent: 115, rotationX: -80, opacity: 0 };
    const to = { yPercent: 0, rotationX: 0, opacity: 1, duration: 1.2, stagger: 0.055, ease: 'expo.out', clearProps: 'transform' };
    G.fromTo(split($('.hero h1')), from, { ...to, delay: 0.5 });
    $$('main h2:not(.compo-name, #buy-title)').forEach((h) => G.fromTo(split(h), from, { ...to, scrollTrigger: { trigger: h, start: 'top 88%', once: true } }));

    // Paneles de vidrio que suben en 3D (una vez, sin atarlos al scroll)
    // Así funciona: efecto cadena. La línea crece hasta cada paso y el paso se despliega, uno tras otro
    const wideHow = matchMedia('(min-width: 72rem)').matches; // mismo corte que las 3 columnas en styles.css
    const steps = $$('.how-steps li');
    const line = $('.how-line');
    const axis = wideHow ? 'scaleX' : 'scaleY';
    G.set(line, { [axis]: 0 });
    G.set(steps, { opacity: 0, y: 50, rotationX: -25, transformOrigin: '50% 0%' });
    const chain = G.timeline({ paused: true });
    steps.forEach((li, i) => {
      chain.to(line, { [axis]: (i + 1) / steps.length, duration: 0.7, ease: 'power2.inOut' })
        .to(li, { opacity: 1, y: 0, rotationX: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform' }, '-=0.15')
        .fromTo(li, { '--glow': 1 }, { '--glow': 0, duration: 1.2, ease: 'power2.out' }, '<')
        .to({}, { duration: 0.35 }); // pausa breve antes del siguiente eslabón
    });
    ScrollTrigger.create({ trigger: '.how', start: 'top 70%', once: true, onEnter: () => chain.play() });

    ScrollTrigger.batch('.stats div, .pros-list li, .timeline li, .prog', {
      start: 'top 90%', once: true,
      onEnter: (els) => G.fromTo(els, { y: 70, rotationX: -16, opacity: 0 }, { y: 0, rotationX: 0, opacity: 1, duration: 1.1, stagger: 0.12, ease: 'expo.out', clearProps: 'transform' }),
    });

    // Cinta: se acelera con la velocidad del scroll
    const mq = G.to('#marquee', { xPercent: -50, ease: 'none', duration: 34, repeat: -1 });
    let calm = null;
    ScrollTrigger.create({
      onUpdate: (s) => {
        mq.timeScale(1 + Math.min(6, Math.abs(s.getVelocity()) / 350));
        calm?.kill();
        calm = G.to(mq, { timeScale: 1, duration: 1.2, delay: 0.1, ease: 'power2.out' });
      },
    });
  }

  // ---------- Órbita de jugos: flechas, arrastre o sola ----------
  const stage = $('.hero-stage');
  const carousel = $('#carousel');
  const cards = $$('.bottle-card');
  const state = { rot: 0 }; // giro por flechas, arrastre o automático
  const spin = { rot: 0 }; // giro extra que da el scroll al bajar por el inicio
  const total = () => state.rot + spin.rot;
  const render = () => place(total());
  let spinTween = null;
  const idxOf = (rot) => ((Math.round(-rot / 120) % 3) + 3) % 3;
  function place(rot) {
    const R = carousel.offsetWidth * (innerWidth < 720 ? 0.3 : 0.27);
    cards.forEach((c, i) => {
      const a = ((i * 120 + rot) * Math.PI) / 180;
      const depth = (Math.cos(a) + 1) / 2; // 1 = al frente
      c.style.transform = `translate3d(${(Math.sin(a) * R).toFixed(1)}px, ${((1 - depth) * -30).toFixed(1)}px, ${((Math.cos(a) - 1) * R).toFixed(1)}px) rotateY(${(Math.sin(a) * -28).toFixed(1)}deg)`;
      c.style.opacity = (0.45 + depth * 0.55).toFixed(3);
      c.style.zIndex = String(Math.round(depth * 10));
      const front = depth > 0.9;
      c.classList.toggle('is-front', front);
      c.tabIndex = front ? 0 : -1;
    });
  }
  function goTo(i) {
    const cur = idxOf(total());
    let delta = (((i - cur) % 3) + 3) % 3;
    if (delta === 2) delta = -1;
    const target = Math.round(total() / 120) * 120 - delta * 120; // giro total, alineado a una botella
    setJuice(ORDER[idxOf(target)]);
    spinTween?.kill();
    if (!motion) { state.rot = target - spin.rot; render(); return; }
    spinTween = G.to(state, { rot: target - spin.rot, duration: 1.15, ease: 'expo.inOut', onUpdate: render });
  }
  const step = (d) => goTo(idxOf(total()) + d);
  place(0);
  setJuice('verde');
  if (motion) {
    G.from(carousel, { y: 140, opacity: 0, rotationX: -20, duration: 1.6, ease: 'expo.out', delay: 0.1 });
    const hero = $('.hero');
    // Al bajar por el inicio las botellas giran con el scroll y se acercan (sin fijar nada: el scroll sigue libre)
    G.to(spin, {
      rot: -240, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.7 },
      onUpdate: () => {
        render();
        const id = ORDER[idxOf(total())];
        if (!current && document.body.dataset.recipe !== id) setJuice(id);
      },
    });
    G.to(carousel, { yPercent: 14, scale: 1.08, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    // El menú solo vive en el inicio: se desvanece al bajar (vuelve si se navega con el teclado)
    const top = $('.top');
    G.to(top, {
      opacity: 0, y: -28, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: '30% top', scrub: true, onUpdate: (s) => top.classList.toggle('is-gone', s.progress > 0.9) },
    });
    // Las botellas se inclinan hacia el puntero: profundidad real al mover el mouse
    if (finePointer) {
      const ring = $('#ring');
      const tx = G.quickTo(ring, 'rotationY', { duration: 0.9, ease: 'power3.out' });
      const ty = G.quickTo(ring, 'rotationX', { duration: 0.9, ease: 'power3.out' });
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        tx(((e.clientX - r.left) / r.width - 0.5) * 14);
        ty(((e.clientY - r.top) / r.height - 0.5) * -8);
      });
      stage.addEventListener('pointerleave', () => { tx(0); ty(0); });
    }
  }

  $('#orbit-prev').addEventListener('click', () => step(-1));
  $('#orbit-next').addEventListener('click', () => step(1));
  carousel.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
    setTimeout(() => cards[idxOf(total())]?.focus({ preventScroll: true }), 0);
  });

  // Arrastrar de lado a lado (el scroll vertical sigue siendo del navegador: touch-action: pan-y)
  let drag = null;
  let suppressClick = false;
  carousel.addEventListener('pointerdown', (e) => { if (e.button === 0) drag = { x: e.clientX, rot: state.rot, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 8) return;
    drag.moved = true;
    spinTween?.kill();
    state.rot = drag.rot + dx * 0.45;
    render();
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.moved) { suppressClick = true; goTo(idxOf(total())); setTimeout(() => { suppressClick = false; }, 0); }
    drag = null;
  };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);

  cards.forEach((c, i) => c.addEventListener('click', () => {
    if (suppressClick) return;
    if (c.classList.contains('is-front')) openJuice(c.dataset.juice, c);
    else goTo(i);
  }));

  // Gira sola mientras nadie la toca y se ve en pantalla
  let paused = false;
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  stage.addEventListener('pointerenter', () => { paused = true; });
  stage.addEventListener('pointerleave', () => { paused = false; });
  stage.addEventListener('focusin', () => { paused = true; });
  stage.addEventListener('focusout', () => { paused = false; });
  if (motion) setInterval(() => { if (!paused && visible && !current && !document.hidden && !drag) step(1); }, 5200);
  addEventListener('resize', () => render());

  // ---------- Agua con luz (WebGL) para el fondo del jugo por dentro ----------
  const water = (() => {
    const off = { start() {}, stop() {} };
    const cv = $('#compo-water');
    const gl = !reduce && cv.getContext('webgl', { antialias: false });
    if (!gl) return off;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 c1;uniform vec3 c2;
void main(){
  vec2 uv=gl_FragCoord.xy/r;
  vec2 p=mod(gl_FragCoord.xy/r.y*5.0,6.28318)-250.0;
  vec2 i=p;float c=1.0;
  for(int n=0;n<4;n++){
    float tt=t*(1.0-(3.5/float(n+1)));
    i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
    c+=1.0/length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005)));
  }
  c/=4.0;c=1.17-pow(c,1.4);
  float v=pow(abs(c),8.0);
  vec3 base=mix(c2,c1,smoothstep(0.0,1.0,uv.y));
  gl_FragColor=vec4(base+vec3(v)*0.42,1.0);
}`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return off;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = { r: gl.getUniformLocation(prog, 'r'), t: gl.getUniformLocation(prog, 't'), c1: gl.getUniformLocation(prog, 'c1'), c2: gl.getUniformLocation(prog, 'c2') };
    const COLORS = {
      verde: [[0.49, 0.8, 0.45], [0.05, 0.42, 0.23]],
      rojo: [[0.93, 0.42, 0.57], [0.43, 0.04, 0.18]],
      blanco: [[1, 0.99, 0.96], [0.78, 0.75, 0.67]],
    };
    let on = false;
    const t0 = performance.now();
    function frame(now) {
      if (!on) return;
      const w = Math.round(cv.clientWidth * 0.5), h = Math.round(cv.clientHeight * 0.5); // media resolución: suave y liviano
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(U.r, w, h);
      gl.uniform1f(U.t, (now - t0) / 2200);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      requestAnimationFrame(frame);
    }
    return {
      start(id) { gl.uniform3fv(U.c1, COLORS[id][0]); gl.uniform3fv(U.c2, COLORS[id][1]); if (!on) { on = true; requestAnimationFrame(frame); } },
      stop() { on = false; },
    };
  })();

  // ---------- Un jugo por dentro: la botella se desarma en sus ingredientes ----------
  const compo = $('#compo');
  document.body.append(compo); // fuera del hero: su stacking context dejaba el menú encima
  const scene = $('#compo-scene');
  const bottle = $('#compo-bottle');
  const list = $('#ings');
  let tl = null;
  let idle = [];
  let lastFocus = null;
  let openedFrom = null; // la tarjeta de la órbita a la que vuelve la botella al cerrar
  let closing = false;

  // Ingredientes en una columna vertical en zigzag que llena el alto de la escena:
  // al alternar de lado pueden ser grandes y montarse un poco sin chocar.
  function layout() {
    const W = scene.clientWidth, H = scene.clientHeight;
    const items = $$('li', list);
    const n = items.length;
    const pad = H * 0.05;
    const s = Math.round(Math.max(64, Math.min(260, W / 2.1, (H - 2 * pad) / (0.62 * (n - 1) + 1))));
    const step = n > 1 ? Math.min(s * 1.05, (H - 2 * pad - s) / (n - 1)) : 0;
    const top0 = (H - (s + step * (n - 1))) / 2;
    const off = s * 0.42;
    list.style.setProperty('--s', `${s}px`);
    items.forEach((li, i) => {
      const left = W / 2 + (i % 2 ? off : -off) - s / 2;
      li.style.left = `${left}px`;
      li.style.top = `${top0 + i * step}px`;
      // La ficha va al lado con más espacio; si no cabe a ningún lado, encima y centrada en la escena
      const roomL = left, roomR = W - left - s;
      const side = roomR >= roomL ? 'r' : 'l';
      const room = Math.max(roomL, roomR) - 14;
      let tw, tl;
      if (room >= 170) {
        tw = Math.min(272, room);
        tl = side === 'r' ? s + 10 : -(tw + 10);
      } else {
        tw = Math.min(272, W - 24);
        tl = (W - tw) / 2 - left;
      }
      li.classList.toggle('tip-top', room < 170);
      li.style.setProperty('--tw', `${tw}px`);
      li.style.setProperty('--tl', `${tl}px`);
    });
  }

  function build(id) {
    const t = T().juices[id];
    compo.dataset.juice = id;
    const title = $('#compo-title');
    title.setAttribute('aria-label', t.name);
    title.replaceChildren(...[...t.name].map((ch) => Object.assign(document.createElement('span'), { className: 'ch', textContent: ch === ' ' ? ' ' : ch })));
    $$('.ch', title).forEach((s) => s.setAttribute('aria-hidden', 'true'));
    $('#compo-desc').textContent = t.desc;
    // "Qué te aporta: …" → la parte antes de los dos puntos va en negrita
    $('#compo-why').replaceChildren(...t.why.map((p) => {
      const k = p.indexOf(':');
      const el = document.createElement('p');
      el.append(Object.assign(document.createElement('b'), { textContent: p.slice(0, k + 1) }), p.slice(k + 1));
      return el;
    }));
    bottle.src = `/img/botella-${id}.webp`;
    list.replaceChildren(...JUICES[id].map((img, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ing';
      b.setAttribute('aria-expanded', 'false');
      // nombres de archivo fijos de este archivo, nunca datos del usuario
      b.innerHTML = `<img src="/img/ing/${img}.webp" alt="" width="200" height="200"><span class="ing-tip glass" role="tooltip"><b></b><small></small></span>`;
      b.querySelector('b').textContent = t.layers[i][0];
      b.querySelector('small').textContent = t.layers[i][1];
      li.append(b);
      return li;
    }));
    layout();
  }

  // Tocar un ingrediente (móvil) abre su ficha; tocar otro la cambia
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.ing');
    if (!b) return;
    const open = b.getAttribute('aria-expanded') !== 'true';
    $$('.ing', list).forEach((x) => x.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', String(open));
  });

  function openJuice(id, from) {
    current = id;
    openedFrom = from;
    lastFocus = document.activeElement;
    compo.hidden = false;
    build(id);
    setJuice(id);
    root.classList.add('locked');
    water.start(id);
    $('#compo-close').focus({ preventScroll: true });
    if (!motion) { bottle.hidden = true; return; }

    const src = from.querySelector('img').getBoundingClientRect();
    const dst = bottle.getBoundingClientRect();
    const dx = src.left + src.width / 2 - (dst.left + dst.width / 2);
    const dy = src.top + src.height / 2 - (dst.top + dst.height / 2);
    const k = src.height / (dst.height || 1);
    const cx = src.left + src.width / 2, cy = src.top + src.height / 2;
    const R = Math.hypot(innerWidth, innerHeight);
    const lis = $$('li', list);
    // Cada ingrediente sale del centro de la botella hacia su lugar en la fila
    const sc = scene.getBoundingClientRect();
    const origin = lis.map((li) => { const r = li.getBoundingClientRect(); return { x: sc.left + sc.width / 2 - (r.left + r.width / 2), y: sc.top + sc.height / 2 - (r.top + r.height / 2) }; });

    tl?.kill();
    idle.forEach((x) => x.kill());
    tl = G.timeline({ defaults: { ease: 'expo.out' }, onComplete: startIdle })
      .fromTo('.compo-bg', { clipPath: `circle(0px at ${cx}px ${cy}px)` }, { clipPath: `circle(${R}px at ${cx}px ${cy}px)`, duration: 1.3, ease: 'expo.inOut' }, 0)
      .fromTo(bottle, { x: dx, y: dy, scale: k, opacity: 1, rotation: 0, filter: 'blur(0px)' }, { x: 0, y: 0, scale: 1, duration: 1.3, ease: 'expo.inOut' }, 0)
      .fromTo('.compo-info', { opacity: 0, y: 40, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1 }, 0.6)
      .fromTo('#compo-title .ch', { yPercent: 110, rotationX: -90, opacity: 0, filter: 'blur(8px)' }, { yPercent: 0, rotationX: 0, opacity: 1, filter: 'blur(0px)', duration: 1.1, stagger: 0.06 }, 0.8)
      .fromTo('.compo-close', { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.5 }, 0.7)
      // la vista previa: la botella flota y se deja ver un momento
      .to(bottle, { y: -16, rotation: -2.5, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.3)
      // luego tiembla, se aprieta y se abre en sus ingredientes
      .to(bottle, { rotation: 3.5, duration: 0.09, yoyo: true, repeat: 5, ease: 'sine.inOut' }, 3.5)
      .to(bottle, { scaleY: 0.88, scaleX: 1.08, duration: 0.22, ease: 'power2.in' }, 4.05)
      .to(bottle, { scale: 1.4, opacity: 0, filter: 'blur(16px)', duration: 0.6, ease: 'power2.out' }, 4.27)
      .fromTo('.splash', { scale: 0, opacity: 1 }, { scale: 16, opacity: 0, duration: 1.2 }, 4.27)
      .fromTo(lis, {
        x: (i) => origin[i].x, y: (i) => origin[i].y, scale: 0.15, opacity: 0, rotation: () => rand(-120, 120),
      }, { x: 0, y: 0, scale: 1, opacity: 1, rotation: 0, duration: 1.3, stagger: 0.07 }, 4.3);
  }

  function startIdle() {
    idle = $$('.ing img', list).map((img) => G.to(img, { y: rand(-8, -4), duration: rand(2.2, 3.2), ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  }

  function closeJuice(then) {
    if (!current) return;
    const done = () => {
      compo.hidden = true;
      bottle.hidden = false;
      current = null;
      water.stop();
      root.classList.remove('locked');
      lastFocus?.focus({ preventScroll: true });
      then?.();
    };
    idle.forEach((x) => x.kill());
    if (!tl || !motion || closing) { if (!closing) done(); return; }
    closing = true;
    tl.kill();
    // Cierre suave: los ingredientes vuelven al centro, la botella se rearma
    // y regresa a su lugar en la órbita mientras el agua se recoge hacia ella.
    const src = openedFrom.querySelector('img').getBoundingClientRect();
    // Centro de la botella en su sitio (sin el desplazamiento que tenga ahora)
    const r = bottle.getBoundingClientRect();
    const bx = r.left + r.width / 2 - G.getProperty(bottle, 'x'), by = r.top + r.height / 2 - G.getProperty(bottle, 'y');
    const dx = src.left + src.width / 2 - bx;
    const dy = src.top + src.height / 2 - by;
    const k = src.height / (bottle.offsetHeight || 1);
    const cx = src.left + src.width / 2, cy = src.top + src.height / 2;
    const sc = scene.getBoundingClientRect();
    const lis = $$('li', list);
    const toCenter = lis.map((li) => { const r = li.getBoundingClientRect(); return { x: sc.left + sc.width / 2 - (r.left + r.width / 2), y: sc.top + sc.height / 2 - (r.top + r.height / 2) }; });
    G.timeline({ onComplete: () => {
      G.set([compo, bottle, '.compo-info', '.compo-close', ...lis], { clearProps: 'all' });
      closing = false;
      done();
    } })
      .to('.ing img', { y: 0, duration: 0.3, ease: 'sine.out' }, 0)
      .to(lis, { x: (i) => toCenter[i].x, y: (i) => toCenter[i].y, scale: 0.3, opacity: 0, rotation: () => rand(-40, 40), filter: 'blur(6px)', duration: 0.6, ease: 'power2.in', stagger: { each: 0.04, from: 'end' } }, 0)
      .to(['.compo-info', '.compo-close'], { opacity: 0, y: 16, filter: 'blur(8px)', duration: 0.5, ease: 'power2.in' }, 0)
      .to(bottle, { opacity: 1, scaleX: 1, scaleY: 1, rotation: 0, filter: 'blur(0px)', duration: 0.65, ease: 'power3.out' }, 0.25)
      .to(bottle, { x: dx, y: dy, scale: k, duration: 0.95, ease: 'expo.inOut' }, 0.7)
      .to('.compo-bg', { clipPath: `circle(${Math.max(src.width, src.height) * 0.75}px at ${cx}px ${cy}px)`, duration: 0.95, ease: 'expo.inOut' }, 0.7)
      .to(compo, { opacity: 0, duration: 0.35, ease: 'power1.out' }, 1.45);
  }

  $('#compo-close').addEventListener('click', () => closeJuice());
  $('#compo-cta').addEventListener('click', (e) => {
    e.preventDefault();
    closeJuice(() => $('#quiz').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));
  });
  compo.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeJuice();
    if (e.key === 'Tab') { // foco atrapado dentro del diálogo
      const f = $$('button, a[href]', compo);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  addEventListener('resize', () => { if (current) layout(); });
  document.addEventListener('langchange', () => { setJuice(document.body.dataset.recipe || 'verde'); if (current) build(current); });

  // ---------- Cursor: gota de vidrio con hoja ----------
  if (finePointer && motion) {
    root.classList.add('has-cursor');
    const cur = $('#cursor');
    const label = $('.cursor-label', cur);
    const dot = $('.cursor-dot', cur);
    const ring = $('.cursor-ring', cur);
    const qx = G.quickTo(dot, 'x', { duration: 0.08 }), qy = G.quickTo(dot, 'y', { duration: 0.08 });
    const rx = G.quickTo(ring, 'x', { duration: 0.45, ease: 'power3.out' }), ry = G.quickTo(ring, 'y', { duration: 0.45, ease: 'power3.out' });
    G.set(cur, { opacity: 0 }); // oculto hasta el primer movimiento: si no, aparece en la esquina
    let seen = false;
    addEventListener('pointermove', (e) => {
      if (!seen) { seen = true; G.set([dot, ring], { x: e.clientX, y: e.clientY }); G.to(cur, { opacity: 1, duration: 0.3 }); }
      qx(e.clientX); qy(e.clientY); rx(e.clientX); ry(e.clientY);
    }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      const text = t.closest?.('input, textarea, select');
      const card = t.closest?.('.bottle-card');
      const link = t.closest?.('a, button, label, summary');
      cur.classList.toggle('is-text', !!text);
      cur.classList.toggle('is-link', !!link && !card);
      cur.classList.toggle('has-label', !!card);
      label.textContent = card ? (card.classList.contains('is-front') ? T().cursorOpen : T().cursorTurn) : '';
    });
    addEventListener('pointerdown', (e) => {
      cur.classList.add('is-down');
      for (let i = 0; i < 3; i++) dropLeaf(e.clientX - 10 + rand(-14, 14), e.clientY - 20, true);
    });
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.documentElement.addEventListener('pointerleave', () => G.to(cur, { opacity: 0, duration: 0.2 }));
    document.documentElement.addEventListener('pointerenter', () => G.to(cur, { opacity: 1, duration: 0.2 }));
  }
})();
