# Bitácora — Práctica 12 (Semana 12 · Semántica: JSON-LD, HAL, FHIR y modelo canónico)

Autor: Anthony Rosero (`ajrm18`). Repositorio: https://github.com/ajrm18/jsonld-hal-practica-12
Servicio: https://ajrm18-p12-semantica-api.onrender.com

## 1. Resumen de lo construido

| Paso | Qué | Dónde |
|---|---|---|
| 0 | Copia de `apisemana2` (commit `1a24040`); línea base: `GET /productos` devolvía un arreglo | `docs/evidencia-linea-base.txt` |
| 1 | Mapeo `Producto` → schema.org `Product` + `Offer` | `docs/mapeo-schema-org.md` |
| 2 | `aJsonLd(producto, baseUrl)` y `GET /productos/{id}/ld+json` (más el alias `/jsonld`) | `src/semantica/jsonld.util.ts`, `docs/evidencia-correccion-ruta.txt` |
| 3 | Verificación manual, expansión con la librería `jsonld` y validator.schema.org | `scripts/validar-jsonld.mjs`, `docs/evidencia-jsonld.txt` |
| 4 | HAL en el detalle (aditivo) y en la colección (incompatible) | `src/semantica/hal.util.ts`, `docs/evidencia-hal.txt` |
| 5 | Reto: módulo FHIR `Medication` con `OperationOutcome` | `src/medicamentos/`, `docs/evidencia-fhir.txt` |
| 6 | `RecursoCanonico` y transformaciones de ida y vuelta | `src/canonico/`, `docs/evidencia-canonico.txt` |
| 7 | Bitácora, `verificar-semantica.{ps1,sh}`, CI y Render | este archivo, `scripts/`, `.github/`, `render.yaml` |

## 2. Evidencia y resultados (esperado frente a obtenido)

Local: API en el puerto 3012, contenedor `postgres-p12` (5437). Fecha: 2026-12-07.

| # | Comprobación | Esperado | Obtenido |
|---|---|---|---|
| 1 | Ruta de la guía `@Get(':id/ld+json')` en Express 5 | la guía supone que funciona | **la API no arranca**: `Unexpected + at index 24` |
| 2 | Ruta escapada `':id/ld\\+json'` | 200, `application/ld+json` | 200, `application/ld+json; charset=utf-8` |
| 3 | `@id` | URI absoluta con `/api/v1` | `http://localhost:3012/api/v1/productos/1` (con `X-Forwarded-Proto: https`: `https://…`) |
| 4 | `category` de un producto sin categoría | ausente | ausente |
| 5 | Expansión con `jsonld` y el contexto real de schema.org | IRIs `http://schema.org/{name,offers,price,priceCurrency}` | las 4, más `productID` y `category`; todas las claves tienen IRI |
| 6 | validator.schema.org | `Product` sin errores | _(pendiente: lo pega Anthony, ver la sección 8)_ |
| 7 | JSON-LD de un id inexistente | 404 `application/json` | 404 `application/json` |
| 8 | Detalle HAL | `application/hal+json`, campos de antes + `_links` | igual; sin campos ni relaciones perdidos; nuevas `coleccion`, `ld+json` y `canonico` |
| 9 | Colección HAL | `_embedded.productos` con `self` y `_links.self` con `?nombre=` | igual |
| 10 | Errores de productos | `application/json` | `application/json` (antes del arreglo salían como `ld+json` / `hal+json`, ver la sección 3) |
| 11 | FHIR `med-001` | 200 `application/fhir+json`, `Medication` | igual |
| 12 | FHIR `med-999` | 404 `OperationOutcome` `not-found` | igual |
| 13 | FHIR id `med_001` | 400 | 400 `OperationOutcome` `invalid` |
| 14 | Canónico | sin `id`, `nombre`, `precio` ni `categoria` | igual; ida y vuelta con y sin categoría en las pruebas |
| 15 | CRUD heredado | POST 201 + `Location`, PUT 204, PATCH 200, DELETE 204 | igual (comprobación 7 del script y e2e heredada) |
| 16 | `verificar-semantica.sh` / `.ps1` (local) | 10 PASS | **10 PASS / 10 PASS** |
| 17 | Lint · unitarias · e2e | sin avisos · todo verde | limpio · **101/101** · **39/39** (cobertura: 90.6 % de sentencias, 65.4 % de ramas) |
| 18 | `npm audit` | 0 | 0 (se aplicó `npm audit fix` a 2 paquetes de desarrollo heredados: `cross-spawn` 7.1.2 y `terser` 5.51.4) |

