import { verifyStripeSignature } from '../lib/stripe.js';
import { notifyTeam, customerEmail } from '../lib/notify.js';

// Stripe llama aquí cuando cambia el estado del pago. El plan solo se activa con pago "paid".
export async function POST(request) {
  const env = process.env;
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET)) {
    return new Response('invalid signature', { status: 400 });
  }
  const event = JSON.parse(payload);
  const session = event.data?.object;
  const paidEvent =
    (event.type === 'checkout.session.completed' && session?.payment_status === 'paid') ||
    event.type === 'checkout.session.async_payment_succeeded';

  if (!paidEvent) return new Response('ignored', { status: 200 });

  const order = { ...session.metadata, stripeSession: session.id };
  const failed = await notifyTeam(order, 'paid', env);
  await customerEmail(order, env).catch((e) => console.error('Correo al cliente fallido:', e.message));

  // Si fallaron los dos avisos al equipo, 500 para que Stripe reintente y nadie se pierda.
  return new Response(failed === 2 ? 'notify failed' : 'ok', { status: failed === 2 ? 500 : 200 });
}
