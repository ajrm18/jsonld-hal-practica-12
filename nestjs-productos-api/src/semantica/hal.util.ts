import { API_PREFIX } from '../api-prefix';
import type { Producto } from '../productos/producto.entity';
import { MEDIA_TYPE_JSON_LD } from './constantes';
import { uriProducto } from './jsonld.util';

/**
 * Paso 4: construcción centralizada de los enlaces HAL (https://datatracker.ietf.org/doc/html/draft-kelly-json-hal).
 * Todos los href son absolutos y llevan el prefijo real /api/v1: el cliente los sigue tal cual.
 */

/** Objeto enlace de HAL. `method` se conserva del HATEOAS de la Semana 2 (P2-04) para no romper clientes. */
export interface EnlaceHal {
  href: string;
  type?: string;
  title?: string;
  method?: 'GET' | 'PUT' | 'PATCH' | 'DELETE';
}

export interface DatosProducto {
  id: number;
  nombre: string;
  precio: number;
  categoria: string | null;
}

export interface ProductoHal extends DatosProducto {
  _links: {
    self: EnlaceHal;
    coleccion: EnlaceHal;
    'ld+json': EnlaceHal;
    canonico: EnlaceHal;
    actualizar: EnlaceHal;
    actualizarPrecio: EnlaceHal;
    eliminar: EnlaceHal;
  };
}

export interface ProductoEmbebidoHal extends DatosProducto {
  _links: { self: EnlaceHal };
}

export interface ColeccionHal {
  _links: { self: EnlaceHal };
  _embedded: { productos: ProductoEmbebidoHal[] };
  total: number;
}

export function uriColeccion(baseUrl: string, nombre?: string): string {
  const base = `${baseUrl}/${API_PREFIX}/productos`;
  return nombre ? `${base}?nombre=${encodeURIComponent(nombre)}` : base;
}

/** Ruta oficial de la guía (con "+") y ruta alternativa sin caracteres especiales (ver README). */
export function uriJsonLd(baseUrl: string, id: number): string {
  return `${uriProducto(baseUrl, id)}/ld+json`;
}

export function uriCanonico(baseUrl: string, id: number): string {
  return `${uriProducto(baseUrl, id)}/canonico`;
}

function datos(producto: Producto): DatosProducto {
  return {
    id: producto.id,
    nombre: producto.nombre,
    precio: producto.precio,
    categoria: producto.categoria ?? null,
  };
}

/**
 * Detalle HAL: los campos siguen en el nivel raíz (cambio aditivo: un cliente que solo lee
 * nombre/precio no se rompe) y se agregan enlaces a la colección y a las otras representaciones.
 */
export function productoHal(producto: Producto, baseUrl: string): ProductoHal {
  const self = uriProducto(baseUrl, producto.id);
  return {
    ...datos(producto),
    _links: {
      self: { href: self, method: 'GET' },
      coleccion: { href: uriColeccion(baseUrl) },
      'ld+json': {
        href: uriJsonLd(baseUrl, producto.id),
        type: MEDIA_TYPE_JSON_LD,
        title: 'Representación schema.org/Product (JSON-LD)',
      },
      canonico: {
        href: uriCanonico(baseUrl, producto.id),
        title: 'Modelo canónico',
      },
      actualizar: { href: self, method: 'PUT' },
      actualizarPrecio: { href: self, method: 'PATCH' },
      eliminar: { href: self, method: 'DELETE' },
    },
  };
}

/**
 * Colección HAL. Cada embebido es un recurso completo con su propio self, así el cliente navega
 * sin construir URLs. El self de la colección conserva el filtro ?nombre= si llegó.
 */
export function coleccionHal(
  productos: Producto[],
  baseUrl: string,
  nombre?: string,
): ColeccionHal {
  return {
    _links: { self: { href: uriColeccion(baseUrl, nombre) } },
    _embedded: {
      productos: productos.map((p) => ({
        ...datos(p),
        _links: { self: { href: uriProducto(baseUrl, p.id) } },
      })),
    },
    total: productos.length,
  };
}
