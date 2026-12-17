/* 🧠 Bot fase 2 (17/12/2026): Claude lee lo que escribe el paciente y le contesta (como en Multiespumas).
   El proyecto del bot (chatbot/dist/bot-*.gs) con la planilla en memoria, WhatsApp SIMULADO y Claude SIMULADO
   (UrlFetchApp falso: nunca sale nada a la red). Qué se le pasa a Claude (sus citas, nada de otros pacientes), qué
   pasa con lo que contesta (resuelto / para recepción / urgente), cuándo NO se le pregunta (apagado, sin clave, un
   extraño en Prueba, dolor/sangrado, confirmar una cita, BAJA, topes, IA_SOLO), los errores (clave mala, crédito,
   negativa, JSON roto → la respuesta fija de siempre) y que el candado esté suelto mientras Claude piensa.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-bot-claude.js */
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const CID = SPA ? 'spadental' : 'cosmetic';
const BOT = path.join(__dirname, '..', '..', 'chatbot', 'dist', SPA ? 'bot-spa.gs' : 'bot-cos.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };

/* el candado: se anota si está puesto cuando se llama a Claude */
let candado = 0, candadoEnClaude = [];
const LockService = { getScriptLock: () => ({ waitLock() { candado++; }, releaseLock() { candado = Math.max(0, candado - 1); } }) };
/* WhatsApp y Claude simulados */
const wa = [], ia = []; let nWa = 0;
let claude = () => ({ code: 200, body: { model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(RESP) }] } });
let RESP = {};
const UrlFetchApp = { fetch: (url, o) => {
  if (/^https:\/\/api\.anthropic\.com\//.test(url)) {
    ia.push({ url, b: JSON.parse(o.payload), h: o.headers }); candadoEnClaude.push(candado);
    const r = claude(); return { getResponseCode: () => r.code, getContentText: () => typeof r.body === 'string' ? r.body : JSON.stringify(r.body) };
  }
  wa.push({ url, b: JSON.parse(o.payload) });
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ messages: [{ id: 'wamid.' + (++nWa) }] }) }; } };
const ScriptApp = { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => { const e = { timeBased: () => e, everyDays: () => e, everyHours: () => e, atHour: () => e, inTimezone: () => e, create() {} }; return e; } };
const s = gsServer(BOT, { UrlFetchApp, ScriptApp, LockService });
let ahora = '2026-12-16T15:00:00Z';   // 11:00 en Bolivia
const RealDate = Date;
s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [ahora])); } static now() { return new RealDate(ahora).valueOf(); } };
const P = s.ctx.PropertiesService.getScriptProperties();
P.setProperty('WA_TOKEN', 'token-ficticio'); P.setProperty('WA_PHONE_ID', '111'); P.setProperty('WA_RELAY_SECRET', 'secreto-ficticio'); P.setProperty('WA_PRINCIPAL', 'sí');
const adm = { rol: 'admin', prof: '' };
const sv = r => s.ctx.doSave(Object.assign({ clinicaId: CID, hora: '10:00', profesional: 'Dra. Mirna', tipo: 'Recurrente', canal: 'Facebook', servicios: [], total: 0, acuenta: 0, saldo: 0, pagos: [], cobrosPosteriores: [], cobroInicialFechado: true }, r), null, adm);
sv({ id: 'a1', fecha: '2026-12-19', hora: '16:30', paciente: 'Ana Ficticia Claude', celular: '70011111', estado: 'Agendada', profesional: 'Dra. Shirley' });
sv({ id: 'a0', fecha: '2026-06-10', paciente: 'Ana Ficticia Claude', celular: '70011111', estado: 'Atendido', servicios: [{ nom: 'Limpieza dental', cant: 1, precio: 150 }], total: 150, acuenta: 150 });
sv({ id: 'z1', fecha: '2026-12-18', hora: '09:00', paciente: 'Zoe Otra Paciente', celular: '70099999', estado: 'Agendada' });
s.ctx.doBotCfg({ modo: 'real', numeroPrueba: '70055555', numeroClinica: '70000001' }, adm);
const bandeja = () => s.ctx.botFilasWa();
let nIn = 0;
const entra = (tel, texto, extra) => JSON.parse(s.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'waEntrante', secreto: 'secreto-ficticio',
  meta: { entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, messages: [Object.assign({ from: tel, id: 'in' + (++nIn), type: 'text', text: { body: texto } }, extra || {})], statuses: [] } }] }] } }) } }).t);
