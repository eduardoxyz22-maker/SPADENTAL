/* 🖼️ La foto de perfil del WhatsApp (17/12/2026): el bot la sube UNA vez con su propio token.
   Meta y la página SIMULADAS (UrlFetchApp falso: nunca sale nada a la red).
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-bot-foto.js */
const { gsServer } = require('./gsserver.js');
const path = require('path');
const SPA = process.env.PANEL === 'spa';
const BOT = path.join(__dirname, '..', '..', 'chatbot', 'dist', SPA ? 'bot-spa.gs' : 'bot-cos.gs');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(72), x === undefined ? '' : JSON.stringify(x)); };
const llamadas = []; let falla = null;
const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body), getBlob: () => ({ getBytes: () => [1, 2, 3, 4, 5] }) });
const UrlFetchApp = { fetch: (url, o) => {
  o = o || {}; llamadas.push({ url, o });
  const paso = /github\.io/.test(url) ? 'img' : /\/app$/.test(url) ? 'app' : /\/uploads\?/.test(url) ? 'abrir' : /upload:/.test(url) ? 'subir' : /whatsapp_business_profile/.test(url) ? 'poner' : /\/messages$/.test(url) ? 'msj' : 'otro';
  if (falla === paso) return resp(400, { error: { message: 'falla simulada en ' + paso } });
  return resp(200, { img: {}, app: { id: 'APP1' }, abrir: { id: 'upload:XYZ' }, subir: { h: 'HANDLE1' }, poner: { success: true }, msj: { messages: [{ id: 'w1' }] }, otro: {} }[paso]);
} };
const ScriptApp = { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => { const e = { timeBased: () => e, everyDays: () => e, everyHours: () => e, atHour: () => e, inTimezone: () => e, create() {} }; return e; } };
const s = gsServer(BOT, { UrlFetchApp, ScriptApp });
const P = s.ctx.PropertiesService.getScriptProperties();
P.setProperty('WA_TOKEN', 'token-ficticio'); P.setProperty('WA_PHONE_ID', '111');
const info = () => JSON.parse(s.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'info' }) } }).t);
if (!SPA) {
  OK('Cosmetic: no toca la foto (es el logo de la Spa)', s.ctx.botFotoPerfil() === 'ya está' && llamadas.length === 0);
} else {
  OK('info: foto pendiente', info().foto === 'pendiente', info().foto);
  falla = 'poner';
  OK('si Meta no la acepta: error anotado', s.ctx.botFotoPerfil() === 'error' && /poner la foto · HTTP 400 falla simulada/.test(info().foto), info().foto);
  falla = null; llamadas.length = 0;
  OK('2º intento: puesta', s.ctx.botFotoPerfil() === 'puesta', llamadas.map(l => l.url.replace(/.*\//, '')));
  const [img, app, abrir, subir, poner] = llamadas;
  OK('baja la imagen de la página publicada', /eduardoxyz22-maker\.github\.io\/SPADENTAL\/chatbot\/perfil-spa\.png$/.test(img.url));
  OK('averigua la app con el token del bot', /\/app$/.test(app.url) && app.o.headers.Authorization === 'Bearer token-ficticio');
  OK('abre la subida en esa app con el largo justo', /\/APP1\/uploads\?.*file_type=image\/png&file_length=5$/.test(abrir.url) && abrir.o.method === 'post');
  OK('sube los bytes (OAuth + file_offset 0)', /\/upload:XYZ$/.test(subir.url) && subir.o.headers.Authorization === 'OAuth token-ficticio' && subir.o.headers.file_offset === '0' && subir.o.payload.length === 5);
  OK('pone la foto en SU número con el handle', /\/111\/whatsapp_business_profile$/.test(poner.url) && JSON.parse(poner.o.payload).profile_picture_handle === 'HANDLE1');
  OK('info: foto puesta', /^logo-/.test(info().foto), info().foto);
  llamadas.length = 0;
  OK('no la vuelve a subir', s.ctx.botFotoPerfil() === 'ya está' && llamadas.length === 0);
  /* como mucho 3 intentos con cada versión */
  P.deleteProperty('FOTO_PERFIL'); P.setProperty('FOTO_INTENTOS_' + s.ctx.BOT_FOTO_V, '3'); llamadas.length = 0;
  OK('después de 3 intentos no insiste', s.ctx.botFotoPerfil() === 'sin intentos' && llamadas.length === 0);
  /* botDiario la intenta antes de todo, y un error no corta la corrida */
  P.deleteProperty('FOTO_INTENTOS_' + s.ctx.BOT_FOTO_V); falla = 'img';
  let r; try { r = s.ctx.botDiario(); } catch (e) { r = 'EXPLOTÓ ' + e.message; }
  OK('botDiario: intenta la foto y sigue aunque falle', typeof r === 'object' && /bajar la imagen/.test(info().foto), r);
}
const red = llamadas.filter(l => !/^https:\/\//.test(l.url));
OK('nada fuera de lo simulado', red.length === 0);
console.log(fallas ? 'FALLAS: ' + fallas : 'TODO OK');
process.exit(fallas ? 1 : 0);
