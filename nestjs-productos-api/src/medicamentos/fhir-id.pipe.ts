import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { FORMATO_ID_FHIR } from './medicamento';

/**
 * Valida el id lógico de FHIR ([A-Za-z0-9\-.]{1,64}). No se usa ParseIntPipe: en FHIR el id es
 * texto ("med-001").
 */
@Injectable()
export class FhirIdPipe implements PipeTransform<string, string> {
  transform(valor: string): string {
    if (!FORMATO_ID_FHIR.test(valor)) {
      throw new BadRequestException(
        'El id no cumple el formato FHIR: de 1 a 64 caracteres A-Z, a-z, 0-9, "-" o "."',
      );
    }
    return valor;
  }
}
