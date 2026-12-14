/* Video 1 · Cómo cargar una atención. Uso: node -r ../auditoria/netguard.js video-1.js spa|cos */
const { grabar } = require('./rec.js');
const CLI = process.argv[2] || 'spa';
grabar(1, CLI, async T => {
  const { P } = T;
  await T.portada('Cómo cargar una atención', 'Desde que llega el paciente hasta que queda guardado y cobrado.', 'para las doctoras');
  await T.ley(0, 'Entrá con tu clave', 'La de cada doctora: así el panel sabe quién atiende');
  await T.escribir('#gate-pass', 'video-doc-1', { delay: 60 }); await T.tocar('#gate-btn', { despues: 2200 });
  await P.evaluate(() => pullServer()); await T.espera(800); await T.ajustes();
  await T.ley(1, 'Tocá «Nueva atención»');
  await T.tocar('nav button[data-v="atencion"]', { despues: 900 });
  await T.ley(2, 'Escribí el nombre y el celular del paciente', 'Si ya vino antes, sus datos se completan solos');
  await T.escribir('#f-paciente', 'Carla Vaca', { delay: 90 }); await T.escribir('#f-cel', '70011223');
  await T.ley(3, '¿Por dónde nos encontró? Tocá la red', 'Así se sabe qué publicidad trae pacientes');
  await T.tocar('#seg-canal label.md-k-ig');
  await T.ley(4, 'El servicio: escribí unas letras y elegilo de la lista', 'El precio sale solo de la lista… y lo podés cambiar');
  await T.escribir('#srv-list .md-cb-in', 'limp', { delay: 140, despues: 700, eventos: false });
  await T.tocar('#srv-list .md-cb-op', { despues: 900 });
  await T.aro('#srv-list .srv'); await T.espera(1600);
  await T.ley(5, 'Cobro: si pagó todo, tocá «Todo»; si no, escribí cuánto dejó', 'La barra muestra si queda debiendo');
  await T.tocar('#md-rap button[data-r="todo"]');
  await T.tocar('label:has(> input[name="metodo"][value="QR"])');
  await T.aro('#md-cobro'); await T.espera(1500);
  await T.ley(6, 'Tocá «Guardar atención»', 'Está abajo y también en el resumen de la derecha');
  await T.tocar('#btn-save', { despues: 1800 });
  await T.ley(7, '¡Listo! Quedó guardada y subida a la hoja', 'Si querés, le mandás el resumen por WhatsApp desde acá');
  await T.aro('#modal'); await T.espera(3500);
  await T.cierre('Atención cargada', 'Nueva atención → paciente → por dónde llegó → servicio → cobro → «Guardar atención».');
}).catch(e => { console.error(e); process.exit(1); });
