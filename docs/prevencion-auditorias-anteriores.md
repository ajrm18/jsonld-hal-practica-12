# Prevención de fallos de auditorías anteriores (Práctica 12)

Fuentes leídas antes de escribir código:
- `Downloads\1\au\Auditoria_Practica1.md` … `Auditoria_Practica11.md` (solo lectura);
- las tablas de prevención de la P7, la P10 y la P11 (`jwt-rbac-practica-11/docs/prevencion-auditorias-anteriores.md`, R01–R37).

Cada fila es un fallo que apareció en más de una auditoría, o uno de la P11 que quedó abierto. La
última columna dice qué se hizo en esta práctica y dónde se comprueba. Al final de la práctica,
la auditoría P12 (`AUDITORIA_PRACTICA_12.md`, sección 9) vuelve a revisar cada fila y la marca
como **prevenido**, **no aplica** o **persiste**.

| R | Fallo recurrente | Auditorías | Cómo se previene en la Práctica 12 |
|---|---|---|---|
| R01 | `npm run lint` falla | P1-04, P2, P3-03, P4-09 | `npm run lint` (oxlint `--type-aware --deny-warnings`) limpio antes de cada commit y como paso del CI |
| R02 | Sin pruebas o pruebas de plantilla | P1-08, P2-06, P3-03, P4-02, P5-05 | Pruebas unitarias de `aJsonLd`, `hal.util`, `baseUrlDe`, las transformaciones canónicas (ida y vuelta, `NaN`, moneda), `MedicamentosService`, `FhirIdPipe` y `OperationOutcomeFilter`; e2e nueva `test/semantica.e2e-spec.ts` |
| R03 | CI inexistente o sin lint ni pruebas | P3-03, P4-03, P5-05 | `.github/workflows/ci.yml` en la raíz: lint, build, unitarias, e2e con cobertura, y además arranca la API y corre `validar-jsonld.mjs` y `verificar-semantica.sh` |
| R04 | Render despliega aunque el CI falle | P3-07, P5-05, P6-04, P7-10, P8-07, P9-13 | `autoDeployTrigger: checksPass` en `render.yaml` |
| R05 | Dependencias ocultas por el `node_modules` de `Downloads\1` | P2-09, P8-17 | `npm ci` y los dos scripts de verificación desde un clon limpio en `%TEMP%`, y el CI en `ubuntu-24.04` |
| R06 | Entradas inválidas que provocan 500 | P1-01, P2-01..03, P3-01/02, P4-04/05, P5-07 | Las rutas nuevas de productos reutilizan `IdDeRuta` (1..2147483647, 400 si no); FHIR valida el id con `[A-Za-z0-9\-.]{1,64}` (400 `OperationOutcome`), sin `ParseIntPipe` |
| R07 | Errores que filtran detalles internos | P5-01, P3-17, P6-01, P8-04 | `OperationOutcome.diagnostics` solo lleva el mensaje de la excepción HTTP (`Medication/x no existe`), nunca la pila; las transformaciones canónicas lanzan `ErrorTransformacion` con mensajes fijos |
| R08 | Sin timeout hacia una dependencia | P5-02 | No aplica en la API (no llama a servicios externos). `validar-jsonld.mjs` usa `AbortSignal.timeout` al pedir el contexto de schema.org |
| R09 | Un fallo del backend tumba el servicio | P3-06, P4-01 | Se reprodujo que la ruta literal de la guía (`:id/ld+json`) impide arrancar; el CI arranca la API compilada, así que esa regresión no pasaría |
| R10 | Sin endpoint de salud | P3-06, P4-11, P5-08 | `/api/v1/health` intacto (comprobación 1 del script); `healthCheckPath` en Render |
| R11 | `X-Powered-By` y sin cabeceras de seguridad | P3-15, P4-14, P5-10 | Se conservan `disable('x-powered-by')` y `nosniff` de `configurarApp` (e2e heredada) |
| R12 | Endpoint de plantilla "Hello World!" | P1-06, P5-10 | No existe (`git ls-files` en la auditoría) |
| R13 | Puerto ocupado / pila completa | P4-09, P5-15 | `bootstrap().catch` con una línea; puertos propios de la P12: API 3012, Postgres 5437 |
| R14 | Versiones de Node desalineadas | P3-08, P5-09, P8-06 | `engines: 24.x`, `.nvmrc` 24, Node 24 en el CI y `NODE_VERSION=24` en Render; build `npm ci --include=dev && npm run build`. El equipo local tiene Node 26.1.0 (aviso `EBADENGINE`, documentado) |
| R15 | Acciones deprecadas / `ubuntu-latest` | P3-16, P4-13 | `ubuntu-24.04`, `actions/checkout@v5`, `actions/setup-node@v5` |
| R16 | Vulnerabilidades / dependencias sin uso | P4-18, P5-14, P6-03, P8-11, P9-14 | Una sola dependencia nueva, `jsonld` (solo de desarrollo, la usa `validar-jsonld.mjs`); `npm audit --omit=dev` en la auditoría |
| R17 | Secretos o URLs fijas | P5-06, P9-03 | `DATABASE_URL` solo por variable de entorno (`sync: false`); la URL pública por `PUBLIC_BASE_URL`, sin `localhost` en el código; `.env.example` con valores de ejemplo evidentes; `git log -p --all` revisado antes de cada push |
| R18 | Configuración insegura en producción | P3-04, P5-04, P8-09, P9-05/10 | `synchronize` apagado y `migrationsRun` en producción; SSL con `rejectUnauthorized: true` (heredado); `trust proxy` de **1 salto** (no `true`), para que el cliente no pueda falsear el protocolo saltándose el proxy de Render |
| R19 | Documentación desactualizada o con marcadores | P1-07, P3-09, P4-06, P5-11 | README y BITACORA con links reales y salidas medidas; lo que redacta Anthony (preguntas de cierre, nota del reto FHIR, campo manual de IA) va marcado como espacio vacío, no con texto inventado |
| R20 | Logs ruidosos o sin motivo | P3-17, P5-08, P6-02, P7-09, P8-08 | Se conservan el log de una línea por petición (`CorrelationIdMiddleware`) y el filtro de errores de base de datos |
| R21 | Accesibilidad / favicon | P1-03, P4-08, P4-14 | No aplica: la única interfaz es Swagger UI (se conserva su CSS accesible) |
| R22 | Script de verificación con falso positivo | P9-02, P10-05 | `verificar-semantica` comprueba cuerpo, `Content-Type`, que `@id` == `_links.self`, y sigue cada `href`. Se probó contra un host caído: 0 PASS y salida 1 |
| R23 | Procesos huérfanos y datos en una base compartida | P9-20 | Contenedor propio `postgres-p12` (5437), bases `productos_p12` y `productos_p12_e2e`; la API se apaga por puerto al terminar cada paso; la comprobación 7 borra su producto de prueba (también si falla, con `trap`) |
| R24 | Servicios de Render dormidos | P7-08, P8-10, P9-08 | Sección "Antes de la demo" en el README; los scripts usan `--max-time 90` |
| R25 | `curl.exe` sin TLS en este equipo | P6–P9, P9-20 | Ejemplos con `curl.exe`; `verificar-semantica.ps1 -SinRevocacion` agrega `--ssl-no-revoke` |
| R26 | Datos que no existen en la nube | P9-12 | Migración idempotente `DatosDemoSemana12` (3 productos, solo si la tabla está vacía); los scripts toman el primer id real de la colección en lugar de suponer el 1 |
| R27 | Log `success` antes de confirmar | P7-05 | No aplica: la P12 no agrega operaciones de escritura |
| R28 | Mensajes perdidos por colas no durables | P7-01 | No aplica: no hay colas |
| R29 | Dependencia de un despliegue ajeno | P5-16, P9-03 | Servicio propio `ajrm18-p12-semantica-api` y base propia `practica-12` en Neon. La única dependencia externa es el contexto de schema.org, y solo en el script de validación (el CI usa `--sin-red`) |
| R30 | Cobertura sin umbral / solo dependencias simuladas | P7-15, P8-12, P9-14 | e2e con Postgres real y el umbral de cobertura heredado (85/60/80/85) en el CI |
| R31 | Correlation id fijo o inválido | P9-06 | Se conserva `CorrelationIdMiddleware` |
| R32 | Ids que se truncan o desbordan | P1-05, P4-05 | `IdDeRuta` en todas las rutas nuevas de productos; `transformarDesdeCanonico` rechaza `"abc"`, `"1e3"`, `"007"`, `"0"` y `> 2147483647` (la guía hacía `Number()` y dejaba pasar `NaN`) |
| R33 | Funciones de depuración en producción | P4-07, P6-01 | Swagger sigue público (decisión heredada, P11-16); sin endpoints de depuración nuevos |
| R34 | Healthcheck que miente | P7-07 | `/api/v1/health` hace `SELECT 1` (heredado) |
| R35 | Datos sensibles en logs | P11 | No aplica en la P12: esta copia no tiene autenticación (ver README, "Por qué esta base") |
| R36 | Enumeración de usuarios | P11 | No aplica: sin usuarios |
| R37 | Defensa solo en el gateway | P11-03 | No aplica: la P12 no tiene gateway |
| R38 | **P11-04 (abierto):** contraseñas triviales aceptadas en producción | P11-04 | No aplica a esta base: la copia de apisemana2 no tiene usuarios ni contraseñas. Se registra para que no se pierda si la P12 se fusiona con la P11 |
| R39 | **P11-05 (abierto):** tabla de prevención que describe controles que no existen | P11-05, P10-07 | Cada fila de esta tabla cita un archivo o una comprobación real; la auditoría P12 revisa fila por fila |
| R40 | **P11-06 / P10-08 (abierto):** imágenes de contenedor sin versión fija | P11-06, P10-08 | `postgres:16.15` en el CI, la misma versión que `postgres-p12` en local. No hay Dockerfile (Render usa el runtime `node`) |
| R41 | Media type de éxito aplicado también a los errores | (nuevo en la P12) | `@Header('Content-Type', …)` se aplica antes de ejecutar el handler, y un 404 salía como `application/ld+json`. Se detectó al probar. El filtro global quita ese tipo y los errores vuelven a `application/json` (e2e y comprobación 3) |
| R42 | Ruta de la guía incompatible con Express 5 | (nuevo en la P12, como el `*` de semanas anteriores) | Reproducida (`Unexpected +`) en `docs/evidencia-correccion-ruta.txt`; ruta escapada más el alias `/jsonld` |

