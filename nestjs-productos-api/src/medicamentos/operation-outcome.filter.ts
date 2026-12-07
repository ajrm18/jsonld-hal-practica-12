import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { MEDIA_TYPE_FHIR } from '../semantica/constantes';

/** Recurso OperationOutcome de FHIR R4 (https://hl7.org/fhir/R4/operationoutcome.html). */
export interface OperationOutcome {
  resourceType: 'OperationOutcome';
  issue: {
    severity: 'fatal' | 'error' | 'warning' | 'information';
    /** Value set IssueType (https://hl7.org/fhir/R4/valueset-issue-type.html). */
    code: 'not-found' | 'invalid' | 'exception';
    diagnostics: string;
  }[];
}

function codigoFhir(estado: number): OperationOutcome['issue'][number]['code'] {
  if (estado === HttpStatus.NOT_FOUND) return 'not-found';
  if (estado === HttpStatus.BAD_REQUEST) return 'invalid';
  return 'exception';
}

function mensajeDe(excepcion: HttpException): string {
  const cuerpo = excepcion.getResponse();
  if (typeof cuerpo === 'string') return cuerpo;
  const mensaje = (cuerpo as { message?: unknown }).message;
  if (Array.isArray(mensaje)) return mensaje.join('; ');
  return typeof mensaje === 'string' ? mensaje : excepcion.message;
}

/**
 * Solo para MedicamentosController (@UseFilters): los errores salen como OperationOutcome con
 * application/fhir+json, al estilo de un servidor FHIR. El resto de la API conserva el error de Nest.
 */
@Catch(HttpException)
export class OperationOutcomeFilter implements ExceptionFilter {
  catch(excepcion: HttpException, host: ArgumentsHost): void {
    const estado = excepcion.getStatus();
    const cuerpo: OperationOutcome = {
      resourceType: 'OperationOutcome',
      issue: [
        {
          severity: 'error',
          code: codigoFhir(estado),
          diagnostics: mensajeDe(excepcion),
        },
      ],
    };
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(estado)
      .type(MEDIA_TYPE_FHIR)
      .send(JSON.stringify(cuerpo));
  }
}
