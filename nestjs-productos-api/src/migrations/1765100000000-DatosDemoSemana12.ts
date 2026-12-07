import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Semana 12: datos de demostración para la base nueva de Neon (practica-12), para que los links
 * públicos del README respondan sin crear nada a mano (fallo recurrente R26: "el id 1 no existe
 * en la nube").
 *
 * Idempotente: solo inserta si la tabla está vacía; una base con datos no se toca. Incluye un
 * producto con categoría y dos sin categoría, para ver en el JSON-LD y en el modelo canónico que
 * `category` / `clasificacion` se omiten cuando no hay valor.
 */
export class DatosDemoSemana121765100000000 implements MigrationInterface {
  name = 'DatosDemoSemana121765100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "productos" ("nombre", "precio", "categoria")
      SELECT v.nombre, v.precio, v.categoria
      FROM (VALUES
        (1, 'Teclado mecanico RGB', 55.00::numeric, 'electronica'),
        (2, 'Mouse inalambrico', 19.50::numeric, NULL),
        (3, 'Monitor 24', 129.99::numeric, NULL)
      ) AS v(orden, nombre, precio, categoria)
      WHERE NOT EXISTS (SELECT 1 FROM "productos")
      ORDER BY v.orden
    `);
  }

  async down(): Promise<void> {
    // No se borran datos: tras la migración pudieron modificarse o tener referencias.
  }
}
