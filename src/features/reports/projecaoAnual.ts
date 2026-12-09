export type SerieMensal = {
  meses: number[];
  total: number;
};

export type LinhaCategoriaProjecao = SerieMensal & {
  categoriaId: string;
  categoria: string;
};

export type VisaoProjecao = 'projetada' | 'realizada';

export const FRASE_VISAO: Record<VisaoProjecao, string> = {
  projetada: 'O ano vai dar lucro? Entra o que compete a cada mês, mesmo que ainda não tenha começado.',
  realizada: 'O período que já começou deu lucro? Mês que ainda não começou fica de fora, pago ou não.',
};

export type ProjecaoAnual = {
  ano: number;
  receitas: LinhaCategoriaProjecao[];
  despesas: LinhaCategoriaProjecao[];
  totalReceitas: SerieMensal;
  totalDespesas: SerieMensal;
  saldo: SerieMensal;
  anosDisponiveis: number[];
  categoriasDisponiveis: { id: string; nome: string }[];
  contaConjunta: { membros: { id: string; nome: string }[] } | null;
  semMovimentacaoNoAno: boolean;
  semMovimentacaoNosFiltros: boolean;
};

export const MESES_PROJECAO = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
