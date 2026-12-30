/* Año Nuevo (30/12/2026, dueño: «quitá lo navideño y poné lo de año nuevo y el festejo»): del 26/12 al 6/1;
   del 30/12/2026 al 1/1/2027 con la cabecera de Jarvis (temporada/fin-de-ano.*): cuenta regresiva, fuegos y ciudad.
   Chromium real, .gs en memoria, datos ficticios, sin red. FOTOS=/carpeta guarda capturas.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-anio-nuevo.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa', N = SPA ? 'spa' : 'cos';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(74), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const errs = [], red = [];
  const s = gsServer(GS); s.shimClaves = false; const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('an-duena-1'); s.ctx.guardarVerif(v);
  const abrir = async (dia, o) => { o = o || {};
    const c = o.ctx || await b.newContext({ viewport: o.cel ? { width: 375, height: 740 } : { width: 1366, height: 860 }, timezoneId: 'America/La_Paz', deviceScaleFactor: process.env.FOTOS ? 2 : 1, reducedMotion: o.quieto ? 'reduce' : 'no-preference' }), P = await c.newPage();
    P.on('pageerror', e => errs.push(dia + ' ' + e.message)); P.on('dialog', d => d.accept());
    if (o.saludo) await P.addInitScript(() => { window.AN_PRUEBA = true });
    await P.route('**/*', async r => { const u = r.request().url(); if (o.sin && /fin-de-ano/.test(u)) return r.abort(); if (/^(file|data|blob):/.test(u)) return r.continue();
      if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
      if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
    await P.clock.install({ time: new Date(dia.length > 10 ? dia : dia + 'T14:00:00Z') });
    await P.goto('file://' + FILE); await P.waitForTimeout(600); if (o.antes) await P.evaluate(o.antes);
    await P.fill('#gate-pass', 'an-duena-1'); await P.click('#gate-btn'); if (o.ya) { await P.waitForFunction(() => !document.body.classList.contains('locked')); await P.evaluate(o.ya); } await P.waitForTimeout(1500); return P; };
  const mira = P => P.evaluate(() => ({ tema: mdTema(), clases: [...document.body.classList].filter(c => /^md-tema/.test(c)).join(), num: (document.querySelector('.hd .md-an-num text') || {}).textContent || '', fuegos: document.querySelectorAll('#md-decor .md-an-f').length,
    navidad: document.querySelectorAll('#md-decor .md-arbol,#md-decor .md-copo,#md-decor .md-duende,#md-decor .md-guirn,#md-decor .md-regalos,#md-decor .md-nb-trineo').length, linea: $('#md-linea').textContent, gorro: getComputedStyle(document.querySelector('.md-ropa.anionuevo') || document.body).display }));
  for (const [dia, num, linea] of [['2026-12-26', '2027', 'Faltan 6 días para el 2027'], ['2026-12-29', '2027', 'Faltan 3 días para el 2027'], ['2027-01-02', '2027', '¡Feliz 2027!'], ['2027-01-06', '2027', '¡Feliz 2027!']]) {
    const P = await abrir(dia), r = await mira(P);
    OK(dia + ': Año Nuevo y nada de Navidad', r.tema === 'anionuevo' && r.clases === 'md-tema-anionuevo' && r.num === num && r.fuegos === 6 && r.navidad === 0 && r.linea.includes(linea), [r.tema, r.navidad, r.linea.slice(-34)]); await P.context().close(); }
  for (const [dia, tema] of [['2026-12-25', 'navidad'], ['2027-01-07', '']]) { const P = await abrir(dia), r = await mira(P); OK(dia + ': ' + (tema || 'sin decoración'), r.tema === tema && !r.num, r.tema); await P.context().close(); }

  /* la cabecera con cuenta regresiva */
  const cab = P => P.evaluate(() => { const h = $('.hd'), q = document.querySelector('.spa-cuenta'), ve = e => !!e && e.getClientRects().length > 0; const dib = [...document.querySelectorAll('.spa-paisaje canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i]) n++; return n });
    return { va: h.classList.contains('sp-fin'), n: document.querySelectorAll('.spa-cuenta').length, txt: q ? q.innerText.replace(/\s+/g, ' ') : '', ano: ve(document.querySelector('.spa-cuenta .estreno')), equipo: ve(document.querySelector('.spa-equipo')), num: !!document.querySelector('.md-an-num'), linea: $('#md-linea').textContent, ciudad: dib[0] > 500, tema: mdTema(), ancho: document.documentElement.scrollWidth <= innerWidth + 1 } });
  let Q = await abrir('2026-12-30'), h = await cab(Q);
  OK('30/12: cuenta regresiva con días y horas', h.va && h.n === 1 && /Falta 1 día y 13 h \d+ min \d+ s/.test(h.txt) && h.ciudad, h.txt);
  OK('…una sola cuenta: sin el número ni la frase de antes', !h.num && !/2027|Faltan/.test(h.linea), h.linea);
  const t1 = h.txt; await Q.clock.runFor(3000); await Q.waitForTimeout(200); h = await cab(Q); OK('…y corre en vivo', h.txt !== t1, h.txt);
  await Q.clock.runFor(130000); await Q.waitForTimeout(300); h = await cab(Q); OK('…sin duplicarse con el refresco del minuto', h.n === 1 && h.va && !h.num);
  await Q.evaluate(() => { mdPref('ANIM', 0); document.body.classList.remove('md-anim', 'md-anim-siempre') }); await Q.waitForTimeout(200); const q1 = (await cab(Q)).txt; await Q.clock.runFor(2000); await Q.waitForTimeout(200); h = await cab(Q); OK('sin «Animaciones»: el reloj sigue', h.va && h.txt !== q1 && h.ciudad);
  await Q.evaluate(() => { mdPref('TEMP', 0); mdAplicarTema(); mdAplicarNoche() }); await Q.waitForTimeout(300); h = await cab(Q); OK('sin «Decoración de temporada»: vuelve la cabecera de siempre', !h.va && !h.n && !h.num && h.tema === '');
  await Q.evaluate(() => { mdPref('TEMP', 1); mdAplicarTema(); mdAplicarNoche() }); await Q.waitForTimeout(300); h = await cab(Q); OK('…y al prenderla de nuevo, vuelve', h.va && h.n === 1, h.txt); await Q.context().close();
  Q = await abrir('2027-01-01T03:59:30Z'); h = await cab(Q); OK('31/12, 23:59: segundos y las gracias al equipo', /Faltan? \d+ segundos?/.test(h.txt) && h.equipo && !h.ano, h.txt);
  await Q.clock.runFor(40000); await Q.waitForTimeout(400); h = await cab(Q); OK('a medianoche cambia sola: ¡Feliz Año Nuevo! con el 2027 dorado', /¡Feliz Año Nuevo!/.test(h.txt) && h.ano && !h.equipo, h.txt); await Q.context().close();
  Q = await abrir('2027-01-02T03:59:30Z'); h = await cab(Q); const antes = h.va; await Q.clock.runFor(130000); await Q.waitForTimeout(400); h = await cab(Q); OK('el 2 de enero se va sola y queda la decoración común hasta el 6', antes && !h.va && !h.n && h.num, h.linea); await Q.context().close();
  Q = await abrir('2026-12-30', { sin: 1 }); h = await cab(Q); OK('si sus archivos no cargan: queda la cabecera con el 2027', !h.va && h.num && h.tema === 'anionuevo'); await Q.context().close();
  Q = await abrir('2026-12-31', { cel: 1 }); h = await cab(Q); OK('en el celular: entra y no desborda', h.va && h.ancho && /Faltan 13 horas/.test(h.txt), h.txt); await Q.context().close();

  const tocarNum = async P => { const q = await P.evaluate(() => { const r = document.querySelector('.md-an-num').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }); await P.mouse.click(q[0], q[1]); };   // late: se toca por posición
  /* TODO el panel de Año Nuevo, no solo el encabezado: apenas abre (sin esperar al minuto) y al apagarlo vuelve lo de siempre */
  { const P = await abrir('2026-12-30'); const osc = () => P.evaluate(() => { const l = q => { const m = getComputedStyle(document.querySelector(q)).backgroundColor.match(/[\d.]+/g).map(Number); return (m[0] + m[1] + m[2]) / 3 }; return { noche: document.body.classList.contains('md-noche'), card: l('#v-midia .card'), barra: l('header nav'), btn: getComputedStyle(document.querySelector('#v-midia .card .btn:not(.sec)') || document.body).backgroundColor, fondo: getComputedStyle(document.body, '::before').backgroundImage.length > 500 } });
    let r = await osc(); OK('apenas entra: fondo, tarjetas y menú de noche, botones dorados', r.noche && r.card < 60 && r.barra < 60 && r.fondo && r.btn === 'rgb(244, 200, 74)', r);
    await P.clock.runFor(130000); await P.waitForTimeout(200); r = await osc(); OK('sigue igual pasados dos minutos', r.noche && r.card < 60);
    await P.evaluate(() => { mdPref('TEMP', 0); mdAplicarTema(); mdAplicarNoche() }); await P.waitForTimeout(600); r = await osc(); OK('sin «Decoración de temporada» vuelve el panel de siempre', !r.noche && r.card > 230 && !r.fondo, r);
    await P.reload(); await P.waitForTimeout(900); OK('…y abre normal', await P.evaluate(() => !document.body.classList.contains('md-noche') && !document.body.classList.contains('md-tema-anionuevo'))); await P.context().close(); }

  /* el festejo: una vez antes, una vez al llegar; se va solo */
  const ov = P => P.evaluate(() => { const o = document.querySelector('#md-an-ov'); return o ? o.innerText.replace(/\s+/g, ' ') : '' });
  let P = await abrir('2026-12-30', { saludo: 1 }); await P.clock.runFor(4000); await P.waitForTimeout(500);
  OK('al entrar festeja en grande', /2027 ¡Ya casi llega.*Gracias por cada sonrisa/.test(await ov(P)), (await ov(P)).slice(0, 70));
  OK('…y no repite el cartelito chico', !/Año Nuevo|Felices fiestas/.test(await P.textContent('#toast')), await P.textContent('#toast'));
  if (process.env.FOTOS) { await P.clock.runFor(700); await P.waitForTimeout(300); await P.screenshot({ path: path.join(process.env.FOTOS, 'an-saludo-' + N + '.png') }); }
  await P.clock.runFor(13000); await P.waitForTimeout(300); OK('se va solo', await ov(P) === '');
  if (process.env.FOTOS) { await P.evaluate(() => { const t = $('#toast'); if (t) t.classList.remove('on') }); await P.clock.runFor(900); await P.waitForTimeout(300); await P.screenshot({ path: path.join(process.env.FOTOS, 'an-panel-' + N + '.png'), clip: { x: 0, y: 0, width: 1366, height: 480 } }); }
  { const c2 = P.context(); await P.close(); P = await abrir('2026-12-29', { ctx: c2 }); }
  OK('en la compu el número no tapa ningún texto', await P.evaluate(() => { const n = document.querySelector('.md-an-num').getBoundingClientRect(), w = document.createTreeWalker(document.querySelector('.hd'), NodeFilter.SHOW_TEXT), mal = []; while (w.nextNode()) { const t = w.currentNode; if (!t.textContent.trim() || t.parentElement.closest('.md-an-num,#md-decor,script,style')) continue; const g = document.createRange(); g.selectNodeContents(t); for (const q of g.getClientRects()) if (q.width && q.right > n.left && q.left < n.right && q.bottom > n.top && q.top < n.bottom) mal.push(t.textContent.trim()) } return n.width > 0 && !mal.length }));
  await tocarNum(P); await P.waitForTimeout(200); OK('tocar el número tira papelitos', await P.evaluate(() => document.querySelectorAll('.md-an-papel').length) === 60);
  await P.clock.runFor(7000); await P.waitForTimeout(200); OK('…y se limpian solos', await P.evaluate(() => document.querySelectorAll('.md-an-papel').length) === 0);
  const ctx = P.context(); await P.close();
  P = await abrir('2026-12-31', { saludo: 1, ctx }); await P.clock.runFor(6000); await P.waitForTimeout(300); OK('el 31 no lo repite en el mismo aparato', await ov(P) === ''); await P.close();
  P = await abrir('2027-01-02', { saludo: 1, ctx }); await P.clock.runFor(4000); await P.waitForTimeout(400); OK('al volver en enero: «¡Feliz Año Nuevo!», una vez', /2027 ¡Feliz Año Nuevo/.test(await ov(P)), (await ov(P)).slice(0, 60));
  await P.click('#md-an-ok'); OK('el botón lo cierra', await ov(P) === ''); await P.close();
  P = await abrir('2027-01-04', { saludo: 1, ctx }); await P.clock.runFor(6000); await P.waitForTimeout(300); OK('y no vuelve a salir', await ov(P) === ''); await ctx.close();
  /* no se pone encima de una atención */
  P = await abrir('2026-12-30', { saludo: 1, ya: () => { show('atencion'); $('#f-paciente').value = 'Paciente Ficticia' } }); await P.clock.runFor(8000); await P.waitForTimeout(300);
  OK('no sale encima de una atención a medio cargar', await ov(P) === ''); await P.evaluate(() => clearForm()); await P.clock.runFor(5000); await P.waitForTimeout(300);
  OK('…sale cuando queda libre', /2027/.test(await ov(P))); await P.context().close();
  /* celular, decoración apagada, sin animaciones */
  P = await abrir('2026-12-30', { cel: 1, saludo: 1 }); await P.clock.runFor(4500); await P.waitForTimeout(500);
  OK('en el celular entra entero', await P.evaluate(() => { const q = document.querySelector('.md-an-card').getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight }));
  if (process.env.FOTOS) await P.screenshot({ path: path.join(process.env.FOTOS, 'an-cel-' + N + '.png') });
  await P.click('#md-an-ok'); OK('en el celular no hay desborde a lo ancho', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  if (process.env.FOTOS) { await P.clock.runFor(8000); await P.waitForTimeout(300); await P.screenshot({ path: path.join(process.env.FOTOS, 'an-cel2-' + N + '.png') }); } await P.context().close();
  P = await abrir('2026-12-30', { saludo: 1, antes: () => { mdPref('TEMP', 0); mdAplicarTema() } }); await P.clock.runFor(6000); await P.waitForTimeout(300); let r = await mira(P);
  OK('con la decoración apagada: nada', r.tema === '' && !r.num && await ov(P) === ''); await P.context().close();
  P = await abrir('2026-12-29', { quieto: 1 }); await tocarNum(P); OK('con movimiento reducido no tira papelitos', await P.evaluate(() => document.body.classList.contains('md-anim-siempre') || document.querySelectorAll('.md-an-papel').length === 0)); await P.context().close();
  OK('sin errores de página', !errs.length, errs.slice(0, 3)); OK('ninguna salida a la red real', !red.length, red.slice(0, 3));
  await b.close(); console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 500)); console.log('FALLA'); process.exit(1) });
