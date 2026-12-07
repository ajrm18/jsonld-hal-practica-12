import { Injectable, NotFoundException } from '@nestjs/common';
import type { Medication } from './medicamento';

/** Datos en memoria, sin tabla ni migración (como pide la guía). */
const MEDICAMENTOS: readonly Medication[] = [
  {
    resourceType: 'Medication',
    id: 'med-001',
    code: { text: 'Paracetamol 500mg' },
    status: 'active',
  },
  {
    resourceType: 'Medication',
    id: 'med-002',
    code: { text: 'Ibuprofeno 400mg' },
    status: 'inactive',
  },
];

@Injectable()
export class MedicamentosService {
  private readonly porId = new Map(MEDICAMENTOS.map((m) => [m.id, m]));

  obtener(id: string): Medication {
    const medicamento = this.porId.get(id);
    if (!medicamento) throw new NotFoundException(`Medication/${id} no existe`);
    // Copia: el llamador no puede modificar los datos en memoria.
    return structuredClone(medicamento);
  }
}
