
/* =====================================================================
   CHATBOT DE WHATSAPP · el que manda (proyecto de Apps Script APARTE)
   Este archivo se pega DESPUÉS del código del panel en un proyecto nuevo
   («Bot WhatsApp · Spadental» / «· Cosmetic»); ver chatbot/README.md.
   Usa la misma planilla (propiedad SHEET_ID) y las mismas reglas que el
   panel (botCandidatos), y agrega:
     · el envío por la API oficial de WhatsApp (Meta), con plantillas aprobadas
     · el disparo diario (instalarBot crea el activador)
     · las respuestas de los pacientes (llegan por el relé de chatbot/worker.js)
   Claves en «Propiedades de la secuencia de comandos», nunca en el código:
     WA_TOKEN (token permanente de Meta), WA_PHONE_ID (identificador del
     número), WA_RELAY_SECRET (el mismo secreto que tiene el relé), SHEET_ID,
     y WA_PRINCIPAL = si en UNA sola clínica si las dos comparten el número
     (esa contesta los mensajes sueltos que no son respuesta a un recordatorio).
   Modos (Ajustes del panel): apagado · simulacion (anota, no manda) ·
   prueba (manda todo a TU número) · real (manda a los pacientes).
   ===================================================================== */
var BOT_V = '2026-12-19-bot';
var WA_API = 'https://graph.facebook.com/v21.0/';
var BOT_TOPE_PRUEBA = 5;          // en modo prueba, como mucho 5 mensajes por corrida (a tu número)
var BOT_HORAS = [8, 20];          // nunca manda fuera de 8:00–20:00 de Bolivia

function botProp(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
/* WA_PRINCIPAL vale «si», «sí», «Si», «SI» (con o sin espacios) */
function botPrincipal() { return /^s[ií]$/i.test(String(botProp('WA_PRINCIPAL')).trim()); }
function botHoraBolivia() { return new Date(Date.now() - 4 * 60 * 60 * 1000).getUTCHours(); }

/* ---------- el envío (lo único que habla con Meta) ---------- */
function waLlamar(cuerpo) {
  var token = botProp('WA_TOKEN'), phone = botProp('WA_PHONE_ID');
  if (!token || !phone) return { ok: false, error: 'faltan WA_TOKEN o WA_PHONE_ID en las propiedades del proyecto' };
  var r = UrlFetchApp.fetch(WA_API + phone + '/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(cuerpo) });
  var code = r.getResponseCode(), j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) { j = {}; }
  if (code >= 200 && code < 300 && j.messages && j.messages[0]) return { ok: true, id: j.messages[0].id };
  var ec = j.error && j.error.code ? String(j.error.code) : '';
  return { ok: false, code: ec, error: 'HTTP ' + code + (ec ? ' (' + ec + ')' : '') + ' ' + ((j.error && j.error.message) || '').toString().slice(0, 200) };
}
/* los errores de Meta que NO se reintentan (https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes):
   131026 el número no tiene WhatsApp / no se pudo entregar (recepción revisa el número) ·
   131050 el paciente dejó de recibir promociones de la clínica (desde ahí solo le llegan las citas) ·
   131049 / 131066 Meta frenó una promoción para cuidar al usuario */
var BOT_ERR_FINAL = { '131026': 'no tiene WhatsApp o no se pudo entregar · revisar el número', '131050': 'dejó de recibir promociones de la clínica',
  '131049': 'Meta frenó la promoción (no se reintenta)', '131066': 'Meta frenó la promoción (no se reintenta)' };
function botErrTxt(code, txt) { return 'falló' + (code ? ' (' + code + ')' : '') + ': ' + (BOT_ERR_FINAL[code] || txt || ''); }
/* mensajes con botones o lista: solo mientras el paciente está conversando (le escribió hace menos de 24 h) */
function waBotones(tel, texto, bts) {
  return waLlamar({ messaging_product: 'whatsapp', to: tel, type: 'interactive', interactive: { type: 'button', body: { text: String(texto).slice(0, 1000) },
    action: { buttons: bts.slice(0, 3).map(function (b) { return { type: 'reply', reply: { id: String(b.id).slice(0, 256), title: String(b.title).slice(0, 20) } }; }) } } });
}
function waLista(tel, texto, boton, filas) {
  return waLlamar({ messaging_product: 'whatsapp', to: tel, type: 'interactive', interactive: { type: 'list', body: { text: String(texto).slice(0, 1000) },
    action: { button: String(boton).slice(0, 20), sections: [{ title: 'Horarios libres', rows: filas.slice(0, 10).map(function (f) { return { id: String(f.id).slice(0, 200), title: String(f.title).slice(0, 24) }; }) }] } } });
}
function waPlantilla(tel, nombre, idioma, vars, botones) {
  var comps = [{ type: 'body', parameters: (vars || []).map(function (t) { return { type: 'text', text: String(t == null || t === '' ? '-' : t).slice(0, 200) }; }) }];
  (botones || []).forEach(function (p, i) { comps.push({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload: String(p).slice(0, 128) }] }); });
  return waLlamar({ messaging_product: 'whatsapp', to: tel, type: 'template', template: { name: nombre, language: { code: idioma || 'es' }, components: comps } });
}
function waTexto(tel, texto) { return waLlamar({ messaging_product: 'whatsapp', to: tel, type: 'text', text: { body: String(texto).slice(0, 1000) } }); }

