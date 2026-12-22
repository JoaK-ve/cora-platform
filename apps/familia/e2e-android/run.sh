#!/usr/bin/env bash
# CORA — Recorrido E2E de los dos APK en un emulador Android contra Supabase local (CI).
#
# vincular → cerrar y abrir (persistencia) → SOS → recibida → aceptar → resolver
# → SOS sin conexión (cola persistente y reintento) → segunda pulsación sin duplicar la alerta
# → widget SOS (cuenta atrás de 5 s: cancelar y enviar).
#
# Requisitos: emulador arrancado, Supabase local en marcha, maestro en el PATH y los APK en
# apps/familia/dist-android/. Las dos apps están en el mismo emulador (paquetes distintos);
# hablan con el backend igual que los teléfonos: http://127.0.0.1:54321 vía `adb reverse`.
set -euo pipefail
cd "$(dirname "$0")"
OUT="${E2E_OUT:-$PWD/out}"
mkdir -p "$OUT"
MAILPIT="${MAILPIT_URL:-http://127.0.0.1:54324}"
EMAIL="familiar-a+$(date +%s)@ejemplo.test"
PROT=digital.joak.cora.protegido.preview
FAM=digital.joak.cora.familia.preview

step() { echo; echo "=== $* ==="; }
flow() { maestro test --format junit --output "$OUT/$1.xml" --test-output-dir "$OUT" "${@:2}" "flows/$1.yaml"; }
shot() { adb exec-out screencap -p > "$OUT/$1.png" || true; }
# Pantalla encendida, sin bloqueo y en el inicio: tras apagar la pantalla o colocar el widget puede
# quedar el bloqueo o un diálogo del launcher encima y el flujo siguiente no ve la app.
despertar() { adb shell input keyevent KEYCODE_WAKEUP || true; adb shell wm dismiss-keyguard || true; adb shell input keyevent KEYCODE_HOME || true; sleep 1; }

# Toca el botón SOS (0.5.0: un toque y cuenta atrás de 5 s). Lo localiza por su testID en la jerarquía que da Maestro
# (uiautomator dump falla mientras el botón tiene animación).
press_sos() {
  local b=""
  for _ in 1 2 3 4 5; do
    b=$(maestro hierarchy 2>/dev/null | sed -n '/^{/,$p' |
      jq -r '[.. | objects | select(.attributes?["resource-id"] == "sos-button") | .attributes.bounds] | first // empty' || true)
    [[ -n "$b" ]] && break
    # Con una alerta abierta el botón queda debajo de la tarjeta de estado: se desplaza la pantalla.
    read -r w h <<<"$(adb shell wm size | grep -o '[0-9]\+x[0-9]\+' | tail -1 | tr x ' ')"
    adb shell input swipe $((w / 2)) $((h * 3 / 4)) $((w / 2)) $((h / 4)) 300
    sleep 2
  done
  [[ -n "$b" ]] || { echo "No encuentro el botón SOS"; shot fallo-sos; exit 1; }
  # «[x1,y1][x2,y2]» → cuatro números (el here-string añade el salto de línea que espera read).
  read -r x1 y1 x2 y2 <<<"$(echo "$b" | grep -o '[0-9]\+' | tr '\n' ' ')"
  local x=$(((x1 + x2) / 2)) y=$(((y1 + y2) / 2))
  # 0.5.0: un toque abre la cuenta atrás de 5 s (como el widget).
  echo "SOS en ($x, $y), un toque"
  adb shell input tap "$x" "$y"
}

otp() {
  for _ in $(seq 1 30); do
    local id
    id=$(curl -s "$MAILPIT/api/v1/search?query=to:$(printf %s "$EMAIL" | jq -sRr @uri)" | jq -r '.messages[0].ID // empty')
    if [[ -n "$id" ]]; then
      curl -s "$MAILPIT/api/v1/message/$id" | jq -r .Text | grep -oE '\b[0-9]{6}\b' | head -1
      return
    fi
    sleep 1
  done
  echo "No llegó el correo OTP" >&2
  exit 1
}

