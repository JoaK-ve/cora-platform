# CORA — Plan de la prueba técnica Android

**Estado:** PROPUESTA pendiente de aprobación del CTO. No ejecutada.
**Fase:** siguiente fase tras la fundación ("Fase 1 — Prueba técnica Android" en `ROADMAP.md`).

## 1. Objetivo

Demostrar en dispositivos Android **físicos** si la arquitectura prevista (React Native +
módulo nativo Kotlin + backend de pruebas) puede capturar ubicación de forma fiable en segundo
plano y transmitir eventos SOS sin pérdidas ni duplicados. El resultado es un informe con
evidencia, no una app de producto.

Un resultado en emulador no valida ninguna capacidad de background. Solo sirve para depurar.

## 2. Alcance de la prueba (y nada más)

Una app de prueba mínima ("spike"), claramente marcada como prueba, con:

- Pantalla única de diagnóstico: estado de permisos, última captura (hora, precisión, fuente),
  cola local, estado de cada evento SOS.
- Módulo Kotlin: Fused Location Provider, Foreground Service con notificación persistente,
  cola local persistente.
- Botón "SOS de prueba" que genera eventos marcados `test = true`.
- Backend de pruebas **local o gratuito** con un único endpoint idempotente que responde con
  confirmación de recepción. Sin datos reales. Su forma concreta (Supabase local vía Docker o
  un proyecto gratuito) requiere aprobación previa.

Fuera de alcance: pantallas de producto, autenticación real, gestión familiar, push FCM a
otros miembros, iOS.

## 3. Casos de prueba

| ID | Qué se valida | Criterio de PASS (a confirmar por el CTO) |
|---|---|---|
| AT-01 | Permisos: flujo "mientras se usa" → "todo el tiempo"; denegado; revocado desde Ajustes | La app detecta y muestra cada estado sin fallar; nunca muestra una posición como actual sin permiso |
| AT-02 | Captura en primer plano | Capturas con hora de captura y precisión registradas |
| AT-03 | Background con app minimizada | Capturas continúan con el intervalo configurado |
| AT-04 | Pantalla apagada ≥ 60 min, dispositivo en reposo | Se registra el número real de capturas frente a las esperadas y los huecos |
| AT-05 | Foreground Service y notificación persistente | Servicio vivo y notificación visible durante toda la sesión; comportamiento al deslizarla o al cerrar la app |
| AT-06 | Consumo de batería | % de batería/hora medido en 2 h con pantalla apagada, con y sin el servicio |
| AT-07 | Restricciones de fabricante (Doze, optimización de batería, "apps en suspensión") | Comportamiento documentado por fabricante con optimización activada y desactivada |
| AT-08 | Pérdida y recuperación de Internet (modo avión, Wi-Fi ↔ datos) | Nada se pierde: lo capturado sin red se envía al volver la red |
| AT-09 | Persistencia local de SOS: activar sin red, matar la app, reiniciar el teléfono | El evento sigue en la cola tras cada paso y se transmite al recuperar red |
| AT-10 | Transmisión idempotente: reintentos forzados y doble envío | El backend guarda exactamente un evento por `idempotency_key` |
| AT-11 | Confirmación real de recepción | La app solo marca "recibido por servidor" tras la respuesta del backend con el id del evento |
| AT-12 | Reinicio del dispositivo | Se documenta qué se reanuda solo y qué necesita intervención del usuario |

Cada caso se registra con el formato de `TESTING.md` (ID, precondiciones, pasos, esperado,
observado, evidencia no sensible, PASS / FAIL / BLOCKED / NOT RUN).

## 4. Estados que la app de prueba debe distinguir

Evento generado localmente → pendiente de transmisión → recibido por servidor. La prueba **no**
cubre notificación aceptada por proveedor, notificación leída ni emergencia atendida; esos
estados no se marcarán en ningún caso.

## 5. Dispositivos

Mínimo recomendado: los cuatro Android del piloto si es posible, y al menos dos fabricantes
distintos, idealmente uno con capa agresiva de ahorro de batería (p. ej. Xiaomi, Huawei, Oppo
u otro) y uno cercano a Android puro. Registrar modelo, versión de Android, capa del fabricante
y versión de la app.

## 6. Datos y privacidad

- Las ubicaciones capturadas durante la prueba son reales por naturaleza: se quedan en el
  dispositivo y en el backend de pruebas, no se suben a GitHub, capturas, logs compartidos ni
  servicios de IA. Los informes usan solo métricas (número de capturas, precisión media,
  huecos, batería), nunca coordenadas.
- El backend de pruebas se borra al terminar.

## 7. Decisiones que necesita el CTO antes de empezar

1. Versión de React Native y si se usa Expo (prebuild/dev client) o React Native CLI.
2. Backend de pruebas: Supabase local (Docker, sin coste) o proyecto Supabase gratuito.
3. Almacenamiento de la cola local (p. ej. SQLite/Room en Kotlin) y si vive en nativo o en JS.
4. Intervalo y precisión de captura a probar.
5. Lista de dispositivos disponibles.
6. Criterios de PASS numéricos (huecos tolerables, consumo máximo).

## 8. Entregable

Informe técnico con dispositivos, versiones, resultados por caso, consumo observado,
limitaciones encontradas y propuestas de decisión para `DECISIONS.md`.
