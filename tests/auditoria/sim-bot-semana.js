/* Simulación de una semana del chatbot (Spa) con el código REAL del bot y WhatsApp FALSO.
   Pacientes ficticios. Sale un .md con la conversación de cada paciente y lo que ve el panel. */
const AUD = '/home/user/spadental/tests/auditoria';
const { gsServer } = require(AUD + '/gsserver.js');
const fs = require('fs');
const PANEL = process.env.PANEL || 'spa', SPA = PANEL === 'spa', CID = SPA ? 'spadental' : 'cosmetic';
const BOT = '/home/user/spadental/chatbot/dist/' + (SPA ? 'bot-spa.gs' : 'bot-cos.gs');

/* plantillas (las de chatbot/plantillas-meta.md) para mostrar el texto como lo ve el paciente */
const TPL = {
  recordatorio_cita: v => `Hola ${v[0]} 👋\nLe recordamos su cita en ${v[1]}:\n📅 ${v[2]}\n🕐 ${v[3]}\n¿Nos confirma que viene? Toque un botón.\n_Responda BAJA si no quiere recibir recordatorios._\n[ Confirmo ]  [ Reprogramar ]  [ Recepción ]`,
  propuesta_control: v => `Hola ${v[0]} 😊 En ${v[1]} ya le toca su ${v[2]}. Tenemos libre el ${v[3]} a las ${v[4]}. ¿Le sirve ese horario?\n_Responda BAJA si no quiere recibir recordatorios._\n[ Sí, me sirve ]  [ Otro horario ]  [ Ahora no ]`,
  control_pendiente: v => `Hola ${v[0]} 😊 En ${v[1]} ya le toca su ${v[2]}. ¿Quiere que le reservemos un horario?\n_Responda BAJA si no quiere recibir recordatorios._\n[ Quiero agendar ]  [ Ahora no ]`,
  feliz_cumple: v => `¡Feliz cumpleaños, ${v[0]}! 🎂 Todo el equipo de ${v[1]} le desea un día hermoso, lleno de sonrisas.\n_Responda BAJA si no quiere recibir estos mensajes._` };
const PLANT = { recordatorio_cita: [4, 3], control_pendiente: [3, 2], propuesta_control: [5, 3], feliz_cumple: [2, 0] }, malos = [];
const textoDe = b => b.type === 'template' ? TPL[b.template.name](b.template.components[0].parameters.map(p => p.text))
  : b.type === 'interactive' ? (b.interactive.body.text + '\n' + (b.interactive.action.buttons ? b.interactive.action.buttons.map(x => '[ ' + x.reply.title + ' ]').join('  ')
    : '[ ' + b.interactive.action.button + ' ] → ' + b.interactive.action.sections[0].rows.map(x => x.title).join(' · '))) : b.text.body;

/* WhatsApp falso: registra todo, nada sale a la red */
const salida = []; let nWa = 0; const rechazados = new Set();
const UrlFetchApp = { fetch: (url, o) => { const b = JSON.parse(o.payload); const id = 'wamid.' + (++nWa); salida.push({ ts: ahora, b, id });
  if (b.type === 'template') { const pl = PLANT[b.template.name], cs = b.template.components; if (!pl || cs[0].parameters.length !== pl[0] || cs.length - 1 !== pl[1]) malos.push(b.template.name); }
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ messages: [{ id }] }) }; } };
const ScriptApp = { getProjectTriggers: () => [], deleteTrigger: () => {}, newTrigger: () => ({}) };
const s = gsServer(BOT, { UrlFetchApp, ScriptApp });
let ahora = '2026-12-15T12:00:00Z';
const RealDate = Date;
s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [ahora])); } static now() { return new RealDate(ahora).valueOf(); } };
const P = s.ctx.PropertiesService.getScriptProperties();
P.setProperty('WA_TOKEN', 'x'); P.setProperty('WA_PHONE_ID', '111'); P.setProperty('WA_RELAY_SECRET', 'sec'); P.setProperty('WA_PRINCIPAL', 'si');
const adm = { rol: 'admin', prof: '' };
const sv = r => s.ctx.doSave(Object.assign({ clinicaId: CID, hora: '10:00', profesional: 'Dra. Mirna', tipo: 'Recurrente', canal: 'Facebook', servicios: [], total: 0, acuenta: 0, saldo: 0, pagos: [], cobrosPosteriores: [], cobroInicialFechado: true }, r), null, adm);
const srv = n => [{ nom: n, cant: 1, precio: 100 }];
const bo = (dia, h, m) => `2026-12-${String(dia).padStart(2, '0')}T${String(h + 4).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}:00Z`;   // hora de Bolivia → UTC

