#!/usr/bin/env bash
# CORA — Parte de medicación (0.9.0; formulario con reloj, tratamientos e Inicio desde 0.10.0) del recorrido E2E. La carga run.sh (usa sus funciones), tanto en el
# recorrido completo como en la ejecución corta (E2E_SOLO=medicacion).

adb logcat -G 16M || true
captura() { echo "CAPTURA-INICIO $(basename "$1")"; base64 -w 4000 "$1"; echo "CAPTURA-FIN"; }
step "Medicación: dos medicinas a la misma hora en Familia → alarma del propio móvil, pantalla apagada, sin la app y sin conexión"
adb shell appops set "$PROT" SYSTEM_ALERT_WINDOW deny || true
adb shell dumpsys package "$PROT" | grep -A1 "USE_EXACT_ALARM" | grep -q "granted=true" \
  || { echo "Protegido no tiene permiso de alarmas exactas"; exit 1; }
DTZ=$(adb shell getprop persist.sys.timezone | tr -d '\r'); DTZ=${DTZ:-UTC}
en() { TZ="$DTZ" date -d "$1" "$2"; }
# El reloj va de 5 en 5 minutos: la primera hora exacta que deja unos 5 minutos para prepararlo todo.
AT=$(date -d "@$((($(date +%s) + 285 + 299) / 300 * 300))" '+%Y-%m-%d %H:%M:00 %z')
HM=$(en "$AT" +%H:%M); SLOT=$(en "$AT" '+%Y-%m-%d %H:%M')
echo "Toma de prueba: $SLOT ($DTZ)"
flow 26-familia-medicacion -e HM="$HM" -e H="$((10#${HM%:*}))" -e M="$((10#${HM#*:}))"
[[ "$(psql_e2e "select count(*) from public.medications where name in ('Pastilla de prueba', 'Gotas de prueba') and times = array['$HM'::time] and ends_on = starts_on + 4")" == "2" ]] \
  || { psql_e2e "select name, times, starts_on, ends_on from public.medications"; echo "Las dos pautas no se guardaron en el servidor"; exit 1; }
# Protegido se abre una vez y guarda la pauta (en los teléfonos llega además por aviso de Google).
flow 03-persistencia -e OFFLINE=0
armed=""
for _ in $(seq 1 15); do
  adb shell run-as "$PROT" cat shared_prefs/cora_meds.xml > "$OUT/med-prefs.xml" 2>/dev/null || true
  grep -q "name=\"next\">$SLOT" "$OUT/med-prefs.xml" && { armed=1; break; }
  sleep 2
done
[[ -n "$armed" ]] || { cat "$OUT/med-prefs.xml"; echo "Protegido no puso la alarma de la toma"; exit 1; }
adb shell dumpsys alarm | grep -q "MED_FIRE" || { echo "Android no tiene la alarma de la medicación"; exit 1; }
adb reverse --remove tcp:54321
adb shell input keyevent KEYCODE_HOME
adb shell input keyevent KEYCODE_SLEEP
adb shell run-as "$PROT" kill -9 "$(adb shell pidof "$PROT" | tr -d '\r')" || true
date -d "$AT" "+Esperando a la toma de las %H:%M (hora del runner)"
# Espera a la pantalla grande de una toma: $1 = segundos como mucho.
espera_pantalla() {
  local fin=$((SECONDS + $1))
  while ((SECONDS < fin)); do
    adb shell dumpsys activity activities > "$OUT/activities-med.txt" || true
    grep -q "MedAlarmActivity" "$OUT/activities-med.txt" && return 0
    sleep 2
  done
  adb shell run-as "$PROT" cat shared_prefs/cora_meds.xml || true
  adb logcat -d -s CoraMed:I | tail -20 || true
  return 1
}
espera_pantalla $(($(date -d "$AT" +%s) - $(date +%s) + 60)) \
  || { echo "La alarma del móvil no abrió la pantalla de la medicación"; exit 1; }
echo "Pantalla abierta $(($(date +%s) - $(date -d "$AT" +%s))) s después de la hora"
sleep 5
shot 27-protegido-medicacion
# La captura va también al registro (datos de prueba): permite revisar el diseño sin descargarla.
captura "$OUT/27-protegido-medicacion.png"
adb logcat -d -s CoraMed:I > "$OUT/medicacion.txt" || true
grep -q "alarma del móvil" "$OUT/medicacion.txt" || { cat "$OUT/medicacion.txt"; echo "No la abrió la alarma del propio móvil"; exit 1; }
grep -q "campanilla en marcha" "$OUT/medicacion.txt" || { cat "$OUT/medicacion.txt"; echo "La campanilla no sonó"; exit 1; }
flow 27-protegido-ya-la-tome
sleep 3
[[ "$(psql_e2e "select count(*) from public.medication_doses where taken_at is not null")" == "0" ]] \
  || { echo "Sin conexión no debería haber llegado nada"; exit 1; }
