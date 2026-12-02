// Compartido por todas las páginas: idioma, datos editables, WhatsApp y año.
(() => {
  const cfg = window.JDTOX || {};
  const qsLang = new URLSearchParams(location.search).get('lang');
  let lang = qsLang || localStorage.getItem('jdtox-lang') || (navigator.language || '').slice(0, 2);
  lang = lang === 'en' ? 'en' : 'es';

  window.jd = {
    get lang() { return lang; },
    t: (k) => window.I18N?.dyn?.[lang]?.[k],
    api: fetch('/api/config').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    waLink: (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`,
  };

  function applyLang() {
    document.documentElement.lang = lang;
    const en = window.I18N?.en || {};
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.dataset.es ??= el.innerHTML;
      const v = lang === 'en' ? en[el.dataset.i18n] : null;
      el.innerHTML = v ?? el.dataset.es; // textos propios del sitio, no del usuario
    });
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      el.dataset.esPh ??= el.placeholder;
      el.placeholder = (lang === 'en' && en[el.dataset.i18nPh]) || el.dataset.esPh;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.dataset.esAria ??= el.getAttribute('aria-label');
      el.setAttribute('aria-label', (lang === 'en' && en[el.dataset.i18nAria]) || el.dataset.esAria);
    });
    document.querySelectorAll('[data-i18n-alt]').forEach((el) => {
      el.dataset.esAlt ??= el.alt;
      el.alt = (lang === 'en' && en[el.dataset.i18nAlt]) || el.dataset.esAlt;
    });
    document.querySelectorAll('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setLang === lang)));
    document.dispatchEvent(new CustomEvent('langchange'));
  }

  document.querySelectorAll('[data-set-lang]').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.setLang;
    localStorage.setItem('jdtox-lang', lang);
    applyLang();
  }));

  // Datos editables de site-config.js
  document.querySelectorAll('[data-cfg]').forEach((el) => { el.textContent = cfg[el.dataset.cfg] ?? ''; });
  document.querySelectorAll('[data-cfg-href]').forEach((el) => {
    const k = el.dataset.cfgHref;
    const url = k === 'mailto' ? `mailto:${cfg.contactEmail}` : cfg[k];
    if (url) el.href = url; else el.hidden = true;
  });
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // WhatsApp: el número viene de variables de entorno vía /api/config
  jd.api.then((c) => {
    const links = document.querySelectorAll('[data-wa-link]');
    if (!c?.whatsapp) { links.forEach((a) => { if (a.classList.contains('wa-float')) a.hidden = true; else a.href = `mailto:${cfg.contactEmail}`; }); return; }
    const set = () => links.forEach((a) => { a.href = jd.waLink(c.whatsapp, jd.t('waHello') || 'Hola JDTox'); a.hidden = false; });
    set();
    document.addEventListener('langchange', set);
  });

  // Menú: abierto siempre en pantallas anchas; en móvil se cierra al elegir una sección
  const wide = matchMedia('(min-width: 68rem)');
  const menu = document.querySelector('.menu');
  const syncMenu = () => { if (menu) menu.open = wide.matches; };
  wide.addEventListener('change', syncMenu);
  syncMenu();
  document.querySelectorAll('.menu a').forEach((a) => a.addEventListener('click', () => { if (!wide.matches) menu.open = false; }));

  applyLang();
})();
