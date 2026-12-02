// Página de gracias: consulta el estado real del pago en Stripe (vía /api/session).
(async () => {
  const show = (id) => ['loading', 'paid', 'pending', 'error'].forEach((s) => { document.getElementById(`st-${s}`).hidden = s !== id; });
  const id = new URLSearchParams(location.search).get('session_id');
  if (!id) return show('error');
  try {
    const res = await fetch(`/api/session?session_id=${encodeURIComponent(id)}`);
    const s = await res.json();
    if (!res.ok) return show('error');
    if (!s.paid) return show('pending');
    document.querySelectorAll('.fname').forEach((el) => { el.textContent = s.firstName || ''; });
    document.querySelectorAll('.plan').forEach((el) => { el.textContent = s.plan; });
    if (s.program) { document.getElementById('for-plan').hidden = true; document.getElementById('for-program').hidden = false; }
    if (s.calendarUrl) {
      document.getElementById('cal-link').href = s.calendarUrl;
      document.getElementById('cal').hidden = false;
      document.getElementById('no-cal').remove();
      document.getElementById('no-cal-en').remove();
    }
    show('paid');
  } catch {
    show('error');
  }
})();
