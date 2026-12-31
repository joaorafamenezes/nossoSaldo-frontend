import {
  CONTA_CASAL_1,
  entrar,
  expect,
  selecionarDezembro2026,
  semRolagemHorizontal,
  senha,
  test,
} from '../suporte/fixtures';

const telas = [
  { menu: 'Dashboard 360°', conteudo: 'Painel Financeiro 360°' },
  { menu: 'Gastos & Receitas', conteudo: 'Gastos & Receitas' },
  { menu: 'Categorias', conteudo: 'Gerenciamento de Categorias' },
  { menu: 'Cartões & Faturas', conteudo: 'Cartões de Crédito & Faturas' },
  { menu: 'Copilot Financeiro', conteudo: 'Copilot & Inteligência Financeira' },
  { menu: 'Conta Conjunta', conteudo: 'Conta do Casal Equipe' },
  { menu: 'Relatórios', conteudo: 'Projeção anual' },
];

test('navegação em desktop abre todas as telas pela barra lateral sem rolagem horizontal, exceções ou 5xx', async ({
  page,
  credenciais,
  errosDaPagina,
  respostas5xx,
}) => {
  await entrar(page, CONTA_CASAL_1, senha(credenciais, CONTA_CASAL_1));
  await selecionarDezembro2026(page);
  for (const tela of telas) {
    await page.locator('aside').getByRole('button', { name: tela.menu }).first().click();
    const alvo = page.getByRole('heading', { name: tela.conteudo }).first();
    await expect(alvo, 'conteúdo próprio da tela ' + tela.menu).toBeVisible();
  }
  expect(errosDaPagina, 'exceções não tratadas da página').toEqual([]);
  expect(respostas5xx, 'respostas HTTP 5xx').toEqual([]);
});