La e2e falló en 2 de 7 ejecuciones en este equipo, con 18 y 19 pruebas fallidas. Las dos veces
fue la primera ejecución de la e2e justo después de trabajo pesado (`npm ci`, o las pruebas
unitarias), con poca RAM libre: hubo momentos con unos 384 MB. Al repetirlas, con la base
recreada desde cero, con la caché de Jest borrada y con cobertura, dio 39/39 las 5 veces. En el
CI pasó a la primera. Queda anotada como no reproducible (igual que P8-16).

## 3. Correcciones y precisiones a la guía

1. **Prefijo `/api/v1`.** La guía escribe `/productos/...`, pero la API tiene
   `setGlobalPrefix('api/v1')`. Todas las rutas y todos los `href` usan la constante `API_PREFIX`.
2. **El `+` es reservado en Express 5.** `@Get(':id/ld+json')` impide arrancar la API
   (`path-to-regexp` 8.4.2: `Unexpected + at index 24`). Se escapó (`':id/ld\\+json'`), así que la
   URL pública no cambia. Se agregó `/jsonld` porque un cliente que codifica el `+` como `%2B`
   recibe 404 (Express compara la ruta sin decodificar). Evidencia en
   `docs/evidencia-correccion-ruta.txt`.
3. **El servicio es asíncrono.** `findOne` y `findAll(nombre?)` devuelven `Promise`; la guía los
   usa sin `await`, y así se mapearía una `Promise` en lugar del producto.
4. **`categoria` sin mapear.** La entidad tiene `categoria` (esquema v2, Semana 7). Se mapea a
   `schema.org/category`, y se omite cuando es `null`.
5. **`id` sin mapeo.** La guía no mapea el `id`. Se emite `productID` (texto) y un `@id` absoluto
   (la identidad del nodo en el grafo).
6. **`RecursoCanonico` sin definir.** La guía lo usa y no lo declara. Definido en
   `src/canonico/recurso-canonico.ts`, con `clasificacion?` para no perder `categoria`.
7. **El `NaN` de `Number()`.** `Number('abc')` da `NaN` sin avisar, y la guía tampoco mira la
   moneda. `transformarDesdeCanonico` exige un entero de 1 a 2147483647 escrito sin ceros a la
   izquierda ni exponente, exige `USD` y un monto finito; si no, lanza `ErrorTransformacion`.
8. **`href` sin prefijo.** Los `href` de la guía son relativos y no llevan `/api/v1`. Aquí son
   absolutos, con `PUBLIC_BASE_URL` o con el protocolo y el host (`trust proxy` de 1 salto).
9. **Node 20 frente a 24.** La guía pide Node 20+. El proyecto declara `engines: 24.x`, y el CI y
   Render usan 24. Este equipo tiene Node 26.1.0 (`npm ci` avisa `EBADENGINE`, sin efecto).
10. **La API compila a CommonJS, no ESM.** El prompt decía ESM. No hay `"type": "module"`, y
    `dist/main.js` usa `require(...)`; lo mismo se vio en la P11.
11. **No estaba en la guía: errores con el media type equivocado.** `@Header('Content-Type', …)`
    se aplica antes de ejecutar el handler, así que un 404 de `/ld+json` salía como
    `application/ld+json`. El filtro global quita ese tipo, y los errores vuelven a
    `application/json`.

