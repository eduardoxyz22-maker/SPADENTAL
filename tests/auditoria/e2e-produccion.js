/* Producción = solo lo atendido (auditoría del 11/12): una cita prevista, una cancelada, una «No asistió» con un servicio
   previsto de Bs 400 y una ficha nueva que nunca vino siguen visibles donde corresponde, pero no suman pacientes
   atendidos, servicios, facturación ni origen en el Panel, el Informe del mes (PDF) ni el Excel. La tasa de asistencia
   da lo mismo en el Panel y en el PDF cuando una cita se reprogramó y la nueva se atendió.
   Chromium real, .gs en memoria, datos ficticios, sin red.  Uso: PANEL=spa|cos node -r ./netguard.js e2e-produccion.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
const CID = SPA ? 'spadental' : 'cosmetic';
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('pr-duena-1'); s.ctx.guardarVerif(v);
  const RealDate = Date;
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-11T15:00:00Z'])); } static now() { return new RealDate('2026-12-11T15:00:00Z').valueOf(); } };
  const at = (id, fecha, pac, estado, serv, precio, total, acuenta, extra) => { const r = Object.assign({ id, clinicaId: CID, fecha, hora: '10:00', paciente: pac, profesional: 'Dra. Ficticia', estado, celular: '70000021',
    servicios: serv ? [{ nom: serv, cant: 1, precio }] : [], total, acuenta, saldo: total - acuenta, metodo: acuenta ? 'QR' : '', pagos: acuenta ? [{ metodo: 'QR', monto: acuenta }] : [],
    cobrosPosteriores: [], cobroInicialFechado: true, tipo: 'Recurrente', canal: '', origen: 'Programada', ts: fecha + 'T14:00:00.000Z' }, extra || {});
    const res = s.handle({ action: 'save', registro: r }); if (!res.ok) console.log('save', id, res); };
  at('e1', '2026-12-02', 'Paciente Efectiva', 'Atendido', 'Limpieza', 200, 200, 200, { tipo: 'Nuevo', canal: 'Facebook', origen: 'Espontánea' });
  at('e2', '2026-12-20', 'Paciente Futura', 'Agendada', 'Blanqueamiento', 800, 0, 0);
  at('e3', '2026-12-03', 'Paciente Cancela', 'Canceló', 'Corona', 600, 0, 0);
  at('e4', '2026-12-04', 'Paciente Falta', 'No asistió', 'Implante', 400, 0, 0);
  at('e5', '2026-12-05', 'Paciente Nunca Vino', 'No asistió', 'Consulta', 50, 0, 0, { tipo: 'Nuevo', canal: 'Instagram' });
  at('r1', '2026-12-06', 'Paciente Repro', 'Reprogramó', 'Control', 100, 0, 0);
  at('r2', '2026-12-08', 'Paciente Repro', 'Atendido', 'Control', 100, 100, 100);

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = [], red = []; P.on('pageerror', e => errs.push(e.message));
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-11T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pr-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => pullServer()); await P.waitForTimeout(800);
  OK('las 7 filas están en el panel (nada se borra)', await P.evaluate(() => ['e1', 'e2', 'e3', 'e4', 'e5', 'r1', 'r2'].every(id => DATA.some(r => r.id === id))));

  /* ---------- Panel (diciembre) ---------- */
  await P.evaluate(() => { show('panel'); $('#p-rango').value = 'mes'; $('#p-mes').value = '2026-12'; renderPanel(); });
  await P.waitForTimeout(300);
  const A = await P.evaluate(() => { const a = acumularPanel(periodoRows()); return { pacs: Object.keys(a.pacs).sort(), serv: Object.keys(a.serv).sort(), canal: Object.keys(a.canal).sort(), tot: a.tot,
    prof: Object.keys(a.prof).map(k => [k, a.prof[k].n, a.prof[k].falta]), kpis: $('#p-kpis').innerText }; });
  OK('Panel: pacientes atendidos = 2 (la efectiva y la reprogramada que vino)', JSON.stringify(A.pacs) === JSON.stringify(['paciente efectiva', 'paciente repro']), A.pacs);
  OK('Panel: servicios solo Limpieza y Control (sin Implante, Corona, Blanqueamiento, Consulta)', JSON.stringify(A.serv) === JSON.stringify(['Control', 'Limpieza']), A.serv);
  OK('Panel: la ficha que nunca vino no suma en su canal (Instagram)', A.canal.indexOf('Instagram') < 0 && A.canal.indexOf('Facebook') >= 0, A.canal);
  OK('Panel: facturado Bs 300, y la doctora: 2 atenciones y 2 «no vinieron»', A.tot === 300 && JSON.stringify(A.prof) === JSON.stringify([['Dra. Ficticia', 2, 2]]), [A.tot, A.prof]);
  OK('Panel: la tarjeta dice 2 pacientes atendidos', /Pacientes atendidos\s*2/i.test(A.kpis), A.kpis.slice(0, 200));
  await P.evaluate(() => { const r = document.querySelector('input[name="psec"][value="agenda"]'); r.checked = true; renderPanel(); }); await P.waitForTimeout(200);
  const tasaPanel = await P.evaluate(() => (($('#p-ag-kpis') || {}).innerText || '').match(/Tasa de asistencia\s*(\d+)%/i));
  OK('Panel: tasa de asistencia 25% (1 de 4, sin la reprogramada)', tasaPanel && tasaPanel[1] === '25', tasaPanel);

  /* ---------- Informe del mes (PDF) ---------- */
  const pdf = await P.evaluate(() => { window.print = () => {}; $('#p-mes').value = '2026-12'; imprimirInforme(); return $('#print-area').innerText; });
  OK('PDF: «Pacientes 2» y «Atenciones 2»', /Pacientes\s*2/i.test(pdf) && /Atenciones\s*2/i.test(pdf), pdf.slice(0, 300));
  OK('PDF: el ranking de servicios no trae el Implante de Bs 400 de la «No asistió»', !/Implante/.test(pdf) && /Limpieza/.test(pdf), (pdf.match(/servicios que más facturaron[\s\S]{0,200}/i) || [''])[0]);
  OK('PDF: la misma tasa que el Panel (vinieron 25 de cada 100)', /vinieron 25\./.test(pdf), (pdf.match(/De cada 100[^\n]*/) || [''])[0]);

  /* ---------- Excel completo ---------- */
  const xl = await P.evaluate(() => { let hojas = null; const _b = buildXlsx, _d = descargar; buildXlsx = function (h) { hojas = h; return new Blob(['x']); }; descargar = function () {};
    try { exportXlsx(sinAnticipos(DATA), 'prueba.xlsx'); } finally { buildXlsx = _b; descargar = _d; }
    const val = c => (c && typeof c === 'object' && 'v' in c) ? c.v : c;
    const portada = (hojas[0].rows || []).map(f => (f || []).map(val));
    const buscar = t => { for (const f of portada) { const i = f.indexOf(t); if (i >= 0) return f[i + 1]; } return null; };
    const nombres = hojas.map(h => h.name);
    const servH = hojas.find(h => /servicio/i.test(h.name));
    const servTxt = JSON.stringify(portada) + (servH ? JSON.stringify(servH.rows.map(f => (f || []).map(val))) : '');
    return { pac: buscar('Pacientes atendidos'), aten: buscar('Atenciones'), fact: buscar('Facturado'), noAs: buscar('No asistieron'), nombres, implante: /Implante/.test(servTxt), detalleFilas: hojas.reduce((a, h) => a + (h.rows || []).length, 0) }; });
  OK('Excel: pacientes atendidos 2, atenciones 2, facturado 300, no asistieron 2', xl.pac === 2 && xl.aten === 2 && xl.fact === 300 && xl.noAs === 2, xl);
  OK('Excel: en los totales no aparece el Implante de la «No asistió»', xl.implante === false, xl.nombres);

  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
