import {
  CONTA_CASAL_1,
  CONTA_CASAL_2,
  CONTA_SOLO,
  entrar,
  expect,
  irPara,
  selecionarDezembro2026,
  senha,
  test,
} from '../suporte/fixtures';

async function abrirGastosDezembro(page: any) {
  await irPara(page, 'Gastos & Receitas', 'Gastos');
  await selecionarDezembro2026(page);
}

test('primeiro integrante do casal vê o lançamento compartilhado do parceiro e não vê o do solo', async ({ page, credenciais }) => {
  await entrar(page, CONTA_CASAL_1, senha(credenciais, CONTA_CASAL_1));
  await abrirGastosDezembro(page);
  await expect(page.getByText('Aluguel ficticio do casal').first()).toBeVisible();
  await expect(page.getByText('Mercado ficticio do casal').first()).toBeVisible();
  await expect(page.getByText('Internet ficticia - solo')).toHaveCount(0);
});

test('segundo integrante do casal não vê lançamentos do solo', async ({ page, credenciais }) => {
  await entrar(page, CONTA_CASAL_2, senha(credenciais, CONTA_CASAL_2));
  await abrirGastosDezembro(page);
  await expect(page.getByText('Mercado ficticio do casal').first()).toBeVisible();
  await expect(page.getByText('Internet ficticia - solo')).toHaveCount(0);
});

test('usuário solo não vê lançamentos do casal', async ({ page, credenciais }) => {
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await abrirGastosDezembro(page);
  await expect(page.getByText('Internet ficticia - solo').first()).toBeVisible();
  await expect(page.getByText('Aluguel ficticio do casal')).toHaveCount(0);
  await expect(page.getByText('Mercado ficticio do casal')).toHaveCount(0);
});
