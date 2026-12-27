import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ExpenseCategoryAccordion } from './ExpenseCategoryAccordion';
import { Gasto, LancamentoBase } from '../../types/financial';

let storeState: { selectedCompetencia: string } = { selectedCompetencia: '2026-09' };

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

vi.mock('../../stores/useAppStore', () => ({
  useAppStore: () => ({
    categories: [
      { id: 'cat-lazer', descricao: 'Lazer & Eletrônicos', iconName: 'Film', color: '#8b5cf6' },
      { id: 'cat-alimentacao', descricao: 'Alimentação', iconName: 'ShoppingCart', color: '#10b981' },
      { id: 'cat-moradia', descricao: 'Moradia', iconName: 'Home', color: '#f59e0b' },
    ],
    cards: [],
    expenses: [],
    jointInfo: null,
    selectedCompetencia: storeState.selectedCompetencia,
    toggleExpenseStatus: vi.fn(),
    toggleInstallmentStatus: vi.fn(),
    openEditExpense: vi.fn(),
    deleteExpense: vi.fn(),
  }),
}));

type ParcelaInput = Partial<LancamentoBase> & { numeroParcela: number; dataVencimentoParcela: string; status: LancamentoBase['status'] };

function parcela(gastoId: string, input: ParcelaInput): LancamentoBase {
  return {
    id: `${gastoId}-p${input.numeroParcela}`,
    gastoId,
    descricao: `Parcela ${input.numeroParcela}`,
    valorParcela: 500,
    competencia: `${input.dataVencimentoParcela.substring(0, 7)}-01`,
    ...input,
  };
}

function gasto(overrides: Partial<Gasto> & { id: string; descricao: string }): Gasto {
  return {
    tipo: 'despesa',
    status: 'pendente',
    origemLancamento: 'parcelado',
    numeroParcelas: overrides.lancamentosBase?.length ?? 1,
    naoCompartilhar: false,
    valor: 1500,
    competencia: '2026-09-01',
    dataVencimento: '2026-09-10',
    categoriaId: 'cat-lazer',
    responsavelId: 'usr-1',
    responsavelNome: 'João Ricardo',
    createdAt: '2026-09-01T08:00:00Z',
    updatedAt: '2026-09-01T08:00:00Z',
    ...overrides,
  };
}

/** Textos dos rótulos da linha de metadados do pai, na ordem em que aparecem. */
function metadataLabels(descricao: string): string[] {
  const title = screen.getByText(descricao);
  const card = title.closest('h4')!.parentElement!.parentElement!;
  const criado = within(card).getByText(/^Criado em:|^Vencimento:/);
  const row = criado.closest('span.inline-flex')!.parentElement!;
  return Array.from(row.children).map((el) => (el.textContent || '').trim());
}

function labelsPagamento(descricao: string): string[] {
  return metadataLabels(descricao).filter((t) => t.startsWith('Data de pagamento:'));
}

function indexOfCriadoEm(descricao: string): number {
  return metadataLabels(descricao).findIndex((t) => t.startsWith('Criado em:'));
}

const smartTv = (parcelas: LancamentoBase[], extra: Partial<Gasto> = {}) =>
  gasto({ id: 'gst-tv', descricao: 'Smart TV OLED 55"', lancamentosBase: parcelas, numeroParcelas: parcelas.length, ...extra });

const tvParcelas = () => [
  parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pago', dataPagamentoParcela: '2026-09-08' }),
  parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-10', status: 'pendente' }),
  parcela('gst-tv', { numeroParcela: 3, dataVencimentoParcela: '2026-11-10', status: 'pendente' }),
];

