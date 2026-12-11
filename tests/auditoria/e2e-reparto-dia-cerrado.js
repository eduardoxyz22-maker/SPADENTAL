/* «Registrar pago» repartido en varias visitas con la caja de ese día ya cerrada (auditoría del 11/12): antes pedía
   el motivo una vez por visita y, si se cancelaba una, quedaba el pago a medias. Ahora: un solo motivo mostrando todo
   el reparto; cancelar = no se guarda nada; aceptar = las tres partes, en orden, con el motivo anotado.
   Chromium real, .gs real en memoria, datos ficticios, sin red.  Uso: PANEL=spa|cos node -r ./netguard.js e2e-reparto-dia-cerrado.js */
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
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('rp-duena-1'); s.ctx.guardarVerif(v);
  const RealDate = Date;
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-11T16:00:00Z'])); } static now() { return new RealDate('2026-12-11T16:00:00Z').valueOf(); } };
  const PAC = 'Paciente Ficticia Reparto';
  const at = (id, fecha) => s.handle({ action: 'save', registro: { id, clinicaId: CID, fecha, hora: '10:00', paciente: PAC, profesional: 'Dra. Ficticia', estado: 'Atendido', celular: '70000004',
    servicios: [{ nom: 'Control', cant: 1, precio: 100 }], total: 100, acuenta: 0, saldo: 100, metodo: '', pagos: [], cobrosPosteriores: [], cobroInicialFechado: true, ts: fecha + 'T14:00:00.000Z' } });
  at('rp-1', '2026-12-01'); at('rp-2', '2026-12-02'); at('rp-3', '2026-12-03');
  /* la caja de hoy (11/12) ya está cerrada */
  const cz = s.handle({ action: 'cierre', registro: { fecha: '2026-12-11', contado: 0, esperado: 0, diferencia: 0, quien: 'Dueña', nota: '' } });
  const reg = id => s.handle({ action: 'list' }).registros.find(r => r.id === id);
  const cobrado = () => ['rp-1', 'rp-2', 'rp-3'].map(id => reg(id).acuenta);

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [], prompts = []; let respuesta = null;
  const D = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  D.on('pageerror', e => errs.push(e.message));
  D.on('dialog', d => { if (d.type() === 'prompt') { prompts.push(d.message()); return respuesta === null ? d.dismiss() : d.accept(respuesta); } return d.accept(); });
  await D.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await D.clock.install({ time: new Date('2026-12-11T16:00:00Z') });
  await D.goto('file://' + FILE); await D.waitForTimeout(800);
  await D.fill('#gate-pass', 'rp-duena-1'); await D.click('#gate-btn'); await D.waitForTimeout(2000);
  await D.evaluate(() => pullServer()); await D.waitForTimeout(800);
  OK('el panel sabe que la caja del 11/12 está cerrada', cz.ok !== false && await D.evaluate(() => !!mdCiCerrado('2026-12-11')), cz);

  const pagar = async () => { await D.evaluate(n => cobrarSaldoPaciente(n), PAC); await D.waitForTimeout(300);
    await D.fill('#cps-m', '300'); await D.evaluate(() => document.querySelector('input[name="cpsmet"][value="Efectivo"]').click());
    await D.evaluate(n => guardarSaldoPaciente(n), PAC); await D.waitForTimeout(1500); };

  /* cancelar el motivo: nada */
  respuesta = null; await pagar();
  OK('pide el motivo UNA sola vez, mostrando el reparto entero', prompts.length === 1 && /Bs 100 a la visita del 01\/12\/2026[\s\S]*02\/12\/2026[\s\S]*03\/12\/2026/.test(prompts[0]) && /todo o nada/i.test(prompts[0]), prompts);
  OK('cancelar: no se guarda ninguna parte', JSON.stringify(cobrado()) === '[0,0,0]', cobrado());
  await D.evaluate(() => closeModal());

  /* aceptar: las tres, con el motivo */
  prompts.length = 0; respuesta = 'la paciente pagó después del cierre';
  await pagar();
  OK('aceptar: un solo pedido de motivo para las tres', prompts.length === 1, prompts.length);
  OK('…se guardan las tres partes (Bs 100 cada una, en orden)', JSON.stringify(cobrado()) === '[100,100,100]', cobrado());
  OK('…y cada visita lleva el motivo anotado', ['rp-1', 'rp-2', 'rp-3'].every(id => /Cambio con el día cerrado \(11\/12\/2026\): la paciente pagó después del cierre/.test(reg(id).obs || '')), ['rp-1', 'rp-2', 'rp-3'].map(id => reg(id).obs));
  OK('…con un solo abono por visita (no se duplicó nada)', ['rp-1', 'rp-2', 'rp-3'].every(id => (reg(id).cobrosPosteriores || []).length === 1));

  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
