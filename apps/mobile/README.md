# apps/mobile

Reservado para la aplicación móvil de CORA (React Native + TypeScript, Android primero; D-004, D-005, D-006).

**Estado:** sin inicializar a propósito.

El uso de Expo con development build y Kotlin para lo crítico fue aprobado por el propietario
el 2026-12-05 (F-001, F-002). Para la prueba técnica Android el CTO aprobó Expo SDK 58 (A-01),
sin biblioteca de navegación (A-02) y Expo Modules API estable (A-03); ver
`docs/decisions/DECISIONS.md`. La app no se ha creado: se inicializará solo con autorización
específica, como parte de la prueba técnica Android (`docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md`).
Antes hay que añadir `apps/*` al workspace pnpm (C-009) y exigir Node.js 22.13 o superior (A-12, C-008).

Los módulos nativos Kotlin (ubicación, Foreground Service, almacenamiento seguro) vivirán
dentro del proyecto Android de esta app.
