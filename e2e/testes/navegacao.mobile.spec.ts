import {
  CONTA_SOLO,
  entrar,
  expect,
  selecionarDezembro2026,
  semRolagemHorizontal,
  senha,
  test,
} from '../suporte/fixtures';

const telas = [
  { menu: 'Início', conteudo: 'Painel Financeiro 360°' },
  { menu: 'Gastos', conteudo: 'Gastos & Receitas' },
  { menu: 'Cartões', conteudo: 'Cartões de Crédito & Faturas' },
  { menu: 'Mercado', conteudo: 'Lista de Supermercado & Feira' },
  { menu: 'IA', conteudo: 'Copilot & Inteligência Financeira' },
  { menu: 'Casal', conteudo: 'Vincular Parceiro(a)' },
  { menu: 'Relatórios', conteudo: 'Projeção anual' },
];

test('navegação em mobile abre todas as telas pela barra inferior sem rolagem horizontal, exceções ou 5xx', async ({
  page,
  credenciais,
  errosDaPagina,
  respostas5xx,
}) => {
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await selecionarDezembro2026(page);
  for (const tela of telas) {
    await page.getByRole('navigation').getByRole('button', { name: tela.menu, exact: true }).click();
    await expect(page.getByRole('heading', { name: tela.conteudo }).first(), `conteúdo próprio da tela ${tela.menu}`).toBeVisible();
    await semRolagemHorizontal(page);
  }
  expect(errosDaPagina, 'exceções não tratadas da página').toEqual([]);
  expect(respostas5xx, 'respostas HTTP 5xx').toEqual([]);
});

test('Minha Conta em mobile fica dentro de 360 px e abre a conta do usuário', async ({ page, credenciais }) => {
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  const botao = page.getByRole('button', { name: 'Abrir Minha Conta' });
  await expect(botao).toBeVisible();
  const caixa = await botao.boundingBox();
  expect(caixa).not.toBeNull();
  expect(caixa!.x).toBeGreaterThanOrEqual(0);
  expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(360);
  await botao.click();
  await expect(page.getByText('Dados e Perfil da Conta')).toBeVisible();
});
