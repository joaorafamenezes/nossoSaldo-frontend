import {
  CONTA_CASAL_1,
  CONTA_CASAL_2,
  CONTA_SOLO,
  abrirLogin,
  entrar,
  expect,
  irPara,
  preencherLogin,
  selecionarDezembro2026,
  senha,
  test,
  tokenArmazenado,
} from '../suporte/fixtures';

const usuarios = [
  { nome: 'primeiro integrante do casal', email: CONTA_CASAL_1, lancamento: 'Aluguel ficticio do casal' },
  { nome: 'segundo integrante do casal', email: CONTA_CASAL_2, lancamento: 'Mercado ficticio do casal' },
  { nome: 'usuário solo', email: CONTA_SOLO, lancamento: 'Internet ficticia - solo' },
];

for (const u of usuarios) {
  test(`login do ${u.nome} mostra a tela inicial e o lançamento de dezembro/2026`, async ({ page, credenciais }) => {
    await entrar(page, u.email, senha(credenciais, u.email));
    await irPara(page, 'Gastos & Receitas', 'Gastos');
    await selecionarDezembro2026(page);
    await expect(page.getByText(u.lancamento).first()).toBeVisible();
  });
}

test('acesso sem sessão exibe a tela de login e nenhum lançamento', async ({ page }) => {
  await abrirLogin(page);
  await expect(page.getByLabel('Senha de Acesso')).toBeVisible();
  for (const texto of ['Aluguel ficticio do casal', 'Mercado ficticio do casal', 'Internet ficticia - solo']) {
    await expect(page.getByText(texto)).toHaveCount(0);
  }
  expect(await tokenArmazenado(page)).toBeNull();
});

test('login com senha incorreta permanece na tela de login e mostra o erro', async ({ page, guardas }) => {
  await abrirLogin(page);
  await preencherLogin(page, CONTA_SOLO, 'senha-ficticia-incorreta-e2e');
  await expect(page.locator('[data-sonner-toast]').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Acessar Plataforma' })).toBeVisible();
  await expect(page.locator('aside, nav')).toHaveCount(0);
  expect(await tokenArmazenado(page)).toBeNull();
  expect(guardas.loginsEnviados).toEqual([CONTA_SOLO]);
});
