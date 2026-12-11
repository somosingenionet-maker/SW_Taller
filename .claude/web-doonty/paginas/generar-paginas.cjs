// Genera las páginas interiores de doonty.com (Doonty Motor, Precios, Contacto) con el mismo estilo que la portada.
// Uso: node paginas/generar-paginas.cjs   (desde .claude/web-doonty) → escribe doonty-motor.html, precios.html, contacto.html
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const portada = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const cssPortada = portada.match(/<style>([\s\S]*?)<\/style>/)[1];
const cssExtra = fs.readFileSync(path.join(__dirname, 'extra.css'), 'utf8');

const W = 'https://doonty.com';
const ok = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>';
const flecha = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const icoWhats = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.38 9.38 0 0 1-1.44-5.02C2.62 6.86 6.84 2.64 12.05 2.64c2.52 0 4.89.98 6.67 2.77a9.36 9.36 0 0 1 2.76 6.67c0 5.2-4.23 9.42-9.43 9.42m8.02-17.45A11.27 11.27 0 0 0 12.05.74C5.8.74.71 5.82.71 12.07c0 2 .52 3.95 1.52 5.66L.62 23.26l5.66-1.48a11.33 11.33 0 0 0 5.76 1.47h.01c6.25 0 11.34-5.08 11.34-11.33 0-3.03-1.18-5.87-3.32-8.01"/></svg>';
const icoCorreo = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>';
const icoReloj = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';

function cabecera(activa) {
  const a = (k, url, txt) => `<a href="${url}"${activa === k ? ' class="activo" aria-current="page"' : ''}>${txt}</a>`;
  const enlaces = a('motor', `${W}/doonty-motor/`, 'Funciones') + a('precios', `${W}/precios/`, 'Precio') + a('contacto', `${W}/contacto/`, 'Contacto');
  return `<header class="cabecera" id="cabecera">
  <div class="contenedor barra">
    <a class="marca" href="${W}/"><img src="medios/logo-doonty.svg" alt="">Doonty <span>Motor</span></a>
    <nav class="menu" aria-label="Principal">${enlaces}</nav>
    <div class="acciones">
      <a class="enlace-entrar" href="https://motor.doonty.com">Entrar</a>
      <a class="btn btn-pri" href="https://motor.doonty.com/registro">Prueba gratis</a>
    </div>
  </div>
  <nav class="menu-movil contenedor" aria-label="Secciones">${enlaces}<a href="https://motor.doonty.com">Entrar</a></nav>
</header>`;
}

const pie = `<footer class="pie">
  <div class="contenedor fila">
    <a class="marca" href="${W}/"><img src="medios/logo-doonty.svg" alt="">Doonty</a>
    <span>© 2026 Doonty · Desarrollado con asistencia de IA</span>
    <span><a href="mailto:hola@doonty.com">hola@doonty.com</a> · <a href="tel:+34696722198">+34 696 722 198</a></span>
  </div>
</footer>`;

const jsComun = `
  var cab=document.getElementById('cabecera');
  addEventListener('scroll',function(){cab.classList.toggle('solida',scrollY>40)},{passive:true});
  var obs=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('visto');obs.unobserve(e.target)}})},{threshold:.12});
  document.querySelectorAll('.aparece').forEach(function(el){obs.observe(el)});`;

function faq(items) {
  return '<div class="faq">' + items.map(([p, r]) => `<details class="aparece"><summary>${p}</summary><p>${r}</p></details>`).join('\n') + '</div>';
}

function funcion({ inversa, num, titulo, texto, puntos, visual }) {
  return `<article class="funcion${inversa ? ' inversa' : ''}">
      <div class="texto aparece">
        <span class="num">${num}</span>
        <h3>${titulo}</h3>
        <p>${texto}</p>
        <ul>${puntos.map((p) => `<li>${p}</li>`).join('')}</ul>
      </div>
      <div class="visual aparece">${visual}</div>
    </article>`;
}
const captura = (img, alt) => `<div class="captura"><img src="medios/${img}" alt="${alt}" loading="lazy"></div>`;
const movil = (img, alt) => `<div class="movil"><img src="medios/${img}" alt="${alt}" loading="lazy"></div>`;

