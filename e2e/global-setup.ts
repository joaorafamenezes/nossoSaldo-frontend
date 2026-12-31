import { executarPreflight } from './suporte/ambiente.mjs';
import { salvarEstado } from './suporte/estado';

export default async function globalSetup() {
  try {
    const resultado = await executarPreflight();
    salvarEstado(resultado.estadoInicial);
  } catch (erro: any) {
    console.error(`[e2e] Execução abortada: ${erro?.message || 'falha na verificação inicial'}`);
    process.exit(1);
  }
}