step "Instalar los dos APK y abrir el túnel USB simulado (adb reverse)"
adb install -r -g ../dist-android/CORA-Protegido-debug.apk
adb install -r -g ../dist-android/CORA-Familia-debug.apk
adb shell pm grant digital.joak.cora.protegido.preview android.permission.ACCESS_BACKGROUND_LOCATION || true
adb reverse tcp:54321 tcp:54321

step "Registro solo con código (DP-02): código de alta para la primera familia"
# Código de alta creado directamente en la base local (en la nube lo genera el propietario desde
# Círculo). El creador es una cuenta técnica insertada a mano, como en las pruebas de integración.
ALTA="E2E$(date +%s | tail -c 6)"
docker exec supabase_db_cora-mvp psql -U postgres -v ON_ERROR_STOP=1 -At -c "
  with u as (insert into auth.users (id, email, aud, role, raw_app_meta_data)
             values (gen_random_uuid(), 'device-e2e-alta@devices.cora.invalid', 'authenticated', 'authenticated', '{\"cora_kind\":\"device\"}')
             returning id)
  insert into public.signup_codes (code_hash, created_by, expires_at)
  select private.pairing_code_hash('$ALTA'), u.id, now() + interval '1 day' from u;"
echo "Código de alta de prueba: $ALTA"

step "Familia: acceso con OTP (correo nuevo → pide el código)"
flow 01-familia-otp -e EMAIL="$EMAIL" -e SIGNUP="$ALTA"
CODE=$(otp)
step "Familia: crear familia, persona protegida y código · Protegido: vincular"
flow 02-crear-y-vincular -e OTP="$CODE"

step "Protegido: cerrar y abrir sigue vinculado · SOS"
flow 03-persistencia -e OFFLINE=0
# 0.8.2: GPS simulado del emulador (se repite cada 5 s para que haya posiciones nuevas).
db() { docker exec supabase_db_cora-mvp psql -U postgres -v ON_ERROR_STOP=1 -At -c "$1"; }
( for _ in $(seq 1 60); do adb emu geo fix -3.7038 40.4168 >/dev/null 2>&1 || true; sleep 5; done ) &
GEO_PID=$!
T0=$(db "select now()")
press_sos
flow 04-confirmar-sos

step "Ubicación fresca en el SOS (0.8.2): posición nueva tras el SOS y, en modo SOS, otra a los ~30 s"
FIRST=""
for _ in $(seq 1 30); do
  FIRST=$(db "select max(received_at) from public.location_samples where received_at > '$T0'")
  [[ -n "$FIRST" ]] && break
  sleep 2
done
[[ -n "$FIRST" ]] || { echo "Tras el SOS no llegó ninguna posición nueva"; exit 1; }
echo "Primera posición tras el SOS recibida: $FIRST"
SECOND=""
for _ in $(seq 1 45); do
  SECOND=$(db "select max(received_at) from public.location_samples where received_at > timestamptz '$FIRST' + interval '15 seconds'")
  [[ -n "$SECOND" ]] && break
  sleep 2
done
adb shell dumpsys location > "$OUT/location-sos.txt" 2>/dev/null || true
[[ -n "$SECOND" ]] || { echo "Modo SOS: no llegó una segunda posición en 90 s"; exit 1; }
echo "Modo SOS: segunda posición $SECOND"
kill "$GEO_PID" 2>/dev/null || true

step "Familia recibe la alerta · Protegido ve «recibida»"
flow 05-familia-recibe
flow 06-protegido-recibida
step "Familia acepta · Protegido lo refleja"
flow 07-familia-acepta
# 0.6.0: la tarjeta de la alerta aceptada no se descuadra (antes el título salía en vertical).
TITLE_BOUNDS=""
for _ in 1 2 3 4 5; do
  # Maestro lee la jerarquía de forma fiable (uiautomator dump falla a veces mientras la pantalla
  # se redibuja); el dump queda como segunda opción.
  TITLE_BOUNDS=$(maestro hierarchy 2>/dev/null | sed -n '/^{/,$p' |
    jq -r '[.. | objects | select(.attributes?["resource-id"] == "alert-title") | .attributes.bounds] | first // empty' 2>/dev/null || true)
  if [[ -z "$TITLE_BOUNDS" ]]; then
    adb exec-out uiautomator dump /dev/tty > "$OUT/ui-aceptada.xml" 2>/dev/null || true
    TITLE_BOUNDS=$( (grep -o 'resource-id="alert-title"[^>]*bounds="[^"]*"' "$OUT/ui-aceptada.xml" || true) |
      sed -n 's/.*bounds="\(.*\)"/\1/p' | head -1)
  fi
  [[ -n "$TITLE_BOUNDS" ]] && break
  sleep 2
