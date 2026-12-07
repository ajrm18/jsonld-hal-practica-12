import type { Producto } from '../productos/producto.entity';
import { MONEDA_POR_DEFECTO } from '../semantica/constantes';
import type { RecursoCanonico } from './recurso-canonico';

/** Error de una conversión desde el modelo canónico que no se puede hacer sin perder información. */
export class ErrorTransformacion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorTransformacion';
  }
}

/** Mayor entero de la columna `integer` de PostgreSQL (el id interno). */
const ID_MAXIMO = 2147483647;

/** Modelo interno (Producto) -> modelo canónico: renombra campos y agrega la moneda explícita. */
export function transformarACanonico(producto: Producto): RecursoCanonico {
  return {
    identificador: String(producto.id),
    denominacion: producto.nombre,
    valorMonetario: { monto: producto.precio, moneda: MONEDA_POR_DEFECTO },
    ...(producto.categoria ? { clasificacion: producto.categoria } : {}),
  };
}

/**
 * Modelo canónico -> modelo interno. Valida antes de convertir: la versión de la guía hace
 * Number(identificador), que con "abc" da NaN sin avisar, y copia el monto sin mirar la moneda
 * (un monto en EUR acabaría guardado como si fueran dólares).
 */
export function transformarDesdeCanonico(recurso: RecursoCanonico): Producto {
  const { identificador, denominacion, valorMonetario, clasificacion } =
    recurso;
  if (!/^[1-9]\d*$/.test(identificador) || Number(identificador) > ID_MAXIMO) {
    throw new ErrorTransformacion(
      `identificador "${identificador}" no es un entero positivo válido (1 a ${ID_MAXIMO})`,
    );
  }
  if (valorMonetario.moneda !== MONEDA_POR_DEFECTO) {
    throw new ErrorTransformacion(
      `moneda "${valorMonetario.moneda}" no soportada: el modelo interno solo guarda ${MONEDA_POR_DEFECTO}`,
    );
  }
  if (!Number.isFinite(valorMonetario.monto)) {
    throw new ErrorTransformacion(
      'valorMonetario.monto debe ser un número finito',
    );
  }
  return {
    id: Number(identificador),
    nombre: denominacion,
    precio: valorMonetario.monto,
    categoria: clasificacion ?? null,
  };
}
