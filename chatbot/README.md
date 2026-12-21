# 🤖 Chatbot de WhatsApp de las clínicas

Le escribe solo a los pacientes del panel, desde **un número nuevo de WhatsApp de la clínica** (la API
oficial de Meta, sin riesgo de bloqueo):

- **📅 Citas de mañana** → el paciente toca **«Confirmo»**, **«Reprogramar»** o **«Recepción»**. Lo que toca aparece en
  📅 Citas del panel («✅ confirmó por WhatsApp» / «↺ pidió reprogramar · llamala»). La cita del lunes se avisa
  el **sábado** (el domingo el bot no escribe), siempre con la fecha exacta.
- **🪥 Limpieza** (también al que se arregló una caries) → la invitación `invitacion_limpieza`, de vos: «Hace 6 meses
  te hiciste tu limpieza / tu curación…», para qué sirve, cada 6 meses y «¿Te gustaría agendar? Vos elegís el día y la
  hora». **No propone fecha**: «Sí, quiero agendar» le muestra la lista de horarios libres y él elige (o «Que me escriba
  recepción») / «Ahora no».
- **✨ Blanqueamiento** → le **propone un día y una hora libres** de la agenda (los días y horas se
  eligen en Ajustes). «Sí, me sirve» / «Otro horario» (lista de horarios libres) / «Ahora no».
- En los dos el bot **no agenda**: recepción lo agenda con un toque desde 📅 Citas › «Por responder». No le escribe a
  quien ya tiene una cita.
- **🎂 Cumpleaños** → un saludo el mismo día (el del domingo, el lunes).
- **Lo que escriben** → «confirmo», «ahí estaré», «los dos» confirman; «no puedo» pide reprogramar; «sí», «ok» o
  «gracias» → le pregunta una vez con botones; «dolor», «sangra», «se me rompió» → 🚨 urgente para recepción.
- **📅 Citas › «Por responder»** → lo que hay que contestar: urgente, reprogramar, turnos aceptados, quiere
  agendar, mensajes y números sin WhatsApp. Se va solo al agendar o al marcar la cita contactada; lo demás con «✓ Listo».

Reglas que no se pueden saltar: **un mensaje por paciente por día**, nunca repite el mismo aviso, solo de
8 a 20 (hora de Bolivia) y nunca el domingo, un máximo por día, y quien escribe **BAJA** no recibe nunca más.
Si Meta avisa que el paciente no quiere promociones (error 131050), desde ahí solo le llegan las citas; si el número
no tiene WhatsApp (131026), no se reintenta y aparece en «Por responder» para revisar el celular.

## Cómo está armado (y por qué)

```
Panel (Ajustes › Chatbot) ──► Apps Script del PANEL ──► planilla (hojas «_Bot» y «_WhatsApp»)
                                                              ▲
Activador (cada hora) ──► Apps Script del BOT (proyecto aparte) ┤──► Meta (WhatsApp) ──► paciente
                                                              │
paciente toca un botón ──► Meta ──► Relé (Cloudflare) ──► Apps Script del BOT
```

- El **Apps Script del panel no pide permisos nuevos** (solo lee y escribe la planilla). Mandar mensajes
  necesita permisos que, si se los agregáramos al del panel, obligarían a re-autorizarlo y lo dejarían
  caído mientras tanto. Por eso el bot es **otro proyecto** que usa la misma planilla.
- **El token de Meta vive solo en el proyecto del bot** (Propiedades del script). Nunca en el panel, en
  la planilla ni en GitHub.
- **El bot nunca escribe en la hoja de atenciones** (ni en cobros, ni en citas). Todo lo suyo va a la hoja
  `_WhatsApp` (que escribe solo él) y el panel, al listar, calcula de ahí qué cita se avisó, confirmó o pidió
  reprogramar. Así no puede pisar un cobro aunque la recepción esté guardando al mismo tiempo.
- Antes de llamar a Meta, cada envío queda anotado como «saliendo»: si algo se corta en el medio, ese aviso
  no se repite nunca (mejor uno de menos que uno repetido).
- Meta no puede avisarle directo a Apps Script (pide una dirección sin redirecciones y que verifique su
  firma), así que en el medio hay un **relé gratis en Cloudflare** (`worker.js`) que no guarda nada.

## Archivos

| Archivo | Qué es |
|---|---|
| `bot-panel.gs` | Lo que ve y decide el panel (quién recibe qué, la bandeja, los ajustes). `armar.sh` lo copia al final de los dos Apps Script de los paneles. |
| `bot.gs` | Lo que manda y recibe (solo va en el proyecto del bot). |
| `dist/bot-spa.gs`, `dist/bot-cos.gs` | El código completo del proyecto del bot de cada clínica (panel + bot). **Esto es lo que se pega.** |
| `dist/appsscript.json` | El manifiesto del proyecto del bot. |
| `worker.js` | El relé de Cloudflare. |
| `plantillas-meta.md` | Los textos para cargar en Meta. |
| `armar.sh` | Vuelve a armar todo después de cambiar `bot-panel.gs` o `bot.gs`. |

