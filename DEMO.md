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

`Ctrl+C` en la terminal de `pnpm demo` y después `pnpm demo:parar`.

## Limitaciones conocidas

- Las sesiones se guardan en el navegador (localStorage). En el teléfono irán cifradas (I5).
- Supabase local publica sus puertos en el equipo (R2 pendiente); no lo expongas a Internet.
- Las claves locales son las de demostración de Supabase (R1 pendiente); solo sirven en local.
