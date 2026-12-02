// Página principal: recetas, quiz, selector de plan, ficha y pago.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = () => window.I18N.dyn[jd.lang];
  const cfg = window.JDTOX || {};
  const order = $('#order');
  const quiz = $('#quiz-form');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  let config = null;
  let panel = 1;
  let qStep = 1;
  const REC = { energia: 15, orden: 15, cocina: 7, habitos: 30, probar: 7 };

  // ---------- Campos sincronizados entre quiz y ficha (data-field) ----------
  const fieldEls = (f) => $$(`[data-field="${f}"]`);
  function val(f) {
    const els = fieldEls(f);
    if (els[0]?.type === 'radio') return els.find((e) => e.checked)?.value || '';
    return els[0]?.value.trim() ?? '';
  }
  function onField(e) {
    const el = e.target;
    const f = el.dataset?.field;
    if (!f) return;
    if (el.type === 'radio') { if (el.checked) fieldEls(f).forEach((o) => { o.checked = o.value === el.value; }); }
    else fieldEls(f).forEach((o) => { if (o !== el) o.value = el.value; });
    refresh();
  }
  document.addEventListener('input', onField);
  document.addEventListener('change', (e) => { if (e.target.name === 'plan') refresh(); else onField(e); });

  // Muestra/oculta bloques según unidades o modalidad; los ocultos no se validan.
  function refresh() {
    const state = { units: val('units') || 'metric', mode: val('mode') || 'B' };
    $$('[data-when]').forEach((w) => {
      const [k, v] = w.dataset.when.split(':');
      const on = state[k] === v;
      w.hidden = !on;
      $$('input, textarea', w).forEach((i) => { i.disabled = !on; });
    });
    const imp = state.units === 'imperial';
    $$('[data-unit="w"]').forEach((u) => { u.textContent = imp ? '(lb)' : '(kg)'; });
    $$('[data-unit="l"]').forEach((u) => { u.textContent = imp ? '(in)' : '(cm)'; });
    updateSummary();
  }

  // ---------- Resumen y precio en vivo ----------
  let shown = 0;
  function tween(to) {
    const out = $('#sum-price');
    const from = shown;
    shown = to;
    if (reduce || !from) { out.textContent = to; return; }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 480);
      out.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function updateSummary() {
    const plan = order.elements.plan.value;
    const mode = val('mode') || 'B';
    const t = T();
    $('#sum-days').textContent = plan;
    $('#sum-mode').textContent = mode === 'A' ? t.modeA : t.modeB;
    const incl = [...t.incl.all, ...t.incl[mode], ...(plan === '30' ? t.incl[30] : [])];
    $('#sum-incl').replaceChildren(...incl.map((x) => Object.assign(document.createElement('li'), { textContent: x })));
    if (!config) { $('#sum-price').textContent = '—'; $('.pay-amt').textContent = ''; return; }
    const price = config.plans[plan].price;
    const prev = shown;
    tween(price);
    if (prev && prev !== price && !reduce) {
      const s = $('.summary');
      s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
    }
    $('#sum-day').textContent = t.perDay((price / Number(plan)).toLocaleString(jd.lang, { maximumFractionDigits: 2 }));
    $('.pay-amt').textContent = `US$${price}`;
  }

  // ---------- La ficha se guarda en la pestaña (sessionStorage) para no escribir nada dos veces ----------
  const KEY = 'jdtox-ficha';
  const saveForm = () => {
    const data = {};
    $$('#order [name]:not([type=checkbox]), [data-field]').forEach((el) => {
      const k = el.dataset.field || el.name;
      if (el.type === 'radio') { if (el.checked) data[k] = el.value; } else if (el.value) data[k] = el.value;
    });
    if (quiz.elements.goal.value) data.goal = quiz.elements.goal.value;
    try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch { /* modo privado: no pasa nada */ }
  };
  function restoreForm() {
    let data;
    try { data = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return; }
    for (const [k, v] of Object.entries(data)) {
      const els = [...fieldEls(k), ...$$(`#order [name="${CSS.escape(k)}"], #quiz-form [name="${CSS.escape(k)}"]`)];
      els.forEach((el) => { if (el.type === 'radio') el.checked = el.value === v; else el.value = v; });
    }
  }
  document.addEventListener('input', saveForm);
  document.addEventListener('change', saveForm);

  // Si el quiz ya trae estatura, peso y medidas, la ficha las muestra resumidas en vez de pedirlas otra vez.
  function updatePrefill(force) {
    const box = $('#body-fields');
    const inputs = $$('input:not(:disabled)', box).filter((i) => i.type !== 'radio');
    const complete = inputs.every((i) => !i.required || (i.value && i.checkValidity()));
    const show = complete && !force && box.dataset.editing !== '1';
    if (show) {
      const imp = val('units') === 'imperial';
      const h = imp ? `${val('heightFt')}′${val('heightIn') || 0}″` : `${val('heightCm')} cm`;
      const w = `${val('weight')} ${imp ? 'lb' : 'kg'}`;
      const l = imp ? 'in' : 'cm';
      $('#prefill-text').textContent = `${h} · ${w} · ${T().waist} ${val('waist')} ${l}${val('hip') ? ` · ${T().hip} ${val('hip')} ${l}` : ''}`;
    }
    $('#prefill').hidden = !show;
    box.hidden = show;
  }
  $('#prefill-edit').addEventListener('click', () => {
    $('#body-fields').dataset.editing = '1';
    updatePrefill(true);
    $('#body-fields input:not(:disabled)')?.focus();
  });

  // ---------- Quiz ----------
  function showQ(n) {
    qStep = n;
    $$('.q-step', quiz).forEach((f) => { f.hidden = Number(f.dataset.step) !== n; });
    $('#q-result').hidden = n !== 5;
    $('#q-back').hidden = n === 1;
    $('#q-num').textContent = Math.min(n, 4);
    quiz.style.setProperty('--p', (n - 1) / 4);
    $('#q-next').textContent = n === 5 ? T().useRec : n === 4 ? T().seeRec : T().next;
  }
  function showResult() {
    const goal = quiz.elements.goal.value;
    $('#q-rec-days').textContent = REC[goal];
    $('#q-rec-why').textContent = T().why[goal];
  }
  quiz.addEventListener('submit', (e) => {
    e.preventDefault();
    if (qStep === 5) {
      // El plan recomendado y todo lo respondido pasan directo a "Tus datos"
      const days = String(REC[quiz.elements.goal.value]);
      order.elements.plan.forEach((r) => { r.checked = r.value === days; });
      refresh();
      saveForm();
      showPanel(2);
      $('#plans-title').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      $('[data-panel="2"] input[name="name"]').focus({ preventScroll: true });
      return;
    }
    const fs = $(`.q-step[data-step="${qStep}"]`, quiz);
    const bad = $$('input:not(:disabled)', fs).find((i) => !i.checkValidity());
    if (bad) { bad.reportValidity(); return; }
    showQ(qStep + 1);
    if (qStep === 5) { showResult(); $('#q-result').focus(); }
    else $('input:not(:disabled)', $(`.q-step[data-step="${qStep}"]`, quiz))?.focus();
  });
  $('#q-back').addEventListener('click', () => showQ(Math.max(1, qStep - 1)));

  // ---------- Inscripción por pasos ----------
  function showPanel(n) {
    panel = n;
    $$('.co-panel').forEach((p) => { p.hidden = Number(p.dataset.panel) !== n; });
    $$('.stepper li').forEach((li) => {
      const g = Number(li.dataset.goto);
      if (g === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.classList.toggle('done', g < n);
    });
    $('.checkout').dataset.panel = n;
    if (n === 2) updatePrefill();
  }

  const zips = () => config?.deliveryZips || [];
  const inZone = (zip) => zips().some((p) => zip.toUpperCase().startsWith(p));

  function zoneMessage(key) {
    const box = $('#zone-msg');
    const t = T();
    const p = document.createElement('p');
    p.textContent = t[key];
    const sw = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost', textContent: t.switchB });
    sw.addEventListener('click', () => {
      fieldEls('mode').forEach((o) => { o.checked = o.value === 'B'; });
      box.hidden = true;
      refresh();
    });
    const actions = [sw];
    if (config?.whatsapp) {
      const plan = order.elements.plan.value;
      const a = Object.assign(document.createElement('a'), {
        className: 'link', target: '_blank', rel: 'noopener', textContent: t.askWa,
        href: jd.waLink(config.whatsapp, `${t.waPlan(plan, t.modeA, config.plans[plan].price)} ZIP: ${order.elements.zip.value}`),
      });
      actions.push(a);
    }
    box.replaceChildren(p, ...actions);
    box.hidden = false;
  }

  function validatePanel(n) {
    if (n !== 2) return true;
    const bad = $$('input:not(:disabled), textarea:not(:disabled)', $('[data-panel="2"]')).find((i) => !i.checkValidity());
    if (bad) { bad.reportValidity(); return false; }
    $('#zone-msg').hidden = true;
    if (val('mode') === 'A') {
      if (!zips().length) { zoneMessage('zoneNone'); return false; }
      if (!inZone(order.elements.zip.value.trim())) { zoneMessage('zoneOut'); return false; }
    }
    return true;
  }

  function metrics() {
    const imp = val('units') === 'imperial';
    const n = (k) => (val(k) === '' ? '' : Number(val(k)));
    const r1 = (x) => Math.round(x * 10) / 10;
    const len = (x) => (x === '' ? '' : imp ? r1(x * 2.54) : x);
    return {
      heightCm: imp ? r1((n('heightFt') * 12 + (n('heightIn') || 0)) * 2.54) : n('heightCm'),
      weightKg: imp ? r1(n('weight') * 0.45359237) : n('weight'),
      waistCm: len(n('waist')),
      hipCm: len(n('hip')),
    };
  }

  const f = (k) => order.elements[k]?.value.trim() ?? '';

  function buildReview() {
    const t = T();
    const r = t.review;
    const m = metrics();
    const plan = order.elements.plan.value;
    const mode = val('mode');
    const rows = [
      [r.plan, `${plan} ${t.days}`],
      [r.mode, mode === 'A' ? t.modeA : t.modeB],
      [r.price, config ? `US$${config.plans[plan].price}` : '—'],
      [r.name, f('name')], [r.email, f('email')], [r.phone, f('phone')],
      [r.place, [f('country'), mode === 'A' ? f('city') : '', mode === 'A' ? f('zip') : ''].filter(Boolean).join(', ')],
      [r.body, `${m.heightCm} cm · ${m.weightKg} kg`],
      [r.measures, `${m.waistCm} cm${m.hipCm !== '' ? ` / ${m.hipCm} cm` : ''}`],
      [r.allergies, f('allergies') || r.none],
      [r.schedule, `${f('schedule')} (${tz})`],
    ];
    $('#review').replaceChildren(...rows.flatMap(([k, v]) => [
      Object.assign(document.createElement('dt'), { textContent: k }),
      Object.assign(document.createElement('dd'), { textContent: v }),
    ]));
  }

  order.addEventListener('click', (e) => {
    const b = e.target.closest('[data-next]');
    if (!b) return;
    const n = Number(b.dataset.next);
    if (n > panel && !validatePanel(panel)) return;
    if (n === 3) buildReview();
    showPanel(n);
    $('#plans-title').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    $(`[data-panel="${n}"] input:not(:disabled), [data-panel="${n}"] h3`)?.focus({ preventScroll: true });
  });

  function payError(key) {
    const box = $('#pay-error');
    const t = T();
    box.replaceChildren(Object.assign(document.createElement('span'), { textContent: t.errors[key] || t.errors.default }));
    if (config?.whatsapp && key !== 'invalid') {
      const plan = order.elements.plan.value;
      box.append(' ', Object.assign(document.createElement('a'), {
        target: '_blank', rel: 'noopener', textContent: 'WhatsApp',
        href: jd.waLink(config.whatsapp, t.waPlan(plan, val('mode') === 'A' ? t.modeA : t.modeB, config.plans[plan].price)),
      }));
    }
    box.hidden = false;
  }

  order.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (panel !== 3) return;
    for (const k of ['acceptTerms', 'adult']) {
      if (!order.elements[k].checked) { order.elements[k].reportValidity(); return; }
    }
    const btn = $('#pay-btn');
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = T().paying;
    $('#pay-error').hidden = true;
    const payload = {
      plan: order.elements.plan.value, mode: val('mode'),
      name: f('name'), email: f('email'), phone: f('phone'), country: f('country'),
      city: val('mode') === 'A' ? f('city') : '', zip: val('mode') === 'A' ? f('zip') : '',
      ...metrics(), goal: quiz.elements.goal.value || '', allergies: f('allergies'), schedule: f('schedule'),
      timezone: tz, lang: jd.lang, acceptTerms: true, adult: true,
    };
    try {
      const res = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) { location.href = data.url; return; }
      payError(data.error);
    } catch {
      payError('network');
    }
    btn.disabled = false;
    btn.innerHTML = label;
  });

  // ---------- Profesionales, reseñas y fotos (de site-config.js) ----------
  function renderPeople() {
    $('#pros-list').replaceChildren(...(cfg.professionals || []).map((p) => {
      const li = document.createElement('li');
      // Sin foto no se muestra ningún espacio vacío
      if (p.photo) {
        const fig = Object.assign(document.createElement('figure'), { className: 'photo photo-pro has-img' });
        fig.append(Object.assign(document.createElement('img'), { src: p.photo, alt: p.name, loading: 'lazy', width: 400, height: 500 }));
        li.append(fig);
      }
      const name = Object.assign(document.createElement('p'), { className: 'pro-name', textContent: p.name });
      const role = Object.assign(document.createElement('p'), { className: 'pro-role', textContent: p.role?.[jd.lang] || '' });
      const cred = Object.assign(document.createElement('p'), { className: 'pro-cred', textContent: p.credential });
      li.append(name, role, cred);
      return li;
    }));

    const reviews = cfg.reviews || [];
    $('#reviews').replaceChildren(...(reviews.length ? reviews.map((r) => {
      const li = document.createElement('li');
      const q = Object.assign(document.createElement('blockquote'), { textContent: r.text });
      const c = document.createElement('p');
      c.className = 'rev-who';
      c.append(r.url ? Object.assign(document.createElement('a'), { href: r.url, target: '_blank', rel: 'noopener', textContent: r.name }) : r.name, r.date ? `, ${r.date}` : '');
      li.append(q, c);
      return li;
    }) : [Object.assign(document.createElement('li'), { className: 'rev-empty', textContent: T().emptyReviews })]));
  }
  $('#fb-reviews').href = cfg.facebookReviewsUrl || cfg.facebookUrl || '#';
  $$('[data-photo]').forEach((fig) => {
    const src = cfg.photos?.[fig.dataset.photo];
    if (!src) return;
    fig.prepend(Object.assign(document.createElement('img'), { src, alt: fig.textContent.trim(), loading: 'lazy' }));
    fig.classList.add('has-img');
  });

  // ---------- Programas: compra en un diálogo corto (el objetivo se define después, en la asesoría) ----------
  const buy = $('#buy');
  const buyForm = $('#buy-form');
  let program = null;
  const progName = (id) => $(`[data-program="${id}"] h3`).textContent;
  const progPrice = (id) => config?.programs?.[id] ?? Number($(`[data-price="${id}"]`).textContent);
  function buyError(key) {
    const box = $('#buy-error');
    const t = T();
    box.replaceChildren(Object.assign(document.createElement('span'), { textContent: t.errors[key] || t.errors.default }));
    if (config?.whatsapp && key !== 'invalid') {
      box.append(' ', Object.assign(document.createElement('a'), {
        target: '_blank', rel: 'noopener', textContent: 'WhatsApp',
        href: jd.waLink(config.whatsapp, t.waProgram(progName(program), progPrice(program))),
      }));
    }
    box.hidden = false;
  }
  $$('[data-buy]').forEach((b) => b.addEventListener('click', () => {
    program = b.dataset.buy;
    $('#buy-name').textContent = progName(program);
    $('#buy-price').textContent = progPrice(program);
    $('#buy-error').hidden = true;
    // El diálogo queda por encima del cursor propio: mientras está abierto se usa el cursor normal
    cursorWas = document.documentElement.classList.contains('has-cursor');
    document.documentElement.classList.remove('has-cursor');
    buy.showModal();
  }));
  let cursorWas = false;
  buy.addEventListener('close', () => { if (cursorWas) document.documentElement.classList.add('has-cursor'); });
  $('#buy-close').addEventListener('click', () => buy.close());
  buy.addEventListener('click', (e) => { if (e.target === buy) buy.close(); }); // clic fuera de la tarjeta
  buyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const els = buyForm.elements;
    const bad = ['name', 'email', 'phone', 'country', 'acceptTerms', 'adult'].filter((n) => !els[n].checkValidity());
    ['name', 'email', 'phone', 'country', 'acceptTerms', 'adult'].forEach((n) => els[n].setAttribute('aria-invalid', String(bad.includes(n))));
    if (bad.length) { buyError('invalid'); els[bad[0]].focus(); return; }
    const btn = $('#buy-pay');
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = T().paying;
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          program, lang: jd.lang,
          name: els.name.value, email: els.email.value, phone: els.phone.value, country: els.country.value,
          acceptTerms: els.acceptTerms.checked, adult: els.adult.checked,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) { location.href = data.url; return; }
      buyError(data.error);
    } catch {
      buyError('network');
    }
    btn.disabled = false;
    btn.innerHTML = label;
  });

  // ---------- Arranque ----------
  $('#tz').textContent = tz;
  document.addEventListener('langchange', () => {
    showQ(qStep); if (qStep === 5) showResult();
    updateSummary(); renderPeople(); if (panel === 3) buildReview(); if (panel === 2) updatePrefill();
  });
  restoreForm();
  showQ(1);
  showPanel(1);
  renderPeople();
  refresh();
  jd.api.then((c) => {
    config = c;
    refresh();
    Object.entries(c?.programs || {}).forEach(([id, p]) => { const el = $(`[data-price="${id}"]`); if (el) el.textContent = p; }); // precio real del servidor
  });
})();
