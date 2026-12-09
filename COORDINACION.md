# Coordinación — paneles de pacientes

## Cambio funcional del 2 de octubre de 2026

Alcance autorizado: `pacientes.html` y `cosmetic/pacientes.html`, pruebas aisladas y publicación frontend en GitHub Pages. No se modifican datos reales, claves, roles, permisos ni autenticación. No se despliega Apps Script. Mantener las URLs, nombres, listas de precios, equipos y claves de almacenamiento de cada clínica.

### Comportamiento implementado

- Los pagos adicionales se registran con ID, fecha, método e importe en `cobrosPosteriores`, dentro de la atención. `acuenta` y `pagos` siguen siendo acumulados para ficha, deuda y planes. Caja, panel, meta, resumen diario, informe mensual y Excel de caja usan la proyección por fecha de cobro. La visita no se duplica. El informe de atenciones queda identificado como acumulado por atención.
- Registrar un pago mayor que el saldo se bloquea. Un pago reduce el saldo registrado, respetando ajustes previos. Los nuevos cobros de atenciones ya atendidas se agregan con **Registrar pago**, no editando el acumulado. No se permite que una edición borre los importes de cobros fechados.
- No se marca una sesión por `No asistió`, cancelación u otro estado distinto de `Atendido`. Corregir el estado o el plan libera la sesión que pertenecía a esa atención. No se ejecuta limpieza retroactiva.
- La cita derivada pendiente actualiza hora, fecha, profesional, motivo y plan. Quitar la próxima fecha la cancela conservando el historial. Las citas resueltas no se reescriben ni se resucitan.
- El costo de laboratorio explícitamente igual a cero se guarda como cero; no toma el precio de catálogo.
- Nuevos respaldos: `schemaVersion: 2` y `clinicaId` estable (`spadental` o `cosmetic`). La importación rechaza otra clínica, registros etiquetados con otra clínica y respaldos sin identificación. No se infiere origen del nombre de archivo ni del nombre editable de la clínica. Esto previene errores operativos; no reemplaza la autenticación del servidor.
- Identidad (revisado el 3 de octubre): la persona se distingue por **fecha de nacimiento**, no por CI, porque es el dato que la clínica tiene de todos. Un mismo nombre con dos fechas distintas bloquea nuevas asociaciones, edición y acceso agregado a ficha/planes hasta separar los nombres. Para una visita o cita nueva de un nombre existente, si se escribe una fecha y no coincide con la conocida se bloquea; si el historial no tiene fecha, pasa y esa fecha queda en la ficha. Agenda pide la fecha de nacimiento (opcional) en lugar del CI; el CI vuelve a autocompletarse como documento. No se renombran ni separan fichas existentes.

### Decisiones pendientes; no migrar automáticamente

1. **Identidad:** el modelo utiliza el nombre como clave y la fecha de nacimiento para distinguir homónimos. Los nombres repetidos con fechas distintas requieren que la clínica los separe (nombre completo). No inventar fechas ni distinguir personas por teléfono sin revisión. Solución posterior propuesta: ID estable de paciente por clínica, referencias explícitas desde atenciones/citas/planes y tabla revisada de correspondencia de registros antiguos. Requiere aprobar el mapeo y adaptar el backend; no está implementada ni desplegada en este cambio. Mientras tanto se bloquean asociaciones ambiguas; no se afirma que las fichas históricas ya estén desambiguadas.
2. **Cobros históricos:** no se conoce la fecha real de cobros anteriores guardados solo como un acumulado. La proyección conserva ese residual en la fecha de la atención y muestra una advertencia de conciliación. No extraer supuestas fechas de observaciones ni redistribuir importes automáticamente. Se necesita una relación revisada de atención, fecha, importe y método por clínica antes de migrar. No afirmar que los arqueos históricos quedaron reconciliados.
3. **Respaldos antiguos:** están bloqueados por carecer de origen verificable en el formato. Requieren confirmar procedencia en un proceso offline separado y revisar identidades antes de convertirlos. No basta renombrar el archivo ni asignarle la clínica actual.

### Apps Script y seguridad: diagnóstico separado

Los archivos `.gs` del repositorio no cambian. Su serialización `_extra_json` conserva `cobrosPosteriores`, `cobroInicialFechado` y `clinicaId`; se comprobó el round-trip en memoria con datos ficticios en ambas variantes. Esto no verifica cuál versión está desplegada en cada Web App. Si una implementación usa una versión anterior que omite esos campos, hace falta desplegar la versión compatible por separado. No acceder a datos reales para probarlo ni declarar el backend productivo corregido.

