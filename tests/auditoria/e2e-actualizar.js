/* Aviso «Hay una versión nueva» → «Actualizar ahora»: actualiza aunque se haya escrito en el buscador o haya
   una ventana abierta; solo pregunta si hay una atención o una cita a medio cargar, y nunca bloquea.
   Chromium real, .gs en memoria, datos ficticios, sin red. Uso: PANEL=spa|cos node -r ./netguard.js e2e-actualizar.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(70), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('ac-duena-9'); s.ctx.guardarVerif(v);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const P = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = [], dialogos = []; let responder = false; P.on('pageerror', e => errs.push(e.message));
  P.on('dialog', d => { dialogos.push(d.message()); responder ? d.accept() : d.dismiss(); });
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) }); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-09T14:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'ac-duena-9'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  const marcar = () => P.evaluate(() => { window.__sinRecargar = 1; });
  const recargo = async () => { await P.waitForTimeout(1200); return await P.evaluate(() => window.__sinRecargar !== 1).catch(() => true); };
  const tocar = () => P.evaluate(() => { if (!document.getElementById('md-version')) { MD_VER.visto = false; mdVersionNueva(); } document.querySelector('#md-version .md-version-ya').click(); });
  const entrar = async () => { await P.fill('#gate-pass', 'ac-duena-9').catch(() => {}); await P.click('#gate-btn').catch(() => {}); await P.waitForTimeout(1500); };

  /* 1 · escribió en el buscador de Pacientes hace un momento (lo que pasaba en la captura) */
  await P.evaluate(() => show('pacientes')); await P.waitForTimeout(200);
  await P.click('#pc-q'); await P.keyboard.type('mateo serrano'); await marcar(); dialogos.length = 0;
  await tocar();
  OK('escribió en el buscador: actualiza sin preguntar', await recargo() && !dialogos.length, dialogos);
  await entrar();

  /* 2 · una ventana abierta (ficha, aviso, lo que sea) sin nada cargado */
  await P.evaluate(() => openModal('<h3>Ventana cualquiera</h3><p>nada que guardar</p>')); await marcar(); dialogos.length = 0;
  await tocar();
  OK('con una ventana abierta: actualiza sin preguntar', await recargo() && !dialogos.length, dialogos);
  await entrar();

  /* 3 · una atención a medio cargar: pregunta; «Cancelar» no actualiza, «Aceptar» sí */
  await P.evaluate(() => show('atencion')); await P.waitForTimeout(200);
  await P.fill('#f-paciente', 'Paciente Ficticia Medio'); await marcar(); dialogos.length = 0; responder = false;
  await tocar();
  OK('atención a medio cargar: pregunta y con «Cancelar» no actualiza', !(await recargo()) && dialogos.length === 1 && /Paciente Ficticia Medio/.test(dialogos[0]), dialogos);
  responder = true; dialogos.length = 0; await tocar();
  OK('…y con «Aceptar» actualiza', await recargo() && dialogos.length === 1, dialogos);
  await entrar();

  /* 4 · una cita a medio cargar: también pregunta */
  await P.evaluate(() => show('cita')); await P.waitForTimeout(200);
  await P.fill('#q-paciente', 'Paciente Ficticia Cita'); await marcar(); dialogos.length = 0; responder = false;
  await tocar();
  OK('cita a medio cargar: pregunta', !(await recargo()) && dialogos.length === 1 && /cita a medio cargar/.test(dialogos[0]), dialogos);
  OK('nunca aparece el aviso viejo «Primero guardá (o cerrá)»', !/Primero guardá/.test(await P.evaluate(() => (document.querySelector('#toast') || {}).textContent || '')));
  OK('sin errores de página', !errs.length, errs);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
