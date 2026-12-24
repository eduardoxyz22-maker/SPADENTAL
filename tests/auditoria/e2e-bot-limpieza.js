/* Invitación a la limpieza (21/12/2026, dueño: «dar fecha y hora es muy invasivo, que él elija día y hora»).
   El proyecto del bot con la planilla en memoria y WhatsApp SIMULADO (nunca sale a la red). Datos ficticios.
   · la invitación (invitacion_limpieza) recuerda qué se hizo y hace cuánto: «tu limpieza» o «tu curación» (caries)
   · no propone fecha: botones «Sí, quiero agendar» / «Ahora no»; blanqueamiento sigue con el turno propuesto
   · «Sí, quiero agendar» → lista de horarios libres (él elige) + «Que me escriba recepción»; todo de vos
   · elegir un horario no escribe la cita: queda en «Por responder» para que recepción la agende
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-bot-limpieza.js */
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const CID = SPA ? 'spadental' : 'cosmetic';
const BOT = path.join(__dirname, '..', '..', 'chatbot', 'dist', SPA ? 'bot-spa.gs' : 'bot-cos.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(78), x === undefined ? '' : JSON.stringify(x)); };

const PLANT = { recordatorio_cita: [4, 3], control_pendiente: [3, 2], propuesta_control: [5, 3], invitacion_limpieza: [4, 2], feliz_cumple: [2, 0] };
const enviados = [], malos = []; let nWa = 0;
const UrlFetchApp = { fetch: (url, o) => { const b = JSON.parse(o.payload); enviados.push({ url, b });
  if (b.type === 'template') { const pl = PLANT[b.template.name], cs = b.template.components || [];
    const nv = (cs.find(c => c.type === 'body') || { parameters: [] }).parameters.length, nb = cs.filter(c => c.type === 'button').length;
    if (!pl || nv !== pl[0] || nb !== pl[1]) malos.push(b.template.name + ' ' + nv + '/' + nb); }
  if (b.type === 'interactive') { const a = b.interactive.action;
    if (a.buttons && (a.buttons.length > 3 || a.buttons.some(x => x.reply.title.length > 20 || x.reply.id.length > 256))) malos.push('botones ' + JSON.stringify(a.buttons));
    if (a.sections && (a.sections[0].rows.length > 10 || a.sections[0].rows.some(x => x.title.length > 24 || x.id.length > 200) || a.button.length > 20 || b.interactive.body.text.length > 1024)) malos.push('lista ' + JSON.stringify(a)); }
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ messages: [{ id: 'wamid.' + (++nWa) }] }) }; } };
const ScriptApp = { getProjectTriggers: () => [], deleteTrigger: () => {}, newTrigger: () => { const e = { timeBased: () => e, everyHours: () => e, create: () => {} }; return e; } };
const s = gsServer(BOT, { UrlFetchApp, ScriptApp });
let ahora = '2026-12-16T13:05:00Z';   // miércoles 16/12, 9:05 en Bolivia
const RealDate = Date;
s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [ahora])); } static now() { return new RealDate(ahora).valueOf(); } };
const P = s.ctx.PropertiesService.getScriptProperties();
P.setProperty('WA_TOKEN', 'token-ficticio'); P.setProperty('WA_PHONE_ID', '111'); P.setProperty('WA_RELAY_SECRET', 'secreto-ficticio'); P.setProperty('WA_PRINCIPAL', 'si');
const adm = { rol: 'admin', prof: '' };
const sv = r => s.ctx.doSave(Object.assign({ clinicaId: CID, hora: '10:00', profesional: 'Dra. Mirna', tipo: 'Recurrente', canal: 'Facebook', servicios: [], total: 0, acuenta: 0, saldo: 0, pagos: [], cobrosPosteriores: [], cobroInicialFechado: true, ts: new RealDate(ahora).toISOString() }, r), null, adm);
const srv = (...n) => n.map(x => ({ nom: x, cant: 1, precio: 100 }));
/* datos ficticios */
sv({ id: 'a1', fecha: '2026-06-15', hora: '15:00', paciente: 'Ana Limpieza', celular: '70200001', estado: 'Atendido', servicios: srv('Limpieza dental') });
sv({ id: 'k1', fecha: '2026-06-15', hora: '10:00', paciente: 'Kiko Caries', celular: '70200002', estado: 'Atendido', servicios: srv('Restauración con resina') });
sv({ id: 'n1', fecha: '2026-06-14', hora: '11:00', paciente: 'Nora Ambas', celular: '70200003', estado: 'Atendido', servicios: srv('Curación de caries', 'Profilaxis') });
sv({ id: 'b1', fecha: '2025-12-14', hora: '10:00', paciente: 'Bruno Blanqueamiento', celular: '70200004', estado: 'Atendido', servicios: srv('Blanqueamiento') });
sv({ id: 'v1', fecha: '2026-06-16', hora: '09:00', paciente: 'Vale Escribe', celular: '70200005', estado: 'Atendido', servicios: srv('Limpieza') });
sv({ id: 'r1', fecha: '2026-06-16', hora: '09:00', paciente: 'Rita Recepcion', celular: '70200006', estado: 'Atendido', servicios: srv('Limpieza') });
const bandeja = () => s.ctx.botFilasWa();
const lista = () => JSON.parse(JSON.stringify(s.ctx.doList(adm)));
const pend = () => lista().waPend || [];
const entra = msgs => JSON.parse(s.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'waEntrante', secreto: 'secreto-ficticio',
  meta: { entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, messages: msgs || [], statuses: [] } }] }] } }) } }).t);
