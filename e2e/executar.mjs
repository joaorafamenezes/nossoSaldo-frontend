#!/usr/bin/env node
// Ponto de entrada de "npm run test:e2e". Valida URLs e credenciais ANTES de iniciar o Playwright.
import { spawn } from 'node:child_process';
import { executarPreflight } from './suporte/ambiente.mjs';

const args = process.argv.slice(2);
const somenteListar = args.includes('--list');
const somentePreflight = args.includes('--somente-preflight');
const repassar = args.filter((a) => a !== '--somente-preflight');

if (!somenteListar) {
  try {
    await executarPreflight();
  } catch (erro) {
    console.error(`[e2e] Execução abortada: ${erro?.message || 'falha na verificação inicial'}`);
    process.exit(1);
  }
  if (somentePreflight) {
    console.log('[e2e] Verificação inicial concluída.');
    process.exit(0);
  }
}

const filho = spawn('npx', ['playwright', 'test', '--config', 'e2e/playwright.config.ts', ...repassar], {
  stdio: 'inherit',
  env: process.env,
});
filho.on('exit', (code, signal) => process.exit(signal ? 1 : code ?? 1));