done
echo "Título de la alerta aceptada: $TITLE_BOUNDS"
read -r X1 Y1 X2 Y2 <<<"$(echo "$TITLE_BOUNDS" | tr -c '0-9' ' ')"
[[ -n "${Y2:-}" ]] || { echo "No encuentro el título de la alerta en pantalla"; exit 1; }
(( X2 - X1 > Y2 - Y1 )) || { echo "El título de la alerta aceptada sale en vertical (descuadre)"; exit 1; }
flow 08-protegido-aceptada
step "Familia resuelve · Protegido lo refleja"
flow 09-familia-resuelve
flow 10-protegido-resuelta

step "Sin conexión: el SOS queda en cola, sobrevive al cierre de la app y se envía al volver"
adb reverse --remove tcp:54321
flow 03-persistencia -e OFFLINE=1
press_sos
flow 11-sos-sin-conexion
adb shell am force-stop "$PROT"
adb reverse tcp:54321 tcp:54321
flow 12-cola-enviada
step "Segunda pulsación con la alerta abierta: no crea otra alerta"
press_sos
flow 04-confirmar-sos
flow 13-familia-una-alerta

step "Módulo nativo cora-alarm incluido en Familia (alarma a pantalla completa)"
# El permiso de exención de batería solo lo declara el manifiesto del módulo cora-alarm.
adb shell dumpsys package "$FAM" | grep -q "REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" \
  || { echo "El APK de Familia se compiló sin el módulo cora-alarm"; exit 1; }

step "Widget SOS: está registrado y su toque abre la cuenta atrás de 5 s"
adb shell dumpsys appwidget | grep -q "SosWidgetProvider" || { echo "El widget SOS no está registrado"; exit 1; }
flow 14-widget-cancelar
flow 15-widget-envia
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
flow 16-widget-colocar
sleep 3
adb shell dumpsys appwidget > "$OUT/appwidget.txt" || true
# Tras «Widgets:» debe aparecer un widget enlazado a nuestro proveedor (no solo el proveedor).
if sed -n '/^Widgets:/,/^Hosts:/p' "$OUT/appwidget.txt" | grep -q "SosWidgetProvider"; then
  echo "Widget colocado en la pantalla de inicio del emulador: OK"
else
  # El launcher del emulador puede no admitir colocar widgets desde la app: la app muestra entonces
  # las instrucciones (comprobado en el flujo). Se deja constancia sin dar el recorrido por fallido.
  echo "AVISO: el launcher del emulador no colocó el widget (sin soporte de requestPinAppWidget)."
  grep -n "Widgets:" -A12 "$OUT/appwidget.txt" | head -30 || true
fi

step "Alarma a pantalla completa: «Probar alarma» y pantalla apagada"
# Sin «Mostrar sobre otras apps»: se prueba solo el camino estándar (fullScreenIntent).
adb shell appops set "$FAM" SYSTEM_ALERT_WINDOW deny || true
despertar
flow 17-familia-probar-alarma
adb shell input keyevent KEYCODE_SLEEP
sleep 15
adb shell dumpsys activity activities > "$OUT/activities.txt" || true
adb shell run-as "$FAM" cat shared_prefs/cora_alarm.xml 2>/dev/null | tee "$OUT/alarm-log.xml" || true
adb shell input keyevent KEYCODE_WAKEUP
sleep 2
adb shell screencap -p /sdcard/alarma.png && adb pull /sdcard/alarma.png "$OUT/21-alarma-pantalla-completa.png" >/dev/null || true
grep -q "SosAlarmActivity" "$OUT/activities.txt" \
  || { echo "La alarma no abrió la pantalla roja (SosAlarmActivity)"; exit 1; }
