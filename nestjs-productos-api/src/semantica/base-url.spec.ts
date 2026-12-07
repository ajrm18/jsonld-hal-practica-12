import type { Request } from 'express';
import { baseUrlDe } from './base-url';

const req = (protocol: string, host?: string) =>
  ({
    protocol,
    get: (h: string) => (h.toLowerCase() === 'host' ? host : undefined),
  }) as unknown as Request;

describe('baseUrlDe', () => {
  it('usa PUBLIC_BASE_URL sin la barra final', () => {
    expect(
      baseUrlDe(req('http', 'x'), { PUBLIC_BASE_URL: 'https://api.test//' }),
    ).toBe('https://api.test');
  });

  it('PUBLIC_BASE_URL vacía o solo espacios -> usa la petición', () => {
    expect(baseUrlDe(req('https', 'h.test'), { PUBLIC_BASE_URL: '  ' })).toBe(
      'https://h.test',
    );
  });

  it('sin PUBLIC_BASE_URL -> protocolo + host de la petición', () => {
    expect(baseUrlDe(req('http', 'localhost:3000'), {})).toBe(
      'http://localhost:3000',
    );
  });
});
