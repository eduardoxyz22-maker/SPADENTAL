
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
  plantillas: { cita: 'recordatorio_cita', control: 'control_pendiente', cumple: 'feliz_cumple' },
  /* lo que el bot necesita de los Ajustes del panel (el proyecto del bot no los tiene): lo copia el panel al abrir el chatbot */
  panel: { clinica: '', ctrlLimpiezaMeses: 0, ctrlOrtoDias: 0 }, ultimoCambio: '' };
/* estados de la bandeja que cuentan como «ya se le mandó» (no se repite nunca): «enviando» queda si el envío salió
   pero no se pudo anotar la respuesta de Meta, y «fallo» es un número que Meta rechazó */
var BOT_YA_FUE = /^(enviando|enviado|entregado|leido|respondido|fallo)$/;
var BOT_MODOS = ['apagado', 'simulacion', 'prueba', 'real'];
function botHoy() { return new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().slice(0, 10); }
function botSumaDias(f, n) { var d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function botDias(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
function botFechaTxt(f) { var p = String(f || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
function botDiaTxt(f) { var d = new Date(f + 'T12:00:00Z'); return ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getUTCDay()] + ' ' + botFechaTxt(f).slice(0, 5); }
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
  if (botEsProyectoBot()) { var p = (cb || botCfgLeer()).panel || {}; return { clinica: p.clinica || '', ctrlLimpiezaMeses: p.ctrlLimpiezaMeses || 0, ctrlOrtoDias: p.ctrlOrtoDias || 0 }; }
  var c = leerCfg() || {};
  return { clinica: typeof c.clinica === 'string' ? c.clinica.trim() : '', ctrlLimpiezaMeses: Number(c.ctrlLimpiezaMeses) || 0, ctrlOrtoDias: Number(c.ctrlOrtoDias) || 0 };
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
  /* las bajas son filas de la bandeja (solo se agregan, nunca se pisan) */
  c.bajas = botBajas();
  return c;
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
  ['tipos', 'reglas'].forEach(function (k) { if (nuevo[k] && typeof nuevo[k] === 'object') Object.keys(BOT_DEF[k]).forEach(function (x) { if (nuevo[k][x] !== undefined) c[k][x] = !!nuevo[k][x]; }); });
  if (c.modo === 'prueba' && !c.numeroPrueba) return { ok: false, error: 'falta_numero_prueba' };
  /* el último cambio queda anotado en «_Bot» (la hoja «_WhatsApp» la escribe solo el proyecto del bot) */
  c.ultimoCambio = new Date().toISOString() + ' · ' + (ses.rol === 'admin' ? 'Dueña' : ses.rol) + ' · modo ' + c.modo;
  botCfgEscribir(c); c = botSincPanel(botCfgLeer());
  return { ok: true, bot: botCfgPublica(c) };
}
function botCfgPublica(c) { var o = JSON.parse(JSON.stringify(c)); o.nBajas = (c.bajas || []).length; delete o.bajas; return o; }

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
function botBajas() { var o = []; botColumnas(3, 5).forEach(function (f) { if (String(f[0]) === 'baja' && f[2]) o.push(String(f[2])); }); return o; }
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
   recepción la movió, el «confirmó» viejo no vale para la fecha nueva. */
function botMarcarLista(regs) {
  var sh = getSpreadsheet().getSheetByName(BOT_HOJA_WA); if (!sh) return;
  var n = sh.getLastRow(); if (n < 2) return;
  var desde = Math.max(2, n - 3000), por = {};
  sh.getRange(desde, 1, n - desde + 1, 12).getValues().forEach(function (f) {
    f = filaLeida(f);
    if (String(f[5]) !== 'real' || String(f[2]) !== 'cita') return;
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
}

/* ---------- quién recibe qué hoy ----------
   Las mismas reglas que Recordatorios del panel. Una sola vez por cita / control / cumpleaños
   (la «clave» queda en la bandeja), un mensaje por paciente por día, y nadie que pidió la baja. */
var BOT_REGLAS = [
  { id: 'limpieza', rx: /limpieza|profilaxis|detartraje/i, label: 'limpieza', meses: function (cfg, cb) { return Number(cfg.ctrlLimpiezaMeses) || 6; } },
  { id: 'blanqueamiento', rx: /blanqueamiento/i, label: 'sesión de blanqueamiento', meses: function (cfg, cb) { return cb.blanqMeses; } },
  { id: 'orto', rx: /ortodoncia|ligas|bracket|arco/i, label: 'sesión de ortodoncia', dias: function (cfg) { return Number(cfg.ctrlOrtoDias) || 30; } }];
function botCandidatos(hoy, cb, datos) {
  hoy = hoy || botHoy(); cb = cb || botCfgLeer();
  var L = datos || doList({ rol: 'admin', prof: '' }), cfg = botPanelCfg(cb), regs = L.registros || [], clin = botClinica(cb);
  var manana = botSumaDias(hoy, 1), bajas = {}, yaFue = {}, out = [];
  (cb.bajas || []).forEach(function (t) { bajas[String(t)] = 1; });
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
    var p = pac[k] = pac[k] || { nombre: String(r.paciente || '').trim(), tel: '', telF: '', prox: '', ult: {}, nac: '' };
    if (r.celular && (r.fecha || '') >= p.telF) { p.tel = botTel(r.celular) || p.tel; p.telF = r.fecha || ''; }
    if (r.nac) p.nac = r.nac;
    if (r.estado === 'Agendada' && (r.fecha || '') >= hoy && (!p.prox || r.fecha < p.prox)) p.prox = r.fecha;
    if (r.prox && r.prox >= hoy && (!p.prox || r.prox < p.prox)) p.prox = r.prox;
    if (r.estado !== 'Atendido') return;
    var txt = (r.servicios || []).map(function (s) { return (s && (s.nom || '')) + ' ' + (s && (s.det || '')); }).join(' ');
    BOT_REGLAS.forEach(function (g) { if (g.rx.test(txt) && (r.fecha || '') > (p.ult[g.id] || '')) p.ult[g.id] = r.fecha || ''; });
  });
  (L.pacientes || []).forEach(function (fp) { var k = fClavePac(fp.nombre); if (k && pac[k] && fp.nac) pac[k].nac = fp.nac; });
  /* a un celular que ya recibió algo hoy solo le puede llegar otra cita (dos familiares con el mismo celular) */
  var add = function (c) { if (!c.tel || bajas[c.tel] || yaFue[c.clave] || pacHoy[c.pk] || (telHoy[c.tel] && c.tipo !== 'cita')) return; out.push(c); };
  /* 1 · citas de mañana */
  if (cb.tipos.cita) regs.forEach(function (r) {
    if (r.estado !== 'Agendada' || r.fecha !== manana || r.confirmadaWa) return;
    var k = fClavePac(r.paciente), p = pac[k] || {}, tel = botTel(r.celular) || p.tel;
    var doc = String(r.profesional || '').trim(); if (!doc || /por definir/i.test(doc)) doc = 'nuestro equipo';
    add({ tipo: 'cita', clave: 'cita|' + r.id + '|' + r.fecha, paciente: String(r.paciente || '').trim(), pk: k, tel: tel, citaId: r.id,
      vars: [botNombrePila(r.paciente), clin, botDiaTxt(r.fecha), r.hora ? r.hora + ' h' : 'a confirmar', doc],
      botones: ['CONF|' + r.id, 'REPRO|' + r.id], prioridad: 1 });
  });
  /* 2 · controles que tocan (de la ventana de días para acá; lo muy viejo de los cuadernos no se manda) */
  if (cb.tipos.control) Object.keys(pac).forEach(function (k) {
    var p = pac[k]; if (p.prox) return;
    BOT_REGLAS.forEach(function (g) {
      if (!cb.reglas[g.id]) return;
      var desde = p.ult[g.id]; if (!desde) return;
      var dias = g.dias ? g.dias(cfg) : Math.round(g.meses(cfg, cb) * 30.4), toca = botSumaDias(desde, dias), atraso = botDias(toca, hoy);
      if (atraso < 0 || atraso > cb.ventanaDias) return;
      add({ tipo: 'control', clave: 'control|' + k + '|' + g.id + '|' + desde, paciente: p.nombre, pk: k, tel: p.tel, regla: g.id,
        vars: [botNombrePila(p.nombre), clin, g.label, botFechaTxt(desde)], botones: ['AGENDA|' + k + '|' + g.id, 'NO|' + k + '|' + g.id], prioridad: 2 });
    });
  });
  /* 3 · cumpleaños de hoy */
  if (cb.tipos.cumple) Object.keys(pac).forEach(function (k) {
    var p = pac[k]; if (!p.nac || !/^\d{4}-\d{2}-\d{2}$/.test(p.nac)) return;
    var md = p.nac.slice(5), hoyMd = hoy.slice(5), y = +hoy.slice(0, 4);
    /* al del 29 de febrero se lo saluda el 28 en los años que no son bisiestos (como el panel) */
    if (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) md = '02-28';
    if (md !== hoyMd) return;
    add({ tipo: 'cumple', clave: 'cumple|' + k + '|' + hoy.slice(0, 4), paciente: p.nombre, pk: k, tel: p.tel, vars: [botNombrePila(p.nombre), clin], botones: [], prioridad: 3 });
  });
  /* un mensaje por paciente por día: el más importante. Por celular también, salvo citas de dos personas distintas */
  out.sort(function (a, b) { return a.prioridad - b.prioridad || String(a.paciente).localeCompare(String(b.paciente)); });
  var vistoP = {}, vistoT = {};
  return out.filter(function (c) {
    if (vistoP[c.pk] || (vistoT[c.tel] && c.tipo !== 'cita')) return false;
    vistoP[c.pk] = 1; vistoT[c.tel] = 1; return true; });
}
/* para el panel: la configuración, lo que mandaría hoy y lo último de la bandeja */
function doBotVer(ses) {
  if (!ses || (ses.rol !== 'admin' && ses.rol !== 'equipo')) return { ok: false, error: 'sin_permiso' };
  var cb = botSincPanel(botCfgLeer()), hoy = botHoy(), cands = botCandidatos(hoy, cb);
  var filas = botFilasWa().filter(function (f) { return f.tipo !== 'ajuste'; });
  return { ok: true, bot: botCfgPublica(cb), hoy: hoy, version: BOT_V_PANEL,
    candidatos: cands.slice(0, 300).map(function (c) { return { tipo: c.tipo, paciente: c.paciente, tel: c.tel, vars: c.vars, regla: c.regla || '', clave: c.clave }; }),
    bandeja: filas.slice(-200).reverse() };
}
var BOT_V_PANEL = '2026-12-16-bot';
/* ===== fin CHATBOT · lo que ve el panel ===== */
