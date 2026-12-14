/* Video 5 · Cómo corregir un plan que no quedó marcado (la dueña o recepción). Uso: node -r ../auditoria/netguard.js video-5.js spa|cos */
const { grabar } = require('./rec.js'); const X = require('./datos.js');
const A = 'Rosa Ibáñez', B = 'Lucía Prado';
grabar(5, process.argv[2] || 'spa', async T => {
  const { P } = T;
  await T.entrar('video-duena-1');
  await T.portada('Cómo corregir un plan que no quedó marcado', 'Las sesiones ya se hicieron, pero el plan dice que faltan. Lo hace la dueña o recepción.', 'para la dueña y recepción');
  await T.ley(1, 'Buscá al paciente con 🔍 y abrí su ficha');
  await T.tocar('#nav-buscar'); await T.escribir('#bsq', 'Rosa', { delay: 110 }); await T.tocar('#bsq-res .rem .btn', { despues: 1000 });
  await T.ley(2, 'En el plan sale este aviso, con las fechas de esas visitas', 'Se cargaron con el plan elegido, pero sin marcar la sesión');
  await P.evaluate(n => verPlan(n, 'v5-paq'), A); await T.espera(800);
  await T.aro('#modal .avisomed'); await T.espera(2200);
  await T.ley(3, 'Tocá «✓ Marcar sus sesiones»');
  await T.tocar('#modal button:has-text("Marcar sus sesiones")', { despues: 1200 });
  await T.ley(4, 'Listo: las sesiones quedaron marcadas y lo pagado por adelantado las cubre'); await T.aro('#modal'); await T.espera(2600);
  await T.ley(5, 'Otro caso: el plan es de una sola etapa pero se hizo en varias citas', 'Abrí su ficha y tocá «🧩 Se hizo en varias visitas»');
  await P.evaluate(n => { try { closeModal() } catch (e) {} verPlan(n, 'v5-pl2'); }, B); await T.espera(900);
  await T.tocar('#modal button:has-text("Se hizo en varias visitas")', { despues: 1000 });
  await T.ley(6, 'Marcá las visitas en que se hizo y tocá «Guardar las sesiones»', 'Lo pagado se reparte: cada sesión vale su parte. La caja no cambia');
  await T.aro('#modal .vv-chk'); await T.espera(1500);
  await T.tocar('#modal button:has-text("Guardar las sesiones")', { despues: 1500 });
  await T.ley(7, 'Quedó 3 de 3, pagado completo, y la caja no cambió'); await T.aro('#modal'); await T.espera(2600);
  await T.cierre('Plan corregido', 'En la ficha: «✓ Marcar sus sesiones», «🔗 Ya se hizo en una visita» o «🧩 Se hizo en varias visitas». Lo cobrado no cambia.');
}, { cfg: X.CFG, datos: D => {
  const ses = X.paquete('v5-paq').sesiones; ses[0].hecha = true; ses[0].fecha = '2026-12-08'; ses[0].atencionId = 'v5-a1';
  D.H({ action: 'pac', registro: { nombre: A, med: {}, planes: [X.paquete('v5-paq', ses)] } });
  X.at(D, 'v5-a1', A, '2026-12-08', { planId: 'v5-paq', planEtapa: 1, servicios: [{ nom: 'Blanqueamiento · sesión 1', cant: 1, precio: 234 }], total: 234, acuenta: 234, pagos: [{ metodo: 'QR', monto: 234 }] });
  X.ant(D, 'v5-ant', A, '2026-12-08', 466, 'v5-paq');
  X.at(D, 'v5-a2', A, '2026-12-10', { planId: 'v5-paq', servicios: [{ nom: 'Blanqueamiento · sesión 2', cant: 1, precio: 233 }], total: 233, acuenta: 233, metodo: 'Saldo a favor', pagos: [{ metodo: 'Saldo a favor', monto: 233 }] });
  X.at(D, 'v5-a3', A, '2026-12-12', { planId: 'v5-paq', servicios: [{ nom: 'Blanqueamiento · sesión 3', cant: 1, precio: 233 }], total: 233, acuenta: 233, metodo: 'Saldo a favor', pagos: [{ metodo: 'Saldo a favor', monto: 233 }] });
  D.H({ action: 'pac', registro: { nombre: B, med: {}, planes: [{ id: 'v5-pl2', nombre: 'Blanqueamiento', fecha: '2026-12-01', estado: 'activo', total: 700, notas: '', prof: 'Dra. Shirley', cuotas: [],
    sesiones: [{ n: 1, desc: 'Blanqueamiento', precio: 700, aparte: false, hecha: false, fecha: '', atencionId: '' }] }] } });
  X.at(D, 'v5-b1', B, '2026-12-01', { servicios: [{ nom: 'Blanqueamiento', cant: 1, precio: 700 }], total: 700, acuenta: 700, pagos: [{ metodo: 'QR', monto: 700 }] });
  X.at(D, 'v5-b2', B, '2026-12-05', { servicios: [{ nom: 'Blanqueamiento (2da sesión)', cant: 1, precio: 0 }], total: 0, acuenta: 0, pagos: [], metodo: '' });
  X.at(D, 'v5-b3', B, '2026-12-10', { servicios: [{ nom: 'Blanqueamiento (sesión 3)', cant: 1, precio: 0 }], total: 0, acuenta: 0, pagos: [], metodo: '' });
} }).catch(e => { console.error(e); process.exit(1); });