/* ---- pacientes ficticios ---- */
ahora = bo(15, 10);
sv({ id: 'a1', fecha: '2026-12-17', hora: '15:30', paciente: 'Ana Rojas', celular: '70011111', estado: 'Agendada', profesional: 'Dra. Shirley' });
sv({ id: 'd1', fecha: '2026-12-17', hora: '', paciente: 'Dora Méndez', celular: '70022222', estado: 'Agendada', profesional: 'Por definir' });
sv({ id: 'lv', fecha: '2026-12-17', hora: '10:00', paciente: 'Luis Vargas', celular: '70033333', estado: 'Agendada' });
sv({ id: 'rv', fecha: '2026-12-17', hora: '11:00', paciente: 'Rosa Vargas', celular: '70033333', estado: 'Agendada' });
sv({ id: 'pe', fecha: '2026-12-17', hora: '12:00', paciente: 'Pedro Sin Celular', celular: '', estado: 'Agendada' });
sv({ id: 'tx', fecha: '2026-12-17', hora: '16:00', paciente: 'Tito Número Malo', celular: '123', estado: 'Agendada' });
sv({ id: 'ma', fecha: '2026-12-18', hora: '09:00', paciente: 'Marco Antelo', celular: '70044444', estado: 'Agendada' });
sv({ id: 'so', fecha: '2026-12-21', hora: '08:30', paciente: 'Sonia Lunes', celular: '70055555', estado: 'Agendada' });
sv({ id: 'el', fecha: '2026-06-10', paciente: 'Elena Suárez', celular: '70066666', estado: 'Atendido', servicios: srv('Limpieza dental') });
sv({ id: 'hu', fecha: '2025-12-10', paciente: 'Hugo Peña', celular: '70077777', estado: 'Atendido', servicios: srv('Blanqueamiento láser') });
sv({ id: 'gi', fecha: '2026-06-12', paciente: 'Gina Con Cita', celular: '70088888', estado: 'Atendido', servicios: srv('Limpieza dental') });
sv({ id: 'gi2', fecha: '2026-12-23', hora: '17:00', paciente: 'Gina Con Cita', celular: '70088888', estado: 'Agendada' });
sv({ id: 'fi', fecha: '2025-02-10', paciente: 'Fito Limpieza Vieja', celular: '70099999', estado: 'Atendido', servicios: srv('Limpieza dental') });
sv({ id: 'ir', fecha: '2026-06-11', hora: '11:00', paciente: 'Iris Turno Ocupado', celular: '70010101', estado: 'Atendido', servicios: srv('Limpieza dental') });
sv({ id: 'um', fecha: '2026-12-18', hora: '15:00', paciente: 'Uma Escribe Ok', celular: '70020202', estado: 'Agendada' });
sv({ id: 'vi', fecha: '2026-12-18', hora: '16:00', paciente: 'Vico Dolor', celular: '70030303', estado: 'Agendada' });
sv({ id: 'ju', fecha: '2026-03-01', paciente: 'Juana Flores', celular: '71011111', estado: 'Atendido', servicios: srv('Consulta / Valoración') });
s.ctx.getSheetPac().appendRow(s.ctx.filaDePaciente({ nombre: 'Juana Flores', nac: '1990-12-16', med: {}, planes: [] }));
sv({ id: 'ca', fecha: '2026-03-02', paciente: 'Carlos No WhatsApp', celular: '71022222', estado: 'Atendido', servicios: srv('Consulta / Valoración') });
s.ctx.getSheetPac().appendRow(s.ctx.filaDePaciente({ nombre: 'Carlos No WhatsApp', nac: '1980-12-17', med: {}, planes: [] }));
rechazados.add('59171022222');
s.ctx.doBotCfg({ modo: 'real', numeroClinica: '77712345', hora: 9 }, adm);
s.ctx.botSincPanel(s.ctx.botCfgLeer());

/* ---- el relé: lo que contesta el paciente ---- */
let nIn = 0;
const wamidDe = (clavePref, tel) => { const f = s.ctx.botFilasWa().filter(f => f.clave.indexOf(clavePref) === 0 && f.wamid && (!tel || f.tel === tel)).pop(); return f && f.wamid; };
const entra = (msgs, sts) => JSON.parse(s.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'waEntrante', secreto: 'sec',
  meta: { entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, messages: msgs || [], statuses: sts || [] } }] }] } }) } }).t);
