// Prueba el flujo completo del servidor con Stripe, Resend y WhatsApp simulados.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

Object.assign(process.env, {
  SITE_URL: 'https://jdtox.com',
  STRIPE_SECRET_KEY: 'sk_test_x',
  STRIPE_WEBHOOK_SECRET: 'whsec_test',
  RESEND_API_KEY: 're_x', EMAIL_FROM: 'JDTox <hola@jdtox.com>', TEAM_EMAIL: 'equipo@example.com',
  WHATSAPP_TOKEN: 'wa', WHATSAPP_PHONE_NUMBER_ID: '123', WHATSAPP_TEAM_NUMBER: '13050000000',
  DELIVERY_ZIPS: '331, 33139',
  CALENDAR_URL: 'https://cal.example.com/jdtox',
});

const { POST: checkout } = await import('../api/checkout.js');
const { POST: webhook } = await import('../api/webhook.js');
const { validateOrder } = await import('../lib/validate.js');

let calls = [];
beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('stripe.com')) return Response.json({ id: 'cs_test_abc123456789', url: 'https://checkout.stripe.com/c/pay/cs_test_abc' });
    return Response.json({ id: 'ok' });
  };
});

const good = {
  plan: '15', mode: 'B', name: 'Ana Pérez', email: 'ana@example.com', phone: '+57 300 123 4567', country: 'Colombia',
  heightCm: 165, weightKg: 70, waistCm: 80, hipCm: '', goal: 'energia', allergies: 'nueces', schedule: 'martes 6 pm',
  timezone: 'America/Bogota', lang: 'es', acceptTerms: true, adult: true, price: 1,
};
let ip = 0;
const req = (body, headers = {}) => new Request('https://jdtox.com/api/checkout', {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'content-type': 'application/json', origin: 'https://jdtox.com', 'x-forwarded-for': `10.0.0.${++ip}`, ...headers },
});

test('checkout: precio sale del servidor, no del cliente, y avisa al equipo del interesado', async () => {
  const res = await checkout(req(good));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).url, 'https://checkout.stripe.com/c/pay/cs_test_abc');
  const stripeCall = calls.find((c) => c.url.includes('stripe.com'));
  const body = new URLSearchParams(stripeCall.init.body);
  assert.equal(body.get('line_items[0][price_data][unit_amount]'), '38200');
  assert.equal(body.get('line_items[0][price_data][currency]'), 'usd');
  assert.equal(body.get('metadata[schedule]'), 'martes 6 pm');
  assert.equal(body.get('payment_intent_data[receipt_email]'), 'ana@example.com');
  assert.ok(calls.some((c) => c.url.includes('resend.com') && c.init.body.includes('pago pendiente')));
  assert.ok(calls.some((c) => c.url.includes('graph.facebook.com')));
});

test('checkout: sin aceptar términos o sin confirmar edad no se crea el pago', async () => {
  const res = await checkout(req({ ...good, acceptTerms: false, adult: false }));
  assert.equal(res.status, 400);
  assert.deepEqual((await res.json()).fields, ['acceptTerms', 'adult']);
  assert.equal(calls.length, 0);
});

test('checkout: rechaza otro origen', async () => {
  const res = await checkout(req(good, { origin: 'https://evil.example' }));
  assert.equal(res.status, 403);
});

test('checkout: limita intentos repetidos por IP', async () => {
  const statuses = [];
  for (let i = 0; i < 8; i++) statuses.push((await checkout(req(good, { 'x-forwarded-for': '9.9.9.9' }))).status);
  assert.equal(statuses.at(-1), 429);
});

test('modalidad A: exige código postal dentro de la zona', () => {
  assert.deepEqual(validateOrder({ ...good, mode: 'A', zip: '90210' }).errors, ['zip']);
  assert.equal(validateOrder({ ...good, mode: 'A', zip: '33101' }).ok, true);
  assert.deepEqual(validateOrder({ ...good, mode: 'A', zip: '33101' }, { DELIVERY_ZIPS: '' }).errors, ['delivery_unconfirmed']);
});

