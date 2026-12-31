import {
  CONTA_CASAL_1,
  CONTA_SOLO,
  entrar,
  expect,
  irPara,
  sairDesktop,
  selecionarDezembro2026,
  senha,
  test,
  tokenArmazenado,
} from '../suporte/fixtures';

test('logout em desktop encerra a sessão e a recarga mantém a tela de login', async ({ page, credenciais }) => {
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  expect(await tokenArmazenado(page)).not.toBeNull();
  await sairDesktop(page);
  expect(await tokenArmazenado(page)).toBeNull();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Acessar Plataforma' })).toBeVisible();
  expect(await tokenArmazenado(page)).toBeNull();
  await expect(page.getByText('Internet ficticia - solo')).toHaveCount(0);
});

test('troca de usuário no mesmo navegador não mostra dados do usuário anterior', async ({ page, credenciais }) => {
  await entrar(page, CONTA_CASAL_1, senha(credenciais, CONTA_CASAL_1));
  await irPara(page, 'Gastos & Receitas', 'Gastos');
  await selecionarDezembro2026(page);
  await expect(page.getByText('Aluguel ficticio do casal').first()).toBeVisible();
  const tokenAnterior = await tokenArmazenado(page);

  await sairDesktop(page);
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  expect(await tokenArmazenado(page)).not.toBe(tokenAnterior);
  await irPara(page, 'Gastos & Receitas', 'Gastos');
  await selecionarDezembro2026(page);
  await expect(page.getByText('Internet ficticia - solo').first()).toBeVisible();
  await expect(page.getByText('Aluguel ficticio do casal')).toHaveCount(0);
  await expect(page.getByText('Mercado ficticio do casal')).toHaveCount(0);
});