const ultimaSal = tel => bandeja().filter(f => f.tipo === 'salida' && f.tel === tel).pop();
const filaDe = id => bandeja().find(f => f.clave === 'msj|' + id);
const pend = () => (s.ctx.doList(adm).waPend || []);

/* 1 · apagado (sin IA_ACTIVA / sin clave): como hasta hoy, Claude no se entera */
let r = entra('59170011111', '¿A qué hora es mi cita?');
OK('1 sin IA_ACTIVA: no se llama a Claude y sale la respuesta fija', ia.length === 0 && /solo para recordatorios/.test(ultimaSal('59170011111').detalle), r.hechos);
P.setProperty('IA_ACTIVA', 'sí');
entra('59170011111', 'hola?');
OK('1 IA_ACTIVA sin ANTHROPIC_API_KEY: tampoco', ia.length === 0);
P.setProperty('ANTHROPIC_API_KEY', 'clave-ficticia');
OK('1 info dice si Claude está encendido (sin mostrar la clave)', JSON.parse(s.ctx.doPost({ postData: { contents: '{"action":"info"}' } }).t).claude === true && !s.ctx.doPost({ postData: { contents: '{"action":"info"}' } }).t.includes('clave-ficticia'));

/* 2 · pregunta que Claude resuelve solo */
RESP = { categoria: 'cita', urgente: false, resumen: 'Pregunta a qué hora es su cita', necesita_persona: false, contestar: true, respuesta: 'Hola Ana 😊 Su cita es el sábado 19/12 a las 16:30 con la Dra. Shirley. Más info en https://example.com/x' };
r = entra('59170011111', '¿A qué hora es mi cita?');
const id2 = 'in' + nIn, q2 = ia[0];
OK('2 se llama a Claude una vez, con la clave en el encabezado y el modelo y esfuerzo de fábrica', ia.length === 1 && q2.h['x-api-key'] === 'clave-ficticia' && q2.b.model === 'claude-opus-5-5' && q2.b.output_config.effort === 'low' && q2.b.fallbacks === 'default', r.hechos);
const u2 = q2.b.messages[0].content;
OK('2 Claude ve SU cita (sábado 19/12 16:30, Dra. Shirley) y su última atención', /sábado 19\/12 a las 16:30 con Dra\. Shirley/.test(u2) && /Limpieza dental/.test(u2), u2);
OK('2 …y nada de otros pacientes', !/Zoe|70099999/.test(u2) && !/Zoe/.test(q2.b.system));
OK('2 lo que escribió va entre <mensaje_paciente> (no son instrucciones)', /<mensaje_paciente>\n¿A qué hora es mi cita\?\n<\/mensaje_paciente>/.test(u2));
OK('2 la regla: no agenda, ni diagnósticos, ni precios', /No podés agendar, mover, cancelar ni confirmar citas/.test(q2.b.system) && /ni precios o costos/.test(q2.b.system));
OK('2 el candado está SUELTO mientras Claude piensa', candadoEnClaude.every(c => c === 0), candadoEnClaude);
const sal2 = ultimaSal('59170011111');
OK('2 la respuesta de Claude le llega (sin el enlace) y queda en la bandeja', /Su cita es el sábado 19\/12 a las 16:30/.test(sal2.detalle) && !/example\.com/.test(sal2.detalle) && wa[wa.length - 1].b.text.body === sal2.detalle, sal2.detalle);
OK('2 la fila del mensaje queda «texto» (resuelto por el bot) con el 🧠', filaDe(id2).tipo === 'texto' && filaDe(id2).respuesta === '🧠 Pregunta a qué hora es su cita', filaDe(id2));
OK('2 no aparece en «Por responder»', !pend().some(p => String(p.k).endsWith('|msj|' + id2)), pend().map(p => p.k));

/* 3 · necesita a una persona */
RESP = { categoria: 'precio', urgente: false, resumen: 'Pregunta el precio del blanqueamiento', necesita_persona: true, contestar: true, respuesta: 'Ese precio lo ve la doctora en la valoración 😊 Ya le pasé su consulta a recepción.' };
entra('59170011111', '¿Cuánto cuesta el blanqueamiento?');
const id3 = 'in' + nIn;
OK('3 necesita a recepción: queda «mensaje» con el 🧠 y va a «Por responder»', filaDe(id3).tipo === 'mensaje' && /^🧠 Pregunta el precio/.test(filaDe(id3).respuesta) && pend().some(p => p.tipo === 'mensaje' && /blanqueamiento/.test(p.texto)), pend());
OK('3 y el paciente igual recibe la respuesta de Claude', /valoración/.test(ultimaSal('59170011111').detalle));

