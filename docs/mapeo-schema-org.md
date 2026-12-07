# Mapeo del modelo `Producto` a schema.org (Paso 1)

Vocabulario elegido: [`schema.org/Product`](https://schema.org/Product), con el precio dentro de una
[`schema.org/Offer`](https://schema.org/Offer). Contexto JSON-LD: `"@context": "https://schema.org"`.

El modelo interno es la entidad `Producto` (`src/productos/producto.entity.ts`), que en esta API
tiene **cuatro** campos: `id`, `nombre`, `precio` y `categoria` (la guía solo menciona los tres
primeros; `categoria` viene del esquema v2 de la Semana 7).

| Campo interno | Tipo interno | Propiedad schema.org | Tipo esperado en schema.org | Nota |
|---|---|---|---|---|
| `id` | `number` (serial de PostgreSQL) | [`productID`](https://schema.org/productID) **y** `@id` | `productID`: Text. `@id`: IRI | `productID` lleva el id como texto (`"1"`). `@id` es la URI **absoluta** del recurso (`https://…/api/v1/productos/1`): es lo que identifica el nodo en el grafo ([JSON-LD 1.1, node identifiers](https://www.w3.org/TR/json-ld11/#node-identifiers)). Un `@id` relativo o un número suelto no sirven para enlazar datos entre sistemas. |
| `nombre` | `string` | [`name`](https://schema.org/name) | Text | Directo. |
| `precio` | `number` (`numeric(10,2)`) | [`offers`](https://schema.org/offers) → [`Offer`](https://schema.org/Offer).[`price`](https://schema.org/price) + [`priceCurrency`](https://schema.org/priceCurrency) | `price`: Number o Text. `priceCurrency`: Text (ISO 4217) | En schema.org el precio no es una propiedad de `Product`, sino de la oferta. Moneda `USD` ([ISO 4217](https://www.iso.org/iso-4217-currency-codes.html)) porque Ecuador está dolarizado desde el año 2000. Sale de la constante `MONEDA_POR_DEFECTO` (`src/semantica/constantes.ts`), compartida con el modelo canónico. `price` se emite como número (`55`, `19.5`), con punto decimal como pide schema.org. |
| `categoria` | `string \| null` (`electronica`, `oficina`, `hogar`) | [`category`](https://schema.org/category) | Text, Thing, CategoryCode o URL | Se emite como texto **solo si existe**. Con `null` la propiedad se omite: `"category": null` no aporta nada al grafo. |

## Resultado (producto 1)

```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "@id": "https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1",
  "productID": "1",
  "name": "Teclado mecanico RGB",
  "category": "electronica",
  "offers": { "@type": "Offer", "price": 55, "priceCurrency": "USD" }
}
```

## Decisiones

- **De dónde sale la URL base.** `@id` usa `PUBLIC_BASE_URL` si está definida. Si no, usa el
  protocolo y el host de la petición, con `trust proxy` para que detrás de Render salga `https`. No
  hay ningún `localhost` escrito en el código (`src/semantica/base-url.ts`).
- **Qué se dejó fuera.** `Offer.availability`, `Offer.url`, `Product.sku`, `brand`, `image` y
  `description`: la API no tiene esos datos, e inventarlos sería peor que omitirlos.
- **Cómo se comprueba.** Las IRIs se comprueban expandiendo el documento con la librería `jsonld`
  (`scripts/validar-jsonld.mjs`). Con el contexto oficial, las claves se expanden a
  `http://schema.org/name`, `http://schema.org/offers`, `http://schema.org/price` y
  `http://schema.org/priceCurrency`, con **http**: el contexto de schema.org declara
  `"@vocab": "http://schema.org/"`. Ver `docs/evidencia-jsonld.txt`.
