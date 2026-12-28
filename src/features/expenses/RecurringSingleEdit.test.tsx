import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as React from 'react';
import { ExpenseDrawerForm } from './ExpenseDrawerForm';
import { useAppStore, normalizeGastoFromApi } from '../../stores/useAppStore';
import { getExpensesForCompetence } from '../../lib/utils';
import { Gasto, Categoria } from '../../types/financial';
import { toast } from 'sonner';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe('Edição de registro único em lançamentos recorrentes (CA-01 a CA-15 / BDD-01 a BDD-14)', () => {
  const mockCategory: Categoria = {
    id: 'cat-luz',
    descricao: 'Contas da Casa',
    iconName: 'Zap',
  };

  const makeRaizPaga = (): Gasto => ({
    id: 'gst-raiz-jan',
    descricao: 'Conta de Luz',
    tipo: 'despesa',
    status: 'pago',
    origemLancamento: 'recorrente',
    numeroParcelas: 1,
    naoCompartilhar: false,
    valor: 200,
    competencia: '2027-01-01',
    dataVencimento: '2027-01-10',
    dataPagamento: '2027-01-10',
    observacao: 'Conta mensal',
    categoriaId: 'cat-luz',
    responsavelId: 'usr-1',
    recorrenciaPaiId: 'gst-raiz-jan',
    dataInicioRecorrencia: '2027-01-10',
    dataFimRecorrencia: '2027-12-10',
    createdAt: '2027-01-01T10:00:00.000Z',
    updatedAt: '2027-01-01T10:00:00.000Z',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('BDD-01 / CA-01, CA-02, CA-03: ao abrir edição de mês futuro não pago, mostra valor, vencimento de março e status Pendente (não herda Já Pago da raiz)', () => {
    const raiz = makeRaizPaga();
    useAppStore.setState({
      isExpenseDrawerOpen: true,
      editingExpense: raiz,
      editingInstallment: null,
      selectedCompetencia: '2027-03',
      categories: [mockCategory],
      cards: [],
      expenses: [raiz],
      updateExpense: vi.fn(),
      closeExpenseDrawer: vi.fn(),
    });

    render(<ExpenseDrawerForm />);

    expect(screen.getByDisplayValue('Conta de Luz')).toBeInTheDocument();
    expect(screen.getByDisplayValue('200')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2027-03-10')).toBeInTheDocument();

    const pendenteBtn = screen.getByRole('button', { name: /Pendente/i });
    const pagoBtn = screen.getByRole('button', { name: /Já Pago/i });
    expect(pendenteBtn.className).toContain('bg-amber-500/20');
    expect(pagoBtn.className).not.toContain('bg-emerald-500/20');
  });

  it('BDD-02 / CA-01, CA-02, CA-03: ao abrir edição no mês de origem pago (Janeiro/2027), mostra 10/01/2027 e status Já Pago', () => {
    const raiz = makeRaizPaga();
    useAppStore.setState({
      isExpenseDrawerOpen: true,
      editingExpense: raiz,
      editingInstallment: null,
      selectedCompetencia: '2027-01',
      categories: [mockCategory],
      cards: [],
      expenses: [raiz],
      updateExpense: vi.fn(),
      closeExpenseDrawer: vi.fn(),
    });

    render(<ExpenseDrawerForm />);

    expect(screen.getByDisplayValue('2027-01-10')).toBeInTheDocument();
    const pagoBtn = screen.getByRole('button', { name: /Já Pago/i });
    expect(pagoBtn.className).toContain('bg-emerald-500/20');
  });

  it('BDD-14 / CA-03: receita recorrente recebida em janeiro abre como Pendente em mês futuro', () => {
    const salarioRaiz: Gasto = {
      ...makeRaizPaga(),
      id: 'gst-salario-jan',
      descricao: 'Salário',
      tipo: 'receita',
      valor: 3000,
      status: 'pago',
      recorrenciaPaiId: 'gst-salario-jan',
    };

    useAppStore.setState({
      isExpenseDrawerOpen: true,
      editingExpense: salarioRaiz,
      editingInstallment: null,
      selectedCompetencia: '2027-03',
      categories: [mockCategory],
      cards: [],
      expenses: [salarioRaiz],
      updateExpense: vi.fn(),
      closeExpenseDrawer: vi.fn(),
    });

    render(<ExpenseDrawerForm />);

    expect(screen.getByDisplayValue('2027-03-10')).toBeInTheDocument();
    const pendenteBtn = screen.getByRole('button', { name: /Pendente/i });
    const recebidoBtn = screen.getByRole('button', { name: /Já Recebido/i });
    expect(pendenteBtn.className).toContain('bg-amber-500/20');
    expect(recebidoBtn.className).not.toContain('bg-emerald-500/20');
  });

  it('BDD-03, BDD-04 / CA-04, CA-05, CA-09: alterar apenas o valor em Março e confirmar THIS_ONLY envia competência de março sem status/dataPagamento herdados', async () => {
    const raiz = makeRaizPaga();
    const mockUpdateExpense = vi.fn().mockResolvedValue(undefined);
    const mockClose = vi.fn();

    useAppStore.setState({
      isExpenseDrawerOpen: true,
      editingExpense: raiz,
      editingInstallment: null,
      selectedCompetencia: '2027-03',
      categories: [mockCategory],
      cards: [],
      expenses: [raiz],
      updateExpense: mockUpdateExpense,
      closeExpenseDrawer: mockClose,
    });

    render(<ExpenseDrawerForm />);

    const valorInput = screen.getByDisplayValue('200');
    fireEvent.change(valorInput, { target: { value: '150' } });

    const saveBtn = screen.getByRole('button', { name: /Salvar Alterações/i });
    fireEvent.click(saveBtn);

    // Modal de escopo com as 3 opções
    expect(await screen.findByText(/Apenas este lançamento/i)).toBeInTheDocument();
    expect(screen.getByText(/Deste mês em diante/i)).toBeInTheDocument();
    expect(screen.getByText(/Em todas as ocorrências da série/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Confirmar e Salvar/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockUpdateExpense).toHaveBeenCalledTimes(1);
    });

    const [calledId, calledPayload] = mockUpdateExpense.mock.calls[0];
    expect(calledId).toBe('gst-raiz-jan');
    expect(calledPayload.valor).toBe(150);
    expect(calledPayload.escopoEdicao).toBe('THIS_ONLY');
    expect(calledPayload.targetCompetencia).toBe('2027-03');
    expect(calledPayload.competencia).toBe('2027-03-01');
    expect(calledPayload.dataVencimento).toBe('2027-03-10');
    expect(calledPayload.status).toBeUndefined();
    expect(calledPayload.dataPagamento).toBeUndefined();
    expect(calledPayload.dataInicioRecorrencia).toBeUndefined();
  });

  it('BDD-12 / CA-13: cancelar o modal de escopo não salva nenhuma alteração', async () => {
    const raiz = makeRaizPaga();
    const mockUpdateExpense = vi.fn();

    useAppStore.setState({
      isExpenseDrawerOpen: true,
      editingExpense: raiz,
      editingInstallment: null,
      selectedCompetencia: '2027-03',
      categories: [mockCategory],
      cards: [],
      expenses: [raiz],
      updateExpense: mockUpdateExpense,
      closeExpenseDrawer: vi.fn(),
    });

    render(<ExpenseDrawerForm />);

    fireEvent.change(screen.getByDisplayValue('200'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    const cancelButtons = await screen.findAllByRole('button', { name: /Cancelar/i });
    fireEvent.click(cancelButtons[cancelButtons.length - 1]);

    expect(mockUpdateExpense).not.toHaveBeenCalled();
  });

  it('BDD-13 / CA-14: falha ao salvar informa erro e não fecha o drawer', async () => {
    const raiz = makeRaizPaga();
    const mockUpdateExpense = vi.fn().mockRejectedValue(new Error('Falha de rede'));
    const mockClose = vi.fn();

    useAppStore.setState({
      isExpenseDrawerOpen: true,
      editingExpense: raiz,
      editingInstallment: null,
      selectedCompetencia: '2027-03',
      categories: [mockCategory],
      cards: [],
      expenses: [raiz],
      updateExpense: mockUpdateExpense,
      closeExpenseDrawer: mockClose,
    });

    render(<ExpenseDrawerForm />);

    fireEvent.change(screen.getByDisplayValue('200'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Confirmar e Salvar/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Falha de rede');
    });
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('BDD-04 / CA-05, CA-12: getExpensesForCompetence projeta Abril a partir da raiz (200) e não da exceção pontual de Março (150)', () => {
    const raiz = makeRaizPaga();
    const marcoExcecao: Gasto = {
      ...raiz,
      id: 'gst-mar-excecao',
      valor: 150,
      status: 'pendente',
      competencia: '2027-03-01',
      dataVencimento: '2027-03-10',
      dataPagamento: undefined,
      recorrenciaPaiId: 'gst-raiz-jan',
    };

    const marcoList = getExpensesForCompetence([raiz, marcoExcecao], '2027-03');
    expect(marcoList).toHaveLength(1);
    expect(marcoList[0].valor).toBe(150);

    const abrilList = getExpensesForCompetence([raiz, marcoExcecao], '2027-04');
    expect(abrilList).toHaveLength(1);
    expect(abrilList[0].valor).toBe(200);
  });

  it('CA-11, CA-12: getExpensesForCompetence agrupa ocorrência física e virtual pelo recorrenciaId sem duplicar', () => {
    const fisico: Gasto = {
      ...makeRaizPaga(),
      id: 'gst-fisico-jan',
      recorrenciaPaiId: undefined,
      recorrenciaId: 'rec-uuid-1',
      competencia: '2027-01-01',
      dataVencimento: '2027-01-10',
    };
    const virtualMar: Gasto = {
      ...makeRaizPaga(),
      id: 'virtual-rec-uuid-1-2027-03',
      status: 'pendente',
      recorrenciaPaiId: 'rec-uuid-1',
      recorrenciaId: 'rec-uuid-1',
      isVirtual: true,
      competencia: '2027-03-01',
      dataVencimento: '2027-03-10',
      dataPagamento: undefined,
    };

    const marcoList = getExpensesForCompetence([fisico, virtualMar], '2027-03');
    expect(marcoList).toHaveLength(1);
    expect(marcoList[0].id).toBe('virtual-rec-uuid-1-2027-03');
  });
  it('CA-10, CA-11: normalizeGastoFromApi preserva recorrenciaPaiId, recorrenciaId, dataInicioRecorrencia, dataFimRecorrencia e isVirtual', () => {
    const normalized = normalizeGastoFromApi(
      {
        id: 'virtual-rec-1-2027-03',
        descricao: 'Conta de Luz',
        valor: '200.00',
        tipo: 'despesa',
        status: 'pendente',
        origemLancamento: 'recorrente',
        competencia: '2027-03-01T00:00:00.000Z',
        dataVencimento: '2027-03-10T12:00:00.000Z',
        categoriaId: 'cat-luz',
        responsavelId: 'usr-1',
        recorrenciaPaiId: 'gst-raiz-jan',
        recorrenciaId: 'rec-1',
        dataInicioRecorrencia: '2027-01-10T00:00:00.000Z',
        dataFimRecorrencia: '2027-12-10T00:00:00.000Z',
        isVirtual: true,
      },
      [mockCategory],
      []
    );

    expect(normalized.recorrenciaPaiId).toBe('gst-raiz-jan');
    expect(normalized.recorrenciaId).toBe('rec-1');
    expect(normalized.dataInicioRecorrencia).toBe('2027-01-10');
    expect(normalized.dataFimRecorrencia).toBe('2027-12-10');
    expect(normalized.isVirtual).toBe(true);
  });
});