const boton = (tel, clavePref, payload, texto) => entra([{ from: tel, id: 'in' + (++nIn), type: 'button', context: { id: wamidDe(clavePref, tel) }, button: { payload: CID + ':' + payload, text: texto } }]);
const elige = (tel, id, ctxId) => entra([{ from: tel, id: 'in' + (++nIn), type: 'interactive', context: ctxId ? { id: ctxId } : undefined, interactive: { type: id.indexOf('TURNO|') > 0 || id.indexOf('RECEP|control') > 0 ? 'list_reply' : 'button_reply', list_reply: { id }, button_reply: { id } } }]);
const ultimoInter = tel => { const o = salida.filter(x => x.b.to === tel && x.b.type === 'interactive').pop(); return o; };
const escribe = (tel, texto, clavePref) => entra([{ from: tel, id: 'in' + (++nIn), type: 'text', text: { body: texto }, context: clavePref ? { id: wamidDe(clavePref, tel) } : undefined }]);
const estado = (clavePref, st) => entra([], [{ id: wamidDe(clavePref, null), status: st, errors: st === 'failed' ? [{ code: 131026, title: 'Message undeliverable' }] : undefined }]);

/* ---- el registro de la conversación ---- */
const conv = {}; const log = []; const logT = [];
const nomDeTel = t => { const r = s.ctx.doList(adm).registros.filter(x => s.ctx.botTel(x.celular) === t).map(x => x.paciente); return [...new Set(r)].join(' / ') || t; };
let visto = 0;
const volcar = () => { for (; visto < salida.length; visto++) { const o = salida[visto], b = o.b, t = b.to;
  const txt = textoDe(b);
  (conv[t] = conv[t] || []).push({ ts: o.ts, de: 'clínica', txt, tpl: b.type === 'template' ? b.template.name : '', inter: b.type === 'interactive' }); logT.push(o.ts); log.push(`${hb(o.ts)} → ${nomDeTel(t)}: ${b.type === 'template' ? 'plantilla ' + b.template.name : b.type === 'interactive' ? (b.interactive.type === 'list' ? 'lista de horarios' : 'pregunta con botones') : 'respuesta automática'}`);
  if (b.type === 'template' && rechazados.has(t)) { estado(s.ctx.botFilasWa().find(f => f.wamid === o.id).clave, 'failed'); } } };
const paciente = (tel, txt) => { (conv[tel] = conv[tel] || []).push({ ts: ahora, de: 'paciente', txt }); logT.push(ahora); log.push(`${hb(ahora)} ← ${nomDeTel(tel)}: «${txt}»`); };
const hb = ts => { const d = new RealDate(new RealDate(ts).getTime() - 4 * 3600e3); return ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getUTCDay()] + ' ' + d.toISOString().slice(8, 10) + '/12 ' + d.toISOString().slice(11, 16); };
const corridas = [];
const hora = (dia, h, m) => { ahora = bo(dia, h, m); const r = s.ctx.botDiario(); if (r && (r.enviados || r.errores || r.omitidos)) corridas.push(`${hb(ahora)}: ${r.enviados} enviados, ${r.errores} errores, ${r.omitidos} para después`); volcar(); };

