/* Chatbot fase 1 (17/12/2026): el proyecto del bot con la planilla en memoria y WhatsApp SIMULADO (nunca sale a la red).
   · el domingo no manda: la cita del lunes sale el sábado (con la fecha exacta) y el cumpleaños del domingo, el lunes
   · limpieza y blanqueamiento proponen día y hora libres (uno distinto para cada uno, nunca domingo ni encima de una cita)
   · «Sí, me sirve» / «Otro horario» (lista) / turno ocupado / «Que me escriba recepción»
   · respuestas escritas: confirmo, «ok» (pregunta una vez), «no puedo», «los dos», dolor (urgente)
   · errores de Meta 131050 (no más promociones) y 131026 (número sin WhatsApp)
   · «Por responder» (doList.waPend): qué aparece, qué se resuelve solo, «Listo»
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-bot-fase1.js */
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const CID = SPA ? 'spadental' : 'cosmetic';
const BOT = path.join(__dirname, '..', '..', 'chatbot', 'dist', SPA ? 'bot-spa.gs' : 'bot-cos.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(78), x === undefined ? '' : JSON.stringify(x)); };

/* WhatsApp simulado, con las reglas de Meta que importan */
const PLANT = { recordatorio_cita: [4, 3], control_pendiente: [3, 2], propuesta_control: [5, 3], invitacion_limpieza: [4, 2], feliz_cumple: [2, 0] };
const enviados = [], malos = []; let nWa = 0; const sinWa = { '59170100014': 1 };
const UrlFetchApp = { fetch: (url, o) => { const b = JSON.parse(o.payload); enviados.push({ url, b });
  if (b.type === 'template') { const pl = PLANT[b.template.name], cs = b.template.components || [];
    const nv = (cs.find(c => c.type === 'body') || { parameters: [] }).parameters.length, nb = cs.filter(c => c.type === 'button').length;
    if (!pl || nv !== pl[0] || nb !== pl[1]) malos.push(b.template.name + ' ' + nv + '/' + nb); }
  if (b.type === 'interactive') { const a = b.interactive.action;
    if (a.buttons && (a.buttons.length > 3 || a.buttons.some(x => x.reply.title.length > 20 || x.reply.id.length > 256))) malos.push('botones ' + JSON.stringify(a.buttons));
    if (a.sections && (a.sections[0].rows.length > 10 || a.sections[0].rows.some(x => x.title.length > 24 || x.id.length > 200) || a.button.length > 20)) malos.push('lista ' + JSON.stringify(a)); }
  if (sinWa[b.to]) return { getResponseCode: () => 400, getContentText: () => JSON.stringify({ error: { code: 131026, message: 'Message undeliverable' } }) };
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ messages: [{ id: 'wamid.' + (++nWa) }] }) }; } };
const ScriptApp = { getProjectTriggers: () => [], deleteTrigger: () => {}, newTrigger: () => { const e = { timeBased: () => e, everyHours: () => e, create: () => {} }; return e; } };
const s = gsServer(BOT, { UrlFetchApp, ScriptApp });
let ahora = '2026-12-19T13:05:00Z';   // sábado 19/12, 9:05 en Bolivia
const RealDate = Date;
s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [ahora])); } static now() { return new RealDate(ahora).valueOf(); } };
const P = s.ctx.PropertiesService.getScriptProperties();
P.setProperty('WA_TOKEN', 'token-ficticio'); P.setProperty('WA_PHONE_ID', '111'); P.setProperty('WA_RELAY_SECRET', 'secreto-ficticio'); P.setProperty('WA_PRINCIPAL', 'si');
const adm = { rol: 'admin', prof: '' };
const sv = r => s.ctx.doSave(Object.assign({ clinicaId: CID, hora: '10:00', profesional: 'Dra. Mirna', tipo: 'Recurrente', canal: 'Facebook', servicios: [], total: 0, acuenta: 0, saldo: 0, pagos: [], cobrosPosteriores: [], cobroInicialFechado: true, ts: new RealDate(ahora).toISOString() }, r), null, adm);
const srv = n => [{ nom: n, cant: 1, precio: 100 }];
const cumple = (nombre, nac) => s.ctx.getSheetPac().appendRow(s.ctx.filaDePaciente({ nombre, nac, med: {}, planes: [] }));
/* datos ficticios */
sv({ id: 'm1', fecha: '2026-12-21', hora: '08:30', paciente: 'Sonia Lunes', celular: '70100001', estado: 'Agendada' });
sv({ id: 'k0', fecha: '2026-03-01', paciente: 'Coco Domingo', celular: '70100002', estado: 'Atendido', servicios: srv('Consulta') }); cumple('Coco Domingo', '1990-12-20');
sv({ id: 'l1', fecha: '2026-06-15', hora: '15:00', paciente: 'Lali Limpieza', celular: '70100003', estado: 'Atendido', servicios: srv('Limpieza dental') });
sv({ id: 'b1', fecha: '2025-12-15', hora: '10:00', paciente: 'Bruno Blanqueamiento', celular: '70100004', estado: 'Atendido', servicios: srv('Blanqueamiento') });
sv({ id: 'l2', fecha: '2026-06-14', hora: '10:00', paciente: 'Mimi Limpieza', celular: '70100005', estado: 'Atendido', servicios: srv('Profilaxis') });
sv({ id: 'oc', fecha: '2026-12-21', hora: '10:00', paciente: 'Otro Ocupa', celular: '70100006', estado: 'Agendada' });
sv({ id: 'f1', fecha: '2026-12-21', hora: '16:00', paciente: 'Luis Familia', celular: '70100009', estado: 'Agendada' });
sv({ id: 'f2', fecha: '2026-12-21', hora: '16:30', paciente: 'Rosa Familia', celular: '70100009', estado: 'Agendada' });
sv({ id: 't1', fecha: '2026-12-21', hora: '17:00', paciente: 'Tito Reprograma', celular: '70100010', estado: 'Agendada' });
sv({ id: 'u1', fecha: '2026-12-21', hora: '17:30', paciente: 'Uma Urgente', celular: '70100011', estado: 'Agendada' });
sv({ id: 'p1', fecha: '2026-12-21', hora: '18:00', paciente: 'Ale Par', celular: '70100012', estado: 'Agendada' });
sv({ id: 'p2', fecha: '2026-12-21', hora: '18:30', paciente: 'Beto Par', celular: '70100012', estado: 'Agendada' });
sv({ id: 'q1', fecha: '2026-06-13', hora: '11:00', paciente: 'Pepa Bloqueo', celular: '70100013', estado: 'Atendido', servicios: srv('Limpieza') }); cumple('Pepa Bloqueo', '1980-12-21');
sv({ id: 'w1', fecha: '2026-12-21', hora: '12:00', paciente: 'Quique Sin Whatsapp', celular: '70100014', estado: 'Agendada' });
const bandeja = () => s.ctx.botFilasWa();
const lista = () => JSON.parse(JSON.stringify(s.ctx.doList(adm)));
const pend = () => lista().waPend || [];
const reg = id => lista().registros.find(r => r.id === id);
const entra = (msgs, statuses) => JSON.parse(s.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'waEntrante', secreto: 'secreto-ficticio',
  meta: { entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, messages: msgs || [], statuses: statuses || [] } }] }] } }) } }).t);