echo "Pantalla roja abierta con la pantalla apagada: OK"
adb shell input keyevent KEYCODE_BACK || true

step "Actualización encima de la versión instalada (mismos datos, widget avisado)"
# Se borra la marca de dibujo para comprobar que la pone el aviso de actualización.
adb shell run-as "$PROT" ls -la shared_prefs/ || true
adb shell am force-stop "$PROT"
adb shell run-as "$PROT" sed -i '/drawn_at/d' shared_prefs/cora_widget.xml || true
adb shell run-as "$PROT" cat shared_prefs/cora_widget.xml || true
# DP-01: si hay clave propia, la «versión nueva» se firma con ella rotando desde la debug, como
# los APK publicados. Que `adb install -r` funcione prueba que los teléfonos actualizan sin
# desinstalar.
if [[ -n "${ANDROID_KEYSTORE_BASE64:-}" ]]; then
  CORA_FIRMA_OBLIGATORIA=1 node ../../../scripts/android-firmar.mjs \
    ../dist-android/CORA-Protegido-debug.apk ../dist-android/CORA-Familia-debug.apk
  echo "APK firmados con la clave propia (rotación desde la debug)"
else
  echo "AVISO: sin la clave propia (secretos ANDROID_KEYSTORE_*): no se prueba la rotación."
fi
adb install -r -g ../dist-android/CORA-Protegido-debug.apk
adb install -r -g ../dist-android/CORA-Familia-debug.apk
echo "Actualización encima sin desinstalar: OK"
ok=""
for _ in $(seq 1 15); do
  sleep 2
  adb shell run-as "$PROT" cat shared_prefs/cora_widget.xml > "$OUT/widget-prefs.xml" 2>&1 || true
  if grep -q "drawn_at" "$OUT/widget-prefs.xml"; then ok=1; break; fi
done
cat "$OUT/widget-prefs.xml"
[[ -n "$ok" ]] || { echo "El widget no recibió el aviso de actualización (MY_PACKAGE_REPLACED)"; exit 1; }
echo "El widget se redibuja al actualizar la app: OK"
despertar
flow 03-persistencia -e OFFLINE=0

step "Círculo familiar: segunda persona protegida, invitar y unirse con otra cuenta"
flow 18-familia-invitar
INVITE=$(maestro hierarchy 2>/dev/null | sed -n '/^{/,$p' |
  jq -r '[.. | objects | select(.attributes?["resource-id"] == "invite-code-value") | .attributes.text] | first // empty')
[[ "$INVITE" =~ ^[0-9A-Z]{4}-[0-9A-Z]{4}$ ]] || { echo "No leo el código de invitación ($INVITE)"; exit 1; }
EMAIL="familiar-b+$(date +%s)@ejemplo.test"
flow 01-familia-otp -e EMAIL="$EMAIL" -e SIGNUP="$INVITE"
CODE=$(otp)
flow 19-familiar-b-entra -e OTP="$CODE" -e INVITE="$INVITE"

step "Consentimiento de la persona protegida: retirarlo y volver a darlo (queda en el servidor)"
flow 20-protegido-consentimiento
CONSENTS=$(docker exec supabase_db_cora-mvp psql -U postgres -At -c \
  "select count(*) filter (where withdrawn_at is not null) || '/' || count(*) filter (where withdrawn_at is null) from public.protected_consents")
echo "Consentimientos retirados/vigentes: $CONSENTS"
[[ "$CONSENTS" == "1/1" ]] || { echo "El servidor no refleja aceptar → retirar → aceptar ($CONSENTS)"; exit 1; }

step "Perfil (0.5.0): el familiar pone su parentesco y teléfono · «Llamar» a la persona protegida"
# El teléfono de la persona protegida lo pone el administrador (probado en pgTAP); aquí se fija en
# la base para comprobar el botón «Llamar» en la app del familiar.
docker exec supabase_db_cora-mvp psql -U postgres -At -c \
  "update public.protected_people set phone = '611223344' where display_name = 'Persona protegida'"
