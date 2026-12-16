# Chatbot de WhatsApp para dos clínicas dentales — documento para revisión

> **Para quien revise (ChatGPT u otra IA, o una persona):** este documento describe un chatbot que **ya está
> programado y probado**, pero **todavía no le escribió a ningún paciente**. Buscamos: errores de lógica,
> riesgos con las políticas de WhatsApp/Meta, textos que suenen mal, casos que no pensamos y mejoras con
> buena relación costo/beneficio. Al final hay **preguntas concretas**. Todos los pacientes y números de
> este documento son **ficticios**.

---

## 1 · Contexto

- **Dos clínicas dentales** en Santa Cruz de la Sierra (Bolivia), de la misma dueña:
  - **Ezequiel Spadental** (Mercado Mutualista; público de clase media, precios accesibles).
  - **Cosmetic Dental & Face Center** (Equipetrol; público premium: diseño de sonrisa, implantes, armonización).
- Cada clínica tiene su **panel web** (una página HTML) donde recepción y las doctoras cargan citas, atenciones,
  cobros, fichas de pacientes y planes de tratamiento. Los datos viven en una **planilla de Google Sheets**
  por clínica, detrás de un **Google Apps Script**.
- **Objetivo del chatbot:** que la clínica escriba **sola** a los pacientes ya registrados en el panel para:
  1. **Recordar la cita de mañana**, con botones «Confirmo» / «Reprogramar».
  2. **Avisar que le toca un control**: limpieza (cada 6 meses o lo que diga Ajustes) y blanqueamiento
     (cada 12 meses), con botones «Quiero agendar» / «Ahora no».
  3. **Saludar el día del cumpleaños.**
- Lo usa gente no técnica (recepción y doctoras): todo tiene que ser simple y a prueba de errores.

## 2 · Decisiones ya tomadas por el dueño

| Tema | Decisión |
|---|---|
| Canal | **WhatsApp oficial** (Cloud API de Meta), no apps «no oficiales» (riesgo de bloqueo). |
| Números | **Un número nuevo por clínica** (dos números, eSIM), solo para el bot, cada uno en la app de Meta de su clínica (son dos negocios distintos en Meta). El WhatsApp de siempre de cada clínica sigue igual, atendido por recepción en el celular. |
| Qué responde el paciente | Solo confirma o pide reprogramar (no se agenda automáticamente). Recepción hace el resto. |
| Mensajes | Plantillas aprobadas por Meta, en español, trato de **usted**. |

## 3 · Cómo está armado

```
Panel (Ajustes › Chatbot) ─► Apps Script del PANEL ─► planilla (hojas «_Bot» y «_WhatsApp»)
                                                            ▲
Activador cada hora ─► Apps Script del BOT (proyecto aparte) ┤─► Meta Cloud API ─► paciente
                                                            │
paciente toca un botón ─► Meta (webhook) ─► relé en Cloudflare Workers ─► Apps Script del BOT
```

- **El bot es un proyecto de Apps Script aparte** del panel. Mandar mensajes (UrlFetchApp) y crear el
  activador piden permisos de Google nuevos; si se los agregábamos al Apps Script del panel, había que
  re-autorizarlo y el panel quedaba caído. Así el panel no cambió de permisos.
- **El token de Meta vive solo en las propiedades del proyecto del bot.** Nunca en el panel, la planilla ni el
  repositorio (que es público).
- **El bot nunca escribe en la hoja de atenciones/citas/cobros.** Todo lo suyo va a la hoja `_WhatsApp`
  (bandeja). El panel, al listar las citas, cruza esa bandeja y muestra etiquetas en cada cita. Motivo: si el
  bot escribiera en la cita mientras recepción guarda un cobro, se podía perder el cobro.
- **Relé en Cloudflare** (gratis, ~40 líneas): verifica la firma de Meta (HMAC SHA-256 con la clave secreta
  de la app) y reenvía el aviso al Apps Script del bot con un secreto compartido. No guarda nada. Hace falta
  porque Meta no puede llamar directo a Apps Script (redirecciones y verificación de firma).
