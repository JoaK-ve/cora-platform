# CORA — Prueba con dos teléfonos Android

Dos apps: **CORA Protegido** (teléfono de la persona protegida) y **CORA Familia** (teléfono de
un familiar). Las dos hablan con Supabase **local** en el portátil a través del **cable USB**.

**Qué es simulado:** la ubicación (siempre «Casa · SIM-01», nunca GPS), los avisos (sin push:
la alerta aparece con la app Familia abierta, en 2-4 s) y el SOS (siempre de prueba, nunca llama
a emergencias). Solo teléfonos de adultos del equipo informados (A-14).

## Necesitas (una vez)

1. Docker Desktop abierto, Node 22 y `pnpm install` en esta rama (igual que `DEMO.md`).
2. `adb` (Android SDK Platform-Tools; ya está si compilaste la prueba técnica).
3. En cada teléfono: Opciones de desarrollador → **Depuración USB** activada.
4. Dos cables USB (o un hub) para tener los dos teléfonos enchufados al portátil.

## Instalar

```powershell
adb devices                                  # anota el número de serie de cada teléfono
adb -s <SERIE_PROTEGIDO> install -r CORA-Protegido-debug.apk
adb -s <SERIE_FAMILIA>   install -r CORA-Familia-debug.apk
```

(También se pueden copiar al teléfono y abrir; Android pedirá permitir «orígenes desconocidos».)

## Conectar y probar

```powershell
pnpm android:prueba <SERIE_PROTEGIDO> <SERIE_FAMILIA>
```

Arranca Supabase y crea el túnel **solo en esos dos teléfonos** (`Teléfono … conectado al
backend`); cualquier otro dispositivo enchufado se queda sin acceso. Sin números de serie, el
script muestra los teléfonos conectados y se detiene. Deja la ventana abierta: si un cable se
suelta, se reconecta solo al volver a enchufarlo.

Al abrir CORA Protegido verás «Comprobando conexión…» hasta que responde el servidor; después,
«Conectado» o «Sin conexión».

1. **Familia:** correo ficticio (p. ej. `familiar-a@ejemplo.test`) → «Enviar código». El código
   está en http://127.0.0.1:54324 (en el portátil). Entra → «Crear familia».
2. **Familia → Círculo:** «Añadir» → «Generar código de vinculación».
3. **Protegido:** escribe el código → «Vincular». Debe decir «Conectado».
4. Cierra y abre las dos apps: siguen dentro y vinculadas.
5. **Protegido:** mantén **SOS 3 s** → «Enviar SOS». Verás Enviada.
6. **Familia → Alertas:** aparece la alerta. Protegido pasa a «Recibida».
7. **Familia:** «Aceptar: yo me encargo» → Protegido: «Familiar A está en ello».
8. **Familia:** «Atendida» → Protegido: «Alerta resuelta».

Sin conexión (cable suelto) el SOS queda en cola en el teléfono, aguanta el cierre de la app y se
envía al reconectar, sin duplicar la alerta.

## Seguridad de la conexión

- Los teléfonos llaman a `127.0.0.1:54321`, que `adb reverse` lleva por el USB al portátil. No se
  usa la Wi-Fi y nada se expone a Internet (A-10).
- **Supabase publica sus puertos solo en `127.0.0.1` del portátil (R2).** `pnpm android:prueba`
  y `pnpm demo` arrancan Supabase en la red Docker `cora_local`, que obliga a Docker a escuchar
  únicamente en loopback: 54321 (API), 54322 (Postgres) y 54324 (correos). Otro equipo o un
  teléfono por Wi-Fi no puede llegar a ellos; el túnel `adb reverse` sí, porque termina en
  `127.0.0.1` del portátil. Tras arrancar se comprueba solo; si algún puerto escuchara fuera de
  `127.0.0.1`, Supabase se para y el script se detiene. Detalles en `DEMO.md`
  («Supabase solo en 127.0.0.1»).
- La app solo permite HTTP hacia 127.0.0.1; cualquier otro destino exige HTTPS.
- Solo llevan la clave pública (anon) de Supabase local. RLS y Auth no cambian.
- Estado de R2: **implementado, pendiente de validación en el portátil** (pruebas P-01…P-12 de
  `docs/security/R2_VALIDACION_PORTATIL.md`). Mantén el cortafuegos de Windows activo como capa
  adicional.

## Actualizar desde una prueba anterior

La migración del acuse «Recibida» pasó a `20261208150000_sos_seen.sql` (la `20261208140000` es
la corrección de `revoke_device` del PR #12). Si tu Supabase local ya tenía datos de una prueba
anterior, reinícialo una vez (borra los datos de prueba locales):

```powershell
pnpm demo:reset
```

(Usa siempre `pnpm demo:reset`: reinicia la base de datos dentro de la red `cora_local` y vuelve a
comprobar los puertos y las plantillas OTP.)

## Recompilar los APK

`pnpm android:apk` (JDK 21 y Android SDK). Deja los APK en `apps/familia/dist-android/`.
Hace falta si tu Supabase local tiene una clave anon distinta de la de serie (`pnpm android:prueba`
avisa).

## Parar

`Ctrl+C` y `pnpm demo:parar`.
