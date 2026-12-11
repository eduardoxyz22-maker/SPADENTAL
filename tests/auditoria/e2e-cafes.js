/* Diciembre: la tabla de cafés que le deben a Eduardo (toques al duende, en el servidor) y el duende que se
   roba el «cobrado hoy» y lo devuelve. .gs real en memoria, claves de prueba, datos ficticios, sin red.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-cafes.js   (SHOT=prefijo para capturas) */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa', SHOT = process.env.SHOT;
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(66), x === undefined ? '' : JSON.stringify(x)); };
function nuevo() {
  const s = gsServer(GS); s.shimClaves = false; s.sesionDirecta = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('cf-duena-1'); v.equipo = s.ctx.shaHex('cf-equipo-1');
  v.prof = { 'Dra. Prueba': s.ctx.shaHex('cf-dra-1') }; s.ctx.guardarVerif(v);
  s.ctx.VERIF_PAUTA = s.ctx.shaHex('cf-pauta-1');
  return s;
}

(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  /* ---------- el servidor ---------- */
  {
    const s = nuevo(), h = b => s.handle(b, { panel: true });
    const lg = c => h({ action: 'login', clave: c });
    const L = lg('cf-dra-1');
    OK('el login avisa que el script sabe de cafés', L.ok && L.cafes === true, L.cafes);
    const TD = L.token, TE = lg('cf-equipo-1').token, TA = lg('cf-duena-1').token, TP = lg('cf-pauta-1').token;
    OK('sin sesión: no se toca nada', h({ action: 'cafe', toques: 5 }).error === 'sin_sesion');
    let r = h({ action: 'cafe', token: TD, toques: 5 });
    OK('la doctora suma sus toques, a su nombre', r.ok && r.cafes['Dra. Prueba'] === 5 && r.quien === 'Dra. Prueba', r);
    r = h({ action: 'cafe', token: TD, toques: 3, quien: 'Dueña', prof: 'Otra', rol: 'admin' });
    OK('el nombre sale de la sesión, no del pedido', r.cafes['Dra. Prueba'] === 8 && !r.cafes['Dueña'] && !r.cafes['Otra'], r.cafes);
    r = h({ action: 'cafe', token: TE, toques: 4 });
    OK('recepción, como «Recepción»', r.cafes['Recepción'] === 4, r.cafes);
    r = h({ action: 'cafe', token: TA, toques: 1000 });
    OK('tope por envío: 100 toques', r.cafes['Dueña'] === 100, r.cafes);
    r = h({ action: 'cafe', token: TA, toques: -7 }); const r2 = h({ action: 'cafe', token: TA, toques: 'x' });
    OK('toques negativos o raros: no cambia nada', r.cafes['Dueña'] === 100 && r2.cafes['Dueña'] === 100, [r.cafes, r2.cafes]);
    r = h({ action: 'cafe', token: TP, toques: 10 });
    OK('Pauta mira la tabla pero no suma', r.ok && JSON.stringify(r.cafes) === JSON.stringify({ 'Dra. Prueba': 8, 'Recepción': 4, 'Dueña': 100 }), r);
    OK('Pauta sigue sin poder escribir otra cosa', h({ action: 'save', token: TP, registro: { id: 'x' } }).error === 'sin_permiso');
    OK('la versión del script cambió (para verificar que se pegó)', h({ action: 'info' }).version === '2026-12-11-cafes');
  }

  /* ---------- el panel ---------- */
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const s = nuevo();
  s.handle({ action: 'cafe', token: s.handle({ action: 'login', clave: 'cf-equipo-1' }, { panel: true }).token, toques: 13 }, { panel: true });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 820 } })).newPage();
  const errs = [], red = []; P.on('pageerror', e => errs.push(e.message));
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'), { panel: true })) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-20T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'cf-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2200);
  /* este aparato ya tenía 7 toques de antes de que existiera la tabla */
  await P.evaluate(() => { localStorage.setItem('MD_DUENDE_N', '7'); localStorage.removeItem('MD_DUENDE_SUB'); localStorage.removeItem('MD_GRINCH_DIA'); sessionStorage.removeItem('MD_GRINCH_K'); });
  const tocar = () => P.evaluate(() => { const g = document.querySelector('#md-decor .md-duende'); if (!g) return false; g.querySelector('svg').dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; });
  const toastTxt = () => P.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
  const cafes = () => s.handle({ action: 'cafe', token: s.handle({ action: 'login', clave: 'cf-pauta-1' }, { panel: true }).token, toques: 0, _prueba: true }, { panel: true }).cafes;
  const nCafe = () => s.calls('cafe').filter(x => !x.body._prueba).length;

  OK('la sesión del panel sabe que hay tabla de cafés', await P.evaluate(() => SESION.cafes === true));
  const c0 = nCafe();
  await tocar(); await P.waitForTimeout(900);
  const tg = await P.evaluate(() => { const v = document.getElementById('md-trofeo'); return v ? { txt: v.innerText, caf: (document.getElementById('md-cafes') || {}).innerText || '' } : null; });
  OK('toque 8 (7 de antes + 1): pantalla grande', tg && /Has tocado 8 veces a Eduardo/.test(tg.txt), tg && tg.txt);
  OK('se mandan los 8 toques al toque, a nombre de la dueña', nCafe() === c0 + 1 && cafes()['Dueña'] === 8, cafes());
  OK('la pantalla muestra la tabla: Recepción 3 ☕ · Dueña 2 ☕', tg && /Le deben café a Eduardo/.test(tg.caf) && /Recepción 3 ☕ · Dueña 2 ☕/.test(tg.caf), tg && tg.caf);
  if (SHOT) await P.screenshot({ path: SHOT + '-tabla' + (SPA ? '' : '-cos') + '.png' });
  await P.evaluate(() => { const v = document.getElementById('md-trofeo'); if (v) v.click(); });
  OK('ya quedaron subidos (no se mandan dos veces)', await P.evaluate(() => localStorage.getItem('MD_DUENDE_SUB')) === '8');

  await tocar(); await P.waitForTimeout(300); await tocar(); await P.waitForTimeout(300);
  OK('toques sueltos: no se manda uno por toque', nCafe() === c0 + 1, nCafe() - c0);
  await P.clock.fastForward(31000); await P.waitForTimeout(600);
  OK('a los 30 s se mandan juntos (Dueña 10)', nCafe() === c0 + 2 && cafes()['Dueña'] === 10, cafes());

  /* el duende se roba el cobrado de hoy */
  await P.waitForTimeout(2500); await P.evaluate(() => closeModal && closeModal());
  const anillo = () => P.evaluate(() => { const a = [...document.querySelectorAll('#md-anillos .md-anillo')].find(x => /^Bs\b/.test(x.querySelector('b').textContent.trim()));
    return a ? { txt: a.querySelector('b').textContent, robado: a.classList.contains('md-robado'), ladron: !!a.querySelector('.md-ladron'), op: getComputedStyle(a.querySelector('b')).opacity } : null; });
  const tocarPlata = () => P.evaluate(() => { const a = [...document.querySelectorAll('#md-anillos .md-anillo')].find(x => /^Bs\b/.test(x.querySelector('b').textContent.trim())); if (a) a.querySelector('b').dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!a; });
  const a0 = await anillo();
  OK('el encabezado muestra el cobrado de hoy', !!a0, a0);
  const ladron = () => P.evaluate(() => { const l = document.getElementById('md-eduladron'), hd = document.querySelector('#md-decor .md-duende');
    return { hay: !!l, bolsa: l ? (l.querySelector('.md-botin') || {}).textContent : '', con: !!(l && l.classList.contains('con')), x: l ? Math.round(l.getBoundingClientRect().left) : null, hdOculto: !!(hd && hd.style.visibility === 'hidden') }; });
  await tocarPlata(); await P.waitForTimeout(300);
  let e = await ladron();
  OK('primer toque del día: el duende del encabezado sale a buscarlo', e.hay && e.hdOculto && !e.con, e);
  await P.waitForTimeout(900);
  const a1 = await anillo(); e = await ladron();
  OK('…lo agarra: el número se esconde y lo lleva en la bolsa', a1 && a1.robado && e.con && e.bolsa === '💰 ' + a0.txt && /Eduardo se robó el cobrado/.test(await toastTxt()), [a1, e, await toastTxt()]);
  OK('…pero el número sigue siendo el mismo (solo se esconde)', a1 && a1.txt === a0.txt, a1 && a1.txt);
  await P.waitForTimeout(1500); e = await ladron();
  if (SHOT) await P.screenshot({ path: SHOT + '-robo-fuera' + (SPA ? '' : '-cos') + '.png', clip: { x: 560, y: 0, width: 806, height: 200 } });
  OK('…y sale corriendo por la derecha (fuera de la pantalla)', e.hay && e.x >= 1366 && (await anillo()).robado, e);
  await P.waitForTimeout(2500);
  OK('a los 5 s todavía no lo devolvió', (await anillo()).robado);
  await P.waitForTimeout(1200);
  const a2 = await anillo();
  OK('a los 6 s lo devuelve: «Era broma: Eduardo devolvió la plata»', a2 && !a2.robado && a2.txt === a0.txt && /Era broma: Eduardo devolvió la plata/.test(await toastTxt()), [a2, await toastTxt()]);
  await P.waitForTimeout(1000); e = await ladron();
  OK('…y vuelve a su lugar en el encabezado', !e.hay && !e.hdOculto, e);
  await tocarPlata(); await P.waitForTimeout(300);
  OK('segundo toque: no pasa nada (es de vez en cuando)', !(await anillo()).robado && !(await ladron()).hay);
  /* en la tarjeta «Cobrado» de Mi día (donde se ve lo cobrado del día) */
  await P.evaluate(() => { localStorage.removeItem('MD_GRINCH_DIA'); sessionStorage.removeItem('MD_GRINCH_K'); });
  const tarjeta = () => P.evaluate(() => { const k = [...document.querySelectorAll('#m-kpis .kpi')].find(x => /^Cobrado/.test((x.querySelector('.k') || {}).textContent || ''));
    return k ? { v: k.querySelector('.v').textContent, robado: k.classList.contains('md-robado'), op: getComputedStyle(k.querySelector('.v')).opacity } : null; });
  const t0 = await tarjeta();
  OK('Mi día tiene la tarjeta «Cobrado»', !!t0, t0);
  await P.evaluate(() => { const k = [...document.querySelectorAll('#m-kpis .kpi')].find(x => /^Cobrado/.test((x.querySelector('.k') || {}).textContent || '')); k.querySelector('.v').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await P.waitForTimeout(1500);
  let tk = await tarjeta(); e = await ladron();
  OK('tocar lo cobrado en Mi día: Eduardo baja, lo mete en la bolsa y se lo lleva', tk.robado && e.hay && e.con && e.bolsa === '💰 ' + t0.v && /Eduardo se robó el cobrado/.test(await toastTxt()), [tk, e]);
  if (SHOT) await P.screenshot({ path: SHOT + '-robo-tarjeta' + (SPA ? '' : '-cos') + '.png' });
  OK('…el número de la tarjeta no cambia', tk.v === t0.v, tk.v);
  await P.waitForTimeout(6200);
  tk = await tarjeta(); e = await ladron();
  OK('…y a los 6 s lo devuelve y vuelve a su lugar', !tk.robado && tk.v === t0.v && !e.hay && !e.hdOculto && /devolvió la plata/.test(await toastTxt()), [tk, e]);
  await tocarPlata(); await P.waitForTimeout(300);
  OK('después, un toque que no roba (es de vez en cuando)', !(await anillo()).robado && !(await ladron()).hay);
  /* sin animaciones (el celular con «reducir movimiento»): el duende chiquito encima del número */
  await P.evaluate(() => document.body.classList.remove('md-anim'));
  await tocarPlata(); await P.waitForTimeout(300);
  const a3 = await anillo();
  OK('tercer toque, sin animaciones: se lo roba igual (duende chiquito)', a3.robado && a3.ladron && !(await ladron()).hay, a3);
  await P.waitForTimeout(6200);
  OK('…y a los 6 s lo devuelve', !(await anillo()).robado && !(await anillo()).ladron);
  await P.evaluate(() => { try { mdAplicarAnim(); } catch (e) {} });

  /* con el Apps Script viejo, o con la sesión vencida: silencio */
  s.respuestaForzada = b => b.action === 'cafe' ? { ok: false, error: 'accion_desconocida' } : null;
  for (let i = 0; i < 2; i++) { await tocar(); await P.waitForTimeout(250); }
  await P.waitForTimeout(400); await P.evaluate(() => { const v = document.getElementById('md-trofeo'); if (v) v.click(); }); await P.evaluate(() => closeModal && closeModal());
  OK('script viejo: deja de intentar, sin avisos', await P.evaluate(() => SESION.cafes === false) && !/café|Apps Script|clave/i.test(await toastTxt()), await toastTxt());
  s.respuestaForzada = null;
  const c1 = nCafe();
  await P.evaluate(() => { SESION.cafes = true; SESION.exp = 0; });
  for (let i = 0; i < 4; i++) { await tocar(); await P.waitForTimeout(250); }
  await P.clock.fastForward(31000); await P.waitForTimeout(500);
  OK('sesión vencida: no se manda nada ni se pide la clave', nCafe() === c1 && !(await P.evaluate(() => { return !!document.getElementById('ses-pedir'); })), nCafe() - c1);
  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