- **Configuración** (hoja `_Bot`), la cambia solo la dueña desde Ajustes del panel:
  modo, número de prueba, número de la clínica (al que derivar consultas), hora de inicio (por defecto 9:00),
  tope de mensajes por día (60), qué tipos están activos, reglas de control (limpieza, blanqueamiento,
  ortodoncia apagada), meses del blanqueamiento (12), ventana de días (30).

### Modos

| Modo | Qué hace |
|---|---|
| **Apagado** (de fábrica) | Nada. Tampoco contesta mensajes. |
| **Simulación** | Calcula a quién le escribiría y lo anota en la bandeja como «simulado». No manda nada. |
| **Prueba** | Manda **todo a un solo número** (el de la dueña/Eduardo), máximo 5 por corrida. Los botones llevan la marca `PRUEBA:` para que tocar «Confirmo» no confirme ninguna cita real. |
| **Encendido** | Manda a los pacientes. Al elegirlo, el panel pide confirmación. |

## 4 · Reglas: quién recibe qué

**Cita de mañana**
- Toda cita en estado «Agendada» con fecha = mañana, y con un celular válido.
- Variables: primer nombre, clínica, «jueves 17/12», hora («15:30 h» o «a confirmar»), doctora («nuestro
  equipo» si no hay o dice «Por definir»).
- Si recepción agenda una cita para mañana **después de las 9**, el bot la avisa en la corrida de la hora
  siguiente (corre cada hora hasta las 20).

**Control que toca**
- Último servicio «Atendido» cuyo texto dice limpieza/profilaxis/detartraje (o blanqueamiento).
- Le toca si pasaron los meses de la regla. Solo se escribe si está **vencido hace 0 a 30 días** (la
  «ventana»). Lo más viejo no se manda: son pacientes de los cuadernos viejos que quizás ya no vienen.
- **No** se escribe si el paciente ya tiene una cita futura.

**Cumpleaños**
- La fecha de nacimiento está en la ficha del paciente. A quien nació el 29/02 se lo saluda el 28/02 en los
  años que no son bisiestos.

**Reglas que no se saltan**
- **Un mensaje por paciente por día**, el más importante: cita > control > cumpleaños.
- **Una sola vez** cada aviso (cada cita, cada control con su fecha, cada cumpleaños con su año).
- Solo entre **8:00 y 20:00** de Bolivia (UTC−4), desde la hora elegida en Ajustes.
- Tope por día (60 por defecto).
- Quien escribe **BAJA** (o «quiero darme de baja», «no me escriban más», «stop») no recibe nunca más. El texto
  tiene que pedir solo eso: «estoy de baja» o «tengo la presión baja» no cuentan.
- Antes de llamar a Meta, cada envío queda anotado como «enviando». Si algo se corta en el medio, ese aviso no
  se repite (preferimos uno de menos que uno repetido).
- Si recepción **cambió la fecha** de la cita después del recordatorio y el paciente toca «Confirmo» en el
  mensaje viejo, el bot no confirma nada y le dice que recepción le va a escribir.

## 5 · Los mensajes

### Plantillas (las tiene que aprobar Meta)

**`recordatorio_cita`** (categoría Utilidad):
```
Hola {{1}} 👋
Le recordamos su cita en {{2}}:
📅 {{3}}
🕐 {{4}}
🦷 Con {{5}}
¿Nos confirma que viene? Toque un botón.
— Responda BAJA si no quiere recibir recordatorios.
[ Confirmo ]  [ Reprogramar ]
```

**`control_pendiente`** (Marketing):
```
Hola {{1}} 😊 En {{2}} notamos que ya le toca su {{3}} (la última fue el {{4}}). ¿Quiere que le reservemos un horario?
— Responda BAJA si no quiere recibir recordatorios.
[ Quiero agendar ]  [ Ahora no ]
```

**`feliz_cumple`** (Marketing):
```
¡Feliz cumpleaños, {{1}}! 🎂 Todo el equipo de {{2}} le desea un día hermoso, lleno de sonrisas.
— Responda BAJA si no quiere recibir estos mensajes.
```

### Respuestas automáticas del bot (texto libre; Meta lo permite dentro de las 24 h después de que el paciente escribe)

