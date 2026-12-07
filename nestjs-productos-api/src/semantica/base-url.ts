import type { Request } from 'express';

/**
 * URL base pública (sin barra final) para construir URIs absolutas: el @id del JSON-LD y los
 * href de HAL.
 *
 * 1. PUBLIC_BASE_URL, si está definida (en Render: https://ajrm18-p12-semantica-api.onrender.com).
 * 2. Si no, protocolo + host de la petición. Con `trust proxy` (configurarApp), req.protocol
 *    respeta X-Forwarded-Proto, así que detrás del proxy de Render sale "https" y no "http".
 *
 * No hay ningún "localhost" escrito en el código.
 */
export function baseUrlDe(
  req: Request,
  entorno: NodeJS.ProcessEnv = process.env,
): string {
  const publica = entorno.PUBLIC_BASE_URL?.trim();
  if (publica) return publica.replace(/\/+$/, '');
  return `${req.protocol}://${req.get('host') ?? ''}`;
}
