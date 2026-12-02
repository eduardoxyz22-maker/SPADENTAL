/* El duende navideño del encabezado (cartel EDUARDO): cada toque hace algo distinto. Chromium real, .gs en
   memoria, datos ficticios, sin red. Fecha simulada en diciembre (y el 24 para el mensaje al equipo).
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-duende.js   (SHOT=prefijo para capturas) */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa', SHOT = process.env.SHOT;
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(66), x === undefined ? '' : JSON.stringify(x)); };
async function abrir(b, dia) {
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('du-duena-1'); s.ctx.guardarVerif(v);
  const P = await (await b.newContext({ viewport: { width: 1366, height: 820 } })).newPage();
  const errs = [], red = []; P.on('pageerror', e => errs.push(e.message));
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date(dia + 'T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'du-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2200);
  await P.evaluate(() => { try { localStorage.removeItem('MD_DUENDE_N'); sessionStorage.removeItem('MD_DUENDE_MSJ'); } catch (e) {} });
  return { P, errs, red };
}
const tocar = P => P.evaluate(() => { const g = document.querySelector('#md-decor .md-duende'); if (!g) return false; g.querySelector('svg').dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; });
const toastTxt = P => P.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  let { P, errs, red } = await abrir(b, '2026-12-20');
  OK('20 de diciembre: el duende está en el encabezado', await P.evaluate(() => !!document.querySelector('#md-decor .md-duende') && !document.getElementById('md-grinch')));
  OK('toque 1: baila y dice una frase', await tocar(P) && await P.evaluate(() => document.querySelector('.md-duende').classList.contains('baila')) && /Eduardo/.test(await toastTxt(P)), await toastTxt(P));
  await P.waitForTimeout(400);
  await tocar(P); await P.waitForTimeout(300);
  OK('toque 2: se roba una bolita del arbolito', await P.evaluate(() => !!document.querySelector('#md-decor .md-bolita')) && /bolita/.test(await toastTxt(P)), await toastTxt(P));
  if (SHOT) await P.locator('.hd').first().screenshot({ path: SHOT + '-robo' + (SPA ? '' : '-cos') + '.png' });
  await P.waitForTimeout(2900);
  OK('…y la devuelve', await P.evaluate(() => !document.querySelector('#md-decor .md-bolita')) && /Era broma/.test(await toastTxt(P)), await toastTxt(P));
  await tocar(P); await P.waitForTimeout(500);
  OK('toque 3: lluvia de regalos', await P.evaluate(() => !!document.getElementById('md-lluvia')) && /Feliz Navidad de parte de Eduardo/.test(await toastTxt(P)), await toastTxt(P));
  if (SHOT) await P.screenshot({ path: SHOT + '-lluvia' + (SPA ? '' : '-cos') + '.png' });
  await P.waitForTimeout(3600);
  OK('…y la lluvia se va sola', await P.evaluate(() => !document.getElementById('md-lluvia')));
  await tocar(P); await P.waitForTimeout(400);
  let tg = await P.evaluate(() => { const v = document.getElementById('md-trofeo'); return v ? { txt: v.innerText, svg: !!v.querySelector('svg'), w: v.getBoundingClientRect().width } : null; });
  OK('toque 4: el duende gigante en toda la pantalla', tg && /Has tocado 4 veces a Eduardo/.test(tg.txt) && /le debés un café a Eduardo/.test(tg.txt) && tg.svg && tg.w >= 1300, tg);
  if (SHOT) { await P.waitForTimeout(900); await P.screenshot({ path: SHOT + '-trofeo' + (SPA ? '' : '-cos') + '.png' }); }
  await P.evaluate(() => document.getElementById('md-trofeo').click()); await P.waitForTimeout(200);
  OK('…y se cierra tocando', await P.evaluate(() => !document.getElementById('md-trofeo')));
  await tocar(P); await P.waitForTimeout(400);
  const m = await P.evaluate(() => { const o = document.getElementById('ov'); return o && o.classList.contains('on') ? document.getElementById('modal').innerText : ''; });
  OK('toque 5: el mensaje de Eduardo para el equipo', /Un mensaje de Eduardo/.test(m) && /Gracias, equipo/.test(m), m.slice(0, 80));
  if (SHOT) await P.locator('#modal').screenshot({ path: SHOT + '-mensaje' + (SPA ? '' : '-cos') + '.png' });
  await P.evaluate(() => closeModal());
  await tocar(P); await P.waitForTimeout(300);
  OK('toque 6: otra frase', /Eduardo/.test(await toastTxt(P)), await toastTxt(P));
  await tocar(P); await P.waitForTimeout(2900); await tocar(P); await P.waitForTimeout(400);
  tg = await P.evaluate(() => { const v = document.getElementById('md-trofeo'); return v ? v.innerText : ''; });
  OK('toque 8: otra vez gigante, «2 cafés»', /Has tocado 8 veces/.test(tg) && /2 cafés a Eduardo/.test(tg), tg);
  await P.evaluate(() => { const v = document.getElementById('md-trofeo'); if (v) v.click(); });
  OK('el duende sigue ahí (ya no se va)', await P.evaluate(() => !!document.querySelector('#md-decor .md-duende')));
  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await P.context().close();

  ({ P, errs, red } = await abrir(b, '2026-12-24'));
  await tocar(P); await P.waitForTimeout(400);
  const m24 = await P.evaluate(() => { const o = document.getElementById('ov'); return o && o.classList.contains('on') ? document.getElementById('modal').innerText : ''; });
  OK('24 de diciembre: el primer toque es el mensaje', /Un mensaje de Eduardo/.test(m24), m24.slice(0, 60));
  await P.evaluate(() => closeModal()); await tocar(P); await P.waitForTimeout(300);
  OK('…y después sigue la ronda de siempre', await P.evaluate(() => { const o = document.getElementById('ov'); return !(o && o.classList.contains('on')); }), await toastTxt(P));
  await P.context().close();

  ({ P, errs, red } = await abrir(b, '2027-01-10'));
  OK('10 de enero: ya no hay duende', await P.evaluate(() => !document.querySelector('.md-duende')));
  await P.context().close();
  OK('sin errores de página (24/12 y 10/1)', !errs.length, errs);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