| Cuándo | Texto |
|---|---|
| Toca «Confirmo» | ¡Gracias Ana! Su cita queda confirmada. Lo esperamos en Ezequiel Spadental 🦷 |
| Toca «Reprogramar» | Gracias por avisarnos. En un momento le escribimos desde el 77712345 para buscarle otro horario. 🦷 |
| Toca «Confirmo» en una cita que ya cambió | Gracias Marco. Esa cita ya cambió: recepción le escribe desde el 77712345 para confirmarle el día y la hora. 🦷 |
| Toca «Quiero agendar» | ¡Perfecto! Recepción le escribe desde el 77712345 para coordinar el día y la hora. 🦷 |
| Toca «Ahora no» | (nada; queda anotado) |
| Escribe BAJA | Listo, no le enviaremos más recordatorios automáticos. Para cualquier consulta escríbanos al 77712345. |
| Escribe cualquier otra cosa | Gracias por escribirnos 🙌 Este número es solo para recordatorios. Para consultas o turnos escríbanos al 77712345. (una sola vez por día) |

### Lo que ve recepción en el panel

En cada cita de 📅 Citas aparece una etiqueta: «🤖 avisada por WhatsApp», «✅ confirmó por WhatsApp» o
«↺ pidió reprogramar · llamala». En ⚙️ Ajustes › Chatbot (solo dueña y recepción) está «Hoy mandaría» (la
lista de quién recibe qué hoy) y «Lo último» (la bandeja con estados: enviado, entregado, leído, respondido,
falló, baja…).

## 6 · Pruebas automáticas que ya pasan

- 65 comprobaciones del bot con el código real y una planilla en memoria (WhatsApp falso): reglas,
  modos, horario, tope, no repetir, baja, respuestas, cita cambiada, mensajes duplicados de Meta, que el bot no
  escribe en la hoja de atenciones, fórmulas maliciosas en un mensaje («=HYPERLINK…» queda como texto), permisos.
- Pruebas en navegador (Chromium) de la tarjeta del panel en compu y celular, y del relé de Cloudflare (firma
  válida/inválida, secreto, a qué clínica va cada número).
- Toda la batería de los paneles (125 pruebas) y las regresiones (130 + 61) pasan.

---

## 7 · Simulación de una semana (código real del bot, WhatsApp simulado, pacientes ficticios)

Semana simulada: miércoles 16/12 a lunes 21/12/2026, el bot «Encendido», manda desde las 9:00, corre cada hora hasta las 20:00. Clínica: Spa.

### Línea de tiempo

- mié 16/12 09:00 → Ana Rojas: plantilla recordatorio_cita
- mié 16/12 09:00 → Dora Méndez: plantilla recordatorio_cita
- mié 16/12 09:00 → Luis Vargas / Rosa Vargas: plantilla recordatorio_cita
- mié 16/12 09:00 → Luis Vargas / Rosa Vargas: plantilla recordatorio_cita
- mié 16/12 09:00 → Elena Suárez: plantilla control_pendiente
- mié 16/12 09:00 → Hugo Peña: plantilla control_pendiente
- mié 16/12 09:00 → Juana Flores: plantilla feliz_cumple
- mié 16/12 09:20 ← Ana Rojas: «Confirmo»
- mié 16/12 09:20 → Ana Rojas: respuesta automática
- mié 16/12 09:45 ← Dora Méndez: «Reprogramar»
- mié 16/12 09:45 → Dora Méndez: respuesta automática
- mié 16/12 10:30 ← Elena Suárez: «Quiero agendar»
- mié 16/12 10:30 → Elena Suárez: respuesta automática
- mié 16/12 11:00 ← Hugo Peña: «¿cuánto cuesta el blanqueamiento ahora?»
- mié 16/12 11:00 → Hugo Peña: respuesta automática
- mié 16/12 11:02 ← Hugo Peña: «y hacen en cuotas?»
- mié 16/12 12:00 ← Juana Flores: «BAJA»
- mié 16/12 12:00 → Juana Flores: respuesta automática
- mié 16/12 13:10 ← Luis Vargas / Rosa Vargas: «gracias, ahí estaremos los dos»
- mié 16/12 13:10 → Luis Vargas / Rosa Vargas: respuesta automática
- jue 17/12 09:00 → Marco Antelo: plantilla recordatorio_cita
- jue 17/12 09:00 → Carlos No WhatsApp: plantilla feliz_cumple
- jue 17/12 10:40 · recepción le cambia la cita a Marco al martes 22/12 10:00 (lo llamó por teléfono)
- jue 17/12 16:20 · recepción agenda a Paola para mañana 17:00 (después de las 9)
- jue 17/12 17:00 → Paola Justiniano: plantilla recordatorio_cita
- jue 17/12 19:30 ← Marco Antelo: «Confirmo»
- jue 17/12 19:30 → Marco Antelo: respuesta automática
- dom 20/12 09:00 → Sonia Lunes: plantilla recordatorio_cita
- dom 20/12 09:30 ← Sonia Lunes: «Reprogramar»
- dom 20/12 09:30 → Sonia Lunes: respuesta automática
- lun 21/12 09:00 → Marco Antelo: plantilla recordatorio_cita