## 4. Mapeo del Paso 1

Detalle y enlaces a schema.org en `docs/mapeo-schema-org.md`.

| Campo | schema.org | Nota |
|---|---|---|
| `id` | `productID` + `@id` (URI absoluta) | `productID` es Text (`"1"`) |
| `nombre` | `name` | |
| `precio` | `offers` → `Offer.price` + `priceCurrency` | `USD` (ISO 4217, Ecuador dolarizado), constante `MONEDA_POR_DEFECTO` |
| `categoria` | `category` | se omite si es `null` |

## 5. Tabla comparativa de hechos: el mismo producto en cuatro formas, más FHIR

Producto 1 (local, puerto 3012):

| | JSON plano (antes, Semana 2) | HAL | JSON-LD | Canónico |
|---|---|---|---|---|
| Ruta | `GET /api/v1/productos/1` (línea base) | `GET /api/v1/productos/1` | `GET /api/v1/productos/1/ld+json` | `GET /api/v1/productos/1/canonico` |
| Cuerpo | `{"id":1,"nombre":"Teclado mecanico RGB","precio":55,"categoria":"electronica","_links":{…4 relativos…}}` | los mismos 4 campos + `_links` con 7 relaciones absolutas | `{"@context":"https://schema.org","@type":"Product","@id":"…/productos/1","productID":"1","name":"Teclado mecanico RGB","category":"electronica","offers":{"@type":"Offer","price":55,"priceCurrency":"USD"}}` | `{"identificador":"1","denominacion":"Teclado mecanico RGB","valorMonetario":{"monto":55,"moneda":"USD"},"clasificacion":"electronica"}` |
| Media type | `application/json` | `application/hal+json` | `application/ld+json` | `application/json` |
| Para quién | el cliente propio que ya conoce el contrato | clientes REST que navegan por enlaces sin construir URLs | máquinas y buscadores (datos enlazados, vocabulario compartido) | integración interna entre sistemas (formato neutro) |
| Moneda explícita | no | no | sí (`priceCurrency`) | sí (`moneda`) |
| Líneas de código nuevas (sin comentarios ni líneas en blanco) | 0 (heredado) | 84 (`hal.util.ts`) | 35 (`jsonld.util.ts`) + 11 compartidas (`constantes.ts`, `base-url.ts`) | 50 (`recurso-canonico.ts` + `transformaciones.ts`) |
| Estándar externo que lo valida | ninguno para la salida (el JSON Schema de la Semana 7 valida la entrada del POST) | borrador IETF `draft-kelly-json-hal`, sin validador oficial; se comprueba siguiendo cada `href` (comprobación 6) | W3C JSON-LD 1.1 + vocabulario schema.org; `jsonld.expand` y validator.schema.org | ninguno: es un contrato propio, validado por pruebas unitarias |

FHIR (módulo independiente, no es el mismo producto):

| | FHIR `Medication` |
|---|---|
| Ruta | `GET /api/v1/medicamentos/med-001` |
| Cuerpo | `{"resourceType":"Medication","id":"med-001","code":{"text":"Paracetamol 500mg"},"status":"active"}` |
| Media type | `application/fhir+json` (también en los errores: `OperationOutcome`) |
| Para quién | interoperabilidad sanitaria (HL7) |
| Líneas de código | 132 en 6 archivos (tipo, servicio, pipe de id, filtro `OperationOutcome`, controlador, módulo) |
| Estándar externo | HL7 FHIR R4 (`Medication`, `OperationOutcome`, value set `medication-status`). No se ejecutó el validador oficial de HL7 |

## 6. Preguntas de cierre — las redacta Anthony

### Pregunta 1. ¿Cuándo adoptar JSON-LD / HAL aporta valor real?

Datos observados en esta práctica:

