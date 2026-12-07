# Práctica 12 — Semántica: JSON-LD, HAL, recurso estilo FHIR y modelo canónico

Integración de Sistemas (PUCE), Semana 12. Autor: Anthony Rosero (`ajrm18`), trabajo individual.

[![CI](https://github.com/ajrm18/jsonld-hal-practica-12/actions/workflows/ci.yml/badge.svg)](https://github.com/ajrm18/jsonld-hal-practica-12/actions/workflows/ci.yml)

La API de productos (NestJS 12 + PostgreSQL) devuelve **el mismo `Producto`** en varias
representaciones, cada una pensada para un consumidor distinto:

| Representación | Ruta | Media type | Para quién |
|---|---|---|---|
| HAL (detalle) | `GET /api/v1/productos/{id}` | `application/hal+json` | clientes REST que navegan por enlaces |
| HAL (colección) | `GET /api/v1/productos[?nombre=]` | `application/hal+json` | ídem, con `_embedded` |
| JSON-LD schema.org | `GET /api/v1/productos/{id}/ld+json` (alias `/jsonld`) | `application/ld+json` | buscadores y máquinas (datos enlazados) |
| Modelo canónico | `GET /api/v1/productos/{id}/canonico` | `application/json` | integración entre sistemas internos |
| Errores | cualquier 4xx/5xx de productos | `application/json` | todos (sin cambios) |
| FHIR `Medication` (reto) | `GET /api/v1/medicamentos/{id}` | `application/fhir+json` | interoperabilidad sanitaria (módulo aparte) |

```mermaid
flowchart LR
  DB[(PostgreSQL<br/>tabla productos)] --> S[ProductosService<br/>findOne / findAll async]
  S --> E[Entidad Producto<br/>id, nombre, precio, categoria]
  E -->|hal.util| HAL["HAL<br/>application/hal+json<br/>_links, _embedded"]
  E -->|jsonld.util| LD["JSON-LD<br/>application/ld+json<br/>schema.org/Product + Offer"]
  E -->|transformarACanonico| CAN["Canónico<br/>identificador, denominacion,<br/>valorMonetario, clasificacion"]
  S -->|404 / 400| ERR["Errores<br/>application/json"]
  MEM[[Datos en memoria]] --> FHIR["FHIR Medication<br/>application/fhir+json"]
  FHIR -->|404 / 400| OO["OperationOutcome<br/>application/fhir+json"]
  BASE[PUBLIC_BASE_URL o<br/>protocolo + host con trust proxy] -.-> HAL
  BASE -.-> LD
```

## Links desplegados

Servicio en Render (plan Free: la primera petición tarda 30-60 s en despertarlo, ver
[Antes de la demo](#antes-de-la-demo)).

| Qué | Link |
|---|---|
| Repositorio | https://github.com/ajrm18/jsonld-hal-practica-12 |
| Swagger | https://ajrm18-p12-semantica-api.onrender.com/api/docs |
| Health | https://ajrm18-p12-semantica-api.onrender.com/api/v1/health |
| Colección HAL | https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos |
| Detalle HAL | https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1 |
| JSON-LD | https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1/ld+json |
| JSON-LD (alias) | https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1/jsonld |
| Canónico | https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1/canonico |
| FHIR `med-001` | https://ajrm18-p12-semantica-api.onrender.com/api/v1/medicamentos/med-001 |
| FHIR inexistente (`OperationOutcome`) | https://ajrm18-p12-semantica-api.onrender.com/api/v1/medicamentos/med-999 |

## Por qué esta base (y no la copia de la P11)

`nestjs-productos-api/` es una **copia** de `apisemana2` (commit `1a24040`), el CRUD de las Semanas
1-2 con PostgreSQL que pide la guía. Se copió sin `.git`, `node_modules`, `dist` ni `.env`.

- **No se modificó `apisemana2`.** Esta práctica cambia la forma de `GET /productos` (de arreglo a
  objeto HAL), y hacerlo ahí rompería a sus consumidores: la P8 (`verificar-contrato`) y el Kong
  de la P9.
- **No se usó la copia con JWT de la P11.** Los endpoints semánticos tienen que ser públicos para
  poder validarlos con herramientas externas (validator.schema.org), y la P11 exige token en todo
  lo que no es el login.

`nestjs-productos-api/README.md`, `BITACORA.md`, `contrato.md` y `docs/` son la documentación
heredada de la Semana 7; la de esta práctica es este README, `BITACORA.md` y `docs/` en la raíz.

## Correcciones a la guía

| Guía | Problema | Qué se hizo |
|---|---|---|
| Rutas `/productos/...` | La API tiene prefijo global `api/v1` | Todas las rutas y todos los `href` llevan `/api/v1` (constante `API_PREFIX`) |
| `@Get(':id/ld+json')` | En Express 5 (`path-to-regexp` v8) el `+` es reservado: la API **no arranca** (`Unexpected + at index 24`) | Reproducido en `docs/evidencia-correccion-ruta.txt`. Se escapó (`':id/ld\\+json'`), así que la URL pública sigue siendo `/ld+json`, y se agregó el alias `/jsonld`, porque `ld%2Bjson` da 404 |
| `const p = this.service.findOne(id)` | `findOne` y `findAll` son **asíncronos**; sin `await` se mapea una `Promise` | `await` en todos los handlers |
| Mapeo de `id`, `nombre`, `precio` | La entidad también tiene `categoria`, y el `id` no se mapeaba | `category` (omitida si es `null`), `productID` y `@id` absoluto. Ver `docs/mapeo-schema-org.md` |
| `RecursoCanonico` | Se usa pero nunca se define | `src/canonico/recurso-canonico.ts` |
| `Number(r.identificador)` | `Number('abc')` da `NaN` sin avisar; la moneda no se valida | `transformarDesdeCanonico` exige un entero de 1 a 2147483647 y `USD`, y si no lanza `ErrorTransformacion` |
| `href: '/productos/1'` | Sin prefijo y relativo | `href` absolutos con `/api/v1`, construidos con `PUBLIC_BASE_URL` o con el protocolo y el host (`trust proxy`) |
| Node 20+ | El proyecto declara `engines: 24.x`; el CI y Render usan 24; este equipo tiene 26.1.0 | Node 24 en el CI y `NODE_VERSION=24` en Render |
| (no lo menciona) | `@Header('Content-Type')` también etiquetaba los **errores** como `ld+json` o `hal+json` | El filtro global quita ese tipo: los errores siguen en `application/json` |

## Variables de entorno

| Variable | Obligatoria | Ejemplo | Uso |
|---|---|---|---|
| `DATABASE_URL` | sí | `postgresql://usuario:password@host:5432/nombre_bd` | PostgreSQL. En Render va con `sync: false`, nunca en el repo |
| `NODE_ENV` | no | `production` | En producción: `synchronize` apagado y SSL verificado |
| `PUBLIC_BASE_URL` | no | `https://ajrm18-p12-semantica-api.onrender.com` | Base del `@id` y de los `href`. Sin ella se usa el protocolo y el host de la petición |
| `PORT` | no | `3000` | Puerto HTTP |
| `DB_SSL` | no | `false` | Fuerza SSL fuera de producción |

Ver `nestjs-productos-api/.env.example`.

## Ejecutar en local

```powershell
docker run -d --name postgres-p12 -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:5437:5432 postgres:16.15
docker exec postgres-p12 psql -U postgres -c "create database productos_p12"
cd nestjs-productos-api
npm ci
$env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5437/productos_p12"
npm run build; node dist/main      # http://localhost:3000/api/docs
```

La migración `DatosDemoSemana12` carga 3 productos si la tabla está vacía (uno con `categoria` y dos
sin ella).

## Ejemplos con `curl.exe` (respuestas reales, local en el puerto 3012)

```powershell
curl.exe -s -i http://localhost:3012/api/v1/productos/1/ld+json
```
```
HTTP/1.1 200 OK
Content-Type: application/ld+json; charset=utf-8

{"@context":"https://schema.org","@type":"Product","@id":"http://localhost:3012/api/v1/productos/1","productID":"1","name":"Teclado mecanico RGB","category":"electronica","offers":{"@type":"Offer","price":55,"priceCurrency":"USD"}}
```

```powershell
curl.exe -s -i http://localhost:3012/api/v1/productos/1
```
```
HTTP/1.1 200 OK
Content-Type: application/hal+json; charset=utf-8

{"id":1,"nombre":"Teclado mecanico RGB","precio":55,"categoria":"electronica","_links":{"self":{"href":"http://localhost:3012/api/v1/productos/1","method":"GET"},"coleccion":{"href":"http://localhost:3012/api/v1/productos"},"ld+json":{"href":"http://localhost:3012/api/v1/productos/1/ld+json","type":"application/ld+json","title":"Representación schema.org/Product (JSON-LD)"},"canonico":{"href":"http://localhost:3012/api/v1/productos/1/canonico","title":"Modelo canónico"},"actualizar":{"href":"http://localhost:3012/api/v1/productos/1","method":"PUT"},"actualizarPrecio":{"href":"http://localhost:3012/api/v1/productos/1","method":"PATCH"},"eliminar":{"href":"http://localhost:3012/api/v1/productos/1","method":"DELETE"}}}
```

```powershell
curl.exe -s -i "http://localhost:3012/api/v1/productos?nombre=mouse"
```
```
HTTP/1.1 200 OK
Content-Type: application/hal+json; charset=utf-8

{"_links":{"self":{"href":"http://localhost:3012/api/v1/productos?nombre=mouse"}},"_embedded":{"productos":[{"id":2,"nombre":"Mouse inalambrico","precio":19.5,"categoria":null,"_links":{"self":{"href":"http://localhost:3012/api/v1/productos/2"}}}]},"total":1}
```

```powershell
curl.exe -s -i http://localhost:3012/api/v1/productos/1/canonico
```
```
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"identificador":"1","denominacion":"Teclado mecanico RGB","valorMonetario":{"monto":55,"moneda":"USD"},"clasificacion":"electronica"}
```

```powershell
curl.exe -s -i http://localhost:3012/api/v1/medicamentos/med-001
curl.exe -s -i http://localhost:3012/api/v1/medicamentos/med-999
```
```
HTTP/1.1 200 OK
Content-Type: application/fhir+json; charset=utf-8

{"resourceType":"Medication","id":"med-001","code":{"text":"Paracetamol 500mg"},"status":"active"}

HTTP/1.1 404 Not Found
Content-Type: application/fhir+json; charset=utf-8

{"resourceType":"OperationOutcome","issue":[{"severity":"error","code":"not-found","diagnostics":"Medication/med-999 no existe"}]}
```

```powershell
curl.exe -s -i http://localhost:3012/api/v1/productos/999999/ld+json
```
```
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"message":"Producto 999999 no existe","error":"Not Found","statusCode":404}
```

Las respuestas se capturaron con la API en el puerto 3012 (`PORT=3012`, el puerto propio de la P12
en este equipo). Las respuestas completas, con las cabeceras, están en `docs/evidencia-*.txt`.

### Por qué existe `/productos/{id}/canonico`

El modelo canónico es un formato **interno** de integración: normalmente no se expone. Se publica
aquí como evidencia visible para la revisión: muestra en el navegador que `transformarACanonico`
renombra todos los campos (`identificador`, `denominacion`, `valorMonetario`, `clasificacion`) y
que la moneda queda explícita.

### Cambio incompatible en la colección

`GET /api/v1/productos` pasó de un **arreglo** a un **objeto HAL** (`_embedded.productos`). Es un
*breaking change*: un cliente que hacía `body.map(...)` se rompe. Por eso la práctica no se hizo
sobre `apisemana2`. El detalle `GET /productos/{id}`, en cambio, es **aditivo**: conserva los
mismos campos, las 4 relaciones de la Semana 2 y su `method`, y agrega `coleccion`, `ld+json` y
`canonico`. Ver la comparación en `docs/evidencia-hal.txt`.

## Verificación

| Dónde | `verificar-semantica` (10 comprobaciones) | Otras |
|---|---|---|
| Local (API en :3012, `postgres-p12`) | `.sh` **10 PASS** · `.ps1` **10 PASS** | lint limpio, 101/101 unitarias, 39/39 e2e (cobertura: 90.6 % de sentencias), `validar-jsonld.mjs` todo PASS con el contexto real de schema.org, `npm audit` 0 |
| Clon limpio en `%TEMP%` (base vacía, seed incluido) | `.sh` **10 PASS** · `.ps1` **10 PASS** | `npm ci` desde cero, 101/101 unitarias, 39/39 e2e, `validar-jsonld.mjs` todo PASS |
| CI (GitHub Actions) | `.sh` **10 PASS** | `npm audit --omit=dev` 0, 101/101, 39/39 (90.63 %), `validar-jsonld.mjs --sin-red` todo PASS |
| Nube (Render + Neon) | _(tras el despliegue)_ | |

```powershell
# local o nube (-SinRevocacion si curl.exe falla con CRYPT_E_NO_REVOCATION_CHECK)
powershell -ExecutionPolicy Bypass -File scripts\verificar-semantica.ps1 -UrlBase https://ajrm18-p12-semantica-api.onrender.com
bash scripts/verificar-semantica.sh https://ajrm18-p12-semantica-api.onrender.com
cd nestjs-productos-api; npm run validar:jsonld -- https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1/ld+json
```

## Antes de la demo

1. Abre https://ajrm18-p12-semantica-api.onrender.com/api/v1/health y espera el
   `{"status":"ok","baseDatos":"conectada"}`. La primera vez puede tardar hasta 1 minuto: Render
   despierta el servicio y Neon la base.
2. Ejecuta `scripts\verificar-semantica.ps1 -UrlBase https://ajrm18-p12-semantica-api.onrender.com`:
   debe dar 10 PASS.
3. Ten abiertos el JSON-LD y el validador https://validator.schema.org/ (pestaña "Fragmento de
   código") para pegarlo en vivo.

## Estructura

```
.github/workflows/ci.yml        lint, build, unitarias, e2e, API real + validar-jsonld + verificar-semantica
render.yaml                     Blueprint (checksPass, NODE_VERSION 24, DATABASE_URL sync:false)
scripts/verificar-semantica.*   10 comprobaciones PASS/FAIL (.sh y .ps1)
docs/                           mapeo, prevención, evidencias, auditoría
nestjs-productos-api/
  src/semantica/                constantes, base-url, jsonld.util, hal.util
  src/canonico/                 RecursoCanonico y transformaciones
  src/medicamentos/             módulo FHIR (Medication, OperationOutcome)
  src/migrations/               esquema + 3 productos de demostración (idempotente)
  scripts/validar-jsonld.mjs    expansión con la librería jsonld
```
