# Análisis antes de compilar: widget y alarma a pantalla completa (2026-12-11)

Contexto: CORA 0.2.0 (8c8762f) en el Honor de JoaK. Fallan dos cosas que dimos por buenas sin
comprobarlas en un teléfono real. Este documento separa lo **comprobado** de lo **supuesto**.

## Reglas a partir de ahora
1. Nada de «debería salir X» sin comprobarlo. Lo que no se haya visto en el Honor se marca
   **por confirmar en tu móvil**.
2. El emulador prueba también la **actualización** encima de la versión publicada, no solo la
   instalación limpia.
3. Cada versión lleva **diagnóstico visible** en la app, para que un fallo se explique solo.
4. Antes de compilar, este análisis: causa probable, cambio, cómo se comprueba y qué queda por
   confirmar en el Honor.

## 1. Alarma a pantalla completa (Familia)

**Comprobado**
- Los dos SOS de hoy (18:21 y 18:28) llegaron al móvil y se confirmaron en 1,3 s: el código que
  dispara la alarma se ejecutó en el teléfono (datos del servidor).
- En Alertas no sale la tarjeta de permiso: Android dice a la app que la pantalla completa está
  permitida.
- En los ajustes del Honor no aparece ninguna opción de «pantalla completa».

**Causas posibles (sin confirmar), de más a menos probable**
1. La alarma *sustituye* al aviso push que ya se ve (misma etiqueta). Android lo trata como una
   actualización del aviso existente y no abre la pantalla completa. Encaja con lo que viste: «llegó
   como push».
2. La app comprueba si está «abierta» antes de disparar la alarma; en segundo plano en el Honor esa
   comprobación puede dar «sí» y saltarse la alarma.
3. MagicOS rebaja los avisos a pantalla completa a un aviso normal si la app no tiene permiso para
   «mostrarse sobre otras apps» o «ventanas emergentes en segundo plano».

**Cambios**
- La alarma pasa a ser un aviso nuevo (etiqueta propia) y después retira el push normal.
- Quitar la comprobación de «app abierta» del lado JS: decide el código nativo.
- Si el Honor no abre la pantalla completa, se usa el permiso «Mostrar sobre otras apps» (lo usan
  las apps de alarma) y la app lo pide con una tarjeta.
- Botón **«Probar alarma»** (la dispara el código nativo a los 10 s, sin servidor).
- **Registro del último aviso** visible: hora, si llegó, si se intentó la alarma y qué respondió
  Android.

**Cómo se comprueba**
- Emulador (Android estándar): pantalla bloqueada → SOS → se comprueba que se abre la pantalla roja
  (nueva prueba automática).
- **Por confirmar en tu móvil:** que el Honor la muestre igual. Si no sale, el registro dirá en qué
  paso se queda.

## 2. Widget SOS (Protegido)

**Comprobado**
- El widget funciona al tocarlo (prueba del 10-12).
- En 0.2.0 sigue sin línea de estado y «+ SOS en inicio» no desaparece: la app no ve el widget.
- El lanzador del Honor no deja que una app coloque widgets (salen los pasos manuales).

**Causas posibles (sin confirmar)**
1. Al actualizar la app, el Honor no pide al widget ya colocado que se redibuje: sigue con el
   diseño antiguo y no deja la marca de «colocado».
2. El Honor no informa a la app de los widgets colocados (la consulta devuelve 0).

**Cambios**
- El widget se redibuja y deja su marca al actualizarse la app y al reiniciar el móvil.
- La app le manda el estado directamente, sin depender de esa consulta.
- En el aviso de pasos manuales: botón «Ya lo he puesto», que esconde «+ SOS en inicio».
- Diagnóstico junto a la versión: widgets que ve Android, marca del widget y última vez que se
  dibujó.

**Cómo se comprueba**
- Emulador: instala la versión publicada, actualiza encima y comprueba que la app y el widget
  reciben la actualización. El lanzador del emulador no permite colocar widgets desde una prueba
  automática, así que la colocación real **solo se puede confirmar en tu móvil**.
- Prueba rápida pendiente de ti: quitar y volver a poner el widget, y abrir Protegido.

## Compilación
Se compilan las dos apps (Familia por la alarma, Protegido por el widget) solo cuando pase el
emulador, con versión 0.2.1 visible y con los QR.

## Actualización 20:40 — causas confirmadas en el emulador

- **Widget: causa real encontrada.** El archivo Android del widget se llamaba `widget.native.tsx`
  y el de la web `widget.ts`. Metro (el empaquetador) busca primero por extensión `.ts` y luego por
  plataforma, así que en los APK se cargaba la **versión web**: no avisaba al widget, decía siempre
  «no hay widget» y no podía colocarlo. Explica los tres síntomas del Honor. Arreglo: mismo nombre
  de extensión (`widget.native.ts`) y una prueba automática que impide que vuelva a pasar.
- **Alarma:** en el emulador (Android estándar) con la pantalla apagada y **sin** «Mostrar sobre
  otras apps», la pantalla roja se abre (registro: «pantalla completa permitida · apertura directa
  no»). En el Honor queda **por confirmar en tu móvil** con el botón «Probar alarma».