let nIn = 0;
const toca = (tel, payload, ctxId) => entra([{ from: tel, id: 'in' + (++nIn), type: 'button', context: ctxId ? { id: ctxId } : undefined, button: { payload: CID + ':' + payload } }]);
const elige = (tel, id, ctxId, lista) => entra([{ from: tel, id: 'in' + (++nIn), type: 'interactive', context: ctxId ? { id: ctxId } : undefined, interactive: lista ? { type: 'list_reply', list_reply: { id, title: 'x' } } : { type: 'button_reply', button_reply: { id, title: 'x' } } }]);
const escribe = (tel, txt) => entra([{ from: tel, id: 'in' + (++nIn), type: 'text', text: { body: txt } }]);
const textosA = tel => enviados.filter(e => e.b.to === tel && e.b.type === 'text').map(e => e.b.text.body);
const ultimo = tel => enviados.filter(e => e.b.to === tel).slice(-1)[0];
const filaDe = (pac, tipo) => bandeja().filter(f => f.paciente === pac && (!tipo || f.tipo === tipo)).slice(-1)[0];

/* 0 · los horarios que se proponen se validan */
OK('0 una hora imposible no se guarda', s.ctx.doBotCfg({ propuesta: { horas: ['25:00'] } }, adm).error === 'hora_invalida');
s.ctx.doBotCfg({ propuesta: { dias: [0, 1, 2, 3, 4, 5, 6] } }, adm);
/* acá se prueba el turno propuesto (blanqueamiento, y limpieza sin la invitación nueva): la invitación a la limpieza
   («que él elija», 21/12/2026) se prueba en e2e-bot-limpieza.js. Sin el nombre de la plantilla, la limpieza vuelve al turno propuesto */
{ const c0 = s.ctx.botCfgLeer(); c0.plantillas.limpieza = ''; s.ctx.botCfgEscribir(c0); }
OK('0 el domingo nunca entra en los días para proponer', s.ctx.botCfgLeer().propuesta.dias.join() === '1,2,3,4,5,6', s.ctx.botCfgLeer().propuesta);