adb reverse tcp:54321 tcp:54321
despertar
flow 03-persistencia -e OFFLINE=0
tomada() {
  for _ in $(seq 1 30); do
    [[ "$(psql_e2e "select count(*) from public.medication_doses where name = '$1' and taken_at is not null")" == "1" ]] && return 0
    sleep 2
  done
  psql_e2e "select name, local_date, local_time, taken_at, missed_at from public.medication_doses"
  adb logcat -d -s CoraMed:I | tail -20 || true
  return 1
}
tomada "Pastilla de prueba" || { echo "La toma confirmada sin conexión no llegó al volver la red"; exit 1; }
tomada "Gotas de prueba" || { echo "Las dos se toman a la vez: la segunda no quedó confirmada"; exit 1; }
echo "Confirmada sin conexión y enviada al volver: OK"
flow 28-familia-inicio-tomas -e HM="$HM"
for c in 26-reloj 26-formulario 26-lista 28-inicio; do
  f=$(find "$OUT" -name "$c.png" | head -1)
  [[ -z "$f" ]] || captura "$f"
done

step "Medicación: respaldo REAL de Google y confirmación enviada sin abrir la app"
token_protegido
# Pauta que el móvil no conoce todavía: solo puede avisar el servidor.
adb shell input keyevent KEYCODE_HOME
sleep 2
adb shell input keyevent KEYCODE_SLEEP
adb shell run-as "$PROT" kill -9 "$(adb shell pidof "$PROT" | tr -d '\r')" || true
# Otra hora distinta de la ya confirmada: el móvil ignora, a propósito, una toma ya contestada.
while [[ "$(en now '+%Y-%m-%d %H:%M')" == "$SLOT" ]]; do sleep 2; done
SLOT2=$(en now '+%Y-%m-%d %H:%M')
psql_e2e "insert into public.medications (workspace_id, protected_person_id, name, dose, times, updated_at)
  select workspace_id, id, 'Vitamina de prueba', '1 cápsula', array['${SLOT2#* }'::time], now() - interval '1 day'
  from public.protected_people where display_name = 'Persona protegida'"
psql_e2e "select private.process_medications()" >/dev/null
[[ "$(psql_e2e "select payload ->> 'slot' from public.family_notices where kind = 'med_ask' order by created_at desc limit 1")" == "$SLOT2" ]] \
  || { echo "El servidor no preparó el aviso de respaldo de $SLOT2"; exit 1; }
node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$PTOKEN" medicacion "$SLOT2" | tee "$OUT/fcm-medicacion.txt"
if ! espera_pantalla 60; then
  # Qué hizo Android con el aviso y con la app (sin tokens: las cadenas largas se tapan).
  adb shell pidof "$PROT" || echo "Protegido no está en marcha"
  adb logcat -d -v time -t 6000 ActivityManager:V ActivityTaskManager:I BroadcastQueue:V AndroidRuntime:E \
    FirebaseMessaging:V FirebaseInstanceId:V CoraMed:V CoraAlarm:V ReactNativeJS:V NotificationService:W GCM:V *:S |
    grep -iE "cora|fcm|gcm|firebase|c2dm|AndroidRuntime" | sed -E 's/[A-Za-z0-9_:-]{60,}/***/g' | tail -150 || true
  adb shell dumpsys package "$PROT" | grep -iE "stopped=|CoraMessagingService" || true
  echo "--- Segundo intento con la app en segundo plano, sin cerrarla"
  despertar
  flow 03-persistencia -e OFFLINE=0
  adb shell input keyevent KEYCODE_HOME
  node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$PTOKEN" medicacion "$(en '-2 minutes' '+%Y-%m-%d %H:%M')"
  espera_pantalla 20 && echo "Con la app en marcha SÍ se abre" || echo "Con la app en marcha TAMPOCO se abre"
  adb shell run-as "$PROT" cat shared_prefs/cora_meds.xml | grep 'name="log"' || true
  echo "El aviso real de Google no abrió la pantalla de la medicación"
  exit 1
fi
flow 27-protegido-ya-la-tome
tomada "Vitamina de prueba" || { echo "La confirmación no se envió sin abrir la app"; exit 1; }
echo "Respaldo de Google → pantalla → «Ya la tomé» → servidor, sin abrir la app: OK"
despertar
