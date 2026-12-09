# CORA en la nube

Producción: Supabase Cloud (proyecto `oatankunuqsuvgibqvup`). Los teléfonos llegan por HTTPS desde
cualquier conexión. Sin portátil, sin USB.

## Desplegar

GitHub → Actions → **Nube (Supabase + APK)**. Se lanza solo al fusionar en `main` (y en la rama de
trabajo actual). Hace, en orden:

1. Migraciones (`supabase db push --remote`) y Edge Functions (`pair-device`, `push-dispatch`).
2. Auth: OTP de 6 cifras por correo (SMTP propio), sin acceso anónimo (`scripts/nube-auth.mjs`).
3. Push: guarda el secreto de `push-dispatch` y activa el modo FCM (`private.enable_fcm`).
4. Compila CORA Protegido y CORA Familia contra la nube y los sube a Storage `descargas`:
   - `https://oatankunuqsuvgibqvup.supabase.co/storage/v1/object/public/descargas/CORA-Protegido.apk`
   - `https://oatankunuqsuvgibqvup.supabase.co/storage/v1/object/public/descargas/CORA-Familia.apk`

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
