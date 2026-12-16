#!/bin/sh
# 1) Copia chatbot/bot-panel.gs al final del Apps Script de cada panel (reemplaza el bloque anterior, si estaba).
# 2) Arma el código del proyecto del bot de cada clínica: el código del panel + chatbot/bot.gs.
#    Resultado: chatbot/dist/bot-spa.gs y chatbot/dist/bot-cos.gs (se pegan enteros en el proyecto del bot).
set -e
cd "$(dirname "$0")"
MARCA='CHATBOT DE WHATSAPP · lo que ve y decide el panel'
for f in ../google-apps-script-pacientes.gs ../cosmetic/google-apps-script-pacientes.gs; do
  n=$(grep -n "$MARCA" "$f" | head -1 | cut -d: -f1)
  # se corta antes del bloque y se sacan las líneas en blanco del final (así correrlo dos veces no cambia nada)
  if [ -n "$n" ]; then head -n $((n - 2)) "$f"; else cat "$f"; fi | awk 'NF{for(;b>0;b--)print "";print;next}{b++}' > "$f.tmp"
  cat bot-panel.gs >> "$f.tmp" && mv "$f.tmp" "$f"
done
mkdir -p dist
{ cat ../google-apps-script-pacientes.gs; cat bot.gs; } > dist/bot-spa.gs
{ cat ../cosmetic/google-apps-script-pacientes.gs; cat bot.gs; } > dist/bot-cos.gs
for f in ../google-apps-script-pacientes.gs ../cosmetic/google-apps-script-pacientes.gs dist/bot-spa.gs dist/bot-cos.gs; do node --check "$f" 2>/dev/null || { cp "$f" /tmp/chk.js; node --check /tmp/chk.js; }; done
echo "listo: bloque del panel al día en los dos .gs; dist/bot-spa.gs y dist/bot-cos.gs"
