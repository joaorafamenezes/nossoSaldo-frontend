import type { Page } from '@playwright/test';
import { CONTA_SOLO, entrar, expect, irPara, senha, test, type RegistroGuardas } from '../suporte/fixtures';

const PERGUNTA = 'Qual é o meu saldo em dezembro de 2026?';
const RESPOSTA = 'Resposta simulada E2E: consulta concluída.';

async function simularIa(page: Page, guardas: RegistroGuardas, resposta: { status: number; corpo: unknown }) {
  await page.route('**/api/v2/ia/consultas/historico*', (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
  });
  await page.route('**/api/v2/ia/consultas', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    let pergunta = '';
    try {
      pergunta = route.request().postDataJSON()?.pergunta ?? '';
    } catch {
      pergunta = '';
    }
    guardas.consultasIaEnviadas.push(pergunta);
    return route.fulfill({ status: resposta.status, contentType: 'application/json', body: JSON.stringify(resposta.corpo) });
  });
}

async function enviarPergunta(page: Page, campo = page.getByPlaceholder(/Pergunte ao Copilot/).last()) {
  await campo.fill(PERGUNTA);
  await campo.press('Enter');
}

test('smoke do chat na página da IA com resposta simulada', async ({ page, credenciais, guardas }) => {
  await simularIa(page, guardas, { status: 200, corpo: { data: { resposta: RESPOSTA } } });
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await irPara(page, 'Copilot Financeiro', 'IA');
  await expect(page.getByText('Copilot & Inteligência Financeira')).toBeVisible();
  await enviarPergunta(page);
  await expect(page.getByText(PERGUNTA).first()).toBeVisible();
  await expect(page.getByText(RESPOSTA).first()).toBeVisible();
  expect(guardas.consultasIaEnviadas).toEqual([PERGUNTA]);
  expect(guardas.consultasIaNaApi).toEqual([]);
});

test('erro simulado no chat da IA exibe a mensagem e libera novo envio', async ({ page, credenciais, guardas }) => {
  await simularIa(page, guardas, { status: 502, corpo: { error: { message: 'Falha simulada E2E' } } });
  await entrar(page, CONTA_SOLO, senha(credenciais, CONTA_SOLO));
  await irPara(page, 'Copilot Financeiro', 'IA');
  await enviarPergunta(page);
  await expect(page.getByText('Falha simulada E2E').first()).toBeVisible();
  const campo = page.getByPlaceholder(/Pergunte ao Copilot/).last();
  await expect(campo).toBeEnabled();
  await campo.fill('Nova pergunta depois da falha');
  await expect(page.getByRole('button', { name: 'Enviar' })).toBeEnabled();
  expect(guardas.consultasIaEnviadas).toEqual([PERGUNTA]);
  expect(guardas.consultasIaNaApi).toEqual([]);
});
