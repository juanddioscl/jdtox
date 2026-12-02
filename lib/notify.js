import { PLANS, MODES, PROGRAMS } from './plans.js';

// Avisos al equipo por correo (Resend) y WhatsApp (Cloud API de Meta).
// Sin claves configuradas se registran en consola, para poder probar en local.

export async function sendEmail({ to, subject, text, replyTo }, env = process.env) {
  if (!env.RESEND_API_KEY) {
    console.log(`[correo sin enviar: falta RESEND_API_KEY] para=${to}\n${subject}\n${text}`);
    return { dryRun: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text, reply_to: replyTo }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function sendWhatsApp(text, env = process.env) {
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEAM_NUMBER, WHATSAPP_TEMPLATE } = env;
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_TEAM_NUMBER) {
    console.log(`[WhatsApp sin enviar: faltan variables WHATSAPP_*]\n${text}`);
    return { dryRun: true };
  }
  // Fuera de la ventana de 24 h, Meta solo deja enviar plantillas aprobadas.
  const message = WHATSAPP_TEMPLATE
    ? {
        type: 'template',
        template: {
          name: WHATSAPP_TEMPLATE,
          language: { code: env.WHATSAPP_TEMPLATE_LANG || 'es' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\n+/g, ' | ').slice(0, 1000) }] }],
        },
      }
    : { type: 'text', text: { body: text.slice(0, 4000) } };
  const res = await fetch(`https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: WHATSAPP_TEAM_NUMBER, ...message }),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${await res.text()}`);
  return res.json();
}

const unit = (v, u) => (v == null || v === '' ? '—' : `${v} ${u}`);

function programText(o, status) {
  const p = PROGRAMS[o.program];
  return [
    `JDTox · ${status === 'paid' ? 'PAGO CONFIRMADO: dar acceso al programa' : 'Nuevo interesado en un programa (pago pendiente)'}`,
    `Programa: ${p?.es || o.program} · USD $${p?.price}`,
    `Nombre: ${o.name}`,
    `Correo: ${o.email}`,
    `WhatsApp/tel: ${o.phone}`,
    `País: ${o.country}`,
    `Idioma: ${o.lang}`,
    o.stripeSession ? `Stripe: ${o.stripeSession}` : '',
  ].filter(Boolean).join('\n');
}

export function leadText(o, status) {
  if (o.program) return programText(o, status);
  const plan = PLANS[o.plan];
  const head = status === 'paid' ? 'PAGO CONFIRMADO: activar plan' : 'Nuevo interesado (pago pendiente)';
  return [
    `JDTox · ${head}`,
    `Plan: ${o.plan} días · USD $${plan?.price} · ${MODES[o.mode]?.es || o.mode}`,
    `Nombre: ${o.name}`,
    `Correo: ${o.email}`,
    `WhatsApp/tel: ${o.phone}`,
    `País/ciudad: ${o.country}${o.city ? ', ' + o.city : ''}${o.zip ? ' · CP ' + o.zip : ''}`,
    `Estatura: ${unit(o.heightCm, 'cm')} · Peso: ${unit(o.weightKg, 'kg')}`,
    `Cintura: ${unit(o.waistCm, 'cm')} · Cadera: ${unit(o.hipCm, 'cm')}`,
    `Objetivo: ${o.goal || '—'}`,
    `Alergias/intolerancias: ${o.allergies || 'ninguna indicada'}`,
    `Horarios para la videollamada: ${o.schedule} (${o.timezone || 'zona horaria no indicada'})`,
    `Idioma: ${o.lang}`,
    o.stripeSession ? `Stripe: ${o.stripeSession}` : '',
  ].filter(Boolean).join('\n');
}

// Devuelve cuántos canales fallaron; ambos se intentan aunque uno falle.
export async function notifyTeam(order, status, env = process.env) {
  const text = leadText(order, status);
  const what = order.program ? `programa ${order.program}` : `plan ${order.plan} días ${order.mode}`;
  const subject = `${status === 'paid' ? 'Pago confirmado' : 'Nuevo interesado'}: ${order.name} · ${what}`;
  const results = await Promise.allSettled([
    sendEmail({ to: env.TEAM_EMAIL, subject, text, replyTo: order.email }, env),
    sendWhatsApp(text, env),
  ]);
  results.filter((r) => r.status === 'rejected').forEach((r) => console.error('Aviso fallido:', r.reason?.message));
  return results.filter((r) => r.status === 'rejected').length;
}

export function customerEmail(o, env = process.env) {
  const es = o.lang !== 'en';
  if (o.program) {
    const p = PROGRAMS[o.program];
    const text = es
      ? `Hola ${o.name}:\n\nRecibimos tu pago de ${p.es} (USD $${p.price}).\nTe escribiremos por correo y WhatsApp con tu acceso y los siguientes pasos.\n\nStripe te envía aparte el recibo oficial del pago.\n\nJDTox es acompañamiento educativo sobre hábitos y alimentación; no reemplaza la atención médica.\n\nEquipo JDTox · jdtox.com`
      : `Hi ${o.name},\n\nWe received your payment for the ${p.en} (USD $${p.price}).\nWe will email and WhatsApp you your access and next steps.\n\nStripe sends the official payment receipt separately.\n\nJDTox is educational guidance on habits and food; it does not replace medical care.\n\nThe JDTox team · jdtox.com`;
    return sendEmail({ to: o.email, subject: es ? 'Tu programa JDTox está confirmado' : 'Your JDTox program is confirmed', text, replyTo: env.TEAM_EMAIL }, env);
  }
  const plan = PLANS[o.plan];
  const agenda = env.CALENDAR_URL
    ? (es ? `Agenda tu primera videollamada aquí: ${env.CALENDAR_URL}` : `Book your first video call here: ${env.CALENDAR_URL}`)
    : (es ? 'Te escribiremos por WhatsApp para agendar tu primera videollamada en los horarios que nos diste.' : "We'll message you on WhatsApp to book your first video call at the times you gave us.");
  const text = es
    ? `Hola ${o.name}:\n\nRecibimos tu pago del plan de ${o.plan} días (USD $${plan.price}), ${MODES[o.mode].es}.\n${agenda}\n\nStripe te envía aparte el recibo oficial del pago.\n\nJDTox es acompañamiento educativo sobre hábitos y alimentación; no reemplaza la atención médica.\n\nEquipo JDTox · jdtox.com`
    : `Hi ${o.name},\n\nWe received your payment for the ${o.plan}-day plan (USD $${plan.price}), ${MODES[o.mode].en}.\n${agenda}\n\nStripe sends the official payment receipt separately.\n\nJDTox is educational guidance on habits and food; it does not replace medical care.\n\nThe JDTox team · jdtox.com`;
  return sendEmail({ to: o.email, subject: es ? 'Tu plan JDTox está confirmado' : 'Your JDTox plan is confirmed', text, replyTo: env.TEAM_EMAIL }, env);
}