/* 4 · Claude dice urgente */
RESP = { categoria: 'cambio', urgente: true, resumen: 'No puede venir hoy', necesita_persona: true, contestar: true, respuesta: 'Entendido, ya le avisé a recepción.' };
entra('59170011111', 'hoy no llego, tengo un problema');
OK('4 urgente: «🚨 Urgente · 🧠 …» y en «Por responder» como urgente', /^🚨 Urgente · 🧠 No puede venir hoy/.test(filaDe('in' + nIn).respuesta) && pend().some(p => p.tipo === 'urgente'), filaDe('in' + nIn).respuesta);

/* 5 · lo que el bot ya resuelve con sus reglas NO va a Claude */
let antes = ia.length;
entra('59170011111', 'me duele mucho la muela');
OK('5 dolor/sangrado: la respuesta fija de urgencia, sin Claude', ia.length === antes && /llámenos ahora al 70000001/.test(ultimaSal('59170011111').detalle));
entra('59170011111', 'BAJA');
OK('5 BAJA: sin Claude', ia.length === antes);

/* 6 · en Prueba, Claude solo para tu número */
s.ctx.doBotCfg({ modo: 'prueba' }, adm);
antes = ia.length;
RESP = { categoria: 'saludo', urgente: false, resumen: 'Saluda', necesita_persona: false, contestar: true, respuesta: 'Hola 😊 ¿En qué le puedo ayudar?' };
entra('59162834000', 'Hola');
OK('6 Prueba: un extraño escribe → no se llama a Claude ni se le contesta', ia.length === antes && !ultimaSal('59162834000'));
entra('59170055555', 'Hola');
OK('6 Prueba: tu número → Claude contesta', ia.length === antes + 1 && /En qué le puedo ayudar/.test(ultimaSal('59170055555').detalle));
OK('6 un número que no está en el panel: Claude lo sabe', /No encontramos a este número en el panel/.test(ia[ia.length - 1].b.messages[0].content));
s.ctx.doBotCfg({ modo: 'real' }, adm);

/* 7 · errores: la respuesta fija de siempre */
claude = () => ({ code: 200, body: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'no es json' }] } });
entra('59170022222', 'hola, una consulta');
OK('7 JSON roto: respuesta fija y «⚠️ Claude no contestó» en la fila (queda para recepción)', /solo para recordatorios/.test(ultimaSal('59170022222').detalle) && /^⚠️ Claude no contestó/.test(filaDe('in' + nIn).respuesta) && filaDe('in' + nIn).tipo === 'mensaje', filaDe('in' + nIn));
claude = () => ({ code: 200, body: { stop_reason: 'refusal', content: [] } });
entra('59170022222', 'otra cosa');
OK('7 negativa: la respuesta fija no se repite el mismo día', bandeja().filter(f => f.tipo === 'salida' && f.tel === '59170022222').length === 1 && /no quiso/.test(filaDe('in' + nIn).respuesta));
claude = () => ({ code: 401, body: { error: { message: 'invalid x-api-key' } } });
antes = ia.length;
entra('59170033333', 'hola');
OK('7 clave mala: se pausa media hora (y lo dice la fila)', ia.length === antes + 1 && Number(P.getProperty('IA_PAUSA_HASTA')) > s.ctx.Date.now() && /clave de Claude no sirve/.test(filaDe('in' + nIn).respuesta), [P.getProperty('IA_PAUSA_HASTA'), filaDe('in' + nIn).respuesta]);
entra('59170033333', 'hola de nuevo');
OK('7 en pausa: ni se llama a Claude', ia.length === antes + 1);
P.deleteProperty('IA_PAUSA_HASTA');
claude = () => ({ code: 200, body: { model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(RESP) }] } });

/* 8 · topes e IA_SOLO */
P.setProperty('IA_MAX_NUMERO', '2'); antes = ia.length;
['uno', 'dos', 'tres'].forEach(t => entra('59170044444', t));
OK('8 tope por número (IA_MAX_NUMERO=2): el tercero ya no va a Claude', ia.length === antes + 2);
P.deleteProperty('IA_MAX_NUMERO');
P.setProperty('IA_SOLO', '70055555'); antes = ia.length;
entra('59170066666', 'hola');
OK('8 IA_SOLO: otro número no va a Claude (respuesta fija)', ia.length === antes && /solo para recordatorios/.test(ultimaSal('59170066666').detalle));
entra('59170055555', 'hola otra vez');
OK('8 IA_SOLO: tu número sí', ia.length === antes + 1);
P.deleteProperty('IA_SOLO');

