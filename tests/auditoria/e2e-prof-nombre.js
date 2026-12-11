/* El nombre de la doctora: «Dra. BRENDA» o «dra brenda» se guardan como «Dra. Brenda» (la de Ajustes), así no aparecen
   dos doctoras en Producción ni en las comisiones; un error de tipeo («Dra. Brendada») pregunta «¿Quisiste decir…?»;
   un nombre nuevo de verdad no pregunta. Chromium real, .gs real en memoria, datos ficticios. Sin red real.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-prof-nombre.js */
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
  const v = server.ctx.leerVerif(); v.admin = server.ctx.shaHex('pn-duena-1'); server.ctx.guardarVerif(v);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [], dialogos = [];
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  P.resp = true;
  P.on('pageerror', e => errs.push(e.message));
  P.on('dialog', d => { dialogos.push(d.message()); return P.resp ? d.accept() : d.dismiss(); });
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-10-23T16:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pn-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => { CFG.prof = ['Dra. Mirna', 'Dra. Brenda', 'Dra. Katherine']; });
  const at = async (pac, prof) => {
    await P.click('nav button[data-v="atencion"]'); await P.evaluate(() => clearForm());
    await P.fill('#f-prof', prof); await P.fill('#f-paciente', pac); await P.fill('#f-cel', '70011122');
    await P.evaluate(() => { var i = document.querySelector('#seg-canal input'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })) });
    await P.evaluate(() => { SRV = [{ nom: 'Consulta ficticia', det: '', cant: 1, precio: 100, lab: '', piezas: [] }]; renderSrv(); });
    await P.dispatchEvent('#srv-list .s-precio', 'input');
    await P.fill('#f-acuenta', '100'); await P.dispatchEvent('#f-acuenta', 'input'); await P.evaluate(() => { setRadio('metodo', 'Efectivo'); recalcSaldo() });
    dialogos.length = 0; await P.click('#btn-save'); await P.waitForTimeout(1300); await P.evaluate(() => { try { closeModal() } catch (e) {} });
    const r = server.handle({ action: 'list' }).registros.filter(x => x.paciente === pac); return r.length ? r[0].profesional : null;
  };
  OK('canon: claves', await P.evaluate(() => [profCanon('Dra. BRENDA'), profCanon('dra brenda'), profCanon('  Dra.  Brenda '), profCanon('Brenda'), profCanon('Dra. Ximena')].join('|')) === 'Dra. Brenda|Dra. Brenda|Dra. Brenda|Dra. Brenda|Dra. Ximena');
  OK('«Dra. BRENDA» se guarda como «Dra. Brenda» sin preguntar', await at('Paciente Prof Uno', 'Dra. BRENDA') === 'Dra. Brenda' && dialogos.length === 0, dialogos);
  OK('«dra brenda» se guarda como «Dra. Brenda»', await at('Paciente Prof Dos', 'dra brenda') === 'Dra. Brenda');
  P.resp = true;
  OK('«Dra. Brendada» pregunta «¿Quisiste decir Dra. Brenda?» y con Aceptar va como Dra. Brenda', await at('Paciente Prof Tres', 'Dra. Brendada') === 'Dra. Brenda' && dialogos.some(m => /Quisiste decir «Dra\. Brenda»/.test(m)), dialogos);
  OK('«Dra. Katherinebetty» → «Dra. Katherine»', await at('Paciente Prof Cuatro', 'Dra. Katherinebetty') === 'Dra. Katherine' && dialogos.some(m => /Quisiste decir «Dra\. Katherine»/.test(m)));
  P.resp = false;
  OK('con Cancelar queda como lo escribió', await at('Paciente Prof Cinco', 'Dra. Brendada') === 'Dra. Brendada');
  P.resp = true;
  OK('un nombre nuevo de verdad («Dra. Ximena») no pregunta', await at('Paciente Prof Seis', 'Dra. Ximena') === 'Dra. Ximena' && !dialogos.some(m => /Quisiste decir/.test(m)), dialogos);
  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('ninguna salida a la red real', red.length === 0, red.slice(0, 3));
  await b.close();
  console.log(fallas ? 'FALLAS: ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
