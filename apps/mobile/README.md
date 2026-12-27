# apps/mobile — CORA Diagnóstico (prueba técnica Android)

App **de diagnóstico** de la prueba técnica Android (Fase 1 del `ROADMAP.md`). **No es CORA
Familia** ni una app de emergencias: no avisa a nadie y no tiene funciones de producto.

Referencia funcional: `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md`. Decisiones aplicadas: F-001…F-006,
A-01 (Expo SDK 58), A-02 (sin navegación), A-03 (Expo Modules API estable), A-04 (sin coordenadas
reales persistidas), A-05 (solo modo A), A-07 (Room + Keystore), A-11 (compilación local), A-12
(Node ≥ 22.13).

## Stack

| Pieza | Versión | Motivo |
|---|---|---|
| Expo SDK | 58 (`expo ~58.1.1`) | A-01 |
| React Native / React | 0.88.1 / 19.3.0 | Las que fija Expo SDK 58 |
| `expo-dev-client` | ~58.0.22 | Development build (F-001). No se usa Expo Go |
| TypeScript | 6.0.3 | La misma del monorepo |

Sin biblioteca de navegación (A-02): una sola pantalla.

La carpeta `android/` **no se versiona**: se genera con `expo prebuild` (Continuous Native
Generation) a partir de `app.json`, `plugins/` y los módulos locales de `modules/`.

## Permisos Android

Declarados por la app (y por los módulos que se añaden en las entregas siguientes):

| Permiso | Motivo |
|---|---|
| `INTERNET` | Lo añade Expo: conexión del development build con Metro y, más adelante, Supabase local por USB (A-10) |
| `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` | Modo A, «mientras se usa» (Entrega 2) |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` | Servicio en primer plano de tipo `location` (Entrega 2) |
| `POST_NOTIFICATIONS` | Notificación del servicio en Android 13+ (Entrega 2) |

Dependencias nativas del módulo: `play-services-location` 21.3.0 (Fused Location Provider) y
`androidx.room` 2.8.5 (`room-runtime` + `room-compiler` con KSP).

Bloqueados explícitamente en `app.json` (`blockedPermissions`), aunque alguna dependencia los
pidiera: `ACCESS_BACKGROUND_LOCATION` (modo B no autorizado), `RECEIVE_BOOT_COMPLETED`,
`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` (A-06: la exención la gestiona el tester a mano),
`SYSTEM_ALERT_WINDOW`, `VIBRATE`, almacenamiento externo, cámara, micrófono y estado del teléfono.
El plugin `plugins/withSpikeAndroidHardening.js` quita además `SYSTEM_ALERT_WINDOW` de los
manifiestos de depuración que genera la plantilla.

`android:allowBackup="false"`: los datos locales de la prueba no se copian a copias de seguridad.

## Requisitos en el ordenador (Windows)

- Node.js **22.13 o superior** dentro de la línea 22 (`>=22.13.0 <23`) y pnpm 10 (`corepack enable`).
- JDK 17 o 21 para ejecutar Gradle (`JAVA_HOME`). El plugin de React Native fija el toolchain de
  Kotlin en 17 y Gradle lo descarga si no está instalado.
- Android SDK con *Platform 37*, *Build-Tools* y *Platform-Tools* (`adb`). Variable
  `ANDROID_HOME` (normalmente `%LOCALAPPDATA%\Android\Sdk`).
- Ruta de trabajo corta (por ejemplo `C:\dev\cora-platform`) para evitar el límite de 260
  caracteres de Windows en la compilación nativa. El repositorio usa `node-linker=hoisted`
  (`.npmrc`) por el mismo motivo: con la estructura aislada de pnpm, la `ninja` de CMake 3.22.1
  no puede leer rutas de más de 260 caracteres y `assembleDebug` entra en un bucle
  («build.ninja still dirty after 100 tries»). Comprobado en el portátil de pruebas el 2026-12-06.
- En PowerShell, ejecutar Gradle como `.\gradlew.bat`.

## Compilación local (A-11)

Desde la raíz del repositorio:

```bash
pnpm install
pnpm --filter @cora/mobile prebuild      # genera apps/mobile/android
```

Tiempos observados en el portátil de pruebas (2026-12-06, primera compilación): `assembleDebug`
7 min 42 s (APK de 101 MB) y `assembleRelease` 15 min 47 s (APK de 36 MB).

### Opción 1 — Development build (depuración, con Metro)

```bash
cd apps/mobile/android
./gradlew assembleDebug                  # Windows: gradlew.bat assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081            # Metro por USB, sin exponer nada a la red
cd .. && pnpm start                      # inicia Metro para el development build
```

### Opción 2 — APK autónomo para las pruebas largas en los HONOR

Para las pruebas de pantalla apagada y batería conviene una app que no dependa de Metro. La
variante `release` incluye el bundle JS y la plantilla de Expo la firma con la clave de depuración
local (no apta para tiendas, y no se publica). La variante `debug` añade permisos del development
client de Expo (`ACCESS_NETWORK_STATE`, `ACCESS_LOCAL_NETWORK`, `CHANGE_WIFI_MULTICAST_STATE`) que
la `release` no lleva:

```bash
cd apps/mobile/android
./gradlew assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

