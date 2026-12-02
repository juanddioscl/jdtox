# JDTox · jdtox.com

Web de una sola página (con páginas legales aparte) que lleva al visitante de Facebook a pagar y llenar su ficha en tres pasos.
Sin dependencias: HTML, CSS y JavaScript nativos + 4 funciones serverless en `api/` (Node 22+).

## Cómo correrlo en tu computador

```powershell
npm run dev
```

Abre http://localhost:3000. Sin claves de Stripe el sitio funciona entero, pero al pagar muestra "los pagos en línea aún no están activos" y los avisos se imprimen en la consola.

Pruebas automáticas del flujo (pago, validación, firma del webhook, avisos por correo y WhatsApp):

```powershell
npm test
```

## Estructura

| Archivo | Para qué |
|---|---|
| `public/site-config.js` | **Todo lo editable**: razón social, profesionales, reseñas, fotos, enlaces de Facebook. |
| `public/index.html` | Inicio, quiz, planes y pago, recetas, profesionales, nosotros, comunidad, contacto. Textos en español. |
| `public/i18n.js` | Textos en inglés y los textos que arma el JavaScript (qué incluye cada plan, recetas, errores). |
| `public/privacidad.html`, `terminos.html`, `envios.html` | Páginas legales en ES/EN. |
| `public/gracias.html` | Página tras el pago: consulta a Stripe si el pago quedó confirmado. |
| `lib/plans.js` | **Precios** (única fuente; el navegador nunca decide el precio): planes de 7, 15 y 30 días (`PLANS`) y programas de pago único (`PROGRAMS`: `mentoria` = mentoría + App JDTox con el curso incluido, 180; `exito` = Programa Vida Exitosa, 650). El objetivo del cliente no se pide al comprar: se define en la asesoría inicial. |
| `api/checkout.js` | Valida la ficha, crea el pago en Stripe Checkout y avisa al equipo del nuevo interesado. |
| `api/webhook.js` | Stripe confirma el pago → aviso "PAGO CONFIRMADO" al equipo + correo al cliente. |
| `public/juices.js` | Todo el movimiento: órbita de jugos al inicio (lo primero que se ve), "el jugo por dentro" (la botella se desarma en sus ingredientes sobre agua WebGL con vidrio), hojas del logo que brotan de las esquinas y caen al hacer scroll, cursor de gota con hoja, títulos que entran en 3D y el brillo del vidrio. Usa el scroll nativo del navegador: sin Lenis ni secciones fijadas (pin), que eran lo que trababa el scroll. El fondo animado verde/blanco es solo CSS (`.ambient` en `styles.css`). Imágenes de ingredientes de cada jugo en `JUICES`; nombres y notas en `i18n.js` → `juices` (mismo orden). |
| `public/vendor/` | GSAP y ScrollTrigger copiados de `node_modules` (servidos desde el propio sitio por la CSP). Para actualizarlos: `npm update` y copiar de nuevo los `.min.js`. |
| `public/fonts/` | Gloock y Bricolage Grotesque, alojadas en el sitio (sin Google Fonts: más rápido y sin enviar datos a terceros). |
| `public/img/botella-*.webp` | Las tres botellas recortadas (hero y órbita de jugos). Salen de `assets-src/botellas.webp` (foto con fondo transparente) con `node scripts/cutout.mjs assets-src/botellas.webp` (usa `sharp`, dependencia de desarrollo). Si cambias la foto, vuelve a correr ese comando. El Blanco se aclara en el script porque en la foto salió café. |
| `public/img/ing/*.webp` | Ingredientes 3D sin fondo. Salen de `assets-src/ingredientes.png` (cuadrícula 4x4 generada con IA en Figma) con `node scripts/ingredients.mjs`. |
| `public/img/prog-*.webp` | Ilustraciones de los programas (brazo de hojas con la app; corona sobre billetes). Salen de `assets-src/prog-*.png` (IA en Figma, fondo blanco) con `node scripts/programs.mjs`. Ambos scripts usan `scripts/white-bg.mjs` para quitar el fondo blanco. |
| `public/img/logo-jdtox.*` | Logo de la marca (webp para el sitio, png para los datos estructurados). Sale de `assets-src/logo.png`. |
| `assets-src/` | Fotos originales (no se publican). |
| `vercel.json` | Cabeceras de seguridad (CSP, HSTS, etc.). |

