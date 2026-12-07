/**
 * Paso 6: modelo canónico. La guía usa `RecursoCanonico` pero no lo define; esta es la definición.
 *
 * Es el formato neutro con el que los sistemas se integran entre sí: sus nombres NO repiten los del
 * modelo interno (id, nombre, precio, categoria), para que un cambio interno no obligue a cambiar
 * a todos los consumidores.
 */
export interface ValorMonetario {
  monto: number;
  /** Código ISO 4217 (por ahora solo USD: ver MONEDA_POR_DEFECTO). */
  moneda: string;
}

export interface RecursoCanonico {
  /** Identificador como texto (otros sistemas pueden usar ids no numéricos). */
  identificador: string;
  denominacion: string;
  valorMonetario: ValorMonetario;
  /** Para no perder `categoria` (esquema v2 de la Semana 7). Ausente si el producto no tiene. */
  clasificacion?: string;
}