test('validación: rechaza plan inexistente y medidas absurdas', () => {
  const { errors } = validateOrder({ ...good, plan: '99', heightCm: 20, email: 'no-es-correo' });
  assert.deepEqual(errors, ['plan', 'email', 'heightCm']);
});

function signed(event, secret = 'whsec_test') {
  const payload = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  return new Request('https://jdtox.com/api/webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${t},v1=${sig}` } });
}
const paidEvent = {
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_test_1', payment_status: 'paid', metadata: { ...good, hipCm: '', acceptTerms: undefined } } },
};

test('webhook: pago confirmado avisa al equipo (correo + WhatsApp) y manda correo al cliente', async () => {
  const res = await webhook(signed(paidEvent));
  assert.equal(res.status, 200);
  const emails = calls.filter((c) => c.url.includes('resend.com')).map((c) => JSON.parse(c.init.body));
  assert.equal(emails.length, 2);
  assert.match(emails[0].text, /PAGO CONFIRMADO/);
  assert.deepEqual(emails[1].to, ['ana@example.com']);
  assert.match(emails[1].text, /cal\.example\.com/);
  const wa = calls.find((c) => c.url.includes('graph.facebook.com'));
  assert.match(JSON.parse(wa.init.body).text.body, /Ana Pérez/);
});

test('webhook: pago no completado no activa nada', async () => {
  const res = await webhook(signed({ ...paidEvent, data: { object: { ...paidEvent.data.object, payment_status: 'unpaid' } } }));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 0);
});

test('webhook: firma falsa se rechaza', async () => {
  const res = await webhook(signed(paidEvent, 'otro_secreto'));
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('webhook: si fallan ambos avisos responde 500 para que Stripe reintente', async () => {
  globalThis.fetch = async () => new Response('caído', { status: 500 });
  const res = await webhook(signed(paidEvent));
  assert.equal(res.status, 500);
});

const course = { program: 'exito', name: 'Luis Gómez', email: 'luis@example.com', phone: '+1 305 555 0100', country: 'USA', lang: 'es', acceptTerms: true, adult: true, price: 1 };

test('programa: el precio sale del servidor y no pide medidas', async () => {
  const res = await checkout(req(course));
  assert.equal(res.status, 200);
  const body = new URLSearchParams(calls.find((c) => c.url.includes('stripe.com')).init.body);
  assert.equal(body.get('line_items[0][price_data][unit_amount]'), '65000');
  assert.equal(body.get('metadata[program]'), 'exito');
  assert.ok(calls.some((c) => c.url.includes('resend.com') && c.init.body.includes('Programa Vida Exitosa')));
});

test('programa: rechaza uno inexistente o heredado de Object', async () => {
  for (const program of ['gratis', 'toString', '__proto__']) {
    const res = await checkout(req({ ...course, program }));
    assert.equal(res.status, 400);
  }
});

test('webhook: pago de programa manda el correo del programa al cliente', async () => {
  const ev = { type: 'checkout.session.completed', data: { object: { id: 'cs_test_2', payment_status: 'paid', metadata: { ...course, price: undefined } } } };
  const res = await webhook(signed(ev));
  assert.equal(res.status, 200);
  const emails = calls.filter((c) => c.url.includes('resend.com')).map((c) => JSON.parse(c.init.body));
  assert.match(emails[0].text, /dar acceso al programa/);
  assert.match(emails[1].text, /USD \$650/);
});

test('programa: el curso suelto ya no existe; la mentoría cuesta 180', async () => {
  assert.equal((await checkout(req({ ...course, program: 'curso' }))).status, 400);
  const res = await checkout(req({ ...course, program: 'mentoria' }));
  assert.equal(res.status, 200);
  const body = new URLSearchParams(calls.find((c) => c.url.includes('stripe.com')).init.body);
  assert.equal(body.get('line_items[0][price_data][unit_amount]'), '18000');
});
