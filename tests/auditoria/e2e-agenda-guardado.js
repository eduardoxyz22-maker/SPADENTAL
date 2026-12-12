/* Agenda: «Cita agendada» solo cuando de verdad se guardó (auditoría del 11/12). Si el aparato no deja guardar
   (memoria llena / modo privado) y no hay conexión, no se agenda y el formulario queda intacto, sin pedidos de
   escritura; con conexión se sube igual desde la memoria de la pestaña y se confirma al responder el servidor;
   guardada en el aparato pero sin conexión dice «pendiente de subir» y sobrevive a una recarga; un doble clic no
   duplica. Chromium real, .gs real en memoria, datos ficticios, sin red.  Uso: PANEL=spa|cos node -r ./netguard.js e2e-agenda-guardado.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false; s.sesionDirecta = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('ag-duena-1'); s.ctx.guardarVerif(v);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  const P = await ctx.newPage();
  const red = [], errs = [];
  let demora = 0, falla = false;
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) { if (demora) await new Promise(z => setTimeout(z, demora));
      const body = JSON.parse(r.request().postData() || '{}');
      if (falla && body.action === 'save') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'servidor_ocupado' }) });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'), { panel: true })) }); }
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-11T15:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'ag-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => { window.__toasts = []; const _t = toast; toast = function (m) { __toasts.push(String(m)); return _t.apply(this, arguments); };
    /* el aparato «sin lugar»: setItem tira error cuando se pide (como con la memoria llena o en modo privado) */
    window.__sinLugar = false; const _si = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, val) { if (window.__sinLugar && this === window.localStorage) throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return _si.call(this, k, val); };
    window.__mostrarWa = 0; const _mw = mostrarWaCita; mostrarWaCita = function () { __mostrarWa++; }; });
  const llenar = n => P.evaluate(n => { show('cita'); $('#q-fecha').value = '2026-12-15'; $('#q-hora').value = '10:00'; $('#q-paciente').value = n; $('#q-cel').value = '70000123';
    document.querySelector('input[name="qagenda"]').checked = true; const c = document.querySelector('input[name="qcanal"]'); if (c) c.checked = true; }, n);
  const saves = n => s.calls('save').filter(x => x.body.registro && x.body.registro.paciente === n).length;
  const enServidor = n => s.ctx.doList({ rol: 'admin', prof: '' }).registros.filter(r => r.paciente === n).length;
  const ultimo = () => P.evaluate(() => __toasts.slice(-1)[0] || '');
  const form = () => P.evaluate(() => $('#q-paciente').value);

  /* 1. sin lugar y sin conexión: no se agenda, el formulario queda, no se escribe nada */
  await P.evaluate(() => { __sinLugar = true; CONNECTED = false; });
  await llenar('Paciente Ficticia Uno'); await P.evaluate(() => guardarCita()); await P.waitForTimeout(400);
  OK('sin lugar y sin conexión: dice que no se agendó', /No se agendó/.test(await ultimo()), await ultimo());
  OK('…el formulario sigue con los datos', await form() === 'Paciente Ficticia Uno');
  OK('…no quedó en la lista ni en la cola, y no se mandó nada', await P.evaluate(() => !DATA.some(r => r.paciente === 'Paciente Ficticia Uno') && !pend().some(x => x.rec && x.rec.paciente === 'Paciente Ficticia Uno')) && saves('Paciente Ficticia Uno') === 0);
  OK('…y nunca dijo «Cita agendada»', await P.evaluate(() => !__toasts.some(m => /Cita agendada/.test(m))));

  /* 2. sin lugar pero con conexión: se sube desde la memoria; «agendada» recién con la respuesta; doble clic no duplica */
  await P.evaluate(() => { CONNECTED = true; __toasts.length = 0; }); demora = 600;
  await P.evaluate(() => { guardarCita(); guardarCita(); }); await P.waitForTimeout(150);
  OK('sin lugar, con conexión: mientras sube dice «Agendando…», no «agendada»', await P.evaluate(() => __toasts.some(m => /Agendando/.test(m)) && !__toasts.some(m => /Cita agendada/.test(m))), await P.evaluate(() => __toasts));
  OK('…el formulario no se limpia hasta que confirme', await form() === 'Paciente Ficticia Uno');
  await P.waitForTimeout(1500);
  OK('…confirmado: «Cita agendada» y el formulario limpio', /Cita agendada para el 15\/12\/2026/.test(await ultimo()) && await form() === '', await ultimo());
  OK('…una sola cita en el servidor pese al doble clic', enServidor('Paciente Ficticia Uno') === 1, enServidor('Paciente Ficticia Uno'));
  OK('…y el aviso de WhatsApp una sola vez', await P.evaluate(() => __mostrarWa) === 1);
  demora = 0;

  /* 3. con lugar pero sin conexión: «pendiente de subir», queda en la cola y sobrevive a recargar */
  await P.evaluate(() => { __sinLugar = false; CONNECTED = false; __toasts.length = 0; });
  await llenar('Paciente Ficticia Dos'); await P.evaluate(() => guardarCita()); await P.waitForTimeout(300);
  OK('con lugar, sin conexión: «pendiente de subir», no «agendada»', /pendiente de subir/.test(await ultimo()) && await P.evaluate(() => !__toasts.some(m => /Cita agendada/.test(m))), await ultimo());
  OK('…queda en la cola de este aparato', await P.evaluate(() => pend().some(x => x.rec && x.rec.paciente === 'Paciente Ficticia Dos')));
  OK('…y NO prepara el WhatsApp de confirmación (la cita todavía no está en la hoja)', await P.evaluate(() => __mostrarWa) === 1, await P.evaluate(() => __mostrarWa));
  OK('…el aviso dice que el WhatsApp se prepara cuando suba', /WhatsApp de confirmación aparece cuando suba/.test(await ultimo()), await ultimo());
  OK('…guardada en el aparato (no solo en memoria): sobrevive a recargar', await P.evaluate(() => { try { return PEND_MEM === null && JSON.parse(localStorage.getItem(K_PEND) || '[]').some(x => x.rec && x.rec.paciente === 'Paciente Ficticia Dos'); } catch (e) { return false; } }));
  await P.reload(); await P.waitForTimeout(1500);

  /* 4. lo normal: con lugar y con conexión → «Cita agendada» y una sola fila */
  await P.fill('#gate-pass', 'ag-duena-1').catch(() => {}); await P.click('#gate-btn').catch(() => {}); await P.waitForTimeout(2000);
  await P.evaluate(() => { window.__toasts = []; const _t = toast; toast = function (m) { __toasts.push(String(m)); return _t.apply(this, arguments); }; });
  await P.waitForTimeout(1500);
  OK('al volver la conexión, la pendiente se sube sola', enServidor('Paciente Ficticia Dos') === 1);
  await llenar('Paciente Ficticia Tres'); await P.evaluate(() => guardarCita()); await P.waitForTimeout(1200);
  OK('normal: «Cita agendada» y una sola cita en el servidor', /Cita agendada/.test(await ultimo()) && enServidor('Paciente Ficticia Tres') === 1, await ultimo());
  OK('normal: el WhatsApp de confirmación aparece (con la cita ya en la hoja)', await P.evaluate(() => /Cita agendada ✅/.test(($('#modal')||{}).innerText||'') && /Le confirmamos su cita/.test(($('#modal')||{}).innerText||'')));
  await P.evaluate(() => closeModal());

  /* 5. el servidor tarda: el formulario se limpia (quedó en el aparato) pero el WhatsApp espera la confirmación */
  await P.evaluate(() => { window.__mostrarWa = 0; const _mw = mostrarWaCita; mostrarWaCita = function (r) { __mostrarWa++; return _mw.apply(this, arguments); }; });
  demora = 900; await llenar('Paciente Ficticia Cuatro'); await P.evaluate(() => guardarCita()); await P.waitForTimeout(250);
  OK('servidor lento: mientras no confirma, no hay WhatsApp de confirmación', await P.evaluate(() => __mostrarWa) === 0 && await P.evaluate(() => !($('#ov').classList.contains('on') && (($('#modal')||{}).innerText||'').includes('Le confirmamos'))), await P.evaluate(() => [__mostrarWa, (($('#modal')||{}).innerText||'').slice(0,80), $('#ov') && $('#ov').className]));
  await P.waitForTimeout(1600);
  OK('…cuando confirma, aparece el WhatsApp', await P.evaluate(() => __mostrarWa) === 1 && await P.evaluate(() => $('#ov').classList.contains('on') && (($('#modal')||{}).innerText||'').includes('Paciente Ficticia Cuatro') && (($('#modal')||{}).innerText||'').includes('Le confirmamos su cita')) && enServidor('Paciente Ficticia Cuatro') === 1);
  await P.evaluate(() => closeModal()); demora = 0;

  /* 6. el servidor contesta {ok:false}: queda pendiente en el aparato y no se le confirma nada al paciente */
  falla = true; await P.evaluate(() => { __toasts.length = 0; });
  await llenar('Paciente Ficticia Cinco'); await P.evaluate(() => guardarCita()); await P.waitForTimeout(900);
  OK('servidor con error: no hay WhatsApp de confirmación y dice «pendiente de subir»', await P.evaluate(() => __mostrarWa) === 1 && /pendiente de subir/.test(await ultimo()) && enServidor('Paciente Ficticia Cinco') === 0, [await ultimo(), await P.evaluate(() => __mostrarWa)]);
  OK('…aunque alguien llame al WhatsApp a mano, no lo arma mientras no subió', await P.evaluate(() => { const r = DATA.find(x => x.paciente === 'Paciente Ficticia Cinco'); closeModal(); mostrarWaCita(r); return !(($('#ov')&&$('#ov').classList.contains('on'))&&(($('#modal')||{}).innerText||'').includes('Le confirmamos')); }), await P.evaluate(() => [hayPendiente((DATA.find(x => x.paciente === 'Paciente Ficticia Cinco')||{}).id), (($('#modal')||{}).innerText||'').slice(0,80)]));
  falla = false;
  /* 7. la que quedó pendiente sube después (desde la cola): ahí sí aparece su WhatsApp */
  await P.evaluate(() => flushQueue()); await P.waitForTimeout(1500);
  OK('al subir después, aparece el WhatsApp de esa cita', enServidor('Paciente Ficticia Cinco') === 1 && await P.evaluate(() => $('#ov').classList.contains('on') && (($('#modal')||{}).innerText||'').includes('Paciente Ficticia Cinco')), await P.evaluate(() => (($('#modal')||{}).innerText||'').slice(0, 80)));
  await P.evaluate(() => closeModal());
  /* 8. si hay otra ventana abierta cuando la hoja confirma, no la pisa: el WhatsApp aparece al cerrarla */
  demora = 800; await llenar('Paciente Ficticia Seis'); await P.evaluate(() => { guardarCita(); openModal('<h3>Registrar pago</h3><input id="x-otra">'); }); await P.waitForTimeout(1500);
  OK('con otra ventana abierta, no la pisa', await P.evaluate(() => /Registrar pago/.test(($('#modal')||{}).innerText||'') && $('#ov').classList.contains('on')) && enServidor('Paciente Ficticia Seis') === 1);
  await P.evaluate(() => closeModal()); await P.waitForTimeout(700);
  OK('…y al cerrarla aparece el WhatsApp de la cita', await P.evaluate(() => $('#ov').classList.contains('on') && (($('#modal')||{}).innerText||'').includes('Paciente Ficticia Seis')));
  await P.evaluate(() => closeModal()); demora = 0;

  /* 9. «Próxima cita» al guardar una atención: el resumen no le confirma la cita al paciente mientras sube;
        al cerrarlo, cuando la cita ya está en la hoja, aparece su WhatsApp de confirmación */
  demora = 700;
  await P.click('nav button[data-v="atencion"]'); await P.evaluate(() => clearForm());
  if (!(await P.$eval('#f-prof', e => e.readOnly))) await P.fill('#f-prof', 'Dra. Mirna');
  await P.fill('#f-paciente', 'Paciente Ficticia Siete'); await P.fill('#f-cel', '70011122');
  await P.evaluate(() => { var i = document.querySelector('#seg-canal input'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true }));
    SRV = [{ nom: 'Consulta ficticia', det: '', cant: 1, precio: 100, lab: '', piezas: [] }]; renderSrv(); });
  await P.dispatchEvent('#srv-list .s-precio', 'input');
  await P.fill('#f-acuenta', '100'); await P.dispatchEvent('#f-acuenta', 'input'); await P.evaluate(() => { setRadio('metodo', 'Efectivo'); recalcSaldo() });
  await P.fill('#f-prox', '2026-12-20'); await P.fill('#f-prox-hora', '09:30');
  await P.click('#btn-save'); await P.waitForTimeout(300);
  const recibo = await P.evaluate(() => (($('#modal')||{}).innerText||''));
  OK('9 el resumen de la atención no dice «Próxima cita» mientras la cita sube', /Atención guardada|Guardado/.test(recibo) && !/Próxima cita: /.test(recibo) && /está subiendo a la hoja/.test(recibo), recibo.slice(0, 200));
  await P.waitForTimeout(1800);
  OK('9 …la cita ya está en la hoja', s.ctx.doList({ rol: 'admin', prof: '' }).registros.some(r => r.paciente === 'Paciente Ficticia Siete' && r.estado === 'Agendada' && r.fecha === '2026-12-20'));
  await P.evaluate(() => closeModal()); await P.waitForTimeout(700);
  const conf = await P.evaluate(() => $('#ov').classList.contains('on') ? (($('#modal')||{}).innerText||'') : '');
  OK('9 al cerrar el resumen aparece el WhatsApp que confirma la cita del 20/12', /Le confirmamos su cita/.test(conf) && /20\/12\/2026/.test(conf) && /Paciente Ficticia Siete/.test(conf), conf.slice(0, 120));
  await P.evaluate(() => closeModal()); demora = 0;

  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
