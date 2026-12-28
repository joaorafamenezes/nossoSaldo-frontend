import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ExpenseDeleteModal } from './ExpenseDeleteModal';
import { getExpensesForCompetence } from '../../lib/utils';
import { normalizeGastoFromApi } from '../../stores/useAppStore';
import * as api from '../../services/api';
import { Gasto } from '../../types/financial';

vi.mock('../../services/api', async () => {
  const actual = await vi.importActual<typeof import('../../services/api')>('../../services/api');
  return {
    ...actual,
    getExpenseDeleteContext: vi.fn(),
  };
});

function makeRecurringExpense(overrides: Partial<Gasto> = {}): Gasto {
  return {
    id: overrides.id ?? 'gasto-mar',
    descricao: overrides.descricao ?? 'Conta de Luz',
    valor: overrides.valor ?? 200,
    tipo: overrides.tipo ?? 'despesa',
    status: overrides.status ?? 'pendente',
    origemLancamento: overrides.origemLancamento ?? 'recorrente',
    numeroParcelas: 1,
    naoCompartilhar: false,
    competencia: overrides.competencia ?? '2027-03-01',
    dataVencimento: overrides.dataVencimento ?? '2027-03-10',
    categoriaId: 'cat-1',
    responsavelId: 'user-ana',
    recorrenciaPaiId: overrides.recorrenciaPaiId ?? 'gasto-jan',
    targetCompetencia: overrides.targetCompetencia ?? '2027-03',
    cartaoCreditoId: overrides.cartaoCreditoId ?? null,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Exclusão de recorrência com escopo (CA-01 a CA-16)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('@NossoSaldo:token', 'fake-token');
  });

  it('CA-01 / CA-10 / BDD-01 / BDD-15: exibe detalhes, três opções sem pré-seleção e botão dinâmico', async () => {
    vi.mocked(api.getExpenseDeleteContext).mockResolvedValue({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: false,
      isCartaoCredito: false,
      mesesFuturosPagos: [],
    });

    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense()}
        targetCompetencia="2027-03"
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText('Conta de Luz')).toBeInTheDocument();
    expect(screen.getByText('03/2027')).toBeInTheDocument();
    expect(screen.getByText(/200,00/)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText(/Apenas este mês \(03\/2027\)/i)).not.toBeDisabled();
    });

    const optOne = screen.getByLabelText(/Apenas este mês \(03\/2027\)/i) as HTMLInputElement;
    const optFuture = screen.getByLabelText(/Deste mês em diante \(03\/2027\)/i) as HTMLInputElement;
    const optAllUnpaid = screen.getByLabelText(/Todas as vigências não pagas/i) as HTMLInputElement;

    expect(optOne.checked).toBe(false);
    expect(optFuture.checked).toBe(false);
    expect(optAllUnpaid.checked).toBe(false);

    const confirmBtn = screen.getByRole('button', { name: /Confirmar exclusão/i });
    expect(confirmBtn).toBeDisabled();

    fireEvent.click(optFuture);
    const updatedConfirmBtn = screen.getByRole('button', { name: /Excluir de 03\/2027 em diante/i });
    expect(updatedConfirmBtn).not.toBeDisabled();

    fireEvent.click(updatedConfirmBtn);
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'gasto-mar' }),
        expect.objectContaining({
          escopoExclusao: 'THIS_AND_FUTURE',
          targetCompetencia: '2027-03',
        })
      );
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('CA-10 / BDD-16: Cancelar, Fechar e clicar fora não executam exclusão', async () => {
    vi.mocked(api.getExpenseDeleteContext).mockResolvedValue({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: false,
      isCartaoCredito: false,
      mesesFuturosPagos: [],
    });

    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense()}
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Todas as vigências não pagas/i)).not.toBeDisabled();
    });

    fireEvent.click(screen.getByLabelText(/Todas as vigências não pagas/i));
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    fireEvent.click(screen.getByLabelText('Fechar'));
    fireEvent.click(screen.getByTestId('expense-delete-modal-backdrop'));

    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('CA-08 / BDD-11: bloqueia opções e exibe mensagem exata para mês pago (sem cartão e com cartão)', async () => {
    vi.mocked(api.getExpenseDeleteContext).mockResolvedValueOnce({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: true,
      isCartaoCredito: false,
      mesesFuturosPagos: [],
    });

    const { rerender } = render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense({ status: 'pago' })}
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText('Este mês já está pago. Reabra o pagamento deste mês para poder excluí-lo.')
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Apenas este mês/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /Confirmar exclusão/i })).toBeDisabled();

    vi.mocked(api.getExpenseDeleteContext).mockResolvedValueOnce({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: true,
      isCartaoCredito: true,
      mesesFuturosPagos: [],
    });

    rerender(
      <ExpenseDeleteModal
        expense={makeRecurringExpense({ id: 'gasto-cartao', status: 'pago', cartaoCreditoId: 'card-1' })}
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText('Este mês já está pago. Reabra o pagamento pela tela de faturas para poder excluí-lo.')
      ).toBeInTheDocument();
    });
  });

  it('CA-06 / CA-11 / BDD-08 / BDD-17 / BDD-24: pergunta sobre futuros pagos apenas em THIS_AND_FUTURE quando existirem', async () => {
    vi.mocked(api.getExpenseDeleteContext).mockResolvedValue({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: false,
      isCartaoCredito: false,
      mesesFuturosPagos: [
        { competencia: '2027-05', valor: 200, dataPagamento: '2027-05-10T00:00:00.000Z' },
      ],
    });

    const onConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense()}
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Apenas este mês/i)).not.toBeDisabled();
    });

    // Em THIS_ONLY não pergunta (BDD-24)
    fireEvent.click(screen.getByLabelText(/Apenas este mês/i));
    expect(screen.queryByText(/Preservar meses futuros pagos/i)).not.toBeInTheDocument();

    // Em THIS_AND_FUTURE pergunta e desabilita confirmar até escolher (BDD-08)
    fireEvent.click(screen.getByLabelText(/Deste mês em diante/i));
    expect(screen.getByText(/05\/2027/)).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: /Excluir de 03\/2027 em diante/i });
    expect(confirmBtn).toBeDisabled();

    fireEvent.click(screen.getByLabelText(/Excluir meses futuros pagos/i));
    expect(confirmBtn).not.toBeDisabled();

    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          escopoExclusao: 'THIS_AND_FUTURE',
          acaoMesesFuturosPagos: 'DELETE',
          mesesFuturosPagosConfirmados: ['2027-05'],
        })
      );
    });
  });

  it('CA-12 / BDD-18 / BDD-26: trata corrida de mês pago na confirmação sem fechar modal', async () => {
    vi.mocked(api.getExpenseDeleteContext).mockResolvedValue({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: false,
      isCartaoCredito: false,
      mesesFuturosPagos: [],
    });

    const raceErr = Object.assign(
      new Error('Este mês já está pago. Reabra o pagamento deste mês para poder excluí-lo.'),
      { code: 'MES_SELECIONADO_PAGO', details: { isCartaoCredito: false } }
    );
    const onConfirm = vi.fn().mockRejectedValueOnce(raceErr);
    const onClose = vi.fn();

    render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense()}
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Apenas este mês/i)).not.toBeDisabled();
    });

    fireEvent.click(screen.getByLabelText(/Apenas este mês/i));
    fireEvent.click(screen.getByRole('button', { name: /Excluir apenas 03\/2027/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Este mês já está pago. Reabra o pagamento deste mês para poder excluí-lo.')
      ).toBeInTheDocument();
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('CA-13 / BDD-20: cliques repetidos durante o envio geram apenas uma solicitação', async () => {
    vi.mocked(api.getExpenseDeleteContext).mockResolvedValue({
      isRecorrente: true,
      targetCompetencia: '2027-03',
      mesSelecionadoPago: false,
      isCartaoCredito: false,
      mesesFuturosPagos: [],
    });

    let resolveConfirm!: () => void;
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        })
    );

    render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense()}
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Apenas este mês/i)).not.toBeDisabled();
    });

    fireEvent.click(screen.getByLabelText(/Apenas este mês/i));
    const btn = screen.getByRole('button', { name: /Excluir apenas 03\/2027/i });
    fireEvent.click(btn);
    fireEvent.click(btn);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    resolveConfirm();
  });

  it('CA-16 / BDD-23: lançamento único mantém a confirmação atual', () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <ExpenseDeleteModal
        expense={makeRecurringExpense({ descricao: 'Mercado', origemLancamento: 'unico' })}
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText('Confirmar Exclusão')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sim, Excluir/i })).toBeInTheDocument();
    expect(screen.queryByText(/Todas as vigências não pagas/i)).not.toBeInTheDocument();
  });

  it('CA-02 / CA-06 / CA-09 / BDD-03 / BDD-08: getExpensesForCompetence respeita competenciasExcluidas, mantém pagos após dataFimRecorrencia e identifica targetCompetencia em período', () => {
    const raiz = makeRecurringExpense({
      id: 'gasto-jan',
      recorrenciaPaiId: 'gasto-jan',
      competencia: '2027-01-01',
      dataVencimento: '2027-01-10',
      dataInicioRecorrencia: '2027-01-01',
      dataFimRecorrencia: '2027-02-28',
      competenciasExcluidas: ['2027-03'],
    });
    const maiPagoPreservado = makeRecurringExpense({
      id: 'gasto-mai',
      recorrenciaPaiId: 'gasto-jan',
      competencia: '2027-05-01',
      dataVencimento: '2027-05-10',
      status: 'pago',
      dataPagamento: '2027-05-10',
      dataInicioRecorrencia: '2027-01-01',
      dataFimRecorrencia: '2027-02-28',
      competenciasExcluidas: ['2027-03'],
    });

    // Março excluído não aparece
    expect(getExpensesForCompetence([raiz, maiPagoPreservado], '2027-03')).toHaveLength(0);
    // Abril após dataFimRecorrencia sem registro físico não aparece
    expect(getExpensesForCompetence([raiz, maiPagoPreservado], '2027-04')).toHaveLength(0);
    // Maio pago preservado aparece mesmo após dataFimRecorrencia (CA-06 / CA-11)
    const maioList = getExpensesForCompetence([raiz, maiPagoPreservado], '2027-05');
    expect(maioList).toHaveLength(1);
    expect(maioList[0].id).toBe('gasto-mai');
    expect(maioList[0].targetCompetencia).toBe('2027-05');

    // Filtro de vários meses identifica targetCompetencia de cada mês (BDD-03)
    const serieContinua = makeRecurringExpense({
      id: 'gasto-cont',
      recorrenciaPaiId: 'gasto-cont',
      competencia: '2027-01-01',
      dataVencimento: '2027-01-10',
      dataInicioRecorrencia: '2027-01-01',
      dataFimRecorrencia: undefined,
    });
    const periodo = getExpensesForCompetence([serieContinua], '2027-02', '2027-02-01', '2027-04-30');
    expect(periodo.map((p) => p.targetCompetencia)).toEqual(['2027-02', '2027-03', '2027-04']);

    // normalizeGastoFromApi preserva competenciasExcluidas
    const normalized = normalizeGastoFromApi(
      {
        id: 'gasto-jan',
        descricao: 'Conta de Luz',
        valor: 200,
        tipo: 'despesa',
        status: 'pendente',
        origemLancamento: 'recorrente',
        competencia: '2027-01-01',
        dataVencimento: '2027-01-10',
        categoriaId: 'cat-1',
        responsavelId: 'user-ana',
        competenciasExcluidas: ['2027-03'],
      },
      [],
      []
    );
    expect(normalized.competenciasExcluidas).toEqual(['2027-03']);
  });
});
