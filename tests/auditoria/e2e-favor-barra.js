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
  /* el caso de Nercy: dos anticipos (300 + 650) a cuenta de la re endodoncia */
  ant('fb-ant3a', 'Paciente Favor Tres', 300); ant('fb-ant3b', 'Paciente Favor Tres', 650);
  ant('fb-ant4', 'Paciente Favor Cuatro', 300);
  ant('fb-ant5a', 'Paciente Favor Cinco', 300); ant('fb-ant5b', 'Paciente Favor Cinco', 650);
  /* …y como quedó guardada su atención: 950 en QR (lo que ya había dejado) + 260 del saldo a favor */
  server.handle({ action: 'save', registro: { id: 'fb-at5', fecha: '2026-10-22', hora: '17:00', paciente: 'Paciente Favor Cinco', profesional: 'Dra. Ficticia', estado: 'Atendido', celular: '70000001',
    tipo: 'Recurrente', servicios: [{ nom: 'Re endodoncia ficticia', cant: 1, precio: 1210 }], total: 1210, acuenta: 1210, saldo: 0, metodo: 'Mixto',
    pagos: [{ metodo: 'QR', monto: 950 }, { metodo: 'Saldo a favor', monto: 260 }], cobrosPosteriores: [], cobroInicialFechado: true, ts: '2026-10-22T21:00:00.000Z' } });
  const reg = pac => server.handle({ action: 'list' }).registros.filter(r => r.paciente === pac && r.estado === 'Atendido');

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  P.on('pageerror', e => errs.push(e.message));
  const dialogos = []; P.resp = true;
  P.on('dialog', d => { dialogos.push({ t: d.type(), m: d.message() }); if (d.type() === 'prompt') return d.accept('prueba'); return P.resp ? d.accept() : d.dismiss(); });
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
    return { est: [...document.querySelectorAll('#md-cobro .md-cobro-est')].map(e => e.textContent).join(' | '), l: (document.querySelector('#md-cobro .md-cobro-l') || {}).textContent || '',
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

  const atTodas = pac => server.handle({ action: 'list' }).registros.filter(r => r.paciente === pac);
  const credito = pac => P.evaluate(p => creditoPara(p, ''), pac);

  /* 8 · el caso de Nercy: tiene 950 a favor, total 1.210 y anotan 950 en QR (lo mismo que ya dejó) */
  await nuevaAt('Paciente Favor Tres', 1210);
  await P.fill('#f-acuenta', '950'); await P.dispatchEvent('#f-acuenta', 'input');
  await P.evaluate(() => { setRadio('metodo', 'QR'); recalcSaldo() }); await P.waitForTimeout(200);
  x = await vista();
  OK('8 mientras escribe: «en Deja hoy va solo la plata nueva… tocá Todo · Bs 260»', /va solo la plata nueva/.test(x.est) && /Todo · Bs 260/.test(x.est), x.est);
  dialogos.length = 0; P.resp = false;
  await P.click('#btn-save'); await P.waitForTimeout(800);
  OK('8 al guardar pregunta si es plata NUEVA que entra hoy', dialogos.some(d => d.t === 'confirm' && /tiene Bs 950 de saldo a favor/.test(d.m) && /plata NUEVA/.test(d.m)), dialogos.map(d => d.m.slice(0, 80)));
  OK('8 «Cancelar»: no guarda, pone 0 en «Deja hoy»', atTodas('Paciente Favor Tres').filter(r => r.estado === 'Atendido').length === 0 && await P.evaluate(() => num($('#f-acuenta').value)) === 0);
  x = await vista();
  OK('8 y la barra dice «Queda debiendo Bs 260 (después de usar Bs 950…)»', /Queda debiendo\s*Bs 260/.test(x.est) && /Bs 950 de su saldo a favor/.test(x.est), x.est);
  P.resp = true; dialogos.length = 0;
  await P.click('#btn-save'); await P.waitForTimeout(1500); await P.evaluate(() => { try { closeModal() } catch (e) {} });
  let r3 = reg('Paciente Favor Tres');
  OK('8 guardado: debe 260, pagó 950 con saldo a favor, nada en QR', r3.length === 1 && r3[0].saldo === 260 && r3[0].acuenta === 950 && JSON.stringify(r3[0].pagos) === JSON.stringify([{ metodo: 'Saldo a favor', monto: 950 }]), r3.map(r => [r.acuenta, r.saldo, r.pagos]));
  OK('8 no volvió a preguntar (Deja hoy en 0)', !dialogos.some(d => /plata NUEVA/.test(d.m)));
  OK('8 le queda Bs 0 a favor y la caja de hoy no suma nada', await credito('Paciente Favor Tres') === 0 && await P.evaluate(() => totalCobros(filasCajaDia('2026-10-23'))) === 0);

  /* 9 · si de verdad pagó en mano además (Aceptar): se guarda como lo anotaron */
  await nuevaAt('Paciente Favor Cuatro', 500);
  await P.fill('#f-acuenta', '500'); await P.dispatchEvent('#f-acuenta', 'input');
  await P.evaluate(() => { setRadio('metodo', 'Efectivo'); recalcSaldo() });
  dialogos.length = 0; P.resp = true;
  await P.click('#btn-save'); await P.waitForTimeout(1500); await P.evaluate(() => { try { closeModal() } catch (e) {} });
  const r4 = reg('Paciente Favor Cuatro');
  OK('9 «Aceptar»: pagó 500 en efectivo, el saldo a favor (300) queda sin tocar', dialogos.some(d => /plata NUEVA/.test(d.m)) && r4.length === 1 && r4[0].acuenta === 500 && r4[0].saldo === 0 && await credito('Paciente Favor Cuatro') === 300, r4.map(r => [r.acuenta, r.saldo, r.pagos]));

  /* 10 · paga en mano solo lo que falta: no pregunta */
  ant('fb-ant6', 'Paciente Favor Seis', 300); await P.evaluate(() => pullServer()); await P.waitForTimeout(600);
  await nuevaAt('Paciente Favor Seis', 1000); await rapido('todo');
  await P.evaluate(() => { setRadio('metodo', 'Efectivo'); recalcSaldo() });
  dialogos.length = 0;
  await P.click('#btn-save'); await P.waitForTimeout(1500); await P.evaluate(() => { try { closeModal() } catch (e) {} });
  const r6 = reg('Paciente Favor Seis');
  OK('10 «Todo · Bs 700» + 300 a favor: no pregunta y queda pagado', !dialogos.some(d => /plata NUEVA/.test(d.m)) && r6.length === 1 && r6[0].saldo === 0 && r6[0].acuenta === 1000, r6.map(r => [r.acuenta, r.saldo, r.pagos]));

  /* 11 · corregir el cobro a 0 (lo de QR era el anticipo): usa solo el saldo a favor que le queda → debe 260 */
  const caja22 = await P.evaluate(() => totalCobros(filasCajaDia('2026-10-22'))), cajaHoy = await P.evaluate(() => totalCobros(filasCajaDia('2026-10-23')));
  OK('11 antes: debe 0 y le quedan Bs 690 a favor sin usar', await credito('Paciente Favor Cinco') === 690);
  await P.evaluate(() => corregirCobro('fb-at5')); await P.waitForTimeout(300);
  await P.fill('#cc-monto', '0'); await P.evaluate(() => { const i = document.querySelector('input[name="ccmet"][value="QR"]'); i.checked = true; i.dispatchEvent(new Event('change')) });
  await P.fill('#cc-motivo', 'lo de QR era el anticipo');
  await P.evaluate(() => revisarCorreccion()); await P.waitForTimeout(200);
  const rev = await P.evaluate(() => $('#cc-rev').innerText);
  OK('11 al revisar avisa que se descuentan Bs 690 del saldo a favor → queda debiendo Bs 260', /se descuentan Bs 690/.test(rev) && /queda debiendo Bs 260/.test(rev), rev);
  await P.evaluate(() => confirmarCorreccion()); await P.waitForTimeout(2500); await P.evaluate(() => { try { closeModal() } catch (e) {} });
  const r5 = reg('Paciente Favor Cinco')[0];
  OK('11 en la hoja: debe 260, pagó 950 con saldo a favor, nada en QR', r5 && r5.saldo === 260 && r5.acuenta === 950 && JSON.stringify(r5.pagos) === JSON.stringify([{ metodo: 'Saldo a favor', monto: 950 }]), r5 && [r5.acuenta, r5.saldo, r5.pagos]);
  OK('11 le queda Bs 0 a favor', await credito('Paciente Favor Cinco') === 0);
  OK('11 la caja del 22 bajó 950 (el QR doble) y la de hoy no cambió', await P.evaluate(() => totalCobros(filasCajaDia('2026-10-22'))) === caja22 - 950 && await P.evaluate(() => totalCobros(filasCajaDia('2026-10-23'))) === cajaHoy, [caja22, cajaHoy, await P.evaluate(() => totalCobros(filasCajaDia('2026-10-22')))]);

  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('ninguna salida a la red real', red.length === 0, red.slice(0, 3));
  await b.close();
  console.log(fallas ? 'FALLAS: ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