/* 1 · sábado: las citas del lunes salen hoy, con su fecha */
s.ctx.doBotCfg({ modo: 'real' }, adm);
let r = s.ctx.botCorrer({});
const citasSab = enviados.filter(e => e.b.template && e.b.template.name === 'recordatorio_cita');
const sonia = citasSab.find(e => e.b.to === '59170100001');
OK('1 sábado: la cita del lunes 8:30 de Sonia sale hoy y dice «lunes 21/12», no «mañana»', sonia && sonia.b.template.components[0].parameters[2].text === 'lunes 21/12' && sonia.b.template.components[0].parameters[3].text === '08:30 h', sonia && sonia.b.template.components[0]);
OK('1 la cita lleva tres botones: Confirmo / Reprogramar / Recepción', sonia && sonia.b.template.components.filter(c => c.type === 'button').map(c => c.parameters[0].payload).join() === [CID + ':CONF|m1', CID + ':REPRO|m1', CID + ':RECEP|cita|m1'].join());
OK('1 Luis y Rosa (mismo celular) reciben cada uno su cita', citasSab.filter(e => e.b.to === '59170100009').length === 2);
OK('1 el cumpleaños de Coco (domingo) NO sale el sábado', !enviados.some(e => e.b.to === '59170100002'));
/* 2 · los turnos propuestos */
const props = enviados.filter(e => e.b.template && e.b.template.name === 'propuesta_control');
const turnoDe = tel => { const e = props.find(x => x.b.to === tel); if (!e) return null; const p = e.b.template.components[0].parameters; return p[3].text + ' ' + p[4].text; };
OK('2 limpieza y blanqueamiento: 4 propuestas con día y hora (Bruno, Lali, Mimi, Pepa)', props.length === 4, props.map(e => e.b.to));
const tB = turnoDe('59170100004'), tL = turnoDe('59170100003'), tM = turnoDe('59170100005');
OK('2 Bruno (suele venir 10:00, ocupada el lunes) → lunes 09:00', tB === 'lunes 21/12 09:00 h', tB);
OK('2 Mimi (también 10:00) → otro turno distinto: lunes 11:00', tM === 'lunes 21/12 11:00 h', tM);
OK('2 Lali (suele venir 15:00) → lunes 15:00', tL === 'lunes 21/12 15:00 h', tL);
const turnos = bandeja().filter(f => f.tipo === 'control').map(f => s.ctx.botTurnoDe(f.detalle));
OK('2 los turnos quedan anotados en la bandeja, todos distintos, ninguno domingo', turnos.every(Boolean) && new Set(turnos.map(t => t.fecha + t.hora)).size === turnos.length && turnos.every(t => new RealDate(t.fecha + 'T12:00:00Z').getUTCDay() !== 0), turnos);
OK('2 ninguna plantilla con variables o botones de más o de menos', malos.length === 0, malos);
/* 3 · 131026: el número no tiene WhatsApp */
const fq = filaDe('Quique Sin Whatsapp');
OK('3 Quique (sin WhatsApp, 131026): «no llegó», no se reintenta, y recepción lo ve para revisar el número', fq && fq.estado === 'fallo' && /131026/.test(fq.respuesta) && pend().some(p => p.tipo === 'numero' && p.paciente === 'Quique Sin Whatsapp'), fq);
enviados.length = 0; ahora = '2026-12-19T14:05:00Z'; s.ctx.botCorrer({});
OK('3 en la hora siguiente no se le vuelve a mandar', !enviados.some(e => e.b.to === '59170100014'));

