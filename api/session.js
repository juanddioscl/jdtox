import { stripe } from '../lib/stripe.js';

// Estado del pago para la página de gracias. Devuelve lo mínimo, sin datos personales salvo el nombre de pila.
export async function GET(request) {
  const env = process.env;
  const id = new URL(request.url).searchParams.get('session_id') || '';
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id)) return Response.json({ error: 'bad_id' }, { status: 400 });
  if (!env.STRIPE_SECRET_KEY) return Response.json({ error: 'payments_not_configured' }, { status: 503 });
  try {
    const s = await stripe(`checkout/sessions/${id}`, {}, env);
    return Response.json(
      {
        paid: s.payment_status === 'paid',
        plan: s.metadata?.plan,
        mode: s.metadata?.mode,
        program: s.metadata?.program,
        firstName: (s.metadata?.name || '').split(' ')[0],
        calendarUrl: env.CALENDAR_URL || '',
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return Response.json({ error: 'not_found' }, { status: 404 });
  }
}
