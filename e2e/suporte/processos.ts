import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface Execucao {
  status: number | null;
  saida: string;
  duracaoMs: number;
}

/** Executa o ponto de entrada da suíte em processo separado, com ambiente controlado. */
export function executarSuite(env: Record<string, string | undefined>, args: string[] = ['--somente-preflight']): Execucao {
  const inicio = Date.now();
  const ambiente: NodeJS.ProcessEnv = { ...process.env, ...env };
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete ambiente[k];
  const r = spawnSync(process.execPath, ['e2e/executar.mjs', ...args], {
    cwd: RAIZ,
    env: ambiente,
    encoding: 'utf8',
    timeout: 120_000,
  });
  return { status: r.status, saida: `${r.stdout || ''}\n${r.stderr || ''}`, duracaoMs: Date.now() - inicio };
}

export function executarPlaywrightProvocacao(args: string[]): Execucao {
  const inicio = Date.now();
  const r = spawnSync(
    'npx',
    ['playwright', 'test', '--config', 'e2e/playwright.config.ts', '--reporter=list', '--output', 'e2e-artefatos/provocacoes', ...args],
    {
      cwd: RAIZ,
      env: { ...process.env, E2E_PROVOCACAO: '1' },
      encoding: 'utf8',
      timeout: 180_000,
    },
  );
  return { status: r.status, saida: `${r.stdout || ''}\n${r.stderr || ''}`, duracaoMs: Date.now() - inicio };
}