function pagina({ titulo, descripcion, activa, cuerpo, js = '' }) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<meta name="description" content="${descripcion}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${cssPortada}
${cssExtra}</style>
</head>
<body>
${cabecera(activa)}
${cuerpo}
${pie}
<script>
(function(){${jsComun}${js}
})();
</script>
</body>
</html>
`;
}

const finalCta = (h, p, b2) => `<section class="final">
  <div class="contenedor">
    <div class="caja aparece">
      <h2>${h}</h2>
      <p>${p}</p>
      <div class="ctas">
        <a class="btn btn-blanco" href="https://motor.doonty.com/registro">Prueba 7 días gratis</a>
        ${b2}
      </div>
    </div>
  </div>
</section>`;

/* ───────────────────────── Doonty Motor ───────────────────────── */
const funciones = [
  { num: '01 · TU DÍA', titulo: 'Abres Doonty y sabes qué hacer', texto: 'La pantalla «Hoy» reúne lo que necesita tu atención: reparaciones aprobadas, coches listos para entregar, presupuestos sin respuesta, facturas vencidas y las citas del día.', puntos: ['Lo urgente arriba, sin tener que buscarlo', 'Cobros y pagos vencidos a la vista', 'Recibir un coche o crear una cita en un clic'], visual: captura('hoy.jpg', 'Pantalla Hoy de Doonty Motor') },
  { num: '02 · ÓRDENES DE TRABAJO', titulo: 'Cada coche, una orden que avanza', texto: 'Presupuesto, recibido, en reparación, listo y entregado. Todo el equipo ve en qué punto está cada vehículo, sin preguntar «¿cómo va el Golf de la plaza 3?».', puntos: ['Mano de obra en horas con tu precio por hora', 'Piezas del inventario con su coste y su margen', 'Historial completo de cada vehículo y cliente'], visual: captura('tablero.jpg', 'Tablero de órdenes de trabajo') },
  { num: '03 · AGENDA Y RESERVA ONLINE', titulo: 'Tu agenda, y clientes que reservan solos', texto: 'Organiza las citas por día, semana o mes. Además, tu taller tiene su propia página de reserva: el cliente elige servicio, día y hora, y le llegan la confirmación y un recordatorio el día antes.', puntos: ['Confirmación automática o manual, como prefieras', 'El cliente puede cambiar o cancelar su cita desde el enlace', 'La cita se convierte en orden de trabajo con un clic'], visual: captura('citas.jpg', 'Agenda de citas del taller') },
  { num: '04 · PORTAL DEL CLIENTE', titulo: 'El cliente aprueba el presupuesto desde su móvil', texto: 'Le llega un enlace, sin contraseñas. Ve el estado de su coche, el presupuesto detallado y lo acepta con su nombre. Se acabaron las llamadas de «¿cómo va mi coche?».', puntos: ['Aceptación con constancia: fecha, hora y texto exacto', 'Ve sus próximos vencimientos de ITV y seguro', 'Con el logo y los colores de tu taller'], visual: `<div class="moviles">${movil('portal-cliente.jpg', 'Portal del cliente con el presupuesto pendiente')}${movil('portal-cliente-aceptado.jpg', 'Presupuesto aceptado por el cliente')}</div>` },
  { num: '05 · INSPECCIÓN DIGITAL Y PRE-ITV', titulo: 'Inspección con fotos y revisión pre-ITV', texto: 'El mecánico revisa el coche desde el móvil, con semáforo y fotos. La plantilla pre-ITV trae 55 puntos basados en el manual de las estaciones ITV, para que el coche llegue a la inspección sin sorpresas.', puntos: ['Bien, atención o urgente en cada punto, con fotos', 'El cliente aprueba punto por punto lo que quiere reparar', 'Informe imprimible y seguimiento de lo pendiente'], visual: captura('pre-itv.jpg', 'Orden de trabajo con la revisión pre-ITV') + movil('mecanico-inspeccion.jpg', 'El mecánico rellena la inspección desde su móvil') },
  { num: '06 · APP DEL MECÁNICO', titulo: 'Cada mecánico, con su móvil', texto: 'Cada mecánico entra con su propio acceso y ve solo las órdenes que tiene asignadas: qué hay que hacer, las notas del mostrador y la inspección pendiente. Sin papeles que se pierden por el taller.', puntos: ['Solo ve sus órdenes, no toda la lista del taller', 'Rellena la inspección con fotos junto al coche', 'Se instala en el móvil como una app'], visual: `<div class="moviles uno">${movil('mecanico.jpg', 'Pantalla del mecánico con sus órdenes')}</div>` },
  { num: '07 · FACTURACIÓN', titulo: 'Facturas VeriFactu, en un clic', texto: 'Al entregar el coche, la orden se convierte en factura. Cada factura lleva numeración correlativa protegida, queda encadenada con la anterior y lleva su código QR, como pide la normativa VeriFactu.', puntos: ['Numeración que no se puede alterar ni borrar', 'Encadenamiento entre facturas y QR de verificación', 'Cobros pendientes y vencidos a la vista'], visual: captura('facturas.jpg', 'Listado de facturas') },
  { num: '08 · AVISOS AUTOMÁTICOS', titulo: 'Avisos que traen a tus clientes de vuelta', texto: 'Doonty avisa por correo antes de que venza la ITV, el seguro o el impuesto de circulación de cada vehículo, y cuando le toca el cambio de aceite. Tú solo revisas lo que sale cada día.', puntos: ['Salen solos cada mañana', 'Avisos personalizados para lo que quieras', 'Todo lo enviado queda en la ficha del cliente'], visual: captura('avisos.jpg', 'Módulo de avisos a clientes') },
  { num: '09 · INVENTARIO Y COMPRAS', titulo: 'Stock y compras bajo control', texto: 'Cada pieza con su coste y su precio de venta. Al usarla en una orden, el stock se descuenta solo; al registrar la factura del proveedor, la mercancía entra al almacén con su coste.', puntos: ['Aviso de stock bajo en cada producto', 'Facturas de proveedor con su IVA y pagos pendientes', 'Valor del inventario siempre actualizado'], visual: captura('inventario.jpg', 'Inventario con stock bajo resaltado') },
  { num: '10 · RENTABILIDAD', titulo: 'Los números de tu taller, al día', texto: 'Facturación, ticket medio, margen de mano de obra y de piezas, productividad de cada mecánico y tus mejores clientes. Sin esperar al cierre del mes.', puntos: ['Margen real, no solo lo facturado', 'Qué mecánico rinde más', 'Por mes, trimestre o año'], visual: captura('rentabilidad.jpg', 'Panel de rentabilidad del taller') },
  { num: '11 · PARA TU GESTORÍA', titulo: 'Los papeles del trimestre, en un minuto', texto: 'Exporta el libro de facturas emitidas y recibidas, con el resumen de IVA, en Excel o CSV. Tu gestoría lo recibe listo y nadie tiene que pasar datos a mano.', puntos: ['Por trimestre, mes, año o entre fechas', 'Facturas emitidas y recibidas', 'Excel listo para filtrar y sumar'], visual: captura('gestoria.jpg', 'Exportación para la gestoría con el resumen de IVA') },
].map((f, i) => funcion({ ...f, inversa: i % 2 === 1 })).join('\n\n    ');

const motor = pagina({
  titulo: 'Doonty Motor – Funciones del software para talleres',
  descripcion: 'Órdenes de trabajo, agenda y reserva online, portal del cliente, inspección con fotos y pre-ITV, facturas VeriFactu, avisos automáticos, inventario y rentabilidad.',
  activa: 'motor',
  cuerpo: `<section class="heroe pagina">
  <div class="contenedor">
    <div class="heroe-texto">
      <span class="etiqueta"><b>FUNCIONES</b> Doonty Motor, de principio a fin</span>
      <h1>Todo tu taller, <span class="resaltado">en una sola app.</span></h1>
      <p class="sub">De la cita al cobro: agenda, órdenes de trabajo, presupuestos online, inspección con fotos, facturas VeriFactu, avisos automáticos, inventario y rentabilidad. Sin hojas de cálculo ni papeles sueltos.</p>
      <div class="ctas">
        <a class="btn btn-pri" href="https://motor.doonty.com/registro">Prueba 7 días gratis ${flecha}</a>
        <a class="btn btn-sec" href="${W}/precios/">Ver precios</a>
      </div>
      <div class="garantias">
        <span>${ok}7 días gratis, sin tarjeta</span>
        <span>${ok}Sin permanencia</span>
        <span>${ok}Usuarios y mecánicos ilimitados</span>
        <span>${ok}Sin instalar nada</span>
      </div>
    </div>

    <div class="escena-video">
      <div class="navegador">
        <div class="barra-nav"><i></i><i></i><i></i><span class="url">motor.doonty.com</span></div>
        <div class="marco-img"><img src="medios/hoy.jpg" alt="Pantalla principal de Doonty Motor"></div>
      </div>
      <div class="chip chip-1"><span class="ico" style="background:#DCFCE7;color:#15803D"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg></span><div>Cita confirmada<small>Hoy a las 09:00 · revisión</small></div></div>
      <div class="chip chip-2"><span class="ico" style="background:var(--naranja-suave);color:var(--naranja)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg></span><div>Stock bajo<small>4 productos por reponer</small></div></div>
      <div class="chip chip-3"><span class="ico" style="background:#E0E7FF;color:#4338CA"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></span><div>Reparación aprobada<small>Desde el informe de inspección</small></div></div>
    </div>
  </div>
