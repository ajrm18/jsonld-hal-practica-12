import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MedicamentosService } from './medicamentos.service';
import { FhirIdPipe } from './fhir-id.pipe';
import { ESTADOS_MEDICAMENTO } from './medicamento';

describe('MedicamentosService', () => {
  const servicio = new MedicamentosService();

  it('med-001 es Paracetamol 500mg activo', () => {
    expect(servicio.obtener('med-001')).toEqual({
      resourceType: 'Medication',
      id: 'med-001',
      code: { text: 'Paracetamol 500mg' },
      status: 'active',
    });
  });

  it('hay un medicamento inactive', () => {
    expect(servicio.obtener('med-002').status).toBe('inactive');
  });

  it('todos los status están en el value set de FHIR', () => {
    for (const id of ['med-001', 'med-002']) {
      expect(ESTADOS_MEDICAMENTO).toContain(servicio.obtener(id).status);
    }
  });

  it('inexistente -> NotFoundException', () => {
    expect(() => servicio.obtener('med-999')).toThrow(NotFoundException);
  });

  it('devuelve una copia: modificarla no cambia los datos en memoria', () => {
    const copia = servicio.obtener('med-001');
    copia.code.text = 'alterado';
    expect(servicio.obtener('med-001').code.text).toBe('Paracetamol 500mg');
  });
});

describe('FhirIdPipe', () => {
  const pipe = new FhirIdPipe();

  it.each(['med-001', 'A.b-9', 'x'.repeat(64)])('acepta %p', (id) => {
    expect(pipe.transform(id)).toBe(id);
  });

  it.each(['', 'x'.repeat(65), 'med_001', 'a b', 'med/1', 'ñ'])(
    'rechaza %p con 400',
    (id) => {
      expect(() => pipe.transform(id)).toThrow(BadRequestException);
    },
  );
});