/* 4 · las respuestas a la propuesta */
ahora = '2026-12-19T15:00:00Z';
const fB = filaDe('Bruno Blanqueamiento', 'control');
toca('59170100004', 'SI|bruno blanqueamiento|blanqueamiento', fB.wamid);
OK('4 Bruno «Sí, me sirve»: queda «Aceptó el turno lunes 21/12 · 09:00»', /^Aceptó el turno lunes 21\/12 · 09:00/.test(filaDe('Bruno Blanqueamiento', 'control').respuesta), filaDe('Bruno Blanqueamiento', 'control').respuesta);
OK('4 …y se le dice que recepción confirma (no «reservado»)', textosA('59170100004').some(t => /Anotamos el lunes 21\/12 a las 09:00 h para su sesión de blanqueamiento\. Recepción le confirma/.test(t)), textosA('59170100004'));
const pB = pend().find(p => p.paciente === 'Bruno Blanqueamiento');
OK('4 en «Por responder»: Bruno con su turno para agendarlo', pB && pB.tipo === 'turno' && pB.turno && pB.turno.fecha === '2026-12-21' && pB.turno.hora === '09:00', pB);
OK('4 aceptar NO escribe una cita (la agenda recepción)', !lista().registros.some(x => x.paciente === 'Bruno Blanqueamiento' && x.estado === 'Agendada'));
/* Mimi contesta tarde: su turno ya lo ocupó otra cita */
sv({ id: 'oc2', fecha: '2026-12-21', hora: '11:00', paciente: 'Otra Llamó Por Teléfono', celular: '70100007', estado: 'Agendada' });
const fM = filaDe('Mimi Limpieza', 'control');
toca('59170100005', 'SI|mimi limpieza|limpieza', fM.wamid);
const lm = ultimo('59170100005');
const filasLista = lm && lm.b.type === 'interactive' && lm.b.interactive.action.sections ? lm.b.interactive.action.sections[0].rows : [];
OK('4 Mimi acepta tarde y el turno ya se ocupó: «Aceptó, pero el turno ya se ocupó» + lista de otros horarios', /ya se ocupó/.test(filaDe('Mimi Limpieza', 'control').respuesta) && filasLista.length >= 2, filasLista.map(x => x.title));
OK('4 la lista no ofrece lo ocupado (lun 10:00, 11:00) ni el turno que aceptó Bruno (lun 09:00), y termina con «Que me escriba recepción»',
  !filasLista.some(x => /lun 21\/12 · (09|10|11):00/.test(x.title)) && /recepción/.test(filasLista[filasLista.length - 1].title), filasLista.map(x => x.title));
