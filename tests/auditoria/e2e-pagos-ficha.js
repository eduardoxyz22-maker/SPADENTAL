/* Ficha del paciente · sección «Pagos»: todos los pagos en orden (el del día de cada atención, los pagos
   posteriores con su fecha, lo pagado con saldo a favor y los anticipos), el total pagado y «Ver todos».
   Chromium real, .gs real en memoria, datos ficticios, sin red. Uso: PANEL=spa|cos node -r ./netguard.js e2e-pagos-ficha.js */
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
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('pf-duena-1'); s.ctx.guardarVerif(v);
  const PAC = 'Paciente Ficticia Pagos';
  const at = o => s.handle({ action: 'save', registro: Object.assign({ clinicaId: CID, hora: '10:00', paciente: PAC, profesional: 'Dra. Ficticia', estado: 'Atendido', celular: '70000009', cobrosPosteriores: [], cobroInicialFechado: true }, o) });
  at({ id: 'pf-a1', fecha: '2026-10-01', servicios: [{ nom: 'Corona', cant: 1, precio: 1000 }], total: 1000, acuenta: 750, saldo: 250, metodo: 'Mixto',
    pagos: [{ metodo: 'QR', monto: 450 }, { metodo: 'Efectivo', monto: 300 }],
    cobrosPosteriores: [{ id: 'pf-c1', fecha: '2026-10-05', metodo: 'Efectivo', monto: 300 }, { id: 'pf-c2', fecha: '2026-10-12', metodo: 'QR', monto: 200 }] });
  at({ id: 'pf-ant', fecha: '2026-10-03', estado: 'Anticipo', servicios: [], total: 0, acuenta: 300, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 300 }], anticipoPor: 'Dueña', profesional: '' });
  at({ id: 'pf-a2', fecha: '2026-10-10', servicios: [{ nom: 'Limpieza', cant: 1, precio: 150 }], total: 150, acuenta: 150, saldo: 0, metodo: 'Mixto', pagos: [{ metodo: 'Saldo a favor', monto: 100 }, { metodo: 'QR', monto: 50 }] });
  at({ id: 'pf-a3', fecha: '2026-10-15', servicios: [{ nom: 'Consulta', cant: 1, precio: 30 }], total: 30, acuenta: 30, saldo: 0, metodo: 'Efectivo', pagos: [{ metodo: 'Efectivo', monto: 30 }] });
  at({ id: 'pf-a4', fecha: '2026-10-16', servicios: [{ nom: 'Consulta', cant: 1, precio: 30 }], total: 30, acuenta: 30, saldo: 0, metodo: 'Efectivo', pagos: [{ metodo: 'Efectivo', monto: 30 }] });

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = [], red = []; P.on('pageerror', e => errs.push(e.message));
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-11-20T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pf-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2200);
  await P.evaluate(() => pullServer()); await P.waitForTimeout(600);
  await P.evaluate(n => verPaciente(n), PAC); await P.waitForTimeout(400);
  const r = await P.evaluate(() => {
    const h = document.getElementById('pac-pagos'); if (!h) return null;
    const res = h.nextElementSibling.textContent;
    const tablas = [...document.querySelectorAll('#modal table')].filter(t => /Cómo pagó/.test(t.textContent));
    const filas = t => [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
    const det = document.querySelector('#modal details');
    return { res, vis: filas(tablas[0]), ocultas: tablas[1] ? filas(tablas[1]) : [], det: det ? det.querySelector('summary').textContent : '' };
  });
  OK('la ficha tiene la sección «Pagos»', !!r, r);
  OK('total: pagó Bs 1.160 · además Bs 100 con saldo a favor · 8 pagos', r && /Pagó en total Bs 1\.160/.test(r.res) && /100 con saldo a favor/.test(r.res) && /8 pagos/.test(r.res), r && r.res);
  const todas = r ? r.vis.concat(r.ocultas) : [];
  OK('ordenados del más nuevo al más viejo', JSON.stringify(todas.map(f => f[0])) === JSON.stringify(['16/10', '15/10', '12/10', '10/10', '10/10', '05/10', '03/10', '01/10']), todas.map(f => f[0]));
  OK('pago posterior con su fecha real y su forma', todas.some(f => f[0] === '12/10' && f[1] === '200' && f[2] === 'QR' && /lo que debía de la atención del 01\/10/.test(f[3])), todas[2]);
  OK('el día de la atención: solo lo de ese día (QR 250), sin los posteriores', todas.some(f => f[0] === '01/10' && f[1] === '250' && f[2] === 'QR'), todas[7]);
  OK('lo pagado con saldo a favor aparece aparte', todas.some(f => f[1] === '100' && /Saldo a favor/.test(f[2])) && todas.some(f => f[0] === '10/10' && f[1] === '50' && f[2] === 'QR'), todas.filter(f => f[0] === '10/10'));
  OK('el anticipo también', todas.some(f => f[0] === '03/10' && f[1] === '300' && /Anticipo/.test(f[3])));
  OK('se ven los últimos 6 y el resto en «Ver todos los pagos (8)»', r && r.vis.length === 6 && r.ocultas.length === 2 && /Ver todos los pagos \(8\)/.test(r.det), r && [r.vis.length, r.ocultas.length, r.det]);
  if (SHOT) { await P.evaluate(() => document.getElementById('pac-pagos').scrollIntoView({ block: 'start' })); await P.waitForTimeout(200); await P.locator('#modal').screenshot({ path: SHOT + (SPA ? '' : '-cos') + '.png' }); }
  await P.evaluate(() => { const tr = [...document.querySelectorAll('#modal table')].filter(t => /Cómo pagó/.test(t.textContent))[0].querySelector('tbody tr'); tr.click(); });
  await P.waitForTimeout(300);
  OK('tocar un pago abre su atención', await P.evaluate(() => /Cobro/.test(document.getElementById('modal').textContent)));
  /* un paciente sin pagos no muestra la sección */
  s.handle({ action: 'save', registro: { id: 'pf-cita', clinicaId: CID, fecha: '2026-11-25', hora: '10:00', paciente: 'Paciente Sin Pagos', profesional: 'Dra. Ficticia', estado: 'Agendada', celular: '70000010', servicios: [], total: 0, acuenta: 0, saldo: 0, cobrosPosteriores: [] } });
  await P.evaluate(() => { closeModal(); return pullServer(); }); await P.waitForTimeout(500);
  await P.evaluate(() => verPaciente('Paciente Sin Pagos')); await P.waitForTimeout(300);
  OK('sin pagos: no aparece la sección', await P.evaluate(() => !document.getElementById('pac-pagos')));
  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
