#!/usr/bin/env node
// Semana 12, Paso 3: valida que la respuesta JSON-LD se EXPANDE a las IRIs de schema.org.
// Revisar el JSON "a ojo" no basta: si "@context" estuviera mal, las claves no significarían nada.
//
// Uso:
//   node scripts/validar-jsonld.mjs [--sin-red] [url ...]
//   (por defecto http://localhost:3000/api/v1/productos/1/ld+json)
//
// --sin-red: en lugar de descargar el contexto de https://schema.org usa uno local con el mismo
// "@vocab" (http://schema.org/), para el CI o sin Internet. Sin la bandera se usa el contexto real.
//
// Código de salida: 0 todo PASS, 1 algún FAIL, 2 error de red/uso.
import jsonld from 'jsonld';

const SCHEMA = 'http://schema.org/';
const CONTEXTO_REAL = 'https://schema.org/docs/jsonldcontext.jsonld';
// Fragmento equivalente del contexto oficial: este también declara "@vocab": "http://schema.org/".
const CONTEXTO_LOCAL = { '@context': { '@vocab': SCHEMA } };

const args = process.argv.slice(2);
const sinRed = args.includes('--sin-red');
const urls = args.filter((a) => !a.startsWith('--'));
if (urls.length === 0)
  urls.push('http://localhost:3000/api/v1/productos/1/ld+json');

const ES_SCHEMA_ORG =
  /^https?:\/\/schema\.org\/?(docs\/jsonldcontext\.jsonld)?$/;
let contextoDescargado;

async function cargadorDocumentos(url) {
  if (!ES_SCHEMA_ORG.test(url))
    throw new Error(`Contexto no permitido: ${url}`);
  if (sinRed)
    return { contextUrl: null, documentUrl: url, document: CONTEXTO_LOCAL };
  contextoDescargado ??= await fetch(CONTEXTO_REAL, {
    headers: { Accept: 'application/ld+json' },
    signal: AbortSignal.timeout(20000),
  }).then((r) => {
    if (!r.ok)
      throw new Error(`schema.org respondió ${r.status} al pedir el contexto`);
    return r.json();
  });
  return { contextUrl: null, documentUrl: url, document: contextoDescargado };
}

const valor = (nodo, prop) => nodo?.[SCHEMA + prop]?.[0]?.['@value'];
let fallos = 0;
function comprobar(ok, texto) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${texto}`);
  if (!ok) fallos++;
}

// process.exit() con sockets de fetch cerrándose aborta Node en Windows (assert de libuv, salida 127):
// se usa process.exitCode y se deja terminar el bucle de eventos.
async function principal() {
  for (const url of urls) {
    console.log(
      `\n== ${url}  (contexto ${sinRed ? 'local, --sin-red' : CONTEXTO_REAL})`,
    );
    let doc;
    let tipo;
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/ld+json' },
        signal: AbortSignal.timeout(60000),
      });
      tipo = res.headers.get('content-type') ?? '';
      comprobar(res.status === 200, `HTTP ${res.status}`);
      // Un error (404, 400) es application/json sin @context: no hay nada que expandir.
      if (res.status !== 200) continue;
      doc = await res.json();
    } catch (e) {
      console.error(`ERROR al pedir ${url}: ${e.message}`);
      return 2;
    }
    comprobar(tipo.startsWith('application/ld+json'), `Content-Type ${tipo}`);

    let expandido;
    try {
      expandido = await jsonld.expand(doc, {
        documentLoader: cargadorDocumentos,
        safe: true,
      });
    } catch (e) {
      console.error(`ERROR al expandir: ${e.message}`);
      return 2;
    }
    const nodo = expandido[0];
    comprobar(
      expandido.length === 1,
      `un solo nodo expandido (${expandido.length})`,
    );
    comprobar(
      nodo?.['@type']?.includes(SCHEMA + 'Product'),
      `@type -> ${SCHEMA}Product`,
    );
    comprobar(
      /^https?:\/\/.+\/api\/v1\/productos\/\d+$/.test(nodo?.['@id'] ?? ''),
      `@id absoluto: ${nodo?.['@id']}`,
    );
    comprobar(
      typeof valor(nodo, 'name') === 'string',
      `${SCHEMA}name = ${JSON.stringify(valor(nodo, 'name'))}`,
    );
    comprobar(
      valor(nodo, 'productID') !== undefined,
      `${SCHEMA}productID = ${JSON.stringify(valor(nodo, 'productID'))}`,
    );
    const oferta = nodo?.[SCHEMA + 'offers']?.[0];
    comprobar(
      oferta?.['@type']?.includes(SCHEMA + 'Offer'),
      `${SCHEMA}offers -> ${SCHEMA}Offer`,
    );
    comprobar(
      typeof valor(oferta, 'price') === 'number',
      `${SCHEMA}price = ${valor(oferta, 'price')}`,
    );
    comprobar(
      valor(oferta, 'priceCurrency') === 'USD',
      `${SCHEMA}priceCurrency = ${valor(oferta, 'priceCurrency')}`,
    );
    const categoria = valor(nodo, 'category');
    comprobar(
      doc.category === undefined
        ? categoria === undefined
        : categoria === doc.category,
      `${SCHEMA}category ${categoria === undefined ? 'ausente (producto sin categoría)' : `= ${categoria}`}`,
    );
    // Ninguna clave del documento original se pierde al expandir (una clave sin mapear desaparece).
    const sinMapear = Object.keys(doc).filter(
      (k) => !k.startsWith('@') && !(SCHEMA + k in nodo),
    );
    comprobar(
      sinMapear.length === 0,
      `todas las claves tienen IRI${sinMapear.length ? ` (sin IRI: ${sinMapear})` : ''}`,
    );
  }
  return fallos === 0 ? 0 : 1;
}

const codigo = await principal();
if (codigo !== 2)
  console.log(
    `\n${fallos === 0 ? 'RESULTADO: todo PASS' : `RESULTADO: ${fallos} FAIL`}`,
  );
process.exitCode = codigo;