/* ---------- la corrida (cada hora) ----------
   1) Con el candado: calcula quién recibe qué y ANOTA cada envío como «enviando» antes de llamar a Meta.
   2) Sin el candado (así las respuestas de los pacientes no esperan): manda uno por uno y corrige su fila.
   Si algo se corta después de que Meta lo aceptó, la fila queda «enviando» y ese aviso no se repite nunca. */
var BOT_MAX_MS = 270000;   // Apps Script corta a los 6 minutos: a los 4,5 se deja el resto para la hora siguiente
function botCorrer(opts) {
  opts = opts || {};
  var t0 = Date.now(), cb = botCfgLeer(), hoy = botHoy(), res = { modo: cb.modo, hoy: hoy, candidatos: 0, enviados: 0, simulados: 0, errores: 0, omitidos: 0 };
  if (cb.modo === 'apagado') { res.nota = 'apagado'; return res; }
  var h = botHoraBolivia();
  if (!opts.forzar && (h < BOT_HORAS[0] || h >= BOT_HORAS[1])) { res.nota = 'fuera de horario'; return res; }
  if (!opts.forzar && !botEnvia(hoy)) { res.nota = 'domingo: no manda (las citas del lunes salieron el sábado)'; return res; }
  var lock = LockService.getScriptLock(); try { lock.waitLock(25000); } catch (e) { res.nota = 'ocupado'; return res; }
  var lote = [], ini = 0;
  try {
    var L = doList({ rol: 'admin', prof: '' }), filasWa = botFilasWa();
    var cands = botCandidatos(hoy, cb, L); res.candidatos = cands.length;
    /* lo que ya se intentó HOY en este modo no se repite hasta mañana (lo «omitido» por falta de tiempo sí), y el tope es por día */
    var yaHoy = {}, n = 0;
    filasWa.forEach(function (f) {
      if (f.modo !== cb.modo || f.estado === 'omitido' || botDiaBo(f.ts) !== hoy || !/^(cita|control|cumple)$/.test(f.tipo)) return;
      if (!yaHoy[f.clave]) { yaHoy[f.clave] = 1; n++; }
    });
    var tope = cb.modo === 'prueba' ? Math.min(cb.tope, BOT_TOPE_PRUEBA) : cb.tope;
    cands.forEach(function (c) {
      if (yaHoy[c.clave]) return;
      if (n >= tope) { res.omitidos++; return; }
      n++; lote.push(c);
    });
    /* limpieza y blanqueamiento: un día y una hora libres para cada uno (el turno queda anotado en su fila) */
    botAsignarTurnos(lote, hoy, cb, L.registros, filasWa);
    var tu = function (c) { return c.turno ? 'turno ' + c.turno.fecha + ' ' + c.turno.hora + ' · ' : ''; };
    if (cb.modo === 'simulacion') {
      botAnotarVarias(lote.map(function (c) { return botFila(c, 'simulacion', 'simulado', cb.plantillas[c.plantilla || c.tipo], c.vars, '', tu(c) + 'no se mandó: modo simulación'); }));
      res.simulados = lote.length; return res;
    }
    ini = botAnotarVarias(lote.map(function (c) { return botFila(c, cb.modo, 'enviando', cb.plantillas[c.plantilla || c.tipo], c.vars, '', tu(c) + (cb.modo === 'prueba' ? 'a tu número de prueba' : '')); }));
  } finally { lock.releaseLock(); }
  var sh = botHojaWa();
  lote.forEach(function (c, i) {
    var fila = ini + i, plantilla = cb.plantillas[c.plantilla || c.tipo];
    if (Date.now() - t0 > BOT_MAX_MS || botHoraBolivia() >= BOT_HORAS[1]) {
      sh.getRange(fila, 7, 1, 1).setValues([['omitido']]); sh.getRange(fila, 13, 1, 1).setValues([['sin tiempo: sale en la hora siguiente']]); res.omitidos++; return;
    }
    var destino = cb.modo === 'prueba' ? cb.numeroPrueba : c.tel;
    if (!destino) { sh.getRange(fila, 7, 1, 1).setValues([['error']]); sh.getRange(fila, 13, 1, 1).setValues([['sin número de prueba']]); res.errores++; return; }
    /* cada botón lleva la clínica (un mismo número puede servir a las dos) y, en prueba, la marca PRUEBA:
       tocar «Confirmo» en tu teléfono no confirma la cita real */
    var bots = (c.botones || []).map(function (p) { return (cb.modo === 'prueba' ? 'PRUEBA:' : '') + CLINICA_ID + ':' + p; });
    var r; try { r = waPlantilla(destino, plantilla, cb.idioma, c.vars, bots); } catch (e) { r = { ok: false, error: 'sin respuesta de Meta: ' + String(e).slice(0, 150), dudoso: true }; }
    if (r.ok) {
      sh.getRange(fila, 7, 1, 1).setValues([[cb.modo === 'prueba' ? 'prueba' : 'enviado']]); sh.getRange(fila, 10, 1, 1).setValues([[r.id]]);
      res.enviados++;
    } else if (r.dudoso) {
      /* no se sabe si llegó: queda «enviando» (no se repite) con el motivo a la vista */
      sh.getRange(fila, 13, 1, 1).setValues([[botTexto(tu(c) + r.error)]]); res.errores++;
    } else if (BOT_ERR_FINAL[r.code]) {
      /* no se reintenta: queda «no llegó» con el motivo */
      sh.getRange(fila, 7, 1, 1).setValues([['fallo']]); sh.getRange(fila, 11, 1, 1).setValues([[botTexto(botErrTxt(r.code))]]); res.errores++;
      if (r.code === '131050' && cb.modo === 'real') botAnotar({ clave: 'bloqueo|' + c.tel, tipo: 'bloqueo', paciente: c.paciente, tel: c.tel }, cb.modo, 'bloqueo', '', '', '', 'Meta: ' + BOT_ERR_FINAL[r.code]);
    } else { sh.getRange(fila, 7, 1, 1).setValues([['error']]); sh.getRange(fila, 13, 1, 1).setValues([[botTexto(String(tu(c) + r.error).slice(0, 500))]]); res.errores++; }
    Utilities.sleep(150);
  });
  return res;
}
/* el activador llama a esta cada hora; manda desde la hora elegida en Ajustes (así, cambiar la hora no pide reinstalar,
   y una cita para mañana que se agenda a la tarde también recibe su aviso) */
