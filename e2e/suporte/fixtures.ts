import { test as base, expect, type BrowserContext, type Page, type APIRequestContext } from '@playwright/test';
import {
  CONTA_CASAL_1,
  CONTA_CASAL_2,
  CONTA_SOLO,
  HOSTS_FONTES_VISUAIS,
  carregarCredenciais,
  contaPermitida,
  hostLocal,
  normalizarEmail,
  senhaDe,
  validarPerfil,
} from '../suporte/ambiente.mjs';

export { CONTA_CASAL_1, CONTA_CASAL_2, CONTA_SOLO, expect };

export const COMPETENCIA_SEED = { ano: 2026, mes: 'Dezembro', rotulo: 'DEZ/2026' };
export const TOKEN_KEY = 'NossoSaldo:token';

export interface RegistroGuardas {
  externosBloqueados: string[];
  fontesBloqueadas: string[];
  escritasBloqueadas: string[];
  redirecionamentosBloqueados: string[];
  perfisRecusados: string[];
  consultasIaEnviadas: string[];
  consultasIaNaApi: string[];
  loginsEnviados: string[];
}

function novoRegistro(): RegistroGuardas {
  return {
    externosBloqueados: [],
    fontesBloqueadas: [],
    escritasBloqueadas: [],
    redirecionamentosBloqueados: [],
    perfisRecusados: [],
    consultasIaEnviadas: [],
    consultasIaNaApi: [],
    loginsEnviados: [],
  };
}

const METODOS_ESCRITA = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function caminho(url: string) {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

/** Instala as guardas de rede em um contexto: bloqueia destinos externos, redirecionamentos externos e escritas inesperadas. */
export async function protegerContexto(context: BrowserContext, registro: RegistroGuardas) {
  await context.route('**/*', async (route) => {
    const request = route.request();
    let url: URL;
    try {
      url = new URL(request.url());
    } catch {
      await route.abort();
      return;
    }
    if (url.protocol === 'data:' || url.protocol === 'blob:' || url.protocol === 'about:') {
      await route.continue();
      return;
    }
    if (!hostLocal(url.hostname)) {
      if (HOSTS_FONTES_VISUAIS.has(url.hostname)) registro.fontesBloqueadas.push(url.hostname);
      else registro.externosBloqueados.push(url.hostname);
      await route.abort('blockedbyclient');
      return;
    }

    const metodo = request.method().toUpperCase();
    const rota = url.pathname;
    const ehLogin = metodo === 'POST' && rota === '/api/v2/login';

    if (ehLogin) {
      let email = '';
      try {
        email = normalizarEmail(request.postDataJSON()?.email);
      } catch {
        email = '';
      }
      if (!contaPermitida(email)) {
        registro.escritasBloqueadas.push(`${metodo} ${rota} (conta não permitida)`);
        await route.abort('blockedbyclient');
        return;
      }
      registro.loginsEnviados.push(email);
    } else if (METODOS_ESCRITA.has(metodo) && rota.startsWith('/api/')) {
      registro.escritasBloqueadas.push(`${metodo} ${rota}`);
      await route.abort('blockedbyclient');
      return;
    }

    if (rota.startsWith('/api/v2/ia/consultas') && metodo === 'POST') {
      registro.consultasIaNaApi.push(rota);
    }

    let resposta;
    try {
      resposta = await route.fetch({ maxRedirects: 0 });
    } catch {
      await route.abort('failed').catch(() => undefined);
      return;
    }
    const status = resposta.status();
    if (status >= 300 && status < 400) {
      const destino = resposta.headers()['location'];
      if (destino) {
        let alvo: URL | null = null;
        try {
          alvo = new URL(destino, url);
        } catch {
          alvo = null;
        }
        if (!alvo || !hostLocal(alvo.hostname)) {
          registro.redirecionamentosBloqueados.push(alvo ? alvo.hostname : '(desconhecido)');
          await route.abort('blockedbyclient');
          return;
        }
      }
    }

    await route.fulfill({ response: resposta }).catch(() => undefined);
  });

  // Confere o perfil retornado após cada autenticação, inclusive quando a resposta é simulada no navegador.
  const vigiarPerfil = (pagina: Page) => {
    pagina.on('response', async (resposta) => {
      try {
        const url = new URL(resposta.url());
        if (url.pathname !== '/api/v2/usuarios/listarUsuarioPorId' || resposta.status() !== 200) return;
        const corpo = await resposta.json().catch(() => null);
        const perfil = corpo && typeof corpo === 'object' && 'data' in corpo ? corpo.data : corpo;
        const erro = validarPerfil(perfil);
        if (erro) {
          registro.perfisRecusados.push(erro);
          await context.close().catch(() => undefined);
        }
      } catch {
        /* página encerrada */
      }
    });
  };
  context.pages().forEach(vigiarPerfil);
  context.on('page', vigiarPerfil);

  await context.routeWebSocket('**/*', (ws) => {
    let url: URL | null = null;
    try {
      url = new URL(ws.url());
    } catch {
      url = null;
    }
    if (url && hostLocal(url.hostname)) {
      ws.connectToServer();
      return;
    }
    registro.externosBloqueados.push(url ? url.hostname : '(websocket desconhecido)');
    ws.close();
  });
}

type Fixtures = {
  guardas: RegistroGuardas;
  errosDaPagina: string[];
  respostas5xx: string[];
  credenciais: Record<string, string>;
};

export const test = base.extend<Fixtures>({
  credenciais: async ({}, use) => {
    await use(carregarCredenciais());
  },
  guardas: [
    async ({ context }, use) => {
      const registro = novoRegistro();
      await protegerContexto(context, registro);
      // Novidades determinísticas: por padrão, a versão atual já foi vista (sem modal).
      await context.route('**/api/v2/releases/status*', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hasSeenCurrentVersion: true }) }),
      );
      await use(registro);
      const problemas: string[] = [];
      if (registro.externosBloqueados.length) problemas.push(`requisição externa bloqueada para o host: ${[...new Set(registro.externosBloqueados)].join(', ')}`);
      if (registro.redirecionamentosBloqueados.length) problemas.push(`redirecionamento externo bloqueado para o host: ${[...new Set(registro.redirecionamentosBloqueados)].join(', ')}`);
      if (registro.escritasBloqueadas.length) problemas.push(`escrita bloqueada: ${registro.escritasBloqueadas.join(', ')}`);
      if (registro.perfisRecusados.length) problemas.push(registro.perfisRecusados.join('; '));
      if (registro.consultasIaNaApi.length) problemas.push('uma consulta de IA chegou à API local');
      if (problemas.length) throw new Error(`Guardas da suíte E2E reprovaram o teste: ${problemas.join(' | ')}`);
    },
    { auto: true },
  ],
  errosDaPagina: async ({ page }, use) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await use(erros);
  },
  respostas5xx: async ({ page }, use) => {
    const erros: string[] = [];
    page.on('response', (r) => {
      if (r.status() >= 500) erros.push(`${r.status()} ${caminho(r.url())}`);
    });
    await use(erros);
  },
});

