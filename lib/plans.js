// Única fuente de verdad de precios (USD). El cliente los lee desde /api/config.
export const PLANS = {
  7: { days: 7, price: 189 },
  15: { days: 15, price: 382 },
  30: { days: 30, price: 675 },
};

export const MODES = {
  A: { es: 'A · Con productos congelados entregados', en: 'A · With frozen products delivered' },
  B: { es: 'B · Solo mentoría, sin envío', en: 'B · Mentoring only, no shipping' },
};

export function deliveryZips(env = process.env) {
  return (env.DELIVERY_ZIPS || '').split(',').map((z) => z.trim().toUpperCase()).filter(Boolean);
}

export function zipInZone(zip, zips) {
  const z = String(zip || '').trim().toUpperCase();
  return z !== '' && zips.some((prefix) => z.startsWith(prefix));
}

// Programas de pago único (cursos y combos). Precio en USD, solo aquí.
export const PROGRAMS = {
  mentoria: {
    price: 180,
    es: 'Mentoría personalizada + App JDTox (incluye el curso de cuidado, rutinas y alimentación)',
    en: 'Personal mentoring + JDTox App (includes the self-care, routines and eating course)',
  },
  exito: {
    price: 650,
    es: 'Programa Vida Exitosa: cuerpo, hábitos y mentalidad',
    en: 'Successful Life program: body, habits and mindset',
  },
};
