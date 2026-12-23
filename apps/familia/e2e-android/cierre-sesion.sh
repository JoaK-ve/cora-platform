#!/usr/bin/env bash
# CORA — Cerrar sesión en Familia (0.10.0): ese móvil deja de recibir avisos, con y sin conexión, y
# vuelve a recibirlos al entrar otra vez. La carga run.sh (usa sus funciones), al final del recorrido
# completo o sola (E2E_SOLO=sesion). Los avisos son reales, de Google.

[[ -n "${FCM_SERVICE_ACCOUNT:-}" ]] || { echo "Falta el secreto FCM_SERVICE_ACCOUNT: prueba NO VERIFICABLE"; exit 1; }
ACTUAL="select t.token from public.push_tokens t join auth.users u on u.id = t.user_id where u.email = '$EMAIL'"
# Token de la cuenta en el servidor, en FTOKEN; falla si no aparece en 60 s.
token_familia() {
  FTOKEN=""
  for _ in $(seq 1 30); do
    FTOKEN=$(psql_e2e "$ACTUAL order by t.updated_at desc limit 1")
    [[ -n "$FTOKEN" ]] && return 0
    sleep 2
  done
  echo "Familia no registró su token"; exit 1
}
sin_token() {
  for _ in $(seq 1 25); do
    [[ -z "$(psql_e2e "$ACTUAL")" ]] && return 0
    sleep 2
  done
  return 1
}
pantalla_roja() { adb shell dumpsys activity activities | grep -q "SosAlarmActivity"; }
avisos_familia() { adb shell dumpsys notification | grep -c "NotificationRecord.*$FAM" || true; }
descartados() { adb logcat -d -s CoraAlarm:I | grep -c "aviso descartado: sesión cerrada" || true; }
# Manda un SOS real con la app cerrada y la pantalla apagada: tiene que llegar y descartarse.
no_avisa() {
  local avisos antes
  adb shell input keyevent KEYCODE_HOME; sleep 2
  adb shell am kill "$FAM" || true
  adb shell input keyevent KEYCODE_SLEEP; sleep 2
  pantalla_roja && { echo "Ya había una pantalla roja antes del aviso"; exit 1; }
  avisos=$(avisos_familia); antes=$(descartados)
  node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$FTOKEN"
  for _ in $(seq 1 30); do
    (( $(descartados) >= antes + 2 )) && break
    sleep 2
  done
  # Son dos mensajes: el visible y el de la alarma.
  (( $(descartados) >= antes + 2 )) || { adb logcat -d -s CoraAlarm:I | tail -20; echo "Los avisos no llegaron a descartarse"; exit 1; }
  sleep 3
  pantalla_roja && { echo "Con la sesión cerrada salió la pantalla roja"; exit 1; }
  [[ "$(avisos_familia)" == "$avisos" ]] || { echo "Con la sesión cerrada salió un aviso"; exit 1; }
  despertar
}

step "Cerrar sesión en Familia: el servidor da de baja el móvil y un SOS ya no avisa"
despertar
adb shell am start -n "$FAM/.MainActivity" >/dev/null
token_familia
flow 29-familia-cerrar-sesion
sin_token || { echo "El servidor sigue teniendo el token tras cerrar sesión"; exit 1; }
no_avisa
echo "Sesión cerrada con conexión: dado de baja y sin avisos: OK"

step "Volver a entrar en Familia: los SOS vuelven a sonar"
curl -s -X DELETE "$MAILPIT/api/v1/messages" >/dev/null
flow 30-familia-volver-a-entrar -e EMAIL="$EMAIL"
CODE=$(otp)
flow 31-familia-codigo -e OTP="$CODE"
token_familia
adb shell input keyevent KEYCODE_HOME; sleep 2
adb shell input keyevent KEYCODE_SLEEP; sleep 2
node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$FTOKEN" | tee "$OUT/fcm-vuelve.txt"
ok=""
for _ in $(seq 1 30); do sleep 2; pantalla_roja && { ok=1; break; }; done
[[ -n "$ok" ]] || { adb logcat -d -s CoraAlarm:I | tail -20; echo "Tras volver a entrar, el SOS no abre la pantalla roja"; exit 1; }
node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$FTOKEN" quitar "$(sed -n 's/^alert_id //p' "$OUT/fcm-vuelve.txt")"
for _ in $(seq 1 15); do sleep 2; pantalla_roja || break; done
echo "Al volver a entrar, el SOS vuelve a sonar: OK"

step "Cerrar sesión sin conexión: no avisa desde ese momento y se da de baja al volver la red"
despertar
# Se para también la entrada del servidor: quitar el túnel no corta las conexiones ya abiertas.
adb reverse --remove tcp:54321
docker stop supabase_kong_cora-mvp >/dev/null
flow 29-familia-cerrar-sesion
[[ -n "$(psql_e2e "$ACTUAL")" ]] || { echo "Sin conexión no debería haberse dado de baja todavía"; exit 1; }
no_avisa
docker start supabase_kong_cora-mvp >/dev/null
adb reverse tcp:54321 tcp:54321
adb shell am start -n "$FAM/.MainActivity" >/dev/null
sin_token || { echo "Al volver la conexión no se dio de baja"; exit 1; }
echo "Sesión cerrada sin conexión: sin avisos y dado de baja al volver: OK"
