// Validação de ambiente, credenciais e pré-condições da suíte E2E.
// Nenhuma senha ou token é impresso por este módulo.
import fs from 'node:fs';
import path from 'node:path';

export const CONTAS_PERMITIDAS = [
  'casal.equipe1@example.com',
  'casal.equipe2@example.com',
  'solo.equipe@example.com',
];

export const CONTA_CASAL_1 = 'casal.equipe1@example.com';
export const CONTA_CASAL_2 = 'casal.equipe2@example.com';
export const CONTA_SOLO = 'solo.equipe@example.com';

export const ARQUIVO_CREDENCIAIS_PADRAO =
  '/workspace/projetos/nosso-saldo/local-env/credenciais-teste-equipe.txt';

export const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1', '[::1]']);
export const HOSTS_FONTES_VISUAIS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

export class ErroDeConfiguracao extends Error {}

export function normalizarEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function contaPermitida(email) {
  return CONTAS_PERMITIDAS.includes(normalizarEmail(email));
}

export function exigirContaPermitida(email) {
  if (!contaPermitida(email)) {
    throw new ErroDeConfiguracao(
      'Conta não permitida nos testes E2E. Somente as três contas de teste comuns do ns-local podem ser usadas (as duas do casal e a solo). A conta de administrador é exclusiva do João.',
    );
  }
  return normalizarEmail(email);
}

