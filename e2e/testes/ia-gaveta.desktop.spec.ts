import { CONTA_SOLO, entrar, expect, senha, test } from '../suporte/fixtures';

const PERGUNTA = 'Qual é o meu saldo em dezembro de 2026?';
const RESPOSTA = 'Resposta simulada E2E: consulta concluída.';

test('smoke do chat na gaveta Copilot IA com resposta simulada', async ({ page, credenciais, guardas }) => {
  await page.route('**/api/v2/ia/consultas/historico*', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) })
      : route.fallback(),
  );
  await page.route('**/api/v2/ia/consultas', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    guardas.consultasIaEnviadas.push(route.request().postDataJSON()?.pergunta ?? '');
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { resposta: RESPOSTA } }) });
  });
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await page.getByRole('button', { name: 'Copilot IA' }).click();
  const campo = page.getByPlaceholder(/Pergunte ao Copilot/).last();
  await expect(campo).toBeVisible();
  await campo.fill(PERGUNTA);
  await campo.press('Enter');
  await expect(page.getByText(PERGUNTA).first()).toBeVisible();
  await expect(page.getByText(RESPOSTA).first()).toBeVisible();
  expect(guardas.consultasIaEnviadas).toEqual([PERGUNTA]);
  expect(guardas.consultasIaNaApi).toEqual([]);
});
