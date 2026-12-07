import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { OperationOutcomeFilter } from './operation-outcome.filter';

function respuestaFalsa() {
  const res = {
    estado: 0,
    tipo: '',
    cuerpo: '',
    status(c: number) {
      res.estado = c;
      return res;
    },
    type(t: string) {
      res.tipo = t;
      return res;
    },
    send(b: string) {
      res.cuerpo = b;
      return res;
    },
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => res }),
  } as unknown as ArgumentsHost;
  return { res, host };
}

describe('OperationOutcomeFilter', () => {
  const filtro = new OperationOutcomeFilter();

  it.each([
    [
      new NotFoundException('Medication/x no existe'),
      404,
      'not-found',
      'Medication/x no existe',
    ],
    [new BadRequestException('id invalido'), 400, 'invalid', 'id invalido'],
    [
      new InternalServerErrorException(),
      500,
      'exception',
      'Internal Server Error',
    ],
    [new HttpException('texto plano', 409), 409, 'exception', 'texto plano'],
    [new BadRequestException(['a', 'b']), 400, 'invalid', 'a; b'],
  ])(
    '%s -> %i OperationOutcome code %s',
    (excepcion, estado, code, diagnostics) => {
      const { res, host } = respuestaFalsa();
      filtro.catch(excepcion, host);
      expect(res.estado).toBe(estado);
      expect(res.tipo).toBe('application/fhir+json');
      expect(JSON.parse(res.cuerpo)).toEqual({
        resourceType: 'OperationOutcome',
        issue: [{ severity: 'error', code, diagnostics }],
      });
    },
  );
});
