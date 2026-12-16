# Plantillas para cargar en Meta (WhatsApp Manager › Plantillas de mensajes)

Meta solo deja que la clínica **escriba primero** con una plantilla aprobada. Se cargan una vez,
Meta las revisa (de minutos a un día) y el bot las usa con los datos de cada paciente.
Cargá las cuatro **en español (es)**, con estos nombres exactos (en minúsculas y con guion bajo):

| Nombre | Categoría | Para qué |
|---|---|---|
| `recordatorio_cita` | **Utilidad** | La cita (el día antes; la del lunes, el sábado), con «Confirmo» / «Reprogramar» / «Recepción» |
| `propuesta_control` | Marketing (Meta suele ponerla ahí) | Le toca limpieza o blanqueamiento: le propone **un día y una hora libres** |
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