El diagnóstico previo observó que `doPost` y `doGet` no comprueban identidad/rol antes de ejecutar acciones. La posible exposición depende de la implementación real, no verificada. No se cambia ese comportamiento aquí. Propuesta para aprobación explícita: autenticación de usuario verificada en servidor, lista de usuarios/roles por clínica, autorización de cada operación antes de leer/escribir, rechazo de `clinicaId` ajeno y registro de auditoría. Antes de implementar se debe acordar el proveedor de identidad, la matriz de roles y el procedimiento de despliegue/recuperación. No generar claves o tokens como sustituto de esa decisión.

### Verificación y publicación

Ejecutar desde la raíz: `node tests/pacientes-regression.cjs`. Requiere Node, sin dependencias externas. La prueba carga el JavaScript de los HTML sin iniciar la aplicación, simula DOM, almacenamiento y backend, e intercepta todas las llamadas `fetch`; no expone transporte de red ni usa perfiles de navegador. Usa exclusivamente datos ficticios. Comprueba también el serializador real de ambos `.gs` en memoria, el motor compartido y el almacenamiento separado en un mismo origen.

80 comprobaciones pasaron antes de publicar. No incluye prueba visual en navegador real ni prueba contra las Web Apps reales. La publicación se confirma con el commit y la ejecución `pages build and deployment`; un commit por sí solo no prueba que Pages lo sirva. Consultar el reporte de entrega para el SHA y el resultado del despliegue.

Base revisada: `7d2e538463f1390c66132afdabd405daa06df975`. Al publicar, conservar cualquier cambio concurrente: actualizar sin `force` y verificar las versiones de los archivos afectados. No revertir páginas ajenas.

Antes de uso operativo, recargar ambos paneles en los equipos: una pestaña antigua puede sobrescribir campos nuevos al editar una atención. El saneamiento de históricos y los cambios de autenticación siguen pendientes de aprobación independiente.

## Estado al 15 de octubre de 2026 (después de la auditoría técnica)

Lo de arriba es el antecedente del 2/10. Desde entonces el `.gs` cambió: la versión 6 exige sesión de 30 minutos para leer y escribir, guarda las claves fuera de la configuración pública y registra las correcciones de cobro (ver `INFORME-CODEX.md`). La auditoría del 15/10 (sobre `6c575ab`) encontró y esta versión corrige:

- **Sonri mostraba avisos del usuario anterior** en una computadora compartida. Ahora los avisos al guardar llevan quién los generó, solo se ven a esa persona y se borran al cerrar sesión o cambiar de usuario (`asisOlvidar`).
- **Una doctora podía cambiar la ficha de un paciente de otra** (`pac`). El servidor aplica la misma regla que el panel (`pacienteDeOtra`): con visitas de otra doctora y ninguna suya, se rechaza. En un paciente compartido, el plan de otra doctora no se cambia, no se borra ni se crean planes a su nombre; solo se toma la marca de la etapa que atendió en reemplazo (`planesSinTocarAjenos`).
- **El servidor aceptaba registros de la otra clínica.** Cada `.gs` tiene su `CLINICA_ID` y rechaza `save`, `delete`, `pac`, `egreso` y `bulk` con otra etiqueta (`otra_clinica`). Lo viejo sin etiqueta se acepta.
- **Los egresos se mandaban a las doctoras.** `list` ya no los incluye para ese rol.
- **El pie de Sonri decía "no cambio nada"**, pero "Subir ahora" sincroniza y la respuesta del plan guarda. Ahora dice lo que hace, y la respuesta del plan no guarda dos veces.
- **Las fallas al guardar la copia del aparato se callaban** (`setPend`, `savePacLocal`). Ahora se avisan una vez.

**Pendiente de decisión (no implementado):**
1. Qué ve cada rol al **leer**. `list` todavía devuelve a una doctora todas las atenciones y fichas, y el panel las oculta. Cortarlas en el servidor afecta cuentas que hoy necesitan datos de todo el paciente: saldo a favor, deuda, homónimos, agenda y número del día.
2. Qué hacer con la copia local en computadoras compartidas al cerrar sesión. Borrarla rompe el trabajo sin conexión y puede perder lo que falta subir.

