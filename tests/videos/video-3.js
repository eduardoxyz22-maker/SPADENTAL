/* Video 3 · Cómo armar un tratamiento por etapas (plan rápido). Uso: node -r ../auditoria/netguard.js video-3.js spa|cos */
const { grabar } = require('./rec.js');
const CLI = process.argv[2] || 'spa';
const PAC = 'Ana Cuéllar';
grabar(3, CLI, async T => {
  const { P } = T;
  await T.entrar('video-equipo-1');
  await T.portada('Cómo armar un tratamiento por etapas', 'Por ejemplo, una ortodoncia: el precio, lo que deja hoy y las cuotas. El panel arma solo el calendario y las etapas.', 'para recepción y las doctoras');
  await T.ley(1, 'Tocá 🔍 y buscá al paciente', 'Escribí parte del nombre');
  await T.tocar('#nav-buscar'); await T.escribir('#bsq', 'Ana Cu', { delay: 110 });
  await T.tocar('#bsq-res .rem .btn');
  await T.ley(2, 'En su ficha, tocá «🦷 Planes»');
  await T.tocar('#modal button:has-text("Planes")');
  await T.ley(3, 'Tocá «＋ Crear plan de tratamiento»');
  await T.tocar('#modal button:has-text("Crear plan de tratamiento")', { despues: 900 });
  await T.ley(4, 'El tratamiento y el precio total', 'Ortodoncia ya viene puesto; se puede escribir otro');
  await T.aro('#pr-nom'); await T.espera(1200);
  await T.escribir('#pr-tot', '6900');
  await T.ley(5, '¿Deja algo hoy? Ponelo en «Hoy deja»', 'Si hoy no paga, dejalo vacío');
  await T.escribir('#pr-ini', '900');
  await T.ley(6, 'El resto, en cuántas cuotas (una por mes)', 'En ortodoncia, también cuántos controles mensuales');
  await T.escribir('#pr-ncu', '12'); await T.aro('#pr-nses'); await T.espera(1400);
  await T.ley(7, 'Abajo ves cómo va a quedar, antes de guardar', 'Cuotas con sus fechas y las etapas. Si un número no tiene sentido, no te deja');
  await T.aro('#pr-res'); await P.evaluate(() => { const m = document.querySelector('#modal'); m.scrollTop = m.scrollHeight; }); await T.espera(3600);
  await T.ley(8, 'Tocá «💾 Crear plan»');
  await T.tocar('#pr-ok', { despues: 1000 });
  await T.ley(9, 'Se abre el cobro de lo de hoy, con el monto puesto', 'Marcá cómo pagó y tocá «Guardar pago»: entra a la caja');
  await T.aro('#an-monto'); await T.espera(1500);
  await T.tocar('#an-seg label:has(input[value="QR"])');
  await T.tocar('#modal button:has-text("Guardar pago")', { despues: 1400 });
  await P.evaluate(n => { try { closeModal() } catch (e) {} verPlan(n, planesDe(n)[0].id); }, PAC); await T.espera(800);
  await T.ley(10, 'Listo: el plan con lo pagado y lo que falta', 'Se ven las próximas etapas y cuotas; «Ver todas» muestra el resto');
  await T.aro('#modal .md-pl-cuentas, #modal .kpis, #modal h3'); await T.espera(3200);
  await T.ley(11, 'Cuando vuelve: «✓ Marcar realizada»', 'Elegís quién la hizo y guardás. La etapa queda marcada');
  await T.tocar('#modal button:has-text("Marcar realizada")', { despues: 1000 });
  await T.tocar('#modal button:has-text("Guardar sesión realizada")', { despues: 1500 });
  await T.cierre('Plan armado', 'Paciente → 🦷 Planes → «Crear plan»: el precio, lo que deja hoy y las cuotas. Para etapas con precios distintos, «Más opciones».');
}, {
  datos: D => {
    D.H({ action: 'save', registro: { id: 'vid3-a1', clinicaId: D.CID, fecha: '2026-11-22', hora: '10:00', paciente: PAC, profesional: 'Dra. Shirley', estado: 'Atendido', tipo: 'Nuevo', canal: 'Instagram', celular: '70012345',
      servicios: [{ nom: 'Consulta / Valoración', cant: 1, precio: 150 }], total: 150, acuenta: 150, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 150 }], cobrosPosteriores: [], cobroInicialFechado: true, ts: '2026-11-22T14:00:00Z' } });
  }
}).catch(e => { console.error(e); process.exit(1); });
