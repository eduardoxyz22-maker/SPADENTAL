/* Chatbot de WhatsApp en el panel (16/12/2026): la tarjeta de ⚙️ Ajustes (qué mandaría hoy, lo último, el modo),
   quién la ve y quién la cambia, y lo que contestó el paciente en 📅 Citas.
   Chromium real, el Apps Script del panel en memoria, datos ficticios, sin red.  Uso: PANEL=spa|cos node -r ./netguard.js e2e-bot-panel.js */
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
  const RealDate = Date, T = '2026-12-16T14:00:00Z';
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return new RealDate(T).valueOf(); } };
  const sv = r => s.handle({ action: 'save', registro: Object.assign({ clinicaId: CID, hora: '10:00', profesional: 'Dra. Mirna', tipo: 'Recurrente', canal: 'Facebook', servicios: [], total: 0, acuenta: 0, saldo: 0, pagos: [], cobrosPosteriores: [], cobroInicialFechado: true, ts: '2026-12-01T14:00:00Z' }, r) });
  sv({ id: 'bc1', fecha: '2026-12-17', hora: '15:30', paciente: 'Ana Ficticia Confirma', celular: '70011111', estado: 'Agendada', confirmadaWa: '2026-12-16T13:05:00Z', contactado: true, contactadoTs: '2026-12-16T13:00:00Z', avisadaWa: '2026-12-16T13:00:00Z' });
  sv({ id: 'bc2', fecha: '2026-12-17', hora: '11:00', paciente: 'Bea Ficticia Reprograma', celular: '70022222', estado: 'Agendada', reprogramarWa: '2026-12-16T13:10:00Z', contactado: false, contactadoTs: '2026-12-16T13:00:00Z' });
  sv({ id: 'bc3', fecha: '2026-12-17', hora: '09:00', paciente: 'Caro Ficticia Mañana', celular: '70033333', estado: 'Agendada' });
  sv({ id: 'bl1', fecha: '2026-06-10', paciente: 'Dani Ficticia Limpieza', celular: '70044444', estado: 'Atendido', servicios: [{ nom: 'Limpieza dental', cant: 1, precio: 150 }], total: 150, acuenta: 150 });
  const an = (c, modo, est, resp) => { s.ctx.botAnotar(c, modo, est, 'recordatorio_cita', ['x'], 'wamid.' + c.clave, ''); if (resp) { const f = s.ctx.botFilasWa().pop(); s.ctx.botHojaWa().getRange(f.fila, 11, 1, 1).setValues([[resp]]); } };
  an({ clave: 'cita|bc1|2026-12-17', tipo: 'cita', paciente: 'Ana Ficticia Confirma', tel: '59170011111' }, 'real', 'respondido', 'Confirmó ✅');
  an({ clave: 'cita|bc2|2026-12-17', tipo: 'cita', paciente: 'Bea Ficticia Reprograma', tel: '59170022222' }, 'real', 'respondido', 'Pidió reprogramar ↺');
  sv({ id: 'bc4', fecha: '2026-12-17', hora: '12:00', paciente: 'Flor Ficticia Avisada', celular: '70066666', estado: 'Agendada' });
  an({ clave: 'cita|bc4|2026-12-17', tipo: 'cita', paciente: 'Flor Ficticia Avisada', tel: '59170066666' }, 'real', 'leido');
  s.ctx.botAnotar({ clave: 'x', tipo: 'control', paciente: 'Eva Ficticia Error', tel: '59170055555' }, 'real', 'error', 'control_pendiente', [], '', 'Template name does not exist');
  /* fase 1: un turno aceptado y una urgencia, para «Por responder» */
  const resp1 = (t) => { const f = s.ctx.botFilasWa().pop(); s.ctx.botHojaWa().getRange(f.fila, 11, 1, 2).setValues([[t, '2026-12-16T13:20:00Z']]); };
  s.ctx.botAnotar({ clave: 'control|gabi ficticia turno|limpieza|2026-06-01', tipo: 'control', paciente: 'Gabi Ficticia Turno', tel: '59170088888' }, 'real', 'respondido', 'propuesta_control', ['Gabi'], 'wamid.g', 'turno 2026-12-18 10:00');
  resp1('Aceptó el turno viernes 18/12 · 10:00 📅');
  s.ctx.botAnotar({ clave: 'msj|u1', tipo: 'mensaje', paciente: 'Hilda Ficticia Dolor', tel: '59170077777' }, 'real', 'recibido', '', '', 'u1', 'me sangra la encía desde ayer');
  resp1('🚨 Urgente');

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [], dialogos = []; let resp = true;
  const abrir = async (clave, ancho) => {
    const P = await (await b.newContext({ viewport: { width: ancho || 1200, height: 1100 }, deviceScaleFactor: FOTOS ? 2 : 1 })).newPage();
    P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => { dialogos.push(d.message()); return resp ? d.accept() : d.dismiss(); });
    await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
      if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'), { panel: true })) });
      if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
    await P.clock.install({ time: new Date(T) });
    await P.goto('file://' + FILE); await P.waitForTimeout(800);
    await P.fill('#gate-pass', clave); await P.click('#gate-btn'); await P.waitForTimeout(2000);
    await P.evaluate(() => pullServer()); await P.waitForTimeout(1000);
    return P;
  };
  const aj = async P => { await P.evaluate(() => { show('config'); try { mdAjGrupo('md-aj-msj') } catch (e) {} }); await P.waitForTimeout(1200); };
  const txt = (P, sel) => P.evaluate(q => ($(q) || {}).innerText || '', sel);

  /* 1 · la dueña */
  const D = await abrir('bo-duena-1'); await aj(D);
  OK('1 la tarjeta «Chatbot de WhatsApp» está en Ajustes y en el índice', await D.evaluate(() => !!$('#md-bot') && $('#md-bot').offsetParent !== null && !!$('#md-aj-it-bot')));
  const t1 = await txt(D, '#md-bot');
  OK('1 viene Apagado y lo dice', /Ahora:\s*Apagado/.test(t1), t1.slice(0, 160));
  OK('1 la dueña ve dónde elegir días y horas para proponer turnos', await D.evaluate(() => !!$('#md-bot-pa') && $('#md-bot-ph').value === '09:00, 10:00, 11:00, 15:00, 16:00, 17:00' && $('#md-bot-pdias').querySelectorAll('input[data-pd]').length === 6));
  OK('1 a Dani (limpieza) le mandaría la invitación a la limpieza (él elige el día)', /Dani Ficticia Limpieza[\s\S]{0,80}invitación a la limpieza \(limpieza hace 6 meses\)/.test(t1), (t1.match(/Dani Ficticia Limpieza.{0,80}/) || [])[0]);
  OK('1 «Hoy mandaría»: Caro (cita de mañana) y Dani (limpieza); Ana y Bea ya recibieron', /Hoy mandaría \(2\)/i.test(t1) && /Caro Ficticia Mañana/.test(t1) && /Dani Ficticia Limpieza/.test(t1) && !/Hoy mandaría[\s\S]*Ana Ficticia Confirma[\s\S]*Lo último/i.test(t1), t1.match(/Hoy mandaría[\s\S]*?Lo último/i));
  OK('1 «Lo último»: Ana confirmó, Bea pidió reprogramar, y el error con su motivo', /Confirmó ✅/.test(t1) && /Pidió reprogramar/.test(t1) && /no salió/.test(t1) && /Template name does not exist/.test(t1));
  if (FOTOS) { await D.evaluate(() => $('#md-bot').scrollIntoView()); await D.waitForTimeout(300); await (await D.$('#md-bot')).screenshot({ path: FOTOS + '/bot-ajustes-' + (SPA ? 'spa' : 'cos') + '.png' }); }
  /* 2 · cambiar a Simulación */
  await D.evaluate(() => { document.querySelector('input[name="md-bot-modo"][value="simulacion"]').click(); $('#md-bot-clinica').value = '77000000'; });
  await D.click('#md-bot-guardar'); await D.waitForTimeout(1500);
  OK('2 Simulación se guarda en la planilla (hoja _Bot) y la tarjeta lo muestra', s.ctx.botCfgLeer().modo === 'simulacion' && s.ctx.botCfgLeer().numeroClinica === '77000000' && /Ahora:\s*Simulación/.test(await txt(D, '#md-bot')));
  /* 2b · los horarios para proponer: sin el sábado y con una hora escrita «14» */
  await D.evaluate(() => { document.querySelector('#md-bot input[data-pd="6"]').click(); $('#md-bot-ph').value = '9:30, 14, 16:00'; });
  await D.click('#md-bot-guardar'); await D.waitForTimeout(1500);
  const pr = s.ctx.botCfgLeer().propuesta;
  OK('2b se guardan los días (sin sábado) y las horas («14» queda 14:00)', pr.dias.join() === '1,2,3,4,5' && pr.horas.join() === '09:30,14:00,16:00', pr);
  await D.evaluate(() => { $('#md-bot-ph').value = '9:30, 25:00'; }); await D.click('#md-bot-guardar'); await D.waitForTimeout(1200);
  OK('2b una hora imposible (25:00) no se guarda y avisa cómo escribirla', s.ctx.botCfgLeer().propuesta.horas.join() === '09:30,14:00,16:00' && /09:00, 10:30/.test(await txt(D, '#toast')), await txt(D, '#toast'));
  /* 3 · prueba sin número: no deja */
  await D.evaluate(() => { $('#md-bot-ph').value = '9:30, 14, 16:00'; });
  /* 2c · feriados y días cerrados */
  OK('2c la casilla «Sin feriados» viene marcada y se ven los próximos (Navidad)', await D.evaluate(() => $('#md-bot-pf').checked) && /Próximos días sin turno:.*Navidad/.test(await txt(D, '#md-bot')), await txt(D, '#md-bot-pdias'));
  await D.evaluate(() => { $('#md-bot-pc').value = '24/12, 4/1 al 6/1'; }); await D.click('#md-bot-guardar'); await D.waitForTimeout(1200);
  OK('2c «24/12, 4/1 al 6/1» se guarda como 4 días cerrados', s.ctx.botCfgLeer().propuesta.cerrados.join() === '2026-12-24,2027-01-04,2027-01-05,2027-01-06', s.ctx.botCfgLeer().propuesta.cerrados);
  OK('2c y se vuelve a mostrar armado: «24/12/2026, 4/1/2027 al 6/1/2027»', await D.evaluate(() => $('#md-bot-pc').value) === '24/12/2026, 4/1/2027 al 6/1/2027', await D.evaluate(() => $('#md-bot-pc').value));
  await D.evaluate(() => { $('#md-bot-pc').value = '32/12'; }); await D.click('#md-bot-guardar'); await D.waitForTimeout(1200);
  OK('2c un día que no existe (32/12) no se guarda y avisa cómo escribirlo', s.ctx.botCfgLeer().propuesta.cerrados.length === 4 && /días cerrados/.test(await txt(D, '#toast')), await txt(D, '#toast'));
  await D.evaluate(() => { $('#md-bot-pc').value = ''; $('#md-bot-ph').value = '9:30, 14, 16:00'; });
  await D.evaluate(() => { document.querySelector('input[name="md-bot-modo"][value="prueba"]').click(); $('#md-bot-prueba').value = ''; });
  await D.click('#md-bot-guardar'); await D.waitForTimeout(1200);
  OK('3 «Prueba» sin tu número: no se guarda y avisa', s.ctx.botCfgLeer().modo === 'simulacion' && /número de prueba/.test(await txt(D, '#toast')), await txt(D, '#toast'));
  /* 4 · encender pide confirmación; si dice que no, no cambia */
  resp = false; dialogos.length = 0;
  await D.evaluate(() => { document.querySelector('input[name="md-bot-modo"][value="real"]').click(); });
  await D.click('#md-bot-guardar'); await D.waitForTimeout(800);
  OK('4 «Encendido» pregunta antes; con «Cancelar» queda como estaba', dialogos.some(d => /Encender el chatbot/.test(d)) && s.ctx.botCfgLeer().modo === 'simulacion', dialogos);
  resp = true;
  /* 5 · 📅 Citas: lo que contestaron */
  await D.evaluate(() => show('cita')); await D.waitForTimeout(800);
  const tc = await D.evaluate(() => document.body.innerText);
  OK('5 en Citas: Ana «✅ confirmó por WhatsApp», Bea «↺ pidió reprogramar · llamala», Flor «🤖 avisada por WhatsApp»', /confirmó por WhatsApp/.test(tc) && /pidió reprogramar · llamala/.test(tc) && /avisada por WhatsApp/.test(tc));
  OK('5 el panel NO guardó nada del bot en las citas (se calcula al listar)', !/confirmadaWa|avisadaWa/.test(JSON.stringify(s.ctx.getSheet().getRange(1, 1, s.ctx.getSheet().getLastRow(), s.ctx.COLS.length).getValues().filter(f => f[0] === 'bc4'))));
  /* 5c · «Por responder» */
  const tp = await txt(D, '#md-wapend');
  OK('5c «Por responder» arriba en Citas: la urgencia primero, después Bea (reprogramar) y Gabi (turno)', /Por responder\s*3/.test(tp) && tp.indexOf('Hilda') < tp.indexOf('Bea') && tp.indexOf('Bea') < tp.indexOf('Gabi') && /me sangra la encía/.test(tp) && /viernes 18\/12 a las 10:00/.test(tp), tp.slice(0, 400));
  if (FOTOS) { await D.evaluate(() => $('#md-wapend').scrollIntoView()); await D.waitForTimeout(300); await (await D.$('#md-wapend')).screenshot({ path: FOTOS + '/bot-porresponder-' + (SPA ? 'spa' : 'cos') + '.png' }); }
  await D.evaluate(() => { const b = [...document.querySelectorAll('#md-wapend button')].find(x => /Agendar/.test(x.textContent)); b.click(); }); await D.waitForTimeout(600);
  const fo = await D.evaluate(() => ({ p: $('#q-paciente').value, c: $('#q-cel').value, f: $('#q-fecha').value, h: $('#q-hora').value, m: ($('#q-motivo') || {}).value, abierto: document.body.classList.contains('md-ag-on') }));
  OK('5c «📅 Agendar» abre el formulario ya completo (Gabi, su celular, 18/12 10:00, limpieza)', fo.abierto && fo.p === 'Gabi Ficticia Turno' && fo.c === '70088888' && fo.f === '2026-12-18' && fo.h === '10:00' && fo.m === 'Limpieza', fo);
  if (FOTOS) { await D.screenshot({ path: FOTOS + '/bot-agendar-' + (SPA ? 'spa' : 'cos') + '.png' }); }
  await D.evaluate(() => mdAgendarCerrar());
  await D.evaluate(() => { const it = [...document.querySelectorAll('#md-wapend .md-wp-it')].find(x => /Hilda/.test(x.textContent)); [...it.querySelectorAll('button')].find(x => /Listo/.test(x.textContent)).click(); }); await D.waitForTimeout(1200);
  OK('5c «✓ Listo» en la urgencia: sale de la lista y queda anotado en la hoja del panel', !/Hilda/.test(await txt(D, '#md-wapend')) && s.ctx.getSpreadsheet().getSheetByName('_WhatsAppListo').getLastRow() === 2);
  await D.evaluate(() => pullServer()); await D.waitForTimeout(800);
  OK('5c …y no vuelve al leer de nuevo', !/Hilda/.test(await txt(D, '#md-wapend')) && /Gabi/.test(await txt(D, '#md-wapend')));
  /* 5b · guardar Ajustes le pasa al bot el nombre de la clínica */
  await D.evaluate(() => { CFG.clinica = 'Clínica Ficticia Nueva'; return saveCfg(); }); await D.waitForTimeout(1500);
  OK('5b guardar Ajustes deja en «_Bot» el nombre de la clínica para el bot', s.ctx.botCfgLeer().panel.clinica === 'Clínica Ficticia Nueva', s.ctx.botCfgLeer().panel);
  if (FOTOS) { const el = await D.$('text=confirmó por WhatsApp'); if (el) { await el.scrollIntoViewIfNeeded(); await D.screenshot({ path: FOTOS + '/bot-citas-' + (SPA ? 'spa' : 'cos') + '.png' }); } }
  /* 6 · recepción: ve, no cambia */
  const E = await abrir('bo-equipo-1'); await aj(E);
  await E.evaluate(() => show('cita')); await E.waitForTimeout(600);
  OK('6 recepción ve «Por responder» en Citas', /Gabi/.test(await txt(E, '#md-wapend')));
  await aj(E);
  OK('6 recepción ve la tarjeta y lo último, sin el formulario', await E.evaluate(() => !!$('#md-bot') && $('#md-bot').offsetParent !== null && !$('#md-bot-guardar') && /Lo último/i.test($("#md-bot").innerText)));
  OK('6 y si lo intenta por su cuenta, el servidor dice que no', s.handle({ action: 'botCfg', bot: { modo: 'real' }, token: s.ctx.nuevaSesion({ rol: 'equipo', prof: '', h: v.equipo, fabrica: false }) }, { panel: true }).error === 'sin_permiso');
  /* 7 · la doctora: nada */
  const M = await abrir('bo-doc-1'); await M.evaluate(() => { try { show('config') } catch (e) {} }); await M.waitForTimeout(800);
  await M.evaluate(() => { try { show('cita') } catch (e) {} }); await M.waitForTimeout(600);
  OK('7 la doctora no ve «Por responder»', await M.evaluate(() => !$('#md-wapend') || $('#md-wapend').offsetParent === null));
  OK('7 la doctora no ve el chatbot ni lo puede leer', await M.evaluate(() => !$('#md-bot') || $('#md-bot').offsetParent === null) &&
    s.handle({ action: 'botVer', token: s.ctx.nuevaSesion({ rol: 'doctora', prof: 'Dra. Mirna', h: v.prof['Dra. Mirna'], fabrica: false }) }, { panel: true }).error === 'sin_permiso');
  /* 8 · la clave de fábrica no lo cambia */
  OK('8 con la clave de fábrica no se puede tocar el chatbot', s.handle({ action: 'botCfg', bot: { modo: 'real' }, token: s.ctx.nuevaSesion({ rol: 'admin', prof: '', h: v.admin, fabrica: true }) }, { panel: true }).error === 'clave_de_fabrica');
  /* 9 · celular */
  const C = await abrir('bo-duena-1', 390); await aj(C);
  OK('9 en el celular la tarjeta no se sale de la pantalla', await C.evaluate(() => { const c = $('#md-bot'); return !!c && c.getBoundingClientRect().right <= innerWidth + 1 && c.getBoundingClientRect().width <= innerWidth && document.documentElement.scrollWidth <= innerWidth + 1; }));
  if (FOTOS) { await C.evaluate(() => $('#md-bot').scrollIntoView()); await C.waitForTimeout(300); await C.screenshot({ path: FOTOS + '/bot-celular-' + (SPA ? 'spa' : 'cos') + '.png' }); }
  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('sin salir a la red', red.length === 0, red.slice(0, 3));
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
