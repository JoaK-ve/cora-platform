# CORA en la nube

Producción: Supabase Cloud (proyecto `oatankunuqsuvgibqvup`). Los teléfonos llegan por HTTPS desde
cualquier conexión. Sin portátil, sin USB.

## Arquitectura

```
CORA Protegido (teléfono de la persona protegida)
  ├─ SOS ─────────────► rpc create_sos ──┐
  └─ GPS (2.º plano) ─► rpc report_locations ──► Supabase Cloud (Postgres + RLS)
                                                   ├─ al crear un aviso (trigger) y cada 10 s (pg_cron): escalado 2/5 min
                                                   │    └─ pg_net ► Edge Function push-dispatch ► FCM ► CORA Familia
                                                   │         └─ CORA Familia confirma la recepción: rpc confirm_push_delivery
                                                   └─ Edge Function pair-device (vinculación)
CORA Familia (teléfonos de la familia)
  ├─ OTP por correo (SMTP propio) ► Supabase Auth
  ├─ Alertas: lee sos_events cada 2 s y acepta/resuelve con RPC
  └─ Mapa: rpc latest_locations + location_samples (24 h), Leaflet incluido en la app + teselas de OpenStreetMap o satélite (Esri)
```

- Las apps solo llevan la URL y la clave pública `anon`. Las escrituras pasan por funciones SECURITY DEFINER; las tablas se leen con RLS.
- La ubicación se toma cada ~3 min o cada 50 m, y al pulsar SOS se manda una posición precisa. Sin conexión se guardan las 25 más recientes.
- El aviso push sale en el momento en que se crea el SOS (trigger sobre `notification_outbox`); pg_cron queda como red de seguridad cada 10 s.
- «Enviado a tu móvil» (FCM lo aceptó) no es lo mismo que «recibido». CORA Familia confirma la recepción con `confirm_push_delivery` y la alerta muestra «Aviso recibido en tu móvil (N s)». Sin confirmación se muestra «enviado, sin confirmar».
- El mapa tiene un botón Mapa/Satélite; la elección se recuerda en el teléfono.
- Una posición de más de 15 min se muestra como «última posición conocida».

## Desplegar

GitHub → Actions → **Nube (Supabase + APK)**. Se lanza solo al fusionar en `main` (y en la rama de
trabajo actual). Hace, en orden:

1. Migraciones (`supabase db push --remote`) y Edge Functions (`pair-device`, `push-dispatch`).
2. Auth: OTP de 6 cifras por correo (SMTP propio), sin acceso anónimo (`scripts/nube-auth.mjs`).
3. Push: guarda el secreto de `push-dispatch` y activa el modo FCM (`private.enable_fcm`).
4. Compila CORA Protegido y CORA Familia contra la nube y los sube a Storage `descargas`:
   - `https://oatankunuqsuvgibqvup.supabase.co/storage/v1/object/public/descargas/CORA-Protegido.apk`
   - `https://oatankunuqsuvgibqvup.supabase.co/storage/v1/object/public/descargas/CORA-Familia.apk`

### Qué APK se compilan

El workflow `Nube` compila y publica solo las apps que aparecen en `.github/nube-apks.txt`
(`protegido`, `familia` o ninguna). Así un cambio que solo afecta a CORA Protegido no obliga a
reinstalar CORA Familia. Sin nombres en el archivo, solo se despliega el backend.

## Widget SOS (CORA Protegido)

Widget nativo de Android (`plugins/withSosWidget.cjs`: AppWidgetProvider en Kotlin con un layout fijo, sin JavaScript; la librería react-native-android-widget fallaba al colocarlo en Honor y Xiaomi). Mínimo 1×1, se coloca en 2×2. Un toque abre la app con `cora-protegido://sos` y muestra
«Enviando SOS en 5…» con un botón «Cancelar»; si nadie cancela, el SOS sale por la misma cola que
el botón grande (mismo límite de 5 pulsaciones en 10 min). Debajo indica si la ubicación está
activa y la hora del último SOS. Para ponerlo: botón «+ SOS en inicio» en la cabecera de CORA Protegido, o a mano desde
Widgets → CORA Protegido → «SOS de CORA».

## SOS a pantalla completa (CORA Familia)

Cuando llega un SOS con CORA Familia en segundo plano o cerrada, el mensaje de datos de
confirmación (`cora_receipt`) despierta la app y el módulo nativo `modules/cora-alarm` sustituye la
notificación normal (misma etiqueta) por una con `fullScreenIntent`. Con el móvil bloqueado o la
pantalla apagada aparece una pantalla roja con el nombre, suena como una alarma (60 s como máximo)
y ofrece «Ver la alerta» (pide desbloquear) y «Silenciar». Sobre la pantalla de bloqueo solo se ve
el texto del aviso: el mapa y los datos exigen desbloquear. En Android 14+ el permiso «Notificaciones
a pantalla completa» se puede retirar; si falta, la pestaña Alertas muestra «Activar». Si la app no
llega a despertarse, queda el aviso push normal (visible en la pantalla de bloqueo y con prioridad
máxima).

## Secretos (GitHub → Settings → Secrets → Actions)

| Secreto | Para qué |
|---|---|
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` | Desplegar el backend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SENDER` | Correo con el código de acceso |
| `FCM_SERVICE_ACCOUNT` | Enviar avisos push (servidor) |
| `GOOGLE_SERVICES_JSON` | Recibir avisos push (APK) |

Ningún secreto llega a los APK: solo la URL y la clave pública `anon`.

## Datos

- Ubicaciones: `location_samples`, visibles solo para administrador/cuidador de la familia y la
  propia persona protegida; se borran a los 7 días (`location_retention_days`).
- Avisos: `provider_accepted` = FCM lo aceptó. No implica entregado ni visto.

## Instalar en los teléfonos

1. En cada teléfono, abre el enlace del APK con Chrome y descárgalo. La primera vez, Android pide permitir «Instalar apps desconocidas» para Chrome.
2. **CORA Familia** (tu teléfono): entra con tu correo y el código de 6 cifras que te llega, crea la familia y, en «Círculo», genera el código de vinculación.
3. **CORA Protegido** (el teléfono de la persona protegida): escribe ese código. Al pedir la ubicación, elige «Permitir todo el tiempo», y acepta las notificaciones.
4. Si antes había una versión instalada por USB, el APK se instala encima. Como la base de datos es nueva, hay que volver a entrar y a vincular.

**Honor / Huawei (importante para la persona protegida):** en Ajustes → Batería → Inicio de aplicaciones → CORA Protegido, elige «Gestionar manualmente» y activa las tres opciones. Si no, el sistema puede parar la ubicación en segundo plano.

## Desarrollo local

Sigue funcionando como antes (`pnpm demo`, `pnpm android:apk`, `pnpm test:backend`). En local los avisos son simulados (`push_mode = 1`).