## Hechos de la API verificados antes de escribir código (Fase 0)

| Afirmación del prompt o de la guía | Verificado | Evidencia |
|---|---|---|
| "La API es ESM" | **No**: compila a **CommonJS**. No hay `"type": "module"` en `package.json`, y `tsconfig` usa `module: nodenext` (sin `"type"`, eso emite CommonJS). Jest corre con `--experimental-vm-modules` (heredado), pero `dist/` es CommonJS. Lo mismo se encontró en la P11 | `package.json`, `tsconfig.json`, `dist/main.js` (`require(...)`) |
| Express 5 | Sí: `express@5.3.0`, `path-to-regexp@8.4.2` | `npm ls express path-to-regexp` |
| Prefijo `api/v1` | Sí: constante `API_PREFIX` y `setGlobalPrefix` en `configurarApp` | `src/api-prefix.ts` |
| `findOne` / `findAll(nombre?)` asíncronos | Sí: los dos devuelven `Promise` (la guía los usa como si fueran síncronos) | `src/productos/productos.service.ts` |
| Existe el campo `categoria` | Sí: `varchar` nullable (esquema v2) | `src/productos/producto.entity.ts` |
| `configurarApp` compartido con la e2e | Sí | `src/configurar-app.ts`, `test/app.e2e-spec.ts` |
| `JsonSchemaValidationPipe` en POST, DTOs en el resto | Sí | `src/productos/productos.controller.ts` |
| El GET por id ya tenía `_links` (HATEOAS de la Semana 2) | Sí, con `href` relativos y `method`. No es trabajo previo de HAL: no tiene `_embedded` ni el media type HAL. Se conservan las 4 relaciones (cambio aditivo) | `docs/evidencia-linea-base.txt` |
| Ya existía algo de JSON-LD, HAL o FHIR en `Downloads\1` | No (búsqueda de `ld+json`, `hal+json`, `_embedded`, `resourceType`, `@context`) | — |