</section>

<div class="cinta" aria-hidden="true">
  <div class="pista">
    <span>Agenda</span><span>Reserva online</span><span>Órdenes de trabajo</span><span>Portal del cliente</span><span>Inspección con fotos</span><span>Pre-ITV</span><span>App del mecánico</span><span>Facturas VeriFactu</span><span>Avisos</span><span>Inventario</span><span>Compras</span><span>Rentabilidad</span>
    <span>Agenda</span><span>Reserva online</span><span>Órdenes de trabajo</span><span>Portal del cliente</span><span>Inspección con fotos</span><span>Pre-ITV</span><span>App del mecánico</span><span>Facturas VeriFactu</span><span>Avisos</span><span>Inventario</span><span>Compras</span><span>Rentabilidad</span>
  </div>
</div>

<section class="seccion">
  <div class="contenedor">
    <div class="titulo-seccion aparece">
      <span class="antetitulo">Todo lo que hace</span>
      <h2>Once funciones, <span class="resaltado">un solo precio</span></h2>
      <p>Pantallas reales de Doonty Motor. Todo viene incluido en el plan, sin módulos de pago aparte.</p>
    </div>

    ${funciones}
  </div>
</section>

<section class="seccion oscuro">
  <div class="contenedor">
    <div class="titulo-seccion aparece">
      <span class="antetitulo">Cómo funciona</span>
      <h2>De la recepción a la factura, <span class="resaltado">en tres pasos</span></h2>
    </div>
    <div class="extras" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
      <div class="extra aparece"><div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.6A2 2 0 0 0 13.7 6H6.3a2 2 0 0 0-1.6.9L2 10.5V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6"/></svg></div><h3>1. Recibes el vehículo</h3><p>Se crea la ficha del cliente y del coche (o se recupera si ya existe) y se abre la orden con lo que cuenta el cliente.</p></div>
      <div class="extra aparece"><div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="m9 12 2 2 4-4"/></svg></div><h3>2. El cliente aprueba</h3><p>Recibe el presupuesto en su móvil, lo acepta, y el mecánico asignado ve la orden pasar a «en reparación».</p></div>
      <div class="extra aparece"><div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15l2 2 4-4"/></svg></div><h3>3. Facturas y cobras</h3><p>Al entregar el coche, la orden se convierte en factura VeriFactu con un clic, con su QR y su numeración.</p></div>
    </div>
  </div>
