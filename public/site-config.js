// =====================================================================
// DATOS EDITABLES DE JDTox. Reemplaza todo lo que diga "POR CONFIRMAR".
// Lo secreto (claves, número de avisos) NO va aquí: va en variables de entorno.
// =====================================================================
window.JDTOX = {
  legalName: '[POR CONFIRMAR: razón social]',
  legalAddress: '[POR CONFIRMAR: dirección legal en Florida]',
  floridaPermit: '[POR CONFIRMAR: permiso sanitario / licencia de alimentos de Florida]',
  contactEmail: 'jdtoxoficial@gmail.com',
  facebookUrl: 'https://www.facebook.com/', // POR CONFIRMAR: URL exacta de la página de JDTox
  facebookReviewsUrl: 'https://www.facebook.com/', // POR CONFIRMAR: URL de la pestaña de reseñas
  instagramUrl: '', // opcional
  lastLegalUpdate: '1 de diciembre de 2026',

  // Profesionales: reemplaza nombre, rol y credencial. photo: ruta en /img/ (ej. '/img/ana.webp') o ''.
  professionals: [
    { name: '[POR CONFIRMAR: nombre]', role: { es: 'Fundador y mentor', en: 'Founder and mentor' }, credential: '[POR CONFIRMAR: credenciales]', photo: '' },
    { name: '[POR CONFIRMAR: nombre]', role: { es: 'Nutricionista', en: 'Nutritionist' }, credential: '[POR CONFIRMAR: título y matrícula profesional]', photo: '' },
    { name: '[POR CONFIRMAR: nombre]', role: { es: 'Cocina y recetas', en: 'Kitchen and recipes' }, credential: '[POR CONFIRMAR: credenciales]', photo: '' },
  ],

  // Reseñas REALES copiadas de Facebook, con permiso de la persona. No inventar.
  // Formato: { name: 'María P.', date: '2025-03', text: '...', url: 'enlace a la reseña' }
  reviews: [],

  // Fotos reales de JDTox (ruta en /img/). Vacío = no se muestra nada.
  photos: {
    hero: '',
    bar: '', // El Bendito Bar de la Séptima, Bogotá
    kitchen: '', // cocina actual en Miami
  },
};
