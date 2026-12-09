/* Plan con cuotas: cada cuota sin pagar se toca y abre «Registrar pago al plan» con el monto puesto (las de
   antes sin pagar se suman, porque los pagos cubren las cuotas en orden). Chromium real, .gs en memoria,
   datos ficticios, sin red. Uso: PANEL=spa|cos node -r ./netguard.js e2e-cobrar-cuota.js  (SHOT=prefijo) */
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
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('cc-duena-1'); s.ctx.guardarVerif(v);
  const PAC = 'Paciente Ficticia Cuotas';
  const fechas = ['2026-10-14', '2026-11-13', '2026-12-13', '2027-01-12', '2027-02-11', '2027-03-13', '2027-04-12', '2027-05-12', '2027-06-11', '2027-07-11', '2027-08-10'];
  s.handle({ action: 'save', registro: { id: 'cc-a0', clinicaId: CID, fecha: '2026-09-14', hora: '10:00', paciente: PAC, profesional: 'Dra. Ficticia', estado: 'Atendido', celular: '70000011',
    servicios: [{ nom: 'Consulta', cant: 1, precio: 30 }], total: 30, acuenta: 30, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 30 }], cobrosPosteriores: [], cobroInicialFechado: true } });
  s.handle({ action: 'pac', registro: { nombre: PAC, med: {}, planes: [{ id: 'cc-pl', nombre: 'Ortodoncia', fecha: '2026-09-14', estado: 'activo', prof: 'Dra. Ficticia', total: 3850, notas: 'cuota mensual 350bs',
    cuotas: fechas.map((f, i) => ({ n: i + 1, fecha: f, monto: 350 })), sesiones: fechas.map((f, i) => ({ n: i + 1, desc: 'Control ' + (i + 1), precio: 350 })) }] } });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = [], red = []; P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-09T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'cc-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2200);
  await P.evaluate(() => pullServer()); await P.waitForTimeout(600);
  const abrirPlan = () => P.evaluate(n => verPlan(n, 'cc-pl'), PAC).then(() => P.waitForTimeout(400));
  const cuotas = () => P.evaluate(() => [...document.querySelectorAll('#modal .ses')].filter(x => /cuota|Bs 350/.test(x.textContent) && x.closest('div').previousElementSibling).map(x => ({ t: x.textContent.replace(/\s+/g, ' ').trim(), cobrar: x.classList.contains('cuota-cobrar') })));
  await abrirPlan();
  let c = await P.evaluate(() => [...document.querySelectorAll('#modal .cuota-cobrar')].map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  OK('las 11 cuotas sin pagar se pueden tocar', c.length === 11, c.length);
  OK('la etiqueta «💰 Registrar pago» va solo en las 2 vencidas y la próxima', c.filter(t => /Registrar pago/.test(t)).length === 3 && /Registrar pago/.test(c[0]) && /Registrar pago/.test(c[1]) && /Registrar pago/.test(c[2]) && !/Registrar pago/.test(c[3]), c.map(t => /Registrar pago/.test(t)));
  OK('dice «tocá una para registrar el pago»', await P.evaluate(() => /tocá una para registrar el pago/.test(document.getElementById('modal').textContent)));
  if (SHOT) { await P.evaluate(() => document.querySelector('#modal .cuota-cobrar').scrollIntoView({ block: 'center' })); await P.waitForTimeout(200); await P.locator('#modal').screenshot({ path: SHOT + (SPA ? '' : '-cos') + '.png' }); }
  /* tocar la cuota 2 (la 1 también está vencida): trae las dos */
  await P.evaluate(() => document.querySelectorAll('#modal .cuota-cobrar')[1].click()); await P.waitForTimeout(400);
  let f = await P.evaluate(() => ({ tit: (document.querySelector('#modal h3') || {}).textContent, monto: ($('#an-monto') || {}).value, nota: ($('#an-nota') || {}).value, toast: (document.querySelector('#toast') || {}).textContent }));
  OK('tocar la cuota 2 abre «Registrar pago al plan» con Bs 700 (cuotas 1 y 2)', /Registrar pago al plan/.test(f.tit) && f.monto === '700' && f.nota === 'Cuotas 1 y 2', f);
  if (SHOT) await P.locator('#modal').screenshot({ path: SHOT + '-pago' + (SPA ? '' : '-cos') + '.png' });
  await P.evaluate(() => { document.querySelector('input[name="anmet"][value="QR"]').click(); [...document.querySelectorAll('#modal button')].find(b => /Guardar pago/.test(b.textContent)).click(); });
  await P.waitForTimeout(1500);
  const ant = s.handle({ action: 'list' }).registros.filter(r => r.estado === 'Anticipo' && r.planId === 'cc-pl');
  OK('el servidor tiene el pago al plan de Bs 700', ant.length === 1 && ant[0].acuenta === 700, ant.map(r => [r.acuenta, r.metodo]));
  await abrirPlan();
  c = await P.evaluate(() => [...document.querySelectorAll('#modal .cuota-cobrar')].length);
  const pagadas = await P.evaluate(() => [...document.querySelectorAll('#modal .ses.ok')].filter(x => /Bs 350/.test(x.textContent)).length);
  OK('las cuotas 1 y 2 quedan pagadas y quedan 9 para cobrar', pagadas >= 2 && c === 9, [pagadas, c]);
  await P.evaluate(() => document.querySelector('#modal .cuota-cobrar').click()); await P.waitForTimeout(400);
  f = await P.evaluate(() => ({ monto: ($('#an-monto') || {}).value, nota: ($('#an-nota') || {}).value }));
  OK('la siguiente (cuota 3) trae Bs 350', f.monto === '350' && f.nota === 'Cuota 3', f);
  /* sin permiso para cobrar pagos al plan: no se pueden tocar */
  await P.evaluate(() => { closeModal(); window.__pp = puedePagoPlan; puedePagoPlan = () => false; }); await abrirPlan();
  OK('sin permiso de cobro: las cuotas no se tocan', await P.evaluate(() => !document.querySelector('#modal .cuota-cobrar') && !/tocá una para registrar el pago/.test(document.getElementById('modal').textContent)));
  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
