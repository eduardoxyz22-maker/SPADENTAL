/* Grabador de los videos de ayuda (videos/tutorial-N.mp4 y cosmetic/videos/tutorial-N.mp4).
   Graba el panel real con datos ficticios y el Apps Script real en memoria (sin red), con un cursor que se mueve,
   un aro en lo que se toca y la leyenda numerada abajo. Portada y cierre van dentro de la misma grabación.
   Uso: node -r ../auditoria/netguard.js video-N.js spa|cos   → deja el MP4 en videos/ (o cosmetic/videos/) */
const { chromium } = require('../auditoria/node_modules/playwright-core');
const { gsServer } = require('../auditoria/gsserver.js');
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..', '..');

async function grabar(n, clinica, guion, opts) {
  opts = opts || {};
  const SPA = clinica !== 'cos';
  const FILE = path.join(RAIZ, SPA ? 'pacientes.html' : 'cosmetic/pacientes.html');
  const GS = path.join(RAIZ, SPA ? 'google-apps-script-pacientes.gs' : 'cosmetic/google-apps-script-pacientes.gs');
  const CID = SPA ? 'spadental' : 'cosmetic';
  const s = gsServer(GS); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('video-duena-1'); v.equipo = s.ctx.shaHex('video-equipo-1');
  v.prof = { 'Dra. Shirley': s.ctx.shaHex('video-doc-1'), 'Dra. Mirna': s.ctx.shaHex('video-doc-2') }; s.ctx.guardarVerif(v);
  const RealDate = Date, AHORA = opts.ahora || '2026-12-15T14:15:00Z';
  s.ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [AHORA])); } static now() { return new RealDate(AHORA).valueOf(); } };
  const cfg = s.ctx.leerCfg ? (s.ctx.leerCfg() || {}) : {};
  if (s.ctx.escribirCfg) s.ctx.escribirCfg(Object.assign(cfg, { prof: ['Dra. Mirna', 'Dra. Shirley', 'Dra. Katherine'] }, opts.cfg || {}));
  const D = { s, CID, SPA, H: b => s.handle(b) };
  if (opts.datos) opts.datos(D);

  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'vid-'));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
  const P = await ctx.newPage(); const t0 = Date.now();
  const errs = []; P.on('pageerror', e => errs.push(e.message)); P.on('dialog', d => d.accept());
  await P.route('**/*', async r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/script\.google(usercontent)?\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
    return r.abort(); });
  await P.clock.install({ time: new Date(AHORA) });
  await P.goto('file://' + FILE); await P.waitForTimeout(900);
  /* la capa del video: cursor, aro, leyenda, portada */
  await P.addStyleTag({ content: `
    #vx-cur{position:fixed;left:640px;top:400px;width:26px;height:26px;z-index:2147483647;pointer-events:none;transition:left .6s cubic-bezier(.3,.7,.3,1),top .6s cubic-bezier(.3,.7,.3,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
    #vx-cur.clic::after{content:'';position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;border:3px solid #B5CC2E;animation:vxp .5s ease-out}
    @keyframes vxp{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
    #vx-aro{position:fixed;z-index:2147483646;pointer-events:none;border:3px solid #B5CC2E;border-radius:12px;box-shadow:0 0 0 4px rgba(181,204,46,.25);transition:all .35s;opacity:0}
    #vx-ley{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483646;pointer-events:none;background:#1E1E1C;color:#fff;border-radius:14px;padding:12px 18px;display:flex;gap:12px;align-items:center;max-width:760px;font:600 17px/1.3 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);opacity:0;transition:opacity .3s}
    #vx-ley b{background:#B5CC2E;color:#1E1E1C;border-radius:9px;min-width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-weight:900;flex:none}
    #vx-ley small{display:block;font-weight:500;font-size:13px;opacity:.75;margin-top:2px}
    #vx-por{position:fixed;inset:0;z-index:2147483645;background:radial-gradient(1200px 700px at 20% 30%,#3a4a1a,#14170e 70%);color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 90px;font-family:system-ui,sans-serif;transition:opacity .5s}
    #vx-por .k{color:#B5CC2E;font-weight:800;letter-spacing:2px;font-size:14px;text-transform:uppercase}
    #vx-por h1{font-size:46px;line-height:1.1;margin:14px 0 10px;max-width:900px}#vx-por p{font-size:20px;opacity:.85;margin:0;max-width:900px}
    #vx-por .ch{display:flex;gap:10px;margin-top:26px;flex-wrap:wrap}#vx-por .ch span{background:rgba(255,255,255,.1);border-radius:10px;padding:8px 14px;font-weight:700;font-size:15px}
    #vx-por .ch span.on{background:#B5CC2E;color:#1E1E1C}
    #vx-por .ok{width:64px;height:64px;border-radius:50%;background:#B5CC2E;color:#1E1E1C;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900}` });
  await P.evaluate(() => { const c = document.createElement('div'); c.id = 'vx-cur';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 9-7 1.6L8.6 20z" fill="#fff" stroke="#1E1E1C" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c); const a = document.createElement('div'); a.id = 'vx-aro'; document.body.appendChild(a);
    const l = document.createElement('div'); l.id = 'vx-ley'; document.body.appendChild(l); });
  const nombreClin = SPA ? 'Ezequiel Spadental' : 'Cosmetic Dental & Face Center';
  const CAPS = ['1 · Una atención', '2 · Un paquete', '3 · Un tratamiento por etapas', '4 · Las sesiones de un paquete', '5 · Corregir un plan'];
  const T = {
    P, D, errs, espera: ms => P.waitForTimeout(ms),
    async portada(titulo, sub, quien) {
      await P.evaluate(([t, sb, q, caps, n, cl]) => { const d = document.createElement('div'); d.id = 'vx-por';
        d.innerHTML = '<div class="k">Panel de ' + cl + ' · ' + q + '</div><h1>' + t + '</h1><p>' + sb + '</p><div class="ch">' + caps.map((c, i) => '<span' + (i + 1 === n ? ' class="on"' : '') + '>' + c + '</span>').join('') + '</div>';
        document.body.appendChild(d); }, [titulo, sub, quien || 'para el equipo', CAPS, n, nombreClin]);
      T.inicio = (Date.now() - t0) / 1000; await P.waitForTimeout(4200);
      await P.evaluate(() => { const d = document.getElementById('vx-por'); d.style.opacity = '0'; setTimeout(() => d.remove(), 600); }); await P.waitForTimeout(700) },
    async cierre(titulo, sub) {
      await T.ley(); await T.sinAro(); await P.evaluate(() => { document.getElementById('vx-cur').style.display = 'none' });
      await P.evaluate(([t, sb]) => { const d = document.createElement('div'); d.id = 'vx-por'; d.style.opacity = '0';
        d.innerHTML = '<div class="ok">✓</div><div class="k" style="margin-top:14px">Listo</div><h1>' + t + '</h1><p>' + sb + '</p>'; document.body.appendChild(d); setTimeout(() => d.style.opacity = '1', 30); }, [titulo, sub]);
      await P.waitForTimeout(4200) },
    async ley(num, txt, sub) {
      await P.evaluate(([n, t, sb]) => { const l = document.getElementById('vx-ley'); if (!t) { l.style.opacity = '0'; return }
        l.innerHTML = (n ? '<b>' + n + '</b>' : '') + '<div>' + t + (sb ? '<small>' + sb + '</small>' : '') + '</div>'; l.style.opacity = '1'; }, [num || '', txt || '', sub || '']) },
    /* espera a que la pantalla deje de moverse (el formulario se desplaza solo entre pasos) */
    async quieto(el) { let a = await el.boundingBox(); for (let i = 0; i < 12; i++) { await P.waitForTimeout(110); const b2 = await el.boundingBox();
      if (a && b2 && Math.abs(a.x - b2.x) < 1 && Math.abs(a.y - b2.y) < 1) return b2; a = b2; } return a },
    async caja(sel) { const el = typeof sel === 'string' ? await P.$(sel) : sel; if (!el) throw new Error('no existe ' + sel);
      const fuera = await el.evaluate(e => { const r = e.getBoundingClientRect(); return r.top < 70 || r.bottom > innerHeight - 110; }).catch(() => false);
      if (fuera) { await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })).catch(() => {}); await P.waitForTimeout(450); }
      return el },
    async aro(sel, pad) { const el = await T.caja(sel), bb = await T.quieto(el); pad = pad == null ? 6 : pad; if (!bb) return T.sinAro();
      await P.evaluate(([x, y, w, h]) => { const a = document.getElementById('vx-aro'); Object.assign(a.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', opacity: '1' }); }, [bb.x - pad, bb.y - pad, bb.width + 2 * pad, bb.height + 2 * pad]) },
    async sinAro() { await P.evaluate(() => { document.getElementById('vx-aro').style.opacity = '0' }) },
    async mover(sel) { const el = await T.caja(sel), bb = await T.quieto(el); if (!bb) throw new Error('no se ve ' + sel);
      await P.evaluate(([x, y]) => { const c = document.getElementById('vx-cur'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [bb.x + Math.min(bb.width / 2, 60), bb.y + bb.height / 2]); await P.waitForTimeout(700); return el },
    async tocar(sel, o) { o = o || {}; const el = await T.mover(sel); if (o.aro !== false) await T.aro(el); await P.waitForTimeout(o.antes || 350);
      await P.evaluate(() => { const c = document.getElementById('vx-cur'); c.classList.remove('clic'); void c.offsetWidth; c.classList.add('clic'); });
      await el.click({ force: true }); await P.waitForTimeout(250); await T.sinAro(); await P.waitForTimeout(Math.max(0, (o.despues || 700) - 250)) },
    async escribir(sel, txt, o) { o = o || {}; const el = await T.mover(sel); if (o.aro !== false) await T.aro(el); await el.click({ force: true });
      await el.fill(''); await el.type(String(txt), { delay: o.delay || 70 }); if (o.eventos !== false) { await el.dispatchEvent('input'); await el.dispatchEvent('change'); } await P.waitForTimeout(o.despues || 500) },
    async entrar(clave) { await P.fill('#gate-pass', clave); await P.click('#gate-btn'); await P.waitForTimeout(2200); await P.evaluate(() => pullServer()); await P.waitForTimeout(900); await T.ajustes() },
    /* la configuración de la clínica para el video (paquetes, doctoras), como si estuviera cargada en Ajustes */
    async ajustes() { await P.evaluate(c => { Object.assign(CFG, c); try { fillDatalists() } catch (e) {} }, Object.assign({ prof: ['Dra. Mirna', 'Dra. Shirley', 'Dra. Katherine'] }, opts.cfg || {})) }
  };
  await guion(T);
  const vid = P.video(); await ctx.close(); await b.close();
  const webm = await vid.path();
  const dest = path.join(RAIZ, SPA ? 'videos' : 'cosmetic/videos', 'tutorial-' + n + '.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.max(0, (T.inicio || 0) - 0.1)), '-i', webm, '-an', '-vf', 'fps=30,scale=1280:720',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dest]);
  fs.rmSync(tmp, { recursive: true, force: true });
  if (errs.length) console.log('ERRORES DE PÁGINA', errs);
  console.log('video', dest, (fs.statSync(dest).size / 1e6).toFixed(1) + ' MB');
}
module.exports = { grabar };
