/* datos ficticios comunes de los videos */
const PAQ = { nombre: 'Blanqueamiento', total: 700, paquete: true, deClinica: true, sesiones: ['Blanqueamiento · sesión 1', 'Blanqueamiento · sesión 2', 'Blanqueamiento · sesión 3'],
  etapas: [{ desc: 'Blanqueamiento · sesión 1', cant: 1, precio: 234 }, { desc: 'Blanqueamiento · sesión 2', cant: 1, precio: 233 }, { desc: 'Blanqueamiento · sesión 3', cant: 1, precio: 233 }], cuotas: null };
const CFG = { planesTipo: [PAQ] };
function at(D, id, pac, fecha, o) {
  return D.H({ action: 'save', registro: Object.assign({ id, clinicaId: D.CID, fecha, hora: '10:00', paciente: pac, profesional: 'Dra. Shirley', estado: 'Atendido', tipo: 'Recurrente', canal: 'Facebook', celular: '70012345',
    servicios: [{ nom: 'Consulta / Valoración', cant: 1, precio: 150 }], total: 150, acuenta: 150, saldo: 0, metodo: 'QR', pagos: [{ metodo: 'QR', monto: 150 }], cobrosPosteriores: [], cobroInicialFechado: true, ts: fecha + 'T14:00:00Z' }, o || {}) });
}
function ant(D, id, pac, fecha, m, planId) {
  return D.H({ action: 'save', registro: { id, clinicaId: D.CID, fecha, hora: '10:30', paciente: pac, profesional: '', estado: 'Anticipo', celular: '70012345', servicios: [], total: 0, acuenta: m, saldo: 0,
    metodo: 'QR', pagos: [{ metodo: 'QR', monto: m }], cobrosPosteriores: [], cobroInicialFechado: true, planId, anticipoPor: 'Recepción', ts: fecha + 'T14:30:00Z' } });
}
function paquete(id, ses) {
  return { id, nombre: 'Blanqueamiento', fecha: '2026-12-08', estado: 'activo', total: 700, notas: '', prof: '', paquete: true, deClinica: true, cuotas: [],
    sesiones: ses || PAQ.etapas.map((e, i) => ({ n: i + 1, desc: e.desc, precio: e.precio, aparte: false, hecha: false, fecha: '', atencionId: '' })) };
}
module.exports = { PAQ, CFG, at, ant, paquete };