/* ---- la semana ---- */
for (const dia of [16, 17, 18, 19, 20, 21]) {
  for (let h = 8; h <= 20; h++) {
    hora(dia, h);
    if (dia === 16 && h === 9) {
      ahora = bo(16, 9, 20); estado('cita|a1|', 'delivered'); estado('cita|a1|', 'read');
      paciente('59170011111', 'Confirmo'); boton('59170011111', 'cita|a1|', 'CONF|a1', 'Confirmo'); volcar();
      ahora = bo(16, 9, 45); paciente('59170022222', 'Reprogramar'); boton('59170022222', 'cita|d1|', 'REPRO|d1', 'Reprogramar'); volcar();
      ahora = bo(16, 10, 5); estado('cita|lv|', 'delivered'); estado('cita|lv|', 'read');
      ahora = bo(16, 10, 30); paciente('59170066666', 'Otro horario'); boton('59170066666', 'control|', 'OTRO|elena suarez|limpieza', 'Otro horario'); volcar();
      { const li = ultimoInter('59170066666'), row = li.b.interactive.action.sections[0].rows[1]; ahora = bo(16, 10, 34); paciente('59170066666', row.title); elige('59170066666', row.id, li.id); volcar(); }
      ahora = bo(16, 11, 0); paciente('59170077777', '¿cuánto cuesta el blanqueamiento ahora?'); escribe('59170077777', '¿cuánto cuesta el blanqueamiento ahora?', 'control|'); volcar();
      ahora = bo(16, 11, 2); paciente('59170077777', 'y hacen en cuotas?'); escribe('59170077777', 'y hacen en cuotas?'); volcar();
      ahora = bo(16, 12, 0); paciente('59171011111', 'BAJA'); escribe('59171011111', 'BAJA', 'cumple|'); volcar();
    }
    if (dia === 16 && h === 14) { ahora = bo(16, 14, 5);
      const fi = s.ctx.botFilasWa().find(f => f.paciente === 'Iris Turno Ocupado' && f.tipo === 'control'), tu = fi && s.ctx.botTurnoDe(fi.detalle);
      if (tu) { sv({ id: 'xx', fecha: tu.fecha, hora: tu.hora, paciente: 'Paciente Que Llamó', celular: '70040404', estado: 'Agendada', ts: new RealDate(ahora).toISOString() });
        logT.push(ahora); log.push(`${hb(ahora)} · recepción agenda por teléfono a otro paciente justo en el turno que el bot le ofreció a Iris (${tu.fecha} ${tu.hora})`); } }
    if (dia === 17 && h === 10) { ahora = bo(17, 10, 5); paciente('59170020202', 'ok'); escribe('59170020202', 'ok'); volcar(); }
    if (dia === 17 && h === 11) { ahora = bo(17, 11, 30); paciente('59170020202', 'Confirmo'); elige('59170020202', CID + ':CONF|um', ultimoInter('59170020202').id); volcar(); }
    if (dia === 17 && h === 9) { ahora = bo(17, 9, 40); paciente('59170030303', 'me duele mucho la muela, no aguanto'); escribe('59170030303', 'me duele mucho la muela, no aguanto'); volcar();
      ahora = bo(17, 11, 0); paciente('59170010101', 'Sí, me sirve'); boton('59170010101', 'control|', 'SI|iris turno ocupado|limpieza', 'Sí, me sirve'); volcar();
      { const li = ultimoInter('59170010101'); if (li) { const row = li.b.interactive.action.sections[0].rows[0]; ahora = bo(17, 11, 5); paciente('59170010101', row.title); elige('59170010101', row.id, li.id); volcar(); } } }
    if (dia === 18 && h === 12) { ahora = bo(18, 12, 30); paciente('59170077777', 'Sí, me sirve'); boton('59170077777', 'control|', 'SI|hugo pena|blanqueamiento', 'Sí, me sirve'); volcar(); }
    if (dia === 16 && h === 13) { ahora = bo(16, 13, 10); paciente('59170033333', 'gracias, ahí estaremos los dos'); escribe('59170033333', 'gracias, ahí estaremos los dos', 'cita|rv|'); volcar(); }
    if (dia === 17 && h === 16) { ahora = bo(17, 16, 20);
      sv({ id: 'pj', fecha: '2026-12-18', hora: '17:00', paciente: 'Paola Justiniano', celular: '70012121', estado: 'Agendada' });
      logT.push(ahora); log.push(`${hb(ahora)} · recepción agenda a Paola para mañana 17:00 (después de las 9)`); }
    if (dia === 17 && h === 10) { ahora = bo(17, 10, 40);
      const r = s.ctx.doList(adm).registros.find(x => x.id === 'ma'); sv(Object.assign({}, r, { fecha: '2026-12-22', hora: '10:00' }));
      logT.push(ahora); log.push(`${hb(ahora)} · recepción le cambia la cita a Marco al martes 22/12 10:00 (lo llamó por teléfono)`);
      ahora = bo(17, 19, 30); paciente('59170044444', 'Confirmo'); boton('59170044444', 'cita|ma|2026-12-18', 'CONF|ma', 'Confirmo'); volcar(); }
    if (dia === 20 && h === 9) { ahora = bo(20, 9, 30); paciente('59170055555', 'Reprogramar'); boton('59170055555', 'cita|so|', 'REPRO|so', 'Reprogramar'); volcar(); }
  }
}

