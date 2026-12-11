/* 📈 Informe semanal (pestaña de la dueña) y Sonri contestando con datos («¿cuánto debe…?», «¿quién debe?»,
   «¿quién no vuelve hace 6 meses?», «¿cómo vamos este mes?»). Todo se calcula en el panel: se verifica que no
   salga ningún pedido nuevo. Chromium real, .gs en memoria, datos ficticios, sin red.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-informe.js   (SHOT=prefijo para capturas) */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa', SHOT = process.env.SHOT;
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
const CID = SPA ? 'spadental' : 'cosmetic';
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(70), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('if-duena-1'); s.ctx.guardarVerif(v);
  const RealDate = Date;
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-10T15:00:00Z'])); } static now() { return new RealDate('2026-12-10T15:00:00Z').valueOf(); } };
  const at = (id, fecha, pac, serv, total, acuenta, extra) => {
    const r = Object.assign({ id, clinicaId: CID, fecha, hora: '10:00', paciente: pac, profesional: 'Dra. Ficticia', estado: 'Atendido', celular: '70000011',
      servicios: serv ? [{ nom: serv, cant: 1, precio: total }] : [], total, acuenta, saldo: total - acuenta, metodo: acuenta ? 'QR' : '', pagos: acuenta ? [{ metodo: 'QR', monto: acuenta }] : [],
      cobrosPosteriores: [], cobroInicialFechado: true, tipo: 'Recurrente', canal: '', ts: fecha + 'T14:00:00.000Z' }, extra || {});
    const res = s.handle({ action: 'save', registro: r }); if (!res.ok) console.log('save', id, res); };
  /* semana del 30/11 al 6/12 (la última completa el jueves 10/12) */
  at('a1', '2026-12-01', 'Paciente Nueva Uno', 'Blanqueamiento', 1000, 1000, { tipo: 'Nuevo', canal: 'Facebook' });
  at('a2', '2026-12-02', 'Paciente Nueva Dos', 'Blanqueamiento', 1000, 1000, { tipo: 'Nuevo', canal: 'Facebook' });
  at('a3', '2026-12-03', 'Paciente Vieja', 'Limpieza', 200, 200);
  at('a4', '2026-12-03', 'Paciente Nueva Tres', 'Blanqueamiento', 800, 500, { tipo: 'Nuevo', canal: 'Instagram' });
  at('a5', '2026-12-04', 'Paciente Falta', null, 0, 0, { estado: 'No asistió' });
  at('a6', '2026-12-04', 'Paciente Falta Dos', 'Ortodoncia', 0, 0, { estado: 'No asistió' });   /* con un servicio previsto: no cuenta como hecho */
  /* la semana anterior */
  at('b1', '2026-11-24', 'Paciente Vieja', 'Limpieza', 200, 200);
  at('b2', '2026-11-25', 'Paciente Otra', 'Limpieza', 200, 200);
  at('b3', '2026-11-26', 'Paciente Otra Mas', 'Restauración', 300, 300);
  /* deuda vieja, quien no vuelve, quien tiene cita */
  at('c1', '2026-09-10', 'Paciente Deudora Vieja', 'Endodoncia', 750, 500, { celular: '70000099' });
  at('c2', '2026-03-05', 'Paciente Olvidada', 'Limpieza', 200, 200);
  at('c3', '2026-04-10', 'Paciente Con Cita', 'Limpieza', 200, 200);
  at('c4', '2026-12-20', 'Paciente Con Cita', null, 0, 0, { estado: 'Agendada', origen: 'Programada' });
  at('c5', '2026-08-01', 'Paciente De Otra Doctora', 'Limpieza', 300, 100, { profesional: 'Dra. Otra' });
  /* una misma persona con Bs 10 viejos y Bs 2.000 de ayer: solo los Bs 10 son de más de 30 días */
  at('m1', '2026-10-01', 'Paciente Mixta', 'Consulta', 30, 20);
  at('m2', '2026-12-09', 'Paciente Mixta', 'Corona', 2000, 0);
  /* una semana (16 al 22/11) que solo tuvo el cobro de una visita anterior */
  at('ab', '2026-10-05', 'Paciente Abono', 'Implante', 300, 300, { pagos: [{ metodo: 'QR', monto: 300 }], cobrosPosteriores: [{ id: 'cpab1', fecha: '2026-11-18', metodo: 'QR', monto: 300, registradoEn: '2026-11-18T15:00:00.000Z' }] });
  /* para la revisión: un saldo mal anotado y un cobro sin su forma de pago */
  at('r1', '2026-11-10', 'Paciente Saldo Raro', 'Restauración', 300, 300, { saldo: 100 });
  at('r2', '2026-11-12', 'Paciente Sin Forma', 'Limpieza', 200, 200, { metodo: 'Mixto', pagos: [{ metodo: 'QR', monto: 100 }] });

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = [], red = []; P.on('pageerror', e => errs.push(e.message));
  await P.addInitScript(() => { window.ASIS_PRUEBA = true; });
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'), { panel: true })) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-10T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'if-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2200);
  await P.evaluate(() => pullServer()); await P.waitForTimeout(800);
  const pedidos0 = s.log.length;

  /* ---------- la pestaña ---------- */
  OK('la pestaña «📈 Informe» está en el menú de la dueña', await P.evaluate(() => { const b = document.querySelector('header nav button[data-v="informe"]'); return !!b && getComputedStyle(b).display !== 'none'; }));
  await P.evaluate(() => document.querySelector('header nav button[data-v="informe"]').click()); await P.waitForTimeout(500);
  const T = await P.evaluate(() => document.getElementById('inf-box').innerText);
  OK('muestra la última semana completa: del 30 de noviembre al 6 de diciembre', /Semana del 30 de noviembre al 6 de diciembre/.test(T), T.slice(0, 160));
  OK('facturado Bs 3.000 (▲ 329%) y caja Bs 2.700 (▲ 286%)', /Facturado\s*Bs 3\.000\s*▲ 329%/i.test(T) && /Caja\s*Bs 2\.700\s*▲ 286%/i.test(T), T.slice(0, 500));
  OK('3 nuevos: Facebook 2 · Instagram 1', /Nuevos\s*3\s*Facebook 2 · Instagram 1/i.test(T));
  OK('deben hoy Bs 2.860 entre 5 pacientes (toda la clínica)', /Deben hoy\s*Bs 2\.860\s*5 pacientes/i.test(T), (T.match(/Deben hoy[\s\S]{0,40}/i) || [''])[0]);
  OK('una «No asistió» con servicio previsto no entra en «Lo que más se hizo»', !/Ortodoncia/.test((T.match(/Lo que más se hizo[\s\S]*?Lo que se nota/i) || [''])[0]), (T.match(/Lo que más se hizo[\s\S]*?Lo que se nota/i) || [''])[0]);
  OK('lo que más se hizo: Blanqueamiento 3 contra 0', /Blanqueamiento\s*3\s*0/.test(T));
  OK('se nota: Blanqueamiento 3 contra 0 la anterior', /Blanqueamiento: 3 esta semana contra 0 la anterior/.test(T));
  OK('se nota: las 2 «No asistió» del viernes', /2 citas con «No asistió»; el viernes fueron 2/.test(T));
  OK('se nota: deuda vieja por saldo, no por persona (Bs 460 de 3 pacientes: la Mixta suma solo Bs 10)', /Deudas: Bs 460 de saldos con más de 30 días, de 3 pacientes/.test(T), (T.match(/Deudas:[^\n]*/) || [''])[0]);
  OK('tareas: recordatorio de saldo y confirmar citas', /Mandar recordatorio de saldo/.test(T) && /Confirmar las citas el día anterior/.test(T));
  OK('revisión: el saldo mal anotado y el cobro sin forma de pago', /Paciente Saldo Raro/.test(T) && /Paciente Sin Forma/.test(T) && /la forma de pago explica Bs 100/.test(T), (T.match(/Revisión[\s\S]{0,400}/) || [''])[0]);
  if (SHOT) await P.screenshot({ path: SHOT + '-informe' + (SPA ? '' : '-cos') + '.png', fullPage: true });
  await P.evaluate(() => infMover(-7)); await P.waitForTimeout(200);
  OK('◀ muestra la semana anterior', /Semana del 23 al 29 de noviembre/.test(await P.evaluate(() => document.getElementById('inf-box').innerText)));
  await P.evaluate(() => infMover(-7)); await P.waitForTimeout(200);
  const T3 = await P.evaluate(() => document.getElementById('inf-box').innerText);
  OK('una semana con solo un cobro: muestra la caja y dice que no hubo atenciones', /Semana del 16 al 22 de noviembre/.test(T3) && /Entraron Bs 300 a la caja por cobros de visitas anteriores; no hubo atenciones/.test(T3) && /Caja\s*Bs 300/i.test(T3), T3.slice(0, 300));
  await P.evaluate(() => infMover(7)); await P.evaluate(() => infMover(7)); await P.evaluate(() => infMover(7)); await P.waitForTimeout(200);
  OK('▶ no pasa de la última semana completa', /Semana del 30 de noviembre al 6 de diciembre/.test(await P.evaluate(() => document.getElementById('inf-box').innerText)));
  await P.evaluate(() => { const b = [...document.querySelectorAll('#inf-box .inf-caso')].find(x => /Saldo Raro/.test(x.textContent)); b.querySelector('button').click(); }); await P.waitForTimeout(400);
  OK('«Abrir» de un caso abre esa atención', await P.evaluate(() => { const o = document.getElementById('ov'); return !!o && o.classList.contains('on') && /Saldo Raro/.test(document.getElementById('modal').innerText); }));
  await P.evaluate(() => closeModal());

  /* ---------- Sonri ---------- */
  const preguntar = async q => { await P.evaluate(q => { asisAbrir('ayuda'); ASIS.q = q; asisPanelPintar(); }, q); await P.waitForTimeout(150);
    return P.evaluate(() => { const d = document.querySelector('#asis-panel .asis-dato'); return d ? d.innerText : ''; }); };
  let r = await preguntar('¿Cuánto debe deudora vieja?');
  OK('«¿cuánto debe…?»: Bs 250 de la endodoncia del 10/09', /Paciente Deudora Vieja debe Bs 250, de 1 visita: Endodoncia del 10\/09 \(Bs 250\)/.test(r), r);
  OK('…con Registrar pago, Ver ficha y WhatsApp', /Registrar pago/.test(r) && /Ver ficha/.test(r) && /WhatsApp/.test(r));
  if (SHOT) await P.locator('#asis-panel').screenshot({ path: SHOT + '-sonri-deuda' + (SPA ? '' : '-cos') + '.png' });
  await P.evaluate(() => { [...document.querySelectorAll('#asis-panel .asis-dato button')].find(x => /Registrar pago/.test(x.textContent)).click(); }); await P.waitForTimeout(400);
  OK('«Registrar pago» abre la ventana de pago de ese paciente', await P.evaluate(() => /Registrar pago/.test(document.getElementById('modal').innerText) && /Deudora Vieja/.test(document.getElementById('modal').innerText)));
  await P.evaluate(() => closeModal());
  r = await preguntar('cuanto debe paciente vieja');
  OK('un paciente que no debe: «no debe nada»', /Paciente Vieja no debe nada/.test(r), r);
  r = await preguntar('cuanto debe paciente nueva');
  OK('varios con ese nombre: los lista con lo que debe cada uno', /Encontré 3 pacientes/.test(r) && /Nueva Tres[\s\S]*debe Bs 300/.test(r), r);
  r = await preguntar('cuanto debe fulanito inexistente');
  OK('un nombre que no existe: lo dice', /No encuentro a «fulanito inexistente»/.test(r), r);
  r = await preguntar('¿quién debe?');
  OK('«¿quién debe?»: 5 pacientes, Bs 2.860, los que más deben', /Deben 5 pacientes, en total Bs 2\.860/.test(r) && /Nueva Tres/.test(r), r);
  r = await preguntar('quien no vuelve hace 6 meses');
  OK('«no vuelve hace 6 meses»: la olvidada, sin la que ya tiene cita', /Hay 1 paciente sin volver hace más de 6 meses/.test(r) && /Olvidada/.test(r) && !/Con Cita/.test(r), r);
  r = await preguntar('quien tenia limpieza y no vuelve hace 2 meses');
  OK('…con tratamiento: «limpieza» y 2 meses', /Hay 2 pacientes que se hicieron limpieza y sin volver hace más de 2 meses/.test(r) && /Olvidada/.test(r) && /Otra/.test(r) && !/Endodoncia/.test(r), r);
  if (SHOT) await P.locator('#asis-panel').screenshot({ path: SHOT + '-sonri-vuelve' + (SPA ? '' : '-cos') + '.png' });
  r = await preguntar('¿Cómo vamos este mes?');
  OK('«¿cómo vamos este mes?»: Bs 2.700 contra Bs 300 de noviembre a esta altura; cerró en Bs 1.200', /llevás Bs 2\.700 en caja y Bs 5\.000 facturado/.test(r) && /eran Bs 300 \(\+800%\)/.test(r) && /cerró con Bs 1\.500/.test(r), r);
  if (SHOT) await P.locator('#asis-panel').screenshot({ path: SHOT + '-sonri-mes' + (SPA ? '' : '-cos') + '.png' });
  r = await preguntar('reprogramar');
  OK('una pregunta de «cómo hago» sigue mostrando la ayuda de siempre', r === '' && await P.evaluate(() => document.querySelectorAll('#asis-panel .asis-pr').length > 0));
  await P.evaluate(() => asisCerrar());

  /* ---------- una doctora solo ve lo suyo ---------- */
  const doc = await P.evaluate(() => { const R0 = ROL, P0 = PROF_ACTUAL; ROL = 'doctora'; PROF_ACTUAL = 'Dra. Ficticia';
    const o = { otra: sonriResponder('cuanto debe paciente de otra doctora'), suya: sonriResponder('cuanto debe deudora vieja'), mes: sonriResponder('como vamos este mes'), deben: sonriResponder('quien debe') };
    ROL = R0; PROF_ACTUAL = P0; return o; });
  OK('doctora: no encuentra al paciente de otra doctora', /No encuentro/.test(doc.otra), doc.otra);
  OK('doctora: sí ve la deuda de su paciente', /debe <strong>Bs 250<\/strong>/.test(doc.suya));
  OK('doctora: los números de la clínica no', /son de la dueña y de recepción/.test(doc.mes));
  OK('doctora: «¿quién debe?» sin los de otra doctora', !/De Otra Doctora/.test(doc.deben) && /Deudora Vieja/.test(doc.deben));

  /* ---------- la pestaña abierta cuando cambia la semana ---------- */
  await P.clock.setSystemTime(new Date('2026-12-14T15:00:00Z'));   /* lunes 14/12 */
  await P.evaluate(() => { show('midia'); show('informe'); }); await P.waitForTimeout(300);
  OK('el lunes, al volver a la pestaña, pasa sola a la semana del 7 al 13', /Semana del 7 al 13 de diciembre/.test(await P.evaluate(() => document.getElementById('inf-box').innerText)));
  await P.evaluate(() => infMover(-7)); await P.clock.setSystemTime(new Date('2026-12-21T15:00:00Z'));
  await P.evaluate(() => { show('midia'); show('informe'); }); await P.waitForTimeout(300);
  OK('…pero si se eligió otra semana con ◀, la respeta', /Semana del 30 de noviembre al 6 de diciembre/.test(await P.evaluate(() => document.getElementById('inf-box').innerText)));
  OK('ni el informe ni Sonri mandaron pedidos nuevos', s.log.slice(pedidos0).every(x => ['list', 'cfgGet', 'info'].indexOf(x.action) >= 0), s.log.slice(pedidos0).map(x => x.action));
  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
