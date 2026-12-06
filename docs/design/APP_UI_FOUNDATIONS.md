# CORA Familia — Fundamentos de diseño de interfaz

**Estado:** diseño visual anclado al primer mockup aprobado  
**Versión:** 0.2  
**Fecha:** 2026-12-06

## 1. Regla visual principal

El primer mockup aprobado por el propietario del producto es la referencia visual maestra. La interfaz de CORA Familia debe reproducir fielmente su composición, estilo, símbolo, tipografía, colores, botones, iconografía, superficies y personalidad.

No crear propuestas alternativas ni reinterpretar el diseño. Las pantallas nuevas deben extender el mismo lenguaje visual. Si una decisión requiere apartarse de la referencia, detenerse y solicitar aprobación antes de hacerlo.

## 2. Elementos que deben conservarse

- Logotipo y símbolo CORA originales del primer mockup.
- Azul profundo `#142B3A`, turquesa `#35B8A5`, ámbar `#F2B65D` y marfil `#F5F2EA`.
- Tipografía Nunito.
- Composición luminosa, limpia, profesional y amigable.
- Tarjetas blancas con esquinas suaves.
- Iconos sencillos y amigables.
- Botón SOS claramente visible, rojo como color semántico de urgencia.
- Botón «Estoy bien» con el tratamiento visual del mockup.
- Navegación inferior sencilla.

## 3. Pantalla de inicio

Tomar la pantalla central del primer mockup como referencia de composición:
- Cabecera CORA.
- Resumen general del estado familiar.
- Tarjetas de personas autorizadas con nombre, estado y hora de actualización.
- Acción SOS.
- Acción «Estoy bien» cuando corresponda al rol.
- Navegación inferior.

Los nombres, retratos, lugares, tiempos y estados del mockup son contenido demostrativo. No se deben tratar como datos reales ni como requisitos funcionales automáticos.

## 4. Funcionalidad y honestidad de estados

La fidelidad visual no puede sacrificar la claridad ni la seguridad:
- Mostrar siempre cuándo se actualizó la ubicación.
- Diferenciar ubicación reciente de última ubicación conocida.
- Diferenciar SOS pendiente, enviado, recibido por el servidor y fallido.
- La recepción del servidor no implica que un familiar haya leído la alerta ni que los servicios de emergencia estén atendiendo.
- No presentar lugares como «En casa» o «En el colegio» salvo que exista una función aprobada y autorizada.
- No prometer entrega garantizada.

Los estados funcionales pueden requerir textos explicativos adicionales, pero deben integrarse sin alterar el lenguaje visual aprobado.

## 5. Consentimiento y permisos

- Explicar qué información se comparte y con quién.
- Mostrar quién tiene acceso.
- Permitir consultar y controlar el consentimiento de ubicación.
- Informar de cambios de permisos y registrar su auditoría.
- Hacer comprensible la retirada de acceso.

## 6. Accesibilidad

Mantener el diseño visual y comprobar:
- Contraste WCAG 2.2 AA como objetivo.
- Texto ampliado y tamaños de fuente del sistema.
- Iconos y etiquetas comprensibles.
- TalkBack.
- Áreas táctiles cómodas.

Las correcciones de accesibilidad deben preservar la apariencia aprobada siempre que sea posible. Cualquier cambio visual significativo requiere aprobación.

## 7. Alcance de diseño

Diseñar las pantallas necesarias para:
1. Inicio del familiar administrador.
2. Detalle de una persona protegida.
3. Ubicación antigua/sin conexión.
4. Envío y estados de SOS.
5. «Estoy bien».
6. Familiares y permisos.
7. Consentimiento de ubicación.

No diseñar chat, videollamadas, wearables, caídas, IA, marketplace, facturación ni funciones fuera del MVP aprobado.

## 8. Relación con el spike técnico Android

El spike Android sigue siendo una aplicación de diagnóstico, no el producto CORA Familia. No alterar su alcance técnico. La identidad puede aplicarse de forma ligera a su interfaz si no interfiere con las pruebas.
