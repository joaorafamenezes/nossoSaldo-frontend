import {
  CONTA_CASAL_1,
  CONTA_SOLO,
  entrar,
  expect,
  irPara,
  selecionarDezembro2026,
  senha,
  test,
} from '../suporte/fixtures';

test('competência dezembro/2026 independe da data atual (relógio em 15/02/2027)', async ({ page, credenciais }) => {
  await page.clock.setFixedTime(new Date('2027-02-15T12:00:00-03:00'));
  await entrar(page, CONTA_CASAL_1, senha(credenciais, CONTA_CASAL_1));
  await selecionarDezembro2026(page);
  await irPara(page, 'Gastos & Receitas', 'Gastos');
  await expect(page.getByText('Aluguel ficticio do casal').first()).toBeVisible();
  await irPara(page, 'Cartões & Faturas', 'Cartões');
  await expect(page.getByText('Cartao ficticio do casal').first()).toBeVisible();
});

test('abrir e fechar Novo Lançamento sem salvar não cria lançamento nem envia escrita', async ({ page, credenciais, guardas }) => {
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await irPara(page, 'Gastos & Receitas', 'Gastos');
  await selecionarDezembro2026(page);
  await expect(page.getByText('Internet ficticia - solo').first()).toBeVisible();
  const antes = await page.getByText('Internet ficticia - solo').count();

  await page.getByRole('button', { name: 'Novo Lançamento' }).first().click();
  const cancelar = page.getByRole('button', { name: 'Cancelar', exact: true });
  await expect(cancelar).toBeVisible();
  await cancelar.click();
  await expect(cancelar).toBeHidden();

  await expect(page.getByText('Internet ficticia - solo')).toHaveCount(antes);
  expect(guardas.escritasBloqueadas).toEqual([]);
});