let nIn = 0;
const toca = (tel, payload, ctxId) => entra([{ from: tel, id: 'in' + (++nIn), type: 'button', context: ctxId ? { id: ctxId } : undefined, button: { payload: CID + ':' + payload } }]);
const elige = (tel, id, ctxId) => entra([{ from: tel, id: 'in' + (++nIn), type: 'interactive', context: ctxId ? { id: ctxId } : undefined, interactive: { type: 'list_reply', list_reply: { id, title: 'x' } } }]);
const escribe = (tel, txt) => entra([{ from: tel, id: 'in' + (++nIn), type: 'text', text: { body: txt } }]);
const textosA = tel => enviados.filter(e => e.b.to === tel && e.b.type === 'text').map(e => e.b.text.body);
const ultimo = tel => enviados.filter(e => e.b.to === tel).slice(-1)[0];
const filaDe = (pac, tipo) => bandeja().filter(f => f.paciente === pac && (!tipo || f.tipo === tipo)).slice(-1)[0];
const plantA = tel => enviados.find(e => e.b.to === tel && e.b.type === 'template');
const vars = e => e ? e.b.template.components.find(c => c.type === 'body').parameters.map(p => p.text) : null;
const botones = e => e ? e.b.template.components.filter(c => c.type === 'button').map(c => c.parameters[0].payload) : null;
const clin = s.ctx.botClinica(s.ctx.botCfgLeer());

/* 1 · salen las invitaciones */
s.ctx.doBotCfg({ modo: 'real', numeroClinica: '77712345' }, adm);
s.ctx.botCorrer({});
const eA = plantA('59170200001'), eK = plantA('59170200002'), eN = plantA('59170200003'), eB = plantA('59170200004');
OK('1 Ana (limpieza en junio) recibe la invitación a la limpieza', eA && eA.b.template.name === 'invitacion_limpieza', eA && eA.b.template.name);
OK('1 …«Hace 6 meses te hiciste tu limpieza en <clínica>»', JSON.stringify(vars(eA)) === JSON.stringify(['Ana', '6 meses', 'tu limpieza', clin]), vars(eA));
OK('1 …sin fecha ni hora: botones «Sí, quiero agendar» / «Ahora no»', JSON.stringify(botones(eA)) === JSON.stringify([CID + ':ELEGIR|ana limpieza|limpieza', CID + ':NO|ana limpieza|limpieza']), botones(eA));
OK('1 Kiko (se arregló una caries) recibe «tu curación»', eK && eK.b.template.name === 'invitacion_limpieza' && vars(eK)[2] === 'tu curación', vars(eK));
OK('1 Nora (caries y profilaxis el mismo día) recibe «tu limpieza»', eN && vars(eN)[2] === 'tu limpieza', vars(eN));
OK('1 Bruno (blanqueamiento) sigue con el turno propuesto (propuesta_control)', eB && eB.b.template.name === 'propuesta_control' && /^\S+ \d\d\/\d\d$/.test(vars(eB)[3]), vars(eB));
OK('1 la fila de Ana no anota ningún turno (no se le ofreció uno)', filaDe('Ana Limpieza', 'control') && !/turno/.test(filaDe('Ana Limpieza', 'control').detalle), filaDe('Ana Limpieza', 'control'));
OK('1 hecho el envío, hoy no queda nadie más por mandar', (s.ctx.doBotVer(adm).candidatos || []).length === 0);