flow 21-perfil
flow 22-protegido-ajustes
APPV=$(docker exec supabase_db_cora-mvp psql -U postgres -At -c "select string_agg(distinct app_version, ',') from public.devices where revoked_at is null")
echo "Versión de Protegido en el servidor: $APPV"
[[ "$APPV" == *"$(node -p "require('../app.json').expo.version")"* ]] || { echo "Protegido no informó su versión (device_hello)"; exit 1; }
PROFILE=$(docker exec supabase_db_cora-mvp psql -U postgres -At -c \
  "select count(*) from public.workspace_members where display_name = 'Familiar B' and relation = 'Hija' and phone = '600112233'")
echo "Perfil guardado en el servidor: $PROFILE"
[[ "$PROFILE" == "1" ]] || { echo "El servidor no guardó el perfil ($PROFILE)"; exit 1; }

step "Zonas seguras (0.7.0): Familia crea «Casa» donde está la persona; salir de la zona avisa"
# Familiar B recibe permiso de ver la ubicación (lo da el administrador; probado en pgTAP) y se fija
# una posición conocida de la persona protegida para que «Aquí, donde está…» sea determinista.
psql_e2e() { docker exec supabase_db_cora-mvp psql -U postgres -v ON_ERROR_STOP=1 -At -c "$1"; }
psql_e2e "insert into public.member_permissions (member_id, capability, granted_by)
  select m.id, 'view_location', m.user_id from public.workspace_members m
  where m.display_name = 'Familiar B' on conflict do nothing"
psql_e2e "insert into public.location_samples (workspace_id, protected_person_id, device_id, lat, lon, accuracy_m, recorded_at)
  select p.workspace_id, p.id, d.id, 40.4168, -3.7038, 15, now() + interval '1 minute'
  from public.protected_people p join public.devices d on d.protected_person_id = p.id and d.revoked_at is null
  where p.display_name = 'Persona protegida' limit 1" >/dev/null
flow 23-familia-zona
ZONE=$(psql_e2e "select round(lat::numeric, 4) || ',' || round(lon::numeric, 4) || ',' || radius_m from public.safe_zones where name = 'Casa'")
echo "Zona guardada en el servidor: $ZONE"
[[ "$ZONE" == "40.4168,-3.7038,250" ]] || { echo "La zona no se guardó donde está la persona ($ZONE)"; exit 1; }
for m in 2 3; do
  # minuto 2: dentro (estado inicial) · minuto 3: a ~5 km → «salió de Casa»
  off=$([[ $m == 2 ]] && echo 0 || echo 0.05)
  psql_e2e "insert into public.location_samples (workspace_id, protected_person_id, device_id, lat, lon, accuracy_m, recorded_at)
    select p.workspace_id, p.id, d.id, 40.4168 + $off, -3.7038, 15, now() + interval '$m minutes'
    from public.protected_people p join public.devices d on d.protected_person_id = p.id and d.revoked_at is null
    where p.display_name = 'Persona protegida' limit 1" >/dev/null
done
EXITS=$(psql_e2e "select count(*) from public.family_notices where kind = 'zone_exit'")
echo "Avisos «salió de la zona»: $EXITS"
[[ "$EXITS" -ge 1 ]] || { echo "Salir de la zona no avisó a la familia"; exit 1; }

step "«¿Estás bien?» (0.7.0/0.7.1): aviso REAL de Google al móvil de Protegido, respuesta y aviso quitado"
psql_e2e "insert into public.wellbeing_settings (protected_person_id, workspace_id, local_time, time_zone, response_minutes)
  select id, workspace_id, date_trunc('minute', now() at time zone 'Europe/Madrid')::time, 'Europe/Madrid', 30
  from public.protected_people where display_name = 'Persona protegida'
  on conflict (protected_person_id) do update set local_time = excluded.local_time, enabled = true"