| Hecho | Valor |
|---|---|
| Líneas de código para JSON-LD / HAL | 46 / 84 |
| Lo que gana JSON-LD | Las claves se expanden a IRIs globales (`http://schema.org/price`); validator.schema.org y un buscador lo entienden sin documentación propia |
| Lo que gana HAL | El cliente sigue 8 `href` (comprobación 6) sin construir URLs; las rutas pueden cambiar sin romperlo |
| Costo de HAL en la colección | Cambio **incompatible** (de arreglo a `_embedded`): 1 prueba e2e heredada actualizada, y se descartó hacerlo sobre `apisemana2` porque rompía la P8 y la P9 |
| Costo de HAL en el detalle | Ninguno para el cliente (cambio aditivo) |
| Problemas que aparecieron | El `+` de Express 5 tumbaba la API; el media type se aplicaba también a los errores; `%2B` da 404 |
| Lo que no se hizo | Negociación de contenido por `Accept`, paginación HAL (`next` / `prev`) y CURIEs |

Redacción de Anthony:

>

### Pregunta 2. ¿Cuándo forzar FHIR completo sería sobre-ingeniería?

| Hecho | Valor |
|---|---|
| Elementos de `Medication` R4 implementados | 4: `resourceType`, `id`, `code.text`, `status` |
| Elementos de `Medication` R4 dejados fuera | `identifier`, `code.coding`, `manufacturer`, `form`, `amount`, `ingredient` (`item[x]`, `isActive`, `strength`), `batch` (`lotNumber`, `expirationDate`) |
| Elementos de `DomainResource` dejados fuera | `meta`, `implicitRules`, `language`, `text` (narrativa), `contained`, `extension`, `modifierExtension` |
| Líneas de código del módulo simplificado | 132 |
| Reglas de FHIR que sí se cumplieron | media type `fhir+json`, value set obligatorio de `status`, formato de `id` `[A-Za-z0-9\-.]{1,64}`, `OperationOutcome` en 404 / 400 |
| Lo que no se hizo | Perfiles, validación contra el `StructureDefinition` oficial, servidor FHIR real (búsquedas, `_history`, `CapabilityStatement`), códigos SNOMED CT / RxNorm (no verificados, así que no se pusieron) |
| Dominio de la API | Productos de una tienda, no datos clínicos |

Redacción de Anthony:

>

### Pregunta 3. Declaración de uso de IA

| Hecho | Valor |
|---|---|
| Herramienta | Claude Code (modelo Claude Opus 5.5), desde la terminal |
| Qué generó | El código de los pasos 2 a 6, las pruebas, los scripts, el CI, `render.yaml` y los borradores de esta bitácora, del README y de la auditoría |
| Qué verificó con comandos | Todo lo de la sección 2 (salidas guardadas en `docs/evidencia-*.txt`) |
| Errores propios detectados en las pruebas | Errores con el media type de éxito; cierre de Node en Windows (`process.exit` con `fetch` abierto, salida 127) en `validar-jsonld.mjs` |
| Lo que no hizo | Esta redacción, la nota del reto FHIR, el campo manual de la sección 9 y pegar el JSON-LD en validator.schema.org |

Redacción de Anthony:

>

## 7. Nota del reto FHIR — la redacta Anthony

La guía pide escribir qué tan distinto se sintió modelar el recurso FHIR frente a JSON-LD / HAL
sobre `Producto`. Datos objetivos del Paso 5:

