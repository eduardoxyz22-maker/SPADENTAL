/* Las dos preguntas antes de guardar una atención (12/2026): «¿Es la primera vez que viene?» cuando el origen no cierra
   (Nuevo + Paciente antiguo, u Otro sin detalle) y «¿Cuándo vuelve?» cuando no hay próxima fecha.
   Chromium real, .gs real en memoria, datos ficticios. Sin red real. Uso: PANEL=spa|cos node -r ./netguard.js e2e-preguntas.js
   FOTOS=/carpeta guarda capturas. */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const FILE = path.join(__dirname, '..', '..', SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
const GS = path.join(__dirname, '..', '..', SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(78), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const server = gsServer(GS); server.shimClaves = false;
  const v = server.ctx.leerVerif(); v.admin = server.ctx.shaHex('pn-duena-1'); v.prof = { 'Dra. Mirna': server.ctx.shaHex('pn-doc-1') }; server.ctx.guardarVerif(v);
  /* datos para probar las preguntas que ya existían DESPUÉS de las nuevas */
  server.handle({ action: 'pac', registro: { nombre: 'Iris Ficticia', med: {}, planes: [{ id: 'pq-plan', nombre: 'Plan ficticio', fecha: '2026-12-01', estado: 'activo', prof: '', deClinica: true, total: 200, cuotas: [], notas: '',
    sesiones: [{ n: 1, desc: 'Etapa uno', precio: 100 }, { n: 2, desc: 'Etapa dos', precio: 100 }] }] } });
  server.handle({ action: 'save', registro: { id: 'pq-ant', fecha: '2026-12-10', hora: '10:00', paciente: 'Julia Ficticia', profesional: '', estado: 'Anticipo', celular: '70016161', servicios: [], total: 0, acuenta: 80, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 80 }], anticipoPor: 'Recepción' } });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [], dialogos = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-BO', deviceScaleFactor: process.env.FOTOS ? 2 : 1 });
  const P = await ctx.newPage();
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => { dialogos.push(d.message()); d.accept() });
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-22T14:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pn-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => { CFG.prof = ['Dra. Mirna', 'Dra. Brenda']; });
  const foto = async n => { if (process.env.FOTOS) { await P.evaluate(() => { const t = $('#toast'); if (t) t.classList.remove('on') }); await P.waitForTimeout(400); await P.locator('#modal').screenshot({ path: path.join(process.env.FOTOS, n + '-' + (SPA ? 'spa' : 'cos') + '.png') }); } };
  const hoja = pac => server.handle({ action: 'list' }).registros.filter(x => x.paciente === pac);
  const at1 = pac => hoja(pac).filter(x => x.estado === 'Atendido');
  const llenar = async (o) => {
    await P.evaluate(() => { try { closeModal() } catch (e) {} }); await P.waitForTimeout(450);
    if (!o.sigue) { await P.evaluate(() => { closeModal(); show('atencion'); clearForm() }); await P.waitForTimeout(450); await P.evaluate(() => closeModal()); }
    await P.evaluate(o => { if (o.fecha) $('#f-fecha').value = o.fecha; $('#f-prof').value = 'Dra. Mirna'; if (!o.sigue) { $('#f-paciente').value = o.pac; $('#f-cel').value = o.cel || '70011122'; }
      setRadio('tipo', o.tipo || 'Nuevo'); setRadio('canal', o.canal || 'Facebook'); $('#f-canal-det').value = o.det || ''; setRadio('estado', o.estado || 'Atendido');
      SRV = [{ nom: o.srv || 'Consulta ficticia', det: '', cant: 1, precio: 100, lab: '', piezas: [] }]; renderSrv(); recalcTotal();
      $('#f-acuenta').value = o.estado ? '' : '100'; if (!o.estado) setRadio('metodo', 'Efectivo'); recalcSaldo(); if (o.prox) $('#f-prox').value = o.prox; }, o);
  };
  const guardar = async () => { await P.evaluate(() => document.querySelector('#btn-save').click()); await P.waitForTimeout(700); };
  const ve = s => P.evaluate(s => !!document.querySelector('#ov.on ' + s), s);
  const toca = async t => { await P.locator('#modal .preg button', { hasText: t }).first().click(); await P.waitForTimeout(1300); };

  /* 1 · Nuevo + Paciente antiguo */
  await llenar({ pac: 'Ana Ficticia', canal: 'Paciente antiguo' }); await guardar();
  OK('Nuevo + Paciente antiguo: pregunta y no guarda', await ve('#preg-origen') && !hoja('Ana Ficticia').length); await foto('1-origen');
  OK('ningún botón de la ventana dice «Cerrar»: dice «Volver sin guardar»', await P.evaluate(() => ![...document.querySelectorAll('#modal button')].some(b => /cerrar/i.test(b.textContent + b.title)) && /Volver sin guardar/.test($('#modal').textContent)));
  await P.click('#modal .modal-x'); await P.waitForTimeout(500);
  OK('al salir avisa que NO se guardó', /NO se guardó/.test(await P.textContent('#toast')));
  await P.evaluate(() => { $('#toast').textContent = '' }); await guardar(); await P.mouse.click(8, 450); await P.waitForTimeout(500);
  OK('tocar afuera de la ventana también avisa que NO se guardó', !await ve('.preg') && /NO se guardó/.test(await P.textContent('#toast')) && !hoja('Ana Ficticia').length);
  await P.evaluate(() => { $('#toast').textContent = '' }); await guardar(); await P.keyboard.press('Escape'); await P.waitForTimeout(500);
  OK('con Escape también avisa', !await ve('.preg') && /NO se guardó/.test(await P.textContent('#toast')) && !hoja('Ana Ficticia').length);
  OK('cerrar la ventana no guarda ni borra lo escrito', !hoja('Ana Ficticia').length && await P.inputValue('#f-paciente') === 'Ana Ficticia');
  await guardar(); await toca('Facebook');
  OK('elige Facebook y pasa a «¿Cuándo vuelve?»', await ve('#preg-prox') && !hoja('Ana Ficticia').length); await foto('2-prox');
  await toca('En 3 meses'); let r = at1('Ana Ficticia');
  OK('se guarda UNA vez, Nuevo + Facebook + control', r.length === 1 && r[0].tipo === 'Nuevo' && r[0].canal === 'Facebook' && r[0].proxMotivo === 'Control en 3 meses' && !r[0].prox, r[0] && [r[0].tipo, r[0].canal, r[0].prox, r[0].proxMotivo]);
  OK('el control no crea una cita en la agenda', hoja('Ana Ficticia').length === 1);
  OK('el formulario queda limpio y la próxima atención vuelve a preguntar', await P.evaluate(() => $('#f-paciente').value === '' && PROX_OK === ''));

  await llenar({ pac: 'Berta Ficticia', cel: '70033344', canal: 'Paciente antiguo' }); await guardar(); await toca('Ya es paciente'); await toca('Terminó'); r = at1('Berta Ficticia');
  OK('«Ya es paciente»: queda Recurrente y conserva el canal', r.length === 1 && r[0].tipo === 'Recurrente' && r[0].canal === 'Paciente antiguo' && r[0].proxMotivo === 'Terminó el tratamiento', r[0] && [r[0].tipo, r[0].canal]);

  /* pista por celular */
  await llenar({ pac: 'Hijo Ficticio', cel: '70033344', canal: 'Paciente antiguo' }); await guardar();
  OK('avisa que ese celular ya es de otra persona', /Berta Ficticia/.test(await P.textContent('#modal')));

  /* 2 · Otro sin detalle */
  await llenar({ pac: 'Carla Ficticia', cel: '70055566', canal: 'Otro' }); await guardar();
  OK('Otro sin detalle: pregunta', await ve('#preg-origen'));
  await P.locator('#modal .preg button', { hasText: 'Usar esto' }).click(); await P.waitForTimeout(300);
  OK('sin escribir nada no sigue', await ve('#preg-origen'));
  await P.fill('#po-det', 'Feria ficticia'); await toca('Usar esto');
  /* fecha */
  OK('pasa a próxima visita', await ve('#preg-prox'));
  await P.locator('#modal .preg button', { hasText: 'Agendar y guardar' }).click(); await P.waitForTimeout(300);
  OK('sin día elegido no guarda', await ve('#preg-prox') && !hoja('Carla Ficticia').length);
  await P.fill('#pp-f', '2026-12-22'); await P.locator('#modal .preg button', { hasText: 'Agendar y guardar' }).click(); await P.waitForTimeout(300);
  OK('una fecha que no es futura no guarda', await ve('#preg-prox') && !hoja('Carla Ficticia').length);
  await P.fill('#pp-f', '2026-12-29'); await P.fill('#pp-h', '10:30'); await P.fill('#pp-m', 'Segunda sesión'); await toca('Agendar y guardar');
  r = hoja('Carla Ficticia'); const cita = r.filter(x => x.estado === 'Agendada')[0], at = r.filter(x => x.estado === 'Atendido')[0];
  OK('guarda el detalle y agenda la cita', r.length === 2 && at.canal === 'Otro' && at.canalDetalle === 'Feria ficticia' && cita.fecha === '2026-12-29' && cita.hora === '10:30' && cita.proxMotivo === 'Segunda sesión', cita && [cita.fecha, cita.hora, cita.proxMotivo]);
  await llenar({ pac: 'Dora Ficticia', cel: '70077788', canal: 'Otro', det: 'Radio', prox: '2026-12-30' }); await guardar(); await P.waitForTimeout(800);
  OK('con detalle y fecha puestos no pregunta nada', at1('Dora Ficticia').length === 1 && !await ve('.preg'));

  /* 3 · cuándo NO preguntar */
  await llenar({ pac: 'Carla Ficticia', cel: '70055566', tipo: 'Recurrente' }); await guardar(); await P.waitForTimeout(800);
  OK('si ya tiene otra cita más adelante no pregunta', at1('Carla Ficticia').length === 2);
  await llenar({ pac: 'Elsa Ficticia', cel: '70099900', estado: 'No asistió' }); await guardar(); await P.waitForTimeout(800);
  OK('si no asistió no pregunta cuándo vuelve', hoja('Elsa Ficticia').length === 1 && !await ve('#preg-prox'));
  const idA = at1('Ana Ficticia')[0].id;
  await P.evaluate(id => { closeModal(); loadForm(DATA.filter(r => r.id === id)[0]); $('#f-obs').value = 'nota nueva' }, idA); await guardar(); await P.waitForTimeout(900);
  OK('corregir una atención guardada no pregunta y conserva el control', at1('Ana Ficticia')[0].obs === 'nota nueva' && at1('Ana Ficticia')[0].proxMotivo === 'Control en 3 meses');

  /* al atender una cita */
  await P.evaluate(id => { closeModal(); loadForm(DATA.filter(r => r.id === id)[0]) }, cita.id);
  await llenar({ sigue: true, tipo: 'Recurrente', srv: 'Limpieza dental', fecha: '2026-12-22' }); await guardar();
  OK('al atender una cita también pregunta y sugiere el control de limpieza', await ve('#preg-prox') && /En 6 mesessugerido/.test(await P.textContent('#modal')));
  await toca('Todavía no sabe'); const c2 = hoja('Carla Ficticia').filter(x => x.id === cita.id)[0];
  OK('«Todavía no sabe» queda anotado, sin arrastrar el motivo viejo', c2.estado === 'Atendido' && c2.proxMotivo === 'Todavía sin fecha' && !c2.prox, [c2.estado, c2.proxMotivo]);

  /* paquete: si cierran la pregunta no queda un paquete creado a medias */
  await llenar({ pac: 'Flor Ficticia', cel: '70012121' });
  await P.evaluate(() => { SRV = [{ nom: 'Tratamiento ficticio', det: '', cant: 1, precio: 300, lab: '', piezas: [], ses: 3 }]; renderSrv(); recalcTotal(); $('#f-acuenta').value = '100'; recalcSaldo() });
  await guardar(); await P.click('#modal .modal-x'); await P.waitForTimeout(500);
  OK('cerrar la pregunta no deja un paquete creado', await P.evaluate(() => planesDe('Flor Ficticia').length) === 0);
  await guardar(); await toca('En 1 mes'); await P.waitForTimeout(600);
  OK('al contestar, un solo paquete y una sola atención', await P.evaluate(() => planesDe('Flor Ficticia').length) === 1 && at1('Flor Ficticia').length === 1, at1('Flor Ficticia').length);

  /* doble toque */
  await llenar({ pac: 'Gina Ficticia', cel: '70013131' }); await guardar();
  await P.evaluate(() => { const x = [...document.querySelectorAll('#modal .preg button')].filter(e => /Terminó/.test(e.textContent))[0]; x.click(); x.click(); }); await P.waitForTimeout(1200);
  OK('doble toque guarda una sola vez', at1('Gina Ficticia').length === 1);

  /* las preguntas de siempre siguen funcionando después de contestar la nueva */
  await llenar({ pac: 'Iris Ficticia', cel: '70015151', tipo: 'Recurrente' });
  await P.evaluate(() => { window.ASIS_PRUEBA = 1; asisLS(ASIS_LS_TOUR, 1); asisMontar() });   // Sonri se apaga solo en un navegador automático
  await P.evaluate(() => { $('#f-paciente').dispatchEvent(new Event('input', { bubbles: true })); $('#f-paciente').dispatchEvent(new Event('change', { bubbles: true })); $('#f-plan').value = '' }); await guardar();
  OK('paciente con plan: primero cuándo vuelve', await ve('#preg-prox')); await toca('Todavía no sabe');
  OK('…después la pregunta del plan, sin guardar todavía', /Es una etapa del plan/.test(await P.textContent('#modal')) && !at1('Iris Ficticia').length);
  await P.locator('#modal button', { hasText: 'Sí, es esa etapa' }).click(); await P.waitForTimeout(1300); r = at1('Iris Ficticia');
  OK('…y se guarda una sola vez, en el plan', r.length === 1 && r[0].planId === 'pq-plan' && r[0].proxMotivo === 'Todavía sin fecha', r.map(x => [x.planId, x.proxMotivo]));
  await P.evaluate(() => { window.ASIS_PRUEBA = 0; ASIS.montado = false; const a = $('#asis'); if (a) a.remove() });
  dialogos.length = 0; await llenar({ pac: 'Julia Ficticia', cel: '70016161' }); await guardar(); await toca('En 1 mes'); await P.waitForTimeout(600); r = at1('Julia Ficticia');
  OK('saldo a favor: pregunta una vez y guarda una sola atención', dialogos.filter(m => /saldo a favor/.test(m)).length === 1 && r.length === 1 && r[0].proxMotivo === 'Control en 1 mes', [dialogos.length, r.length]);
  dialogos.length = 0; await llenar({ pac: 'Karen Ficticia', cel: '70017171' }); await P.fill('#f-prof', 'Dra. Brendada'); await guardar(); await toca('Terminó'); r = at1('Karen Ficticia');
  OK('doctora mal escrita: pregunta una vez y guarda una sola atención', dialogos.filter(m => /Quisiste decir/.test(m)).length === 1 && r.length === 1 && r[0].profesional === 'Dra. Brenda', [dialogos.length, r.length]);

  /* 4 · el control aparece cuando toca, con su texto */
  const ctl = await P.evaluate(() => { const x = DATA.filter(r => r.paciente === 'Ana Ficticia')[0]; x.fecha = '2026-09-20'; const c = controles().filter(c => c.paciente === 'Ana Ficticia');
    const a = CFG.ctrlAuto; CFG.ctrlAuto = false; const off = controles().filter(c => c.paciente === 'Ana Ficticia').length; CFG.ctrlAuto = a;
    x.servicios = [{ nom: 'Limpieza dental', cant: 1, precio: 100 }]; const n = controles().filter(c => c.paciente === 'Ana Ficticia').length;
    x.fecha = '2026-12-01'; const falta = controles().filter(c => c.paciente === 'Ana Ficticia').length;
    return { n1: c.length, toca: c[0] && c[0].toca, txt: c[0] && txtControl(c[0]), off, n, falta, bis: sumarMeses('2026-11-30', 3) } });
  OK('a los 3 meses aparece en Recordatorios una sola vez', ctl.n1 === 1 && ctl.toca === '2026-12-20' && ctl.n === 1, ctl);
  OK('el WhatsApp habla de su última visita', /Su última visita fue/.test(ctl.txt || ''));
  OK('antes de tiempo no aparece y fin de mes no se corre', ctl.falta === 0 && ctl.bis === '2027-02-28');

  /* la pantalla de verdad: Recordatorios › Controles, con y sin filtro de doctora, y el texto propio de la clínica */
  const rem = await P.evaluate(() => { const x = DATA.filter(r => r.paciente === 'Ana Ficticia')[0]; x.fecha = '2026-09-20'; const mira = () => { renderRem(); return [...document.querySelectorAll('#rem-list .rem')].filter(e => /Ana Ficticia/.test(e.textContent)) };
    closeModal(); setRadio('remf', 'controles'); const c = mira(), txt = c[0] && c[0].textContent, href = c[0] && decodeURIComponent(c[0].querySelector('a').href);
    const s = $('#rem-prof') || [...document.querySelectorAll('select')].filter(e => [...e.options].some(o => o.text === 'Todas las doctoras') && e.closest('.view') && e.closest('.view').querySelector('#rem-list'))[0];
    s.value = 'Dra. Mirna'; const suya = mira().length; s.value = 'Dra. Brenda'; const ajena = mira().length; s.value = ''; mira();
    const otra = Object.assign({}, x, { id: 'pq-falto', fecha: '2026-12-15', estado: 'No asistió', proxMotivo: '' }); DATA.push(otra); const falto = mira().length; DATA.pop(); renderRem();
    return { n: c.length, txt, href, suya, ajena, falto } });
  OK('Recordatorios lo muestra con su nombre', rem.n === 1 && /Control a los 3 meses/.test(rem.txt), rem.txt);
  OK('el botón de WhatsApp lleva un texto que se entiende', /Su última visita fue el 20\/09\/2026, así que ya toca su control/.test(rem.href || ''), rem.href);
  OK('el filtro por doctora lo muestra solo en la suya', rem.suya === 1 && rem.ajena === 0, [rem.suya, rem.ajena]);
  OK('si después faltó a una cita, el control sigue pendiente', rem.falto === 1);

  /* Terminó / No contactar: qué deja de aparecer. Mismos servicios y fechas, solo cambia la respuesta */
  const list = await P.evaluate(() => { const antes = DATA.slice(), pac0 = PAC, o = {};
    const mk = (nom, srv, fecha, mot, mas) => DATA.push(normalize(Object.assign({ id: 'vv-' + DATA.length, paciente: nom, celular: '70018181', fecha, hora: '10:00', estado: 'Atendido', profesional: 'Dra. Mirna', tipo: 'Nuevo', canal: 'Facebook', servicios: [{ nom: srv, cant: 1, precio: 100 }], total: 100, acuenta: 100, saldo: 0, prox: '', proxMotivo: mot }, mas || {})));
    ['', PROX_FIN, PROX_NO, PROX_SIN].forEach((m, i) => { const n = ['Nada', 'Fin', 'No', 'Sin'][i] + ' Lista';
      mk(n + ' Limp', 'Limpieza dental', '2026-06-10', m); mk(n + ' Orto', 'Control de ortodoncia', '2026-11-10', m); mk(n + ' Cons', 'Consulta', '2026-03-10', m, m === PROX_NO ? { presu: [{ nom: 'Corona', monto: 500 }] } : { presu: [{ nom: 'Corona', monto: 500 }] });
      PAC[keyPac(n + ' Cons')] = pacNormalize ? pacNormalize({ nombre: n + ' Cons', nac: '1990-12-23' }) : { nombre: n + ' Cons', nac: '1990-12-23' }; });
    mk('Fin Lista Volvio', 'Control de ortodoncia', '2026-10-01', PROX_FIN); mk('Fin Lista Volvio', 'Control de ortodoncia', '2026-11-12', '');
    mk('No Lista Volvio', 'Limpieza dental', '2026-05-01', PROX_NO); mk('No Lista Volvio', 'Limpieza dental', '2026-06-10', '');
    mk('No Lista Cambio', 'Limpieza dental', '2026-05-01', PROX_NO); mk('No Lista Cambio', 'Limpieza dental', '2026-06-10', PROX_SIN);
    const f = a => a.map(x => x.paciente).filter(x => /Lista/.test(x)).sort().join(', ');
    o.ctl = f(controles()); o.dor = f(dormidos()); o.cum = f(cumples()); setRadio('remf', 'presu'); renderRem(); o.presu = ['Nada', 'Fin', 'No', 'Sin'].filter(n => new RegExp(n + ' Lista Cons').test($('#rem-list').textContent)).join(',');
    DATA = antes; ['Nada', 'Fin', 'No', 'Sin'].forEach(n => delete PAC[keyPac(n + ' Lista Cons')]); renderRem(); return o });
  OK('Controles: «Terminó» deja solo la limpieza; «No contactar», nada', list.ctl === 'Fin Lista Limp, Fin Lista Volvio, Nada Lista Limp, Nada Lista Orto, Sin Lista Limp, Sin Lista Orto', list.ctl);
  OK('Sin volver: ni «Terminó» ni «No contactar»', !/Fin Lista (Limp|Cons)|No Lista/.test(list.dor) && /Nada Lista Cons/.test(list.dor) && /Sin Lista Cons/.test(list.dor), list.dor);
  OK('Cumpleaños y recomendados: a «No contactar» no', list.cum === 'Fin Lista Cons, Nada Lista Cons, Sin Lista Cons' && list.presu === 'Nada,Fin,Sin', [list.cum, list.presu]);

  /* No contactar de punta a punta, y deshacerlo */
  await llenar({ pac: 'Nadia Ficticia', cel: '70019191' }); await guardar(); await toca('No contactar'); r = at1('Nadia Ficticia');
  OK('«No contactar» guarda y queda anotado', r.length === 1 && r[0].proxMotivo === 'No contactar' && !r[0].prox);
  await P.evaluate(() => { closeModal(); verPaciente('Nadia Ficticia') }); await P.waitForTimeout(400);
  OK('su ficha lo dice', /No contactar/.test(await P.textContent('#pac-nocontactar'))); await foto('5-ficha');
  await llenar({ pac: 'Nadia Ficticia', cel: '70019191', tipo: 'Recurrente' }); await guardar();
  OK('en la visita siguiente la ventana avisa que está en «No contactar»', /Está en No contactar y sigue así/.test(await P.textContent('#modal'))); await toca('Terminó');
  OK('…y contestar «Terminó» no lo borra', at1('Nadia Ficticia').length === 2 && await P.evaluate(() => noContactar(vueltas(), 'Nadia Ficticia')));
  await P.evaluate(() => { closeModal(); verPaciente('Nadia Ficticia') }); await P.waitForTimeout(400);
  await P.click('#pac-nocontactar button'); await P.waitForTimeout(1200);
  OK('«Volver a contactar» lo deshace', !at1('Nadia Ficticia').some(x => x.proxMotivo === 'No contactar') && !await ve('#pac-nocontactar'));
  await llenar({ pac: 'Olga Ficticia', cel: '70020202' }); await guardar(); await toca('No contactar');
  await P.evaluate(() => { closeModal(); loadForm(DATA.filter(r => r.paciente === 'Olga Ficticia')[0]); $('#f-prox').value = '2026-12-28' }); await guardar(); await P.waitForTimeout(900);
  OK('si después le ponen fecha, la cita no lleva «No contactar» de motivo', hoja('Olga Ficticia').length === 2 && hoja('Olga Ficticia').every(x => !x.proxMotivo), hoja('Olga Ficticia').map(x => x.proxMotivo));

  /* 5 · celular */
  await P.setViewportSize({ width: 375, height: 740 });
  await llenar({ pac: 'Hilda Ficticia', cel: '70014141', canal: 'Paciente antiguo' }); await guardar();
  const ancho = () => P.evaluate(() => { const m = $('#modal'); return m.scrollWidth <= m.clientWidth + 1 && [...m.querySelectorAll('.preg button,.preg input')].every(e => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth }) });
  OK('en el celular entra a lo ancho (origen)', await ancho()); await P.evaluate(() => { const t = $('#toast'); if (t) t.classList.remove('on') }); await P.waitForTimeout(500); await foto('3-origen-cel');
  await toca('Instagram'); OK('en el celular entra a lo ancho (próxima)', await ancho()); await foto('4-prox-cel');
  await toca('Terminó');
  /* 6 · la doctora, desde su celular y con Sonri: un toque y cerró al paciente, sin que le vuelvan a preguntar */
  const D = await (await b.newContext({ viewport: { width: 375, height: 740 }, locale: 'es-BO' })).newPage();
  D.on('pageerror', e => errs.push('doctora: ' + e.message)); D.on('dialog', d => d.accept());
  await D.addInitScript(() => { window.ASIS_PRUEBA = true });
  await D.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await D.clock.install({ time: new Date('2026-12-22T14:00:00Z') });
  await D.goto('file://' + FILE); await D.waitForTimeout(700); await D.fill('#gate-pass', 'pn-doc-1'); await D.click('#gate-btn'); await D.waitForTimeout(2000);
  for (const op of ['Terminó', 'Todavía no sabe', 'No contactar']) {
    const pac = 'Doctora ' + op.split(' ')[0] + ' Ficticia';
    await D.evaluate(n => { closeModal(); show('atencion'); clearForm(); $('#f-paciente').value = n; $('#f-cel').value = '70021212'; setRadio('canal', 'Facebook');
      SRV = [{ nom: 'Blanqueamiento láser', det: '', cant: 1, precio: 100, lab: '', piezas: [] }]; renderSrv(); recalcTotal(); $('#f-acuenta').value = '100'; setRadio('metodo', 'Efectivo'); recalcSaldo() }, pac);
    await D.evaluate(() => document.querySelector('#btn-save').click()); await D.waitForTimeout(600);
    const sinBajar = await D.evaluate(t => { const e = [...document.querySelectorAll('#modal .preg button')].filter(e => e.textContent.includes(t))[0].getBoundingClientRect(); return e.bottom < innerHeight }, op);
    await D.locator('#modal .preg button', { hasText: op }).first().click(); await D.waitForTimeout(1300); await D.evaluate(() => closeModal()); await D.waitForTimeout(1500);
    const g = await D.evaluate(() => (($('#asis-globo') || {}).textContent || '') + ASIS.alGuardar.map(a => a.t).join('|'));
    OK('doctora · «' + op + '»: guarda una vez y Sonri no vuelve a preguntar', at1(pac).length === 1 && !/Agendamos/.test(g) && (op === 'No contactar' || sinBajar), [at1(pac).length, sinBajar, g.slice(0, 80)]);
  }
  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('ninguna salida a la red real', red.length === 0, red.slice(0, 3));
  await b.close(); console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK');
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); console.log('FALLA'); process.exit(1) });