---

## Paso a paso (una sola vez)

> Hacelo en este orden. Hasta el paso 7 **no se le escribe a ningún paciente**.

### 1 · Los números nuevos (uno por clínica)

- **Dos números** (chip o **eSIM**, da igual): uno para Spa y otro para Cosmetic, así los pacientes no se mezclan.
- Ninguno puede estar usando WhatsApp ni WhatsApp Business en un celular (si lo está, borrá esa cuenta primero).
- Cada uno tiene que poder recibir un SMS o una llamada para el código de verificación.

### 2 · La app en Meta

Cada clínica es un negocio distinto en Meta, así que va **una app por clínica**:
- **Spa** → la app **SPA DENTAL** (negocio «Clinica Dental Ezequiel»).
- **Cosmetic** → una app nueva (**Crear app › Conectarte con clientes por WhatsApp**, negocio «Cosmetic Dental
  and Face Center»). La «Conversions API Application» no sirve: es solo de token.

En cada app:
1. **Casos de uso › Conectar en WhatsApp › Configuración de la API › Generar token de acceso**: crea la cuenta
   de WhatsApp Business del negocio (con un número de prueba de Meta, que no se usa).
2. Más abajo, **Agregar número de teléfono**: el número nuevo de esa clínica (nombre visible «Ezequiel
   Spadental» o «Cosmetic Dental & Face Center»), con la verificación por SMS o llamada.
3. Anotá el **Identificador del número de teléfono** (Phone number ID) de cada uno: va en el bot de su clínica.
   El relé necesita la **clave secreta de las dos apps** (`APP_SECRET`).
4. **Registrar el número** (si en WhatsApp Manager › Números sale «Pendiente»): se hace por la API,
   `POST /{phone-id}/register` con `messaging_product=whatsapp` y un PIN de 6 cifras. Lo hace Claude con el
   token del paso 3. El PIN se cambia después en **WhatsApp Manager › Números › Configuración › Verificación en
   dos pasos**. Tiene que quedar **Conectado**.
5. **Suscribir la cuenta de WhatsApp a la app**: `POST /{waba-id}/subscribed_apps` (también Claude). Sin esto,
   Meta no manda los mensajes al webhook aunque esté configurado.
6. En **WhatsApp Manager › Configuración de pagos** cargá una tarjeta **en esa cuenta de WhatsApp** (no alcanza
   con la de la cuenta publicitaria). Sin tarjeta, Meta acepta las plantillas pero **no las entrega**; los
   textos dentro de las 24 h de que el paciente escribió sí llegan. Ver «Costos» abajo.
7. **No hace falta publicar la app** (pasarla a «Activo»): en desarrollo, los webhooks llegan igual de números
   que no son administradores.

### 3 · El token permanente

1. **business.facebook.com › Configuración › Usuarios del sistema › Agregar** (rol Administrador).
2. **Asignar activos**: la app (control total) y la cuenta de WhatsApp (control total).
3. **Generar token** › elegí la app › vencimiento **Nunca** › permisos `whatsapp_business_messaging` y
   `whatsapp_business_management`.
4. Copialo a un lugar seguro. **No lo mandes por chat ni lo pegues en el panel.**

### 4 · Las plantillas

Las cuatro de [`plantillas-meta.md`](plantillas-meta.md). Las puede cargar Claude por la API con el token del
paso 3 (se guarda en un formulario seguro, nunca en el chat), o a mano en **WhatsApp Manager › Plantillas de
mensajes**. Mientras Meta las revisa, seguí con lo demás.

### 5 · El proyecto del bot (uno por clínica)

Para **Spa** (después lo mismo para Cosmetic con `bot-cos.gs`):

1. Entrá a **script.google.com › Nuevo proyecto**. Ponele de nombre «Bot WhatsApp · Spa».
2. Borrá lo que trae `Código.gs` y pegá **todo** `chatbot/dist/bot-spa.gs`. Guardá.
3. **Configuración del proyecto** (el engranaje) › tildá «Mostrar el archivo de manifiesto» › volvé al
   editor › abrí `appsscript.json` y reemplazalo por `chatbot/dist/appsscript.json`. **Importante**: pone la
   zona horaria de Bolivia; sin eso las fechas se leen corridas un día (`instalarBot` no instala si falta).
