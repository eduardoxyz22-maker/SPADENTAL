/* Video 4 · Cómo marcar las sesiones de un paquete. Uso: node -r ../auditoria/netguard.js video-4.js spa|cos */
const { grabar } = require('./rec.js'); const X = require('./datos.js');
const PAC = 'Mario Justiniano';
grabar(4, process.argv[2] || 'spa', async T => {
  const { P } = T;
  await T.entrar('video-doc-1');
  await T.portada('Cómo marcar las sesiones de un paquete', 'El paciente ya compró el paquete y vuelve para la sesión 2 y la 3.', 'para las doctoras');
  await T.ley(1, 'Tocá «Nueva atención»', 'Como cualquier visita');
  await T.tocar('nav button[data-v="atencion"]', { despues: 800 });
  await T.ley(2, 'Escribí su nombre', 'Si ya vino, el celular y el canal se completan solos');
  await T.escribir('#f-paciente', PAC, { delay: 80, despues: 1200 });
  await T.ley(3, 'En «Servicios», tocá «📦 Sesión de un paquete o plan»');
  await T.tocar('#btn-paq-srv', { despues: 900 });
  await T.ley(4, 'Ya sabe que es la sesión 2… y que está pagada', 'Tocá «✓ Hoy es esta sesión»');
  await T.aro('#modal .ses, #modal div[style*="border"]'); await T.espera(1500);
  await T.tocar('#modal button:has-text("Hoy es esta sesión")', { despues: 1000 });
  await T.ley(5, 'Tocá «Guardar atención»', 'No hace falta cobrar de nuevo');
  await T.tocar('#btn-save', { despues: 1800 });
  await P.evaluate(n => { try { closeModal() } catch (e) {} verPlan(n, planesDe(n)[0].id); }, PAC); await T.espera(900);
  await T.ley(6, 'El paquete muestra 2 de 3 y sus cuentas', 'Desde la ficha también está «✓ Marcar realizada»');
  await T.aro('#modal'); await T.espera(3200);
  await T.cierre('Sesión marcada', 'Nueva atención → paciente → «📦 Sesión de un paquete o plan» → «Hoy es esta sesión» → Guardar. O desde la ficha: «Marcar realizada».');
}, { cfg: X.CFG, datos: D => {
  const ses = X.paquete('v4-paq').sesiones; ses[0].hecha = true; ses[0].fecha = '2026-12-08'; ses[0].atencionId = 'v4-a1';
  D.H({ action: 'pac', registro: { nombre: PAC, med: {}, planes: [X.paquete('v4-paq', ses)] } });
  X.at(D, 'v4-a1', PAC, '2026-12-08', { planId: 'v4-paq', planEtapa: 1, servicios: [{ nom: 'Blanqueamiento · sesión 1', cant: 1, precio: 234 }], total: 234, acuenta: 234, pagos: [{ metodo: 'QR', monto: 234 }] });
  X.ant(D, 'v4-ant', PAC, '2026-12-08', 466, 'v4-paq');
} }).catch(e => { console.error(e); process.exit(1); });
