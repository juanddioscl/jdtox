import { PLANS, PROGRAMS, deliveryZips, zipInZone } from './plans.js';

const GOALS = ['energia', 'orden', 'cocina', 'habitos', 'probar'];
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

const str = (v, max) => (typeof v === 'string' ? v.trim().replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max) : '');
const num = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null;
};

// Valida el pedido en el servidor. Nunca confía en precios ni textos del cliente.
export function validateOrder(body, env = process.env) {
  const b = body && typeof body === 'object' ? body : {};
  const errors = [];
  const order = {
    plan: String(b.plan),
    mode: String(b.mode),
    name: str(b.name, 80),
    email: str(b.email, 200).toLowerCase(),
    phone: str(b.phone, 25),
    country: str(b.country, 60),
    city: str(b.city, 60),
    zip: str(b.zip, 12),
    heightCm: num(b.heightCm, 100, 250),
    weightKg: num(b.weightKg, 30, 350),
    waistCm: num(b.waistCm, 40, 250),
    hipCm: b.hipCm === '' || b.hipCm == null ? null : num(b.hipCm, 40, 250),
    goal: GOALS.includes(b.goal) ? b.goal : '',
    allergies: str(b.allergies, 300),
    schedule: str(b.schedule, 200),
    timezone: str(b.timezone, 60),
    lang: b.lang === 'en' ? 'en' : 'es',
  };

  if (!PLANS[order.plan]) errors.push('plan');
  if (order.mode !== 'A' && order.mode !== 'B') errors.push('mode');
  if (order.name.length < 2) errors.push('name');
  if (!EMAIL.test(order.email)) errors.push('email');
  if (!/^\+?[0-9 ()-]{7,24}$/.test(order.phone)) errors.push('phone');
  if (order.country.length < 2) errors.push('country');
  if (order.heightCm === null) errors.push('heightCm');
  if (order.weightKg === null) errors.push('weightKg');
  if (order.waistCm === null) errors.push('waistCm');
  if (b.hipCm !== '' && b.hipCm != null && order.hipCm === null) errors.push('hipCm');
  if (order.schedule.length < 3) errors.push('schedule');
  if (b.acceptTerms !== true) errors.push('acceptTerms');
  if (b.adult !== true) errors.push('adult');

  if (order.mode === 'A') {
    const zips = deliveryZips(env);
    if (zips.length === 0) errors.push('delivery_unconfirmed');
    else if (!zipInZone(order.zip, zips)) errors.push('zip');
  }

  return { ok: errors.length === 0, errors, order };
}

// Compra de un programa: solo datos de contacto. El objetivo se define después, en la asesoría.
export function validateProgram(body) {
  const b = body && typeof body === 'object' ? body : {};
  const errors = [];
  const order = {
    program: String(b.program),
    name: str(b.name, 80),
    email: str(b.email, 200).toLowerCase(),
    phone: str(b.phone, 25),
    country: str(b.country, 60),
    lang: b.lang === 'en' ? 'en' : 'es',
  };
  if (!Object.hasOwn(PROGRAMS, order.program)) errors.push('program');
  if (order.name.length < 2) errors.push('name');
  if (!EMAIL.test(order.email)) errors.push('email');
  if (!/^\+?[0-9 ()-]{7,24}$/.test(order.phone)) errors.push('phone');
  if (order.country.length < 2) errors.push('country');
  if (b.acceptTerms !== true) errors.push('acceptTerms');
  if (b.adult !== true) errors.push('adult');
  return { ok: errors.length === 0, errors, order };
}