/* 2 · Ana toca «Sí, quiero agendar»: los horarios libres, y ella elige */
ahora = '2026-12-16T15:00:00Z';
toca('59170200001', 'ELEGIR|ana limpieza|limpieza', filaDe('Ana Limpieza', 'control').wamid);
const lA = ultimo('59170200001'), filasL = lA && lA.b.type === 'interactive' ? lA.b.interactive.action.sections[0].rows : [];
OK('2 le llega la lista de horarios libres', lA && lA.b.type === 'interactive' && lA.b.interactive.type === 'list' && filasL.length >= 3, lA && lA.b.type);
OK('2 …de vos: «¡Genial, Ana! … Elegí el que te quede mejor»', lA && /^¡Genial, Ana! 🙌 .*Elegí el que te quede mejor/.test(lA.b.interactive.body.text) && /Que me escriba recepción/.test(lA.b.interactive.body.text), lA && lA.b.interactive.body.text);
OK('2 …y al final «Que me escriba recepción»', filasL.length && filasL[filasL.length - 1].title === 'Que me escriba recepción', filasL.map(x => x.title));
OK('2 ningún horario es domingo ni de antes de pasado mañana', filasL.slice(0, -1).every(x => !/^dom/.test(x.title) && !/ 1[67]\/12 /.test(x.title)), filasL.map(x => x.title));
OK('2 queda «Quiere agendar» (recepción lo ve en Por responder)', /^Quiere agendar/.test(filaDe('Ana Limpieza', 'control').respuesta) && pend().some(p => p.paciente === 'Ana Limpieza' && p.tipo === 'agendar'), filaDe('Ana Limpieza', 'control').respuesta);
const elegido = filasL[1];
elige('59170200001', elegido.id, lA && 'wamid.' + nWa);
const tA = textosA('59170200001').slice(-1)[0] || '', tu = elegido.id.split('|');
OK('2 elige un horario: «¡Listo, Ana! Anotamos … para tu limpieza. Recepción te confirma»', /^¡Listo, Ana! Anotamos el \S+ \d\d\/\d\d a las \d\d:\d\d h para tu limpieza\. Recepción te confirma la cita en breve/.test(tA), tA);
OK('2 en Por responder: Ana con el turno que eligió, para agendarlo', pend().some(p => p.paciente === 'Ana Limpieza' && p.tipo === 'turno' && p.turno && p.turno.fecha === tu[3] && p.turno.hora === tu[4]), pend().filter(p => p.paciente === 'Ana Limpieza'));
OK('2 elegir NO escribe una cita (la agenda recepción)', !lista().registros.some(r => r.paciente === 'Ana Limpieza' && r.estado === 'Agendada'));

/* 3 · Kiko: «Ahora no», de vos */
toca('59170200002', 'NO|kiko caries|limpieza', filaDe('Kiko Caries', 'control').wamid);
const tK = textosA('59170200002').slice(-1)[0] || '';
OK('3 Kiko «Ahora no»: «Cuando quieras agendar, escribinos al 77712345»', /^Entendido 🙌 Cuando quieras agendar, escribinos al 77712345\.$/.test(tK), tK);
OK('3 …queda «Ahora no» y no va a Por responder', filaDe('Kiko Caries', 'control').respuesta === 'Ahora no' && !pend().some(p => p.paciente === 'Kiko Caries'));