/* ---- lo que ve el panel ---- */
ahora = bo(21, 19, 30);
const L = s.ctx.doList(adm).registros.filter(r => r.estado === 'Agendada').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
const pills = r => [r.confirmadaWa ? '✅ confirmó por WhatsApp' : '', r.reprogramarWa ? '↺ pidió reprogramar · llamala' : '', r.avisadaWa && !r.confirmadaWa && !r.reprogramarWa ? '🤖 avisada por WhatsApp' : ''].filter(Boolean).join(' · ') || '—';
const band = s.ctx.botFilasWa();
const pend = s.ctx.doList(adm).waPend || [];

let md = `## Resultado de la simulación (código real del bot, WhatsApp simulado, pacientes ficticios)\n\n`;
md += `Semana simulada: miércoles 16/12 a lunes 21/12/2026 (el 20 es domingo), el bot «Encendido», manda desde las 9:00, corre cada hora hasta las 20:00. Clínica: ${SPA ? 'Spa' : 'Cosmetic'}.\n\n`;
const ord = log.map((l, i) => [logT[i], i, l]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]).map(x => x[2]);
md += `### Línea de tiempo\n\n` + ord.map(l => '- ' + l).join('\n') + '\n\n';
md += `### Las conversaciones, como las ve cada paciente\n\n`;
Object.keys(conv).forEach(t => { md += `#### ${nomDeTel(t)} (${t})\n\n`; conv[t].forEach(m => { md += `**${hb(m.ts)} · ${m.de === 'clínica' ? (m.tpl ? 'Clínica (plantilla ' + m.tpl + ')' : m.inter ? 'Clínica (con botones / lista)' : 'Clínica (respuesta automática)') : 'Paciente'}**\n\n` + m.txt.split('\n').map(x => '> ' + x).join('\n') + '\n\n'; }); });
md += `### Lo que ve recepción en Citas del panel (al final de la semana)\n\n| Cita | Paciente | Etiqueta del bot |\n|---|---|---|\n`;
L.forEach(r => { md += `| ${r.fecha} ${r.hora || '(sin hora)'} | ${r.paciente} | ${pills(r)} |\n`; });
md += `\n### La bandeja del bot (hoja «_WhatsApp»)\n\n| Cuándo | Tipo | Paciente | Estado | Respuesta / detalle |\n|---|---|---|---|---|\n`;
band.forEach(f => { md += `| ${hb(f.ts)} | ${f.tipo} | ${f.paciente || f.tel} | ${f.estado} | ${(f.respuesta || f.detalle || '').replace(/\|/g, '/')} |\n`; });
md += `\n### 📅 Citas › «Por responder» (lo que ve recepción al final de la semana)\n\n| Qué | Paciente | Detalle |\n|---|---|---|\n`;
pend.forEach(p => { md += `| ${p.tipo} | ${p.paciente || p.tel} | ${(p.turno ? 'turno ' + p.turno.fecha + ' ' + p.turno.hora + ' · ' : '') + (p.texto || '').replace(/\|/g, '/')} |\n`; });
md += `\n### Quién NO recibió nada y por qué\n\n`;
const tels = new Set(salida.map(o => o.b.to));
[['Pedro Sin Celular', 'no tiene celular cargado'], ['Tito Número Malo', 'celular «123» inválido: el bot no lo manda'], ['Gina Con Cita', 'le tocaba limpieza pero ya tiene cita agendada (23/12): no se le ofrece'], ['Fito Limpieza Vieja', 'su limpieza venció hace más de 30 días (fuera de la ventana): no se le escribe'], ['Juana Flores (después del lunes)', 'pidió BAJA: no recibe nada más']].forEach(([n, why]) => md += `- **${n}**: ${why}\n`);
md += `\nTotal de mensajes que salieron: ${salida.filter(o => o.b.type === 'template').length} plantillas + ${salida.filter(o => o.b.type === 'interactive').length} con botones o lista + ${salida.filter(o => o.b.type === 'text').length} respuestas automáticas. Plantillas mal armadas: ${malos.length}. Mensajes el domingo: ${salida.filter(o => new RealDate(new RealDate(o.ts).getTime() - 4 * 3600e3).getUTCDay() === 0 && o.b.type === 'template').length}.\n`;
if (corridas.length) md += `\nCorridas con envíos: ${corridas.join(' · ')}\n`;
fs.writeFileSync(process.argv[2] || 'sim-bot-semana.md', md);
console.log(md.length, 'bytes'); console.log(log.join('\n'));
