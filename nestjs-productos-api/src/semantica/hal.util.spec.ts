import type { Producto } from '../productos/producto.entity';
import { coleccionHal, productoHal, uriColeccion } from './hal.util';

const BASE = 'https://api.ejemplo.test';
const p = (id: number, categoria: string | null = null): Producto => ({
  id,
  nombre: `P${id}`,
  precio: id * 10,
  categoria,
});

describe('hal.util', () => {
  it('productoHal: campos en la raíz + self, coleccion, ld+json y los enlaces de la Semana 2', () => {
    const hal = productoHal(p(1, 'hogar'), BASE);
    expect(hal).toMatchObject({
      id: 1,
      nombre: 'P1',
      precio: 10,
      categoria: 'hogar',
    });
    const self = 'https://api.ejemplo.test/api/v1/productos/1';
    expect(hal._links).toEqual({
      self: { href: self, method: 'GET' },
      coleccion: { href: 'https://api.ejemplo.test/api/v1/productos' },
      'ld+json': {
        href: `${self}/ld+json`,
        type: 'application/ld+json',
        title: 'Representación schema.org/Product (JSON-LD)',
      },
      canonico: { href: `${self}/canonico`, title: 'Modelo canónico' },
      actualizar: { href: self, method: 'PUT' },
      actualizarPrecio: { href: self, method: 'PATCH' },
      eliminar: { href: self, method: 'DELETE' },
    });
  });

  it('productoHal: categoria ausente sale como null (igual que antes)', () => {
    const sinCategoria: Producto = { id: 2, nombre: 'X', precio: 1 };
    expect(productoHal(sinCategoria, BASE).categoria).toBeNull();
  });

  it('todos los href llevan /api/v1', () => {
    const hrefs = Object.values(productoHal(p(1), BASE)._links).map(
      (e) => e.href,
    );
    for (const href of hrefs) expect(href).toContain('/api/v1/productos');
  });

  it('coleccionHal: _embedded.productos con self propio y total', () => {
    const col = coleccionHal([p(1), p(2)], BASE);
    expect(col._links.self.href).toBe(
      'https://api.ejemplo.test/api/v1/productos',
    );
    expect(col.total).toBe(2);
    expect(col._embedded.productos.map((e) => e._links.self.href)).toEqual([
      'https://api.ejemplo.test/api/v1/productos/1',
      'https://api.ejemplo.test/api/v1/productos/2',
    ]);
  });

  it('coleccionHal vacía: _embedded.productos es [] (no se omite)', () => {
    expect(coleccionHal([], BASE)._embedded.productos).toEqual([]);
  });

  it('el self de la colección conserva ?nombre= codificado', () => {
    expect(uriColeccion(BASE, '100% algodón')).toBe(
      'https://api.ejemplo.test/api/v1/productos?nombre=100%25%20algod%C3%B3n',
    );
    expect(coleccionHal([], BASE, 'mouse')._links.self.href).toMatch(
      /\?nombre=mouse$/,
    );
  });
});