function botTexto(v) { v = String(v == null ? '' : v); return /^[=+\-@]/.test(v) ? "'" + v : v; }
function botDiario() { var cb = botCfgLeer(); if (botHoraBolivia() < cb.hora) return { nota: 'todavía no: manda desde las ' + cb.hora }; return botCorrer({}); }

/* una cita, leída de la hoja sin escribir nada (el bot NUNCA escribe en la hoja de atenciones) */
function botLeerCita(id) {
  var sh = getSheet(), n = sh.getLastRow(); if (n < 2 || !id) return null;
  var ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return registroDeFila(sh.getRange(i + 2, 1, 1, COLS.length).getValues()[0]);
  return null;
}

/* ---------- las respuestas de los pacientes (vienen del relé) ---------- */
function botBandejaPorWamid(wamid) {
  if (!wamid) return null;
  var w = botColumnas(10, 10);
  for (var i = w.length - 1; i >= 0; i--) if (String(w[i][0]) === String(wamid)) return botFilaWa(i + 2);
  return null;
}
function botBandejaPorClave(prefijo, modo) {
  var c = botColumnas(2, 7);   // clave … modo, estado
  for (var i = c.length - 1; i >= 0; i--) {
    var cl = String(c[i][0] || ''), mo = String(c[i][4] || ''), es = String(c[i][5] || '');
    if (cl.indexOf(prefijo) === 0 && mo === modo && (BOT_YA_FUE.test(es) || es === 'prueba')) return botFilaWa(i + 2);
  }
  return null;
}
function botResponderFila(fila, respuesta, estado) {
  var sh = botHojaWa();
  if (estado) sh.getRange(fila, 7, 1, 1).setValues([[estado]]);
  if (respuesta !== null && respuesta !== undefined) sh.getRange(fila, 11, 1, 2).setValues([[respuesta, new Date().toISOString()]]);
}
var BOT_ESTADOS_META = { sent: 'enviado', delivered: 'entregado', read: 'leido', failed: 'fallo' };
/* la baja: el mensaje entero tiene que pedirla («BAJA», «quiero darme de baja», «no me escriban más»…); «estoy de baja» o
   «tengo la presión baja» no lo son */
var BOT_RX_BAJA = /^\s*(?:hola[\s,.!]*)?(?:(?:yo\s+)?(?:quiero|quisiera|deseo)\s+|por\s+favor[\s,]*)?(?:darme\s+de\s+baja|dar\s+de\s+baja|baja|stop|desuscribirme|desuscribir|no\s+(?:me\s+)?(?:escriban|manden|envien|envíen|molesten)(?:\s+m[aá]s)?)(?:[\s,]*(?:por\s+favor|gracias))*\s*[.!]*\s*$/i;
/* lo que escriben en vez de tocar un botón */
var BOT_RX_URG = /(^|[^a-záéíóúñ])(dolor|duele|duelen|doli[oóe]|sangr\w*|hinchad\w*|inflamad\w*|urgen\w*|emergencia|fiebre|infecci\w*|absceso|pus)([^a-záéíóúñ]|$)|se me (rompi|cay|sali|quebr|parti)/i;
var BOT_RX_CONF = /(^|[^a-záéíóúñ])(confirm[oa]|confirmad[oa]s?|confirmamos|asistir[eé]|asistiremos|ah[ií] (estar[eé]|estaremos|voy a estar|vamos a estar|nos vemos)|all[ií] (estar[eé]|estaremos)|s[ií][,!.]* (voy|vamos|asisto|ir[eé]|estar[eé]|estaremos|confirmo)|nos vemos)([^a-záéíóúñ]|$)/i;
var BOT_RX_REPRO = /(^|[^a-záéíóúñ])(no (puedo|podr[eé]|voy a poder|podemos|podremos|llego|alcanzo|voy|vamos|asistir[eé])|reprogram\w*|cambiar (la |mi )?(cita|hora|fecha|d[ií]a)|otro (d[ií]a|horario)|otra (hora|fecha)|cancel\w*|posterg\w*|suspend\w*)([^a-záéíóúñ]|$)/i;
var BOT_RX_CORTO = /^\s*(s[ií]+|ok+|okey|okay|oki|dale|listo|bueno|ya|perfecto|gracias|muchas gracias|de acuerdo|est[aá] bien|me sirve|👍+|🙏+|👌+)[\s!.,:)👍🙏👌😊🙂]*(gracias)?[\s!.,👍🙏😊🙂]*$/i;
var BOT_RX_TODOS = /(^|[^a-záéíóúñ])(los dos|las dos|ambos|ambas|todos|todas)([^a-záéíóúñ]|$)/i;
function botVigentes(tel, prueba, hoy) {
  var lim = botSumaDias(hoy, -3), por = {};
  botFilasWa().forEach(function (f) {
    if (!/^(cita|control)$/.test(f.tipo) || botDiaBo(f.ts) < lim) return;
    if (prueba ? (f.modo !== 'prueba' || f.estado !== 'prueba') : (f.modo !== 'real' || f.tel !== tel || !/^(enviado|entregado|leido)$/.test(f.estado))) return;
    if (f.tipo === 'cita' && (f.clave.split('|')[2] || '') <= hoy) return;
    por[f.clave] = f;
  });
  return Object.keys(por).map(function (k) { return por[k]; });
}
/* el texto que contestó el paciente (sin tocar botón) también queda en la bandeja, al lado de lo que se le mandó */
/* «mensaje» = queda para recepción (Por responder); «texto» = el bot lo entendió y lo resolvió (confirmó, preguntó…) */
function botAnotarMensaje(ctx, texto, marca, paciente, entendido) {
  botAnotar({ clave: 'msj|' + ctx.m.id, tipo: entendido ? 'texto' : 'mensaje', paciente: paciente || '', tel: ctx.tel }, ctx.cb.modo, 'recibido', '', '', ctx.m.id, String(texto).slice(0, 400));
  if (marca) botResponderFila(botHojaWa().getLastRow(), marca, null);
}
/* lo que el bot le contestó (texto libre): tipo «salida», estado «bot» o «error». Sin el id de Meta a propósito: así los
   avisos de entregado/leído no la tocan, y no cuenta como «el mensaje del día» del paciente (botCandidatos) */
