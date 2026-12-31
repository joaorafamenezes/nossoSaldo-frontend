import { CONTA_SOLO, entrar, expect, irPara, senha, test } from '../suporte/fixtures';

test('CA-27 / BDD-34: usuário autenticado vê cada notificação uma única vez, com um só Toaster', async ({ page, credenciais, guardas }) => {
  await page.route('**/api/v2/ia/consultas/historico*', (route) => {
    const metodo = route.request().method();
    if (metodo === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
    }
    if (metodo === 'DELETE') {
      return route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({ error: { message: 'Falha simulada E2E' } }),
      });
    }
    return route.fallback();
  });
  await page.route('**/api/v2/ia/consultas', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    guardas.consultasIaEnviadas.push(route.request().postDataJSON()?.pergunta ?? '');
    return route.fulfill({
      status: 502,
      contentType: 'application/json',
      body: JSON.stringify({ error: { message: 'Falha simulada E2E' } }),
    });
  });

  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  const toasters = page.locator('section[aria-label^="Notifications"]');
  await expect(toasters).toHaveCount(1);
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Login efetuado com sucesso!' })).toHaveCount(1);

  await irPara(page, 'Copilot Financeiro', 'IA');
  const campo = page.getByPlaceholder(/Pergunte ao Copilot/).last();
  await campo.fill('Qual é o meu saldo em dezembro de 2026?');
  await campo.press('Enter');
  await expect(page.getByText('Falha simulada E2E')).toHaveCount(1);
  await expect(toasters).toHaveCount(1);

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Nova Conversa' }).click();
  const aviso = page.locator('[data-sonner-toast]').filter({
    hasText: 'Não foi possível limpar o histórico da conversa. Tente novamente.',
  });
  await expect(aviso).toBeVisible();
  await expect(aviso).toHaveCount(1);
  await expect(toasters).toHaveCount(1);
  await expect(page.locator('[data-sonner-toaster]')).toHaveCount(1);
  await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-x-position', 'right');
  await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-y-position', 'top');
  expect(guardas.consultasIaNaApi).toEqual([]);
});
