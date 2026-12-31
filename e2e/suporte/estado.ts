import fs from 'node:fs';
import path from 'node:path';

export const PASTA_ARTEFATOS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'e2e-artefatos');
export const ARQUIVO_ESTADO = path.join(PASTA_ARTEFATOS, '.estado-inicial.json');

export function salvarEstado(estado: unknown) {
  fs.mkdirSync(PASTA_ARTEFATOS, { recursive: true });
  fs.writeFileSync(ARQUIVO_ESTADO, JSON.stringify(estado));
}

export function lerEstadoSalvo(): any {
  return JSON.parse(fs.readFileSync(ARQUIVO_ESTADO, 'utf8'));
}
