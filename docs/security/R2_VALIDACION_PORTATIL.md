# R2 — Validación en el portátil (Windows 11 + Docker Desktop con WSL2)

Estado de R2: **IMPLEMENTADO, PENDIENTE DE VALIDACIÓN EN PORTÁTIL**. R2 solo se podrá marcar como
resuelto cuando estas pruebas se hayan ejecutado de verdad en el portátil y P-02, P-03, P-05,
P-06 y P-07 hayan pasado. Ninguna de ellas se ha ejecutado todavía en el portátil.

Todas las órdenes se lanzan en **PowerShell**, dentro de la carpeta del repositorio. Solo se usan
datos ficticios. No hace falta cambiar ningún ajuste de Docker Desktop ni del cortafuegos.

Anota en cada prueba: fecha y hora, resultado (PASS/FAIL) y la salida copiada o una captura.

## Orden recomendado

P-01 → actualizar la rama → P-02 … P-09 → P-11 → P-12 → P-10 (P-10 borra los datos de prueba:
déjala para el final).

## P-01 Situación inicial (antes de actualizar; solo lectura)

Con el Supabase de la versión anterior en marcha (como lo dejaste tras `pnpm android:prueba` o
`pnpm demo`):

```powershell
docker ps --format "table {{.Names}}\t{{.Networks}}\t{{.Ports}}"
Get-NetTCPConnection -State Listen -LocalPort 54321,54322,54324 -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, @{n='Proceso';e={(Get-Process -Id $_.OwningProcess).ProcessName}}
Get-NetConnectionProfile | Select-Object Name, NetworkCategory
Get-NetFirewallProfile | Select-Object Name, Enabled
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match 'Wi-Fi|Ethernet' } |
  Select-Object InterfaceAlias, IPAddress
```

Esperado hoy: `0.0.0.0:54321->8000/tcp` (y lo mismo para 54322 y 54324), red
`supabase_network_cora-mvp`, y escuchas en `0.0.0.0` y `::`. Apunta la IP de la Wi-Fi: la
necesitas en P-03.

## Actualizar a la rama de R2

```powershell
git fetch origin
git checkout claude/project-thread-cps1tr
pnpm install
```

## P-02 Solo `127.0.0.1` (prueba principal)

```powershell
pnpm demo
```

En la salida deben aparecer, en este orden:

- `Red Docker cora_local creada` (solo la primera vez).
- `Supabase estaba en marcha fuera de cora_local … Lo paro (los datos se conservan)` (solo si
  venías de P-01 con Supabase en marcha).
- `Puertos de Supabase solo en 127.0.0.1 (red cora_local):` con 54324, 54321 y 54322.
- El mensaje de las plantillas OTP.

En otra ventana de PowerShell:

```powershell
docker ps --format "table {{.Names}}\t{{.Networks}}\t{{.Ports}}"
Get-NetTCPConnection -State Listen -LocalPort 54321,54322,54324 |
  Select-Object LocalAddress, LocalPort, @{n='Proceso';e={(Get-Process -Id $_.OwningProcess).ProcessName}}
pnpm supabase:verificar
```

PASS si **todas** las publicaciones son `127.0.0.1:…`, la red es `cora_local` en todos los
contenedores, `LocalAddress` es solo `127.0.0.1` (ni `0.0.0.0` ni `::`) y la verificación termina
sin error.

## P-03 Sin acceso desde otro dispositivo por Wi-Fi

Con `pnpm demo` en marcha, desde un teléfono **conectado por Wi-Fi a la misma red y sin cable
USB** (o desde otro PC), abre en el navegador, con la IP de P-01:

- `http://<IP-del-portátil>:54321/auth/v1/health`
- `http://<IP-del-portátil>:54324`

Desde otro PC con Windows, también: `Test-NetConnection <IP-del-portátil> -Port 54322`.

PASS si ninguna dirección responde (error de conexión o tiempo agotado) y `TcpTestSucceeded` es
`False`. Nota: si el cortafuegos ya bloqueaba antes, esta prueba también habría pasado entonces.
Por eso la evidencia principal es P-02.

## P-04 Acceso local intacto

```powershell
curl.exe -s http://127.0.0.1:54321/auth/v1/health
Test-NetConnection 127.0.0.1 -Port 54322 | Select-Object TcpTestSucceeded
```

Abre también `http://127.0.0.1:54324` en el navegador del portátil.

PASS si `curl` devuelve un JSON con `"name":"GoTrue"`, `TcpTestSucceeded` es `True` y Mailpit se
abre.

## P-05 OTP