### Las conversaciones, como las ve cada paciente

(«_Responda BAJA…_» es el pie de la plantilla; lo que está entre corchetes son los botones.)

#### Ana Rojas (59170011111)

**mié 16/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Ana 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 jueves 17/12
> 🕐 15:30 h
> 🦷 Con Dra. Shirley
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

**mié 16/12 09:20 · Paciente**

> Confirmo

**mié 16/12 09:20 · Clínica (respuesta automática)**

> ¡Gracias Ana! Su cita queda confirmada. Lo esperamos en Ezequiel Spadental 🦷

#### Dora Méndez (59170022222)

**mié 16/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Dora 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 jueves 17/12
> 🕐 a confirmar
> 🦷 Con nuestro equipo
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

**mié 16/12 09:45 · Paciente**

> Reprogramar

**mié 16/12 09:45 · Clínica (respuesta automática)**

> Gracias por avisarnos. En un momento le escribimos desde el 77712345 para buscarle otro horario. 🦷

#### Luis Vargas / Rosa Vargas (59170033333)

**mié 16/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Luis 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 jueves 17/12
> 🕐 10:00 h
> 🦷 Con Dra. Mirna
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

**mié 16/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Rosa 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 jueves 17/12
> 🕐 11:00 h
> 🦷 Con Dra. Mirna
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

**mié 16/12 13:10 · Paciente**

> gracias, ahí estaremos los dos

**mié 16/12 13:10 · Clínica (respuesta automática)**

> Gracias por escribirnos 🙌 Este número es solo para recordatorios. Para consultas o turnos escríbanos al 77712345.

#### Elena Suárez (59170066666)

**mié 16/12 09:00 · Clínica (plantilla control_pendiente)**

> Hola Elena 😊 En Ezequiel Spadental notamos que ya le toca su limpieza (la última fue el 10/06/2026). ¿Quiere que le reservemos un horario?
> _Responda BAJA si no quiere recibir recordatorios._
> [ Quiero agendar ]  [ Ahora no ]

**mié 16/12 10:30 · Paciente**

> Quiero agendar

**mié 16/12 10:30 · Clínica (respuesta automática)**

> ¡Perfecto! Recepción le escribe desde el 77712345 para coordinar el día y la hora. 🦷

#### Hugo Peña (59170077777)

**mié 16/12 09:00 · Clínica (plantilla control_pendiente)**

> Hola Hugo 😊 En Ezequiel Spadental notamos que ya le toca su sesión de blanqueamiento (la última fue el 10/12/2025). ¿Quiere que le reservemos un horario?
> _Responda BAJA si no quiere recibir recordatorios._
> [ Quiero agendar ]  [ Ahora no ]

**mié 16/12 11:00 · Paciente**

> ¿cuánto cuesta el blanqueamiento ahora?

**mié 16/12 11:00 · Clínica (respuesta automática)**

> Gracias por escribirnos 🙌 Este número es solo para recordatorios. Para consultas o turnos escríbanos al 77712345.

**mié 16/12 11:02 · Paciente**

> y hacen en cuotas?

#### Juana Flores (59171011111)

**mié 16/12 09:00 · Clínica (plantilla feliz_cumple)**

> ¡Feliz cumpleaños, Juana! 🎂 Todo el equipo de Ezequiel Spadental le desea un día hermoso, lleno de sonrisas.
> _Responda BAJA si no quiere recibir estos mensajes._

**mié 16/12 12:00 · Paciente**

> BAJA