| | JSON-LD / HAL sobre `Producto` | FHIR `Medication` |
|---|---|---|
| Origen de los datos | Tabla de PostgreSQL existente | En memoria (2 medicamentos: `med-001` activo, `med-002` inactivo) |
| Quién decide los nombres de los campos | Se mapean los propios a un vocabulario (schema.org) | El estándar: se adopta su forma entera (`resourceType`, `code.text`, `status`) |
| Tipo del id | Entero (pipe de 1 a 2147483647) | Texto con formato FHIR (`[A-Za-z0-9\-.]{1,64}`); `ParseIntPipe` no sirve |
| Valores restringidos | ninguno nuevo | `status` ∈ `active`, `inactive`, `entered-in-error` (tipo unión en TypeScript) |
| Errores | Los de Nest, en `application/json` | Un recurso propio, `OperationOutcome` (filtro solo del controlador) |
| Líneas de código | 46 (JSON-LD) + 84 (HAL) | 132 |
| Elementos del estándar sin implementar | `image`, `description`, `availability`, `sku`… | `identifier`, `form`, `ingredient`, `batch`, `manufacturer`, `amount`, `meta`, `text`… |
| Códigos clínicos | — | ninguno: un `coding` SNOMED CT sin verificar sería peor que no tenerlo |

Redacción de Anthony:

>

## 8. Validador de schema.org

_(Se completa en la pausa del Paso 3, con el resultado que pegue Anthony.)_

## 9. Declaración de uso de IA

- Herramienta: Claude Code (modelo Claude Opus 5.5), usado desde la terminal en este equipo.
- Uso: generó el código de JSON-LD, HAL, FHIR y el modelo canónico, las pruebas unitarias y e2e,
  `validar-jsonld.mjs`, los scripts `verificar-semantica`, el CI, el Blueprint de Render y los
  borradores de esta bitácora, del README y de la auditoría. También ejecutó las pruebas y
  recogió la evidencia.
- Revisión: todos los resultados de este documento se midieron con los comandos indicados; nada
  se copió de la guía sin comprobarlo. Las afirmaciones sobre la guía y la API se verificaron
  (por ejemplo, el `+` de Express 5 se reprodujo antes de corregirlo).
- Lo que no hizo la IA: las secciones 6 y 7, el resultado del validador de schema.org y el campo
  siguiente.

Campo manual (lo completa Anthony: qué revisó, qué cambió y qué aprendió):

>

## 10. Clon limpio, CI y nube

### 10.1 Clon limpio en `%TEMP%` (fuera de `Downloads\1`, sin el `node_modules` compartido)

| Paso | Resultado |
|---|---|
| `git clone https://github.com/ajrm18/jsonld-hal-practica-12` en `%TEMP%\p12-clon` (`c07e3c6`) | ok; `verificar-semantica.sh` llega con LF gracias a `.gitattributes` |
| `npm ci` · lint · build | 581 paquetes · limpio · ok |
| Unitarias | **101/101** |
| e2e sobre una base nueva `productos_p12_clon_e2e` | **39/39** en 3 de 4 ejecuciones; la primera tuvo 18 fallos y no se pudo reproducir, ni con la caché de Jest borrada ni con cobertura (ver la sección 2) |
| API del clon sobre una base **vacía** `productos_p12_clon` | la migración `DatosDemoSemana12` cargó los 3 productos (1 con categoría, 2 sin ella) |
| `verificar-semantica.sh` / `.ps1` | **10 PASS / 10 PASS** |
| `validar-jsonld.mjs` (contexto real de schema.org, productos 1 y 3) | todo PASS |

### 10.2 CI de GitHub Actions (`.github/workflows/ci.yml`)

Primera ejecución sobre `c07e3c6`: **success**
(https://github.com/ajrm18/jsonld-hal-practica-12/actions/runs/47946411163).

| Paso | Resultado |
|---|---|
| Entorno | `ubuntu-24.04`, Node 24, `postgres:16.15` de servicio |
| `npm audit --omit=dev` | 0 vulnerabilidades |
| Lint, build, unitarias | limpio, ok, **101/101** |
| e2e con cobertura | **39/39**, 90.63 % de sentencias (umbral 85 %) |
| Compatibilidad de esquemas (Semana 7) | ok |
| API compilada arrancada + `validar-jsonld.mjs --sin-red` | todo PASS |
| `verificar-semantica.sh` | **10 PASS, 0 FAIL** |

### 10.3 Nube (Render + Neon)

_(Se completa tras el despliegue.)_
