
/* =====================================================================
   CHATBOT DE WHATSAPP · lo que ve y decide el panel (16/12/2026)
   Quién recibe qué recordatorio hoy (citas de mañana, controles que tocan,
   cumpleaños), la configuración del bot (hoja «_Bot») y la bandeja de
   mensajes (hoja «_WhatsApp»). Acá NO se manda nada: el que manda es el
   proyecto aparte del bot (chatbot/bot.gs), que trae este mismo código y
   le suma el envío. Así el Apps Script del panel no pide permisos nuevos.
   ===================================================================== */
var BOT_HOJA_CFG = '_Bot', BOT_HOJA_WA = '_WhatsApp';
var BOT_COLS_WA = ['Fecha y hora', 'Clave', 'Tipo', 'Paciente', 'Celular', 'Modo', 'Estado', 'Plantilla', 'Variables', 'ID mensaje', 'Respuesta', 'Respuesta el', 'Detalle'];
var BOT_DEF = { modo: 'apagado', numeroPrueba: '', numeroClinica: '', hora: 9, tope: 60, idioma: 'es',
  tipos: { cita: true, control: true, cumple: true },
  reglas: { limpieza: true, blanqueamiento: true, orto: false },
  blanqMeses: 12, ventanaDias: 30,
  plantillas: { cita: 'recordatorio_cita', control: 'control_pendiente', cumple: 'feliz_cumple', propuesta: 'propuesta_control', limpieza: 'invitacion_limpieza' },
  /* limpieza (21/12/2026, dueño: «dar fecha y hora es muy invasivo, que él elija»): la invitación le recuerda qué se hizo y hace
     cuánto, para qué sirve la limpieza, y le pregunta si quiere agendar; si toca «Sí», el bot le muestra los horarios libres y él
     elige. Va de vos, igual que las respuestas que siguen. Blanqueamiento sigue con el turno propuesto (propuesta_control). */
  /* blanqueamiento (y limpieza, si se vacía plantillas.limpieza): el bot propone un día y una hora libres de la agenda (recepción agenda con un toque).
     Días: 1 lunes … 6 sábado (domingo nunca); el sábado solo hasta «sabadoHasta» */
  propuesta: { activa: true, feriados: true, cerrados: [], dias: [1, 2, 3, 4, 5, 6], horas: ['09:00', '10:00', '11:00', '15:00', '16:00', '17:00'], sabadoHasta: '12:00', desdeDias: 2, hastaDias: 10 },
  /* lo que el bot necesita de los Ajustes del panel (el proyecto del bot no los tiene): lo copia el panel al abrir el chatbot */
  panel: { clinica: '', ctrlLimpiezaMeses: 0, ctrlOrtoDias: 0, minCita: 30 }, ultimoCambio: '' };
/* el domingo el bot no le escribe a nadie: la cita del lunes se avisa el sábado (con la fecha exacta) */
var BOT_SIN_ENVIO = [0];
/* estados de la bandeja que cuentan como «ya se le mandó» (no se repite nunca): «enviando» queda si el envío salió
   pero no se pudo anotar la respuesta de Meta, y «fallo» es un número que Meta rechazó */
