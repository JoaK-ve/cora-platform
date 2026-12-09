# CORA — Registro de hito de pruebas físicas

**Fecha:** 8 de diciembre de 2026  
**Proyecto:** CORA — Mama Segura / JoaK Digital  
**Hito:** Primera prueba funcional en dos teléfonos Android reales.

## 1. Objetivo

Comprobar que CORA Protegido y CORA Familia pueden instalarse, arrancar, vincularse y completar el flujo principal de una alerta SOS utilizando dispositivos Android físicos.

## 2. Entorno de pruebas

- Dos APK Android de depuración.
- Backend Supabase ejecutado localmente.
- Docker Desktop y WSL 2.
- Comunicación mediante USB y ADB Reverse.
- Autenticación familiar mediante código OTP.
- Sin GPS, coordenadas reales ni notificaciones push.

## 3. Resultados obtenidos

| Prueba | Resultado |
|---|---|
| Instalación CORA Protegido | Superada |
| Instalación CORA Familia | Superada |
| Arranque de ambas aplicaciones | Superado |
| Acceso OTP de Familia | Superado |
| Creación de familia | Superada |
| Generación del código de vinculación | Superada |
| Vinculación entre teléfonos | Superada |
| Envío SOS desde Protegido | Superado |
| Recepción SOS en Familia | Superada |
| Estado «Recibida» en Protegido | Superado |
| Aceptación por el familiar | Superada |
| Estado «Aceptada» en Protegido | Superado |
| Resolución de la alerta | Superada |

## 4. Observaciones

- Se mostró un aviso de escalado «Nadie ha confirmado la alerta» al transcurrir aproximadamente dos minutos antes de que el familiar aceptara la alerta.
- Posteriormente, la aceptación se registró correctamente.
- CORA Protegido mostró finalmente «Alerta resuelta».
- El segundo teléfono inicialmente previsto presentó problemas de conexión USB. Se utilizó temporalmente un teléfono del taller.

## 5. Cierre de la sesión

- Supabase detenido correctamente mediante `pnpm demo:parar`.
- Contenedores Docker detenidos.
- Datos locales conservados en el volumen Docker.
- No se realizó ningún despliegue ni fusión de PR.

## 6. Próximas pruebas

1. Repetir con los teléfonos definitivos.
2. Comprobar persistencia tras cerrar y abrir ambas aplicaciones.
3. Probar SOS sin conexión y posterior reintento.
4. Revisar el comportamiento del escalado de alertas.
5. Continuar la validación técnica y de seguridad antes de cualquier prueba remota.

## 7. Conclusión

**HITO SUPERADO: primera prueba física funcional de CORA.**

Las dos aplicaciones Android completaron correctamente el ciclo principal de una alerta SOS, desde su envío hasta su resolución, utilizando un backend local.

Este resultado valida el flujo básico en el entorno de pruebas, pero no supone todavía una validación de emergencias reales, geolocalización, notificaciones push ni funcionamiento en producción.

## 8. Anexo — Controles automáticos tras la revisión del CTO (9 de diciembre de 2026)

Cambios revisados en el PR #14: corrección de `revoke_device` del PR #12 incorporada (y la migración del acuse «Recibida» renombrada a `20261208150000_sos_seen.sql`), renovación de sesión single-flight, `adb reverse` solo en los teléfonos elegidos, reintento del acuse «Recibida» ante fallos pasajeros y estado «Comprobando conexión» en CORA Protegido.

| Control | Resultado | Dónde |
|---|---|---|
| Formato, lint, tipos y tests unitarios (20) | Superado | CI, commit e2f862b |
| Escaneo de secretos (gitleaks) | Superado | CI, commit e2f862b |
| Supabase local: pgTAP e integración | Superado | CI, commit e2f862b |
| Compilación de los dos APK debug | Superada | CI, commit e2f862b |
| Recorrido E2E en emulador Android 14 con los APK | Superado | CI, commit e2f862b |

El recorrido E2E cubre: OTP, creación de familia, vinculación, persistencia tras cerrar y abrir, SOS, «Recibida», aceptación, resolución, SOS sin conexión con reintento y segunda pulsación sin alerta duplicada.

En el commit anterior (1ffbef7), el primer paso del E2E falló una vez: la primera pantalla de CORA Familia no apareció en 30 s tras arrancar el emulador. Se añadieron una reapertura en ese primer arranque y un diagnóstico automático. La causa no se ha confirmado.

Pendiente en teléfonos físicos: los puntos 1 a 4 de la sección 6 y los cambios de este anexo.
