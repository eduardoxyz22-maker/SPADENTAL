/* «Plan rápido» (12/2026): crear y corregir un plan con lo que se sabe en recepción. Casos reales:
   · Veronica: el plan quedó con 60 etapas «18 1…18 60» de Bs 0, presupuesto 0 y 305 cuotas hasta 2051 (eran
     18 sesiones de Bs 305 y dejó Bs 1.500 de anticipo) → con 305 cuotas no deja guardar; «Corregir plan» lo
     rearma con 18 × 305 = 5.490 y lo pagado sigue a cuenta del mismo plan.
   · Ortodoncia de Bs 8.740 con Bs 1.500 hoy y 18 cuotas → 1 + 18 cuotas por mes calendario, 22 etapas con precio, y el
     cobro de lo de hoy entra a la caja y al plan.
   · El editor de siempre frena 305 cuotas, una etapa que se llama «18» y 61 repeticiones.
   · Un plan largo se ve plegado («Ver todas las etapas / cuotas»).
   Chromium real, .gs real en memoria, datos ficticios, sin red.  Uso: PANEL=spa|cos node -r ./netguard.js e2e-plan-rapido.js */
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
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('pr-duena-1'); s.ctx.guardarVerif(v);
  const RealDate = Date;
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-14T16:00:00Z'])); } static now() { return new RealDate('2026-12-14T16:00:00Z').valueOf(); } };
  const A = 'Paciente Ficticia Orto', V = 'Paciente Ficticia Vero';
  s.handle({ action: 'save', registro: { id: 'pr-v1', clinicaId: CID, fecha: '2026-12-01', hora: '10:00', paciente: A, profesional: 'Dra. Mirna', estado: 'Atendido', celular: '70000001', servicios: [{ nom: 'Consulta', cant: 1, precio: 100 }], total: 100, acuenta: 100, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 100 }], cobrosPosteriores: [], cobroInicialFechado: true, ts: '2026-12-01T14:00:00Z' } });
  const ses = []; for (let i = 1; i <= 60; i++) ses.push({ n: i, desc: '18 ' + i, precio: 0, aparte: false, hecha: false, fecha: '', atencionId: '' });
  const cu = []; for (let i = 1; i <= 305; i++) cu.push({ n: i, fecha: '2026-12-14', monto: 0 });
  s.handle({ action: 'pac', registro: { nombre: V, med: {}, planes: [{ id: 'plvero1', nombre: 'Ortodoncia', fecha: '2026-12-14', estado: 'activo', total: 0, notas: '', prof: 'Dra. Katherine', sesiones: ses, cuotas: cu }] } });
  s.handle({ action: 'save', registro: { id: 'antvero', clinicaId: CID, fecha: '2026-12-14', hora: '10:00', paciente: V, profesional: '', estado: 'Anticipo', celular: '70000002', servicios: [], total: 0, acuenta: 1500, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 1500 }], cobrosPosteriores: [], cobroInicialFechado: true, planId: 'plvero1', anticipoPor: 'Recepción', ts: '2026-12-14T14:00:00Z' } });
  const planSrv = n => (s.handle({ action: 'list' }).pacientes.find(x => x.nombre === n) || {}).planes || [];

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [], dialogos = []; let resp = true;
  const P = await (await b.newContext({ viewport: { width: 900, height: 1000 } })).newPage();
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => { dialogos.push(d.message()); return resp ? d.accept() : d.dismiss(); });
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-14T16:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pr-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => pullServer()); await P.waitForTimeout(1000);
  const val = async (sel, v) => { await P.fill(sel, String(v)); await P.dispatchEvent(sel, 'input'); };
  const res = () => P.evaluate(() => ($('#pr-res') || {}).innerText || '');
  const puede = () => P.evaluate(() => !$('#pr-ok').disabled);

  /* 1 · crear: «＋ Crear plan de tratamiento» abre el plan rápido */
  await P.evaluate(n => abrirPlanes(n), A); await P.waitForTimeout(300);
  await P.evaluate(() => [...document.querySelectorAll('#modal button')].find(b => /Crear plan de tratamiento/.test(b.textContent)).click()); await P.waitForTimeout(300);
  OK('1 «Crear plan» abre el formulario corto (tratamiento, total, hoy deja, cuotas)', await P.evaluate(() => !!$('#pr-nom') && !!$('#pr-tot') && !!$('#pr-ini') && !!$('#pr-ncu')));
  OK('1 sin precio no deja crear y dice por qué', !(await puede()) && /Poné el precio total/.test(await res()), await res());
  await val('#pr-tot', 8740); await val('#pr-ini', 1500); await val('#pr-ncu', 305);
  OK('2 305 cuotas: no deja y avisa «más de 5 años»', !(await puede()) && /305 cuotas son más de 5 años/.test(await res()), await res());
  await val('#pr-ncu', 18); await val('#pr-nses', 18);
  const r3 = await res();
  OK('3 el resumen dice cómo queda: hoy 1.500, 18 cuotas de 402 (última 406), del 14/01/2027 al 14/06/2028', /Hoy deja Bs 1\.500/.test(r3) && /18 cuotas de Bs 402/.test(r3) && /la última de Bs 406/.test(r3) && /del 14\/01\/2027 al 14\/06\/2028/.test(r3) && /22 etapas/.test(r3), r3);
  await P.click('#pr-ok'); await P.waitForTimeout(500);
  OK('3 al crear se abre el cobro de lo de hoy con Bs 1.500 puesto', await P.evaluate(() => $('#an-monto') && $('#an-monto').value === '1500' && /Registrar pago al plan/.test($('#modal').innerText)));
  await P.evaluate(() => document.querySelector('input[name="anmet"][value="QR"]').click());
  await P.evaluate(() => [...document.querySelectorAll('#modal button')].find(x => /Guardar pago/.test(x.textContent)).click()); await P.waitForTimeout(1500);
  const pA = planSrv(A)[0] || {};
  OK('3 en la hoja: total 8.740, 19 cuotas (1.500 + 18 de 402, la última 406), 22 etapas con precio', pA.total === 8740 && (pA.cuotas || []).length === 19 && pA.cuotas[0].monto === 1500 && pA.cuotas[1].monto === 402 && pA.cuotas[18].monto === 406 && pA.cuotas[1].fecha === '2027-01-14' && pA.cuotas[18].fecha === '2028-06-14' && (pA.sesiones || []).length === 22, pA.cuotas && [pA.total, pA.cuotas.length, pA.sesiones.length]);
  OK('3 las etapas cobrables suman el total (instalación + 18 controles)', (pA.sesiones || []).reduce((a, x) => a + (x.precio || 0), 0) === 8740);
  OK('3 el pago de 1.500 entró a la caja y al plan: cuota 1 pagada, falta 7.240', await P.evaluate(n => { const p = planesDe(n)[0]; return cobradoPlan(p) === 1500 && saldoPlan(p) === 7240 && estadoCuotas(p)[0].estado === 'pagada' && totalCobros(filasCajaDia('2026-12-14')) >= 1500; }, A));

  /* 4 · el plan largo se ve plegado */
  await P.evaluate(n => verPlan(n, planesDe(n)[0].id), A); await P.waitForTimeout(400);
  const pleg = await P.evaluate(() => ({ et: document.querySelectorAll('#modal .pl-fila:not(.pl-oculta)').length, cu: document.querySelectorAll('#modal .ses:not(.pl-oculta)').length, btn: [...document.querySelectorAll('.pl-ver-todas')].map(x => x.textContent) }));
  OK('4 al abrir el plan: 3 etapas y 4 cuotas a la vista, con «Ver todas»', pleg.et === 3 && pleg.cu === 4 && pleg.btn.some(t => /Ver todas las etapas \(19 más\)/.test(t)) && pleg.btn.some(t => /Ver todas las cuotas \(15 más\)/.test(t)), pleg);
  await P.evaluate(() => document.querySelector('.pl-ver-todas').click());
  OK('4 «Ver todas las etapas» muestra las 22', await P.evaluate(() => document.querySelectorAll('#modal .pl-fila:not(.pl-oculta)').length) === 22);

  /* 5 · Veronica: corregir el plan roto, sin perder el anticipo */
  await P.evaluate(n => editarPlan(n, 'plvero1'), V); await P.waitForTimeout(400);
  OK('5 «Editar» un plan sin sesiones hechas abre «Corregir plan» y dice que lo pagado sigue a cuenta', await P.evaluate(() => /Corregir plan/.test($('#modal').innerText) && /Lo que ya pagó \(Bs 1\.500\) sigue a cuenta/.test($('#modal').innerText)));
  await val('#pr-nses', 18); await val('#pr-pses', 305); await val('#pr-ncu', 0);
  OK('5 18 × Bs 305: el total sale solo (5.490)', await P.evaluate(() => $('#pr-tot').value) === '5490');
  const r5 = await res();
  OK('5 el resumen: ya pagó 1.500, el resto 3.990 a medida que viene, 18 etapas de Bs 305', /Ya pagó Bs 1\.500/.test(r5) && /Bs 3\.990/.test(r5) && /18 etapas \(18 de Bs 305\)/.test(r5), r5);
  await P.click('#pr-ok'); await P.waitForTimeout(1500);
  const pV = planSrv(V)[0] || {};
  OK('5 en la hoja: mismo plan, 5.490, 18 sesiones de 305, sin las 305 cuotas', pV.id === 'plvero1' && pV.total === 5490 && (pV.sesiones || []).length === 18 && pV.sesiones.every(x => x.precio === 305) && (pV.cuotas || []).length === 0, [pV.id, pV.total, (pV.sesiones || []).length, (pV.cuotas || []).length]);
  OK('5 el anticipo de 1.500 sigue a cuenta del plan: debe 3.990', await P.evaluate(n => { const p = planesDe(n)[0]; return cobradoPlan(p) === 1500 && saldoPlan(p) === 3990; }, V));

  /* 6 · el editor de siempre («Más opciones») también frena */
  await P.evaluate(n => editorPlan(n, null), A); await P.waitForTimeout(300);
  await P.evaluate(() => { PL_ETAPAS = [{ desc: 'Control', cant: 18, precio: 305 }]; pintarEtapasEditor(); $('#pl-nom').value = 'Prueba editor'; $('#pl-tot').value = '5490'; $('#pl-ncuo').value = '305'; });
  dialogos.length = 0; await P.evaluate(n => guardarPlan(n, null), A); await P.waitForTimeout(300);
  OK('6 editor: 305 cuotas no se guardan', (planSrv(A).length === 1) && await P.evaluate(() => /305 cuotas son más de 5 años/.test(($('#toast') || {}).textContent || '')));
  await P.evaluate(() => { $('#pl-ncuo').value = ''; PL_ETAPAS = [{ desc: '18', cant: 60, precio: 0 }]; pintarEtapasEditor(); $('#pl-tot').value = ''; });
  resp = false; dialogos.length = 0; await P.evaluate(n => guardarPlan(n, null), A); await P.waitForTimeout(300); resp = true;
  OK('6 editor: una etapa que se llama «18» pregunta si es el nombre (Cancelar = no guarda)', dialogos.some(m => /se llama solo «18»/.test(m)) && planSrv(A).length === 1, dialogos);
  await P.evaluate(() => { PL_ETAPAS = [{ desc: 'Control', cant: 61, precio: 0 }]; pintarEtapasEditor(); });
  await P.evaluate(n => guardarPlan(n, null), A); await P.waitForTimeout(300);
  OK('6 editor: 61 repeticiones de una etapa no se guardan (antes se cortaba en 60 sin avisar)', planSrv(A).length === 1 && await P.evaluate(() => /máximo son 60/.test(($('#toast') || {}).textContent || '')));

  OK('sin errores de página', !errs.length, errs);
  OK('sin pedidos a la red real', !red.length, red);
  await b.close();
  console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