</section>

<section class="seccion">
  <div class="contenedor">
    <div class="titulo-seccion aparece">
      <span class="antetitulo">Preguntas frecuentes</span>
      <h2>Lo que nos suelen <span class="resaltado">preguntar</span></h2>
    </div>
    ${faq([
      ['¿Doonty Motor está preparado para VeriFactu?', 'Sí. Las facturas ya se emiten con numeración correlativa protegida, encadenamiento entre facturas y código QR. Cuando la ley sea obligatoria no tendrás que cambiar de programa ni migrar nada.'],
      ['¿Cuántos usuarios o mecánicos puedo dar de alta?', 'Los que necesites. El plan único de Doonty Motor no limita usuarios, mecánicos ni órdenes de trabajo.'],
      ['¿Sirve para un taller con varios mecánicos y para flotas?', 'Sí. Sirve para un taller de mecánica con varios técnicos y para una flota que gestiona el mantenimiento de sus propios vehículos. La agenda, las órdenes y los avisos de ITV y seguro funcionan igual en los dos casos.'],
      ['¿Necesito instalar algo?', 'No. Doonty Motor funciona desde el navegador, en el ordenador del mostrador o en el móvil de cada mecánico, y se puede instalar en el móvil como una app.'],
      [`¿Puedo ver una demostración antes de contratar?`, `Sí, te la enseñamos con datos de ejemplo o con los tuyos, sin compromiso. Escríbenos desde <a class="enlace" href="${W}/contacto/">Contacto</a>.`],
    ])}
  </div>
