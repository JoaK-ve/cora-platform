# CORA Familia — Fundamentos de diseño de interfaz

**Estado:** dirección visual aprobada; especificación inicial  
**Versión:** 0.1  
**Fecha:** 2026-12-06

## 1. Objetivo de experiencia

Al abrir CORA, una persona debe comprender rápidamente:
1. Si hay algo que requiere su atención.
2. Cuál es el estado de sus familiares autorizados.
3. Cuándo se actualizó la información.
4. Cómo pedir ayuda o confirmar que está bien.

La interfaz debe reducir incertidumbre, no crear una falsa sensación de seguridad. Nunca presentar una ubicación antigua como actual ni una alerta como recibida si el servidor no la ha confirmado.

## 2. Dirección visual

Seguir la identidad de `docs/brand/IDENTITY.md`:
- Azul profundo `#142B3A`.
- Turquesa `#35B8A5`.
- Ámbar `#F2B65D`.
- Marfil `#F5F2EA`.
- Nunito como familia tipográfica de referencia.
- Superficies limpias, esquinas suaves, iconos sencillos y jerarquía clara.

## 3. Pantalla de inicio — referencia conceptual

El mockup aprobado establece una composición de referencia:
- Cabecera con símbolo y nombre CORA.
- Resumen general del estado familiar, expresado con lenguaje claro.
- Tarjetas individuales para cada miembro autorizado.
- Cada tarjeta muestra estado comprensible y momento de última actualización.
- Acción SOS claramente visible y diferenciada.
- Acción «Estoy bien» accesible cuando corresponda al rol de la persona protegida.
- Navegación inferior simple, con pocas secciones.

El mockup es una referencia de composición y estilo, no una especificación funcional literal. Los nombres, fotografías, ubicaciones, tiempos y estados representados son ficticios y no deben convertirse en datos o requisitos del producto.

## 4. Estados que deben diseñarse

### Ubicación
- Actualizada recientemente.
- En movimiento / sin movimiento, solo si hay evidencia suficiente.
- Última ubicación conocida, con fecha y hora visibles.
- Sin señal o sin actualización.
- Permiso de ubicación desactivado.
- Precisión limitada.

No mostrar «En casa» o «En el colegio» salvo que exista una función de lugares autorizados, consentimiento y una definición funcional aprobada. No inferir lugares a partir de coordenadas en esta fase.

### SOS
Diferenciar visual y textualmente:
- Preparando / enviando.
- Pendiente de conexión.
- Recibido por el servidor.
- Fallido.
- Atención familiar no confirmada.

La confirmación del servidor no significa que un familiar haya leído la alerta ni que los servicios de emergencia estén atendiendo. No prometer entrega garantizada.

### Consentimiento y permisos
- Explicar qué dato se comparte y con quién.
- Mostrar quién tiene acceso.
- Permitir consultar y controlar el consentimiento de ubicación.
- Informar de cambios de permisos y registrar su auditoría.
- Hacer comprensible la retirada de acceso.

## 5. Principios de interacción

- Una acción principal clara por pantalla.
- Confirmación explícita para acciones sensibles.
- Evitar gestos ocultos como única forma de ejecutar SOS.
- No usar rojo salvo para urgencia/error real.
- Mensajes breves, humanos y sin tecnicismos.
- Los estados críticos deben incluir texto, icono y, cuando corresponda, acción siguiente.
- Diseñar con tamaños táctiles cómodos y soporte de escalado de texto.

## 6. Accesibilidad y legibilidad

Antes de cerrar componentes:
- Verificar contraste WCAG 2.2 AA como objetivo.
- Comprobar texto ampliado y tamaños de fuente del sistema.
- No codificar significado solo mediante color.
- Revisar lectura con TalkBack.
- Mantener áreas táctiles amplias y etiquetas accesibles.

## 7. Alcance de diseño de la primera entrega

Diseñar y validar:
1. Inicio del familiar administrador.
2. Vista de detalle de una persona protegida.
3. Estado de ubicación antigua/sin conexión.
4. Flujo de envío y estados de SOS.
5. Vista «Estoy bien».
6. Gestión de familiares y permisos.
7. Consentimiento de ubicación.

No diseñar todavía chat, videollamadas, wearables, caídas, IA, marketplace, facturación ni funciones fuera del MVP aprobado.

## 8. Relación con el spike técnico Android

El spike Android es una aplicación de diagnóstico y no debe confundirse con la interfaz final de CORA Familia. Se puede aplicar la identidad de forma ligera a la pantalla de diagnóstico si no distrae de las pruebas técnicas, pero no se deben introducir flujos de producto ni alterar el alcance del spike.

La implementación visual de producción se hará sobre diseños validados y componentes compartidos, no improvisando estilos en cada pantalla.