1. En CORA Familia (`http://localhost:8081/?perfil=familia`): correo ficticio, «Enviar código».
2. En Mailpit (`http://127.0.0.1:54324`): el correo trae un **código de 6 cifras**, no un enlace.
3. Entra con el código.
4. Repítelo tras un arranque en frío: `Ctrl+C`, `pnpm demo:parar` y `pnpm demo`.

PASS si las dos veces llega el código de 6 cifras y permite entrar.

## P-06 Demo web completa

El recorrido completo de `DEMO.md`: crear familia, código de vinculación, vincular Protegido,
SOS de 3 s, alerta en Familia, `pnpm demo:reloj 120` y `pnpm demo:reloj 300`, aceptar y resolver.

PASS si todo funciona igual que antes de R2.

## P-07 Los dos teléfonos Android (USB)

```powershell
adb devices
pnpm android:prueba <SERIE_PROTEGIDO> <SERIE_FAMILIA>
```

Antes de los mensajes `Teléfono … conectado al backend` debe aparecer
`Puertos de Supabase solo en 127.0.0.1`. Después, sigue los pasos 1 a 8 de `ANDROID.md`. Comprueba
también:

- Desenchufar y volver a enchufar un teléfono: debe reconectarse solo.
- Un SOS sin cable queda en cola y se envía al reconectar, sin duplicar la alerta.

No hace falta recompilar ni reinstalar los APK.

PASS si los dos teléfonos llegan a «Conectado» y el circuito SOS completo funciona.

## P-08 Dispositivo no seleccionado (opcional)

Si tienes un tercer dispositivo, enchúfalo sin incluirlo en `pnpm android:prueba`.

PASS si `adb -s <SERIE_3> reverse --list` no muestra `tcp:54321`.

## P-09 Persistencia al parar y arrancar

1. Con la familia creada en P-06/P-07: `Ctrl+C` y `pnpm demo:parar`.
2. `docker network inspect cora_local --format "{{.Driver}} {{json .Options}}"`: la red sigue
   existiendo, con `"com.docker.network.bridge.host_binding_ipv4":"127.0.0.1"`.
3. `pnpm demo`: la familia y la vinculación siguen ahí.

PASS si los datos se conservan y la verificación vuelve a pasar.

## P-11 Reinicio de Docker Desktop y de Windows

1. Docker Desktop → icono de la bandeja → **Restart**. Espera a que arranque y lanza `pnpm demo`.
2. Reinicia Windows, abre Docker Desktop y lanza `pnpm demo`.

En los dos casos, `docker network inspect cora_local` debe seguir mostrando la opción `127.0.0.1`,
`pnpm demo` no debe volver a crear la red y la verificación debe pasar.

## P-12 Detección de un arranque inseguro

Durante unos segundos esta prueba **expone a propósito** los puertos a la red local. Hazla en una
red de confianza y con el cortafuegos activo.

```powershell
pnpm demo:parar
npx --yes supabase@3.5.0 start --workdir backend/supabase
docker ps --format "table {{.Names}}\t{{.Networks}}\t{{.Ports}}"
pnpm supabase:verificar
docker ps --filter label=com.supabase.cli.project=cora-mvp
```

PASS si:

- El primer `docker ps` muestra `0.0.0.0:…` en la red `supabase_network_cora-mvp`.
- `pnpm supabase:verificar` termina con `INSEGURO (R2)`, enumera los puertos y dice que ha parado
  Supabase.
- El último `docker ps` no muestra ningún contenedor.

Después, vuelve al arranque seguro con `pnpm demo`.

## P-10 `pnpm demo:reset` (BORRA los datos de prueba: al final)

```powershell
pnpm demo:reset
docker ps --format "table {{.Names}}\t{{.Networks}}\t{{.Ports}}"
```

PASS si el reset termina, aparece `Puertos de Supabase solo en 127.0.0.1`, todos los contenedores
siguen en `cora_local` con `127.0.0.1:…`, el mensaje de las plantillas OTP aparece y, tras el reset,
se puede crear una familia nueva (OTP incluido).

## Resultado

| Prueba | Fecha y hora | Resultado | Evidencia |
|---|---|---|---|
| P-01 | | | |
| P-02 | | | |
| P-03 | | | |
| P-04 | | | |
| P-05 | | | |
| P-06 | | | |
| P-07 | | | |
| P-08 | | | |
| P-09 | | | |
| P-10 | | | |
| P-11 | | | |
| P-12 | | | |

Criterio de cierre de R2: P-02, P-03, P-05, P-06, P-07, P-09, P-10, P-11 y P-12 en PASS y la CI en
verde. P-01 es la referencia de partida y P-08 es opcional.
