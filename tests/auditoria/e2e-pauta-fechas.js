/* Pauta con tres fechas separadas (Jarvis, punto 3): «llegó» (primera visita), «se atendió» (facturado por fecha de
   atención) y «entró a la caja» (por fecha de pago, los mismos movimientos que Caja). Casos: pago posterior, anticipo del
   mismo mes, anticipo del mes anterior, saldo a favor parcial y pago mixto; nada se cuenta dos veces y la tabla por
   servicio usa la misma definición. Chromium real, datos ficticios dentro de la página. Sin red real.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-pauta-fechas.js */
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
  const v = server.ctx.leerVerif(); v.admin = server.ctx.shaHex('pf-duena-1'); server.ctx.guardarVerif(v);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true })).newPage();
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-11T16:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pf-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  const R = await P.evaluate(() => {
    const fb = (CFG.canales || []).find(c => /face/i.test(c)) || 'Facebook';
    const base = { hora: '10:00', profesional: 'Dra. Ficticia', canal: fb, celular: '70000001', cobrosPosteriores: [], cobroInicialFechado: true, ts: '2026-11-01T12:00:00Z' };
    const at = (id, pac, fecha, total, pagos, extra) => { const r = normalize(Object.assign({}, base, { id, paciente: pac, fecha, estado: 'Atendido', tipo: 'Nuevo',
      servicios: [{ nom: 'Tratamiento ficticio', cant: 1, precio: total }], total, acuenta: pagos.reduce((a, p) => a + p.monto, 0), pagos, metodo: pagos.length > 1 ? 'Mixto' : (pagos[0] || {}).metodo || '' }, extra || {}));
      r.saldo = Math.max(0, r.total - r.acuenta); DATA.push(r); return r; };
    const ant = (id, pac, fecha, m) => DATA.push(normalize(Object.assign({}, base, { id, paciente: pac, fecha, estado: 'Anticipo', servicios: [], total: 0, acuenta: m, saldo: 0, pagos: [{ metodo: 'QR', monto: m }], metodo: 'QR', anticipoPor: 'Recepción' })));
    /* A · visita de noviembre: 100 ese día y 400 el 1/12 */
    at('pa', 'Fecha Pago Posterior', '2026-11-20', 500, [{ metodo: 'QR', monto: 100 }, { metodo: 'Efectivo', monto: 400 }],
      { cobrosPosteriores: [{ id: 'cpa', fecha: '2026-12-01', metodo: 'Efectivo', monto: 400, registradoEn: '2026-12-01T14:00:00Z' }] });
    /* B · anticipo dos días antes de la primera visita, mismo mes, aplicado a esa consulta */
    ant('pb0', 'Fecha Anticipo Mismo Mes', '2026-11-03', 100); at('pb', 'Fecha Anticipo Mismo Mes', '2026-11-05', 100, [{ metodo: 'Saldo a favor', monto: 100 }]);
    /* C · anticipo del mes anterior a la primera visita */
    ant('pc0', 'Fecha Anticipo Mes Anterior', '2026-10-25', 300); at('pc', 'Fecha Anticipo Mes Anterior', '2026-11-10', 300, [{ metodo: 'Saldo a favor', monto: 300 }]);
    /* D · pago mixto */
    at('pd', 'Fecha Pago Mixto', '2026-11-12', 600, [{ metodo: 'QR', monto: 200 }, { metodo: 'Efectivo', monto: 400 }]);
    /* E · saldo a favor parcial + QR */
    ant('pe0', 'Fecha Favor Parcial', '2026-11-14', 200); at('pe', 'Fecha Favor Parcial', '2026-11-15', 500, [{ metodo: 'Saldo a favor', monto: 200 }, { metodo: 'QR', monto: 300 }]);
    saveLocal();
    const C = mdPautaCohortes(3), c = Object.keys(C.celdas).map(k => C.celdas[k]).filter(x => x.ym === '2026-11')[0];
    const pac = n => C.lista.find(P => P.nombre === n), sum = o => Object.keys(o).reduce((a, k) => a + o[k], 0);
    const nom = ['Fecha Pago Posterior', 'Fecha Anticipo Mismo Mes', 'Fecha Anticipo Mes Anterior', 'Fecha Pago Mixto', 'Fecha Favor Parcial'];
    const caja = filasCaja(DATA).filter(r => nom.includes(r.paciente)).reduce((a, r) => a + num(r.acuenta), 0);
    const cajaNov = filasCajaMes('2026-11').filter(r => nom.includes(r.paciente)).reduce((a, r) => a + num(r.acuenta), 0);
    const cajaDic = filasCajaMes('2026-12').filter(r => nom.includes(r.paciente)).reduce((a, r) => a + num(r.acuenta), 0);
    const D = mdPautaDatos(DATA.filter(r => (r.fecha || '') >= '2026-11-01' && (r.fecha || '') < '2026-12-01'), true);
    const dejo = n => (D.pacs.find(p => p.nombre === n) || {}).dejo;
    return { c: c && { n: c.n, m: c.m, tot: c.tot, fac: c.fac, red: c.red }, A: pac(nom[0]).cob, B: pac(nom[1]).cob, Cc: pac(nom[2]).cob, Dd: pac(nom[3]).cob, E: pac(nom[4]).cob,
      caja, cajaNov, cajaDic, dejo: nom.map(dejo), facs: nom.map(n => pac(n).fac), sumaCob: nom.map(n => sum(pac(n).cob)) };
  });
  OK('A pago posterior: 100 entró en noviembre y 400 en diciembre (no 500 en noviembre)', R.A['2026-11'] === 100 && R.A['2026-12'] === 400, R.A);
  OK('B anticipo del mismo mes: 100 una sola vez (ni 0 ni 200)', R.B['2026-11'] === 100 && Object.keys(R.B).length === 1, R.B);
  OK('C anticipo del mes anterior: los 300 van a su 1er mes (no se pierden ni se duplican)', R.Cc['2026-11'] === 300 && !R.Cc['2026-10'], R.Cc);
  OK('D pago mixto: 600', R.Dd['2026-11'] === 600, R.Dd);
  OK('E saldo a favor 200 + QR 300: 500 (el saldo a favor no se cuenta dos veces)', R.E['2026-11'] === 500 && Object.keys(R.E).length === 1, R.E);
  OK('la fila «llegaron en noviembre»: 5 nuevos, 1.600 el 1er mes, 400 el 2º, total 2.000', R.c && R.c.n === 5 && R.c.m[0] === 1600 && R.c.m[1] === 400 && R.c.tot === 2000, R.c);
  OK('«se atendió» (facturado) 2.000, aparte de la plata', R.c && R.c.fac === 2000 && R.facs.join() === '500,100,300,600,500', [R.c && R.c.fac, R.facs]);
  OK('cuadra con Caja: lo que entró de estos pacientes es 2.000 (1.600 en nov con el anticipo de oct, 400 en dic)', R.caja === 2000 && R.cajaDic === 400 && R.cajaNov === 1300, [R.caja, R.cajaNov, R.cajaDic]);
  OK('la tabla por servicio usa lo mismo: 500, 100, 300, 600, 500', R.dejo.join() === '500,100,300,600,500', R.dejo);
  /* la pestaña de la pauta (clave de pauta) muestra los nombres nuevos */
  await P.evaluate(() => { ROL = 'pauta'; MD_PT_N = 3; renderPautaTab(); });
  const txt = await P.evaluate(() => $('#pauta-box').innerText);
  OK('la tabla dice «Entró a la caja» y «Se atendió (facturado)»', /Entró a la caja/.test(txt) && /Se atendió/.test(txt) && /Llegó: el mes de su primera visita/.test(txt), txt.slice(0, 200));
  const [dl] = await Promise.all([P.waitForEvent('download'), P.evaluate(() => mdPautaCsv())]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  OK('el Excel tiene las mismas definiciones', /Total que entró a la caja;Se atendió \(facturado\)/.test(csv) && /Fecha Pago Posterior;2026-11-20;[^;]*;1;500;500/.test(csv), csv.split('\n').slice(0, 3));
  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('ninguna salida a la red real', red.length === 0, red.slice(0, 3));
  await b.close();
  console.log(fallas ? 'FALLAS: ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
