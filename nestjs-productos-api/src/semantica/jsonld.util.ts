import { API_PREFIX } from '../api-prefix';
import type { Producto } from '../productos/producto.entity';
import { CONTEXTO_SCHEMA_ORG, MONEDA_POR_DEFECTO } from './constantes';

/** schema.org/Offer (https://schema.org/Offer): precio y moneda. */
export interface OfertaJsonLd {
  '@type': 'Offer';
  /** https://schema.org/price: Number o Text; se emite como número. */
  price: number;
  /** https://schema.org/priceCurrency: Text en formato ISO 4217. */
  priceCurrency: string;
}

/** schema.org/Product (https://schema.org/Product) como JSON-LD. */
export interface ProductoJsonLd {
  '@context': typeof CONTEXTO_SCHEMA_ORG;
  '@type': 'Product';
  /** IRI absoluta del recurso: identifica el nodo en el grafo JSON-LD. */
  '@id': string;
  /** https://schema.org/productID: Text, el identificador del producto. */
  productID: string;
  /** https://schema.org/name */
  name: string;
  /** https://schema.org/category: solo si existe (nunca "category": null). */
  category?: string;
  /** https://schema.org/offers */
  offers: OfertaJsonLd;
}

/** URI absoluta de un producto: también es el @id del nodo JSON-LD y el href self de HAL. */
export function uriProducto(baseUrl: string, id: number): string {
  return `${baseUrl}/${API_PREFIX}/productos/${id}`;
}

/**
 * Paso 2: Producto -> schema.org/Product en JSON-LD (mapeo en docs/mapeo-schema-org.md).
 * `baseUrl` llega desde fuera (PUBLIC_BASE_URL o la petición), nunca escrita en el código.
 */
export function aJsonLd(producto: Producto, baseUrl: string): ProductoJsonLd {
  return {
    '@context': CONTEXTO_SCHEMA_ORG,
    '@type': 'Product',
    '@id': uriProducto(baseUrl, producto.id),
    productID: String(producto.id),
    name: producto.nombre,
    // Sin categoría no se emite la propiedad (un "category": null no aporta nada al grafo).
    ...(producto.categoria ? { category: producto.categoria } : {}),
    offers: {
      '@type': 'Offer',
      price: producto.precio,
      priceCurrency: MONEDA_POR_DEFECTO,
    },
  };
}
