import { CONTA_SOLO, abrirLogin, expect, preencherLogin, senha, test } from '../suporte/fixtures';

test('modal de Novidades aparece quando há novidade não lida e fecha sem gravar a leitura', async ({ page, credenciais }) => {
  await page.route('**/api/v2/releases/status*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { hasSeenCurrentVersion: false, latestSeenVersion: null } }),
    }),
  );
  let marcacoes = 0;
  await page.route('**/api/v2/releases/mark-viewed', (route) => {
    marcacoes++;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { ok: true } }) });
  });

  await abrirLogin(page);
  await preencherLogin(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  const modal = page.getByRole('dialog', { name: 'Novidades do NossoSaldo' });
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Fechar novidades' }).click();
  await expect(modal).toBeHidden();
  expect(marcacoes, 'a leitura foi respondida pela simulação, sem chegar à API local').toBe(1);
});
