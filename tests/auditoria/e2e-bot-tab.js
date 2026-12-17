/* Pestaña «🤖 Bot» (17/12/2026): las conversaciones del WhatsApp del bot, una tarjeta por celular, con lo que mandó
   y lo que contestó el paciente en orden; «Por responder» / «Resueltos por el bot» / «Todo»; Agendar, Abrir paciente,
   Escribirle y Listo; quién la ve. Chromium real, el Apps Script del panel en memoria, datos ficticios, sin red.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-bot-tab.js   (FOTOS=carpeta para guardar capturas) */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
const CID = SPA ? 'spadental' : 'cosmetic';
const FOTOS = process.env.FOTOS || '';
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('bo-duena-1'); v.equipo = s.ctx.shaHex('bo-equipo-1'); v.prof = { 'Dra. Mirna': s.ctx.shaHex('bo-doc-1') }; s.ctx.guardarVerif(v);
  const RealDate = Date, T = '2026-12-16T22:00:00Z';
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return new RealDate(T).valueOf(); } };
  const adm = { rol: 'admin', prof: '' };
  const sv = r => s.handle({ action: 'save', registro: Object.assign({ clinicaId: CID, hora: '10:00', profesional: 'Dra. Mirna', tipo: 'Recurrente', canal: 'Facebook', servicios: [], total: 0, acuenta: 0, saldo: 0, pagos: [], cobrosPosteriores: [], cobroInicialFechado: true, ts: '2026-12-01T14:00:00Z' }, r) });
  sv({ id: 'bc1', fecha: '2026-12-17', hora: '15:30', paciente: 'Ana Ficticia Confirma', celular: '70011111', estado: 'Agendada' });
  sv({ id: 'bc2', fecha: '2026-12-17', hora: '11:00', paciente: 'Bea Ficticia Reprograma', celular: '70022222', estado: 'Agendada' });
  sv({ id: 'bc3', fecha: '2026-12-17', hora: '09:00', paciente: 'Carla Ficticia Escribe', celular: '70033333', estado: 'Agendada' });
  sv({ id: 'bl1', fecha: '2026-06-10', paciente: 'Gabi Ficticia Turno', celular: '70088888', estado: 'Atendido', servicios: [{ nom: 'Limpieza dental', cant: 1, precio: 150 }], total: 150, acuenta: 150 });
  sv({ id: 'bh1', fecha: '2026-11-02', paciente: 'Hilda Ficticia Dolor', celular: '70077777', estado: 'Atendido', servicios: [{ nom: 'Consulta', cant: 1, precio: 50 }], total: 50, acuenta: 50 });
  s.ctx.doBotCfg({ modo: 'real', numeroPrueba: '70099000', numeroClinica: '70000001' }, adm);
  /* una fila de la bandeja con la hora que quiero */
  const sh = () => s.ctx.botHojaWa();
  const fila = (c, modo, est, plant, vars, det, ts, resp, rts, wamid) => {
    sh().appendRow(s.ctx.botFila(c, modo, est, plant, vars, wamid || '', det)); const n = sh().getLastRow();
    sh().getRange(n, 1, 1, 1).setValues([[ts]]); if (resp) sh().getRange(n, 11, 1, 2).setValues([[resp, rts || ts]]); };
  const CL = SPA ? 'Ezequiel Spadental' : 'Cosmetic Dental & Face Center', cl = () => CL;
  /* el texto con HTML (que no se tiene que ejecutar) va solo cuando no se sacan capturas */
  const XSS = FOTOS ? '' : ' <img src=x onerror="window.__xss=1">';
  /* Ana: recordatorio, tocó «Confirmo», el bot le contestó */
  fila({ clave: 'cita|bc1|2026-12-17', tipo: 'cita', paciente: 'Ana Ficticia Confirma', tel: '59170011111' }, 'real', 'respondido', 'recordatorio_cita', ['Ana', cl(), 'jueves 17/12', '15:30 h'], '', '2026-12-16T13:00:00Z', 'Confirmó ✅', '2026-12-16T13:12:00Z', 'wamid.a');
  fila({ clave: 'sal|59170011111', tipo: 'salida', paciente: 'Ana Ficticia Confirma', tel: '59170011111' }, 'real', 'bot', '', '', '¡Gracias Ana! Su cita queda confirmada. Le esperamos en ' + CL + ' 🦷', '2026-12-16T13:12:00Z');
  /* 🧠 Ana pregunta algo y Claude lo resuelve solo */
  fila({ clave: 'msj|ia1', tipo: 'texto', paciente: 'Ana Ficticia Confirma', tel: '59170011111' }, 'real', 'recibido', '', '', '¿con qué doctora es?', '2026-12-16T14:00:00Z', '🧠 Pregunta con quién es su cita', '2026-12-16T14:00:05Z');
  fila({ clave: 'sal|59170011111', tipo: 'salida', paciente: 'Ana Ficticia Confirma', tel: '59170011111' }, 'real', 'bot', '', '', 'Hola Ana 😊 Su cita del jueves 17/12 a las 15:30 es con la Dra. Mirna.', '2026-12-16T14:00:06Z');
  /* Bea: pidió reprogramar → para recepción */
  fila({ clave: 'cita|bc2|2026-12-17', tipo: 'cita', paciente: 'Bea Ficticia Reprograma', tel: '59170022222' }, 'real', 'respondido', 'recordatorio_cita', ['Bea', cl(), 'jueves 17/12', '11:00 h'], '', '2026-12-16T13:00:30Z', 'Pidió reprogramar ↺', '2026-12-16T14:40:00Z', 'wamid.b');
  /* Carla: escribió «sí, confirmo» y el bot lo entendió */
  fila({ clave: 'cita|bc3|2026-12-17', tipo: 'cita', paciente: 'Carla Ficticia Escribe', tel: '59170033333' }, 'real', 'respondido', 'recordatorio_cita', ['Carla', cl(), 'jueves 17/12', '09:00 h'], '', '2026-12-16T13:01:00Z', 'Confirmó ✅ (escribió)', '2026-12-16T15:05:00Z', 'wamid.c');
  fila({ clave: 'msj|cx1', tipo: 'texto', paciente: 'Carla Ficticia Escribe', tel: '59170033333' }, 'real', 'recibido', '', '', 'sí, confirmo 👍', '2026-12-16T15:05:00Z');
  fila({ clave: 'sal|59170033333', tipo: 'salida', paciente: 'Carla Ficticia Escribe', tel: '59170033333' }, 'real', 'bot', '', '', '¡Gracias Carla! Su cita queda confirmada. Le esperamos en ' + CL + ' 🦷', '2026-12-16T15:05:00Z');
  /* Gabi: le propuso un turno y lo aceptó → «Agendar» */
  fila({ clave: 'control|gabi ficticia turno|limpieza|2026-06-10', tipo: 'control', paciente: 'Gabi Ficticia Turno', tel: '59170088888' }, 'real', 'respondido', 'propuesta_control', ['Gabi', cl(), 'limpieza', 'viernes 18/12', '10:00 h'], 'turno 2026-12-18 10:00', '2026-12-16T13:02:00Z', 'Aceptó el turno viernes 18/12 · 10:00 📅', '2026-12-16T16:20:00Z', 'wamid.g');
  /* Hilda: urgencia (y un texto con HTML que no se tiene que ejecutar) */
  fila({ clave: 'msj|u1', tipo: 'mensaje', paciente: 'Hilda Ficticia Dolor', tel: '59170077777' }, 'real', 'recibido', '', '', 'me sangra la encía desde ayer' + XSS, '2026-12-16T18:30:00Z', '🚨 Urgente', '2026-12-16T18:30:00Z');
  fila({ clave: 'sal|59170077777', tipo: 'salida', paciente: 'Hilda Ficticia Dolor', tel: '59170077777' }, 'real', 'bot', '', '', 'Ya le avisamos a recepción 🙏 Si tiene dolor fuerte o sangrado, llámenos ahora al 70000001.', '2026-12-16T18:30:00Z');
  /* Eva: el recordatorio no salió */
  fila({ clave: 'control|eva|limpieza|2026-06-01', tipo: 'control', paciente: 'Eva Ficticia Error', tel: '59170055555' }, 'real', 'error', 'control_pendiente', ['Eva', cl(), 'limpieza'], 'HTTP 400 (132001) Template name does not exist', '2026-12-16T13:03:00Z');
  /* Fer: en simulación (no se mandó) y una fila «omitido» de la misma clave (se manda en la hora siguiente: no se repite) */
  fila({ clave: 'control|fer|limpieza|2026-06-02', tipo: 'control', paciente: 'Fer Ficticia Simulada', tel: '59170012345' }, 'simulacion', 'omitido', 'control_pendiente', ['Fer', cl(), 'limpieza'], 'sin tiempo', '2026-12-16T12:00:00Z');
  fila({ clave: 'control|fer|limpieza|2026-06-02', tipo: 'control', paciente: 'Fer Ficticia Simulada', tel: '59170012345' }, 'simulacion', 'simulado', 'control_pendiente', ['Fer', cl(), 'limpieza'], 'no se mandó: modo simulación', '2026-12-16T13:04:00Z');
  /* Lucho: pidió la baja */
  fila({ clave: 'baja|59170066666', tipo: 'baja', paciente: '', tel: '59170066666' }, 'real', 'baja', '', '', 'BAJA', '2026-12-16T17:00:00Z');
  fila({ clave: 'sal|59170066666', tipo: 'salida', paciente: '', tel: '59170066666' }, 'real', 'error', '', '', 'no salió (HTTP 400 (131047) Re-engagement message): Listo, no le enviaremos más recordatorios automáticos.', '2026-12-16T17:00:00Z');
  /* un desconocido escribió «Hola» con el bot en prueba (no se le contestó) */
  fila({ clave: 'msj|z1', tipo: 'mensaje', paciente: '', tel: '59162834000' }, 'prueba', 'recibido', '', '', 'Hola', '2026-12-15T20:00:00Z');
  /* tu número de prueba: un recordatorio de prueba de Dani, y vos contestando */
  fila({ clave: 'cita|bd1|2026-12-17', tipo: 'cita', paciente: 'Dani Ficticia Prueba', tel: '59170044444' }, 'prueba', 'prueba', 'recordatorio_cita', ['Dani', cl(), 'jueves 17/12', '10:00 h'], 'a tu número de prueba', '2026-12-15T13:00:00Z', 'Pidió reprogramar ↺', '2026-12-15T13:30:00Z', 'wamid.d');
  fila({ clave: 'sal|59170099000', tipo: 'salida', paciente: 'Dani Ficticia Prueba', tel: '59170099000' }, 'prueba', 'bot', '', '', 'Gracias por avisarnos. Su cita se mantiene hasta que recepción le confirme otro horario; le escribimos desde el 70000001. 🦷', '2026-12-15T13:30:00Z');

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const abrir = async (clave, ancho, alto, srv) => { srv = srv || s;
    const P = await (await b.newContext({ viewport: { width: ancho || 1366, height: alto || 900 }, deviceScaleFactor: FOTOS ? 2 : 1 })).newPage();
    P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
    await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
      if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(srv.handle(JSON.parse(r.request().postData() || '{}'), { panel: true })) });
      if (/^https:\/\/wa\.me\//.test(u)) return r.abort();
      if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
    await P.clock.install({ time: new Date(T) });
    await P.goto('file://' + FILE); await P.waitForTimeout(800);
    await P.fill('#gate-pass', clave); await P.click('#gate-btn'); await P.waitForTimeout(2000);
    await P.evaluate(() => pullServer()); await P.waitForTimeout(1000);
    return P;
  };
  const bot = async P => { await P.evaluate(() => show('bot')); await P.waitForTimeout(1500); };
  const tarjetas = P => P.evaluate(() => [...document.querySelectorAll('#v-bot .md-bt-c')].map(c => ({ n: c.querySelector('.md-bt-n b').innerText, chip: c.querySelector('.md-bt-h .pill').innerText, t: c.innerText })));

  /* 1 · la dueña */
  const D = await abrir('bo-duena-1');
  const nav = await D.evaluate(() => { const bs = [...document.querySelectorAll('header nav button[data-v]')].map(b => b.dataset.v); const b = document.querySelector('header nav button[data-v="bot"]');
    return { orden: bs, vis: !!b && b.offsetParent !== null, txt: b && b.innerText.trim(), pill: ($('#nav-bot') || {}).textContent, pillVis: !!$('#nav-bot') && $('#nav-bot').style.display !== 'none', ico: !!(b && b.querySelector('.md-nav-i svg')) }; });
  OK('1 hay pestaña «Bot» al lado de Recordatorios, con su ícono', nav.vis && nav.orden.indexOf('bot') === nav.orden.indexOf('agenda') + 1 && /Bot/.test(nav.txt) && nav.ico, nav);
  OK('1 la pestaña avisa cuántos esperan a recepción (3: Hilda, Bea, Gabi)', nav.pillVis && nav.pill === '3', nav);
  OK('1 el menú entra entero en 1366 px', await D.evaluate(() => { const n = $('header nav'); return n.scrollWidth <= n.clientWidth + 1; }));
  await bot(D);
  OK('1 la vista «Bot» está abierta', await D.evaluate(() => $('#v-bot').classList.contains('on') && document.querySelector('header nav button[data-v="bot"]').classList.contains('on')));
  const res = await D.evaluate(() => ($('#md-bt-res') || {}).innerText || '');
  OK('1 el resumen: mandó 5 recordatorios (4 reales y 1 de prueba), 8 le escribieron, resolvió solo 3, 3 esperan', /el bot mandó 5 recordatorios · 8 le escribieron · resolvió solo 3 · 3 esperan a recepción/.test(res), res);
  let T1 = await tarjetas(D);
  OK('1 arranca en «Por responder» con 3, lo urgente primero', T1.length === 3 && /Hilda/.test(T1[0].n) && /Urgente/.test(T1[0].chip) && T1.some(t => /Bea/.test(t.n) && /reprogramar/i.test(t.chip)) && T1.some(t => /Gabi/.test(t.n) && /turno/.test(t.chip)), T1.map(t => [t.n, t.chip]));
  const hil = T1[0].t;
  OK('1 Hilda: lo que escribió (como texto, sin ejecutar el HTML) y lo que contestó el bot', /me sangra la encía desde ayer/.test(hil) && (FOTOS || /desde ayer <img/.test(hil)) && /el bot contestó/.test(hil) && /Ya le avisamos a recepción/.test(hil) && await D.evaluate(() => !window.__xss && !document.querySelector('#v-bot img')), hil.slice(0, 300));
  OK('1 Hilda: «Llamalo ahora», Escribirle (wa.me con su número), Abrir paciente y Listo', /Llamalo ahora/.test(hil) && await D.evaluate(() => { const c = document.querySelector('#v-bot .md-bt-c'); const a = c.querySelector('a.btn'); return !!a && /^https:\/\/wa\.me\/59170077777\?text=Hola%20Hilda/.test(a.href) && /Abrir paciente/.test(c.innerText) && /✓ Ya lo atendí/.test(c.innerText); }));
  const gab = T1.find(t => /Gabi/.test(t.n)).t;
  OK('1 Gabi: la plantilla completa con sus datos, los botones, y «tocó Aceptó el turno»; botón «Agendar 10:00»', /ya le toca su limpieza\. Tenemos libre el viernes 18\/12 a las 10:00 h/.test(gab) && /Sí, me sirve/.test(gab) && /tocó\s*Aceptó el turno/i.test(gab) && /Agendar 10:00/.test(gab), gab.slice(0, 400));
  /* filtros */
  await D.click('#md-bt-filtros label:nth-child(2)'); await D.waitForTimeout(300);
  T1 = await tarjetas(D);
  OK('1 «Resueltos por el bot»: Carla (escribió y lo entendió), Ana (tocó Confirmo) y la baja', T1.length === 3 && T1.some(t => /Carla/.test(t.n) && /Confirmó/.test(t.chip)) && T1.some(t => /Ana/.test(t.n) && /Lo resolvió el bot/.test(t.chip)) && T1.some(t => /Baja/i.test(t.chip)), T1.map(t => [t.n, t.chip]));
  const car = T1.find(t => /Carla/.test(t.n)).t;
  OK('1 Ana: lo que entendió Claude (🧠) al medio y su respuesta', /¿con qué doctora es\?[\s\S]*🧠 Pregunta con quién es su cita[\s\S]*Su cita del jueves 17\/12 a las 15:30 es con la Dra\. Mirna/.test(T1.find(t => /Ana/.test(t.n)).t), T1.find(t => /Ana/.test(t.n)).t.slice(0, 600));
  OK('1 Ana (registrada): su próxima cita en la tarjeta', /Próxima cita: jue 17\/12 15:30/.test(T1.find(t => /Ana/.test(t.n)).t), T1.find(t => /Ana/.test(t.n)).t.slice(-200));
  OK('1 Carla: su texto, «El bot lo anotó: Confirmó ✅» y la respuesta del bot, en ese orden', /sí, confirmo 👍[\s\S]*El bot lo anotó: Confirmó ✅[\s\S]*¡Gracias Carla!/.test(car), car.slice(0, 500));
  await D.click('#md-bt-filtros label:nth-child(3)'); await D.waitForTimeout(300);
  T1 = await tarjetas(D);
  const pru = T1.find(t => /Tu número de prueba/.test(t.n));
  OK('1 «Todo»: 10 conversaciones (la de tu número de prueba junta los recordatorios de prueba)', T1.length === 10 && !!pru && /Recordatorio de cita de prueba · Dani|Cita de prueba · Dani/i.test(pru.t) && /pruebas de Dani Ficticia Prueba/i.test(pru.t), T1.map(t => [t.n, t.chip]));
  const eva = T1.find(t => /Eva/.test(t.n)).t;
  OK('1 Eva: el recordatorio que no salió, con el motivo, y «⚠️ No salió» arriba', /no salió/.test(eva) && /\(132001\) Template name does not exist/.test(eva) && /No salió/.test(T1.find(t => /Eva/.test(t.n)).chip), eva.slice(0, 300));
  const fer = T1.find(t => /Fer/.test(t.n));
  OK('1 Fer (simulación): «Simulado», una sola burbuja (la fila «omitido» no se repite)', fer && /Simulado/.test(fer.chip) && (fer.t.match(/ya le toca su limpieza/g) || []).length === 1 && /simulación: no se mandó/.test(fer.t), fer && fer.t.slice(0, 300));
  const luc = T1.find(t => /70066666/.test(t.n)).t;
  OK('1 la respuesta del bot que no salió: el texto limpio y el motivo con su código', /Listo, no le enviaremos más/.test(luc) && !/no salió \(HTTP/.test(luc.split('\n').find(l => /Listo, no le/.test(l)) || '') && /HTTP 400 \(131047\) Re-engagement message/.test(luc), luc.slice(0, 400));
  OK('1 cada conversación abre en lo último (abajo)', await D.evaluate(() => [...document.querySelectorAll('#v-bot .md-bt-hilo')].every(h => h.scrollHeight <= h.clientHeight + 1 || h.scrollTop + h.clientHeight >= h.scrollHeight - 2)));
  OK('1 en Ajustes › «Lo último», lo que contestó el bot se lee con su texto', await D.evaluate(async () => { show('config'); await new Promise(r => setTimeout(r, 900)); const t = ($('#md-bot-band') || {}).innerText || ''; show('bot'); return /Contestó el bot/.test(t) && /le contestó/.test(t) && /Ya le avisamos a recepción/.test(t); }));
  await D.waitForTimeout(800); await D.click('#md-bt-filtros label:nth-child(3)'); await D.waitForTimeout(300);
  OK('1 el desconocido aparece con su número (sin nombre) y «Escribió»', T1.some(t => t.n === '62834000' && /Escribió/.test(t.chip)), T1.map(t => t.n));
  OK('1 el desconocido lleva 👤 en el círculo (no la primera cifra)', await D.evaluate(() => { const c = [...document.querySelectorAll('#v-bot .md-bt-c')].find(c => c.querySelector('.md-bt-n b').innerText === '62834000'); return !!c && c.querySelector('.md-bt-av').innerText === '👤'; }));
  /* capturas */
  if (FOTOS) { await D.click('#md-bt-filtros label:nth-child(1)'); await D.waitForTimeout(300); await D.evaluate(() => window.scrollTo(0, 0));
    await D.screenshot({ path: path.join(FOTOS, 'bot-tab-pc-' + (SPA ? 'spa' : 'cos') + '.png'), fullPage: false });
    await D.click('#md-bt-filtros label:nth-child(3)'); await D.waitForTimeout(300);
    await D.screenshot({ path: path.join(FOTOS, 'bot-tab-pc-todo-' + (SPA ? 'spa' : 'cos') + '.png'), fullPage: true }); }
  /* Hilda está registrada pero sin cita: lo dice y tiene «📅 Agendar» que abre la cita con su nombre */
  await D.click('#md-bt-filtros label:nth-child(1)'); await D.waitForTimeout(300);
  OK('1 Hilda (registrada, sin cita): «Sin cita agendada» y «Agendar»', await D.evaluate(() => { const c = [...document.querySelectorAll('#v-bot .md-bt-c')].find(c => /Hilda/.test(c.innerText)); return /Sin cita agendada/.test(c.innerText) && [...c.querySelectorAll('button')].some(b => /Agendar/.test(b.innerText)); }));
  await D.evaluate(() => { const c = [...document.querySelectorAll('#v-bot .md-bt-c')].find(c => /Hilda/.test(c.innerText)); [...c.querySelectorAll('button')].find(b => /Agendar/.test(b.innerText)).click(); });
  await D.waitForTimeout(500);
  OK('1 «Agendar» de Hilda abre la cita nueva con su nombre y celular', await D.evaluate(() => $('#v-cita').classList.contains('on') && /Hilda Ficticia Dolor/.test(($('#q-paciente') || {}).value || '') && /70077777/.test(($('#q-cel') || {}).value || '')), await D.evaluate(() => [($('#q-paciente') || {}).value, ($('#q-cel') || {}).value]));
  await D.evaluate(() => show('bot')); await D.waitForTimeout(400);
  /* Listo y Agendar */
  await D.click('#md-bt-filtros label:nth-child(1)'); await D.waitForTimeout(300);
  await D.evaluate(() => { const c = [...document.querySelectorAll('#v-bot .md-bt-c')].find(c => /Hilda/.test(c.innerText)); [...c.querySelectorAll('button')].find(b => /Ya lo atendí/.test(b.innerText)).click(); });
  await D.waitForTimeout(1200);
  T1 = await tarjetas(D);
  const listoHoja = s.ctx.getSpreadsheet().getSheetByName('_WhatsAppListo');
  OK('1 «✓ Listo» en Hilda: sale de «Por responder», queda anotado y la pestaña dice 2', T1.length === 2 && !T1.some(t => /Hilda/.test(t.n)) && listoHoja && listoHoja.getLastRow() === 2 && await D.evaluate(() => $('#nav-bot').textContent) === '2', T1.map(t => t.n));
  await D.evaluate(() => { const c = [...document.querySelectorAll('#v-bot .md-bt-c')].find(c => /Gabi/.test(c.innerText)); [...c.querySelectorAll('button')].find(b => /Agendar/.test(b.innerText)).click(); });
  await D.waitForTimeout(1200);
  const ag = await D.evaluate(() => ({ cita: $('#v-cita').classList.contains('on'), pac: $('#q-paciente').value, f: $('#q-fecha').value, h: $('#q-hora').value }));
  OK('1 «📅 Agendar» de Gabi: va a Citas con paciente, viernes 18/12 y 10:00 ya puestos', ag.cita && ag.pac === 'Gabi Ficticia Turno' && ag.f === '2026-12-18' && ag.h === '10:00', ag);
  await bot(D);
  await D.evaluate(() => { const c = [...document.querySelectorAll('#v-bot .md-bt-c')].find(c => /Bea/.test(c.innerText)); [...c.querySelectorAll('button')].find(b => /Abrir paciente/.test(b.innerText)).click(); });
  await D.waitForTimeout(1000);
  OK('1 «👤 Abrir paciente» abre la ficha de Bea', await D.evaluate(() => !!$('#modal') && $('#modal').offsetParent !== null && /Bea Ficticia Reprograma/i.test($('#modal').innerText)));
  await D.evaluate(() => { try { closeModal() } catch (e) {} });
  /* en Prueba: aviso, y «Por responder» vacío lleva a «Todo» */
  s.ctx.doBotCfg({ modo: 'prueba' }, adm);
  const D2 = await abrir('bo-duena-1'); await bot(D2);
  const tp = await D2.evaluate(() => $('#v-bot').innerText);
  OK('1 en Prueba: lo dice arriba (solo te contesta a vos)', /Modo Prueba: los recordatorios van a tu número \(70099000\) y el bot solo te contesta a vos/.test(tp), tp.slice(0, 400));
  s.ctx.doBotCfg({ modo: 'real' }, adm);

  /* 2 · recepción la ve; sin «Ajustes del bot» */
  const E = await abrir('bo-equipo-1'); await bot(E);
  OK('2 recepción ve la pestaña y las conversaciones (sin el botón de Ajustes del bot)', await E.evaluate(() => $('#v-bot').classList.contains('on') && document.querySelectorAll('#v-bot .md-bt-c').length >= 1 && !/Ajustes del bot/.test($('#v-bot').innerText)));
  /* 3 · la doctora no la ve */
  const M = await abrir('bo-doc-1');
  const doc = await M.evaluate(() => { const b = document.querySelector('header nav button[data-v="bot"]'); show('bot'); return { boton: !!b && b.offsetParent !== null, abierta: !!$('#v-bot') && $('#v-bot').classList.contains('on') && $('#v-bot').offsetParent !== null }; });
  OK('3 la doctora no ve la pestaña ni puede abrirla', !doc.boton && !doc.abierta, doc);

  /* 4 · el celular (390 px) */
  const C = await abrir('bo-duena-1', 390, 844); await bot(C);
  const cel = await C.evaluate(() => ({ ancho: document.documentElement.scrollWidth, tarj: document.querySelectorAll('#v-bot .md-bt-c').length }));
  OK('4 en 390 px no hay scroll de costado y se ven las tarjetas', cel.ancho <= 390 && cel.tarj >= 1, cel);
  OK('4 en el celular, «Bot» está en «Más» y el nombre se lee entero', await C.evaluate(() => { mdAbrirHoja(); const ok = /Bot/.test($('#md-hoja').innerText); mdCerrarHoja();
    const n = document.querySelector('#v-bot .md-bt-n b'); return { ok, sw: n.scrollWidth, cw: n.clientWidth, t: n.innerText }; }).then(x => { console.log(JSON.stringify(x)); return x.ok && x.sw <= x.cw + 1; }));
  if (FOTOS) { await C.evaluate(() => window.scrollTo(0, 0)); await C.screenshot({ path: path.join(FOTOS, 'bot-tab-cel-' + (SPA ? 'spa' : 'cos') + '.png'), fullPage: false }); }


  /* 5 · más de 200 filas (lo que trae el servidor): lo que espera a recepción igual tiene su tarjeta, y el resumen dice desde cuándo */
  for (let i = 0; i < 205; i++) fila({ clave: 'control|sim' + i + '|limpieza|2026-06-01', tipo: 'control', paciente: 'Sim Ficticio ' + i, tel: '5917' + String(1000000 + i) }, 'simulacion', 'simulado', 'control_pendiente', ['Sim', cl(), 'limpieza'], 'no se mandó', '2026-12-16T21:00:00Z');
  const G = await abrir('bo-duena-1'); await bot(G);
  const T5 = await tarjetas(G), r5 = await G.evaluate(() => $('#md-bt-res').innerText);
  OK('5 con 200+ filas: Bea y Gabi siguen en «Por responder» (aunque sus mensajes ya no vengan)', T5.length === 2 && T5.some(t => /Bea/.test(t.n) && /reprogramar/i.test(t.chip)) && T5.some(t => /Gabi/.test(t.n) && /Agendar 10:00/.test(t.t)), T5.map(t => [t.n, t.chip]));
  OK('5 el resumen dice «Desde el …» en vez de «Últimos 7 días»', /^Desde el 16\/12 17:00: el bot mandó/.test(r5), r5);

  /* 6 · como está hoy: Prueba, dos «Hola» de personas que escribieron, sin respuestas del bot guardadas */
  const s2 = gsServer(GS); s2.shimClaves = false; s2.ctx.guardarVerif(s.ctx.leerVerif()); s2.ctx.Date = s.ctx.Date;
  s2.ctx.doBotCfg({ modo: 'prueba', numeroPrueba: '70099000', numeroClinica: '70000001' }, adm);
  const sh2 = s2.ctx.botHojaWa();
  [['59170099000', '2026-12-16T15:10:00Z'], ['59162834000', '2026-12-16T19:40:00Z']].forEach(([t, ts], i) => { sh2.appendRow(s2.ctx.botFila({ clave: 'msj|h' + i, tipo: 'mensaje', paciente: '', tel: t }, i ? 'prueba' : 'apagado', 'recibido', '', '', 'h' + i, 'Hola')); sh2.getRange(sh2.getLastRow(), 1, 1, 1).setValues([[ts]]); });
  const H = await abrir('bo-duena-1', 1366, 900, s2); await bot(H);
  const T6 = await tarjetas(H), t6 = await H.evaluate(() => $('#v-bot').innerText);
  OK('6 sin nada por responder arranca en «Todo»: tu número y la otra persona, cada uno con su «Hola»', T6.length === 2 && T6.some(t => /Tu número de prueba/.test(t.n)) && T6.some(t => t.n === '62834000' && /Hola/.test(t.t)) && /Modo Prueba/.test(t6), T6.map(t => [t.n, t.chip]));
  if (FOTOS) { await H.evaluate(() => window.scrollTo(0, 0)); await H.screenshot({ path: path.join(FOTOS, 'bot-tab-hoy-' + (SPA ? 'spa' : 'cos') + '.png'), fullPage: false }); }
  await H.click('#md-bt-filtros label:nth-child(1)'); await H.waitForTimeout(300);
  OK('6 «Por responder» vacío lo explica (en Prueba, mirá «Todo»)', /Nada por responder\. \(Con el bot en Prueba, mirá «Todo»\.\)/.test(await H.evaluate(() => $('#v-bot').innerText)));

  OK('sin errores de la página', errs.length === 0, errs.slice(0, 3));
  OK('sin salir a la red', red.length === 0, red.slice(0, 3));
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