No se usa ningún servicio de compilación en la nube (A-11).

## Room y KSP (no kapt)

El procesador de Room se ejecuta con **KSP** (`com.google.devtools.ksp`, versión
`rootProject.ext.kspVersion` que resuelve Expo SDK 58). En la compilación real de Windows se
resuelven Kotlin 2.2.10 y KSP 2.2.10-2.0.2 (Expo avisa de que el catálogo declara 2.2.0 y usa la
versión del plugin).

Motivo (fallo reproducido en Windows el 2026-12-06 con kapt):

1. El plugin de Gradle de React Native aplica `kotlin.jvmToolchain(17)` a todos los módulos
   Kotlin (`JdkConfiguratorUtils.configureJavaToolChains`).
2. Si Gradle corre sobre otro JDK (21 o 25), kapt ejecuta los procesadores de anotaciones en un
   **proceso de trabajo aparte** con el JDK 17 del toolchain. En Windows ese proceso arranca sin
   `TEMP`/`TMP`, así que `java.io.tmpdir` cae en `C:\WINDOWS`. Las opciones `org.gradle.jvmargs`,
   `java.io.tmpdir` u `org.sqlite.tmpdir` solo afectan al daemon de Gradle, no a ese proceso.
3. El verificador de consultas de Room usa `sqlite-jdbc`, que extrae su DLL en el directorio
   temporal: `AccessDeniedException` en `C:\WINDOWS\sqlite-…-sqlitejdbc.dll.lck` y
   «No native library found for os.name=Windows».

KSP2 ejecuta los procesadores dentro del daemon de Gradle (aislamiento por cargador de clases, no
por proceso), que sí tiene el directorio temporal del usuario. El verificador de esquemas de Room
sigue activo.

Validado el 2026-12-06 en Windows con JDK 21 (sin JDK 17 ni opciones de directorio temporal):
`:cora-diagnostics:kspDebugKotlin`, `assembleDebug`, `:cora-diagnostics:testDebugUnitTest`
(40/40) y `assembleRelease` terminan correctamente; no queda ninguna tarea kapt.

## Comprobaciones sin dispositivo

```bash
pnpm check                                             # formato, lint, tipos y tests (raíz)
cd apps/mobile && npx expo export --platform android   # el bundle JS compila
```

## Estado por entregas

- **Entrega 1 — Fundación ejecutable:** proyecto Expo SDK 58, development build, pantalla de
  diagnóstico (dispositivo y permisos de modo A).
- **Entrega 2 — Módulo nativo:** `modules/cora-diagnostics` (Kotlin, Expo Modules API). Foreground
  Service `location` iniciado por el usuario, Fused Location Provider, estado real del servicio
  (comprobado también contra Android), cadencia, huecos y motivo de parada. De cada lectura solo se
  conserva tiempo relativo, precisión redondeada a 5 m, proveedor y origen real/simulado.
- **Entrega 3 — Persistencia SOS:** Room (`cora_spike.db`) con cola `sos_events`, historial
  inmutable de cambios y sesiones de captura; contenido del SOS cifrado con AES-256-GCM y clave de
  Android Keystore. Estados `LOCAL` → `PENDIENTE`; recuperación de `LOCAL`/`ENVIANDO` al reabrir;
  `ANTIGUO` solo para `PENDIENTE` > 24 h. **Sin transmisión** (A-08).
- Entrega 4 — Revisión A-08 y Supabase local: ver `docs/security/A-08_SECURITY_REVIEW.md` y
  `backend/supabase`.
- Entrega 5 — Fichas PT-01…PT-16 e instalación en los HONOR: `docs/testing/ANDROID_TEST_CASES.md`.
- Primera sesión física (2026-12-07, HONOR-2): PT-01, PT-04 y PT-11 PASS; PT-13 PASS en un
  escenario; PT-14 PASS con limitaciones. Ver `docs/testing/ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md`.
  Estado global y próxima tarea: `docs/PROJECT_HANDOFF.md`.
- Correcciones P-1…P-5 (2026-12-07, HF-03/HF-04): sesión detenida congelada en el panel, esperadas
  con referencia temporal explícita (`core/SessionTimeReference.kt`), lista de sesiones refrescada con
  los cambios de captura y con el momento de la última parada. Sin verificar aún en el teléfono.

## Tests

| Comando | Qué prueba |
|---|---|
| `pnpm test` (raíz) | Lógica TS, textos honestos, privacidad estática del código nativo y JS, `app.json` |
| `cd modules/cora-diagnostics/jvm-tests && gradle test` | Lógica Kotlin pura (sin Android SDK): medición sin coordenadas, cadencia, cola SOS, cifrado |
| `cd android && ./gradlew :cora-diagnostics:testDebugUnitTest` | Los mismos tests Kotlin dentro del proyecto Android |
