/* El relé de WhatsApp (chatbot/worker.js) sin red: verificación de Meta, firma del aviso, a qué bot se lo pasa.
   Uso: node e2e-bot-rele.mjs */
import crypto from 'node:crypto';
import worker from '../../chatbot/worker.js';
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(70), x === undefined ? '' : JSON.stringify(x)); };
const pasados = []; globalThis.fetch = async (u, o) => { pasados.push({ u, o }); if (!/^https:\/\/script\.google\.com\//.test(u)) throw new Error('red no permitida: ' + u); return new Response('ok'); };
const env = { VERIFY_TOKEN: 'palabra-ficticia', APP_SECRET: 'app-secret-ficticio', RELAY_SECRET: 'rele-ficticio',
  DESTINOS: JSON.stringify({ '111': ['https://script.google.com/macros/s/SPA/exec', 'https://script.google.com/macros/s/COS/exec'], '222': 'https://script.google.com/macros/s/SOLO/exec' }) };
const esperas = []; const ctx = { waitUntil: p => esperas.push(p) };
const firma = (b, s) => 'sha256=' + crypto.createHmac('sha256', s || env.APP_SECRET).update(b).digest('hex');
const post = (b, f) => worker.fetch(new Request('https://rele.example/', { method: 'POST', body: b, headers: f === null ? {} : { 'x-hub-signature-256': f || firma(b) } }), env, ctx);
let r = await worker.fetch(new Request('https://rele.example/?hub.mode=subscribe&hub.verify_token=palabra-ficticia&hub.challenge=12345'), env, ctx);
OK('Meta verifica con la palabra correcta: devuelve el challenge', r.status === 200 && (await r.text()) === '12345');
r = await worker.fetch(new Request('https://rele.example/?hub.mode=subscribe&hub.verify_token=otra&hub.challenge=1'), env, ctx);
OK('con otra palabra: 403', r.status === 403);
const aviso = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, messages: [{ from: '59170011111', type: 'button', button: { payload: 'spadental:CONF|c1' } }] } }] }] });
r = await post(aviso, null); OK('sin firma: 401 y no pasa nada', r.status === 401 && pasados.length === 0);
r = await post(aviso, firma(aviso, 'otro-secreto')); OK('firma con otro secreto: 401', r.status === 401 && pasados.length === 0);
r = await post(aviso + ' ', firma(aviso)); OK('cuerpo cambiado después de firmar: 401', r.status === 401 && pasados.length === 0);
r = await post(aviso); await Promise.all(esperas);
OK('aviso bien firmado: «ok» a Meta y se pasa a los DOS bots del número compartido', r.status === 200 && pasados.length === 2 && pasados.map(p => p.u).sort().join() === 'https://script.google.com/macros/s/COS/exec,https://script.google.com/macros/s/SPA/exec');
const b0 = JSON.parse(pasados[0].o.body);
OK('lo que recibe el bot: waEntrante + secreto del relé + el aviso tal cual', b0.action === 'waEntrante' && b0.secreto === 'rele-ficticio' && b0.meta.entry[0].changes[0].value.messages[0].button.payload === 'spadental:CONF|c1' && pasados[0].o.redirect === 'follow');
pasados.length = 0;
const otro = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '999' }, statuses: [] } }] }] });
r = await post(otro); await Promise.all(esperas);
OK('número que no está en DESTINOS: «ok» pero no se pasa a nadie', r.status === 200 && pasados.length === 0);
const solo = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '222' } } }] }] });
r = await post(solo); await Promise.all(esperas);
OK('DESTINOS con una sola dirección (texto) también sirve', pasados.length === 1 && pasados[0].u.endsWith('/SOLO/exec'));
/* una app por clínica: APP_SECRET con las dos claves separadas por coma */
pasados.length = 0; env.APP_SECRET = 'clave-spa-ficticia, clave-cos-ficticia';
const deCos = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '222' } } }] }] });
r = await post(deCos, firma(deCos, 'clave-cos-ficticia')); await Promise.all(esperas);
OK('dos apps: un aviso firmado con la clave de la 2.ª app pasa', r.status === 200 && pasados.length === 1);
r = await post(deCos, firma(deCos, 'clave-spa-ficticia')); await Promise.all(esperas);
OK('dos apps: firmado con la clave de la 1.ª también', r.status === 200 && pasados.length === 2);
r = await post(deCos, firma(deCos, 'clave-spa-ficticia,clave-cos-ficticia')); OK('dos apps: la lista entera como clave no vale', r.status === 401 && pasados.length === 2);
r = await post(deCos, firma(deCos, '')); OK('dos apps: firma con clave vacía no vale', r.status === 401);
env.APP_SECRET = ' , '; r = await post(deCos, firma(deCos, ' ')); OK('APP_SECRET vacío: nada pasa', r.status === 401 && pasados.length === 2);
console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
