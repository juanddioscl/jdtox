import { randomUUID } from 'node:crypto';
import { PLANS, MODES, PROGRAMS } from '../lib/plans.js';
import { validateOrder, validateProgram } from '../lib/validate.js';
import { stripe } from '../lib/stripe.js';
import { notifyTeam } from '../lib/notify.js';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

// shortcut: límite en memoria por instancia; si hay abuso real, mover a Vercel Firewall (rate limit rules) o un KV.
const hits = new Map();
function rateLimited(ip, max = 6, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

export async function POST(request) {
  const env = process.env;
  const site = (env.SITE_URL || '').replace(/\/$/, '');
  const origin = request.headers.get('origin');
  if (origin && site && origin !== site) return json({ error: 'origin' }, 403);

  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (rateLimited(ip)) return json({ error: 'rate_limited' }, 429);

  const raw = await request.text();
  if (raw.length > 8000) return json({ error: 'too_large' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }

  const isProgram = body && typeof body === 'object' && 'program' in body;
  const { ok, errors, order } = isProgram ? validateProgram(body) : validateOrder(body, env);
  if (!ok) return json({ error: 'invalid', fields: errors }, 400);
  if (!env.STRIPE_SECRET_KEY || !site) return json({ error: 'payments_not_configured' }, 503);

  const plan = PLANS[order.plan];
  const program = isProgram ? PROGRAMS[order.program] : null;
  const item = program
    ? { price: program.price, name: order.lang === 'en' ? 'JDTox program' : 'Programa JDTox', description: program[order.lang] }
    : { price: plan.price, name: order.lang === 'en' ? `JDTox ${plan.days}-day plan` : `Plan JDTox de ${plan.days} días`, description: MODES[order.mode][order.lang] };
  const acceptedAt = new Date().toISOString();
  const metadata = {
    ...Object.fromEntries(Object.entries(order).map(([k, v]) => [k, v == null ? '' : String(v)])),
    acceptTermsAt: acceptedAt,
    adultConfirmed: 'true',
  };

  let session;
  try {
    session = await stripe('checkout/sessions', {
      method: 'POST',
      params: {
        mode: 'payment',
        client_reference_id: randomUUID(),
        customer_email: order.email,
        locale: order.lang,
        line_items: [{
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: item.price * 100,
            product_data: { name: item.name, description: item.description },
          },
        }],
        metadata,
        payment_intent_data: { receipt_email: order.email, metadata: program ? { program: order.program } : { plan: order.plan, mode: order.mode } },
        success_url: `${site}/gracias.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${site}/${program ? '#programas' : '#planes'}`,
      },
    }, env);
  } catch (err) {
    console.error(err.message);
    return json({ error: 'stripe_error' }, 502);
  }

  // Aviso inmediato: si la persona no termina de pagar, el equipo igual tiene sus datos.
  await notifyTeam({ ...order, stripeSession: session.id }, 'pending', env);
  return json({ url: session.url });
}
