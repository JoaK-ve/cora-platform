# Pruebas reales en la nube — 2026-12-09

Teléfonos físicos del propietario (Protegido y Familia, Honor), Supabase Cloud, APK descargados por enlace. Sin portátil ni USB.

## Prueba 1 (APK da9da79 y anteriores)

| Punto | Resultado |
| --- | --- |
| Vinculación, OTP por correo, SOS y su ciclo completo | PASS |
| Mapa | FALLO: CARTO pedía clave («API key required»). Corregido en da9da79 (OpenStreetMap + Leaflet incluido). |
| Aviso push con CORA Familia minimizada | OBSERVADO: un aviso llegó tarde y otro no llegó. El servidor entregó todos a FCM en 0,8–9,7 s; el retraso estaba entre FCM y el teléfono. |

## Prueba 2 (APK 8c23b21, 21:38 UTC)

Cambios: aviso inmediato por trigger, confirmación de recepción desde CORA Familia, botón Mapa/Satélite.

| Punto | Resultado |
| --- | --- |
| Funcionamiento general | PASS («todo bien», propietario) |
| Tiempo del aviso SOS hasta el móvil de Familia | **1 s**, medido con «Aviso recibido en tu móvil (N s)» |

Pendiente: repetir con Familia minimizada mucho rato y con la pantalla apagada, con los ajustes de batería de Honor aplicados.

## Prueba 3: Familia con el móvil bloqueado (22:44–22:55 hora de Madrid)

Tiempos del servidor (`notification_outbox`, `delivered_at` confirmado por el teléfono):

| Aviso (UTC) | Servidor → FCM | Hasta el móvil | Estado del móvil |
| --- | --- | --- | --- |
| 21:36:15 | 0,3 s | 0,6 s | en uso |
| 21:38:15 (reaviso) | 0,5 s | 0,8 s | en uso |
| 21:44:09 | 0,8 s | 82,2 s | bloqueado |
| 21:51:57 | 1,0 s | 33,6 s | bloqueado |
| 21:55:05 | 1,0 s | 26,8 s | bloqueado; la notificación apareció al desbloquear |

Conclusión: el servidor entrega a FCM en ≤ 1 s siempre. El retraso es del teléfono bloqueado
(Doze y gestión de batería de Honor). Medidas: exención de optimización de batería pedida desde
CORA Familia, SOS a pantalla completa (la notificación visible evita que FCM rebaje la prioridad de
los mensajes de datos) y ajustes de Honor (Inicio de aplicaciones: gestionar manualmente).

## Prueba 4: widget SOS (2026-12-10)

| APK | Teléfono | Resultado |
| --- | --- | --- |
| Protegido 3015bba (react-native-android-widget) | Honor y Xiaomi | FALLO: el lanzador acepta colocarlo y lo quita al soltarlo |
| Protegido d898da6 (widget nativo, `plugins/withSosWidget.cjs`) | Honor | PASS (propietario, 18:11 Madrid) |

El emulador de CI no permite colocar widgets desde la app (`requestPinAppWidget` sin soporte en su
lanzador): allí solo se comprueba que el widget está registrado y que el enlace abre la cuenta atrás.