4. **Configuración del proyecto › Propiedades del script › Agregar**:

   | Propiedad | Valor |
   |---|---|
   | `SHEET_ID` | El ID de la planilla de la clínica (lo que está entre `/d/` y `/edit` en su dirección) |
   | `WA_TOKEN` | El token del paso 3 |
   | `WA_PHONE_ID` | El Phone number ID del paso 2 |
   | `WA_RELAY_SECRET` | Una palabra larga inventada (la misma va en el relé, paso 6) |
   | `WA_PRINCIPAL` | `si` (cada clínica tiene su número, así que cada una contesta lo suyo). Vale `si`, `sí` o `Si`; cualquier otra cosa = no contesta los mensajes sueltos |

5. Arriba, elegí la función **`instalarBot`** › **Ejecutar** (si no aparece en la lista: **＋ › Secuencia de
   comandos**, archivo «Instalar» con `function instalar(){ instalarBot(); }`, y ejecutá `instalar`). Google pide
   permisos (planilla, conectarse a Meta y activadores): **aceptá**. En el registro tiene que decir «Bot
   instalado…» y «token OK · número OK · secreto del relé OK · WA_PRINCIPAL si». **Sin `SHEET_ID` no instala
   nada** (antes creaba una planilla nueva vacía).
6. **Implementar › Nueva implementación › Aplicación web** · Ejecutar como **Yo** · Acceso **Cualquier
   usuario** › Implementar. Copiá la **URL** (termina en `/exec`).

### 6 · El relé (Cloudflare, gratis)

1. **dash.cloudflare.com** (cuenta gratis) › **Workers & Pages › Crear › Worker** › nombre `rele-whatsapp` ›
   Implementar › **Editar código** › pegá todo `chatbot/worker.js` › Implementar.
2. En el Worker: **Configuración › Variables y secretos**:

   | Nombre | Tipo | Valor |
   |---|---|---|
   | `VERIFY_TOKEN` | Secreto | Otra palabra inventada |
   | `APP_SECRET` | Secreto | Meta › cada app › Configuración de la app › Básica › **Clave secreta de la app**. Las dos, separadas por coma: `claveSpa,claveCosmetic` |
   | `RELAY_SECRET` | Secreto | La misma palabra que `WA_RELAY_SECRET` |
   | `DESTINOS` | Texto | `{"<Phone ID de Spa>": ["<URL /exec del bot de Spa>"], "<Phone ID de Cosmetic>": ["<URL /exec del bot de Cosmetic>"]}` |

3. Copiá la dirección del Worker (`https://rele-whatsapp.<tu-cuenta>.workers.dev`).
4. Meta › **en cada app** › **Casos de uso › Conectar en WhatsApp › Personalizar › Configuración** (ojo: no el
   webhook de «Usuario» del panel de la app, ese no tiene `messages`) › **Webhook › Editar**: URL = la del
   Worker, Token de verificación = `VERIFY_TOKEN` › Verificar y guardar. Más abajo, en los campos, suscribí
   **`messages`**.
5. Política de privacidad (Meta la pide en la app): `https://eduardoxyz22-maker.github.io/SPADENTAL/privacidad.html`.

### 7 · Probar sin riesgo, y recién ahí encender

Antes: publicar la versión nueva del **Apps Script del panel** (trae «Chatbot de WhatsApp» y deja en la hoja
`_Bot` el nombre de la clínica y los meses de limpieza que el bot usa). Después, en el panel, como dueña:
**⚙️ Ajustes › Pacientes y mensajes › Chatbot de WhatsApp** (abrirlo una vez ya copia esos Ajustes).

1. **Simulación** (unos días): no manda nada; en «Lo último» queda qué habría mandado y a quién.
   Revisá que tenga sentido (nombres, días, quién recibe).
2. **Prueba**: poné **tu número** en «Tu número de prueba». Manda como mucho 5 mensajes, **todos a tu
   número**, y el bot **solo te contesta a vos** (si otra persona escribe, queda anotado pero no recibe nada).
   Tocá «Confirmo»: en la pestaña **🤖 Bot** aparece «Confirmó ✅» (en prueba no cambia la cita real).
   También podés ejecutar `probarBot` en el editor del bot: manda una cita de ejemplo a tu número (y queda en
   la pestaña 🤖 Bot).
3. **Encendido**: desde la hora elegida (hoy mismo, si ya pasó) les escribe a los pacientes. Revisa cada hora
   hasta las 20, así una cita para mañana que se agenda a la tarde también recibe su aviso.

Para apagarlo en cualquier momento: **Apagado** y Guardar. Efecto inmediato.

---

## El día a día

