import { CONTAS_PERMITIDAS, carregarCredenciais, lerEstado, loginApi, validarUrls } from './suporte/ambiente.mjs';
import { lerEstadoSalvo } from './suporte/estado';

export default async function globalTeardown() {
  if (process.env.E2E_PROVOCACAO === '1') return;
  try {
    const { apiURL } = validarUrls();
    const credenciais = carregarCredenciais();
    const inicial = lerEstadoSalvo();
    const diferencas: string[] = [];
    for (const conta of CONTAS_PERMITIDAS) {
      const { token } = await loginApi(apiURL, conta, credenciais[conta]);
      if (!token) {
        diferencas.push(`${conta}: não foi possível reler o estado`);
        continue;
      }
      const atual = await lerEstado(apiURL, token);
      for (const campo of ['gastos', 'cartoes', 'contaConjunta', 'historicoIa'] as const) {
        if (JSON.stringify(atual[campo]) !== JSON.stringify(inicial[conta]?.[campo])) {
          diferencas.push(`${conta}: ${campo} mudou durante a execução`);
        }
      }
    }
    if (diferencas.length) {
      console.error('[e2e] A suíte deveria ser somente leitura, mas o estado mudou:\n - ' + diferencas.join('\n - '));
      process.exitCode = 1;
    } else {
      console.log('[e2e] Estado final igual ao inicial: lançamentos, cartões, contas conjuntas e históricos preservados.');
    }
  } catch (erro: any) {
    console.error(`[e2e] Falha ao comparar o estado final: ${erro?.message || 'erro'}`);
    process.exitCode = 1;
  }
}