/* 4 · Vale escribe «sí» (sin tocar el botón): se le pregunta una vez, de vos, y el botón muestra los horarios */
escribe('59170200005', 'si');
const pV = ultimo('59170200005');
OK('4 Vale escribe «si»: «¿Querés ver los horarios libres para tu limpieza?» con «Sí, quiero agendar»', pV && pV.b.type === 'interactive' && /^¿Querés ver los horarios libres para tu limpieza\?/.test(pV.b.interactive.body.text) && pV.b.interactive.action.buttons[0].reply.title === 'Sí, quiero agendar' && /:ELEGIR\|vale escribe\|limpieza$/.test(pV.b.interactive.action.buttons[0].reply.id), pV && pV.b.interactive);
toca('59170200005', 'ELEGIR|vale escribe|limpieza', 'wamid.' + nWa);
const lV = ultimo('59170200005');
OK('4 …y tocándolo le llega la lista (sin repetir los horarios que ya eligió Ana)', lV && lV.b.type === 'interactive' && lV.b.interactive.type === 'list' && !lV.b.interactive.action.sections[0].rows.some(x => x.title === elegido.title), lV && lV.b.interactive.action.sections[0].rows.map(x => x.title));

/* 5 · Rita: de la lista toca «Que me escriba recepción» */
toca('59170200006', 'ELEGIR|rita recepcion|limpieza', filaDe('Rita Recepcion', 'control').wamid);
const lR = ultimo('59170200006'), rR = lR.b.interactive.action.sections[0].rows.slice(-1)[0];
elige('59170200006', rR.id, 'wamid.' + nWa);
const tR = textosA('59170200006').slice(-1)[0] || '';
OK('5 Rita «Que me escriba recepción»: «Recepción te escribe desde el 77712345 para coordinar el día y la hora»', /^Con gusto 🙌 Recepción te escribe desde el 77712345 para coordinar el día y la hora\.$/.test(tR), tR);
OK('5 …y recepción la ve en Por responder', pend().some(p => p.paciente === 'Rita Recepcion' && p.tipo === 'agendar'));

/* 6 · Bruno (blanqueamiento) sigue de usted, como siempre */
toca('59170200004', 'NO|bruno blanqueamiento|blanqueamiento', filaDe('Bruno Blanqueamiento', 'control').wamid);
OK('6 Bruno «Ahora no» sigue de usted («Cuando quiera agendar, escríbanos»)', /Cuando quiera agendar, escríbanos al 77712345/.test(textosA('59170200004').slice(-1)[0] || ''), textosA('59170200004'));

/* 7 · al día siguiente no se repite la invitación */
const n0 = enviados.filter(e => e.b.type === 'template').length;
ahora = '2026-12-17T13:05:00Z'; s.ctx.botCorrer({});
OK('7 al otro día no se le vuelve a mandar la invitación a nadie', enviados.filter(e => e.b.type === 'template' && e.b.template.name === 'invitacion_limpieza').length === 5 && enviados.filter(e => e.b.type === 'template').length === n0, enviados.filter(e => e.b.type === 'template').length - n0);

