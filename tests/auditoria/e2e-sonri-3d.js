/* Sonri 3D (30/12/2026): el personaje nuevo en todos los lugares donde aparece, con sus cinco caras; gorrito en Año Nuevo;
   el dibujo de siempre si las imágenes no cargan o en las temporadas que tienen ropa propia; quieta sin «Animaciones».
   Chromium real, .gs en memoria, datos ficticios, sin red. FOTOS=/carpeta guarda recortes.
   Uso: PANEL=spa|cos node -r ./netguard.js e2e-sonri-3d.js */
const { chromium } = require('playwright-core');
const { gsServer } = require('./gsserver.js');
const path = require('path'), fs = require('fs');
const SPA = process.env.PANEL === 'spa', N = SPA ? 'spa' : 'cos';
const DIR = path.join(__dirname, '..', '..', SPA ? '' : 'cosmetic');
const FILE = path.join(DIR, 'pacientes.html');
let fallas = 0; const OK = (t, c, x) => { if (!c) fallas++; console.log((c ? 'PASS ' : 'FAIL ') + String(t).padEnd(74), x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  console.log('PANEL', SPA ? 'Spa' : 'Cosmetic');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const errs = [], red = [];
  const s = gsServer(path.join(DIR, 'google-apps-script-pacientes.gs')); s.shimClaves = false;
  const v = s.ctx.leerVerif(); v.admin = s.ctx.shaHex('s3-duena-1'); s.ctx.guardarVerif(v);
  const abrir = async (dia, o) => {
    o = o || {}; const P = await (await b.newContext({ viewport: { width: 1366, height: 860 }, timezoneId: 'America/La_Paz', deviceScaleFactor: process.env.FOTOS ? 2 : 1, reducedMotion: o.quieto ? 'reduce' : 'no-preference' })).newPage();
    P.on('pageerror', e => errs.push(dia + ' ' + e.message)); P.on('dialog', d => d.accept());
    await P.addInitScript(() => { window.ASIS_PRUEBA = true; try { localStorage.setItem('md_an_saludo', '2027-antes') } catch (e) {} HTMLMediaElement.prototype.play = () => Promise.resolve(); });
    if (o.saludo) await P.addInitScript(() => { window.AN_PRUEBA = true; try { localStorage.removeItem('md_an_saludo') } catch (e) {} });
    await P.route('**/*', async r => {
      const u = r.request().url(); if (o.sin && /\.webp/.test(u)) return r.abort(); if (/^(file|data|blob):/.test(u)) return r.continue();
      if (/script\.google/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(s.handle(JSON.parse(r.request().postData() || '{}'))) });
      if (!/fonts\.g/.test(u)) red.push(u); return r.abort(); });
    await P.clock.install({ time: new Date(dia + 'T14:00:00Z') });
    await P.goto('file://' + FILE); await P.waitForTimeout(700); await P.fill('#gate-pass', 's3-duena-1'); await P.click('#gate-btn'); await P.waitForTimeout(1800);
    await P.evaluate(() => { try { asisTourFin() } catch (e) {} const g = $('#asis-globo'); if (g) g.hidden = true }); await P.clock.runFor(7000); await P.waitForTimeout(900); return P; };
  /* lo que se ve de verdad adentro de un SVG de Sonri: las imágenes 3D a la vista y si se ve algo del dibujo viejo */
  const ve = (P, q) => P.evaluate(q => { const e = document.querySelector(q); if (!e) return null;
    const a = x => x.getClientRects().length > 0 && x.getBoundingClientRect().width > 0;
    return { img: [...e.querySelectorAll('image')].filter(a).map(i => i.getAttribute('href').replace(/^.*\//, '').replace('.webp', '')).join(','), viejo: [...e.children].some(c => !c.classList.contains('s3-capa') && a(c)) } }, q);
  const foto = async (P, q, n) => { if (process.env.FOTOS) try { await P.locator(q).first().screenshot({ path: path.join(process.env.FOTOS, 's3x-' + n + '-' + N + '.png') }) } catch (e) {} };
  for (const f of ['n', 'festeja', 'piensa', 'preocupa', 'duerme', 'n-animado', 'festeja-animado', 'piensa-animado', 'preocupa-animado', 'duerme-animado']) if (!fs.existsSync(path.join(DIR, 'sonri', 'arte', f + '.webp'))) OK('está la imagen ' + f, false);

  /* un día cualquiera */
  let P = await abrir('2027-01-15'), r = await ve(P, '#asis-yo svg');
  OK('día común: Sonri 3D animada, sin gorro y sin el dibujo viejo', r.img === 'n-animado' && !r.viejo, r); await foto(P, '#asis-yo', 'n');
  for (const [c, img] of [['festeja', 'festeja-animado'], ['piensa', 'piensa-animado'], ['preocupa', 'preocupa-animado'], ['duerme', 'duerme-animado']]) {
    await P.evaluate(c => { const a = $('#asis'); a.classList.remove('md-c-festeja', 'md-c-piensa', 'md-c-preocupa', 'md-c-duerme'); a.classList.add('md-c-' + c) }, c); await P.waitForTimeout(300);
    r = await ve(P, '#asis-yo svg'); OK('cara «' + c + '»: una sola imagen', r.img === img && !r.viejo, r); await foto(P, '#asis-yo', c); }
  OK('dormida: respira y salen las «Z z z»', await P.evaluate(() => { const z = document.querySelector('#asis-yo .s3-zzz'), g = document.querySelector('#asis-yo svg'); return z.getBoundingClientRect().width > 0 && getComputedStyle(z).animationName === 'mdZzz' && getComputedStyle(g).animationName === 'mdSonriRespira' }));
  OK('el contador de avisos no tapa el «?» ni las «Z z z»', await P.evaluate(() => { const a = $('#asis'), nb = $('#asis-n'), h = nb.hidden; nb.hidden = false; nb.textContent = '14'; const r = {};
    for (const c of ['piensa', 'duerme', 'preocupa']) { a.classList.remove('md-c-piensa', 'md-c-duerme', 'md-c-preocupa'); a.classList.add('md-c-' + c); const n = nb.getBoundingClientRect(), y = $('#asis-yo').getBoundingClientRect(); r[c] = n.left + n.width / 2 < y.left + y.width / 2 }
    a.classList.remove('md-c-preocupa'); a.classList.add('md-c-duerme'); nb.hidden = h; return r.piensa && r.duerme && !r.preocupa }));
  for (const [c, an] of [['festeja', 'mdSonriSalta'], ['preocupa', 'mdSonriTiembla']]) OK('«' + c + '» tiene su movimiento (' + an + ')', await P.evaluate(([c, an]) => { const a = $('#asis'); a.classList.remove('md-c-duerme', 'md-c-festeja', 'md-c-preocupa'); a.classList.add('md-c-' + c); const ok = getComputedStyle(document.querySelector('#asis-yo svg')).animationName === an; a.classList.remove('md-c-' + c); return ok }, [c, an]));
  await P.evaluate(() => { $('#asis').classList.remove('md-c-duerme'); asisAbrir('avisos') }); await P.waitForTimeout(500);
  r = await ve(P, '.asis-h svg'); OK('en su ventana', r && r.img === 'n' && !r.viejo, r); await foto(P, '#asis-panel', 'ventana'); await P.evaluate(() => asisCerrar());
  await P.evaluate(() => anuncioAbrir()); await P.waitForTimeout(500); r = await ve(P, '.anu-cab svg'); OK('en «Decir anuncio»', r && r.img === 'n' && !r.viejo, r); await P.evaluate(() => closeModal());
  await P.evaluate(() => { openModal('<div id="zz" style="width:46px">' + asisSvg() + '</div>') }); await P.waitForTimeout(400); r = await ve(P, '#zz svg'); OK('en una ventana cualquiera (¿es una etapa del plan?): una sola cara', r.img === 'n' && !r.viejo, r); await P.evaluate(() => closeModal());
  await P.evaluate(() => { mdPref('ANIM', 0); document.body.classList.remove('md-anim') }); await P.waitForTimeout(400); r = await ve(P, '#asis-yo svg'); OK('sin «Animaciones»: quieta', r.img === 'n', r); await P.context().close();

  /* Año Nuevo: gorrito */
  P = await abrir('2026-12-30'); r = await ve(P, '#asis-yo svg'); OK('Año Nuevo: con gorrito', r.img === 'festeja-animado' && !r.viejo, r); await foto(P, '#asis-yo', 'gorro');
  await P.evaluate(() => asisAbrir('avisos')); await P.waitForTimeout(400); r = await ve(P, '.asis-h svg'); OK('…también en su ventana', r.img === 'festeja', r); await P.context().close();
  P = await abrir('2026-12-30', { saludo: 1 }); await P.clock.runFor(300); await P.waitForTimeout(500); r = await ve(P, '.md-an-sonri svg'); OK('…y en el festejo', r && r.img === 'festeja' && !r.viejo, r);
  if (process.env.FOTOS) { await P.clock.runFor(700); await P.waitForTimeout(300); await P.screenshot({ path: path.join(process.env.FOTOS, 's3x-saludo-' + N + '.png') }) } await P.context().close();

  P = await abrir('2026-12-10'); r = await ve(P, '#asis-yo svg'); OK('diciembre: la 3D también', r.img === 'n-animado' && !r.viejo, r); await P.context().close();

  /* temporadas con ropa propia, imágenes que no cargan, movimiento reducido */
  P = await abrir('2027-02-08'); r = await ve(P, '#asis-yo svg'); OK('Carnaval: el dibujo de siempre con su antifaz', r.img === '' && r.viejo, r); await P.context().close();
  P = await abrir('2027-01-15', { sin: 1 }); r = await ve(P, '#asis-yo svg'); OK('si las imágenes no cargan: el dibujo de siempre', r.img === '' && r.viejo, r); await P.context().close();
  P = await abrir('2027-01-15', { quieto: 1 }); r = await ve(P, '#asis-yo svg'); OK('con movimiento reducido: 3D quieta', r.img === 'n' || await P.evaluate(() => document.body.classList.contains('md-anim-siempre')), r); await P.context().close();
  OK('sin errores de página', !errs.length, errs.slice(0, 3)); OK('ninguna salida a la red real', !red.length, red.slice(0, 3));
  await b.close(); console.log(fallas ? 'FALLAS ' + fallas : 'TODO OK'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 500)); console.log('FALLA'); process.exit(1) });
