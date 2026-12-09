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
