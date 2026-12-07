import { Controller, Get, Header, Param, UseFilters } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { MEDIA_TYPE_FHIR } from '../semantica/constantes';
import { FhirIdPipe } from './fhir-id.pipe';
import type { Medication } from './medicamento';
import { MedicamentosService } from './medicamentos.service';
import { OperationOutcomeFilter } from './operation-outcome.filter';

@ApiTags('medicamentos (FHIR)')
@Controller('medicamentos')
@UseFilters(OperationOutcomeFilter)
export class MedicamentosController {
  constructor(private readonly medicamentos: MedicamentosService) {}

  @Get(':id')
  @Header('Content-Type', MEDIA_TYPE_FHIR)
  @ApiProduces(MEDIA_TYPE_FHIR)
  @ApiOperation({
    summary: 'Recurso FHIR R4 Medication (simplificado), datos en memoria',
  })
  @ApiParam({
    name: 'id',
    example: 'med-001',
    description: 'Id FHIR: [A-Za-z0-9\\-.]{1,64}',
  })
  @ApiOkResponse({
    description: 'Medication',
    schema: {
      example: {
        resourceType: 'Medication',
        id: 'med-001',
        code: { text: 'Paracetamol 500mg' },
        status: 'active',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'OperationOutcome con issue[0].code = "not-found"',
    schema: {
      example: {
        resourceType: 'OperationOutcome',
        issue: [
          {
            severity: 'error',
            code: 'not-found',
            diagnostics: 'Medication/med-999 no existe',
          },
        ],
      },
    },
  })
  @ApiBadRequestResponse({
    description:
      'OperationOutcome con issue[0].code = "invalid" (id con formato no FHIR)',
  })
  obtener(@Param('id', FhirIdPipe) id: string): Medication {
    return this.medicamentos.obtener(id);
  }
}