/** Correspondência exata do host: localhost, 127.0.0.1 ou [::1], com protocolo HTTP/HTTPS e sem credenciais na URL. */
export function urlLocalValida(valor) {
  if (typeof valor !== 'string' || valor.trim() === '') return false;
  let url;
  try {
    url = new URL(valor.trim());
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  return HOSTS_LOCAIS.has(url.hostname.toLowerCase());
}

export function hostLocal(hostname) {
  return HOSTS_LOCAIS.has(String(hostname).toLowerCase());
}

function descreverUrl(valor) {
  // Mostra apenas protocolo e host, nunca credenciais embutidas.
  try {
    const u = new URL(valor.trim());
    return `${u.protocol}//${u.host || '(sem host)'}`;
  } catch {
    return 'endereço inválido';
  }
}

export function validarUrls(env = process.env) {
  const base = env.E2E_BASE_URL;
  const api = env.E2E_API_URL;
  const problemas = [];
  if (!base || !base.trim()) problemas.push('E2E_BASE_URL (URL do frontend) ausente');
  else if (!urlLocalValida(base)) problemas.push(`E2E_BASE_URL (URL do frontend) recusada: ${descreverUrl(base)}`);
  if (!api || !api.trim()) problemas.push('E2E_API_URL (URL da API) ausente');
  else if (!urlLocalValida(api)) problemas.push(`E2E_API_URL (URL da API) recusada: ${descreverUrl(api)}`);
  if (problemas.length) {
    throw new ErroDeConfiguracao(
      `Configuração recusada antes de qualquer requisição: ${problemas.join('; ')}. Use somente URLs HTTP/HTTPS locais (localhost, 127.0.0.1 ou [::1]) do proxy do ns-local da demanda.`,
    );
  }
  return { baseURL: base.trim().replace(/\/+$/, ''), apiURL: api.trim().replace(/\/+$/, '') };
}

const VARIAVEIS_SENHA = {
  'casal.equipe1@example.com': 'E2E_SENHA_CASAL_1',
  'casal.equipe2@example.com': 'E2E_SENHA_CASAL_2',
  'solo.equipe@example.com': 'E2E_SENHA_SOLO',
};

export function carregarCredenciais(env = process.env) {
  const porVariavel = CONTAS_PERMITIDAS.every((c) => env[VARIAVEIS_SENHA[c]]);
  if (porVariavel) {
    return Object.fromEntries(CONTAS_PERMITIDAS.map((c) => [c, env[VARIAVEIS_SENHA[c]]]));
  }
  const arquivo = env.E2E_CREDENCIAIS_ARQUIVO || ARQUIVO_CREDENCIAIS_PADRAO;
  const origem = `Informe o arquivo externo em E2E_CREDENCIAIS_ARQUIVO (padrão: ${ARQUIVO_CREDENCIAIS_PADRAO}) ou as variáveis E2E_SENHA_CASAL_1, E2E_SENHA_CASAL_2 e E2E_SENHA_SOLO.`;
  if (!path.isAbsolute(arquivo)) {
    throw new ErroDeConfiguracao(`E2E_CREDENCIAIS_ARQUIVO deve ser um caminho absoluto fora do repositório. ${origem}`);
  }
  const raizRepo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  if (arquivo.startsWith(raizRepo + path.sep)) {
    throw new ErroDeConfiguracao('O arquivo de credenciais deve ficar fora do repositório.');
  }
  if (!fs.existsSync(arquivo)) {
    throw new ErroDeConfiguracao(`Credenciais de teste ausentes. ${origem}`);
  }
  const texto = fs.readFileSync(arquivo, 'utf8');
  const mapa = {};
  for (const m of texto.matchAll(/email:\s*(\S+)\s*\n\s*senha:\s*(\S+)/g)) {
    mapa[normalizarEmail(m[1])] = m[2];
  }
  // Qualquer conta fora das três permitidas no arquivo (por exemplo, a de administrador) é recusada.
  const naoPermitidas = Object.keys(mapa).filter((e) => !contaPermitida(e));
  if (naoPermitidas.length) {
    throw new ErroDeConfiguracao(
      'O arquivo de credenciais contém conta não permitida. Somente as três contas de teste comuns do ns-local podem ser usadas; a conta de administrador é exclusiva do João.',
    );
  }
  const faltando = CONTAS_PERMITIDAS.filter((c) => !mapa[c]);
  if (faltando.length) {
    throw new ErroDeConfiguracao(`Credenciais incompletas para: ${faltando.join(', ')}. ${origem}`);
  }
  return Object.fromEntries(CONTAS_PERMITIDAS.map((c) => [c, mapa[c]]));
}

export function senhaDe(credenciais, email) {
  return credenciais[exigirContaPermitida(email)];
}

/** fetch restrito a destinos locais, sem seguir redirecionamentos. */
export async function fetchLocal(url, init = {}, timeoutMs = 10000) {
  if (!urlLocalValida(url)) {
    throw new ErroDeConfiguracao('Requisição recusada: destino não local.');
  }
  const resposta = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
  if (resposta.status >= 300 && resposta.status < 400) {
    const destino = resposta.headers.get('location') || '';
    let host = '(desconhecido)';
    try {
      host = new URL(destino, url).host;
    } catch {
      /* mantém desconhecido */
    }
    throw new ErroDeConfiguracao(`Redirecionamento bloqueado para o host ${host}.`);
  }
  return resposta;
}

function dados(corpo) {
  return corpo && typeof corpo === 'object' && 'data' in corpo ? corpo.data : corpo;
}

export async function loginApi(apiURL, email, senha) {
  exigirContaPermitida(email);
  const r = await fetchLocal(`${apiURL}/api/v2/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: normalizarEmail(email), senha }),
  });
  const corpo = await r.json().catch(() => null);
  const d = dados(corpo);
  const token = d?.accessToken ?? corpo?.accessToken ?? null;
  return { status: r.status, token: typeof token === 'string' ? token : null };
}

export async function perfilApi(apiURL, token) {
  const r = await fetchLocal(`${apiURL}/api/v2/usuarios/listarUsuarioPorId`, {
    headers: { 'x-access-token': token },
  });
  return dados(await r.json().catch(() => null));
}

/** Retorna mensagem de erro ou null quando o perfil é aceitável. */
export function validarPerfil(perfil, emailEsperado) {
  if (!perfil || typeof perfil !== 'object') return 'Perfil não retornado pela API local.';
  if (perfil.perfil !== 'USUARIO') {
    return `Perfil recusado: ${perfil.perfil ? String(perfil.perfil) : 'ausente'}. Somente contas com perfil USUARIO podem ser usadas.`;
  }
  if (!contaPermitida(perfil.email)) return 'Perfil recusado: a conta autenticada não está entre as três contas de teste permitidas.';
  if (emailEsperado && normalizarEmail(perfil.email) !== normalizarEmail(emailEsperado)) {
    return 'Perfil recusado: a conta autenticada difere da conta solicitada.';
  }
  return null;
}

export const DADOS_SEED = {
  'casal.equipe1@example.com': ['Aluguel ficticio do casal'],
  'casal.equipe2@example.com': ['Mercado ficticio do casal'],
  'solo.equipe@example.com': ['Internet ficticia - solo'],
};

function lista(d) {
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.gastos)) return d.gastos;
  if (Array.isArray(d?.items)) return d.items;
  return [];
}

async function getJson(apiURL, caminho, token) {
  const r = await fetchLocal(`${apiURL}/api/v2${caminho}`, { headers: { 'x-access-token': token } });
  return dados(await r.json().catch(() => null));
}

export async function lerEstado(apiURL, token) {
  const [gastos, cartoes, conta, historico] = await Promise.all([
    getJson(apiURL, '/gastos', token),
    getJson(apiURL, '/cartoesCredito', token),
    getJson(apiURL, '/contaConjunta', token),
    getJson(apiURL, '/ia/consultas/historico', token),
  ]);
  return {
    gastos: lista(gastos).map((g) => `${g.id}|${g.descricao}|${g.valor}|${g.status}`).sort(),
    cartoes: lista(cartoes).map((c) => `${c.id}|${c.descricao}`).sort(),
    contaConjunta: conta ?? null,
    historicoIa: Array.isArray(historico) ? historico.map((h) => h.id).sort() : historico ?? null,
  };
}

export async function executarPreflight(env = process.env, log = console.log) {
  const urls = validarUrls(env);
  const credenciais = carregarCredenciais(env);

  const inicio = Date.now();
  let saude = null;
  try {
    saude = await fetchLocal(`${urls.apiURL}/health`, {}, 10000);
  } catch {
    saude = null;
  }
  if (!saude || saude.status !== 200) {
    throw new ErroDeConfiguracao(
      `O ambiente local não responde em ${urls.apiURL}/health (${Math.round((Date.now() - inicio) / 1000)} s). Inicie o ns-local isolado da demanda com ./ns-local up test/e2e-playwright-fluxos-principais.`,
    );
  }
  let front = null;
  try {
    front = await fetchLocal(urls.baseURL + '/', {}, 10000);
  } catch {
    front = null;
  }
  if (!front || front.status >= 500) {
    throw new ErroDeConfiguracao(
      `O frontend local não responde em ${urls.baseURL}. Inicie o ns-local isolado da demanda com ./ns-local up test/e2e-playwright-fluxos-principais.`,
    );
  }

  const estadoInicial = {};
  for (const conta of CONTAS_PERMITIDAS) {
    let login;
    try {
      login = await loginApi(urls.apiURL, conta, credenciais[conta]);
    } catch (e) {
      if (e instanceof ErroDeConfiguracao) throw e;
      throw new ErroDeConfiguracao(`Falha ao autenticar ${conta} na API local. Verifique o ambiente.`);
    }
    if (login.status !== 200 || !login.token) {
      throw new ErroDeConfiguracao(
        `Não foi possível autenticar a conta de teste ${conta} (HTTP ${login.status}). Os dados do seed parecem ausentes: rode ./ns-local seed test/e2e-playwright-fluxos-principais.`,
      );
    }
    const perfil = await perfilApi(urls.apiURL, login.token);
    const erroPerfil = validarPerfil(perfil, conta);
    if (erroPerfil) throw new ErroDeConfiguracao(`${conta}: ${erroPerfil}`);
    const estado = await lerEstado(urls.apiURL, login.token);
    const faltantes = DADOS_SEED[conta].filter((d) => !estado.gastos.some((g) => g.split('|')[1] === d));
    if (faltantes.length) {
      throw new ErroDeConfiguracao(
        `Dados do seed ausentes para ${conta}: ${faltantes.join(', ')}. Rode ./ns-local seed test/e2e-playwright-fluxos-principais. A suíte não executa seed nem reset.`,
      );
    }
    estadoInicial[conta] = estado;
  }
  log('[e2e] Pré-condições OK: URLs locais, credenciais carregadas, ambiente saudável, três contas USUARIO e dados do seed presentes.');
  return { urls, credenciais, estadoInicial };
}