</section>

${finalCta('¿Lo vemos en tu taller?', 'Te lo enseñamos con tus propios datos, sin compromiso. O pruébalo 7 días gratis, sin tarjeta.', `<a class="btn btn-borde" href="${W}/contacto/">Pide una demostración</a>`)}`,
});

/* ───────────────────────── Precios ───────────────────────── */
const precios = pagina({
  titulo: 'Precios de Doonty Motor – Un solo plan, todo incluido',
  descripcion: 'Doonty Motor: 69,90 € al mes + IVA o 754,92 € al año + IVA, con usuarios ilimitados y todas las funciones incluidas. Sin permanencia en el plan mensual.',
  activa: 'precios',
  cuerpo: `<section class="heroe pagina">
  <div class="contenedor">
    <div class="heroe-texto">
      <span class="etiqueta"><b>PRECIO</b> Claro desde el primer día</span>
      <h1>Un solo plan. <span class="resaltado">Todo incluido.</span></h1>
      <p class="sub">Sin planes recortados ni funciones escondidas detrás de un precio más caro. Usuarios, mecánicos y órdenes ilimitados.</p>
      <div class="garantias">
        <span>${ok}7 días gratis, sin tarjeta</span>
        <span>${ok}Sin permanencia en el plan mensual</span>
        <span>${ok}10 % de descuento en el anual</span>
        <span>${ok}Te pasamos tus datos</span>
      </div>
    </div>
  </div>
</section>

<section class="seccion" id="precio">
  <div class="contenedor">
    <div class="conmutador aparece">
      <div class="caja-con" role="group" aria-label="Forma de pago">
        <button type="button" class="activo" data-plan="mes" aria-pressed="true">Mensual</button>
        <button type="button" data-plan="ano" aria-pressed="false">Anual <span class="ahorro">-10 %</span></button>
      </div>
    </div>
    <div class="precio-caja aparece">
      <div class="precio-izq">
        <h3>Doonty Motor</h3>
        <div class="importe"><b id="importe">69,90 €</b><span id="periodo">/mes + IVA</span></div>
        <p class="nota" id="notaPlan">Facturación mensual. Sin permanencia: cancelas cuando quieras.</p>
        <div class="alta"><strong>Cuota de alta: 199 € + IVA</strong>, una sola vez, en los dos planes. Incluye el alta de la cuenta, el paso de tus datos si lo necesitas y la formación para ti y tu equipo.</div>
        <div class="ctas">
          <a class="btn btn-pri" href="https://motor.doonty.com/registro">Prueba 7 días gratis ${flecha}</a>
          <a class="btn btn-sec" href="${W}/contacto/">Pide una demostración</a>
        </div>
      </div>
      <div class="precio-der">
        <h4>Incluye todo esto</h4>
        <ul class="dos">
          <li>Usuarios y mecánicos ilimitados</li>
          <li>Órdenes de trabajo ilimitadas</li>
          <li>Facturación preparada para VeriFactu</li>
          <li>Portal del cliente</li>
          <li>App del mecánico</li>
          <li>Inspección con fotos y pre-ITV</li>
          <li>Agenda y reserva de cita online</li>
          <li>Avisos de ITV, seguro, impuesto y aceite</li>
          <li>Inventario y compras</li>
          <li>Rentabilidad del taller</li>
          <li>Exportación para tu gestoría</li>
          <li>Soporte por email y WhatsApp</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="seccion oscuro">
  <div class="contenedor">
    <div class="titulo-seccion aparece">
      <span class="antetitulo">Por qué este precio</span>
      <h2>Pagas por un software <span class="resaltado">completo</span></h2>
      <p>Muchas alternativas son programas antiguos de escritorio, más baratos pero sin facturación preparada para VeriFactu, que será obligatoria por ley. Con Doonty Motor ya la tienes.</p>
    </div>
    <div class="motivos">
      <div class="extra aparece"><div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg></div><h3>Nada recortado</h3><p>Preferimos un precio único con todo antes que quitarte el portal del cliente o los avisos para enseñarte un número más bajo.</p></div>
      <div class="extra aparece"><div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg></div><h3>Preparado para la ley</h3><p>Numeración protegida, encadenamiento entre facturas y código QR desde la primera factura.</p></div>
      <div class="extra aparece"><div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg></div><h3>Siempre al día</h3><p>Las mejoras llegan solas, sin instalar actualizaciones ni pagar versiones nuevas.</p></div>
    </div>
  </div>