**mié 16/12 12:00 · Clínica (respuesta automática)**

> Listo, no le enviaremos más recordatorios automáticos. Para cualquier consulta escríbanos al 77712345.

#### Marco Antelo (59170044444)

**jue 17/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Marco 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 viernes 18/12
> 🕐 09:00 h
> 🦷 Con Dra. Mirna
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

**jue 17/12 19:30 · Paciente**

> Confirmo

**jue 17/12 19:30 · Clínica (respuesta automática)**

> Gracias Marco. Esa cita ya cambió: recepción le escribe desde el 77712345 para confirmarle el día y la hora. 🦷

**lun 21/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Marco 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 martes 22/12
> 🕐 10:00 h
> 🦷 Con Dra. Mirna
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

#### Carlos No WhatsApp (59171022222)

**jue 17/12 09:00 · Clínica (plantilla feliz_cumple)**

> ¡Feliz cumpleaños, Carlos! 🎂 Todo el equipo de Ezequiel Spadental le desea un día hermoso, lleno de sonrisas.
> _Responda BAJA si no quiere recibir estos mensajes._

#### Paola Justiniano (59170012121)

**jue 17/12 17:00 · Clínica (plantilla recordatorio_cita)**

> Hola Paola 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 viernes 18/12
> 🕐 17:00 h
> 🦷 Con Dra. Mirna
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

#### Sonia Lunes (59170055555)

**dom 20/12 09:00 · Clínica (plantilla recordatorio_cita)**

> Hola Sonia 👋
> Le recordamos su cita en Ezequiel Spadental:
> 📅 lunes 21/12
> 🕐 08:30 h
> 🦷 Con Dra. Mirna
> ¿Nos confirma que viene? Toque un botón.
> _Responda BAJA si no quiere recibir recordatorios._
> [ Confirmo ]  [ Reprogramar ]

**dom 20/12 09:30 · Paciente**

> Reprogramar

**dom 20/12 09:30 · Clínica (respuesta automática)**

> Gracias por avisarnos. En un momento le escribimos desde el 77712345 para buscarle otro horario. 🦷

### Lo que ve recepción en Citas del panel (al final de la semana)

| Cita | Paciente | Etiqueta del bot |
|---|---|---|
| 2026-12-17 (sin hora) | Dora Méndez | ↺ pidió reprogramar · llamala |
| 2026-12-17 10:00 | Luis Vargas | 🤖 avisada por WhatsApp |
| 2026-12-17 11:00 | Rosa Vargas | 🤖 avisada por WhatsApp |
| 2026-12-17 12:00 | Pedro Sin Celular | — |
| 2026-12-17 15:30 | Ana Rojas | ✅ confirmó por WhatsApp |
| 2026-12-17 16:00 | Tito Número Malo | — |
| 2026-12-18 17:00 | Paola Justiniano | 🤖 avisada por WhatsApp |
| 2026-12-21 08:30 | Sonia Lunes | ↺ pidió reprogramar · llamala |
| 2026-12-22 10:00 | Marco Antelo | 🤖 avisada por WhatsApp |
| 2026-12-23 17:00 | Gina Con Cita | — |

### La bandeja del bot (hoja «_WhatsApp»)

| Cuándo | Tipo | Paciente | Estado | Respuesta / detalle |
|---|---|---|---|---|
| mié 16/12 09:00 | cita | Ana Rojas | respondido | Confirmó ✅ |
| mié 16/12 09:00 | cita | Dora Méndez | respondido | Pidió reprogramar ↺ |
| mié 16/12 09:00 | cita | Luis Vargas | leido |  |
| mié 16/12 09:00 | cita | Rosa Vargas | enviado |  |
| mié 16/12 09:00 | control | Elena Suárez | respondido | Quiere agendar 📅 |
| mié 16/12 09:00 | control | Hugo Peña | enviado |  |
| mié 16/12 09:00 | cumple | Juana Flores | enviado |  |
| mié 16/12 11:00 | mensaje | Hugo Peña | recibido | ¿cuánto cuesta el blanqueamiento ahora? |
| mié 16/12 11:02 | mensaje | 59170077777 | recibido | y hacen en cuotas? |
| mié 16/12 12:00 | baja | Juana Flores | baja | BAJA |
| mié 16/12 13:10 | mensaje | Rosa Vargas | recibido | gracias, ahí estaremos los dos |
| jue 17/12 09:00 | cita | Marco Antelo | respondido | Tocó «Confirmo» pero la cita ya había cambiado |
| jue 17/12 09:00 | cumple | Carlos No WhatsApp | fallo | falló: Message undeliverable |
| jue 17/12 17:00 | cita | Paola Justiniano | enviado |  |
| dom 20/12 09:00 | cita | Sonia Lunes | respondido | Pidió reprogramar ↺ |
| lun 21/12 09:00 | cita | Marco Antelo | enviado |  |