**Pruebas** (desde la raíz, sin red, solo datos ficticios):
- `node tests/pacientes-regression.cjs`: 130 comprobaciones.
- `node tests/sonri-y-permisos.cjs`: 35 comprobaciones. Cubre los permisos del servidor con sesiones de prueba sobre el `.gs` real en memoria (`tests/apps-script-en-memoria.cjs`, actualizado a la versión 6), y la lógica de Sonri cargada del HTML real.

Los cambios del `.gs` exigen pegar cada script y publicarlo como **"Nueva versión"** en su implementación existente.

### Segunda revisión del 15/10 (Fable, sobre `f3690aa`) — corregido
- **Cola compartida:** cada cambio pendiente guarda quién lo cargó (`quienCola`). Solo lo sube esa persona o la dueña, y si el servidor lo rechaza por permisos ya no se borra.
- **Lo cobrado no baja con un guardado** (`cobroBaja` → `cobro_baja`), para ningún rol. Para eso está «Corregir cobro», que deja historia. Una doctora no borra una atención con plata cobrada, ni se agenda o carga un paciente de otra.
- **Pagos de doctoras a planes:** el plan tiene que existir y ser suyo (`planDeLaDoctora`). Un anticipo ya usado como saldo a favor no se borra (`anticipo_usado`).
- **Paciente compartido:** solo se marcan o desmarcan etapas con atenciones propias. Un plan sin dueña clara (`duenoPlanSrv`) queda protegido.
- **Saldo a favor:** lo de un plan borrado y lo que sobra del presupuesto de un plan pasan a lo general y se pueden usar. Una etapa «aparte» no usa lo del plan.
- **`cfgGet` sin sesión** sale sin metas ni comisiones, marcado `parcial`; el panel lo completa con lo suyo.
- **Sonri:** pide lo que falta antes de preguntar por el plan, y no guarda una etapa cuyo precio no coincide.
- **«Cancelar» mientras guarda** ahora cancela.
- **`info` muestra `version`** (`VERSION_SCRIPT`) para confirmar sin clave qué está publicado.

Pruebas: `node tests/sonri-y-permisos.cjs` → 59.

## Paquetes (19/10/2026)

- **Ajustes → 📦 Paquetes**: nombre, sesiones y precio; el precio se reparte solo (700 en 3 = 234 + 233 + 233). En el paciente, 🦷 Planes → un toque.
- **Paquete de la clínica** (`plan.deClinica`): sin doctora fija; cualquier doctora lo ve y marca la sesión que hace («✓ Marcar realizada» → «¿Quién la hizo?»). La comisión va por sesión. Solo la dueña o recepción lo editan o borran. Mientras está activo, el paciente no es «de otra doctora».
- **Paquete entero en una sola atención**: al guardar pregunta si fue la sesión 1. Si sí, la acción `pasarAlPlan` (Apps Script) deja la atención en el precio de la sesión y pasa lo cobrado de más a pagos del plan, uno por día y forma de pago. La caja de cada día no cambia; queda en `_Correcciones`. Con la clave de fábrica no se hace. Para lo ya cargado: «📦 Pasar al paquete» en la sesión 1 del plan.
- Un plan creado desde la atención que se está cargando queda elegido en ella.
- Apps Script `2026-10-19-a` en las dos clínicas (marca `paquetes:true`). Con el script anterior el panel funciona y avisa que falta pegarlo.
- Sonri: 3 preguntas y 3 novedades de paquetes.
- Reversión: volver al commit `62cee2e` (panel) y pegar el Apps Script de ese commit.

## Nochebuena (24/12) — 09/12/2026

Eduardo: «el 24… trabajamos y tenemos a la gente ahí para ver lo de Navidad» → «la 1, 2 y 3, y para los paneles de Mirna también».
Bloque `NOCHEBUENA` al final de `pacientes.html` y `cosmetic/pacientes.html` (después de NAVIDAD MÁS), solo el 24/12 y con «Decoración de
temporada» prendida (`?nochebuena=1` para verlo antes): el trineo de Papá Noel con tres renos cruza el encabezado, más nieve y una guirnalda
de luces de colores arriba, y Sonri (cara de festejo) saluda en grande al entrar —una vez por día y aparato (`md_nb_saludo`), después de la
pantalla de la clave— con campanitas (calla con 🔇). Solo decora. Las tres pruebas dan lo mismo que antes (130, 61 y 29).
