/* Aviso «Hay una versión nueva del panel»: no salta por cabeceras que cambian (etag/fecha distintos con el mismo
   archivo), ni por un cambio que no se repite; salta cuando el contenido publicado cambió de verdad.
   El panel se sirve por http (como GitHub Pages) desde una ruta de Playwright. .gs en memoria, sin red.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-version.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path'), fs = require('fs');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(70), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('ve-duena-1'); s.ctx.guardarVerif(v);
  const original = fs.readFileSync(FILE, 'utf8'); let servido = original, n = 0;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = []; P.on('pageerror', e => errs.push(e.message));
  await P.route('**/*', async r => { const u = r.request().url();
    if (/\/temporada\//.test(u)) return r.fulfill({ status: 404, body: '' });   // este servidor de mentira solo tiene la página
    if (u.startsWith('http://panel.prueba/')) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: servido,
      headers: { etag: '"' + (++n) + '-' + Math.random().toString(36).slice(2) + '"', 'last-modified': new Date(Date.now() - n * 1000).toUTCString() } });
    if (/^(data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    return r.abort(); });
  await P.goto('http://panel.prueba/pacientes.html'); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 've-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(1500);
  await P.evaluate(() => { MD_VER.confirmarMs = 600; MD_VER.base = null; MD_VER.visto = false; });
  const revisar = async () => { await P.evaluate(() => mdVerRevisar()); await P.waitForTimeout(400); };
  const hayAviso = () => P.evaluate(() => !!document.getElementById('md-version'));

  await revisar();
  OK('primer control: toma la firma del panel', await P.evaluate(() => !!MD_VER.base));
  for (let i = 0; i < 5; i++) await revisar();
  await P.waitForTimeout(800);
  OK('mismo archivo con etag y fecha distintos en cada pedido: no avisa', !(await hayAviso()), n);

  servido = original + '\n<!-- copia vieja de otro servidor -->'; await revisar();
  servido = original; await P.waitForTimeout(900);
  OK('un cambio que no se repite al confirmar: no avisa', !(await hayAviso()));

  servido = original.replace('</body>', '<!-- versión nueva -->\n</body>'); await revisar();
  OK('cambio de verdad: todavía no avisa hasta confirmar', !(await hayAviso()));
  await P.waitForTimeout(1000);
  OK('…y al confirmarse, aparece «Hay una versión nueva del panel»', await hayAviso());
  OK('sin errores de página', !errs.length, errs);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