describe('Data de pagamento da parcela no lançamento pai (visualização por Categorias)', () => {
  beforeEach(() => {
    storeState = { selectedCompetencia: '2026-09' };
  });

  it('BDD-01: parcela do mês selecionado paga exibe "Data de pagamento" logo após "Criado em", com o visual do registro único', () => {
    render(<ExpenseCategoryAccordion expenses={[smartTv(tvParcelas())]} />);

    expect(screen.getByText('Criado em: 01/09/2026')).toBeInTheDocument();
    const labels = metadataLabels('Smart TV OLED 55"');
    const idx = indexOfCriadoEm('Smart TV OLED 55"');
    expect(labels[idx + 1]).toBe('Data de pagamento: 08/09/2026');

    const novo = screen.getByText('Data de pagamento: 08/09/2026').closest('span.inline-flex')!;
    expect(novo.className).toContain('border-emerald-500/20');
    expect(novo.className).toContain('bg-emerald-50');
    expect(novo.className).toContain('text-emerald-600');
    expect(novo.querySelector('svg.lucide-circle-check, svg')).not.toBeNull();

    // A parcela filha continua exibindo "Pago em:"
    fireEvent.click(screen.getByText(/3x parcelas/i));
    expect(screen.getByText('Pago em: 08/09/2026')).toBeInTheDocument();
  });

  it('BDD-01 (visual): o novo rótulo usa exatamente as mesmas classes e ícone do rótulo de um registro único', () => {
    const unico = gasto({
      id: 'gst-unico',
      descricao: 'Supermercado Mensal',
      origemLancamento: 'unico',
      status: 'pago',
      dataPagamento: '2026-09-05',
    });
    render(<ExpenseCategoryAccordion expenses={[smartTv(tvParcelas()), unico]} />);
    const novo = screen.getByText('Data de pagamento: 08/09/2026').closest('span.inline-flex')!;
    const existente = screen.getByText('Data de pagamento: 05/09/2026').closest('span.inline-flex')!;
    expect(novo.className).toBe(existente.className);
    expect(novo.querySelector('svg')!.getAttribute('class')).toBe(existente.querySelector('svg')!.getAttribute('class'));
  });

  it('BDD-02: parcela do mês selecionado pendente ou atrasada não gera rótulo no pai', () => {
    const pendente = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pendente' }),
      parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-10', status: 'pago', dataPagamentoParcela: '2026-10-09' }),
    ]);
    const { unmount } = render(<ExpenseCategoryAccordion expenses={[pendente]} />);
    expect(screen.getByText(/^Criado em:/)).toBeInTheDocument();
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);
    unmount();

    const atrasada = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'atrasado' }),
    ]);
    render(<ExpenseCategoryAccordion expenses={[atrasada]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);
  });

  it('BDD-03: parcela paga sem data de pagamento registrada não gera rótulo no pai', () => {
    const semData = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pago' }),
    ]);
    render(<ExpenseCategoryAccordion expenses={[semData]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);
  });

  it('BDD-04: ao trocar o mês selecionado, o pai deixa de exibir a data da parcela do mês anterior quando a nova não está paga', () => {
    const exp = smartTv(tvParcelas());
    const { rerender } = render(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual(['Data de pagamento: 08/09/2026']);

    storeState.selectedCompetencia = '2026-10';
    rerender(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);
  });

  it('BDD-05: após pagar a parcela do mês, o pai passa a exibir o novo rótulo sem recarregar', () => {
    const antes = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pendente' }),
      parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-10', status: 'pendente' }),
    ]);
    const { rerender } = render(<ExpenseCategoryAccordion expenses={[antes]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);

    fireEvent.click(screen.getAllByRole('button', { name: /Pagar/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Sim, Confirmar Pagamento/i }));

    const depois = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pago', dataPagamentoParcela: '2026-12-26' }),
      parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-10', status: 'pendente' }),
    ]);
    rerender(<ExpenseCategoryAccordion expenses={[depois]} />);
    const labels = metadataLabels('Smart TV OLED 55"');
    expect(labels[indexOfCriadoEm('Smart TV OLED 55"') + 1]).toBe('Data de pagamento: 26/12/2026');
  });

  it('BDD-06: após reabrir a parcela do mês, o novo rótulo deixa de ser exibido sem recarregar', () => {
    const exp = smartTv(tvParcelas());
    const { rerender } = render(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual(['Data de pagamento: 08/09/2026']);

    const reaberto = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pendente' }),
      parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-10', status: 'pendente' }),
      parcela('gst-tv', { numeroParcela: 3, dataVencimentoParcela: '2026-11-10', status: 'pendente' }),
    ]);
    rerender(<ExpenseCategoryAccordion expenses={[reaberto]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);
  });

  it('BDD-07: parcela paga em mês diferente da competência exibe a data real de pagamento', () => {
    const exp = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', competencia: '2026-09-01', status: 'pago', dataPagamentoParcela: '2026-08-28' }),
    ]);
    render(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual(['Data de pagamento: 28/08/2026']);
  });

  const todasPagas = () => [
    parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pago', dataPagamentoParcela: '2026-09-08' }),
    parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-10', status: 'pago', dataPagamentoParcela: '2026-10-09' }),
    parcela('gst-tv', { numeroParcela: 3, dataVencimentoParcela: '2026-11-10', status: 'pago', dataPagamentoParcela: '2026-11-10' }),
  ];

  it('BDD-08: novo rótulo da parcela vem logo após "Criado em" e antes do rótulo existente do pai', () => {
    storeState.selectedCompetencia = '2026-10';
    const exp = smartTv(todasPagas(), { status: 'pago', dataPagamento: '2026-11-10' });
    render(<ExpenseCategoryAccordion expenses={[exp]} />);
    const labels = metadataLabels('Smart TV OLED 55"');
    const idx = indexOfCriadoEm('Smart TV OLED 55"');
    expect(labels.slice(idx + 1, idx + 3)).toEqual(['Data de pagamento: 09/10/2026', 'Data de pagamento: 10/11/2026']);
  });

  it('BDD-09: lançamentos únicos e recorrentes/fixos mantêm a exibição atual', () => {
    const unico = gasto({
      id: 'gst-unico',
      descricao: 'Supermercado Mensal',
      origemLancamento: 'unico',
      status: 'pago',
      dataPagamento: '2026-09-05',
    });
    const recorrente = gasto({
      id: 'gst-rec',
      descricao: 'Internet Fibra 600MB',
      origemLancamento: 'recorrente',
      competencia: '2026-08-01',
      lancamentosBase: [
        parcela('gst-rec', { numeroParcela: 1, dataVencimentoParcela: '2026-09-15', competencia: '2026-09-01', status: 'pago', dataPagamentoParcela: '2026-09-14' }),
      ],
    });
    render(<ExpenseCategoryAccordion expenses={[unico, recorrente]} />);
    expect(screen.getAllByText('Data de pagamento: 05/09/2026')).toHaveLength(1);
    expect(screen.queryByText('Data de pagamento: 14/09/2026')).not.toBeInTheDocument();
  });

  it('BDD-10: pai exibido em mês sem parcela do parcelamento não recebe novo rótulo', () => {
    storeState.selectedCompetencia = '2027-01';
    const exp = smartTv(todasPagas());
    render(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual([]);
  });

  it('BDD-11: com filtro de quinzena, só a parcela com vencimento dentro do intervalo gera rótulo', () => {
    const primeira = gasto({
      id: 'gst-q1',
      descricao: 'Parcelado Quinzena Um',
      lancamentosBase: [parcela('gst-q1', { numeroParcela: 1, dataVencimentoParcela: '2026-09-10', status: 'pago', dataPagamentoParcela: '2026-09-08' })],
    });
    const segunda = gasto({
      id: 'gst-q2',
      descricao: 'Parcelado Quinzena Dois',
      lancamentosBase: [parcela('gst-q2', { numeroParcela: 1, dataVencimentoParcela: '2026-09-20', status: 'pago', dataPagamentoParcela: '2026-09-18' })],
    });
    render(<ExpenseCategoryAccordion expenses={[primeira, segunda]} startDate="2026-09-01" endDate="2026-09-14" />);
    expect(labelsPagamento('Parcelado Quinzena Um')).toEqual(['Data de pagamento: 08/09/2026']);
    expect(labelsPagamento('Parcelado Quinzena Dois')).toEqual([]);
  });

  it('BDD-12: período com várias parcelas pagas exibe um rótulo por parcela, na ordem das parcelas', () => {
    const exp = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-01', status: 'pago', dataPagamentoParcela: '2026-09-05' }),
      parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-10-01', status: 'pendente' }),
      parcela('gst-tv', { numeroParcela: 3, dataVencimentoParcela: '2026-11-01', status: 'pago', dataPagamentoParcela: '2026-09-05' }),
      parcela('gst-tv', { numeroParcela: 4, dataVencimentoParcela: '2026-12-01', status: 'pago', dataPagamentoParcela: '2026-11-20' }),
    ]);
    render(<ExpenseCategoryAccordion expenses={[exp]} startDate="2026-09-01" endDate="2026-11-01" />);
    const labels = metadataLabels('Smart TV OLED 55"');
    const idx = indexOfCriadoEm('Smart TV OLED 55"');
    expect(labels.slice(idx + 1)).toEqual(['Data de pagamento: 05/09/2026', 'Data de pagamento: 05/09/2026']);
    expect(screen.queryByText('Data de pagamento: 20/11/2026')).not.toBeInTheDocument();
  });

  it('BDD-13: rótulo existente e novo rótulo com a mesma data aparecem os dois', () => {
    storeState.selectedCompetencia = '2026-11';
    const exp = smartTv(todasPagas(), { status: 'pago', dataPagamento: '2026-11-10' });
    render(<ExpenseCategoryAccordion expenses={[exp]} />);
    const labels = metadataLabels('Smart TV OLED 55"');
    const idx = indexOfCriadoEm('Smart TV OLED 55"');
    expect(labels.slice(idx + 1, idx + 3)).toEqual(['Data de pagamento: 10/11/2026', 'Data de pagamento: 10/11/2026']);
    expect(labelsPagamento('Smart TV OLED 55"')).toHaveLength(2);
  });

  it('Sem filtro de datas, mais de uma parcela correspondente ao mês gera um rótulo para cada parcela paga', () => {
    const exp = smartTv([
      parcela('gst-tv', { numeroParcela: 1, dataVencimentoParcela: '2026-09-05', status: 'pago', dataPagamentoParcela: '2026-09-04' }),
      parcela('gst-tv', { numeroParcela: 2, dataVencimentoParcela: '2026-09-25', status: 'pago', dataPagamentoParcela: '2026-09-24' }),
      parcela('gst-tv', { numeroParcela: 3, dataVencimentoParcela: '2026-10-25', status: 'pago', dataPagamentoParcela: '2026-10-24' }),
    ]);
    render(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual(['Data de pagamento: 04/09/2026', 'Data de pagamento: 24/09/2026']);
  });

  it('Parcela identificada pela competência da fatura do cartão também gera o rótulo', () => {
    const exp = smartTv([
      parcela('gst-tv', {
        numeroParcela: 1,
        dataVencimentoParcela: '2026-10-05',
        competencia: '2026-10-01',
        faturaCartaoCompetencia: '2026-09-01',
        status: 'pago',
        dataPagamentoParcela: '2026-09-30',
      }),
    ]);
    render(<ExpenseCategoryAccordion expenses={[exp]} />);
    expect(labelsPagamento('Smart TV OLED 55"')).toEqual(['Data de pagamento: 30/09/2026']);
  });
});
