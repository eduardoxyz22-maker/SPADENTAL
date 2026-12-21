# Plantillas para cargar en Meta (WhatsApp Manager › Plantillas de mensajes)

Meta solo deja que la clínica **escriba primero** con una plantilla aprobada. Se cargan una vez,
Meta las revisa (de minutos a un día) y el bot las usa con los datos de cada paciente.
Cargá las cinco **en español (es)**, con estos nombres exactos (en minúsculas y con guion bajo):

| Nombre | Categoría | Para qué |
|---|---|---|
| `recordatorio_cita` | **Utilidad** | La cita (el día antes; la del lunes, el sábado), con «Confirmo» / «Reprogramar» / «Recepción» |
| `invitacion_limpieza` | Marketing | Le toca la limpieza: le recuerda qué se hizo y hace cuánto, y le pregunta si quiere agendar (**él elige** día y hora) |
| `propuesta_control` | Marketing (Meta suele ponerla ahí) | Le toca blanqueamiento: le propone **un día y una hora libres** |
| `control_pendiente` | Marketing | Lo mismo, pero sin turno (cuando no queda ningún horario libre para proponer) |
| `feliz_cumple` | Marketing | Saludo de cumpleaños |

Los `{{1}}`, `{{2}}`… los completa el bot. Meta pide un **ejemplo** para cada uno: usá los de la tabla.
Ningún texto dice «mañana» ni el nombre de la doctora: el día va siempre con fecha («lunes 21/12»).

---

## 1 · `recordatorio_cita` — Utilidad

**Cuerpo:**

```
Hola {{1}} 👋
Le recordamos su cita en {{2}}:
📅 {{3}}
🕐 {{4}}
¿Nos confirma que viene? Toque un botón.
```

**Pie de página:** `Responda BAJA si no quiere recibir recordatorios.`

**Botones** (tipo «Respuesta rápida», en este orden):
1. `Confirmo`
2. `Reprogramar`
3. `Recepción`

| Variable | Qué pone el bot | Ejemplo para Meta |
|---|---|---|
| {{1}} | Primer nombre | Ana |
| {{2}} | Nombre de la clínica (el de Ajustes) | Ezequiel Spadental |
| {{3}} | Día, con fecha | lunes 21/12 |
| {{4}} | Hora (o «a confirmar») | 15:30 h |

## 1b · `invitacion_limpieza` — Marketing (21/12/2026)

El dueño eligió este texto: «dar fecha y hora es muy invasivo, que él elija». Va **de vos**, y lo que el bot
contesta después también. Sirve para los que se hicieron una limpieza y para los que se arreglaron una caries
(«tu curación»), a los 6 meses de lo último que se hicieron.

**Cuerpo:**

```
Hola {{1}} 😊 Hace {{2}} te hiciste {{3}} en {{4}}.
Es buen momento para una limpieza de control: cuida tu boca y ayuda a mantener tus encías sanas. Lo ideal es hacerse una limpieza cada 6 meses.
¿Te gustaría agendar tu limpieza? Vos elegís el día y la hora.
```

**Pie de página:** `Respondé BAJA si no querés más mensajes.`

**Botones** (tipo «Respuesta rápida», en este orden):
1. `Sí, quiero agendar`
2. `Ahora no`

| Variable | Qué pone el bot | Ejemplo para Meta |
|---|---|---|
| {{1}} | Primer nombre | Ana |
| {{2}} | Hace cuánto fue lo último | 6 meses |
| {{3}} | `tu limpieza` o `tu curación` (si lo último fue arreglar una caries) | tu limpieza |
| {{4}} | Nombre de la clínica (Ajustes) | Ezequiel SpaDental |

Si toca **«Sí, quiero agendar»**, el bot le manda la lista de horarios libres de los próximos días
(«¡Genial, Ana! 🙌 … Elegí el que te quede mejor») y al final «Que me escriba recepción». Lo que elige queda en
📅 «Por responder» para que recepción lo agende: el bot nunca escribe la cita.

⚠️ **El bot no debe publicarse con esta versión hasta que Meta apruebe la plantilla**: si no existe, Meta
rechaza el envío (error 132001), la fila queda «error» y el bot lo vuelve a intentar cada día, sin que le llegue nada. Para volver al turno propuesto, se vacía el nombre en la hoja «_Bot»
(`plantillas` › `limpieza`: `""`).

---

## 2 · `propuesta_control` — Marketing

**Cuerpo:**

```
Hola {{1}} 😊 En {{2}} ya le toca su {{3}}. Tenemos libre el {{4}} a las {{5}}. ¿Le sirve ese horario?
```

**Pie de página:** `Responda BAJA si no quiere recibir recordatorios.`

**Botones** (Respuesta rápida, en este orden):
1. `Sí, me sirve`
2. `Otro horario`
3. `Ahora no`

| Variable | Qué pone el bot | Ejemplo para Meta |
|---|---|---|
| {{1}} | Primer nombre | Ana |
| {{2}} | Clínica | Ezequiel Spadental |
| {{3}} | «limpieza» o «sesión de blanqueamiento» | limpieza |
| {{4}} | Día, con fecha | martes 22/12 |
| {{5}} | Hora | 10:00 h |

Qué pasa con cada botón: «Sí, me sirve» → el bot le dice que **recepción le confirma** y aparece en 📅 Citas ›
«Por responder» con el botón «📅 Agendar» ya completo. «Otro horario» → le manda una lista con los próximos
horarios libres (y «Que me escriba recepción»). «Ahora no» → no se le insiste.

## 2b · `control_pendiente` — Marketing (sin turno)

**Cuerpo:**

```
Hola {{1}} 😊 En {{2}} ya le toca su {{3}}. ¿Quiere que le reservemos un horario?
```

**Pie de página:** `Responda BAJA si no quiere recibir recordatorios.`

**Botones** (Respuesta rápida):
1. `Quiero agendar`
2. `Ahora no`

| Variable | Qué pone el bot | Ejemplo para Meta |
|---|---|---|
| {{1}} | Primer nombre | Ana |
| {{2}} | Clínica | Ezequiel Spadental |
| {{3}} | «limpieza» o «sesión de blanqueamiento» | limpieza |

## 3 · `feliz_cumple` — Marketing

**Cuerpo:**

```
¡Feliz cumpleaños, {{1}}! 🎂 Todo el equipo de {{2}} le desea un día hermoso, lleno de sonrisas.
```

**Pie de página:** `Responda BAJA si no quiere recibir estos mensajes.`

Sin botones.

| Variable | Qué pone el bot | Ejemplo para Meta |
|---|---|---|
| {{1}} | Primer nombre | Ana |
| {{2}} | Clínica | Cosmetic Dental & Face Center |

---

**Si Meta rechaza una:** casi siempre es por el texto (muy promocional para «Utilidad», o una variable al
principio/final). Cambiá una palabra y mandala de nuevo; si le cambiás el **nombre**, avisá para
ponerlo igual en el bot (hoja `_Bot`, fila `plantillas`).

**Mientras no estén aprobadas**, el bot en modo Prueba o Encendido anota «no salió · Template name does not
exist» en ⚙️ Ajustes › Chatbot › Lo último. No le llega nada al paciente. Los controles y cumpleaños se
vuelven a intentar al otro día; una cita de mañana que no salió **no** se reintenta (recepción la ve sin
«ya le avisamos» y la avisa a mano, como siempre). Por eso: primero que Meta apruebe, después «Encendido».