### Quién NO recibió nada y por qué

- **Pedro Sin Celular**: no tiene celular cargado
- **Tito Número Malo**: celular «123» inválido: el bot no lo manda
- **Gina Con Cita**: le tocaba limpieza pero ya tiene cita agendada (23/12): no se le ofrece
- **Fito Limpieza Vieja**: su limpieza venció hace más de 30 días (fuera de la ventana): no se le escribe
- **Juana Flores (después del lunes)**: pidió BAJA: no recibe nada más

Total de mensajes que salieron: 12 plantillas + 8 respuestas automáticas.

Corridas con envíos: mié 16/12 09:00: 7 enviados, 0 errores, 0 para después · jue 17/12 09:00: 2 enviados, 0 errores, 0 para después · jue 17/12 17:00: 1 enviados, 0 errores, 0 para después · dom 20/12 09:00: 1 enviados, 0 errores, 0 para después · lun 21/12 09:00: 1 enviados, 0 errores, 0 para después

---

## 8 · Lo que encontramos en la simulación

| # | Qué pasó | ¿Problema? |
|---|---|---|
| H1 | **Luis y Rosa Vargas comparten celular** (familia): les llegaron **dos recordatorios separados** al mismo número, al mismo minuto. | Molesto pero correcto. Se podría juntar en uno solo. |
| H2 | Rosa contestó **«gracias, ahí estaremos los dos»** (texto, sin tocar el botón): el bot le respondió «este número es solo para recordatorios…» y **las citas no quedaron confirmadas**. | Sí: frío y se pierde una confirmación clara. |
| H3 | Hugo preguntó el precio y mandó otro mensaje 2 minutos después: el segundo quedó en la bandeja **sin nombre** (solo el número), y recepción solo lo ve si entra a Ajustes › Chatbot. | Sí: una consulta de venta puede quedar sin respuesta. |
| H4 | Sonia tiene cita el **lunes 8:30**: el recordatorio le llegó el **domingo**, pidió reprogramar el domingo y recepción recién lo ve el lunes, cuando falta poco para la cita. | Sí, para los lunes temprano. |
| H5 | Carlos no tiene WhatsApp: Meta devolvió «falló». En el panel **no queda marcado** que ese número no tiene WhatsApp. | Leve. |
| H6 | Elena tocó «Quiero agendar»: recepción tiene que escribirle, pero **no hay aviso** salvo la bandeja. | Igual que H3. |
| H7 | Respuesta a Ana: «Lo esperamos» (Ana es mujer). | Texto: mejor «Le esperamos» o «¡Los esperamos!». |
| H8 | Marco tocó «Confirmo» en el mensaje viejo después de que recepción le movió la cita: bien manejado. El día anterior a la nueva fecha recibió su nuevo recordatorio. | Funciona. |
| H9 | Paola fue agendada a las 16:20 para el día siguiente: recibió su recordatorio a las 17:00. | Funciona. |

## 9 · Opciones de mejora (para decidir)

Ordenadas por **valor para la clínica ÷ trabajo**. Ninguna está hecha todavía.

### A. Pocas horas, mucho valor
1. **«Mensajes para responder» en el panel** (H3, H6): un contador en 📅 Citas o en el inicio («3 pacientes
   esperan respuesta»), con nombre, qué pidió (reprogramar / quiere agendar / preguntó algo) y un botón que
   abre el WhatsApp de la clínica con el paciente y un mensaje listo. Y Sonri (el asistente del panel) lo avisa.