var BOT_YA_FUE = /^(enviando|enviado|entregado|leido|respondido|fallo)$/;
var BOT_MODOS = ['apagado', 'simulacion', 'prueba', 'real'];
function botHoy() { return new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().slice(0, 10); }
function botSumaDias(f, n) { var d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function botDias(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
function botFechaTxt(f) { var p = String(f || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
function botDiaTxt(f) { var d = new Date(f + 'T12:00:00Z'); return ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getUTCDay()] + ' ' + botFechaTxt(f).slice(0, 5); }
function botDiaCorto(f) { var d = new Date(f + 'T12:00:00Z'); return ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getUTCDay()] + ' ' + botFechaTxt(f).slice(0, 5); }
function botDow(f) { return new Date(f + 'T12:00:00Z').getUTCDay(); }
function botEnvia(f) { return BOT_SIN_ENVIO.indexOf(botDow(f)) < 0; }
/* el próximo día que el bot manda: las citas hasta ese día se avisan hoy (el sábado, las del domingo y el lunes) */
function botProxEnvio(f) { var d = botSumaDias(f, 1); for (var i = 0; i < 7 && !botEnvia(d); i++) d = botSumaDias(d, 1); return d; }
function botMin(h) { var m = /^(\d{1,2}):(\d{2})/.exec(String(h || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; }
function botHHMM(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
function botTurnoDe(s) { var m = /turno (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(String(s || '')); return m ? { fecha: m[1], hora: m[2] } : null; }
/* el celular como lo pide WhatsApp: 591 + 8 dígitos (6… o 7…), o uno de afuera con su código */
function botTel(c) {
  var d = String(c || '').replace(/\D/g, '');
  if (d.length === 9 && d.charAt(0) === '0') d = d.slice(1);
  if (d.length === 8) d = '591' + d;
  if (/^591[67]\d{7}$/.test(d)) return d;
  if (!/^591/.test(d) && d.length >= 10 && d.length <= 15) return d;
  return '';
}
function botNombrePila(n) { var w = String(n || '').trim().split(/\s+/)[0] || ''; return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''; }
/* los Ajustes del panel que usa el bot: en el panel, los de siempre; en el proyecto del bot, la copia que dejó el panel en «_Bot» */
function botEsProyectoBot() { return typeof waLlamar === 'function'; }
function botPanelCfg(cb) {
  if (botEsProyectoBot()) { var p = (cb || botCfgLeer()).panel || {}; return { clinica: p.clinica || '', ctrlLimpiezaMeses: p.ctrlLimpiezaMeses || 0, ctrlOrtoDias: p.ctrlOrtoDias || 0, minCita: p.minCita || 30 }; }
  var c = leerCfg() || {};
  return { clinica: typeof c.clinica === 'string' ? c.clinica.trim() : '', ctrlLimpiezaMeses: Number(c.ctrlLimpiezaMeses) || 0, ctrlOrtoDias: Number(c.ctrlOrtoDias) || 0, minCita: Math.max(5, Number(c.minCita) || 30) };
}
/* el panel deja su copia al día (se llama con el candado del panel puesto) */
function botSincPanel(cb) {
  if (botEsProyectoBot()) return cb;
  var p = botPanelCfg(cb);
  if (JSON.stringify(p) !== JSON.stringify(cb.panel)) { cb.panel = p; botCfgEscribir(cb); }
  return cb;
}
function botClinica(cb) { var n = botPanelCfg(cb).clinica; return n || (CLINICA_ID === 'cosmetic' ? 'Cosmetic Dental & Face Center' : 'Ezequiel Spadental'); }

/* ---------- configuración del bot (hoja «_Bot»: clave · valor) ---------- */
function botHojaCfg() {
  var ss = getSpreadsheet(), sh = ss.getSheetByName(BOT_HOJA_CFG);
  if (!sh) { sh = ss.insertSheet(BOT_HOJA_CFG); sh.appendRow(['Clave', 'Valor']); sh.setFrozenRows(1); }
  return sh;
}
function botCfgLeer() {
  var c = JSON.parse(JSON.stringify(BOT_DEF)), sh = botHojaCfg(), n = sh.getLastRow();
  if (n >= 2) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (f) {
    var k = String(f[0] || ''); if (!k || !Object.prototype.hasOwnProperty.call(BOT_DEF, k)) return;
    var v = desFormula(f[1]); try { v = JSON.parse(String(v)); } catch (e) { v = desFormula(f[1]); }
    if (typeof BOT_DEF[k] === 'object' && !Array.isArray(BOT_DEF[k])) c[k] = Object.assign({}, BOT_DEF[k], (v && typeof v === 'object') ? v : {});
    else c[k] = v;
  });
  if (BOT_MODOS.indexOf(c.modo) < 0) c.modo = 'apagado';
  c.hora = Math.max(8, Math.min(19, Math.round(Number(c.hora) || 9)));
  c.tope = Math.max(1, Math.min(300, Math.round(Number(c.tope) || 60)));
  c.ventanaDias = Math.max(1, Math.min(90, Math.round(Number(c.ventanaDias) || 30)));
  c.blanqMeses = Math.max(3, Math.min(36, Math.round(Number(c.blanqMeses) || 12)));
  c.propuesta = botPropuestaOk(c.propuesta);
  /* las bajas son filas de la bandeja (solo se agregan, nunca se pisan); los «bloqueos» son celulares que Meta dice
     que no reciben más promociones (error 131050): a esos solo les llegan las citas */
  c.bajas = botBajas('baja'); c.bloqueos = botBajas('bloqueo');
  return c;
}
/* lo que se puede elegir para proponer turnos: nunca domingo, horas «HH:MM» entre 7 y 20, de 1 a 21 días adelante */
function botPropuestaOk(p) {
  var d = BOT_DEF.propuesta; p = (p && typeof p === 'object') ? p : {};
  var dias = (Array.isArray(p.dias) ? p.dias : d.dias).map(Number).filter(function (x) { return x >= 1 && x <= 6; });
  var horas = (Array.isArray(p.horas) ? p.horas : d.horas).map(function (h) { var m = botMin(h); return m !== null && m >= 420 && m <= 1200 ? botHHMM(m) : ''; })
    .filter(function (h, i, a) { return h && a.indexOf(h) === i; }).sort().slice(0, 16);
  var sab = botMin(p.sabadoHasta), desde = Math.max(1, Math.min(7, Math.round(Number(p.desdeDias) || d.desdeDias)));
  var cerr = (Array.isArray(p.cerrados) ? p.cerrados : []).map(String).filter(function (f, i, a) { return /^\d{4}-\d{2}-\d{2}$/.test(f) && a.indexOf(f) === i; }).sort().slice(-60);
  return { activa: p.activa !== false, feriados: p.feriados !== false, cerrados: cerr,
    dias: dias.filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(), horas: horas,
    sabadoHasta: sab === null ? d.sabadoHasta : botHHMM(sab), desdeDias: desde,
    hastaDias: Math.max(desde + 1, Math.min(21, Math.round(Number(p.hastaDias) || d.hastaDias))) };
}
/* ---------- feriados: el bot no propone turnos esos días ----------
   Bolivia: Año Nuevo, Estado Plurinacional (22/1), Carnaval (lunes y martes), Viernes Santo, Trabajo (1/5), Corpus Christi,
   Año Nuevo Andino (21/6), Independencia (6/8), Todos Santos (2/11), Navidad; Santa Cruz: 24/9. Si un feriado de fecha fija cae
   domingo, también se saltea el lunes (por las dudas: un día sin turno propuesto no le hace daño a nadie). Se calculan solos cada año. */
function botPascua(a) {
  var b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3),
    i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4, m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451),
    mes = Math.floor((i + m - 7 * n + 114) / 31), dia = ((i + m - 7 * n + 114) % 31) + 1;
  return a + '-' + ('0' + mes).slice(-2) + '-' + ('0' + dia).slice(-2);
}
function botFeriados(anio) {
  var o = {}, P = botPascua(anio);
  [['01-01', 'Año Nuevo'], ['01-22', 'Estado Plurinacional'], ['05-01', 'Día del Trabajo'], ['06-21', 'Año Nuevo Andino'], ['08-06', 'Independencia'],
   ['09-24', 'Día de Santa Cruz'], ['11-02', 'Todos Santos'], ['12-25', 'Navidad']].forEach(function (x) {
    var f = anio + '-' + x[0]; o[f] = x[1];
    if (botDow(f) === 0) o[botSumaDias(f, 1)] = x[1] + ' (pasa al lunes)';
  });
  o[botSumaDias(P, -48)] = 'Carnaval'; o[botSumaDias(P, -47)] = 'Carnaval'; o[botSumaDias(P, -2)] = 'Viernes Santo'; o[botSumaDias(P, 60)] = 'Corpus Christi';
  return o;
}
/* ¿ese día la clínica no da turnos? feriado (si está prendido) o un día que la dueña cargó como cerrado (vacaciones) */
function botCerrado(f, P) {
  P = P || BOT_DEF.propuesta;
  if ((P.cerrados || []).indexOf(f) >= 0) return 'Cerrado';
  return P.feriados === false ? '' : (botFeriados(+f.slice(0, 4))[f] || '');
}
/* los próximos días sin turnos (para que la dueña vea en Ajustes qué saltea) */
function botProxCerrados(P, hoy, dias) {
  var out = [];
  for (var i = 0; i <= dias; i++) { var f = botSumaDias(hoy, i), n = botCerrado(f, P); if (n) out.push({ fecha: f, nombre: n }); }
  return out;
}
function botCfgEscribir(c) {
  var sh = botHojaCfg(), n = sh.getLastRow();
  if (n >= 2) sh.getRange(2, 1, n - 1, 2).setValues(sh.getRange(2, 1, n - 1, 2).getValues().map(function () { return ['', '']; }));
  var filas = Object.keys(BOT_DEF).map(function (k) { return [k, escFormula(JSON.stringify(c[k] === undefined ? BOT_DEF[k] : c[k]))]; });
  sh.getRange(2, 1, filas.length, 2).setValues(filas);
}
/* lo que la dueña cambia desde Ajustes; las bajas (pacientes que pidieron no recibir) no se pisan desde el panel */
function doBotCfg(nuevo, ses) {
  if (!ses || ses.rol !== 'admin') return { ok: false, error: 'sin_permiso' };
  if (!nuevo || typeof nuevo !== 'object') return { ok: false, error: 'pedido_invalido' };
  var c = botCfgLeer();
  if (nuevo.modo !== undefined) { if (BOT_MODOS.indexOf(nuevo.modo) < 0) return { ok: false, error: 'modo_invalido' }; c.modo = nuevo.modo; }
  if (nuevo.numeroPrueba !== undefined) { var tp = botTel(nuevo.numeroPrueba); if (String(nuevo.numeroPrueba).trim() && !tp) return { ok: false, error: 'numero_invalido' }; c.numeroPrueba = tp; }
  if (nuevo.numeroClinica !== undefined) c.numeroClinica = String(nuevo.numeroClinica || '').replace(/[^\d +]/g, '').slice(0, 20);
  if (nuevo.hora !== undefined) c.hora = nuevo.hora;
  if (nuevo.tope !== undefined) c.tope = nuevo.tope;
  if (nuevo.blanqMeses !== undefined) c.blanqMeses = nuevo.blanqMeses;
  if (nuevo.propuesta && typeof nuevo.propuesta === 'object') {
    var np = Object.assign({}, c.propuesta, nuevo.propuesta);
    if (Array.isArray(nuevo.propuesta.horas) && nuevo.propuesta.horas.some(function (h) { var m = botMin(h); return m === null || m < 420 || m > 1200; })) return { ok: false, error: 'hora_invalida' };
    if (nuevo.propuesta.cerrados !== undefined && (!Array.isArray(nuevo.propuesta.cerrados) || nuevo.propuesta.cerrados.some(function (f) {
      return !/^\d{4}-\d{2}-\d{2}$/.test(f) || botSumaDias(f, 0) !== f; }))) return { ok: false, error: 'fecha_invalida' };
    c.propuesta = botPropuestaOk(np);
    if (c.propuesta.activa && (!c.propuesta.dias.length || !c.propuesta.horas.length)) return { ok: false, error: 'faltan_horarios' };
  }
  ['tipos', 'reglas'].forEach(function (k) { if (nuevo[k] && typeof nuevo[k] === 'object') Object.keys(BOT_DEF[k]).forEach(function (x) { if (nuevo[k][x] !== undefined) c[k][x] = !!nuevo[k][x]; }); });
  if (c.modo === 'prueba' && !c.numeroPrueba) return { ok: false, error: 'falta_numero_prueba' };
  /* el último cambio queda anotado en «_Bot» (la hoja «_WhatsApp» la escribe solo el proyecto del bot) */
  c.ultimoCambio = new Date().toISOString() + ' · ' + (ses.rol === 'admin' ? 'Dueña' : ses.rol) + ' · modo ' + c.modo;
  botCfgEscribir(c); c = botSincPanel(botCfgLeer());
  return { ok: true, bot: botCfgPublica(c) };
}
function botCfgPublica(c) {
  var o = JSON.parse(JSON.stringify(c)); o.nBajas = (c.bajas || []).length; delete o.bajas; delete o.bloqueos;
  o.proxCerrados = botProxCerrados(c.propuesta, botHoy(), 45);
  return o;
}

/* ---------- bandeja de mensajes (hoja «_WhatsApp») ---------- */
function botHojaWa() {
  var ss = getSpreadsheet(), sh = ss.getSheetByName(BOT_HOJA_WA);
  if (!sh) { sh = ss.insertSheet(BOT_HOJA_WA); sh.appendRow(BOT_COLS_WA); sh.setFrozenRows(1); }
  return sh;
}
/* lecturas livianas (la bandeja crece todos los días): solo las columnas que hacen falta */
function botColumnas(c1, c2) {
  var sh = botHojaWa(), n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, c1, n - 1, c2 - c1 + 1).getValues();
}
function botBajas(tipo) { var o = []; botColumnas(3, 5).forEach(function (f) { if (String(f[0]) === (tipo || 'baja') && f[2]) o.push(String(f[2])); }); return o; }
function botFilaWa(fila) {
  var f = filaLeida(botHojaWa().getRange(fila, 1, 1, BOT_COLS_WA.length).getValues()[0]);
  return { fila: fila, ts: String(f[0] || ''), clave: String(f[1] || ''), tipo: String(f[2] || ''), paciente: String(f[3] || ''), tel: String(f[4] || ''),
    modo: String(f[5] || ''), estado: String(f[6] || ''), plantilla: String(f[7] || ''), variables: String(f[8] || ''), wamid: String(f[9] || ''),
    respuesta: String(f[10] || ''), respuestaTs: String(f[11] || ''), detalle: String(f[12] || '') };
}
function botFilasWa() {
  var sh = botHojaWa(), n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, BOT_COLS_WA.length).getValues().map(function (f, i) {
    f = filaLeida(f);
    return { fila: i + 2, ts: String(f[0] || ''), clave: String(f[1] || ''), tipo: String(f[2] || ''), paciente: String(f[3] || ''), tel: String(f[4] || ''),
      modo: String(f[5] || ''), estado: String(f[6] || ''), plantilla: String(f[7] || ''), variables: String(f[8] || ''), wamid: String(f[9] || ''),
      respuesta: String(f[10] || ''), respuestaTs: String(f[11] || ''), detalle: String(f[12] || '') };
  });
}
/* lo que escribe un desconocido nunca entra como fórmula (='…' queda como texto) */
function botFila(c, modo, estado, plantilla, variables, wamid, detalle) {
  return filaSegura([new Date().toISOString(), c.clave || '', c.tipo || '', c.paciente || '', c.tel || '', modo || '', estado || '', plantilla || '',
    variables ? JSON.stringify(variables) : '', wamid || '', '', '', String(detalle || '').slice(0, 500)].map(function (v) { return typeof v === 'string' ? v.replace(/^[+\-@]/, "'$&") : v; }));
}
function botAnotar(c, modo, estado, plantilla, variables, wamid, detalle) { botHojaWa().appendRow(botFila(c, modo, estado, plantilla, variables, wamid, detalle)); }
/* varias filas juntas; devuelve el número de la primera */
function botAnotarVarias(filas) {
  if (!filas.length) return 0;
  var sh = botHojaWa(), ini = sh.getLastRow() + 1;
  sh.getRange(ini, 1, filas.length, BOT_COLS_WA.length).setValues(filas);
  return ini;
}
function botDiaBo(ts) { var d = new Date(ts); return isNaN(d) ? '' : new Date(d.getTime() - 4 * 3600 * 1000).toISOString().slice(0, 10); }

/* lo que pasó por WhatsApp con cada cita, para el panel (se calcula al listar, NO se guarda en la cita:
   así el bot nunca escribe en la hoja de atenciones). Solo cuenta lo de la fecha actual de la cita: si
   recepción la movió, el «confirmó» viejo no vale para la fecha nueva.
   Devuelve además lo que recepción tiene «por responder» (los últimos 10 días, solo lo real). */
var BOT_HOJA_LISTO = '_WhatsAppListo';
function botMarcarLista(regs) {
  var sh = getSpreadsheet().getSheetByName(BOT_HOJA_WA); if (!sh) return [];
  var n = sh.getLastRow(); if (n < 2) return [];
  var desde = Math.max(2, n - 3000), por = {}, filas = [];
  sh.getRange(desde, 1, n - desde + 1, 13).getValues().forEach(function (f) {
    f = filaLeida(f);
    if (String(f[5]) !== 'real') return;
    filas.push(f);
    if (String(f[2]) !== 'cita') return;
    var cl = String(f[1] || ''), o = por[cl] = por[cl] || {};
    var est = String(f[6] || ''), resp = String(f[10] || ''), rts = String(f[11] || '');
    if (/^(enviado|entregado|leido|respondido)$/.test(est) && !o.avisada) o.avisada = String(f[0] || '');
    if (/^Confirmó/.test(resp)) o.conf = rts || String(f[0] || ''); else if (/^Pidió reprogramar/.test(resp)) o.repro = rts || String(f[0] || '');
  });
  regs.forEach(function (r) {
    if (!r || !r.id) return;
    var o = por['cita|' + r.id + '|' + r.fecha] || {};
    /* «contactado» es de recepción y no se toca: el panel muestra aparte «avisada por WhatsApp» */
    r.avisadaWa = o.avisada || ''; r.confirmadaWa = o.conf || ''; r.reprogramarWa = o.repro || '';
  });
  return botPendientes(filas, regs);
}
/* «Por responder»: lo que el paciente pidió y todavía nadie resolvió. Casi todo se da por resuelto solo, mirando
   los datos (le agendaron una cita después del mensaje, recepción marcó «contactado», la cita se movió); lo que no
   (una pregunta, una urgencia, un número que no anda) se cierra con «Listo», que el panel anota en su propia hoja */
function botPendientes(filas, regs) {
  var hoy = botHoy(), lim = botSumaDias(hoy, -10), listo = {}, porId = {}, futura = {}, ocup = botOcupados(regs);
  var shL = getSpreadsheet().getSheetByName(BOT_HOJA_LISTO);
  if (shL && shL.getLastRow() >= 2) shL.getRange(2, 2, shL.getLastRow() - 1, 1).getValues().forEach(function (f) { listo[String(f[0])] = 1; });
  regs.forEach(function (r) {
    if (!r || !r.id) return; porId[r.id] = r;
    if (r.estado === 'Agendada' && (r.fecha || '') >= hoy) { var k = fClavePac(r.paciente); if (!futura[k] || String(r.ts || '') > futura[k]) futura[k] = String(r.ts || ''); }
  });
  var out = [];
  filas.forEach(function (f) {
    var ts = String(f[0] || ''), clave = String(f[1] || ''), tipo = String(f[2] || ''), est = String(f[6] || ''), resp = String(f[10] || ''),
      rts = String(f[11] || '') || ts, det = String(f[12] || ''), k = ts + '|' + clave;
    if (botDiaBo(rts) < lim || listo[k]) return;
    var it = { k: k, paciente: String(f[3] || ''), tel: String(f[4] || ''), ts: rts, texto: resp };
    if (tipo === 'cita') {
      var p = clave.split('|'), r = porId[p[1]];
      it.citaId = p[1]; it.fecha = p[2];
      if (est === 'fallo') { if (!/131026|revisar el número/.test(resp + det)) return; it.tipo = 'numero'; }
      else if (/^Pidió reprogramar/.test(resp)) it.tipo = 'repro';
      else if (/^Quiere hablar con recepción/.test(resp)) it.tipo = 'recep';
      else return;
      /* la cita ya se movió, se canceló, ya pasó o recepción la marcó contactada después del mensaje */
      if (it.tipo !== 'numero' && (!r || r.fecha !== p[2] || r.fecha < hoy || r.estado !== 'Agendada' || (r.contactado && String(r.contactadoTs || '') > rts))) return;
    } else if (tipo === 'control' || tipo === 'respuesta') {
      var q = clave.split('|');
      it.regla = tipo === 'control' ? (q[2] || '') : '';
      if (est === 'fallo') { if (!/131026|revisar el número/.test(resp + det)) return; it.tipo = 'numero'; }
      else if (/^(Aceptó el turno|Eligió el turno)/.test(resp)) { it.tipo = 'turno'; it.turno = botTurnoDe(det); }
      else if (/^(Quiere agendar|Pidió otro horario|Aceptó, pero|Quiere hablar con recepción)/.test(resp)) it.tipo = 'agendar';
      else return;
      /* ya le agendaron una cita después de que contestó */
      if (it.tipo !== 'numero' && futura[fClavePac(it.paciente)] && futura[fClavePac(it.paciente)] > ts) return;
      /* el turno aceptado ya pasó sin agendarse: queda como «quiere agendar»; si otra cita lo ocupó, se avisa */
      if (it.turno && it.turno.fecha < hoy) { it.turno = null; it.tipo = 'agendar'; it.texto = 'Aceptó un turno que ya pasó sin agendarse'; }
      if (it.turno) { var dur = Math.max(5, Number(botPanelCfg().minCita) || 30), mt = botMin(it.turno.hora);
        it.ocupado = (ocup[it.turno.fecha] || []).some(function (x) { return x < mt + dur && x + dur > mt; }); }
    } else if (tipo === 'mensaje') {
      it.tipo = /^🚨/.test(resp) ? 'urgente' : 'mensaje'; it.texto = det;
    } else return;
    out.push(it);
  });
  /* lo urgente primero, después lo más nuevo */
  var orden = { urgente: 0, repro: 1, turno: 2, agendar: 3, recep: 4, mensaje: 5, numero: 6 };
  return out.sort(function (a, b) { return (orden[a.tipo] - orden[b.tipo]) || (a.ts < b.ts ? 1 : -1); }).slice(0, 60);
}
/* «Listo»: recepción ya se ocupó (lo anota el panel en su propia hoja: la bandeja «_WhatsApp» es solo del bot) */
function doBotListo(k, ses) {
  if (!ses || (ses.rol !== 'admin' && ses.rol !== 'equipo')) return { ok: false, error: 'sin_permiso' };
  k = String(k || ''); if (!k || k.length > 300) return { ok: false, error: 'pedido_invalido' };
  var ss = getSpreadsheet(), sh = ss.getSheetByName(BOT_HOJA_LISTO);
  if (!sh) { sh = ss.insertSheet(BOT_HOJA_LISTO); sh.appendRow(['Fecha y hora', 'Clave', 'Quién']); sh.setFrozenRows(1); }
  sh.appendRow(filaSegura([new Date().toISOString(), k, typeof responsableDe === 'function' ? responsableDe(ses) : ses.rol]));
  return { ok: true };
}

/* ---------- quién recibe qué hoy ----------
   Las mismas reglas que Recordatorios del panel. Una sola vez por cita / control / cumpleaños
   (la «clave» queda en la bandeja), un mensaje por paciente por día, y nadie que pidió la baja. */
var BOT_REGLAS = [
  /* limpieza: también cuenta el arreglo de una caries (restauración): a los 6 meses de lo último que se hizo, se lo invita a
     la limpieza. Así el que vino por una caries y nunca se hizo una limpieza también recibe la invitación */
  { id: 'limpieza', rx: /limpieza|profilaxis|detartraje|restauraci[oó]n|carie|resina|obturaci[oó]n/i, label: 'limpieza', meses: function (cfg, cb) { return Number(cfg.ctrlLimpiezaMeses) || 6; } },
  { id: 'blanqueamiento', rx: /blanqueamiento/i, label: 'sesión de blanqueamiento', meses: function (cfg, cb) { return cb.blanqMeses; } },
  { id: 'orto', rx: /ortodoncia|ligas|bracket|arco/i, label: 'sesión de ortodoncia', dias: function (cfg) { return Number(cfg.ctrlOrtoDias) || 30; } }];
var BOT_RX_LIMP = /limpieza|profilaxis|detartraje/i;
/* «6 meses» desde lo último que se hizo (redondeado; nunca menos de 1 mes) */
function botHaceTxt(desde, hoy) { var n = Math.max(1, Math.round(botDias(desde, hoy) / 30.4)); return n === 1 ? '1 mes' : n + ' meses'; }
/* lo que se contestó en el panel al guardar la visita (la misma regla que respVuelta, en pacientes.html):
   «No contactar» = solo recordatorios de sus citas; «Terminó» = queda solo la invitación a la limpieza */
function botVuelta(r) {
  var m = String(r.proxMotivo || '').trim();
  if (r.prox) return 'fecha';
  if (/^Control en \d{1,2} mes(es)?$/.test(m)) return 'control';
  return m === 'Terminó el tratamiento' ? 'fin' : m === 'No contactar' ? 'no' : m === 'Todavía sin fecha' ? 'sin' : '';
}
function botCandidatos(hoy, cb, datos) {
  hoy = hoy || botHoy(); cb = cb || botCfgLeer();
  var L = datos || doList({ rol: 'admin', prof: '' }), cfg = botPanelCfg(cb), regs = L.registros || [], clin = botClinica(cb);
  /* las citas de mañana; el sábado también las del domingo y el lunes (el domingo no se manda) */
  var hasta = botProxEnvio(hoy), bajas = {}, bloq = {}, yaFue = {}, out = [];
  (cb.bajas || []).forEach(function (t) { bajas[String(t)] = 1; });
  (cb.bloqueos || []).forEach(function (t) { bloq[String(t)] = 1; });
  var telHoy = {}, pacHoy = {};   /* ya le llegó un mensaje hoy (de cualquier tipo): uno por paciente por día */
  botFilasWa().forEach(function (f) {
    if (f.modo !== 'real' || !BOT_YA_FUE.test(f.estado)) return;
    yaFue[f.clave] = 1;
    if (botDiaBo(f.ts) === hoy) { telHoy[f.tel] = 1; if (f.paciente) pacHoy[fClavePac(f.paciente)] = 1; }
  });
  /* por paciente: celular más reciente, próxima cita, último servicio de cada control */
  var pac = {};
  regs.forEach(function (r) {
    var k = fClavePac(r.paciente); if (!k) return;
    var p = pac[k] = pac[k] || { nombre: String(r.paciente || '').trim(), tel: '', telF: '', prox: '', ult: {}, ultLimp: false, nac: '', hora: '', horaF: '', vq: '', vf: '', vt: '' };
    if (r.celular && (r.fecha || '') >= p.telF) { p.tel = botTel(r.celular) || p.tel; p.telF = r.fecha || ''; }
    if (r.nac) p.nac = r.nac;
    if (r.estado === 'Agendada' && (r.fecha || '') >= hoy && (!p.prox || r.fecha < p.prox)) p.prox = r.fecha;
    if (r.prox && r.prox >= hoy && (!p.prox || r.prox < p.prox)) p.prox = r.prox;
    if (r.estado !== 'Atendido') return;
    var vq = botVuelta(r), vt = (r.fecha || '') + ' ' + (r.hora || '');
    /* «No contactar» queda hasta que lo deshacen en la ficha: otra respuesta no lo borra */
    if (vq && (vq === 'no' ? p.vq !== 'no' || vt >= p.vt : p.vq !== 'no' && vt >= p.vt)) { p.vq = vq; p.vt = vt; p.vf = r.fecha || ''; }
    /* la hora a la que suele venir: se le propone una parecida */
    if (r.hora && (r.fecha || '') >= p.horaF) { p.hora = r.hora; p.horaF = r.fecha || ''; }
    var txt = (r.servicios || []).map(function (s) { return (s && (s.nom || '')) + ' ' + (s && (s.det || '')); }).join(' ');
    BOT_REGLAS.forEach(function (g) {
      if (!g.rx.test(txt)) return;
      var f = r.fecha || '', esLimp = g.id === 'limpieza' && BOT_RX_LIMP.test(txt);
      /* lo último de la limpieza: ¿fue una limpieza o el arreglo de una caries? (el mismo día, gana la limpieza) */
      if (f > (p.ult[g.id] || '')) { p.ult[g.id] = f; if (g.id === 'limpieza') p.ultLimp = esLimp; }
      else if (esLimp && f === p.ult[g.id]) p.ultLimp = true;
    });
  });
  (L.pacientes || []).forEach(function (fp) { var k = fClavePac(fp.nombre); if (k && pac[k] && fp.nac) pac[k].nac = fp.nac; });
  /* a un celular que ya recibió algo hoy solo le puede llegar otra cita (dos familiares con el mismo celular) */
  /* a quien Meta marcó que no recibe promociones (131050) solo le llegan las citas */
  var add = function (c) { if (!c.tel || bajas[c.tel] || yaFue[c.clave] || pacHoy[c.pk] || (telHoy[c.tel] && c.tipo !== 'cita') || (bloq[c.tel] && c.tipo !== 'cita')) return; out.push(c); };
  /* 1 · citas de mañana (el sábado: hasta el lunes). El texto dice el día exacto, nunca «mañana» */
  if (cb.tipos.cita) regs.forEach(function (r) {
    if (r.estado !== 'Agendada' || !(r.fecha > hoy && r.fecha <= hasta) || r.confirmadaWa) return;
    var k = fClavePac(r.paciente), p = pac[k] || {}, tel = botTel(r.celular) || p.tel;
    add({ tipo: 'cita', clave: 'cita|' + r.id + '|' + r.fecha, paciente: String(r.paciente || '').trim(), pk: k, tel: tel, citaId: r.id,
      vars: [botNombrePila(r.paciente), clin, botDiaTxt(r.fecha), r.hora ? r.hora + ' h' : 'a confirmar'],
      botones: ['CONF|' + r.id, 'REPRO|' + r.id, 'RECEP|cita|' + r.id], prioridad: 1 });
  });
  /* 2 · controles que tocan (de la ventana de días para acá; lo muy viejo de los cuadernos no se manda) */
  if (cb.tipos.control) Object.keys(pac).forEach(function (k) {
    var p = pac[k]; if (p.prox || p.vq === 'no') return;
    BOT_REGLAS.forEach(function (g) {
      if (!cb.reglas[g.id]) return;
      var desde = p.ult[g.id]; if (!desde) return;
      if (p.vq === 'fin' && g.id !== 'limpieza' && desde <= p.vf) return;
      var dias = g.dias ? g.dias(cfg) : Math.round(g.meses(cfg, cb) * 30.4), toca = botSumaDias(desde, dias), atraso = botDias(toca, hoy);
      if (atraso < 0 || atraso > cb.ventanaDias) return;
      var c = { tipo: 'control', clave: 'control|' + k + '|' + g.id + '|' + desde, paciente: p.nombre, pk: k, tel: p.tel, regla: g.id, horaPref: p.hora, desde: desde,
        vars: [botNombrePila(p.nombre), clin, g.label], botones: ['AGENDA|' + k + '|' + g.id, 'NO|' + k + '|' + g.id], prioridad: 2 };
      /* limpieza: «Hace 6 meses te hiciste tu limpieza / tu curación en …» y «Sí, quiero agendar» le muestra los horarios libres */
      if (g.id === 'limpieza' && cb.plantillas.limpieza) {
        c.plantilla = 'limpieza';
        c.vars = [botNombrePila(p.nombre), botHaceTxt(desde, hoy), p.ultLimp ? 'tu limpieza' : 'tu curación', clin];
        c.botones = ['ELEGIR|' + k + '|' + g.id, 'NO|' + k + '|' + g.id];
      }
      add(c);
    });
  });
  /* 3 · cumpleaños de hoy; el lunes, también los del domingo (el saludo no dice «hoy») */
  var diasCumple = [hoy]; for (var dc = botSumaDias(hoy, -1), ic = 0; ic < 6 && !botEnvia(dc); ic++, dc = botSumaDias(dc, -1)) diasCumple.push(dc);
  if (cb.tipos.cumple) Object.keys(pac).forEach(function (k) {
    var p = pac[k]; if (p.vq === 'no' || !p.nac || !/^\d{4}-\d{2}-\d{2}$/.test(p.nac)) return;
    diasCumple.forEach(function (dia) {
      var md = p.nac.slice(5), y = +dia.slice(0, 4);
      /* al del 29 de febrero se lo saluda el 28 en los años que no son bisiestos (como el panel) */
      if (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) md = '02-28';
      if (md !== dia.slice(5)) return;
      add({ tipo: 'cumple', clave: 'cumple|' + k + '|' + dia.slice(0, 4), paciente: p.nombre, pk: k, tel: p.tel, vars: [botNombrePila(p.nombre), clin], botones: [], prioridad: 3 });
    });
  });
  /* un mensaje por paciente por día: el más importante. Por celular también, salvo citas de dos personas distintas */
  out.sort(function (a, b) { return a.prioridad - b.prioridad || String(a.paciente).localeCompare(String(b.paciente)); });
  var vistoP = {}, vistoT = {};
  return out.filter(function (c) {
    if (vistoP[c.pk] || (vistoT[c.tel] && c.tipo !== 'cita')) return false;
    vistoP[c.pk] = 1; vistoT[c.tel] = 1; return true; });
}
/* ---------- proponer día y hora (limpieza y blanqueamiento) ----------
   Lo ocupado: toda cita o atención con hora de ese día (de cualquier doctora: así no se propone nada dudoso), las
   próximas citas anotadas en una atención, y los turnos que el bot ya ofreció y siguen en pie. Recepción agenda
   con un toque y es la que confirma: el bot nunca escribe en la hoja de atenciones. */
function botOcupados(regs) {
  var o = {}, pon = function (f, h) { var m = botMin(h); if (f && m !== null) (o[f] = o[f] || []).push(m); };
  (regs || []).forEach(function (r) {
    if (!r) return;
    if (!/^(Canceló|Reprogramó|Cancelada|Reprogramada|Anticipo)$/.test(r.estado || '')) pon(r.fecha, r.hora);
    if (r.prox && r.proxHora) pon(r.prox, r.proxHora);
  });
  return o;
}
/* los turnos que el bot ofreció (en este modo) y siguen en pie: sin contestar hace menos de 3 días, o aceptados */
function botTurnosTomados(hoy, modo, salvoFila, filas) {
  var t = {}, lim = botSumaDias(hoy, -3);
  (filas || botFilasWa()).forEach(function (f) {
    if (f.modo !== modo || f.tipo !== 'control' || f.fila === salvoFila || /^(error|omitido|fallo)$/.test(f.estado)) return;
    var tu = botTurnoDe(f.detalle); if (!tu || tu.fecha < hoy) return;
    var acepto = /^(Aceptó el turno|Eligió el turno)/.test(f.respuesta);
    if (!acepto && (f.respuesta || botDiaBo(f.ts) < lim)) return;
    t[tu.fecha + ' ' + tu.hora] = 1;
  });
  return t;
}
function botHuecos(hoy, cb, regs, tomados) {
  var P = cb.propuesta || BOT_DEF.propuesta, dur = Math.max(5, Number(botPanelCfg(cb).minCita) || 30), oc = botOcupados(regs), out = [];
  var sab = botMin(P.sabadoHasta);
  for (var i = P.desdeDias; i <= P.hastaDias; i++) {
    var f = botSumaDias(hoy, i), dw = botDow(f);
    if (P.dias.indexOf(dw) < 0 || !botEnvia(f) || botCerrado(f, P)) continue;
    P.horas.forEach(function (h) {
      var m = botMin(h); if (m === null || (dw === 6 && sab !== null && m >= sab)) return;
      if ((oc[f] || []).some(function (x) { return x < m + dur && x + dur > m; })) return;
      if (tomados && tomados[f + ' ' + botHHMM(m)]) return;
      out.push({ fecha: f, hora: botHHMM(m) });
    });
  }
  return out;
}
/* ¿sigue libre? (cuando el paciente contesta, horas o días después): que no haya pasado, que no sea domingo, que
   nadie lo haya ocupado en la agenda y que el bot no se lo haya ofrecido a otro que lo aceptó */
function botTurnoLibre(tu, hoy, cb, regs, salvoFila, modo) {
  if (!tu || tu.fecha <= hoy || !botEnvia(tu.fecha) || botCerrado(tu.fecha, cb.propuesta)) return false;
  var dur = Math.max(5, Number(botPanelCfg(cb).minCita) || 30), m = botMin(tu.hora), oc = botOcupados(regs)[tu.fecha] || [];
  return m !== null && !oc.some(function (x) { return x < m + dur && x + dur > m; }) && !botTurnosTomados(hoy, modo, salvoFila)[tu.fecha + ' ' + tu.hora];
}
/* uno distinto para cada paciente: el día más cercano a una hora parecida a la que suele venir; si no, el primero libre */
function botElegirTurno(libres, pref) {
  if (!libres.length) return null;
  var pm = botMin(pref), i = -1;
  if (pm !== null) for (var j = 0; j < libres.length; j++) if (Math.abs(botMin(libres[j].hora) - pm) <= 60) { i = j; break; }
  return libres.splice(i < 0 ? 0 : i, 1)[0];
}
/* a los controles que salen HOY (ya pasado el tope) les pone el turno; sin turno libre, va el aviso de siempre */
function botAsignarTurnos(lote, hoy, cb, regs, filas) {
  var P = cb.propuesta || BOT_DEF.propuesta;
  if (!P.activa || !cb.plantillas.propuesta) return lote;
  var ctl = lote.filter(function (c) { return c.tipo === 'control' && !c.plantilla && (c.regla === 'limpieza' || c.regla === 'blanqueamiento'); });
  if (!ctl.length) return lote;
  var libres = botHuecos(hoy, cb, regs, botTurnosTomados(hoy, cb.modo, 0, filas));
  ctl.forEach(function (c) {
    var t = botElegirTurno(libres, c.horaPref); if (!t) return;
    c.turno = t; c.plantilla = 'propuesta';
    c.vars = c.vars.slice(0, 3).concat([botDiaTxt(t.fecha), t.hora + ' h']);
    c.botones = ['SI|' + c.pk + '|' + c.regla, 'OTRO|' + c.pk + '|' + c.regla, 'NO|' + c.pk + '|' + c.regla];
  });
  return lote;
}
/* para el panel: la configuración, lo que mandaría hoy y lo último de la bandeja */
function doBotVer(ses) {
  if (!ses || (ses.rol !== 'admin' && ses.rol !== 'equipo')) return { ok: false, error: 'sin_permiso' };
  var cb = botSincPanel(botCfgLeer()), hoy = botHoy(), L = doList({ rol: 'admin', prof: '' }), cands = botCandidatos(hoy, cb, L);
  var filas = botFilasWa();
  botAsignarTurnos(cands.slice(0, cb.tope), hoy, cb, L.registros, filas);
  return { ok: true, bot: botCfgPublica(cb), hoy: hoy, version: BOT_V_PANEL, domingo: !botEnvia(hoy),
    candidatos: cands.slice(0, 300).map(function (c) { return { tipo: c.tipo, paciente: c.paciente, tel: c.tel, vars: c.vars, regla: c.regla || '', clave: c.clave, turno: c.turno || null }; }),
    bandeja: filas.filter(function (f) { return f.tipo !== 'ajuste'; }).slice(-200).reverse() };
}
var BOT_V_PANEL = '2026-12-21-bot';
/* ===== fin CHATBOT · lo que ve el panel ===== */