## Cómo funciona el flujo

1. El visitante elige plan (o hace el quiz, que lo recomienda; estatura, peso, medidas y modalidad pasan solas a la ficha y se guardan en la pestaña con `sessionStorage`) → llena su ficha → revisa el resumen, marca Términos/Privacidad y la casilla de mayor de 18 años → **Pagar**.
2. El servidor revalida todo y crea la sesión de Stripe Checkout en USD. En ese momento el equipo recibe por correo y WhatsApp **"Nuevo interesado (pago pendiente)"** con todos los datos: así nadie se pierde aunque no termine de pagar.
3. La persona paga en la página de Stripe (los datos de tarjeta nunca pasan por nuestro servidor).
4. Stripe avisa a `/api/webhook`. Solo si el pago está `paid` el equipo recibe **"PAGO CONFIRMADO: activar plan"** y el cliente un correo de confirmación con el enlace para agendar. Stripe envía además el recibo oficial.

## Publicar en Vercel

1. Sube la carpeta a un repositorio de GitHub (el `.env` está en `.gitignore`, no se sube).
2. En vercel.com → *Add New Project* → importa el repositorio. No hace falta configurar framework.
3. En *Settings → Environment Variables* crea las variables de `.env.example`.
4. En *Settings → Domains* agrega `jdtox.com`.

## Conectar Stripe

1. Crea la cuenta en https://dashboard.stripe.com y completa la activación (datos de la empresa y cuenta bancaria).
2. *Developers → API keys*: copia la **Secret key** en `STRIPE_SECRET_KEY` (empieza en `sk_test_` para pruebas, `sk_live_` para cobrar de verdad).
3. *Developers → Webhooks → Add endpoint*:
   - URL: `https://jdtox.com/api/webhook`
   - Eventos: `checkout.session.completed` y `checkout.session.async_payment_succeeded`
   - Copia el **Signing secret** en `STRIPE_WEBHOOK_SECRET`.
