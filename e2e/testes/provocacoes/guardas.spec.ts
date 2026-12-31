import { CONTA_SOLO, entrar, expect, senha, test } from '../../suporte/fixtures';

// Estes testes provocam violações de propósito e DEVEM falhar.
// Eles só são executados pelo teste "guardas do navegador..." com E2E_PROVOCACAO=1.

test('provoca requisição externa', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => fetch('https://nossosaldo-api.onrender.com/api/v2/gastos').catch(() => undefined));
  await page.waitForTimeout(500);
});

test('provoca redirecionamento externo', async ({ page }) => {
  await page.route('**/e2e-redirecionamento', (route) =>
    route.fulfill({ status: 302, headers: { location: 'https://example.com/' } }),
  );
  await page.goto('/e2e-redirecionamento').catch(() => undefined);
  await page.waitForTimeout(500);
});

test('provoca escrita inesperada', async ({ page, credenciais }) => {
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await page.evaluate(() =>
    fetch('/api/v2/gastos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => undefined),
  );
  await page.waitForTimeout(500);
});

test('provoca perfil ADMIN simulado', async ({ page, credenciais }) => {
  await page.route('**/api/v2/usuarios/listarUsuarioPorId', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { perfil: 'ADMIN', email: CONTA_SOLO } }),
    }),
  );
  await page.goto('/');
  await page.getByLabel('E-mail').fill(CONTA_SOLO);
  await page.getByLabel('Senha de Acesso').fill(senha(credenciais, CONTA_SOLO));
  await page.getByRole('button', { name: 'Acessar Plataforma' }).click();
  await page.waitForTimeout(1500);
});

test('provoca login com conta de administrador', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    fetch('/api/v2/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin.joao@example.com', senha: 'nao-utilizada' }),
    }).catch(() => undefined),
  );
  await page.waitForTimeout(500);
});

test('fonte externa é bloqueada sem reprovar', async ({ page, guardas }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  expect(guardas.fontesBloqueadas).toContain('fonts.googleapis.com');
  console.log('fonte visual bloqueada: fonts.googleapis.com');
});
