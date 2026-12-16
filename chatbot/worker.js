/* Relé de WhatsApp → Apps Script (Cloudflare Workers, plan gratis).
   Meta exige una dirección que conteste directo (sin redirecciones) y que verifique su firma; la de Apps Script
   no sirve para eso. Este relé: 1) contesta la verificación de Meta, 2) comprueba la firma de cada aviso con el
   «App secret», 3) se lo pasa al proyecto del bot de cada clínica con el secreto compartido, y 4) le dice «ok» a
   Meta al instante. No guarda nada.
   Variables del Worker (Settings › Variables, como «Secret» las tres primeras):
     VERIFY_TOKEN   la palabra que pongas también en Meta (Webhook › Verify token)
     APP_SECRET     Meta › Configuración de la app › Básica › Clave secreta de la app. Una app por clínica:
                    las dos claves separadas por coma («claveSpa,claveCosmetic»)
     RELAY_SECRET   el mismo valor que WA_RELAY_SECRET en el proyecto del bot
     DESTINOS       {"<phone_number_id>": ["https://script.google.com/macros/s/…/exec", "…"]}
                    (si el número es compartido, las dos direcciones: cada bot toma lo suyo) */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'GET') {
      if (url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === env.VERIFY_TOKEN)
        return new Response(url.searchParams.get('hub.challenge') || '', { status: 200 });
      return new Response('no', { status: 403 });
    }
    if (req.method !== 'POST') return new Response('no', { status: 405 });
    const cuerpo = await req.text();
    const firma = req.headers.get('x-hub-signature-256') || '';
    let vale = false;
    for (const sec of String(env.APP_SECRET || '').split(',').map(x => x.trim()).filter(Boolean)) if (await firmaOk(cuerpo, firma, sec)) { vale = true; break; }
    if (!vale) return new Response('firma', { status: 401 });
    let meta = {};
    try { meta = JSON.parse(cuerpo); } catch (e) { return new Response('ok'); }
    let destinos = {};
    try { destinos = JSON.parse(env.DESTINOS || '{}'); } catch (e) { destinos = {}; }
    const ids = new Set();
    for (const en of meta.entry || []) for (const ch of en.changes || []) { const id = ch && ch.value && ch.value.metadata && ch.value.metadata.phone_number_id; if (id) ids.add(id); }
    const urls = new Set();
    for (const id of ids) for (const u of [].concat(destinos[id] || [])) urls.add(u);
    const envio = JSON.stringify({ action: 'waEntrante', secreto: env.RELAY_SECRET, meta });
    for (const u of urls) ctx.waitUntil(fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: envio, redirect: 'follow' }).catch(() => {}));
    return new Response('ok', { status: 200 });
  }
};
async function firmaOk(cuerpo, firma, secreto) {
  if (!secreto || !/^sha256=[0-9a-f]{64}$/.test(firma)) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(cuerpo)));
  const hex = [...mac].map(b => b.toString(16).padStart(2, '0')).join('');
  const esperado = 'sha256=' + hex;
  if (esperado.length !== firma.length) return false;
  let d = 0; for (let i = 0; i < firma.length; i++) d |= esperado.charCodeAt(i) ^ firma.charCodeAt(i);
  return d === 0;
}