function botAnotarSalida(cb, tel, paciente, texto, r) {
  r = r || {};
  botAnotar({ clave: 'sal|' + tel, tipo: 'salida', paciente: paciente || '', tel: tel || '' }, cb.modo, r.ok ? 'bot' : 'error', '', '', '',
    botTexto((r.ok ? '' : 'no salió (' + String(r.error || '').slice(0, 120) + '): ') + String(texto || '')).slice(0, 500));
}
function botEntrante(meta) {
  var cb = botCfgLeer(), hechos = [], clin = botClinica(cb), hoy = botHoy();
  var num = function (pre) { return cb.numeroClinica ? (pre || ' desde el ') + cb.numeroClinica : ''; };
  var cache = CacheService.getScriptCache();
  ((meta && meta.entry) || []).forEach(function (en) { ((en && en.changes) || []).forEach(function (ch) {
    var v = (ch && ch.value) || {};
    /* entregado / leído / falló (con el código de Meta) */
    (v.statuses || []).forEach(function (s) {
      var f = botBandejaPorWamid(s.id); if (!f) return;
      var est = BOT_ESTADOS_META[s.status]; if (!est || f.estado === 'respondido' || f.estado === 'prueba') return;
      var orden = ['enviando', 'enviado', 'entregado', 'leido'];
      if (est !== 'fallo' && orden.indexOf(est) <= orden.indexOf(f.estado)) return;   // un aviso atrasado no hace retroceder
      var er = (s.errors && s.errors[0]) || {}, code = er.code ? String(er.code) : '';
      botResponderFila(f.fila, est === 'fallo' ? botTexto(botErrTxt(code, er.title || er.message || '')) : null, est);
      if (est === 'fallo' && code === '131050' && f.modo === 'real' && f.tel && cb.bloqueos.indexOf(f.tel) < 0)
        botAnotar({ clave: 'bloqueo|' + f.tel, tipo: 'bloqueo', paciente: f.paciente, tel: f.tel }, f.modo, 'bloqueo', '', '', '', 'Meta: ' + BOT_ERR_FINAL[code]);
      hechos.push('estado ' + s.status + (code ? ' ' + code : ''));
    });
    (v.messages || []).forEach(function (m) {
      /* Meta a veces manda el mismo aviso dos veces */
      if (m.id) { if (cache.get('wa:' + m.id)) return; cache.put('wa:' + m.id, '1', 21600); }
      var tel = botTel(m.from), payload = '', texto = '';
      if (m.type === 'button' && m.button) payload = m.button.payload || m.button.text || '';
      else if (m.type === 'interactive' && m.interactive) payload = ((m.interactive.button_reply || {}).id) || ((m.interactive.list_reply || {}).id) || '';
      else if (m.type === 'text' && m.text) texto = String(m.text.body || '');
      var orig = m.context && m.context.id ? botBandejaPorWamid(m.context.id) : null;
      /* una pregunta o una lista que mandó el bot apunta al recordatorio original */
      if (orig && /^(preg|lista)\|\d+/.test(orig.clave)) orig = botFilaWa(+orig.clave.split('|')[1]);
      var esPrueba = /^PRUEBA:/.test(payload); payload = String(payload).replace(/^PRUEBA:/, '');
      var mc = /^([a-z]+):(.*)$/.exec(payload); if (mc) { if (mc[1] !== CLINICA_ID) return; payload = mc[2]; }
      var principal = botPrincipal();
      /* un texto que cita una respuesta del bot es un mensaje nuevo (no la respuesta a un recordatorio) */
      if (orig && orig.tipo === 'salida') orig = null;
      /* se le contesta solo si el bot está encendido, o en prueba y es TU número (o tocaste un botón de prueba):
         en prueba nadie más recibe nada (apagado y simulación no mandan nada). Cada respuesta queda en la bandeja */
      var habla = cb.modo === 'real' || (cb.modo === 'prueba' && ((tel && tel === cb.numeroPrueba) || esPrueba));
      var pacMsg = orig ? orig.paciente : '';
      var contestar = function (to, texto) { if (!habla) return; var r; try { r = waTexto(to, texto); } catch (e) { r = { ok: false, error: String(e).slice(0, 150) }; } botAnotarSalida(cb, tel, pacMsg, texto, r); };
      /* BAJA: la anotan las dos clínicas (aunque compartan el número); contesta una sola */
      if (!payload && texto.length <= 80 && BOT_RX_BAJA.test(texto)) {
        if (tel && cb.bajas.indexOf(tel) < 0) botAnotar({ clave: 'baja|' + tel, tipo: 'baja', paciente: orig ? orig.paciente : '', tel: tel }, cb.modo, 'baja', '', '', m.id, texto.slice(0, 200));
        if (orig || principal) contestar(m.from, 'Listo, no le enviaremos más recordatorios automáticos.' + num(' Para cualquier consulta escríbanos al ') + (cb.numeroClinica ? '.' : ''));
        hechos.push('baja'); return;
      }
      var ctx = { m: m, tel: tel, orig: orig, esPrueba: esPrueba, cb: cb, hoy: hoy, clin: clin, habla: habla, contestar: contestar, num: num, hechos: hechos };
      ctx.contestar = function (to, texto) { if (!pacMsg && ctx.orig) pacMsg = ctx.orig.paciente; contestar(to, texto); };
      if (payload) { botAccion(String(payload).split('|'), ctx); return; }
      /* texto escrito: ¿contesta a un recordatorio? (el citado, o los que se le mandaron a ese celular estos días) */
      var prueba = cb.modo === 'prueba' && tel && tel === cb.numeroPrueba;
      var vig = orig ? (/^(cita|control)$/.test(orig.tipo) ? [orig] : []) : botVigentes(tel, prueba, hoy);
      if (!orig && !vig.length && !principal) return;
      ctx.esPrueba = prueba || (orig && orig.modo === 'prueba');
      var pacTxt = orig ? orig.paciente : (vig.length === 1 ? vig[0].paciente : vig.map(function (f) { return f.paciente; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(' / '));
      pacMsg = pacTxt;
      if (BOT_RX_URG.test(texto)) {
        botAnotarMensaje(ctx, texto, '🚨 Urgente', pacTxt);
        contestar(m.from, 'Ya le avisamos a recepción 🙏' + (cb.numeroClinica ? ' Si tiene dolor fuerte o sangrado, llámenos ahora al ' + cb.numeroClinica + '.' : ' Si tiene dolor fuerte o sangrado, llame a la clínica ahora.'));
        hechos.push('urgente'); return;
      }
      var conf = BOT_RX_CONF.test(texto) && !BOT_RX_REPRO.test(texto), repro = BOT_RX_REPRO.test(texto) && !BOT_RX_CONF.test(texto), corto = BOT_RX_CORTO.test(texto);
      var citas = vig.filter(function (f) { return f.tipo === 'cita'; }), ctls = vig.filter(function (f) { return f.tipo === 'control'; });
      var idDe = function (f) { return f.clave.split('|')[1]; };
      if (citas.length && (conf || repro)) {
        if (citas.length === 1 || (conf && BOT_RX_TODOS.test(texto))) {
          botAnotarMensaje(ctx, texto, '', pacTxt, true);
          ctx.escrito = true; ctx.orig = citas.length === 1 ? citas[0] : null;
          botAccion([conf ? 'CONF' : 'REPRO', citas.map(idDe).join('+')], ctx); return;
        }
      }
      /* «sí», «ok», «gracias», o no se sabe de cuál cita habla: se le pregunta UNA vez con botones */
      var yaPreg = botColumnas(1, 5).some(function (f) { return String(f[2]) === 'pregunta' && String(f[4]) === tel && botDiaBo(String(f[0])) === hoy; });
      if (!yaPreg && (conf || corto || repro) && (citas.length || ctls.length)) {
        var pre = (ctx.esPrueba ? 'PRUEBA:' : '') + CLINICA_ID + ':', bts = [], txt = '', ref = citas[0] || ctls[0];
        if (citas.length === 1 || (citas.length && !repro)) {
          var c0 = botVarsDe(citas[0]);
          if (citas.length === 1) {
            txt = '¿Nos confirma su cita del ' + c0[2] + (c0[3] && c0[3] !== 'a confirmar' ? ' a las ' + c0[3] : '') + '? Toque un botón 👇';
            bts = [{ id: pre + 'CONF|' + idDe(citas[0]), title: 'Confirmo' }, { id: pre + 'REPRO|' + idDe(citas[0]), title: 'Reprogramar' }, { id: pre + 'RECEP|cita|' + idDe(citas[0]), title: 'Recepción' }];
          } else {
            txt = 'Tenemos ' + citas.length + ' citas para este número. ¿Cuál confirma? 👇';
            bts = citas.slice(0, 2).map(function (f) { return { id: pre + 'CONF|' + idDe(f), title: 'Confirmo ' + botNombrePila(f.paciente) }; });
            bts.push({ id: pre + 'CONF|' + citas.map(idDe).join('+'), title: 'Confirmo todas' });
          }
        } else if (ctls.length) {
          var f0 = ctls[ctls.length - 1], q = f0.clave.split('|'), t0 = botTurnoDe(f0.detalle);
          ref = f0;
          if (t0) { txt = '¿Le reservamos el ' + botDiaTxt(t0.fecha) + ' a las ' + t0.hora + ' h? 👇'; bts = [{ id: pre + 'SI|' + q[1] + '|' + q[2], title: 'Sí, me sirve' }, { id: pre + 'OTRO|' + q[1] + '|' + q[2], title: 'Otro horario' }, { id: pre + 'NO|' + q[1] + '|' + q[2], title: 'Ahora no' }]; }
          else { txt = '¿Quiere que le reservemos un horario? 👇'; bts = [{ id: pre + 'AGENDA|' + q[1] + '|' + q[2], title: 'Quiero agendar' }, { id: pre + 'NO|' + q[1] + '|' + q[2], title: 'Ahora no' }]; }
          if (repro && t0) { botAnotarMensaje(ctx, texto, '', pacTxt, true); ctx.orig = f0; botAccion(['OTRO', q[1], q[2]], ctx); return; }
        }
        if (bts.length) {
          botAnotarMensaje(ctx, texto, '', pacTxt, true);
          var rb = habla ? waBotones(m.from, txt, bts) : { ok: false, error: 'modo ' + cb.modo };
          botAnotar({ clave: 'preg|' + ref.fila, tipo: 'pregunta', paciente: ref.paciente, tel: tel }, cb.modo, rb.ok ? 'enviado' : 'error', '', '', rb.id || '', txt);
          hechos.push('pregunta'); return;
        }
      }
      /* cualquier otra cosa: queda anotada para recepción y se le dice adónde escribir (este número es solo de recordatorios) */
      botAnotarMensaje(ctx, texto || m.type || '', '', pacTxt);
      var ya = botColumnas(1, 5).filter(function (f) { return String(f[2]) === 'mensaje' && String(f[4]) === tel && botDiaBo(String(f[0])) === hoy; }).length;
      if (ya <= 1) contestar(m.from, 'Gracias por escribirnos 🙌 Este número es solo para recordatorios.' + (cb.numeroClinica ? ' Para consultas o turnos escríbanos al ' + cb.numeroClinica + '.' : ' Recepción le va a responder por el WhatsApp de la clínica.'));
      hechos.push('mensaje');
    });
  }); });
  return hechos;
}
function botVarsDe(f) { try { return JSON.parse(f.variables || '[]'); } catch (e) { return []; } }
/* lo que hace cada botón (o un texto que se entendió) */
function botAccion(partes, ctx) {
  var acc = partes[0], cb = ctx.cb, hoy = ctx.hoy, m = ctx.m, orig = ctx.orig, modo = ctx.esPrueba ? 'prueba' : 'real', num = ctx.num, contestar = ctx.contestar;
  var nom = orig ? botNombrePila(orig.paciente) : '', escr = ctx.escrito ? ' (escribió)' : '';
  if ((acc === 'CONF' || acc === 'REPRO') && partes[1]) {
    var ids = String(partes[1]).split('+').slice(0, 5), ok = 0, cambio = 0;
    ids.forEach(function (id) {
      /* la fila del recordatorio que contestó: la citada, o la última de esa cita */
      var fila = (orig && orig.clave.indexOf('cita|' + id + '|') === 0) ? orig : botBandejaPorClave('cita|' + id + '|', modo);
      var cita = ctx.esPrueba ? null : botLeerCita(id);
      var vigente = ctx.esPrueba || (cita && cita.estado === 'Agendada' && (cita.fecha || '') >= hoy && fila && fila.clave === 'cita|' + cita.id + '|' + cita.fecha);
      if (!nom && cita) nom = botNombrePila(cita.paciente);
      if (!nom && fila) nom = botNombrePila(fila.paciente);
      if (!vigente) { if (fila) botResponderFila(fila.fila, 'Tocó «' + (acc === 'CONF' ? 'Confirmo' : 'Reprogramar') + '» pero la cita ya había cambiado', 'respondido'); cambio++; return; }
      if (fila) botResponderFila(fila.fila, acc === 'CONF' ? 'Confirmó ✅' + escr : 'Pidió reprogramar ↺' + escr, 'respondido');
      ok++;
    });
    var varias = ids.length > 1 ? '' : (nom ? ' ' + nom : '');
    if (!ok) { contestar(m.from, 'Gracias' + varias + '. Esa cita ya cambió: recepción le escribe' + num() + ' para confirmarle el día y la hora. 🦷'); ctx.hechos.push('cita cambiada'); }
    else if (acc === 'CONF') { contestar(m.from, '¡Gracias' + varias + '! ' + (ok > 1 ? 'Las citas quedan confirmadas' : 'Su cita queda confirmada') + '. Le esperamos en ' + ctx.clin + ' 🦷'); ctx.hechos.push('confirmó'); }
    else { contestar(m.from, 'Gracias por avisarnos. Su cita se mantiene hasta que recepción le confirme otro horario; le escribimos' + num() + '. 🦷'); ctx.hechos.push('reprogramar'); }
    return;
  }
  /* los controles: la fila del recordatorio (la citada o la última de ese paciente y esa regla) */
  var filaCtl = function () {
    var pref = 'control|' + partes[1] + '|' + partes[2] + '|';
    return (orig && orig.clave.indexOf(pref) === 0) ? orig : botBandejaPorClave(pref, modo);
  };
  var regla = (BOT_REGLAS.filter(function (g) { return g.id === partes[2]; })[0] || {}).label || 'cita';
  if (acc === 'SI' || acc === 'TURNO') {
    var fc = filaCtl(); if (!nom && fc) nom = botNombrePila(fc.paciente);
    var tu = acc === 'TURNO' ? { fecha: String(partes[3] || ''), hora: String(partes[4] || '') } : botTurnoDe(fc && fc.detalle);
    if (!fc || !tu || !/^\d{4}-\d{2}-\d{2}$/.test(tu.fecha) || !/^\d{2}:\d{2}$/.test(tu.hora)) { botAccion(['AGENDA', partes[1], partes[2]], ctx); return; }
    var L = doList({ rol: 'admin', prof: '' });
    if (botTurnoLibre(tu, hoy, cb, L.registros, fc.fila, modo)) {
      if (acc === 'TURNO') botHojaWa().getRange(fc.fila, 13, 1, 1).setValues([[botTexto(('turno ' + tu.fecha + ' ' + tu.hora + ' · ' + String(fc.detalle || '').replace(/^turno \S+ \S+ · ?/, '')).slice(0, 500))]]);
      botResponderFila(fc.fila, (acc === 'SI' ? 'Aceptó el turno ' : 'Eligió el turno ') + botDiaTxt(tu.fecha) + ' · ' + tu.hora + ' 📅' + escr, 'respondido');
      contestar(m.from, '¡Gracias' + (nom ? ' ' + nom : '') + '! Anotamos el ' + botDiaTxt(tu.fecha) + ' a las ' + tu.hora + ' h para su ' + regla + '. Recepción le confirma la cita en breve 🦷');
      ctx.hechos.push('turno');
    } else {
      var paso = tu.fecha <= hoy;
      botResponderFila(fc.fila, paso ? 'Aceptó, pero ese turno ya pasó' : 'Aceptó, pero el turno ya se ocupó', 'respondido');
      botMandarLista(fc, partes, ctx, (paso ? 'Ese horario ya pasó 😕' : 'Ese horario se acaba de ocupar 😕') + ' ¿Cuál de estos le queda bien?');
      ctx.hechos.push('turno ocupado');
    }
    return;
  }
  if (acc === 'OTRO') {
    var fo = filaCtl(); if (fo) botResponderFila(fo.fila, 'Pidió otro horario' + escr, 'respondido');
    botMandarLista(fo, partes, ctx, 'Claro 🙌 Estos horarios están libres. ¿Cuál le queda bien?');
    ctx.hechos.push('otro horario'); return;
  }
  if (acc === 'AGENDA') {
    var fa = filaCtl() || orig;
    if (fa) botResponderFila(fa.fila, 'Quiere agendar 📅', 'respondido'); else botAnotar({ clave: 'resp|' + m.id, tipo: 'respuesta', paciente: '', tel: ctx.tel }, cb.modo, 'respondido', '', '', m.id, 'Quiere agendar');
    contestar(m.from, '¡Perfecto! Recepción le escribe' + num() + ' para coordinar el día y la hora. 🦷');
    ctx.hechos.push('agendar'); return;
  }
  if (acc === 'RECEP') {
    var fr = partes[1] === 'cita' ? ((orig && orig.clave.indexOf('cita|' + partes[2] + '|') === 0) ? orig : botBandejaPorClave('cita|' + partes[2] + '|', modo))
      : (partes.length >= 3 ? (function () { var pr = 'control|' + partes[2] + '|' + partes[3] + '|'; return (orig && orig.clave.indexOf(pr) === 0) ? orig : botBandejaPorClave(pr, modo); })() : orig);
    if (fr) botResponderFila(fr.fila, 'Quiere hablar con recepción 💬', 'respondido');
    else botAnotar({ clave: 'resp|' + m.id, tipo: 'respuesta', paciente: '', tel: ctx.tel }, cb.modo, 'respondido', '', '', m.id, 'Quiere hablar con recepción');
    contestar(m.from, 'Con gusto 🙌 Recepción le escribe' + num() + ' en cuanto pueda.' + (partes[1] === 'cita' ? ' Su cita sigue en pie mientras tanto.' : ''));
    ctx.hechos.push('recepción'); return;
  }
  if (acc === 'NO') {
    var fn = partes.length >= 3 ? filaCtl() : orig; if (fn) botResponderFila(fn.fila, 'Ahora no', 'respondido');
    contestar(m.from, 'Entendido 🙌 Cuando quiera agendar, escríbanos' + num(' al ') + '.');
    ctx.hechos.push('ahora no'); return;
  }
  botAnotar({ clave: 'msj|' + m.id, tipo: 'mensaje', paciente: orig ? orig.paciente : '', tel: ctx.tel }, cb.modo, 'recibido', '', '', m.id, String(partes.join('|')).slice(0, 400));
  ctx.hechos.push('mensaje');
}
/* «Otro horario»: una lista con los próximos turnos libres (y «que me escriba recepción») */
function botMandarLista(fila, partes, ctx, texto) {
  var cb = ctx.cb, modo = ctx.esPrueba ? 'prueba' : 'real', pre = (ctx.esPrueba ? 'PRUEBA:' : '') + CLINICA_ID + ':';
  var L = doList({ rol: 'admin', prof: '' }), libres = botHuecos(ctx.hoy, cb, L.registros, botTurnosTomados(ctx.hoy, modo, fila ? fila.fila : 0)).slice(0, 8);
  var filas = libres.map(function (t) { return { id: pre + 'TURNO|' + partes[1] + '|' + partes[2] + '|' + t.fecha + '|' + t.hora, title: botDiaCorto(t.fecha) + ' · ' + t.hora }; });
  filas.push({ id: pre + 'RECEP|control|' + partes[1] + '|' + partes[2], title: 'Que me escriba recepción' });
  if (!libres.length) texto = 'Esta semana no nos quedan horarios libres para proponerle 😕';
  var r = ctx.habla ? waLista(ctx.m.from, texto, 'Ver horarios', filas) : { ok: false, error: 'modo ' + cb.modo };
  botAnotar({ clave: 'lista|' + (fila ? fila.fila : 0), tipo: 'lista', paciente: fila ? fila.paciente : '', tel: ctx.tel }, cb.modo, r.ok ? 'enviado' : 'error', '', '', r.id || '', libres.map(function (t) { return t.fecha + ' ' + t.hora; }).join(', '));
}

/* ---------- la puerta del proyecto del bot ----------
   Este proyecto NO atiende al panel: solo al relé (respuestas de WhatsApp) y al «info». */
var BOT_DOPOST_PANEL = doPost;
doPost = function (e) {
  var b = {}; try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { b = {}; }
  if (b.action === 'info') return json({ ok: true, bot: BOT_V, version: VERSION_SCRIPT });
  if (b.action !== 'waEntrante') return json({ ok: false, error: 'solo_bot' });
  var sec = botProp('WA_RELAY_SECRET');
  if (!sec || b.secreto !== sec) return json({ ok: false, error: 'secreto' });
  var lock = LockService.getScriptLock(); try { lock.waitLock(25000); } catch (x) { return json({ ok: false, error: 'ocupado' }); }
  try { return json({ ok: true, hechos: botEntrante(b.meta || {}) }); }
  catch (err) { return json({ ok: false, error: String(err) }); }
  finally { lock.releaseLock(); }
};
doGet = function () { return json({ ok: true, bot: BOT_V }); };

/* ---------- lo que se ejecuta a mano desde el editor (botón ▶) ---------- */
/* 1 · una vez: autoriza los permisos y crea el activador (cada hora; manda desde la hora de Ajustes) */
function instalarBot() {
  /* sin la zona horaria de Bolivia, las fechas de la planilla se leen corridas un día */
  if (Session.getScriptTimeZone() !== 'America/La_Paz') { Logger.log('⚠ Falta el manifiesto: Configuración del proyecto › mostrar «appsscript.json» y pegá chatbot/dist/appsscript.json (zona America/La_Paz). No se instaló nada.'); return; }
  /* sin SHEET_ID el panel crearía una planilla nueva y vacía: no se toca nada hasta que esté */
  if (!SHEET_ID && !botProp('SHEET_ID')) { Logger.log('⚠ Falta la propiedad SHEET_ID (el ID de la planilla «Pacientes» de la clínica): Configuración del proyecto › Propiedades de la secuencia de comandos. No se instaló nada.'); return; }
  var cb = botCfgLeer();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'botDiario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('botDiario').timeBased().everyHours(1).create();
  Logger.log('Bot instalado: revisa cada hora y manda desde las ' + cb.hora + ':00 hasta las 20:00 (Bolivia). Modo actual: ' + cb.modo);
  Logger.log('Planilla: ' + getSpreadsheet().getName() + ' · token ' + (botProp('WA_TOKEN') ? 'OK' : 'FALTA') + ' · número ' + (botProp('WA_PHONE_ID') ? 'OK' : 'FALTA') + ' · secreto del relé ' + (botProp('WA_RELAY_SECRET') ? 'OK' : 'FALTA') +
    ' · WA_PRINCIPAL ' + (botPrincipal() ? 'si (contesta los mensajes sueltos)' : (botProp('WA_PRINCIPAL') ? '«' + botProp('WA_PRINCIPAL') + '» no se entiende: poné si' : 'no (solo contesta respuestas a recordatorios)')));
}
/* 2 · cuando quieras: manda UN recordatorio de cita de ejemplo a tu número de prueba */
function probarBot() {
  var cb = botCfgLeer(); if (!cb.numeroPrueba) { Logger.log('Poné tu número en Ajustes › Chatbot › Número de prueba'); return; }
  var vars = ['Eduardo', botClinica(), botDiaTxt(botSumaDias(botHoy(), 1)), '10:00 h'];
  var r = waPlantilla(cb.numeroPrueba, cb.plantillas.cita, cb.idioma, vars, ['PRUEBA:' + CLINICA_ID + ':CONF|prueba', 'PRUEBA:' + CLINICA_ID + ':REPRO|prueba', 'PRUEBA:' + CLINICA_ID + ':RECEP|cita|prueba']);
  /* queda en la bandeja (pestaña 🤖 Bot del panel), como un recordatorio de prueba */
  botAnotar({ clave: 'cita|prueba|' + botSumaDias(botHoy(), 1), tipo: 'cita', paciente: 'Prueba (probarBot)', tel: cb.numeroPrueba }, 'prueba', r.ok ? 'prueba' : 'error', cb.plantillas.cita, vars, r.ok ? r.id : '', r.ok ? 'a tu número de prueba' : r.error);
  Logger.log(r.ok ? 'Mandado ✅ (' + r.id + ')' : 'No salió: ' + r.error);
}
/* 3 · para mirar sin mandar nada: qué le tocaría a quién hoy */
function verQueMandaria() { botCandidatos(botHoy(), botCfgLeer()).forEach(function (c) { Logger.log(c.tipo + ' · ' + c.paciente + ' · ' + c.tel + ' · ' + c.vars.join(' | ')); }); }
