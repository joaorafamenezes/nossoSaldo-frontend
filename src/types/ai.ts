export type IaPreviaStatus = 'pendente' | 'confirmada' | 'cancelada' | 'invalidada' | 'falhou';

export interface IaPreviaAcao {
  id: string;
  tipoAcao:
    | 'criar_gasto'
    | 'criar_recorrencia'
    | 'alterar_gasto'
    | 'pagar_gasto'
    | 'desfazer_pagamento_gasto'
    | 'excluir_gasto'
    | 'pagar_parcela'
    | 'reabrir_parcela'
    | 'pagar_fatura_cartao'
    | 'reabrir_fatura_cartao';
  titulo: string;
  acaoLabel: string;
  descricao: string;
  valor?: number | null;
  valorAnterior?: number | null;
  data?: string | null;
  competencia?: string | null;
  escopo?: string | null;
  escopoLabel?: string | null;
  compartilhado?: boolean | null;
  cartao?: string | null;
  titularCartao?: string | null;
  ehCartaoParceiro?: boolean;
  categoria?: string | null;
  categoriaPadraoGeral?: boolean;
  avisoCategoriaPadrao?: string | null;
  status: IaPreviaStatus;
  criadaEm: string;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  previas?: IaPreviaAcao[];
  acoesSugeridas?: {
    tipo: 'criar_gasto' | 'ver_fatura' | 'ver_relatorio' | 'adicionar_mercado';
    label: string;
    payload?: any;
  }[];
}

export interface AiExpenseDraft {
  descricao: string;
  valor: number;
  tipo: 'receita' | 'despesa';
  categoriaNome?: string;
  categoriaId?: string;
  dataVencimento?: string;
  cartaoNome?: string;
  cartaoCreditoId?: string;
  numeroParcelas?: number;
  confianca: number;
}

export interface AiInsight {
  id: string;
  tipo: 'alerta' | 'oportunidade' | 'resumo' | 'previsao';
  titulo: string;
  descricao: string;
  impacto?: number;
  icone: string;
  acaoTexto?: string;
  acaoRota?: string;
}

export type IaProvedor = 'openai' | 'anthropic' | 'gemini' | 'groq' | 'ollama';

export interface IaConfiguracao {
  provedor: IaProvedor | string;
  modelo: string;
  apiKeyCadastrada: boolean;
  atualizadaEm?: string;
}