2. **Entender «sí», «ok», «confirmo», «ahí estaré», «gracias»** respondidos al recordatorio como confirmación
   (H2), y «no puedo», «cambiar», «otro día» como reprogramar. Lo dudoso queda para recepción. Así el
   paciente que escribe en vez de tocar el botón no recibe el «solo recordatorios».
3. **No mandar domingos; los lunes se avisan el sábado** (H4). Configurable: días en que la clínica atiende.
4. **Un solo recordatorio por celular** cuando hay varias citas de la familia el mismo día (H1): «Le recordamos
   las citas de Luis (10:00) y Rosa (11:00)…». Necesita una plantilla más.
5. **Textos**: «Le esperamos» en vez de «Lo esperamos» (H7); coma en «¡Gracias, Ana!».
6. **Marcar «sin WhatsApp»** en la ficha cuando Meta dice que el número no tiene (H5), para que recepción
   pida otro número.

### B. Valor alto, algo más de trabajo
7. **Recordatorio el mismo día** (2–3 horas antes), además del de la víspera, solo para quien no confirmó.
8. **Mensaje post-tratamiento** (utilidad): al día siguiente de una extracción, cirugía o implante, «¿Cómo se
   siente? Si tiene dolor fuerte o sangrado, escríbanos al…». Da cuidado y detecta problemas.
9. **Pedir reseña en Google** una vez después de una atención (Marketing): sube la reputación, sobre todo en
   Cosmetic.
10. **Recordatorio de cuotas / saldo** de un plan (Utilidad): delicado de tono; solo si la dueña quiere.
11. **Ubicación** en el recordatorio (botón con el mapa de la clínica), útil para pacientes nuevos.
12. **Que Sonri le muestre a la dueña un resumen semanal**: cuántos confirmaron, cuántos reprogramaron,
    cuántos no contestaron, inasistencias antes/después del bot.

### C. Para más adelante
13. **Reprogramar sin humano**: ofrecer 3 horarios libres como botones y agendar solo. Es lo más complejo
    (la agenda de cada doctora) y es fácil que falle; mejor medir primero cuántos piden reprogramar.
14. **Usar el número de siempre de la clínica** con la API y la app a la vez (Meta lo llama «coexistencia»):
    evitaría tener un número aparte. Hay que confirmar si está disponible en Bolivia y para este tipo de cuenta.

## 10 · Riesgos con Meta que conviene revisar

- **Consentimiento (opt-in):** la política de WhatsApp exige que el paciente haya aceptado recibir mensajes de
  la clínica. Hoy el panel **no guarda** ese consentimiento. Opción: una casilla «acepta WhatsApp» en la ficha,
  o una frase en la ficha de ingreso en papel.
- **Calidad del número:** si muchos pacientes bloquean o reportan, Meta baja la calificación y limita los
  envíos. Por eso: empezar con tope bajo, solo citas al principio, y BAJA siempre a mano.
- **Plantillas de Marketing** (control y cumpleaños): Meta limita cuántos mensajes de marketing recibe cada
  persona, así que algunos pueden no llegar. Cuestan más que los de Utilidad (precios de Meta por país y
  categoría: conviene revisarlos antes de encender).
- **Límite inicial de envíos** de un número nuevo (Meta lo sube con el tiempo y la verificación del negocio).

## 11 · Preguntas concretas para el revisor

1. ¿Ves algún caso en las reglas (sección 4) donde un paciente reciba algo que no debería, o no reciba algo
   que sí debería?
2. ¿Los textos de las plantillas tienen chances de que Meta los rechace o los pase de Utilidad a Marketing?
   ¿Cómo los mejorarías sin perder el tono (usted, cercano, sin sonar a publicidad)?
3. ¿El trato de «usted» está bien para Bolivia en una clínica de clase media (Spa) y una premium (Cosmetic),
   o conviene distinto en cada una?
4. ¿Cuáles 3 mejoras de la sección 9 harías primero y por qué?
5. Para entender «sí / ok / ahí estaré» como confirmación (mejora 2): ¿qué frases de pacientes bolivianos
   agregarías, y cuáles son peligrosas (pueden significar otra cosa)?
6. ¿Qué nos falta para cumplir bien con la política de WhatsApp Business (consentimiento, baja, horarios,
   datos de salud)?
7. ¿Algún riesgo de privacidad por mandar por WhatsApp el nombre de la doctora y el día/hora de la cita?