/* 9 · un audio: Claude sabe que es un audio */
antes = ia.length;
entra('59170011111', '', { type: 'audio', text: undefined, audio: { id: 'x' } });
OK('9 un audio llega a Claude como «[mandó un audio]»', ia.length === antes + 1 && /\[mandó un audio\]/.test(ia[ia.length - 1].b.messages[0].content));

/* 10 · lo hablado antes */
OK('10 Claude ve lo hablado en las últimas 24 h (lo del paciente y lo que contestó el asistente)', /<conversacion>[\s\S]*paciente: ¿Cuánto cuesta el blanqueamiento\?[\s\S]*asistente: [\s\S]*<\/conversacion>/.test(ia[ia.length - 1].b.messages[0].content));

/* 11 · la MISMA pregunta dos veces seguidas («atienen sabado ?» + «atienden sabado ?»): una sola respuesta, sin esperar */
{
  const tel = '59170077711', dormidas = [], sleepOrig = s.ctx.Utilities.sleep; s.ctx.Utilities.sleep = ms => dormidas.push(ms);
  RESP = { categoria: 'ubicacion', urgente: false, resumen: 'Pregunta si atienden el sábado', necesita_persona: false, contestar: true, respuesta: 'Sí, los sábados de 8:30 a 17:00.' };
  let antesIa = ia.length;
  entra(tel, 'atienen sabado ?'); entra(tel, 'Atienden sábado?');
  let filas = bandeja().filter(f => f.tel === tel), msjs = filas.filter(f => f.tipo === 'mensaje' || f.tipo === 'texto'), sal = filas.filter(f => f.tipo === 'salida');
  OK('11 misma pregunta dos veces: UNA sola consulta a Claude y UNA sola respuesta', ia.length === antesIa + 1 && sal.length === 1, { ia: ia.length - antesIa, sal: sal.length });
  OK('11 sin esperar nada', dormidas.length === 0, dormidas);
  OK('11 la repetida queda resuelta (no va a Por responder)', msjs.length === 2 && msjs[1].tipo === 'texto' && /Repitió la misma pregunta/.test(msjs[1].respuesta) && !pend().some(p => p.k && p.k.endsWith(msjs[1].clave)), msjs.map(m => [m.tipo, m.respuesta]));
  /* mientras Claude piensa la primera, llega la segunda (el caso real): la primera ya está marcada «🧠 …» */
  const tel3 = '59170077733', claudeOrig = claude; let enVuelo = null, antes3 = ia.length;
  claude = () => { if (!enVuelo) { enVuelo = (bandeja().find(f => f.tel === tel3 && f.tipo === 'mensaje') || {}).respuesta; entra(tel3, 'atienden sabado??'); } return claudeOrig(); };
  entra(tel3, 'atienen sabado ?'); claude = claudeOrig;
  OK('11 en vuelo: la primera dice «🧠 …» y la segunda (llegó mientras tanto) no se contesta', enVuelo === '🧠 …' && ia.length === antes3 + 1 && bandeja().filter(f => f.tel === tel3 && f.tipo === 'salida').length === 1, { enVuelo, ia: ia.length - antes3 });
  /* preguntas distintas: se contestan las dos */
  antesIa = ia.length;
  entra(tel, '¿y cuánto cuesta la limpieza?');
  OK('11 otra pregunta distinta: sí va a Claude', ia.length === antesIa + 1);
  /* parecido: lo justo */
  const P2 = s.ctx.botIaParecido;
  OK('11 parecido: «hola» = «Hola!!», «atienen sabado» = «atienden sábado»', P2('hola', 'Hola!!') && P2('atienen sabado ?', 'atienden sábado'));
  OK('11 no parecido: «atienden el sábado?» ≠ «atienden el domingo?», «sí» ≠ «no»', !P2('atienden el sábado?', 'atienden el domingo?') && !P2('sí', 'no'));
  s.ctx.Utilities.sleep = sleepOrig;
}

OK('sin salir a la red: todo fue a los simulados', wa.every(e => /^https:\/\/graph\.facebook\.com\//.test(e.url)) && ia.every(e => /^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(e.url)));
console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
