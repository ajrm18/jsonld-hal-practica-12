import type { Producto } from '../productos/producto.entity';
import { aJsonLd, uriProducto } from './jsonld.util';
import { MONEDA_POR_DEFECTO } from './constantes';

const BASE = 'https://api.ejemplo.test';
const producto = (extra: Partial<Producto> = {}): Producto => ({
  id: 7,
  nombre: 'Teclado',
  precio: 45.9,
  categoria: null,
  ...extra,
});

describe('aJsonLd', () => {
  it('mapea a schema.org/Product con Offer en USD y @id absoluto', () => {
    expect(aJsonLd(producto({ categoria: 'electronica' }), BASE)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': 'https://api.ejemplo.test/api/v1/productos/7',
      productID: '7',
      name: 'Teclado',
      category: 'electronica',
      offers: { '@type': 'Offer', price: 45.9, priceCurrency: 'USD' },
    });
  });

  it.each([null, undefined, ''])(
    'categoria %p -> no emite "category"',
    (categoria) => {
      expect(aJsonLd(producto({ categoria }), BASE)).not.toHaveProperty(
        'category',
      );
    },
  );

  it('productID es texto (schema.org/productID es Text) y price número', () => {
    const ld = aJsonLd(producto(), BASE);
    expect(typeof ld.productID).toBe('string');
    expect(typeof ld.offers.price).toBe('number');
  });

  it('precio 0 se conserva (no se trata como ausente)', () => {
    expect(aJsonLd(producto({ precio: 0 }), BASE).offers.price).toBe(0);
  });

  it('usa la constante de moneda', () => {
    expect(MONEDA_POR_DEFECTO).toBe('USD');
  });

  it('uriProducto incluye el prefijo /api/v1', () => {
    expect(uriProducto(BASE, 3)).toBe(
      'https://api.ejemplo.test/api/v1/productos/3',
    );
  });
});