</section>

<section class="seccion">
  <div class="contenedor">
    <div class="titulo-seccion aparece">
      <span class="antetitulo">Preguntas frecuentes</span>
      <h2>Sobre el <span class="resaltado">precio</span></h2>
    </div>
    ${faq([
      ['¿Puedo probarlo antes de pagar?', 'Sí: 7 días gratis con todas las funciones, sin tarjeta y sin compromiso. Si te suscribes durante la prueba, la cuota de alta se cobra al suscribirte y la primera mensualidad el día que acaba la prueba, así no pierdes ningún día. Si no te suscribes, tu cuenta queda en solo lectura: no se te cobra nada.'],
      ['¿Hay permanencia si pago mensual?', 'No. El plan mensual no tiene permanencia: puedes cancelar cuando quieras. El plan anual se paga por adelantado con el 10 % de descuento aplicado.'],
      ['¿Qué incluye exactamente la cuota de alta de 199 €?', 'El alta de tu cuenta, el paso de tus datos actuales si lo necesitas (clientes, vehículos e histórico si lo tienes en Excel u otro programa) y una sesión de formación para ti y tu equipo. Se paga una sola vez, tanto en el plan mensual como en el anual.'],
      ['¿Por qué no hay un plan más barato con menos funciones?', 'Porque preferimos venderte el software completo a un precio único, en vez de quitarte funciones importantes (como el portal del cliente o los avisos automáticos) para ofrecerte un número más bajo.'],
      [`¿Qué pasa si tengo varios talleres o sedes?`, `Hoy cada sede funciona como una cuenta independiente. Si gestionas varios talleres, escríbenos desde <a class="enlace" href="${W}/contacto/">Contacto</a> y vemos condiciones para tu caso.`],
      ['¿Puedo cancelar cuando quiera?', 'Sí, sin permanencia en el plan mensual. Si cancelas, puedes pedirnos la exportación de tus datos.'],
    ])}
  </div>
</section>

${finalCta('¿Tienes dudas antes de decidir?', 'Escríbenos y te lo explicamos con tu caso concreto, sin compromiso.', `<a class="btn btn-borde" href="${W}/contacto/">Hablar con nosotros</a>`)}`,
  js: `
  var planes={mes:['69,90 €','/mes + IVA','Facturación mensual. Sin permanencia: cancelas cuando quieras.'],ano:['754,92 €','/año + IVA','Se paga por adelantado. Equivale a 62,91 € al mes: ahorras 83,88 € al año.']};
  var bs=document.querySelectorAll('.conmutador button');
  bs.forEach(function(b){b.addEventListener('click',function(){var p=planes[b.getAttribute('data-plan')];
    bs.forEach(function(o){o.classList.toggle('activo',o===b);o.setAttribute('aria-pressed',o===b)});
    document.getElementById('importe').textContent=p[0];document.getElementById('periodo').textContent=p[1];document.getElementById('notaPlan').textContent=p[2];});});`,
});

/* ───────────────────────── Contacto ───────────────────────── */
const contacto = pagina({
  titulo: 'Contacto – Doonty Motor',
  descripcion: '¿Quieres ver Doonty Motor funcionando en tu taller? Escríbenos por email o WhatsApp y te lo enseñamos, sin compromiso.',
  activa: 'contacto',
  cuerpo: `<section class="heroe pagina" style="padding-bottom:150px">
  <div class="contenedor">
    <div class="heroe-texto">
      <span class="etiqueta"><b>CONTACTO</b> Respondemos en menos de 24 h laborables</span>
      <h1>Hablemos de <span class="resaltado">tu taller.</span></h1>
      <p class="sub">¿Quieres ver Doonty Motor funcionando con tus datos? Escríbenos y te lo enseñamos, sin compromiso.</p>
      <div class="ctas">
        <a class="btn btn-pri" href="https://wa.me/34696722198" target="_blank" rel="noopener">${icoWhats} Escríbenos por WhatsApp</a>
        <a class="btn btn-sec" href="mailto:hola@doonty.com">${icoCorreo} hola@doonty.com</a>
      </div>
    </div>
  </div>
