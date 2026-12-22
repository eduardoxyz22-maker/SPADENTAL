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
  const v = server.ctx.leerVerif(); v.admin = server.ctx.shaHex('pn-duena-1'); server.ctx.guardarVerif(v);
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const red = [], errs = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: process.env.FOTOS ? 2 : 1 });
  const P = await ctx.newPage();
  P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(server.handle(JSON.parse(r.request().postData() || '{}'))) });
    if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
  await P.clock.install({ time: new Date('2026-12-22T14:00:00Z') });
  await P.goto('file://' + FILE); await P.waitForTimeout(800);
  await P.fill('#gate-pass', 'pn-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(2000);
  await P.evaluate(() => { CFG.prof = ['Dra. Mirna', 'Dra. Brenda']; });
  const foto = async n => { if (process.env.FOTOS) { await P.waitForTimeout(400); await P.locator('#modal').screenshot({ path: path.join(process.env.FOTOS, n + '-' + (SPA ? 'spa' : 'cos') + '.png') }); } };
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
  await P.click('#modal .modal-x'); await P.waitForTimeout(500);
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

  /* 4 · el control aparece cuando toca, con su texto */
  const ctl = await P.evaluate(() => { const x = DATA.filter(r => r.paciente === 'Ana Ficticia')[0]; x.fecha = '2026-09-20'; const c = controles().filter(c => c.paciente === 'Ana Ficticia');
    const a = CFG.ctrlAuto; CFG.ctrlAuto = false; const off = controles().filter(c => c.paciente === 'Ana Ficticia').length; CFG.ctrlAuto = a;
    x.servicios = [{ nom: 'Limpieza dental', cant: 1, precio: 100 }]; const n = controles().filter(c => c.paciente === 'Ana Ficticia').length;
    x.fecha = '2026-12-01'; const falta = controles().filter(c => c.paciente === 'Ana Ficticia').length;
    return { n1: c.length, toca: c[0] && c[0].toca, txt: c[0] && txtControl(c[0]), off, n, falta, bis: sumarMeses('2026-11-30', 3) } });
  OK('a los 3 meses aparece en Recordatorios una sola vez', ctl.n1 === 1 && ctl.toca === '2026-12-20' && ctl.n === 1, ctl);
  OK('el WhatsApp habla de su última visita', /Su última visita fue/.test(ctl.txt || ''));
  OK('antes de tiempo no aparece y fin de mes no se corre', ctl.falta === 0 && ctl.bis === '2027-02-28');

  /* 5 · celular */
  await P.setViewportSize({ width: 375, height: 740 });
  await llenar({ pac: 'Hilda Ficticia', cel: '70014141', canal: 'Paciente antiguo' }); await guardar();
  const ancho = () => P.evaluate(() => { const m = $('#modal'); return m.scrollWidth <= m.clientWidth + 1 && [...m.querySelectorAll('.preg button,.preg input')].every(e => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth }) });
  OK('en el celular entra a lo ancho (origen)', await ancho()); await foto('3-origen-cel');
  await toca('Instagram'); OK('en el celular entra a lo ancho (próxima)', await ancho()); await foto('4-prox-cel');
  await toca('Terminó');
  OK('sin errores de página', errs.length === 0, errs.slice(0, 3));
  OK('ninguna salida a la red real', red.length === 0, red.slice(0, 3));
  await b.close(); console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK');
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); console.log('FALLA'); process.exit(1) });
