/**
 * Constantes compartidas por las representaciones semánticas (Semana 12).
 *
 * MONEDA_POR_DEFECTO: código ISO 4217 de la moneda de `precio`. Ecuador está dolarizado desde el
 * año 2000, así que todos los precios de la API están en dólares estadounidenses. La usan el
 * JSON-LD (offers.priceCurrency) y el modelo canónico (valorMonetario.moneda): un solo lugar.
 */
export const MONEDA_POR_DEFECTO = 'USD';

/** Media types de cada representación. */
export const MEDIA_TYPE_JSON_LD = 'application/ld+json';
export const MEDIA_TYPE_HAL = 'application/hal+json';
export const MEDIA_TYPE_FHIR = 'application/fhir+json';

/** Contexto JSON-LD de schema.org (https://schema.org/docs/developers.html). */
export const CONTEXTO_SCHEMA_ORG = 'https://schema.org';