- **Recepción** mira 📅 Citas: «↺ pidió reprogramar · llamala» = hay que llamarla. «✅ confirmó» = viene.
- La pestaña **🤖 Bot** muestra cada conversación (lo que mandó el bot y lo que contestó el paciente, en orden),
  cuántas resolvió solo y cuántas esperan a recepción. «Por responder» es lo mismo que en 📅 Citas; desde ahí:
  Agendar, Abrir paciente, Escribirle (WhatsApp de la clínica) y Listo.
- En **Ajustes › Chatbot › Lo último** se ve qué salió, qué llegó, qué leyeron y qué contestaron.
- Si un paciente le escribe otra cosa al número del bot, le contesta una vez que escriba al número de la
  clínica (el que pongas en «Número de la clínica para escribir») y queda anotado en «Lo último».

## 🧠 Claude lee y contesta (fase 2, como en Multiespumas)

Lo que el paciente escribe y el bot no entiende con sus reglas fijas lo lee **Claude** (la IA de Anthropic) con los
datos de ESE paciente (sus citas, su última atención) y lo hablado en las últimas 24 h, y le contesta. En la
pestaña 🤖 Bot aparece al medio lo que entendió (🧠). Si con la respuesta quedó resuelto (preguntó a qué hora es
su cita, agradeció), la tarjeta dice «🤖 Lo resolvió el bot»; si hace falta una persona (agendar, cambiar, un
precio, una queja), va a «Por responder». Lo urgente (dolor, sangrado), BAJA, los botones y confirmar o
reprogramar la cita del recordatorio siguen con las reglas fijas: ahí Claude no interviene.

🚫 Claude **no** agenda, ni mueve, ni cancela, ni confirma citas, ni da diagnósticos, remedios ni precios: deriva a
recepción. Si algo sale mal (sin clave, sin crédito, no contesta, tope del día) sale la respuesta fija de siempre.

**Encenderlo** (en el proyecto «Bot WhatsApp · Spa» › ⚙️ Configuración del proyecto › Propiedades del script;
la clave NUNCA en el chat ni en el código):

| Propiedad | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | la clave de https://console.anthropic.com (Settings › API keys) |
| `IA_ACTIVA` | `sí` (vacío = apagado, como antes) |
| `IA_SOLO` | `62166628` para probar solo con tu número; después se borra y contesta a todos |
| `IA_INFO` | (opcional) dirección, horario de atención y cómo llegar: lo que Claude puede contar |

Opcionales: `IA_MODELO` (de fábrica `claude-opus-5-5`), `IA_ESFUERZO` (`low`), `IA_TOPE_DIA` (150 consultas por día),
`IA_MAX_NUMERO` (8 por número por día). Para ver cómo contesta sin mandarle nada a nadie: elegí la función
**`probarAsistente`** arriba y tocá ▶ Ejecutar (mirá el registro). El registro muestra cuánto costó cada respuesta;
se calcula unos 2 centavos de dólar por mensaje (con el tope de 150 por día, como mucho unos 3 dólares al día). La política de privacidad ya lo cuenta.

## Costos

Meta cobra **por mensaje enviado con plantilla**, según la categoría y el país del paciente:
**Utilidad** (la cita de mañana) es la más barata; **Marketing** (controles y cumpleaños) cuesta más.
Los precios vigentes para Bolivia están en WhatsApp Manager › Información de precios. Para gastar menos:
dejá solo «Citas de mañana» encendido, y bajá el «Máximo por día».

## Consentimiento

Meta exige que el paciente haya aceptado recibir mensajes de la clínica por WhatsApp. Lo más simple:
que recepción lo pregunte al registrar («¿Le podemos mandar recordatorios por WhatsApp?») y que todos los
mensajes digan cómo darse de baja (ya lo dicen: «Responda BAJA…»). Quien pide la baja queda en la lista y
el bot no le escribe más.

## Cuando se cambia el código

- Cambios en `bot-panel.gs` o `bot.gs` → `sh chatbot/armar.sh` (actualiza los dos Apps Script de los
  paneles y `dist/`), pruebas (`tests/auditoria/e2e-bot.js`, `e2e-bot-fase1.js`, `e2e-bot-panel.js`, `e2e-bot-tab.js`, `e2e-bot-claude.js`, `e2e-bot-foto.js`, `e2e-bot-rele.mjs`), y
  publicar: el bot de la Spa sale solo con la rama `publicar-apps-script` (trabajo «publicar-bot»: lo encuentra por
  su nombre, «Bot WhatsApp · Spa», y lo pone en su misma implementación). Si no, pegar `dist/bot-*.gs` a mano
  (**Implementar › Administrar implementaciones › editar › Nueva versión**, así la URL no cambia).
- Cuando se publica una versión nueva del Apps Script del panel, conviene volver a pegar también el del
  bot, para que lean la planilla igual.
