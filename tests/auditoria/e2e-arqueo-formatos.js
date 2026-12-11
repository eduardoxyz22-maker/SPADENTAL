/* Arqueo («Efectivo contado» en Caja): «1.500» es Bs 1.500, no Bs 1,50 (hallazgo de la auditoría del 11/12).
   Un solo lector para lo que se ve y lo que se guarda: 1500 · 1.500 · 1500,50 · 1.500,50 (y 1500.50) valen;
   lo ambiguo o mal agrupado y el vacío se rechazan sin convertirse en cero. El servidor guarda los mismos centavos.
   Chromium real, .gs real en memoria, datos ficticios, sin red.  Uso: PANEL=spa|cos node -r ./netguard.js e2e-arqueo-formatos.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const server = gsServer(GS); server.shimClaves = false; server.sesionDirecta = false;
  const v = server.ctx.leerVerif(); v.admin = server.ctx.shaHex('aq-duena-1'); server.ctx.guardarVerif(v);
  const filas = () => server.ctx.getSheetCierres()._rows.slice(1).map(f => ({ fecha: f[0], contado: f[2], esperado: f[3], diferencia: f[4] }));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'), { panel: true })) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-11T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'aq-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => { window.__toasts = []; const _t = toast; toast = function (m) { __toasts.push(String(m)); return _t.apply(this, arguments); };
    const r = normalize({ id: uid(), fecha: '2026-12-11', hora: '10:00', paciente: 'Paciente Ficticia Arqueo', profesional: 'Dra. Mirna', estado: 'Atendido', tipo: 'Recurrente',
      servicios: [{ nom: 'Ortodoncia', cant: 1, precio: 1500 }], total: 1500, acuenta: 1500, saldo: 0, metodo: 'Efectivo', pagos: [{ metodo: 'Efectivo', monto: 1500 }], ts: new Date().toISOString() });
    DATA.push(r); queue('save', r); saveLocal(); return flushQueue(); });
  await P.waitForTimeout(800);
  await P.evaluate(() => show('caja')); await P.waitForTimeout(500);
  OK('el día espera Bs 1.500 de efectivo', await P.evaluate(() => +$('#md-ci-esp').getAttribute('data-v')) === 1500);

  /* el lector, caso por caso */
  const L = await P.evaluate(() => ['1500', '1.500', '1500,50', '1.500,50', '1500.50', '0', '', '1,500', '1500,505', '15.0000', '1.50.0', 'abc', ' Bs 1.500 '].map(t => [t, mdLeerMonto(t)]));
  const val = t => (L.find(x => x[0] === t) || [])[1] || {};
  OK('1500 y 1.500 → Bs 1.500,00', val('1500').v === 1500 && val('1.500').v === 1500);
  OK('1500,50 y 1.500,50 → Bs 1.500,50', val('1500,50').v === 1500.5 && val('1.500,50').v === 1500.5);
  OK('1500.50 (punto con 2 cifras al final) → decimal: Bs 1.500,50', val('1500.50').v === 1500.5);
  OK('cero real es válido', val('0').ok === true && val('0').v === 0);
  OK('vacío no es válido (y no se vuelve cero)', val('').ok === false && val('').vacio === true);
  OK('ambiguo o mal agrupado no vale: 1,500 · 1500,505 · 15.0000 · 1.50.0 · abc', ['1,500', '1500,505', '15.0000', '1.50.0', 'abc'].every(t => val(t).ok === false), L.filter(x => !x[1].ok).map(x => x[0]));
  OK('«Bs 1.500» con espacios también es Bs 1.500', val(' Bs 1.500 ').v === 1500);

  /* en pantalla: lo que se ve es lo que se guarda */
  const escribir = async t => { await P.fill('#md-contado', t); await P.dispatchEvent('#md-contado', 'input'); await P.waitForTimeout(80);
    return P.evaluate(() => ({ msg: $('#md-ci-msg').textContent, luz: ['r', 'a', 'v'].filter(k => document.querySelector('#md-cierre .md-semaforo .' + k + '.on')).join('') })); };
  let e = await escribir('1.500');
  OK('escribir «1.500» con Bs 1.500 esperados: «Cuadra» (antes decía que faltaban Bs 1.498,50)', /Cuadra/.test(e.msg) && e.luz.indexOf('v') >= 0, e);
  e = await escribir('1.498,50');
  OK('«1.498,50»: «Faltan Bs 1.501,50»? no: faltan Bs 1,50', /Faltan Bs 1,50 en la caja/.test(e.msg), e);
  e = await escribir('1,500');
  OK('«1,500»: avisa que no lo entiende, sin semáforo', /No entiendo «1,500»/.test(e.msg) && e.luz === '', e);
  await P.click('#md-ci-btn'); await P.waitForTimeout(400);
  OK('y con «1,500» no se guarda ningún cierre', filas().length === 0 && await P.evaluate(() => __toasts.some(m => /No entiendo «1,500»/.test(m))), filas());
  await P.fill('#md-contado', ''); await P.click('#md-ci-btn'); await P.waitForTimeout(300);
  OK('vacío tampoco guarda', filas().length === 0);
  await escribir('1.500'); await P.click('#md-ci-btn'); await P.waitForTimeout(1500);
  const f = filas();
  OK('«1.500» se guarda en la hoja como contado 1500, esperado 1500, diferencia 0', f.length === 1 && f[0].contado === 1500 && f[0].esperado === 1500 && f[0].diferencia === 0, f);
  e = await P.evaluate(() => ({ txt: $('#md-cierre').innerText }));
  OK('al volver a leerlo, la tarjeta dice que cuadró', /cuadr/i.test(e.txt), e.txt.slice(0, 200));
  await escribir('1.500,50'); await P.click('#md-ci-btn'); await P.waitForTimeout(1500);
  const f2 = filas().slice(-1)[0];
  OK('«1.500,50» se guarda con sus centavos: contado 1500.5, diferencia 0.5', f2 && f2.contado === 1500.5 && f2.diferencia === 0.5, f2);

  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