const elegido = filasLista[0];
const filaLista = bandeja().filter(f => f.tipo === 'lista').slice(-1)[0];
elige('59170100005', elegido.id, filaLista.wamid, true);
const fM2 = filaDe('Mimi Limpieza', 'control');
OK('4 Mimi elige de la lista: «Eligió el turno …» y el turno nuevo queda anotado', /^Eligió el turno/.test(fM2.respuesta) && s.ctx.botTurnoDe(fM2.detalle) && elegido.id.indexOf(s.ctx.botTurnoDe(fM2.detalle).fecha + '|' + s.ctx.botTurnoDe(fM2.detalle).hora) > 0, fM2);
const tuM = s.ctx.botTurnoDe(fM2.detalle);
OK('4 mientras no la agendan, Mimi aparece en «Por responder» con su turno libre', pend().some(p => p.paciente === 'Mimi Limpieza' && p.tipo === 'turno' && !p.ocupado));
sv({ id: 'oc3', fecha: tuM.fecha, hora: tuM.hora, paciente: 'Alguien Por Teléfono', celular: '70100008', estado: 'Agendada' });
OK('4 si recepción ocupa esa hora con otra cita, «Por responder» avisa que el turno de Mimi ya no está libre', pend().some(p => p.paciente === 'Mimi Limpieza' && p.tipo === 'turno' && p.ocupado === true), pend().find(p => p.paciente === 'Mimi Limpieza'));
/* Lali pide otro horario y después «que me escriba recepción» */
const fL = filaDe('Lali Limpieza', 'control');
toca('59170100003', 'OTRO|lali limpieza|limpieza', fL.wamid);
OK('4 Lali «Otro horario»: le llega la lista', ultimo('59170100003').b.type === 'interactive' && /Pidió otro horario/.test(filaDe('Lali Limpieza', 'control').respuesta));
const filaListaL = bandeja().filter(f => f.tipo === 'lista').slice(-1)[0];
elige('59170100003', CID + ':RECEP|control|lali limpieza|limpieza', filaListaL.wamid, true);
OK('4 …y «Que me escriba recepción»: queda para recepción', /Quiere hablar con recepción/.test(filaDe('Lali Limpieza', 'control').respuesta) && pend().some(p => p.paciente === 'Lali Limpieza' && p.tipo === 'agendar'));
/* recepción agenda a Bruno: sale solo de «Por responder» */
ahora = '2026-12-19T15:30:00Z';
sv({ id: 'nb', fecha: '2026-12-21', hora: '09:00', paciente: 'Bruno Blanqueamiento', celular: '70100004', estado: 'Agendada' });
OK('4 recepción agendó a Bruno: sale solo de «Por responder»', !pend().some(p => p.paciente === 'Bruno Blanqueamiento'));