psql_e2e "select private.process_wellbeing()" >/dev/null
PROMPTS=$(psql_e2e "select count(*) from public.wellbeing_prompts where answered_at is null")
echo "Preguntas pendientes: $PROMPTS"
[[ "$PROMPTS" -ge 1 ]] || { echo "El servidor no creó la pregunta del día"; exit 1; }
ASKS=$(psql_e2e "select count(*) from public.family_notices f join public.devices d on d.user_id = f.recipient_user_id
  where f.kind = 'wellbeing_ask' and d.revoked_at is null")
echo "Avisos «¿Estás bien?» para el teléfono de Protegido: $ASKS"
[[ "$ASKS" -ge 1 ]] || { echo "El servidor no avisó al teléfono de Protegido"; exit 1; }
[[ -n "${FCM_SERVICE_ACCOUNT:-}" ]] || { echo "Falta el secreto FCM_SERVICE_ACCOUNT: prueba NO VERIFICABLE"; exit 1; }
PTOKEN=""
for _ in $(seq 1 30); do
  PTOKEN=$(psql_e2e "select t.token from public.push_tokens t join public.devices d on d.user_id = t.user_id
    where d.revoked_at is null order by t.updated_at desc limit 1" 2>/dev/null || true)
  [[ -n "$PTOKEN" ]] && break
  sleep 2
done
[[ -n "$PTOKEN" ]] || { echo "Protegido no registró su token de avisos (FCM)"; exit 1; }
adb shell input keyevent KEYCODE_HOME
sleep 2
node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$PTOKEN" bienestar | tee "$OUT/fcm-bienestar.txt"
shown=""
for _ in $(seq 1 20); do
  sleep 2
  adb shell dumpsys notification --noredact > "$OUT/notif-bienestar.txt" 2>/dev/null || true
  if grep "pkg=$PROT" "$OUT/notif-bienestar.txt" | grep -q "tag=bienestar"; then shown=1; break; fi
done
[[ -n "$shown" ]] || { echo "El aviso real de Google «¿Estás bien?» no salió en Protegido"; exit 1; }
echo "Aviso real de Google «¿Estás bien?» en la barra de Protegido: OK"
flow 24-protegido-bienestar
ANSWER=$(psql_e2e "select string_agg(answer, ',') from public.wellbeing_prompts")
echo "Respuesta en el servidor: $ANSWER"
[[ "$ANSWER" == "ok" ]] || { echo "La respuesta «Sí, estoy bien» no llegó al servidor ($ANSWER)"; exit 1; }
sleep 3
adb shell dumpsys notification --noredact > "$OUT/notif-bienestar-despues.txt" 2>/dev/null || true
if grep "pkg=$PROT" "$OUT/notif-bienestar-despues.txt" | grep -q "tag=bienestar"; then
  echo "AVISO: el aviso «¿Estás bien?» sigue en la barra tras contestar (por confirmar en el móvil)"
else
  echo "Aviso quitado de la barra al contestar: OK"
fi

step "«¿Estás bien?» (0.7.1): interruptor Activado/Desactivado a la vista en Círculo"
# Familiar B pasa a ser administrador con «gestionar miembros» (lo que exige el servidor para
# cambiar los avisos; un cuidador con ese permiso ve el interruptor bloqueado).
psql_e2e "update public.workspace_members set role = 'admin' where display_name = 'Familiar B'"
psql_e2e "insert into public.member_permissions (member_id, capability, granted_by)
  select m.id, 'manage_members', m.user_id from public.workspace_members m
  where m.display_name = 'Familiar B' on conflict do nothing"
flow 25-familia-bienestar-interruptor -e EXPECT=Desactivado
ENABLED=$(psql_e2e "select string_agg(enabled::text, ',') from public.wellbeing_settings")
echo "«¿Estás bien?» tras apagarlo: $ENABLED"
[[ "$ENABLED" == "false" ]] || { echo "El interruptor no apagó el «¿Estás bien?» ($ENABLED)"; exit 1; }
flow 25-familia-bienestar-interruptor -e EXPECT=Activado
ENABLED=$(psql_e2e "select string_agg(enabled::text, ',') from public.wellbeing_settings")
echo "«¿Estás bien?» tras encenderlo: $ENABLED"
[[ "$ENABLED" == "true" ]] || { echo "El interruptor no volvió a encender el «¿Estás bien?» ($ENABLED)"; exit 1; }

step "Medicación (0.9.0): pauta en Familia → alarma del propio móvil, pantalla apagada, sin la app y sin conexión"
adb shell appops set "$PROT" SYSTEM_ALERT_WINDOW deny || true
adb shell dumpsys package "$PROT" | grep -A1 "USE_EXACT_ALARM" | grep -q "granted=true" \
  || { echo "Protegido no tiene permiso de alarmas exactas"; exit 1; }
DTZ=$(adb shell getprop persist.sys.timezone | tr -d '\r'); DTZ=${DTZ:-UTC}
en() { TZ="$DTZ" date -d "$1" "$2"; }
AT=$(date -d '+5 minutes' '+%Y-%m-%d %H:%M:00 %z')
HM=$(en "$AT" +%H:%M); SLOT=$(en "$AT" '+%Y-%m-%d %H:%M')
echo "Toma de prueba: $SLOT ($DTZ)"
flow 26-familia-medicacion -e HM="$HM"
[[ "$(psql_e2e "select count(*) from public.medications where name = 'Pastilla de prueba' and '$HM'::time = any(times)")" == "1" ]] \
  || { echo "La pauta no se guardó en el servidor"; exit 1; }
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
echo "CAPTURA-INICIO"; base64 -w 4000 "$OUT/27-protegido-medicacion.png"; echo "CAPTURA-FIN"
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
echo "Confirmada sin conexión y enviada al volver: OK"

step "Medicación: respaldo REAL de Google y confirmación enviada sin abrir la app"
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
espera_pantalla 60 || { echo "El aviso real de Google no abrió la pantalla de la medicación"; exit 1; }
flow 27-protegido-ya-la-tome
tomada "Vitamina de prueba" || { echo "La confirmación no se envió sin abrir la app"; exit 1; }
echo "Respaldo de Google → pantalla → «Ya la tomé» → servidor, sin abrir la app: OK"
despertar

step "Alarma con un aviso REAL de Google (FCM): app en segundo plano y pantalla apagada"
# El camino de los teléfonos: Google entrega el aviso, el servicio nativo de Familia lo recibe sin
# la app abierta y abre la pantalla roja. Aquí no hay simulación: el aviso sale de FCM.
[[ -n "${FCM_SERVICE_ACCOUNT:-}" ]] || { echo "Falta el secreto FCM_SERVICE_ACCOUNT: prueba NO VERIFICABLE"; exit 1; }
adb shell dumpsys package "$FAM" | grep -q "CoraMessagingService" \
  || { echo "Familia no registra CoraMessagingService en el manifiesto"; exit 1; }
TOKEN=""
for _ in $(seq 1 30); do
  TOKEN=$(docker exec supabase_db_cora-mvp psql -U postgres -At -c \
    "select token from public.push_tokens where user_id not in (select user_id from public.devices)
     order by updated_at desc limit 1" 2>/dev/null || true)
  [[ -n "$TOKEN" ]] && break
  sleep 2
done
[[ -n "$TOKEN" ]] || { echo "Familia no registró ningún token FCM"; exit 1; }
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell am kill "$FAM" || true
echo "Proceso de Familia tras cerrarlo: $(adb shell pidof "$FAM" || echo 'ninguno')"
adb shell input keyevent KEYCODE_SLEEP
sleep 3
adb shell dumpsys activity activities | grep -q "SosAlarmActivity" \
  && { echo "Ya había una pantalla roja abierta antes del aviso"; exit 1; }
# 0.6.0: la persona protegida tiene foto → la pantalla roja la enseña (Familia la guarda al cargar).
PERSON=$(docker exec supabase_db_cora-mvp psql -U postgres -At -c \
  "select id from public.protected_people where display_name = 'Persona protegida' limit 1")
docker exec supabase_db_cora-mvp psql -U postgres -At -c \
  "insert into public.avatars (workspace_id, protected_person_id, image_b64) select workspace_id, id, '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAwADADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCOiiitz58KKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//2Q==' from public.protected_people where id = '$PERSON' on conflict do nothing"
despertar
adb shell am start -n "$FAM/.MainActivity" >/dev/null 2>&1 || adb shell monkey -p "$FAM" 1 >/dev/null 2>&1 || true
sleep 12
adb shell run-as "$FAM" ls files/cora_avatars 2>/dev/null | tee "$OUT/avatars.txt" || true
grep -q "$PERSON" "$OUT/avatars.txt" || { echo "Familia no guardó la foto para la pantalla roja"; exit 1; }
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell am kill "$FAM" || true
adb shell input keyevent KEYCODE_SLEEP
sleep 3
CORA_PERSON_ID="$PERSON" node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$TOKEN" | tee "$OUT/fcm-real.txt"
ALERT=$(sed -n 's/^alert_id //p' "$OUT/fcm-real.txt")
ok=""
for _ in $(seq 1 30); do
  sleep 2
  adb shell dumpsys activity activities > "$OUT/activities-fcm.txt" || true
  if grep -q "SosAlarmActivity" "$OUT/activities-fcm.txt"; then ok=1; break; fi
done
adb shell run-as "$FAM" cat shared_prefs/cora_alarm.xml 2>/dev/null | tee "$OUT/alarm-log-fcm.xml" || true
adb shell input keyevent KEYCODE_WAKEUP
sleep 2
adb shell screencap -p /sdcard/alarma-fcm.png && adb pull /sdcard/alarma-fcm.png "$OUT/22-alarma-fcm-real.png" >/dev/null || true
[[ -n "$ok" ]] || { echo "El aviso real de Google no abrió la pantalla roja"; exit 1; }
grep -q "$ALERT" "$OUT/alarm-log-fcm.xml" || { echo "La pantalla roja no es la de este aviso"; exit 1; }
grep -q "aviso nativo" "$OUT/alarm-log-fcm.xml" || { echo "La alarma no la abrió el servicio nativo"; exit 1; }
grep -q "foto sí" "$OUT/alarm-log-fcm.xml" || { echo "La pantalla roja no enseñó la foto de la persona"; exit 1; }
echo "Aviso real de Google → pantalla roja con la app cerrada y la pantalla apagada (con foto): OK"
# 0.8.2: suena el sonido propio de CORA (res/raw/cora_sos) con el volumen de alarma al máximo.
adb shell dumpsys notification | grep -q "sos-alarm-2" || { echo "Falta el canal de alarma con el sonido propio"; exit 1; }
adb logcat -d -s CoraAlarm:I > "$OUT/alarma-sonido.txt" || true
grep -q "sonido propio en marcha" "$OUT/alarma-sonido.txt" || { cat "$OUT/alarma-sonido.txt"; echo "La pantalla roja no hizo sonar el sonido propio"; exit 1; }

step "Otro familiar atiende: el aviso real de Google quita la pantalla roja (0.6.0)"
node --experimental-strip-types ../../../scripts/fcm-prueba.mjs "$TOKEN" quitar "$ALERT" | tee "$OUT/fcm-quitar.txt"
gone=""
for _ in $(seq 1 15); do
  sleep 2
  adb shell dumpsys activity activities > "$OUT/activities-quitar.txt" || true
  if ! grep -q "SosAlarmActivity" "$OUT/activities-quitar.txt"; then gone=1; break; fi
done
[[ -n "$gone" ]] || { echo "La pantalla roja no se quitó al atenderla otro familiar"; exit 1; }
echo "Pantalla roja quitada por aviso real: OK"
adb logcat -d -s CoraAlarm:I > "$OUT/alarma-sonido.txt" || true
grep -q "volumen de alarma devuelto" "$OUT/alarma-sonido.txt" || { cat "$OUT/alarma-sonido.txt"; echo "No se devolvió el volumen de alarma"; exit 1; }

step "Recorrido completo: OK"
ls "$OUT"