export function ehMobile(page: Page) {
  return (page.viewportSize()?.width ?? 1280) < 768;
}

export async function abrirLogin(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Acessar Plataforma' })).toBeVisible();
}

export async function preencherLogin(page: Page, email: string, senha: string) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha de Acesso').fill(senha);
  await page.getByRole('button', { name: 'Acessar Plataforma' }).click();
}

/** Login pela tela, recusando antes do envio qualquer conta fora das três permitidas. */
export async function entrar(page: Page, email: string, senha: string) {
  if (!contaPermitida(email)) {
    throw new Error('Conta não permitida nos testes E2E. Somente as três contas de teste comuns podem ser usadas.');
  }
  await abrirLogin(page);
  await preencherLogin(page, email, senha);
  await expect(menuPrincipal(page)).toBeVisible();
}

export function menuPrincipal(page: Page) {
  return ehMobile(page)
    ? page.getByRole('navigation').filter({ hasText: 'Início' })
    : page.locator('aside').filter({ hasText: 'Dashboard 360°' });
}

export async function irPara(page: Page, desktop: string, mobile: string) {
  if (ehMobile(page)) {
    await page.getByRole('navigation').getByRole('button', { name: mobile, exact: true }).click();
  } else {
    await page.locator('aside').getByRole('button', { name: desktop }).first().click();
  }
}

export async function selecionarDezembro2026(page: Page) {
  const abrir = page.getByTitle('Selecionar mês ou personalizar intervalo de datas').first();
  await abrir.click();
  await expect(page.getByText('Filtro de Período')).toBeVisible();
  const ano = page.locator('span.text-sm.font-bold', { hasText: /^\d{4}$/ }).first();
  for (let i = 0; i < 5; i++) {
    const atual = Number((await ano.textContent())?.trim());
    if (atual === COMPETENCIA_SEED.ano) break;
    await page.getByTitle(atual > COMPETENCIA_SEED.ano ? 'Ano anterior' : 'Próximo ano').click();
  }
  await page.getByTitle(`${COMPETENCIA_SEED.mes} de ${COMPETENCIA_SEED.ano}`).click();
  await expect(page.getByText('Filtro de Período')).toBeHidden();
}

export async function sairDesktop(page: Page) {
  await page.locator('aside').getByTitle('Sair da Conta').click();
  await expect(page.getByRole('button', { name: 'Acessar Plataforma' })).toBeVisible();
}

export async function tokenArmazenado(page: Page) {
  return page.evaluate((k) => window.localStorage.getItem('@' + k), TOKEN_KEY);
}

export async function semRolagemHorizontal(page: Page) {
  const largura = page.viewportSize()!.width;
  const medida = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(medida.doc, `scrollWidth do documento (${medida.doc}) deve ser <= viewport (${largura})`).toBeLessThanOrEqual(largura + 1);
  expect(medida.body, `scrollWidth do body (${medida.body}) deve ser <= viewport (${largura})`).toBeLessThanOrEqual(largura + 1);
}

export function senha(credenciais: Record<string, string>, email: string) {
  return senhaDe(credenciais, email);
}

export type { APIRequestContext };
