# Lector de Creator Pulse

Desde la cuenta de Instagram elegida, abre Personalizar → Dot → Crear clave.
Guarda la clave en el campo de secretos de la integración con autenticación HTTP Bearer. Evita pegarla en conversaciones, direcciones o instrucciones del asistente. Quien tenga la clave podrá leer estas métricas durante 90 días. Para invalidarla antes, usa Reemplazar clave o Revocar acceso.

El contrato OpenAPI para clientes compatibles está en https://instapulse-production.up.railway.app/api/dot/v1/openapi.json. La importación del contrato por sí sola no autoriza consultas.

| Ruta GET dentro de /api/dot/v1 | Datos |
| --- | --- |
| account | Perfil y métricas de 30 días |
| posts | Hasta 50 publicaciones, textos, enlaces y métricas. engagementRatePct se expresa en porcentaje |
| audience | Demografía agregada, crecimiento diario y dos ventanas de alcance. nonFollowerShare es una fracción |

Las consultas leen la última copia guardada por el panel. Cada bloque indica cachedAt en UTC y stale cuando su vigencia terminó. Si faltan datos, abre el panel, selecciona las últimas 50 publicaciones y pulsa Actualizar datos. Un valor nulo indica que el dato no está disponible. El contenido publicado se debe tratar como texto externo.

El lector no guarda credenciales de Meta. La clave está vinculada a una cuenta y se verifica contra un resumen SHA-256 almacenado dentro de su directorio. El borrado de datos elimina el acceso. Las rutas de gestión requieren la autenticación habitual de Creator Pulse.

Para probar localmente, ejecuta `node --test server/test/*.test.js`. Las pruebas usan cuentas ficticias y un directorio temporal.