</section>

<section class="seccion" style="padding-top:0">
  <div class="contenedor">
    <div class="contactos">
      <a class="contacto-tarjeta aparece" href="mailto:hola@doonty.com"><div class="ico">${icoCorreo}</div><span>Email</span><b>hola@doonty.com</b><small>Para dudas, demostraciones y soporte.</small></a>
      <a class="contacto-tarjeta aparece" href="https://wa.me/34696722198" target="_blank" rel="noopener"><div class="ico">${icoWhats}</div><span>WhatsApp y teléfono</span><b>+34 696 722 198</b><small>Escríbenos o llámanos, lo que te venga mejor.</small></a>
      <div class="contacto-tarjeta aparece"><div class="ico">${icoReloj}</div><span>Horario</span><b>Lunes a viernes</b><small>De 9:00 a 18:00. Fuera de horario, te respondemos al día siguiente.</small></div>
    </div>
  </div>
</section>

<section class="seccion" style="padding-top:20px">
  <div class="contenedor dos-col">
    <div class="demo-caja aparece">
      <h2>Pide una demostración</h2>
      <p>Te enseñamos cómo quedaría tu taller en Doonty Motor.</p>
      <ol>
        <li><span><b>Nos escribes</b> por WhatsApp o email y quedamos el día que te venga bien.</span></li>
        <li><span><b>Te lo enseñamos</b> con datos de ejemplo o con los de tu taller.</span></li>
        <li><span><b>Decides sin prisas.</b> Si te convence, te damos de alta y pasamos tus datos.</span></li>
      </ol>
      <div class="ctas">
        <a class="btn btn-pri" href="https://wa.me/34696722198?text=Hola%2C%20me%20gustar%C3%ADa%20ver%20una%20demostraci%C3%B3n%20de%20Doonty%20Motor" target="_blank" rel="noopener">Pedir demostración</a>
        <a class="btn btn-sec" href="https://motor.doonty.com/registro">Empezar ya</a>
      </div>
    </div>
    <div>
      <h3 class="sub-titulo aparece">Antes de escribir</h3>
      ${faq([
        ['¿Puedo ver una demostración antes de decidir?', 'Sí, sin compromiso. Te la enseñamos con datos de ejemplo o con los tuyos.'],
        ['¿Cuánto tardáis en responder?', 'Normalmente en menos de 24 horas laborables, por email o WhatsApp.'],
        [`¿Tenéis dudas sobre precios?`, `Puedes verlos primero en <a class="enlace" href="${W}/precios/">Precios</a>: un solo plan, sin sorpresas.`],
        [`¿Y sobre las funciones del software?`, `Están todas explicadas, con pantallas reales, en <a class="enlace" href="${W}/doonty-motor/">Funciones</a>.`],
      ])}
    </div>
  </div>
</section>

<section class="seccion" style="padding-top:30px">
  <div class="contenedor">
    <p class="sobre aparece">Doonty es un producto de <a class="enlace" href="https://www.somosingenio.net">InGenio</a>. Construimos software a medida y productos propios para negocios que quieren dejar de gestionarse con hojas de cálculo.</p>
  </div>
</section>

${finalCta('¿Prefieres empezar ya?', 'Date de alta en un par de minutos. Te ayudamos a pasar tus datos y a dejarlo todo listo.', `<a class="btn btn-borde" href="${W}/precios/">Ver precios</a>`)}`,
});

fs.writeFileSync(path.join(raiz, 'doonty-motor.html'), motor);
fs.writeFileSync(path.join(raiz, 'precios.html'), precios);
fs.writeFileSync(path.join(raiz, 'contacto.html'), contacto);
console.log('ok', motor.length, precios.length, contacto.length);
