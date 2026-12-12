/* «Registrar pago» repartido (Bs 300 en tres visitas): el aviso final dice lo que confirmó la hoja, parte por parte
   (auditoría Astra 12/12: decía «2 guardadas» con solo 1 confirmada, porque un {ok:false} contaba como guardado).
   Sin conexión y con el aparato sin espacio, no se registra (antes decía «guardado» y se perdía al recargar); lo
   mismo en «Registrar pago» de una sola visita. Chromium real, .gs real en memoria, datos ficticios, sin red.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-reparto-estado.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
const CID = SPA ? 'spadental' : 'cosmetic';
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('re-duena-1'); s.ctx.guardarVerif(v);
  const RealDate = Date;
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-11T16:00:00Z'])); } static now() { return new RealDate('2026-12-11T16:00:00Z').valueOf(); } };
  const at = (id, pac, fecha) => s.handle({ action: 'save', registro: { id, clinicaId: CID, fecha, hora: '10:00', paciente: pac, profesional: 'Dra. Ficticia', estado: 'Atendido', celular: '70000004',
    servicios: [{ nom: 'Control', cant: 1, precio: 100 }], total: 100, acuenta: 0, saldo: 100, metodo: '', pagos: [], cobrosPosteriores: [], cobroInicialFechado: true, ts: fecha + 'T14:00:00.000Z' } });
  const A = 'Paciente Ficticia Partes', B = 'Paciente Ficticia Sin Lugar', C = 'Paciente Ficticia Una Visita';
  at('re-1', A, '2026-12-01'); at('re-2', A, '2026-12-02'); at('re-3', A, '2026-12-03');
  at('re-4', B, '2026-12-04'); at('re-5', B, '2026-12-05'); at('re-6', C, '2026-12-06');
  const reg = id => s.handle({ action: 'list' }).registros.find(r => r.id === id);

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const D = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  D.on('pageerror', e => errs.push(e.message)); D.on('dialog', d => d.accept());
  /* la hoja confirma solo la parte de rp-1; rp-2 contesta {ok:false} (servidor ocupado); rp-3 se corta (sin respuesta) */
  let modo = 'normal';
  await D.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) {
      const body = JSON.parse(r.request().postData() || '{}'), id = body.registro && body.registro.id;
      if (modo === 'partes' && body.action === 'save' && id === 're-2') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'servidor_ocupado' }) });
      if (modo === 'partes' && body.action === 'save' && id === 're-3') return r.abort();
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(body)) }); }
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await D.clock.install({ time: new Date('2026-12-11T16:00:00Z') });
  await D.goto('file://' + FILE); await D.waitForTimeout(800);
  await D.fill('#gate-pass', 're-duena-1'); await D.click('#gate-btn'); await D.waitForTimeout(2000);
  await D.evaluate(() => pullServer()); await D.waitForTimeout(800);
  await D.evaluate(() => { window.__toasts = []; const _t = toast; toast = function (m) { __toasts.push(String(m)); return _t.apply(this, arguments); };
    window.__sinLugar = false; const _si = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, val) { if (window.__sinLugar && this === window.localStorage) throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return _si.call(this, k, val); }; });
  const toasts = () => D.evaluate(() => __toasts.slice());
  const pagarLote = async (pac, monto) => { await D.evaluate(n => cobrarSaldoPaciente(n), pac); await D.waitForTimeout(300);
    await D.fill('#cps-m', String(monto)); await D.evaluate(() => document.querySelector('input[name="cpsmet"][value="Efectivo"]').click());
    await D.evaluate(n => guardarSaldoPaciente(n), pac); await D.waitForTimeout(2500); };

  /* 1 · Bs 300 en tres partes: la hoja confirma solo una */
  modo = 'partes'; await D.evaluate(() => { __toasts.length = 0; });
  await pagarLote(A, 300);
  let t = await toasts(), fin = t.slice(-1)[0] || '';
  OK('1 el aviso final: «1 de 3 partes confirmadas en la hoja (Bs 100)»', /1 de 3 partes confirmadas en la hoja \(Bs 100\)/.test(fin), t);
  OK('1 …y «2 guardadas en este aparato, pendientes de subir (Bs 200)»', /2 guardadas en este aparato, pendientes de subir \(Bs 200\)/.test(fin), fin);
  OK('1 nunca dijo que eran 2 las confirmadas, ni «repartido ✅»', !t.some(m => /2 de 3 partes (ya están en la hoja|confirmadas)/.test(m)) && !t.some(m => /repartido en 3 visitas/.test(m)), t);
  OK('1 en la hoja: solo rp-1 cobrado', reg('re-1').acuenta === 100 && reg('re-2').acuenta === 0 && reg('re-3').acuenta === 0, ['re-1', 're-2', 're-3'].map(id => reg(id).acuenta));
  OK('1 las dos que faltan quedan en la cola del aparato (sobreviven a recargar)', await D.evaluate(() => PEND_MEM === null && ['re-2', 're-3'].every(id => JSON.parse(localStorage.getItem(K_PEND) || '[]').some(x => x.rec && x.rec.id === id))));
  /* vuelve la normalidad: se suben solas y no se duplica */
  modo = 'normal'; await D.evaluate(() => flushQueue()); await D.waitForTimeout(2000);
  OK('1 al reintentar suben las dos, sin duplicar', ['re-1', 're-2', 're-3'].every(id => reg(id).acuenta === 100 && (reg(id).cobrosPosteriores || []).length === 1), ['re-1', 're-2', 're-3'].map(id => [reg(id).acuenta, (reg(id).cobrosPosteriores || []).length]));

  /* 2 · todo confirmado: «repartido ✅» recién al final */
  await D.evaluate(() => { __toasts.length = 0; });
  at('re-7', A, '2026-12-07'); at('re-8', A, '2026-12-08'); await D.evaluate(() => pullServer()); await D.waitForTimeout(800);
  await pagarLote(A, 200); t = await toasts();
  OK('2 todo confirmado: primero «Registrando…», al final «repartido en 2 visitas ✅»', /Registrando el pago de Bs 200 en 2 visitas/.test(t[0] || '') && /Pago de Bs 200 repartido en 2 visitas · queda debiendo Bs \d[\d.]* ✅/.test(t.slice(-1)[0] || ''), t);

  /* 3 · sin conexión y sin espacio en el aparato: no se registra (antes decía «guardado» y se perdía al recargar) */
  await D.evaluate(() => { __toasts.length = 0; __sinLugar = true; CONNECTED = false; });
  await pagarLote(B, 200); t = await toasts();
  OK('3 lote sin conexión ni espacio: «No se registró el pago…»', t.some(m => /No se registró el pago: no hay conexión y este aparato no puede guardarlo/.test(m)) && !t.some(m => /guardad|repartido|Registrando/.test(m)), t);
  OK('3 …y no cambió nada (ni en el panel ni en la cola)', await D.evaluate(() => ['re-4', 're-5'].every(id => num(DATA.find(r => r.id === id).acuenta) === 0) && !pend().some(x => x.rec && /re-[45]/.test(x.rec.id))));
  await D.evaluate(() => closeModal());
  await D.evaluate(() => { __toasts.length = 0; cobrarSaldo('re-6'); }); await D.waitForTimeout(300);
  await D.fill('#cp-m', '100'); await D.evaluate(() => document.querySelector('input[name="cpmet"][value="Efectivo"]').click());
  await D.evaluate(() => guardarPago('re-6')); await D.waitForTimeout(800); t = await toasts();
  OK('3 «Registrar pago» de una visita, igual: no se registra y lo dice', t.some(m => /No se registró el pago/.test(m)) && await D.evaluate(() => num(DATA.find(r => r.id === 're-6').acuenta) === 0), t);
  await D.evaluate(() => { closeModal(); __sinLugar = false; CONNECTED = true; });

  /* 4 · sin conexión pero con espacio: «guardado en este aparato, pendiente» (eso sí es cierto) */
  await D.evaluate(() => { __toasts.length = 0; CONNECTED = false; cobrarSaldo('re-6'); }); await D.waitForTimeout(300);
  await D.fill('#cp-m', '100'); await D.evaluate(() => document.querySelector('input[name="cpmet"][value="Efectivo"]').click());
  await D.evaluate(() => guardarPago('re-6')); await D.waitForTimeout(800); t = await toasts();
  OK('4 sin conexión con espacio: «guardado en este aparato, pendiente de confirmar»', t.some(m => /Pago guardado en este aparato, pendiente de confirmar/.test(m)) && await D.evaluate(() => PEND_MEM === null && JSON.parse(localStorage.getItem(K_PEND) || '[]').some(x => x.rec && x.rec.id === 're-6')), t);
  await D.evaluate(() => { CONNECTED = true; }); await D.evaluate(() => flushQueue()); await D.waitForTimeout(1500);
  OK('4 …y al volver la conexión sube una sola vez', reg('re-6').acuenta === 100 && (reg('re-6').cobrosPosteriores || []).length === 1);

  /* 5 · el aviso largo queda más tiempo a la vista */
  OK('5 un aviso largo dura más que 2,6 s', await D.evaluate(() => { toast('x'.repeat(150), 1); const t0 = Date.now(); return true; }) && await D.evaluate(async () => { await new Promise(z => setTimeout(z, 4000)); return $('#toast').classList.contains('on'); }));
  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