4. *Settings → Customer emails*: activa **Successful payments** para que Stripe mande el recibo (en modo prueba Stripe no envía recibos).
5. *Settings → Public details*: pon la URL de privacidad `https://jdtox.com/privacidad.html` y de términos `https://jdtox.com/terminos.html` (esto arregla el 404 actual del checkout).
6. Prueba con la tarjeta `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.

No hay que crear productos en Stripe: el precio sale de `lib/plans.js`. Para cambiar un precio, edita ese archivo (y los textos de `terminos.html` y el JSON-LD de `index.html`).

## Conectar WhatsApp Business

**Botón flotante (lo ven los visitantes):** pon el número en `WHATSAPP_PUBLIC_NUMBER`, solo dígitos con código de país (ej. `13055550100`). Sin número, el botón se oculta y el de Contacto abre el correo.

**Avisos al equipo (automáticos):** usan la WhatsApp Cloud API de Meta.
1. En https://developers.facebook.com crea una app tipo *Business* y agrega el producto **WhatsApp**.
2. Registra el número que enviará los avisos y copia el **Phone number ID** en `WHATSAPP_PHONE_NUMBER_ID`.
3. Crea un **token permanente** (usuario de sistema en Business Settings, permiso `whatsapp_business_messaging`) y ponlo en `WHATSAPP_TOKEN`.
4. Pon en `WHATSAPP_TEAM_NUMBER` el número del equipo que recibe los avisos.
5. Importante: Meta solo deja mandar texto libre si el número del equipo escribió al número del negocio en las últimas 24 h. Para que siempre llegue, crea una **plantilla** (categoría *Utility*) con una variable en el cuerpo, por ejemplo `Nuevo cliente JDTox: {{1}}`, y pon su nombre en `WHATSAPP_TEMPLATE`.

Si WhatsApp falla, el correo igual se envía (y al revés). Si fallan los dos tras un pago, el webhook responde error y Stripe reintenta.

## Conectar el correo

1. Crea cuenta en https://resend.com, verifica el dominio `jdtox.com` (te da registros DNS).
2. Copia la API key en `RESEND_API_KEY`. `EMAIL_FROM` debe ser de ese dominio, ej. `JDTox <hola@jdtox.com>`.
3. `TEAM_EMAIL=jdtoxoficial@gmail.com` recibe los avisos.

## Agenda de la primera videollamada

Pon un enlace de Calendly, Cal.com o Google Calendar (páginas de reserva) en `CALENDAR_URL`. Aparece en la página de gracias y en el correo al cliente. Sin enlace, se usan los horarios que la persona escribió en su ficha y el equipo agenda por WhatsApp.

## Zonas de entrega (modalidad A)

`DELIVERY_ZIPS` = códigos postales o prefijos separados por coma (ej. `331,33139`). El sitio y el servidor solo dejan pagar la modalidad A si el código está en la lista. Vacío = la modalidad A no se puede pagar en línea; la web ofrece pasarse a B o confirmar por WhatsApp.

## Lista de lo que falta por confirmar

- [ ] Número de WhatsApp público y número del equipo para avisos.
- [ ] Razón social y dirección legal (`site-config.js`).
- [ ] Nombres, roles y credenciales de los profesionales, con sus fotos (`site-config.js`).
- [ ] Permiso sanitario / licencia de alimentos de Florida para la modalidad A (`site-config.js`).
- [ ] Zonas de entrega (`DELIVERY_ZIPS`) y días, frecuencia y costo de entrega (`envios.html`).
- [ ] Qué incluye exactamente cada plan: el texto actual es una propuesta (`i18n.js`, `incl`).
- [ ] Política de reembolsos y cancelaciones, aviso para mover llamadas (`terminos.html`).
- [ ] Precio y condiciones de la suscripción mensual del plan de 30 días.
- [ ] Plazos de conservación de datos (`privacidad.html`).
- [ ] URL exacta de la página de Facebook y de su pestaña de reseñas.
- [ ] Reseñas reales de Facebook copiadas al sitio, con permiso de cada persona (`site-config.js` → `reviews`). Hoy la sección muestra los números (122.000 / 18 / 96%) y enlaza a Facebook; no se inventó ninguna reseña.
- [ ] Fotos reales: hero, El Bendito Bar de la Séptima, cocina de Miami (en `public/img/` y rutas en `site-config.js`).
- [ ] Imagen para compartir en redes `public/og.png` (1200×630).
- [ ] Cuenta de Stripe activada, cuenta de Resend y app de WhatsApp Cloud API.

**Los textos legales son una base razonable, no asesoría legal: conviene que un abogado los revise**, sobre todo por los datos de salud (estatura, peso, medidas, alergias) y por vender a personas de varios países.

## Antes de publicar

- Cambia las claves de prueba por las `live` y haz un pago real pequeño de punta a punta.
- Corre una auditoría de seguridad (`claude-security`).
- Revisa en https://pagespeed.web.dev (Core Web Vitals) y da de alta el sitio y el `sitemap.xml` en Google Search Console.
- Si agregas Google Analytics o el Píxel de Meta (útil porque el tráfico llega de Facebook), necesitas un banner de cookies con consentimiento real y Google Consent Mode v2, y actualizar la sección 9 de privacidad. Hoy el sitio no usa cookies de seguimiento, por eso no tiene banner.

## Mantenimiento

- Precios: `lib/plans.js`. Textos: `index.html` (español) e `i18n.js` (inglés).
- Cada vez que cambies algo legal, actualiza `lastLegalUpdate` en `site-config.js`.
- Una vez al mes: revisa en Stripe que los webhooks no tengan fallos (*Developers → Webhooks*).
- La plantilla de WhatsApp y el token de Meta pueden caducar o requerir revisión; si dejan de llegar avisos, revisa primero ahí.
- Límite de intentos de pago: está en memoria de cada instancia (`api/checkout.js`). Si algún día hay abuso, usa las reglas de rate limit del Firewall de Vercel.
