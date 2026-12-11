/* La barra de cobro (debajo de «Deja hoy / Saldo») y los botones «Todo / Mitad» con saldo a favor.
   Caso real (Cosmetic, 12/2026): total Bs 1.210, saldo a favor Bs 300, no dejó nada hoy. La píldora de la derecha
   decía «Después del saldo a favor debe Bs 910» pero la barra de la izquierda decía «Queda debiendo Bs 1.210» y el
   botón «Todo · Bs 1.210» (cobraba todo en mano y dejaba el saldo a favor sin usar). Ahora las dos dicen lo mismo
   que pasa al guardar. Chromium real, .gs real en memoria, pacientes ficticios. Sin red real.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-favor-barra.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const server = gsServer(GS); server.shimClaves = false;
  const v = server.ctx.leerVerif(); v.admin = server.ctx.shaHex('fb-duena-1'); server.ctx.guardarVerif(v);
  const RealDate = Date;
  server.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-10-23T16:00:00Z'])); } static now() { return new RealDate('2026-10-23T16:00:00Z').valueOf(); } };
  const ant = (id, pac, monto) => server.handle({ action: 'save', registro: { id, fecha: '2026-10-20', hora: '10:00', paciente: pac, profesional: '', estado: 'Anticipo', celular: '70000001',
    servicios: [], total: 0, acuenta: monto, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto }], anticipoPor: 'Dueña', cobrosPosteriores: [], ts: '2026-10-20T14:00:00.000Z' } });
  ant('fb-ant1', 'Paciente Favor Uno', 300);
  ant('fb-ant2', 'Paciente Favor Dos', 300);
  const reg = pac => server.handle({ action: 'list' }).registros.filter(r => r.paciente === pac && r.estado === 'Atendido');

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  P.on('pageerror', e => errs.push(e.message));
  P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-10-23T16:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'fb-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => pullServer()); await P.waitForTimeout(600);

  const nuevaAt = async (pac, precio) => {
    await P.click('nav button[data-v="atencion"]'); await P.evaluate(() => clearForm());
    if (!(await P.$eval('#f-prof', e => e.readOnly))) await P.fill('#f-prof', 'Dra. Ficticia');
    await P.fill('#f-paciente', pac); await P.dispatchEvent('#f-paciente', 'change'); await P.fill('#f-cel', '70011122');
    await P.evaluate(() => { var i = document.querySelector('#seg-canal input'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })) });
    await P.evaluate(p => { SRV = [{ nom: 'Re endodoncia ficticia', det: '', cant: 1, precio: p, lab: '', piezas: [] }]; renderSrv(); }, precio);
    await P.dispatchEvent('#srv-list .s-precio', 'input'); await P.waitForTimeout(250);
  };
  const vista = () => P.evaluate(() => {
    const r = document.querySelector('#md-rap'), bt = r ? [...r.querySelectorAll('button')] : [];
    return { est: (document.querySelector('#md-cobro .md-cobro-est') || {}).textContent || '', l: (document.querySelector('#md-cobro .md-cobro-l') || {}).textContent || '',
      todo: bt[0] ? bt[0].textContent : '', mitad: bt[1] ? bt[1].textContent : '', rapVisible: !!r && r.style.display !== 'none',
      pill: (document.querySelector('#pago-tag') || {}).textContent || '', total: $('#f-total').value, saldo: $('#f-saldo').value };
  });
  const rapido = async (k) => { await P.click('#md-rap button[data-r="' + k + '"]'); await P.waitForTimeout(250); };

  /* 1 · el caso de la foto: total 1.210, Bs 300 a favor, hoy no deja nada */
  await nuevaAt('Paciente Favor Uno', 1210);
  let x = await vista();
  OK('1 total 1.210 cargado', x.total == '1210', x.total);
  OK('1 la barra dice «Queda debiendo Bs 910 (después de usar Bs 300 de su saldo a favor)»', /Queda debiendo\s*Bs 910/.test(x.est) && /después de usar Bs 300 de su saldo a favor/.test(x.est) && /Recordatorios/.test(x.est), x.est);
  OK('1 ya no dice «Queda debiendo Bs 1.210»', !/1\.210/.test(x.est), x.est);
  OK('1 «Pagado Bs 300 de Bs 1.210» (lo que pone el saldo a favor)', /Pagado\s*Bs 300/.test(x.l) && /de\s*Bs 1\.210/.test(x.l), x.l);
  OK('1 los botones dicen «Todo · Bs 910» y «Mitad · Bs 455»', /Todo · Bs 910/.test(x.todo) && /Mitad · Bs 455/.test(x.mitad), [x.todo, x.mitad]);
  OK('1 la barra y la píldora de la derecha dicen lo mismo (910)', /Después del saldo a favor debe Bs 910/.test(x.pill), x.pill);

  /* 2 · «Todo» cobra en mano solo lo que falta: 910 */
  await rapido('todo'); x = await vista();
  OK('2 «Todo» pone 910 en «Deja hoy»', await P.evaluate(() => num($('#f-acuenta').value)) === 910);
  OK('2 «✓ Queda pagado con lo de hoy y Bs 300 de su saldo a favor»', /Queda pagado con lo de hoy y Bs 300 de su saldo a favor/.test(x.est), x.est);
  OK('2 la barra llega a «Pagado Bs 1.210 de Bs 1.210»', /Pagado\s*Bs 1\.210/.test(x.l), x.l);

  /* 3 · «Mitad» = 455 → debe 455 después del saldo a favor */
  await rapido('mitad'); x = await vista();
  OK('3 «Mitad» pone 455 y la barra dice que queda debiendo Bs 455', await P.evaluate(() => num($('#f-acuenta').value)) === 455 && /Queda debiendo\s*Bs 455/.test(x.est) && /Bs 300 de su saldo a favor/.test(x.est), x.est);

  /* 4 · «Nada» y guardar: en la hoja queda debiendo 910, con 300 pagados con saldo a favor (lo mismo que decía la barra) */
  await rapido('nada');
  await P.click('#btn-save'); await P.waitForTimeout(1500);
  const modal = await P.evaluate(() => (document.querySelector('#modal') || {}).innerText || '');
  OK('4 el comprobante dice «Descontado de su saldo a favor: Bs 300»', /saldo a favor[^\n]*Bs 300/i.test(modal), modal.slice(0, 300));
  OK('4 arriba dice «Bs 300 de su saldo a favor», no «Bs 300 cobrado» (hoy no dejó nada)', /Paciente Favor Uno · Bs 300 de su saldo a favor/.test(modal) && !/Bs 300 cobrado/.test(modal), (modal.match(/Paciente Favor Uno[^\n]*/) || [''])[0]);
  OK('4 el comprobante dice que debe Bs 910', /(debe|saldo)[^\n]{0,40}Bs 910|Bs 910[^\n]{0,20}(pendiente|debe)/i.test(modal), (modal.match(/.{0,40}910.{0,40}/g) || []));
  await P.evaluate(() => { try { closeModal() } catch (e) {} });
  const r1 = reg('Paciente Favor Uno');
  OK('4 en la hoja: saldo 910, pagado 300 con «Saldo a favor»', r1.length === 1 && r1[0].saldo === 910 && r1[0].acuenta === 300 && JSON.stringify(r1[0].pagos).includes('Saldo a favor'), r1.map(r => [r.total, r.acuenta, r.saldo, r.pagos]));
  OK('4 aparece en Recordatorios › Saldos con Bs 910', await P.evaluate(() => { const d = (typeof deudasDe === 'function') ? deudasDe('Paciente Favor Uno') : null; return !d || JSON.stringify(d).includes('910'); }));
  OK('4 la caja de hoy no suma los 300 del saldo a favor (ya entraron el 20/10)', await P.evaluate(() => totalCobros(filasCajaDia('2026-10-23'))) === 0);

  /* 5 · el saldo a favor alcanza: total 200 con 300 a favor → sin botones de cobro, «Queda pagado con su saldo a favor (Bs 200)» */
  await nuevaAt('Paciente Favor Dos', 200); x = await vista();
  OK('5 «✓ Queda pagado con su saldo a favor (Bs 200)»', /Queda pagado con su saldo a favor \(Bs 200\)/.test(x.est), x.est);
  OK('5 no muestra «Todo / Mitad» (no tiene que poner nada en mano)', !x.rapVisible, [x.todo, x.rapVisible]);

  /* 6 · sin saldo a favor: todo como antes */
  await nuevaAt('Paciente Sin Favor', 500); x = await vista();
  OK('6 sin saldo a favor: «Queda debiendo Bs 500» sin la aclaración', /Queda debiendo\s*Bs 500/.test(x.est) && !/saldo a favor/.test(x.est), x.est);
  OK('6 «Todo · Bs 500»', /Todo · Bs 500/.test(x.todo), x.todo);
  await rapido('todo'); x = await vista();
  OK('6 «Todo» → «✓ Pagado completo»', /Pagado completo/.test(x.est), x.est);

  /* 7 · editar una atención que ya estaba atendida: el saldo a favor NO se aplica solo → la barra no lo cuenta */
  await P.evaluate(() => { show('atencion'); loadForm(DATA.filter(r => r.paciente === 'Paciente Favor Uno' && r.estado === 'Atendido')[0]); }); await P.waitForTimeout(300);
  x = await vista();
  OK('7 al editar, la barra no vuelve a descontar saldo a favor', !/después de usar/.test(x.est), x.est);

  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('ninguna salida a la red real', red.length === 0, red.slice(0, 3));
  await b.close();
  console.log(fallas ? 'FALLAS: ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
