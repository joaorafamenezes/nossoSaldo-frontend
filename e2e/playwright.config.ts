import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const provocacao = process.env.E2E_PROVOCACAO === '1';

export default defineConfig({
  testDir: path.join(raiz, 'e2e', 'testes'),
  outputDir: path.join(raiz, 'e2e-artefatos', 'resultados'),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  globalSetup: path.join(raiz, 'e2e', 'global-setup.ts'),
  globalTeardown: path.join(raiz, 'e2e', 'global-teardown.ts'),
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(raiz, 'e2e-artefatos', 'relatorio'), open: 'never' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL,
    browserName: 'chromium',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    serviceWorkers: 'block',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    {
      name: 'desktop-1280',
      testIgnore: ['**/provocacoes/**', '**/*.mobile.spec.ts'],
      use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile-360',
      testIgnore: ['**/provocacoes/**', '**/*.desktop.spec.ts'],
      use: { browserName: 'chromium', viewport: { width: 360, height: 800 } },
    },
    ...(provocacao
      ? [
          {
            name: 'provocacoes',
            testMatch: ['**/provocacoes/**'],
            use: { browserName: 'chromium' as const, viewport: { width: 1280, height: 800 } },
          },
        ]
      : []),
  ],
});
