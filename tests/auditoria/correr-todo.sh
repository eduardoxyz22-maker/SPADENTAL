#!/bin/sh
# Corre todas las pruebas en las dos clínicas. La red real queda bloqueada (netguard.js):
# el servidor es el .gs del repo corriendo en memoria y los datos son ficticios.
# Uso: cd tests/auditoria && npm install && sh correr-todo.sh
cd "$(dirname "$0")"
fallas=0
for f in s08b-v6 s09-anticipos s10-corregir-cobro s11-no-cuadra s12-planes s13-pago-plan-doctora s14-editar-suma-pago \
         s15-auditoria-servidor s16-paquetes s17-script-viejo s18-paquete-desde-atencion s19-sin-visitas s20-borrar-pago \
         s21-paquete-en-la-fila s22-caso-real s23-diagnostico s24-credito-por-plan s25-auditoria-servidor; do
  for p in spa cos; do
    r=$(PANEL=$p node -r ./netguard.js $f.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     $f ($p)";; *) echo "FALLA  $f ($p): $r"; fallas=$((fallas+1));; esac
  done
done
# abonos con fecha (prueba de Codex, en memoria) en las dos clínicas
for p in spa cos; do
  if PANEL=$p node -r ./netguard.js ../abonos-fecha.cjs >/dev/null 2>&1; then echo "OK     abonos-fecha ($p)"; else echo "FALLA  abonos-fecha ($p)"; fallas=$((fallas+1)); fi
done
# recorrido completo en un Chromium real (si hay uno: variable CHROMIUM o /opt/pw-browsers/chromium)
if [ -x "${CHROMIUM:-/opt/pw-browsers/chromium}" ]; then
  for p in spa cos; do
    r=$(PANEL=$p node -r ./netguard.js e2e-circuito.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-circuito ($p)";; *) echo "FALLA  e2e-circuito ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-sesion-paquete.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-sesion-paquete ($p)";; *) echo "FALLA  e2e-sesion-paquete ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-preguntas.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-preguntas ($p)";; *) echo "FALLA  e2e-preguntas ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-version-sola.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-version-sola ($p)";; *) echo "FALLA  e2e-version-sola ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-sonri-3d.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-sonri-3d ($p)";; *) echo "FALLA  e2e-sonri-3d ($p): $r"; fallas=$((fallas+1));; esac
    r=$(TEMA=anionuevo PANEL=$p node -r ./netguard.js e2e-md-noche.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-noche de Año Nuevo ($p)";; *) echo "FALLA  e2e-md-noche de Año Nuevo ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-anio-nuevo.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-anio-nuevo ($p)";; *) echo "FALLA  e2e-anio-nuevo ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-vincular-visita.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-vincular-visita ($p)";; *) echo "FALLA  e2e-vincular-visita ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-fotos.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-fotos ($p)";; *) echo "FALLA  e2e-fotos ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-pauta.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-pauta ($p)";; *) echo "FALLA  e2e-pauta ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-sesion-larga.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-sesion-larga ($p)";; *) echo "FALLA  e2e-sesion-larga ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-sesion-visible.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-sesion-visible ($p)";; *) echo "FALLA  e2e-sesion-visible ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-sonri-oye.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-sonri-oye ($p)";; *) echo "FALLA  e2e-sonri-oye ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-sesion-repetida.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-sesion-repetida ($p)";; *) echo "FALLA  e2e-sesion-repetida ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-ajustes.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-ajustes ($p)";; *) echo "FALLA  e2e-md-ajustes ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-panel-caja.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-panel-caja ($p)";; *) echo "FALLA  e2e-md-panel-caja ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-fecha.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-fecha ($p)";; *) echo "FALLA  e2e-md-fecha ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-cierre.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-cierre ($p)";; *) echo "FALLA  e2e-md-cierre ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-accesible.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-accesible ($p)";; *) echo "FALLA  e2e-md-accesible ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-mensajes.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-mensajes ($p)";; *) echo "FALLA  e2e-md-mensajes ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-presupuesto.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-presupuesto ($p)";; *) echo "FALLA  e2e-md-presupuesto ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-nombre.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-nombre ($p)";; *) echo "FALLA  e2e-nombre ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-anuncio.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-anuncio ($p)";; *) echo "FALLA  e2e-anuncio ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-mes-caja.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-mes-caja ($p)";; *) echo "FALLA  e2e-md-mes-caja ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-odonto.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-odonto ($p)";; *) echo "FALLA  e2e-md-odonto ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-recordatorios.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-recordatorios ($p)";; *) echo "FALLA  e2e-md-recordatorios ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-auditoria-ui.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-auditoria-ui ($p)";; *) echo "FALLA  e2e-md-auditoria-ui ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-md-noche.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-md-noche ($p)";; *) echo "FALLA  e2e-md-noche ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-cobrar-cuota.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-cobrar-cuota ($p)";; *) echo "FALLA  e2e-cobrar-cuota ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-actualizar.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-actualizar ($p)";; *) echo "FALLA  e2e-actualizar ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-version.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-version ($p)";; *) echo "FALLA  e2e-version ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-pagos-ficha.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-pagos-ficha ($p)";; *) echo "FALLA  e2e-pagos-ficha ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-duende.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-duende ($p)";; *) echo "FALLA  e2e-duende ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-cobrar-saldo.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-cobrar-saldo ($p)";; *) echo "FALLA  e2e-cobrar-saldo ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-cafes.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-cafes ($p)";; *) echo "FALLA  e2e-cafes ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-informe.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-informe ($p)";; *) echo "FALLA  e2e-informe ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-arqueo-formatos.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-arqueo-formatos ($p)";; *) echo "FALLA  e2e-arqueo-formatos ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-agenda-guardado.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-agenda-guardado ($p)";; *) echo "FALLA  e2e-agenda-guardado ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-reparto-dia-cerrado.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-reparto-dia-cerrado ($p)";; *) echo "FALLA  e2e-reparto-dia-cerrado ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-produccion.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-produccion ($p)";; *) echo "FALLA  e2e-produccion ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-favor-barra.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-favor-barra ($p)";; *) echo "FALLA  e2e-favor-barra ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-prof-nombre.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-prof-nombre ($p)";; *) echo "FALLA  e2e-prof-nombre ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-pauta-fechas.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-pauta-fechas ($p)";; *) echo "FALLA  e2e-pauta-fechas ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-reparto-estado.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-reparto-estado ($p)";; *) echo "FALLA  e2e-reparto-estado ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-plan-rapido.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-plan-rapido ($p)";; *) echo "FALLA  e2e-plan-rapido ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-bot.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-bot ($p)";; *) echo "FALLA  e2e-bot ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-bot-panel.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-bot-panel ($p)";; *) echo "FALLA  e2e-bot-panel ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-bot-fase1.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-bot-fase1 ($p)";; *) echo "FALLA  e2e-bot-fase1 ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-abono-fecha.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-abono-fecha ($p)";; *) echo "FALLA  e2e-abono-fecha ($p): $r"; fallas=$((fallas+1));; esac
    r=$(PANEL=$p node -r ./netguard.js e2e-auditoria-panel.js 2>&1 | tail -1)
    case "$r" in "TODO OK"*) echo "OK     e2e-auditoria-panel ($p)";; *) echo "FALLA  e2e-auditoria-panel ($p): $r"; fallas=$((fallas+1));; esac
  done
else echo "(sin Chromium: se saltea e2e-circuito)"; fi
r=$(node e2e-bot-rele.mjs 2>&1 | tail -1)
case "$r" in "TODO OK"*) echo "OK     e2e-bot-rele";; *) echo "FALLA  e2e-bot-rele: $r"; fallas=$((fallas+1));; esac
echo; [ $fallas -eq 0 ] && echo "TODO OK" || echo "FALLAS: $fallas"
exit $fallas