/* 5 · lo que escriben en vez de tocar un botón */
enviados.length = 0;
escribe('59170100001', 'ok');
const pq = ultimo('59170100001');
OK('5 Sonia escribe «ok»: se le pregunta UNA vez con botones (Confirmo / Reprogramar / Recepción)', pq && pq.b.type === 'interactive' && pq.b.interactive.action.buttons.map(b => b.reply.title).join() === 'Confirmo,Reprogramar,Recepción' && /lunes 21\/12 a las 08:30 h/.test(pq.b.interactive.body.text), pq && pq.b.interactive);
escribe('59170100001', 'ok gracias');
OK('5 un segundo «ok gracias» no vuelve a preguntar (queda para recepción)', enviados.filter(e => e.b.to === '59170100001' && e.b.type === 'interactive').length === 1);
const fPreg = bandeja().filter(f => f.tipo === 'pregunta').slice(-1)[0];
elige('59170100001', CID + ':CONF|m1', fPreg.wamid);
OK('5 toca «Confirmo» en la pregunta: la cita queda confirmada', !!reg('m1').confirmadaWa);
escribe('59170100009', 'Gracias, ahí estaremos los dos 🙌');
OK('5 Luis y Rosa: «ahí estaremos los dos» confirma las dos citas', !!reg('f1').confirmadaWa && !!reg('f2').confirmadaWa && textosA('59170100009').some(t => /Las citas quedan confirmadas/.test(t)));
escribe('59170100012', 'confirmo');
const pp = ultimo('59170100012');
OK('5 Ale y Beto (mismo celular) escriben «confirmo»: ¿cuál? → «Confirmo Ale / Confirmo Beto / Confirmo todas»', pp && pp.b.type === 'interactive' && pp.b.interactive.action.buttons.map(b => b.reply.title).join() === 'Confirmo Ale,Confirmo Beto,Confirmo todas' && !reg('p1').confirmadaWa, pp && pp.b.interactive.action.buttons);
escribe('59170100010', 'No puedo ir el lunes, disculpe');
OK('5 Tito «No puedo ir el lunes»: queda pidiendo reprogramar y se le dice que su cita se mantiene', !!reg('t1').reprogramarWa && textosA('59170100010').some(t => /Su cita se mantiene hasta que recepción le confirme otro horario/.test(t)) && pend().some(p => p.tipo === 'repro' && p.paciente === 'Tito Reprograma'));
escribe('59170100011', 'me duele mucho la muela desde ayer');
OK('5 Uma «me duele mucho la muela»: se le contesta enseguida y queda PRIMERA en «Por responder» como urgente', textosA('59170100011').some(t => /Ya le avisamos a recepción/.test(t)) && pend()[0].tipo === 'urgente' && pend()[0].paciente === 'Uma Urgente', pend()[0]);
OK('5 «me duele» no confirma ni reprograma la cita', !reg('u1').confirmadaWa && !reg('u1').reprogramarWa);
OK('5 confirmar por escrito no deja nada pendiente para Sonia, Luis ni Rosa', !pend().some(p => /Sonia|Luis|Rosa/.test(p.paciente) && p.tipo !== 'mensaje'));
/* «Listo» */
const kU = pend()[0].k;
OK('5 la doctora no puede marcar «Listo»', s.ctx.doBotListo(kU, { rol: 'doctora', prof: 'Dra. Mirna' }).error === 'sin_permiso');
s.ctx.doBotListo(kU, { rol: 'equipo', prof: '' });
OK('5 recepción marca «Listo»: la urgencia de Uma sale de la lista', !pend().some(p => p.k === kU));
OK('5 la doctora no recibe «Por responder»', !('waPend' in JSON.parse(JSON.stringify(s.ctx.doList({ rol: 'doctora', prof: 'Dra. Mirna' })))));

/* 6 · 131050: Pepa dejó de recibir promociones */
const fP = filaDe('Pepa Bloqueo', 'control');
entra([], [{ id: fP.wamid, status: 'failed', errors: [{ code: 131050, title: 'User has stopped marketing messages' }] }]);
OK('6 131050: la propuesta de Pepa queda «no llegó» con el motivo y Pepa pasa a «solo citas»', filaDe('Pepa Bloqueo', 'control').estado === 'fallo' && /131050/.test(filaDe('Pepa Bloqueo', 'control').respuesta) && s.ctx.botCfgLeer().bloqueos.indexOf('59170100013') >= 0);

