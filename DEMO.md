# CORA — Demo local del circuito SOS (navegador)

CORA Protegido y CORA Familia en el navegador del portátil, conectadas a Supabase **local**.
Todo es de prueba: SOS simulado (`is_drill`), ubicación simulada (`SIM-01`), sin GPS, sin push y
sin teléfonos. Nada sale del portátil.

## Necesitas (una sola vez)

1. **Docker Desktop** abierto.
2. **Node 22** y **pnpm**: en PowerShell, `corepack enable` (activa pnpm).
3. El repositorio en esta rama y, dentro de la carpeta: `pnpm install`

## Arrancar

```powershell
pnpm demo
```

La primera vez tarda varios minutos (descarga Supabase). Cuando termine, abre:

| Qué | Dirección |
|---|---|
| CORA Familia | http://localhost:8081/?perfil=familia |
| CORA Protegido (otra pestaña) | http://localhost:8081/?perfil=protegido |
| Correos con los códigos de acceso | http://127.0.0.1:54324 |

## Recorrido

1. **Familia:** escribe un correo ficticio (p. ej. `familiar-a@ejemplo.test`) → «Enviar código».
   Abre los correos (Mailpit), copia el código de 6 cifras y entra.
2. **Familia:** «Crear familia». En **Círculo**: «Añadir» persona protegida → «Generar código de vinculación».
3. **Protegido:** escribe ese código → «Vincular».
4. **Protegido:** mantén pulsado **SOS 3 segundos** → «Enviar SOS».
5. **Familia → Alertas:** aparece la alerta y el aviso dentro de la app.
6. **Escalado:** en otra terminal, `pnpm demo:reloj 120` (reaviso a la familia) y `pnpm demo:reloj 300`
   (aviso al administrador). También ocurre solo si esperas 2 y 5 minutos reales.
7. **Familia:** «Aceptar: yo me encargo» → Protegido muestra «Familiar A está en ello».
8. **Familia:** «Atendida» → Protegido muestra «Alerta resuelta».

Para repetir con otro teléfono: en Círculo, «Revocar» y generar un código nuevo.

## Parar

`Ctrl+C` en la terminal de `pnpm demo` y después `pnpm demo:parar` (los datos de prueba se
conservan para el siguiente arranque).

Para empezar de cero: `pnpm demo:reset` (**borra** los datos de prueba locales).

## Supabase solo en 127.0.0.1 (R2)

La CLI de Supabase publica sus puertos sin indicar IP y Docker los abría en todas las interfaces
del portátil (`0.0.0.0`): la API, Postgres y los correos con los códigos OTP quedaban accesibles
desde la Wi-Fi. Ahora los scripts de CORA arrancan Supabase en una red Docker propia,
`cora_local`, creada con `com.docker.network.bridge.host_binding_ipv4=127.0.0.1`, y pasan
`SUPABASE_NETWORK_ID=cora_local` y `--network-id cora_local` a todas las órdenes de la CLI.

- **Creación y persistencia.** La red se crea sola en el primer `pnpm demo` o
  `pnpm android:prueba` y se conserva entre arranques, reinicios de Docker Desktop y de Windows.
  Solo desaparece si se borra a mano o con «Clean / Purge data» de Docker Desktop; en ese caso se
  vuelve a crear sola en el siguiente arranque.
- **Migración.** Si Supabase seguía en marcha desde una versión anterior (en la red de la CLI), el
  primer arranque lo detecta, lo para sin borrar datos y lo arranca en `cora_local`. Los datos
  están en volúmenes con el nombre del proyecto, no de la red.
- **Comprobar los puertos.** `pnpm supabase:verificar` lista las publicaciones; también se ejecuta
  sola tras cada arranque. En PowerShell:
  `docker ps --format "table {{.Names}}\t{{.Networks}}\t{{.Ports}}"` debe mostrar solo
  `127.0.0.1:…` y la red `cora_local`.
- **Si la verificación falla** (`INSEGURO (R2)`): Supabase se ha parado. Arráncalo con
  `pnpm demo` o `pnpm android:prueba`, nunca con `npx supabase start` a mano.
- **Si la red tiene una configuración incorrecta** (otra opción o creada a mano): el script se
  detiene sin reutilizarla. `pnpm demo:parar`, `docker network rm cora_local` y repetir.
- **Órdenes manuales de la CLI:** usa `node scripts/supabase-local.mjs <start|stop|status|reset|test|verificar>`.
  Un `npx supabase start` sin la red vuelve a publicar en `0.0.0.0` (la verificación lo detecta y
  lo para); `supabase test db` sin `--network-id cora_local` falla porque no encuentra su red.

Qué protege: nadie en la red local alcanza la API, Postgres ni Mailpit de Supabase local. Qué no
cubre: cualquier programa del propio portátil sigue llegando a `127.0.0.1`; las claves locales
siguen siendo las de demostración (R1); el servidor web de Expo (puerto 8081) es un riesgo aparte
(R2-b, ver `docs/decisions/DECISIONS.md`).

## Limitaciones conocidas

- Las sesiones se guardan en el navegador (localStorage). En el teléfono irán cifradas (I5).
- Supabase local publica sus puertos solo en `127.0.0.1` (R2 implementado, pendiente de validación
  en el portátil). El servidor web de Expo (8081) sigue escuchando en la red local (R2-b).
- Las claves locales son las de demostración de Supabase (R1 pendiente); solo sirven en local.
