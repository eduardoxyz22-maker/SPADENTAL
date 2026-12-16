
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
var BOT_V = '2026-12-16-bot';
var WA_API = 'https://graph.facebook.com/v21.0/';
var BOT_TOPE_PRUEBA = 5;          // en modo prueba, como mucho 5 mensajes por corrida (a tu número)
var BOT_HORAS = [8, 20];          // nunca manda fuera de 8:00–20:00 de Bolivia

function botProp(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function botHoraBolivia() { return new Date(Date.now() - 4 * 60 * 60 * 1000).getUTCHours(); }

/* ---------- el envío (lo único que habla con Meta) ---------- */
function waLlamar(cuerpo) {
  var token = botProp('WA_TOKEN'), phone = botProp('WA_PHONE_ID');
  if (!token || !phone) return { ok: false, error: 'faltan WA_TOKEN o WA_PHONE_ID en las propiedades del proyecto' };
  var r = UrlFetchApp.fetch(WA_API + phone + '/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(cuerpo) });
  var code = r.getResponseCode(), j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) { j = {}; }
  if (code >= 200 && code < 300 && j.messages && j.messages[0]) return { ok: true, id: j.messages[0].id };
  return { ok: false, error: 'HTTP ' + code + ' ' + ((j.error && (j.error.message || j.error.code)) || '').toString().slice(0, 200) };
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
  var lock = LockService.getScriptLock(); try { lock.waitLock(25000); } catch (e) { res.nota = 'ocupado'; return res; }
  var lote = [], ini = 0;
  try {
    var cands = botCandidatos(hoy, cb); res.candidatos = cands.length;
    /* lo que ya se intentó HOY en este modo no se repite hasta mañana (lo «omitido» por falta de tiempo sí), y el tope es por día */
    var yaHoy = {}, n = 0;
    botFilasWa().forEach(function (f) {
      if (f.modo !== cb.modo || f.estado === 'omitido' || botDiaBo(f.ts) !== hoy || !/^(cita|control|cumple)$/.test(f.tipo)) return;
      if (!yaHoy[f.clave]) { yaHoy[f.clave] = 1; n++; }
    });
    var tope = cb.modo === 'prueba' ? Math.min(cb.tope, BOT_TOPE_PRUEBA) : cb.tope;
    cands.forEach(function (c) {
      if (yaHoy[c.clave]) return;
      if (n >= tope) { res.omitidos++; return; }
      n++; lote.push(c);
    });
    if (cb.modo === 'simulacion') {
      botAnotarVarias(lote.map(function (c) { return botFila(c, 'simulacion', 'simulado', cb.plantillas[c.tipo], c.vars, '', 'no se mandó: modo simulación'); }));
      res.simulados = lote.length; return res;
    }
    ini = botAnotarVarias(lote.map(function (c) { return botFila(c, cb.modo, 'enviando', cb.plantillas[c.tipo], c.vars, '', cb.modo === 'prueba' ? 'a tu número de prueba' : ''); }));
  } finally { lock.releaseLock(); }
  var sh = botHojaWa();
  lote.forEach(function (c, i) {
    var fila = ini + i, plantilla = cb.plantillas[c.tipo];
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
      sh.getRange(fila, 13, 1, 1).setValues([[botTexto(r.error)]]); res.errores++;
    } else { sh.getRange(fila, 7, 1, 1).setValues([['error']]); sh.getRange(fila, 13, 1, 1).setValues([[botTexto(String(r.error).slice(0, 500))]]); res.errores++; }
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
function botEntrante(meta) {
  var cb = botCfgLeer(), hechos = [], clin = botClinica(cb), hoy = botHoy();
  /* solo se le contesta al paciente si el bot está en prueba o encendido (apagado y simulación no mandan nada) */
  var contestar = function (to, texto) { if (cb.modo === 'prueba' || cb.modo === 'real') waTexto(to, texto); };
  var cache = CacheService.getScriptCache();
  ((meta && meta.entry) || []).forEach(function (en) { ((en && en.changes) || []).forEach(function (ch) {
    var v = (ch && ch.value) || {};
    /* entregado / leído / falló */
    (v.statuses || []).forEach(function (s) {
      var f = botBandejaPorWamid(s.id); if (!f) return;
      var est = BOT_ESTADOS_META[s.status]; if (!est || f.estado === 'respondido' || f.estado === 'prueba') return;
      var orden = ['enviando', 'enviado', 'entregado', 'leido'];
      if (est !== 'fallo' && orden.indexOf(est) <= orden.indexOf(f.estado)) return;   // un aviso atrasado no hace retroceder
      botResponderFila(f.fila, est === 'fallo' ? botTexto('falló: ' + ((s.errors && s.errors[0] && (s.errors[0].title || s.errors[0].code)) || '')) : null, est);
      hechos.push('estado ' + s.status);
    });
    (v.messages || []).forEach(function (m) {
      /* Meta a veces manda el mismo aviso dos veces */
      if (m.id) { if (cache.get('wa:' + m.id)) return; cache.put('wa:' + m.id, '1', 21600); }
      var tel = botTel(m.from), payload = '', texto = '';
      if (m.type === 'button' && m.button) payload = m.button.payload || m.button.text || '';
      else if (m.type === 'interactive' && m.interactive) payload = ((m.interactive.button_reply || {}).id) || '';
      else if (m.type === 'text' && m.text) texto = String(m.text.body || '');
      var orig = m.context && m.context.id ? botBandejaPorWamid(m.context.id) : null;
      var esPrueba = /^PRUEBA:/.test(payload); payload = String(payload).replace(/^PRUEBA:/, '');
      var mc = /^([a-z]+):(.*)$/.exec(payload); if (mc) { if (mc[1] !== CLINICA_ID) return; payload = mc[2]; }
      var principal = botProp('WA_PRINCIPAL') === 'si';
      /* BAJA: la anotan las dos clínicas (aunque compartan el número); contesta una sola */
      if (!payload && texto.length <= 80 && BOT_RX_BAJA.test(texto)) {
        if (tel && cb.bajas.indexOf(tel) < 0) botAnotar({ clave: 'baja|' + tel, tipo: 'baja', paciente: orig ? orig.paciente : '', tel: tel }, cb.modo, 'baja', '', '', m.id, texto.slice(0, 200));
        if (orig || principal) contestar(m.from, 'Listo, no le enviaremos más recordatorios automáticos.' + (cb.numeroClinica ? ' Para cualquier consulta escríbanos al ' + cb.numeroClinica + '.' : ''));
        hechos.push('baja'); return;
      }
      /* sin botón ni respuesta a un mensaje nuestro (texto suelto): lo atiende solo la clínica «principal» del número */
      if (!payload && !orig && !principal) return;
      var partes = String(payload).split('|'), acc = partes[0];
      var nom = orig ? botNombrePila(orig.paciente) : '';
      if ((acc === 'CONF' || acc === 'REPRO') && partes[1]) {
        /* la fila del recordatorio que contestó: la citada, o la última de esa cita */
        var fila = orig || botBandejaPorClave('cita|' + partes[1] + '|', esPrueba ? 'prueba' : 'real');
        var cita = esPrueba ? null : botLeerCita(partes[1]);
        var vigente = esPrueba || (cita && cita.estado === 'Agendada' && (cita.fecha || '') >= hoy && fila && fila.clave === 'cita|' + cita.id + '|' + cita.fecha);
        if (!nom && cita) nom = botNombrePila(cita.paciente);
        if (!vigente) {
          if (fila) botResponderFila(fila.fila, 'Tocó «' + (acc === 'CONF' ? 'Confirmo' : 'Reprogramar') + '» pero la cita ya había cambiado', 'respondido');
          contestar(m.from, 'Gracias' + (nom ? ' ' + nom : '') + '. Esa cita ya cambió: recepción le escribe' + (cb.numeroClinica ? ' desde el ' + cb.numeroClinica : '') + ' para confirmarle el día y la hora. 🦷');
          hechos.push('cita cambiada');
        } else if (acc === 'CONF') {
          if (fila) botResponderFila(fila.fila, 'Confirmó ✅', 'respondido');
          contestar(m.from, '¡Gracias' + (nom ? ' ' + nom : '') + '! Su cita queda confirmada. Lo esperamos en ' + clin + ' 🦷');
          hechos.push('confirmó');
        } else {
          if (fila) botResponderFila(fila.fila, 'Pidió reprogramar ↺', 'respondido');
          contestar(m.from, 'Gracias por avisarnos. En un momento le escribimos' + (cb.numeroClinica ? ' desde el ' + cb.numeroClinica : '') + ' para buscarle otro horario. 🦷');
          hechos.push('reprogramar');
        }
      } else if (acc === 'AGENDA') {
        if (orig) botResponderFila(orig.fila, 'Quiere agendar 📅', 'respondido'); else botAnotar({ clave: 'resp|' + m.id, tipo: 'respuesta', paciente: '', tel: tel }, cb.modo, 'respondido', '', '', m.id, 'Quiere agendar');
        contestar(m.from, '¡Perfecto! Recepción le escribe' + (cb.numeroClinica ? ' desde el ' + cb.numeroClinica : '') + ' para coordinar el día y la hora. 🦷');
        hechos.push('agendar');
      } else if (acc === 'NO') {
        if (orig) botResponderFila(orig.fila, 'Ahora no', 'respondido');
        hechos.push('ahora no');
      } else {
        /* cualquier otra cosa: queda anotada para recepción y se le dice adónde escribir (este número es solo de recordatorios) */
        botAnotar({ clave: 'msj|' + m.id, tipo: 'mensaje', paciente: orig ? orig.paciente : '', tel: tel }, cb.modo, 'recibido', '', '', m.id, (texto || payload || m.type || '').slice(0, 400));
        var ya = botColumnas(1, 5).filter(function (f) { return String(f[2]) === 'mensaje' && String(f[4]) === tel && botDiaBo(String(f[0])) === hoy; }).length;
        if (ya <= 1) contestar(m.from, 'Gracias por escribirnos 🙌 Este número es solo para recordatorios.' + (cb.numeroClinica ? ' Para consultas o turnos escríbanos al ' + cb.numeroClinica + '.' : ' Recepción le va a responder por el WhatsApp de la clínica.'));
        hechos.push('mensaje');
      }
    });
  }); });
  return hechos;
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
  var cb = botCfgLeer();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'botDiario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('botDiario').timeBased().everyHours(1).create();
  Logger.log('Bot instalado: revisa cada hora y manda desde las ' + cb.hora + ':00 hasta las 20:00 (Bolivia). Modo actual: ' + cb.modo);
  Logger.log('Planilla: ' + getSpreadsheet().getName() + ' · token ' + (botProp('WA_TOKEN') ? 'OK' : 'FALTA') + ' · número ' + (botProp('WA_PHONE_ID') ? 'OK' : 'FALTA') + ' · secreto del relé ' + (botProp('WA_RELAY_SECRET') ? 'OK' : 'FALTA'));
}
/* 2 · cuando quieras: manda UN recordatorio de cita de ejemplo a tu número de prueba */
function probarBot() {
  var cb = botCfgLeer(); if (!cb.numeroPrueba) { Logger.log('Poné tu número en Ajustes › Chatbot › Número de prueba'); return; }
  var r = waPlantilla(cb.numeroPrueba, cb.plantillas.cita, cb.idioma, ['Eduardo', botClinica(), botDiaTxt(botSumaDias(botHoy(), 1)), '10:00 h', 'nuestro equipo'], ['PRUEBA:' + CLINICA_ID + ':CONF|prueba', 'PRUEBA:' + CLINICA_ID + ':REPRO|prueba']);
  Logger.log(r.ok ? 'Mandado ✅ (' + r.id + ')' : 'No salió: ' + r.error);
}
/* 3 · para mirar sin mandar nada: qué le tocaría a quién hoy */
function verQueMandaria() { botCandidatos(botHoy(), botCfgLeer()).forEach(function (c) { Logger.log(c.tipo + ' · ' + c.paciente + ' · ' + c.tel + ' · ' + c.vars.join(' | ')); }); }