/* el sábado a la tarde Pepa agenda una cita para el martes */
sv({ id: 'q2', fecha: '2026-12-22', hora: '12:00', paciente: 'Pepa Bloqueo', celular: '70100013', estado: 'Agendada' });
/* 7 · domingo: no manda nada */
enviados.length = 0; ahora = '2026-12-20T14:05:00Z'; r = s.ctx.botCorrer({});
OK('7 domingo: no manda nada', /domingo/.test(r.nota || '') && enviados.length === 0, r);
/* 8 · lunes: el cumpleaños del domingo; a Pepa solo su cita */
ahora = '2026-12-21T13:05:00Z'; r = s.ctx.botCorrer({});
OK('8 lunes: sale el saludo de cumpleaños de Coco (era el domingo)', enviados.some(e => e.b.to === '59170100002' && e.b.template.name === 'feliz_cumple'));
OK('8 a Pepa le llega la cita del martes pero no el saludo de cumpleaños (promoción bloqueada)', enviados.some(e => e.b.to === '59170100013' && e.b.template.name === 'recordatorio_cita') && !enviados.some(e => e.b.to === '59170100013' && e.b.template.name === 'feliz_cumple'));
OK('8 ninguna plantilla ni botón mal armado en toda la semana', malos.length === 0, malos);
/* 9 · feriados y días cerrados: el bot nunca propone turno esos días */
const F26 = s.ctx.botFeriados(2026), F27 = s.ctx.botFeriados(2027);
OK('9 feriados 2026: Carnaval 16 y 17/2, Viernes Santo 3/4, Corpus 4/6, Navidad', F26['2026-02-16'] && F26['2026-02-17'] && F26['2026-04-03'] === 'Viernes Santo' && F26['2026-06-04'] === 'Corpus Christi' && F26['2026-12-25'] === 'Navidad', F26);
OK('9 feriados 2027: Carnaval 8 y 9/2, Viernes Santo 26/3, Corpus 27/5, Santa Cruz 24/9, Año Nuevo', F27['2027-02-08'] && F27['2027-02-09'] && F27['2027-03-26'] && F27['2027-05-27'] && F27['2027-09-24'] && F27['2027-01-01'], F27);
OK('9 feriado fijo que cae domingo: también se saltea el lunes (2/11/2025 → 3/11)', s.ctx.botFeriados(2025)['2025-11-03']);
const cbF = s.ctx.botCfgLeer(), huF = s.ctx.botHuecos('2026-12-21', cbF, [], {});
OK('9 desde el lunes 21/12 no propone el viernes 25/12 (Navidad) ni el 1/1, y sí el 26/12', huF.length && !huF.some(h => h.fecha === '2026-12-25' || h.fecha === '2027-01-01') && huF.some(h => h.fecha === '2026-12-26'), [...new Set(huF.map(h => h.fecha))]);
const huA = s.ctx.botHuecos('2026-12-28', cbF, [], {});
OK('9 desde el lunes 28/12 no propone el viernes 1/1 (Año Nuevo) y sí el sábado 2/1', !huA.some(h => h.fecha === '2027-01-01') && huA.some(h => h.fecha === '2027-01-02'), [...new Set(huA.map(h => h.fecha))]);
OK('9 un turno en Navidad ya no está libre (si alguien lo acepta tarde)', !s.ctx.botTurnoLibre({ fecha: '2026-12-25', hora: '09:00' }, '2026-12-21', cbF, [], 0, 'real'));
OK('9 un día cerrado mal escrito no se guarda', s.ctx.doBotCfg({ propuesta: { cerrados: ['2026-02-30'] } }, adm).error === 'fecha_invalida');
s.ctx.doBotCfg({ propuesta: { cerrados: ['2026-12-23', '2026-12-24'] } }, adm);
const huC = s.ctx.botHuecos('2026-12-21', s.ctx.botCfgLeer(), [], {});
OK('9 días cerrados (vacaciones): no propone 23 ni 24/12', !huC.some(h => h.fecha === '2026-12-23' || h.fecha === '2026-12-24') && huC.some(h => h.fecha === '2026-12-26'), [...new Set(huC.map(h => h.fecha))]);
const vF = s.ctx.doBotCfg({ propuesta: { feriados: false, cerrados: [] } }, adm), huS = s.ctx.botHuecos('2026-12-21', s.ctx.botCfgLeer(), [], {});
OK('9 sin la casilla de feriados, el 25/12 vuelve a ofrecerse', vF.ok && huS.some(h => h.fecha === '2026-12-25'));
s.ctx.doBotCfg({ propuesta: { feriados: true } }, adm);
OK('9 Ajustes recibe los próximos días sin turno', (s.ctx.doBotCfg({}, adm).bot.proxCerrados || []).every(x => x.fecha && x.nombre));
OK('sin salir a la red: todo fue al WhatsApp simulado', enviados.every(e => /^https:\/\/graph\.facebook\.com\//.test(e.url)));
console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
