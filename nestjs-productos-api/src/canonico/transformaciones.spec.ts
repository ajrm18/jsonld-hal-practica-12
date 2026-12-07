import type { Producto } from '../productos/producto.entity';
import type { RecursoCanonico } from './recurso-canonico';
import {
  ErrorTransformacion,
  transformarACanonico,
  transformarDesdeCanonico,
} from './transformaciones';

const conCategoria: Producto = {
  id: 5,
  nombre: 'Silla',
  precio: 80.5,
  categoria: 'hogar',
};
const sinCategoria: Producto = {
  id: 6,
  nombre: 'Lapiz',
  precio: 0.25,
  categoria: null,
};

const canonico = (extra: Partial<RecursoCanonico> = {}): RecursoCanonico => ({
  identificador: '5',
  denominacion: 'Silla',
  valorMonetario: { monto: 80.5, moneda: 'USD' },
  ...extra,
});

describe('transformarACanonico', () => {
  it('renombra los campos y agrega la moneda', () => {
    expect(transformarACanonico(conCategoria)).toEqual({
      identificador: '5',
      denominacion: 'Silla',
      valorMonetario: { monto: 80.5, moneda: 'USD' },
      clasificacion: 'hogar',
    });
  });

  it('no expone ninguna clave del modelo interno', () => {
    const resultado = transformarACanonico(conCategoria);
    for (const interna of ['id', 'nombre', 'precio', 'categoria']) {
      expect(resultado).not.toHaveProperty(interna);
    }
  });

  it('sin categoría no agrega "clasificacion"', () => {
    expect(transformarACanonico(sinCategoria)).not.toHaveProperty(
      'clasificacion',
    );
  });
});

describe('ida y vuelta (round trip)', () => {
  it.each([
    ['con categoria', conCategoria],
    ['sin categoria', sinCategoria],
  ])(
    '%s: transformarDesdeCanonico(transformarACanonico(p)) == p',
    (_caso, p) => {
      expect(transformarDesdeCanonico(transformarACanonico(p))).toEqual(p);
    },
  );
});

describe('transformarDesdeCanonico valida antes de convertir', () => {
  it.each(['abc', '', '0', '-1', '1.5', '1e3', ' 5', '007', '2147483648'])(
    'identificador %p -> ErrorTransformacion (nunca NaN ni un id inválido)',
    (identificador) => {
      expect(() =>
        transformarDesdeCanonico(canonico({ identificador })),
      ).toThrow(ErrorTransformacion);
    },
  );

  it('acepta el mayor id de integer', () => {
    expect(
      transformarDesdeCanonico(canonico({ identificador: '2147483647' })).id,
    ).toBe(2147483647);
  });

  it('moneda distinta de USD -> error (no se guarda un monto en EUR como dólares)', () => {
    expect(() =>
      transformarDesdeCanonico(
        canonico({ valorMonetario: { monto: 10, moneda: 'EUR' } }),
      ),
    ).toThrow(/moneda "EUR" no soportada/);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    'monto %p -> error',
    (monto) => {
      expect(() =>
        transformarDesdeCanonico(
          canonico({ valorMonetario: { monto, moneda: 'USD' } }),
        ),
      ).toThrow(ErrorTransformacion);
    },
  );
});
