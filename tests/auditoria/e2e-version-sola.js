/* La versión nueva se pone SOLA (24/12/2026): cuando nadie usa el panel, y nunca con algo a medio cargar.
   Chromium real, el panel servido desde una dirección inventada (se «publica» cambiando PANEL_V), .gs en memoria, datos ficticios,
   sin red real. Uso: PANEL=spa|cos node -r ./netguard.js e2e-version-sola.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path'), fs = require('fs');
const SPA = process.env.PANEL === 'spa';
const HTML = fs.readFileSync(path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html'), 'utf8');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(78), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('vs-duena-1'); v.prof = { 'Dra. Mirna': s.ctx.shaHex('vs-doc-1') }; s.ctx.guardarVerif(v);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 375, height: 740 }, locale: 'es-BO', serviceWorkers: 'block' })).newPage();
  const errs = [], red = []; let pub = 'a', cargas = 0, lento = 0, abre = null;
  const conV = l => { const h = HTML.replace(/var PANEL_V='[^']+'/, "var PANEL_V='2030-01-01-" + l + "'"); if (h === HTML) throw new Error('no está PANEL_V'); return h; };
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.addInitScript(() => { window.MD_VER_PRUEBA = true });
  await P.route('**/*', async r => { const q = r.request(), u = q.url();
    if (/^(data|blob):/.test(u)) return r.continue();
    if (u.startsWith('http://panel.test/')) { if (!/pacientes\.html/.test(u)) return r.fulfill({ status: 404, body: '' });
      const nav = q.isNavigationRequest(); if (nav) cargas++;
      return r.fulfill({ contentType: 'text/html; charset=utf-8', body: conV(nav && abre ? abre : pub) }); }
    if (/script\.google/.test(u)) { const body = JSON.stringify(s.handle(JSON.parse(q.postData() || '{}'))); if (lento) await new Promise(z => setTimeout(z, lento)); return r.fulfill({ contentType: 'application/json', body }).catch(() => {}); }
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-24T14:00:00Z') });
  const abrir = async () => { cargas = 0; await P.goto('http://panel.test/pacientes.html'); await P.waitForTimeout(700); };
  await abrir(); await P.fill('#gate-pass', 'vs-doc-1'); await P.click('#gate-btn'); await P.waitForTimeout(1800);
  const V = () => P.evaluate(() => PANEL_V.slice(-1)).catch(() => '?');
  const pasa = async s => { await P.clock.runFor(s * 1000).catch(() => {}); await P.waitForTimeout(700); };
  const publicar = async l => { pub = l; await P.evaluate(() => mdVerRevisar()); await P.waitForTimeout(700); };
  const toco = async () => { await P.mouse.click(180, 300); };
  const cartel = () => P.evaluate(() => { const d = document.querySelector('#md-version'); return d && !d.hidden ? d.textContent : '' });
  const limpio = () => P.evaluate(() => { closeModal(); clearForm(); $('#q-paciente').value = ''; });

  OK('entró la doctora con la versión a', await V() === 'a' && await P.evaluate(() => ROL) === 'doctora');
  await P.evaluate(() => show('agenda')); await toco(); await limpio();
  await publicar('b');
  OK('recién tocó el panel: no se recarga y no molesta con carteles', await V() === 'a' && await cartel() === '', await cartel());
  await pasa(66);
  OK('quieto un minuto: avisa con una cuenta de segundos', /se actualiza en \d+ s/.test(await cartel()), (await cartel()).slice(0, 60));
  if (process.env.FOTOS) await P.screenshot({ path: path.join(process.env.FOTOS, 'v-aviso-' + (SPA ? 'spa' : 'cos') + '.png') });
  OK('en el celular el aviso entra a lo ancho', await P.evaluate(() => [...document.querySelectorAll('#md-version, #md-version *')].every(e => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth })));
  await P.click('#md-version b'); await pasa(20);
  OK('tocar el propio cartel también lo frena', await V() === 'a' && await cartel() === ''); await pasa(47);
  OK('…y si lo dejan quieto, vuelve a contar', /en \d+ s/.test(await cartel()));
  await toco(); await pasa(20);
  OK('si tocan la pantalla durante la cuenta, espera', await V() === 'a' && await cartel() === '');
  await pasa(66); await pasa(20);
  OK('vuelve a quedar quieto: se actualiza SOLO', await V() === 'b', await V());
  OK('sigue con la sesión abierta y en la misma pestaña', await P.evaluate(() => ROL + '|' + document.body.classList.contains('locked') + '|' + document.querySelector('.view.on').id) === 'doctora|false|v-agenda', await P.evaluate(() => ROL + '|' + document.querySelector('.view.on').id));

  /* con algo a medio cargar, nunca */
  const nunca = async (t, prep) => { const antes = await V(); await prep(); await publicar(String.fromCharCode(pub.charCodeAt(0) + 1)); await pasa(400); OK('NO se recarga con ' + t, await V() === antes, await P.evaluate(() => MD_VER.motivo)); };
  await nunca('una atención a medio cargar', async () => { await P.evaluate(() => show('atencion')); await P.fill('#f-paciente', 'Paciente Ficticia Medio'); });
  await P.evaluate(() => show('agenda')); await pasa(400);
  OK('…aunque pase a otra pestaña del panel', await V() === 'b');
  await P.evaluate(() => { show('atencion'); clearForm() }); await pasa(400);
  OK('al terminar de cargar, se actualiza solo', await V() === pub, [await V(), pub]);
  await nunca('una cita a medio cargar', async () => { await P.evaluate(() => show('cita')); await P.fill('#q-paciente', 'Cita Ficticia'); });
  await limpio(); await pasa(400);
  await nunca('un texto escrito en una ventana', async () => { await P.evaluate(() => openModal('<h3>Ventana</h3><textarea id="zz-nota"></textarea>')); await P.click('#zz-nota'); await P.keyboard.type('nota ficticia'); });
  await limpio(); await pasa(400);
  OK('cerrada la ventana, se actualiza', await V() === pub, [await V(), pub]);
  await nunca('un servicio elegido sin guardar', async () => { await P.evaluate(() => { show('atencion'); SRV = [{ nom: 'Consulta', det: '', cant: 1, precio: 100 }]; renderSrv() }) });
  await limpio(); await pasa(400);

  /* subiendo algo */
  lento = 4000; await P.evaluate(() => { MD_VER.toque = 0; window.__sube = fetch('https://script.google.com/x', { method: 'POST', body: '{"action":"info"}' }).catch(() => {}) });
  const antes = await V(); await publicar(String.fromCharCode(pub.charCodeAt(0) + 1)); await pasa(6);
  OK('mientras algo está subiendo, espera', await V() === antes, await P.evaluate(() => MD_VER.motivo).catch(() => 'recargó')); lento = 0; await P.waitForTimeout(4000); await pasa(30);
  OK('cuando terminó de subir, se actualiza', await V() === pub, [await V(), pub]);

  /* el buscador no frena; nadie mirando hace rato: directo */
  await P.evaluate(() => show('pacientes')); await P.fill('#pc-q', 'mateo'); await publicar(String.fromCharCode(pub.charCodeAt(0) + 1)); await pasa(320);
  OK('con algo escrito en el buscador, igual se actualiza', await V() === pub, [await V(), pub]);

  /* freno: el servidor sigue dando la vieja */
  const vieja = await V(); abre = vieja; await P.evaluate(() => { MD_VER.toque = 0 }); await publicar(String.fromCharCode(pub.charCodeAt(0) + 1)); await P.waitForTimeout(900); cargas = 0;
  for (let i = 0; i < 3; i++) { await P.evaluate(() => { MD_VER.toque = 0; mdVerRevisar() }); await P.waitForTimeout(500); await pasa(120); }
  OK('si sigue llegando la versión vieja, no da vueltas: queda el cartel', cargas === 0 && /Hay una versión nueva/.test(await cartel()), [cargas, (await cartel()).slice(0, 40)]);
  abre = null; await P.evaluate(() => document.querySelector('.md-version-ya').click()); await P.waitForTimeout(1500);
  OK('«Actualizar ahora» sigue andando', await V() === pub, [await V(), pub]);

  /* copia vieja guardada en el celular al abrir */
  abre = 'a'; await P.evaluate(() => sessionStorage.removeItem('MD_VER_AUTO')); await abrir(); abre = null;
  OK('abrió con una copia vieja', await V() === 'a'); await P.clock.runFor(5000).catch(() => {}); await P.waitForTimeout(800); await pasa(66); await pasa(20);
  OK('se da cuenta y se pone al día sola', await V() === pub, [await V(), pub]);
  const buena = pub; pub = 'a'; await P.evaluate(() => { MD_VER.confirmarMs = 100; mdVerRevisar() }); await P.waitForTimeout(500); await pasa(400);
  OK('una copia MÁS vieja del servidor no la hace volver atrás', await V() === buena);

  OK('sin errores de página', !errs.length, errs.slice(0, 3)); OK('ninguna salida a la red real', !red.length, red.slice(0, 3));
  await b.close(); console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 600)); console.log('FALLA'); process.exit(1) });
