import { PLANS, PROGRAMS, deliveryZips } from '../lib/plans.js';

// Configuración pública para el navegador. Nada secreto aquí.
export function GET(request) {
  const env = process.env;
  return Response.json(
    {
      plans: PLANS,
      programs: Object.fromEntries(Object.entries(PROGRAMS).map(([k, p]) => [k, p.price])),
      whatsapp: (env.WHATSAPP_PUBLIC_NUMBER || '').replace(/\D/g, ''),
      calendarUrl: env.CALENDAR_URL || '',
      deliveryZips: deliveryZips(env),
      paymentsReady: Boolean(env.STRIPE_SECRET_KEY && env.SITE_URL),
    },
    { headers: { 'Cache-Control': 'public, max-age=300' } },
  );
}