OK('ninguna plantilla, lista o botón salió mal armado (variables, largos)', malos.length === 0, malos);
OK('sin salir a la red: todo fue al WhatsApp simulado', enviados.every(e => /graph\.facebook\.com/.test(e.url)), [...new Set(enviados.map(e => e.url.split('/').slice(0, 3).join('/')))]);
/* «Terminó» y «No contactar» (24/12/2026): lo que se contesta en el panel también manda en el bot */
{ const base = '2026-06-18', hoyB = '2026-12-18', reg = (id, n, tel, serv, fecha, mot, mas) => Object.assign({ id, paciente: n, celular: tel, fecha, hora: '10:00', estado: 'Atendido', servicios: srv(serv), proxMotivo: mot, prox: '' }, mas || {});
  const cb2 = s.ctx.botCfgLeer(); cb2.reglas = { limpieza: true, blanqueamiento: true, orto: true }; cb2.blanqMeses = 6;
  const regs = [], pacs = []; [['Nada', ''], ['Fin', 'Terminó el tratamiento'], ['No', 'No contactar'], ['Sin', 'Todavía sin fecha']].forEach(([n, m], i) => {
    regs.push(reg('q' + i + 'l', n + ' Limp', '7030000' + i, 'Limpieza dental', base, m), reg('q' + i + 'b', n + ' Blanq', '7030010' + i, 'Blanqueamiento', base, m), reg('q' + i + 'o', n + ' Orto', '7030020' + i, 'Control de ortodoncia', '2026-11-18', m));
    pacs.push({ nombre: n + ' Limp', nac: '1990-01-01' }); regs.push(reg('q' + i + 'c', n + ' Cumple', '7030030' + i, 'Consulta', '2026-12-01', m)); pacs.push({ nombre: n + ' Cumple', nac: '1990-12-18' }); });
  regs.push(reg('qa', 'No Agendado', '70300900', 'Limpieza dental', base, 'No contactar'), { id: 'qb', paciente: 'No Agendado', celular: '70300900', fecha: '2026-12-19', hora: '10:00', estado: 'Agendada', servicios: [], proxMotivo: '', prox: '' });
  regs.push(reg('qc', 'No Despues', '70300901', 'Limpieza dental', '2026-05-01', 'No contactar'), reg('qd', 'No Despues', '70300901', 'Limpieza dental', base, 'Terminó el tratamiento')); pacs.push({ nombre: 'No Despues', nac: '1990-12-18' });
  const c = JSON.parse(JSON.stringify(s.ctx.botCandidatos(hoyB, cb2, { registros: regs, pacientes: pacs }))).map(x => x.paciente + ':' + x.tipo).sort();
  const de = n => c.filter(x => x.indexOf(n + ' ') === 0).join(', ');
  OK('bot · sin respuesta, todo como siempre', de('Nada') === 'Nada Blanq:control, Nada Cumple:cumple, Nada Limp:control, Nada Orto:control' && de('Sin').replace(/Sin/g, 'Nada') === de('Nada'), [de('Nada'), de('Sin')]);
  OK('bot · «Terminó»: solo la limpieza y el cumpleaños', de('Fin') === 'Fin Cumple:cumple, Fin Limp:control', de('Fin'));
  OK('bot · «No contactar»: nada, salvo el recordatorio de su cita (aunque después pongan «Terminó»)', de('No') === 'No Agendado:cita', de('No'));
  /* por el camino de verdad: guardado en la hoja y leído de la hoja */
  const f6 = s.ctx.botSumaDias(s.ctx.botHoy(), -184);
  [['Hoja Nada', '', '70300911'], ['Hoja No', 'No contactar', '70300912'], ['Hoja Fin', 'Terminó el tratamiento', '70300913']].forEach(([n, m, t], i) => { sv({ id: 'hj' + i, fecha: f6, paciente: n, celular: t, estado: 'Atendido', servicios: srv('Limpieza dental'), proxMotivo: m }); sv({ id: 'hk' + i, fecha: f6, hora: '09:00', paciente: n, celular: t, estado: 'Atendido', servicios: srv('Blanqueamiento'), proxMotivo: m }); });
  const real = JSON.parse(JSON.stringify(s.ctx.botCandidatos(s.ctx.botHoy(), cb2))).map(x => x.paciente + ':' + x.regla).filter(x => /^Hoja/.test(x)).sort().join(', ');
  OK('bot · leído de la hoja: «No contactar» no sale', /Hoja Nada/.test(real) && /Hoja Fin:limpieza/.test(real) && !/Hoja No/.test(real), real); }
console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK');
process.exit(fallas ? 1 : 0);
