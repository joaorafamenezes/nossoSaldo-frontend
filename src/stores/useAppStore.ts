import { create } from 'zustand';
import { DeleteExpenseOptions, Gasto, Categoria, ResumoFinanceiro, StatusGasto, TipoGasto, LancamentoBase } from '../types/financial';
import { CartaoCredito, FaturaCartao } from '../types/cards';
import { SupermarketItem } from '../types/supermarket';
import { AiInsight, AiMessage, AiExpenseDraft, IaConfiguracao } from '../types/ai';
import { Usuario, ContaConjuntaInfo } from '../types/user';
import {
  INITIAL_USER,
  INITIAL_CATEGORIES,
  INITIAL_CARDS,
  INITIAL_INVOICES,
  INITIAL_EXPENSES,
  INITIAL_GROCERY_ITEMS,
  INITIAL_AI_INSIGHTS,
  INITIAL_AI_MESSAGES,
  INITIAL_JOINT_INFO,
} from '../data/initialMockData';
import {
  getEffectiveExpenseValue,
  getEffectiveExpenseDueDate,
  getEffectiveExpenseStatus,
  getCompetenciaDisplay,
  getExpensesForCompetence,
  calculateCardAvailableLimit,
  getCategoryBudgetStatus,
  getCategoryBudgetAlerts,
  formatCurrency,
} from '../lib/utils';
import * as api from '../services/api';

export type NavigationTab = 'dashboard' | 'expenses' | 'cards' | 'supermarket' | 'categories' | 'ai' | 'joint' | 'reports';

interface AppState {
  // Navigation & Viewport State
  activeTab: NavigationTab;
  setActiveTab: (tab: NavigationTab) => void;
  selectedCompetencia: string; // YYYY-MM
  setSelectedCompetencia: (comp: string) => void;
  dateFilterMode: 'month' | 'custom';
  customStartDate: string;
  customEndDate: string;
  setDateFilterMode: (mode: 'month' | 'custom') => void;
  setCustomDateRange: (start: string, end: string) => void;
  clearCustomDateRange: () => void;
  isCommandMenuOpen: boolean;
  setCommandMenuOpen: (open: boolean) => void;
  isAiDrawerOpen: boolean;
  setAiDrawerOpen: (open: boolean) => void;
  isPrivacyMode: boolean;
  togglePrivacyMode: () => void;

  // Modals & Drawers
  isExpenseDrawerOpen: boolean;
  editingExpense: Gasto | null;
  editingInstallment?: LancamentoBase | null;
  newExpenseDefaults?: { categoriaId?: string; cartaoCreditoId?: string; tipo?: TipoGasto } | null;
  openNewExpense: (defaults?: { categoriaId?: string; cartaoCreditoId?: string; tipo?: TipoGasto }) => void;
  openEditExpense: (expense: Gasto, installment?: LancamentoBase | null) => void;
  closeExpenseDrawer: () => void;

  // Grocery State
  isShoppingFocusMode: boolean;
  setShoppingFocusMode: (active: boolean) => void;

  // Domain Entities
  user: Usuario;
  categories: Categoria[];
  cards: CartaoCredito[];
  invoices: FaturaCartao[];
  expenses: Gasto[];
  groceryItems: SupermarketItem[];
  aiInsights: AiInsight[];
  aiMessages: AiMessage[];
  pendingAiActionIds: string[];
  isAiResponding: boolean;
  iaConfig: IaConfiguracao;
  jointInfo: ContaConjuntaInfo;

  // API Sync
  isLoadingData: boolean;
  loadApiData: (token: string) => Promise<void>;

  // Computed / Summaries
  getResumoCompetencia: () => ResumoFinanceiro;

  // Actions: Expenses
  addExpense: (expense: Omit<Gasto, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addInstallmentSeries: (baseExpense: Omit<Gasto, 'id' | 'createdAt' | 'updatedAt'>, totalParcelas: number, valorPorParcela: number) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Gasto>) => Promise<void>;
  deleteExpense: (id: string, options?: DeleteExpenseOptions) => Promise<void>;
  toggleExpenseStatus: (id: string, targetCompetencia?: string) => Promise<void>;
  toggleInstallmentStatus: (gastoId: string, installmentId: string) => Promise<void>;
  batchToggleStatus: (ids: string[], targetStatus: StatusGasto) => Promise<void>;
  batchDeleteExpenses: (ids: string[]) => Promise<void>;

  // Actions: Cards & Invoices
  payInvoice: (invoiceId: string) => Promise<void>;
  reopenInvoice: (invoiceId: string) => Promise<void>;
  addCard: (card: Omit<CartaoCredito, 'id'>) => Promise<void>;
  updateCard: (id: string, updates: Partial<CartaoCredito>) => Promise<void>;
  deleteCard: (id: string) => Promise<void>;

  // Actions: Categories
  addCategory: (category: Omit<Categoria, 'id'>) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Categoria>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  // Actions: Grocery List (Local Storage Persistence)
  addGroceryItem: (item: Omit<SupermarketItem, 'id'>) => void;
  addMultipleGroceryItems: (items: Omit<SupermarketItem, 'id'>[]) => void;
  toggleGroceryItemCart: (id: string) => void;
  updateGroceryItem: (id: string, updates: Partial<SupermarketItem>) => void;
  deleteGroceryItem: (id: string) => void;
  clearPurchasedGroceries: () => void;
  convertGroceryListToExpense: (cardId?: string) => Promise<void>;

  // Actions: AI Copilot
  sendAiUserMessage: (content: string) => Promise<void>;
  confirmAiAction: (previaId: string) => Promise<void>;
  cancelAiAction: (previaId: string) => Promise<void>;
  clearAiConversation: () => Promise<void>;
  applyAiExpenseDraft: (draft: AiExpenseDraft) => Promise<void>;
  updateIaConfig: (config: Partial<IaConfiguracao>) => void;

  // Session & Store Reset
  resetStore: () => void;
}

const GROCERY_STORAGE_KEY = '@NossoSaldo:groceries';

export function normalizeGastoFromApi(gasto: any, categories: Categoria[], cards: CartaoCredito[]): Gasto {
  const compRaw = gasto.competencia || gasto.dataVencimento || new Date().toISOString();
  const compStr = typeof compRaw === 'string'
    ? (compRaw.includes('T') ? compRaw.split('T')[0].substring(0, 7) + '-01' : compRaw.substring(0, 7) + '-01')
    : new Date(compRaw).toISOString().substring(0, 7) + '-01';

  const dueRaw = gasto.dataVencimento || gasto.competencia || new Date().toISOString();
  const dueStr = typeof dueRaw === 'string'
    ? (dueRaw.includes('T') ? dueRaw.split('T')[0] : dueRaw.substring(0, 10))
    : new Date(dueRaw).toISOString().substring(0, 10);

  const payStr = gasto.dataPagamento
    ? (typeof gasto.dataPagamento === 'string'
        ? (gasto.dataPagamento.includes('T') ? gasto.dataPagamento.split('T')[0] : gasto.dataPagamento.substring(0, 10))
        : new Date(gasto.dataPagamento).toISOString().substring(0, 10))
    : undefined;

  const card = cards.find((c) => c.id === gasto.cartaoCreditoId);
  const cat = categories.find((c) => c.id === gasto.categoriaId);

  const normalizedLancamentos = Array.isArray(gasto.lancamentosBase)
    ? gasto.lancamentosBase.map((lb: any) => ({
        id: lb.id,
        gastoId: lb.gastoId || gasto.id,
        descricao: lb.descricao,
        valorParcela: Number(lb.valorParcela),
        numeroParcela: Number(lb.numeroParcela),
        dataVencimentoParcela: lb.dataVencimentoParcela
          ? (typeof lb.dataVencimentoParcela === 'string'
              ? lb.dataVencimentoParcela.split('T')[0]
              : new Date(lb.dataVencimentoParcela).toISOString().split('T')[0])
          : '',
        dataPagamentoParcela: lb.dataPagamentoParcela
          ? (typeof lb.dataPagamentoParcela === 'string'
              ? lb.dataPagamentoParcela.split('T')[0]
              : new Date(lb.dataPagamentoParcela).toISOString().split('T')[0])
          : undefined,
        status: (lb.status || 'pendente') as StatusGasto,
        competencia: lb.competencia
          ? (typeof lb.competencia === 'string'
              ? lb.competencia.split('T')[0]
              : new Date(lb.competencia).toISOString().split('T')[0])
          : '',
        observacao: lb.observacao || '',
        faturaCartaoId: lb.faturaCartaoId || undefined,
        faturaCartaoCompetencia: lb.faturaCartaoCompetencia || lb.faturaCartao?.competencia,
        faturaCartaoStatus: lb.faturaCartaoStatus || lb.faturaCartao?.status,
      }))
    : undefined;

  return {
    id: gasto.id,
    descricao: gasto.descricao,
    valor: Number(gasto.valor),
    tipo: gasto.tipo === 'receita' ? 'receita' : 'despesa',
    status: (gasto.status || 'pendente') as StatusGasto,
    origemLancamento: gasto.origemLancamento || 'unico',
    numeroParcelas: gasto.numeroParcelas || 1,
    parcelaAtual: gasto.parcelaAtual || gasto.numeroParcela,
    naoCompartilhar: !!gasto.naoCompartilhar,
    competencia: compStr,
    dataVencimento: dueStr,
    dataPagamento: payStr,
    observacao: gasto.observacao || '',
    categoriaId: gasto.categoriaId || cat?.id || 'outros',
    categoriaNome: gasto.categoriaDescricao || gasto.categoria?.descricao || cat?.descricao || 'Outros & Imprevistos',
    responsavelId: gasto.responsavelId,
    responsavelNome: gasto.responsavelNome || gasto.responsavel?.nome,
    cartaoCreditoId: gasto.cartaoCreditoId || undefined,
    cartaoNome: gasto.cartaoCreditoDescricao || gasto.cartaoCredito?.descricao || card?.descricao,
    faturaCartaoId: gasto.faturaCartaoId || undefined,
    recorrenciaPaiId: gasto.recorrenciaPaiId || undefined,
    recorrenciaId: gasto.recorrenciaId || undefined,
    dataInicioRecorrencia: gasto.dataInicioRecorrencia
      ? (typeof gasto.dataInicioRecorrencia === 'string'
          ? (gasto.dataInicioRecorrencia.includes('T') ? gasto.dataInicioRecorrencia.split('T')[0] : gasto.dataInicioRecorrencia.substring(0, 10))
          : new Date(gasto.dataInicioRecorrencia).toISOString().substring(0, 10))
      : undefined,
    competenciasExcluidas: Array.isArray(gasto.competenciasExcluidas) ? gasto.competenciasExcluidas : undefined,
    dataFimRecorrencia: gasto.dataFimRecorrencia
      ? (typeof gasto.dataFimRecorrencia === 'string'
          ? (gasto.dataFimRecorrencia.includes('T') ? gasto.dataFimRecorrencia.split('T')[0] : gasto.dataFimRecorrencia.substring(0, 10))
          : new Date(gasto.dataFimRecorrencia).toISOString().substring(0, 10))
      : undefined,
    isVirtual: Boolean(gasto.isVirtual),
    lancamentosBase: normalizedLancamentos,
    createdAt: gasto.createdAt ? new Date(gasto.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: gasto.updatedAt ? new Date(gasto.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function normalizeCardFromApi(c: any): CartaoCredito {
  const limiteTotal = parseFloat(c.valorLimite || c.limiteTotal || 0) || 0;
  const faturaAtual = parseFloat(c.faturaAtual || 0) || 0;
  const limiteDisponivel = typeof c.limiteDisponivel === 'number' && !isNaN(c.limiteDisponivel)
    ? c.limiteDisponivel
    : Math.max(0, limiteTotal - faturaAtual);

  const descLower = (c.descricao || '').toLowerCase();
  let defaultGrad = 'from-zinc-900 via-slate-900 to-black';
  if (descLower.includes('nubank')) defaultGrad = 'from-purple-900 via-indigo-950 to-purple-950';
  else if (descLower.includes('inter')) defaultGrad = 'from-amber-950 via-yellow-950 to-zinc-950';
  else if (descLower.includes('itau') || descLower.includes('itaú')) defaultGrad = 'from-blue-900 via-indigo-950 to-slate-950';
  else if (descLower.includes('bradesco') || descLower.includes('bradescard')) defaultGrad = 'from-rose-900 via-pink-950 to-zinc-950';
  else if (descLower.includes('emerald') || descLower.includes('verde') || descLower.includes('sicredi')) defaultGrad = 'from-emerald-900 via-teal-950 to-zinc-950';

  const chosenGrad = c.corGradiente || c.cor || defaultGrad;

  return {
    id: c.id,
    descricao: c.descricao || 'Cartão de Crédito',
    ultimosDigitos: c.ultimosDigitos || (c.id && c.id.length >= 4 ? c.id.slice(-4) : '8842'),
    bandeira: c.bandeira || (descLower.includes('visa') ? 'visa' : descLower.includes('elo') ? 'elo' : 'mastercard'),
    valorLimite: limiteTotal,
    limiteDisponivel: limiteDisponivel,
    faturaAtual: faturaAtual,
    diaFechamento: Number(c.diaFechamento) || 10,
    diaVencimento: Number(c.diaVencimento) || 17,
    corGradiente: chosenGrad,
    cor: chosenGrad,
    observacoes: c.observacoes,
    usuarioId: c.usuarioId,
    usuarioNome: c.usuario?.nome || c.usuarioNome || undefined,
    usuarioEmail: c.usuario?.email || c.usuarioEmail || undefined,
  };
}

const getCurrentCompetencia = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const useAppStore = create<AppState>((set, get) => ({
  activeTab: 'dashboard',
  setActiveTab: (tab) => set({ activeTab: tab }),
  selectedCompetencia: getCurrentCompetencia(),
  setSelectedCompetencia: (comp) => {
    set({ selectedCompetencia: comp, dateFilterMode: 'month', customStartDate: '', customEndDate: '' });
    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      get().loadApiData(token);
    }
  },
  dateFilterMode: 'month',
  customStartDate: '',
  customEndDate: '',
  setDateFilterMode: (mode) => set({ dateFilterMode: mode }),
  setCustomDateRange: (start, end) =>
    set({ dateFilterMode: 'custom', customStartDate: start, customEndDate: end }),
  clearCustomDateRange: () =>
    set({ dateFilterMode: 'month', customStartDate: '', customEndDate: '' }),
  isCommandMenuOpen: false,
  setCommandMenuOpen: (open) => set({ isCommandMenuOpen: open }),
  isAiDrawerOpen: false,
  setAiDrawerOpen: (open) => set({ isAiDrawerOpen: open }),
  isPrivacyMode: false,
  togglePrivacyMode: () => set((state) => ({ isPrivacyMode: !state.isPrivacyMode })),

  isExpenseDrawerOpen: false,
  editingExpense: null,
  editingInstallment: null,
  newExpenseDefaults: null,
  openNewExpense: (defaults) => set({ isExpenseDrawerOpen: true, editingExpense: null, editingInstallment: null, newExpenseDefaults: defaults || null }),
  openEditExpense: (expense, installment) => set({ isExpenseDrawerOpen: true, editingExpense: expense, editingInstallment: installment || null, newExpenseDefaults: null }),
  closeExpenseDrawer: () => set({ isExpenseDrawerOpen: false, editingExpense: null, editingInstallment: null, newExpenseDefaults: null }),

  isShoppingFocusMode: false,
  setShoppingFocusMode: (active) => set({ isShoppingFocusMode: active }),

  user: null as any,
  categories: [],
  cards: [],
  invoices: [],
  expenses: [],
  groceryItems: (() => {
    try {
      const saved = localStorage.getItem(GROCERY_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  })(),
  aiInsights: [],
  aiMessages: [],
  pendingAiActionIds: [],
  isAiResponding: false,
  iaConfig: {
    provedor: 'openai',
    modelo: 'gpt-4.1-mini',
    apiKeyCadastrada: true,
  },
  jointInfo: null,
  isLoadingData: false,

  loadApiData: async (token: string) => {
    if (!token) return;
    set({ isLoadingData: true });

    try {
      const comp = get().selectedCompetencia; // '2026-08'
      const [year, month] = comp.split('-');
      const lastDay = new Date(Number(year), Number(month), 0).getDate();
      const de = `${year}-${month}-01`;
      const ate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;

      // 1. Fetch Categories, Credit Cards, Joint Accounts in parallel
      const [catsRes, cardsRes, jointRes] = await Promise.allSettled([
        api.getCategories(token),
        api.getCreditCards(token),
        api.getJointAccounts(token),
      ]);

      let categories: Categoria[] = [];
      if (catsRes.status === 'fulfilled' && catsRes.value) {
        const catData = Array.isArray(catsRes.value)
          ? catsRes.value
          : Array.isArray((catsRes.value as any)?.data)
          ? (catsRes.value as any).data
          : [];
        categories = catData
          .map((c: any) => ({
            ...c,
            iconName: c.iconName || '🏷️',
            cor: c.cor || c.color || '#10b981',
            color: c.cor || c.color || '#10b981',
            teto: c.teto !== undefined && c.teto !== null ? Number(c.teto) : null,
            orcamentoMensal: c.teto !== undefined && c.teto !== null ? Number(c.teto) : null,
          }))
          .sort((a: any, b: any) =>
            (a.descricao || '').localeCompare(b.descricao || '', 'pt-BR', { sensitivity: 'base' })
          );
      }
      set({ categories });

      let cards: CartaoCredito[] = [];
      if (cardsRes.status === 'fulfilled' && cardsRes.value) {
        const cardData = Array.isArray(cardsRes.value)
          ? cardsRes.value
          : Array.isArray((cardsRes.value as any)?.data)
          ? (cardsRes.value as any).data
          : [];
        cards = cardData.map((c: any) => normalizeCardFromApi(c));
      }
      set({ cards });

      let jointInfo: any = null;
      if (jointRes.status === 'fulfilled' && jointRes.value) {
        const jointList = Array.isArray(jointRes.value)
          ? jointRes.value
          : Array.isArray((jointRes.value as any)?.data)
          ? (jointRes.value as any).data
          : [];
        if (jointList.length > 0) {
          const acc = jointList[0];
          jointInfo = {
            id: acc.id,
            nomeConta: acc.nomeConta || 'Conta Conjunta',
            usuario1: { id: acc.usuario1Id, nome: acc.usuario1?.nome || 'Usuário 1', possuiFotoPerfil: Boolean(acc.usuario1?.possuiFotoPerfil), fotoPerfilAtualizadaEm: acc.usuario1?.fotoPerfilAtualizadaEm ?? null },
            usuario2: { id: acc.usuario2Id, nome: acc.usuario2?.nome || 'Usuário 2', possuiFotoPerfil: Boolean(acc.usuario2?.possuiFotoPerfil), fotoPerfilAtualizadaEm: acc.usuario2?.fotoPerfilAtualizadaEm ?? null },
            proporcaoDivisao: acc.proporcaoDivisao ?? 0.5,
            totalCompartilhadoMes: 0,
            totalPagoUsuario1: 0,
            totalPagoUsuario2: 0,
            saldoAjuste: { devedorId: '', credorId: '', valor: 0 },
          };
        }
      }
      set({ jointInfo });

      // 2. Fetch Expenses with current month filters
      const expensesRes = await api.getExpenses(token, { competencia: comp, de, ate });
      const rawGastos = expensesRes?.gastos || (Array.isArray(expensesRes) ? expensesRes : (Array.isArray(expensesRes?.data) ? expensesRes.data : []));

      const normalizedExpenses = (Array.isArray(rawGastos) ? rawGastos : []).map((g: any) =>
        normalizeGastoFromApi(g, categories, cards)
      );
      set({ expenses: normalizedExpenses });

      // Calculate real joint balance if account is active
      if (jointInfo) {
        const sharedInMonth = normalizedExpenses.filter(
          (g: any) => !g.naoCompartilhar && g.tipo === 'despesa' && g.status !== 'cancelado'
        );
        let totalU1 = 0;
        let totalU2 = 0;

        for (const exp of sharedInMonth) {
          if (exp.responsavelId === jointInfo.usuario1.id) {
            totalU1 += exp.valor;
          } else if (exp.responsavelId === jointInfo.usuario2.id) {
            totalU2 += exp.valor;
          } else {
            totalU1 += exp.valor;
          }
        }

        const totalCompartilhado = totalU1 + totalU2;
        const targetShareU1 = totalCompartilhado * (jointInfo.proporcaoDivisao ?? 0.5);
        const diff = totalU1 - targetShareU1;

        jointInfo.totalCompartilhadoMes = totalCompartilhado;
        jointInfo.totalPagoUsuario1 = totalU1;
        jointInfo.totalPagoUsuario2 = totalU2;
        jointInfo.saldoAjuste = {
          devedorId: diff > 0 ? jointInfo.usuario2.id : diff < 0 ? jointInfo.usuario1.id : '',
          credorId: diff > 0 ? jointInfo.usuario1.id : diff < 0 ? jointInfo.usuario2.id : '',
          valor: Math.abs(diff),
        };
      }
      set({ jointInfo });

      // 3. Fetch Invoices for cards
      let invoiceData: FaturaCartao[] = [];
      try {
        const invoicesRes = await api.getCreditCardInvoices(token);
        invoiceData = Array.isArray(invoicesRes)
          ? invoicesRes
          : Array.isArray((invoicesRes as any)?.data)
          ? (invoicesRes as any).data
          : [];
        set({ invoices: invoiceData });
      } catch {
        set({ invoices: [] });
      }

      // 4. Recalculate each Card's real available limit and invoice totals dynamically
      const updatedCards = cards.map((card) => {
        const { faturaAtual, limiteDisponivel } = calculateCardAvailableLimit(
          card,
          invoiceData,
          normalizedExpenses,
          comp
        );

        return {
          ...card,
          faturaAtual,
          limiteDisponivel,
        };
      });
      set({ cards: updatedCards });

      // 5. Fetch IA Conversation History
      try {
        const historyRes = await api.getIaConversationHistory(token);
        const historyData = Array.isArray(historyRes)
          ? historyRes
          : Array.isArray((historyRes as any)?.data)
          ? (historyRes as any).data
          : [];
        if (historyData.length > 0) {
          const loadedMessages: AiMessage[] = [...historyData].reverse().flatMap((h: any) => [
            {
              id: `user-${h.id}`,
              role: 'user' as const,
              content: h.pergunta,
              timestamp: h.createdAt || new Date().toISOString(),
            },
            {
              id: `ai-${h.id}`,
              role: 'assistant' as const,
              content: h.resposta,
              timestamp: h.createdAt || new Date().toISOString(),
            },
          ]);
          const hasSessionPreviews = get().aiMessages.some((m) => Array.isArray(m.previas) && m.previas.length > 0);
          if (!hasSessionPreviews) {
            set({ aiMessages: loadedMessages });
          }
        } else {
          set({ aiMessages: [] });
        }
      } catch (err) {
        console.error('Erro ao carregar histórico da IA:', err);
        set({ aiMessages: [] });
      }
    } catch (err) {
      console.error('Erro ao consultar dados da base de dados:', err);
    } finally {
      set({ isLoadingData: false });
    }
  },

  getResumoCompetencia: () => {
    const { expenses, selectedCompetencia, dateFilterMode, customStartDate, customEndDate } = get();
    const startDate = dateFilterMode === 'custom' && customStartDate ? customStartDate : undefined;
    const endDate = dateFilterMode === 'custom' && customEndDate ? customEndDate : undefined;

    const filtered = getExpensesForCompetence(expenses, selectedCompetencia, startDate, endDate);

    let receitasTotal = 0;
    let receitasRecebidas = 0;
    let receitasPendentes = 0;
    let despesasTotal = 0;
    let despesasPagas = 0;
    let despesasPendentes = 0;
    let despesasAtrasadas = 0;

    filtered.forEach((item) => {
      const val = getEffectiveExpenseValue(item, selectedCompetencia, startDate, endDate);
      const { isPaid, isOverdue } = getEffectiveExpenseStatus(item, selectedCompetencia, startDate, endDate);

      if (item.tipo === 'receita') {
        receitasTotal += val;
        if (isPaid) receitasRecebidas += val;
        else receitasPendentes += val;
      } else {
        despesasTotal += val;
        if (isPaid) {
          despesasPagas += val;
        } else if (isOverdue) {
          despesasAtrasadas += val;
        } else {
          despesasPendentes += val;
        }
      }
    });

    const saldoTotal = receitasTotal - despesasTotal;
    const economiaProjetada = Math.max(0, saldoTotal);
    const taxaPoupanca = receitasTotal > 0 ? Math.round((saldoTotal / receitasTotal) * 100) : 0;

    return {
      saldoTotal,
      receitasTotal,
      receitasRecebidas,
      receitasPendentes,
      despesasTotal,
      despesasPagas,
      despesasPendentes,
      despesasAtrasadas,
      economiaProjetada,
      taxaPoupanca,
    };
  },

  addExpense: async (expenseData) => {
    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      const payload: any = {
        descricao: expenseData.descricao,
        tipo: expenseData.tipo,
        status: expenseData.status || 'pendente',
        origemLancamento: expenseData.origemLancamento || 'unico',
        numeroParcelas: expenseData.numeroParcelas || 1,
        naoCompartilhar: !!expenseData.naoCompartilhar,
        valor: Number(expenseData.valor),
        categoriaId: expenseData.categoriaId,
        dataVencimento: expenseData.dataVencimento ? new Date(expenseData.dataVencimento).toISOString() : new Date().toISOString(),
      };

      if (expenseData.competencia) {
        payload.competencia = new Date(expenseData.competencia).toISOString();
      }
      if (expenseData.dataPagamento) {
        payload.dataPagamento = new Date(expenseData.dataPagamento).toISOString();
      }
      if (expenseData.observacao) {
        payload.observacao = expenseData.observacao;
      }
      if (expenseData.cartaoCreditoId) {
        payload.cartaoCreditoId = expenseData.cartaoCreditoId;
      }
      if (expenseData.dataInicioRecorrencia) {
        payload.dataInicioRecorrencia = new Date(expenseData.dataInicioRecorrencia).toISOString();
      }
      if (expenseData.dataFimRecorrencia) {
        payload.dataFimRecorrencia = new Date(expenseData.dataFimRecorrencia).toISOString();
      }

      const created = await api.createExpense(token, payload);
      await get().loadApiData(token);
      return created;
    } else {
      const now = new Date().toISOString();
      const newExpense: Gasto = {
        ...expenseData,
        id: `gst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        createdAt: now,
        updatedAt: now,
      };
      set((state) => ({ expenses: [newExpense, ...state.expenses] }));
    }
  },

  addInstallmentSeries: async (baseExpense, totalParcelas, valorPorParcela) => {
    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      const payload: any = {
        descricao: baseExpense.descricao,
        tipo: 'despesa',
        status: 'pendente',
        origemLancamento: 'parcelado',
        numeroParcelas: totalParcelas,
        naoCompartilhar: !!baseExpense.naoCompartilhar,
        valor: Number(baseExpense.valor),
        categoriaId: baseExpense.categoriaId,
        dataVencimento: baseExpense.dataVencimento ? new Date(baseExpense.dataVencimento).toISOString() : new Date().toISOString(),
      };

      if (baseExpense.cartaoCreditoId) {
        payload.cartaoCreditoId = baseExpense.cartaoCreditoId;
      }
      if (baseExpense.observacao) {
        payload.observacao = baseExpense.observacao;
      }

      await api.createExpense(token, payload);
      await get().loadApiData(token);
    } else {
      const baseDate = new Date(baseExpense.dataVencimento + 'T00:00:00');
      const now = new Date().toISOString();
      const parentId = `gst-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const childInstallments = Array.from({ length: totalParcelas }, (_, index) => {
        const num = index + 1;
        const dueDate = new Date(baseDate);
        dueDate.setMonth(baseDate.getMonth() + index);
        const dueStr = dueDate.toISOString().split('T')[0];
        const compStr = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}-01`;

        return {
          id: `lb-${parentId}-${num}`,
          gastoId: parentId,
          descricao: `${baseExpense.descricao} - parcela ${num}/${totalParcelas}`,
          valorParcela: valorPorParcela,
          numeroParcela: num,
          dataVencimentoParcela: dueStr,
          status: 'pendente' as StatusGasto,
          competencia: compStr,
        };
      });

      const newParentExpense: Gasto = {
        ...baseExpense,
        id: parentId,
        origemLancamento: 'parcelado',
        numeroParcelas: totalParcelas,
        parcelaAtual: 1,
        status: 'pendente',
        lancamentosBase: childInstallments,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => ({ expenses: [newParentExpense, ...state.expenses] }));
    }
  },

  updateExpense: async (id, updates) => {
    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      const payload: any = {};
      if (updates.descricao !== undefined) payload.descricao = updates.descricao;
      if (updates.tipo !== undefined) payload.tipo = updates.tipo;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.origemLancamento !== undefined) payload.origemLancamento = updates.origemLancamento;
      if (updates.numeroParcelas !== undefined) payload.numeroParcelas = updates.numeroParcelas;
      if (updates.dataInicioRecorrencia !== undefined) {
        payload.dataInicioRecorrencia = updates.dataInicioRecorrencia ? new Date(updates.dataInicioRecorrencia).toISOString() : null;
      }
      if (updates.dataFimRecorrencia !== undefined) {
        payload.dataFimRecorrencia = updates.dataFimRecorrencia ? new Date(updates.dataFimRecorrencia).toISOString() : null;
      }
      if (updates.recorrenciaPaiId !== undefined) {
        payload.recorrenciaPaiId = updates.recorrenciaPaiId || null;
      }
      if (updates.naoCompartilhar !== undefined) payload.naoCompartilhar = updates.naoCompartilhar;
      if (updates.valor !== undefined) payload.valor = Number(updates.valor);
      if (updates.competencia !== undefined) payload.competencia = updates.competencia ? new Date(updates.competencia).toISOString() : null;
      if (updates.dataVencimento !== undefined) payload.dataVencimento = updates.dataVencimento ? new Date(updates.dataVencimento).toISOString() : null;
      if (updates.dataPagamento !== undefined) payload.dataPagamento = updates.dataPagamento ? new Date(updates.dataPagamento).toISOString() : null;
      if (updates.observacao !== undefined) payload.observacao = updates.observacao;
      if (updates.categoriaId !== undefined) payload.categoriaId = updates.categoriaId;
      if (updates.cartaoCreditoId !== undefined) payload.cartaoCreditoId = updates.cartaoCreditoId || null;
      if (updates.escopoEdicao !== undefined) payload.escopoEdicao = updates.escopoEdicao;
      if (updates.targetCompetencia !== undefined) payload.targetCompetencia = updates.targetCompetencia;
      if (updates.atualizarTodasParcelas !== undefined) payload.atualizarTodasParcelas = updates.atualizarTodasParcelas;
      if (updates.parcelaId !== undefined) payload.parcelaId = updates.parcelaId;
      if (updates.numeroParcela !== undefined) payload.numeroParcela = updates.numeroParcela;

      await api.updateExpense(token, id, payload);
      await get().loadApiData(token);
    } else {
      set((state) => {
        const existing = state.expenses.find((e) => e.id === id);
        if (!existing) return state;

        const targetOrigem = updates.origemLancamento || existing.origemLancamento;
        const escopo = updates.escopoEdicao || 'THIS_AND_FUTURE';
        const targetComp = updates.targetCompetencia || get().selectedCompetencia || (updates.dataVencimento || existing.dataVencimento || '').substring(0, 7) || '2026-09';
        const seriesKey = existing.recorrenciaPaiId || existing.id;

        if (targetOrigem === 'recorrente' && escopo === 'THIS_ONLY') {
          // Apenas este mês específico
          const isExactMonth = existing.competencia?.startsWith(targetComp);

          if (isExactMonth) {
            const newCardId = 'cartaoCreditoId' in updates ? (updates.cartaoCreditoId || undefined) : existing.cartaoCreditoId;
            const newCard = newCardId ? state.cards.find((c) => c.id === newCardId) : undefined;
            const updated = {
              ...existing,
              ...updates,
              cartaoCreditoId: newCardId || undefined,
              cartaoNome: newCard?.descricao,
              faturaCartaoId: newCardId ? existing.faturaCartaoId : undefined,
              updatedAt: new Date().toISOString(),
            };
            return {
              expenses: state.expenses.map((e) => (e.id === id ? updated : e)),
            };
          } else {
            // Materializa um novo registro para este mês específico mantendo o root intacto
            const targetDueParts = (updates.dataVencimento || existing.dataVencimento || '2026-09-15').split('-');
            const customDueDate = `${targetComp}-${targetDueParts[2] || '15'}`;
            const newCardId = 'cartaoCreditoId' in updates ? (updates.cartaoCreditoId || undefined) : existing.cartaoCreditoId;
            const newCard = newCardId ? state.cards.find((c) => c.id === newCardId) : undefined;
            const materializedStatus = updates.status ?? 'pendente';
            const materializedDataPagamento = updates.dataPagamento !== undefined
              ? updates.dataPagamento
              : (materializedStatus === 'pago' ? customDueDate : undefined);
            const materializedItem: Gasto = {
              ...existing,
              ...updates,
              id: `gst-rec-${seriesKey}-${targetComp}`,
              recorrenciaPaiId: seriesKey,
              status: materializedStatus,
              dataPagamento: materializedDataPagamento,
              competencia: `${targetComp}-01`,
              dataVencimento: customDueDate,
              cartaoCreditoId: newCardId || undefined,
              cartaoNome: newCard?.descricao,
              faturaCartaoId: newCardId ? existing.faturaCartaoId : undefined,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

            return {
              expenses: [materializedItem, ...state.expenses],
            };
          }
        }

        const updatedExpense: Gasto = {
          ...existing,
          ...updates,
          updatedAt: new Date().toISOString(),
        };

        if ('cartaoCreditoId' in updates) {
          updatedExpense.cartaoCreditoId = updates.cartaoCreditoId || undefined;
          if (!updatedExpense.cartaoCreditoId) {
            updatedExpense.cartaoNome = undefined;
            updatedExpense.faturaCartaoId = undefined;
          }
        }

        if (targetOrigem === 'parcelado') {
          const numParcelas = updates.numeroParcelas || existing.numeroParcelas || 2;
          const baseDate = new Date((updates.dataVencimento || existing.dataVencimento || new Date().toISOString().split('T')[0]) + 'T00:00:00');
          const totalVal = Number(updates.valor ?? existing.valor);
          const valParcela = totalVal / numParcelas;

          const cardChanged = 'cartaoCreditoId' in updates && (updates.cartaoCreditoId || '') !== (existing.cartaoCreditoId || '');
          const atualizarTodas = updates.atualizarTodasParcelas !== undefined
            ? updates.atualizarTodasParcelas
            : (updates.escopoEdicao ? updates.escopoEdicao !== 'THIS_ONLY' : true);

          if (existing.origemLancamento === 'parcelado' && cardChanged && !atualizarTodas) {
            // CT001: Usuário escolheu NÃO: apenas a parcela selecionada migra, demais permanecem no cartão de crédito
            const currentInstallments = existing.lancamentosBase || [];
            let targetInstallment = null;
            if (updates.parcelaId) {
              targetInstallment = currentInstallments.find((i) => i.id === updates.parcelaId);
            } else if (updates.numeroParcela) {
              targetInstallment = currentInstallments.find((i) => i.numeroParcela === updates.numeroParcela);
            } else if (updates.targetCompetencia) {
              targetInstallment = currentInstallments.find((i) => i.competencia?.startsWith(updates.targetCompetencia!) || i.dataVencimentoParcela?.startsWith(updates.targetCompetencia!));
            }
            if (!targetInstallment) {
              targetInstallment = currentInstallments.find((i) => i.status === 'pendente') || currentInstallments[0];
            }

            const updatedInstallments = currentInstallments.map((inst) => {
              if (targetInstallment && inst.id === targetInstallment.id) {
                return {
                  ...inst,
                  faturaCartaoId: updates.cartaoCreditoId ? `fat-${updates.cartaoCreditoId}-${inst.competencia?.substring(0, 7) || '2026-09'}` : undefined,
                  faturaCartaoCompetencia: updates.cartaoCreditoId ? (inst.competencia?.substring(0, 7) || '2026-09') : undefined,
                };
              }
              return inst;
            });

            updatedExpense.origemLancamento = 'parcelado';
            updatedExpense.lancamentosBase = updatedInstallments;
            updatedExpense.cartaoCreditoId = existing.cartaoCreditoId;
            updatedExpense.cartaoNome = existing.cartaoNome;
          } else {
            // CT001: Usuário escolheu SIM: todas as parcelas são migradas
            const newCardId = 'cartaoCreditoId' in updates ? (updates.cartaoCreditoId || undefined) : existing.cartaoCreditoId;
            const newCard = newCardId ? state.cards.find((c) => c.id === newCardId) : undefined;
            updatedExpense.cartaoCreditoId = newCardId || undefined;
            updatedExpense.cartaoNome = newCard?.descricao;

            const existingInstallments = existing.lancamentosBase;
            if (existingInstallments && existingInstallments.length === numParcelas && !updates.valor && !updates.numeroParcelas) {
              updatedExpense.lancamentosBase = existingInstallments.map((inst) => ({
                ...inst,
                faturaCartaoId: newCardId ? `fat-${newCardId}-${inst.competencia?.substring(0, 7) || '2026-09'}` : undefined,
                faturaCartaoCompetencia: newCardId ? (inst.competencia?.substring(0, 7) || '2026-09') : undefined,
              }));
            } else {
              updatedExpense.origemLancamento = 'parcelado';
              updatedExpense.numeroParcelas = numParcelas;
              updatedExpense.recorrenciaPaiId = undefined;
              updatedExpense.dataInicioRecorrencia = undefined;
              updatedExpense.dataFimRecorrencia = undefined;
              updatedExpense.lancamentosBase = Array.from({ length: numParcelas }, (_, index) => {
                const num = index + 1;
                const dueDate = new Date(baseDate);
                dueDate.setMonth(baseDate.getMonth() + index);
                const dueStr = dueDate.toISOString().split('T')[0];
                const compStr = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}-01`;

                return {
                  id: `lb-${id}-${num}`,
                  gastoId: id,
                  descricao: `${updatedExpense.descricao} - parcela ${num}/${numParcelas}`,
                  valorParcela: valParcela,
                  numeroParcela: num,
                  dataVencimentoParcela: dueStr,
                  status: (updatedExpense.status || 'pendente') as StatusGasto,
                  competencia: compStr,
                  faturaCartaoId: newCardId ? `fat-${newCardId}-${compStr.substring(0, 7)}` : undefined,
                  faturaCartaoCompetencia: newCardId ? compStr.substring(0, 7) : undefined,
                };
              });
            }
          }
        } else if (targetOrigem === 'unico') {
          updatedExpense.origemLancamento = 'unico';
          updatedExpense.numeroParcelas = 1;
          updatedExpense.lancamentosBase = undefined;
          updatedExpense.recorrenciaPaiId = undefined;
          updatedExpense.dataInicioRecorrencia = undefined;
          updatedExpense.dataFimRecorrencia = undefined;
        } else if (targetOrigem === 'recorrente') {
          updatedExpense.origemLancamento = 'recorrente';
          updatedExpense.numeroParcelas = 1;
          updatedExpense.lancamentosBase = undefined;
          updatedExpense.dataInicioRecorrencia = updates.dataInicioRecorrencia || updates.dataVencimento || existing.dataInicioRecorrencia || existing.dataVencimento;
        }

        // Clean up or cascade updates
        let nextExpenses = state.expenses.map((e) => {
          if (e.id === id) return updatedExpense;
          if (targetOrigem === 'recorrente' && (e.recorrenciaPaiId === seriesKey || e.id === seriesKey)) {
            const eComp = e.competencia?.substring(0, 7) || '';
            if (escopo === 'ALL_SERIES' || (escopo === 'THIS_AND_FUTURE' && eComp >= targetComp)) {
              const newCardId = 'cartaoCreditoId' in updates ? (updates.cartaoCreditoId || undefined) : e.cartaoCreditoId;
              const newCard = newCardId ? state.cards.find((c) => c.id === newCardId) : undefined;
              return {
                ...e,
                valor: updates.valor !== undefined ? Number(updates.valor) : e.valor,
                descricao: updates.descricao !== undefined ? updates.descricao : e.descricao,
                categoriaId: updates.categoriaId !== undefined ? updates.categoriaId : e.categoriaId,
                cartaoCreditoId: newCardId || undefined,
                cartaoNome: newCard?.descricao,
                faturaCartaoId: newCardId ? e.faturaCartaoId : undefined,
                updatedAt: new Date().toISOString(),
              };
            }
          }
          return e;
        });

        if (targetOrigem !== 'recorrente') {
          nextExpenses = nextExpenses.filter((e) => !(e.recorrenciaPaiId === id));
        }

        return {
          expenses: nextExpenses,
        };
      });
    }
  },

  deleteExpense: async (id, options) => {
    const token = localStorage.getItem('@NossoSaldo:token');

    if (options?.escopoExclusao) {
      if (token) {
        try {
          await api.deleteExpense(token, id, options);
          await get().loadApiData(token);
        } catch (err) {
          await get().loadApiData(token);
          throw err;
        }
      }
      return;
    }

    set((state) => {
      let filtered = state.expenses.filter((e) => e.id !== id);
      if (id.startsWith('virtual-')) {
        const recId = id.split('-').slice(1, 6).join('-');
        filtered = filtered.filter((e) => {
          if (e.id.startsWith(`virtual-${recId}`)) return false;
          if ((e as any).recorrenciaId === recId || (e as any).recorrenciaPaiId === recId) return false;
          return true;
        });
      } else {
        const target = state.expenses.find((e) => e.id === id);
        const recId = (target as any)?.recorrenciaId || (target as any)?.recorrenciaPaiId;
        if (target?.origemLancamento === 'recorrente' && recId) {
          filtered = filtered.filter((e) => {
            if (e.id.startsWith(`virtual-${recId}`)) return false;
            if ((e as any).recorrenciaId === recId || (e as any).recorrenciaPaiId === recId) return false;
            return true;
          });
        }
      }
      return { expenses: filtered };
    });

    if (token) {
      try {
        await api.deleteExpense(token, id);
        await get().loadApiData(token);
      } catch (err) {
        await get().loadApiData(token);
        throw err;
      }
    }
  },

  toggleExpenseStatus: async (id, targetCompetencia) => {
    const comp = targetCompetencia || get().selectedCompetencia;
    const expense = get().expenses.find((e) => e.id === id);
    if (!expense) return;

    if (expense.origemLancamento === 'recorrente') {
      const now = new Date().toISOString().split('T')[0];
      const effectiveDue = getEffectiveExpenseDueDate(expense, comp);
      const existingInstallment = expense.lancamentosBase?.find(
        (lb) =>
          (lb.competencia && lb.competencia.startsWith(comp)) ||
          (lb.dataVencimentoParcela && lb.dataVencimentoParcela.startsWith(comp))
      );

      if (existingInstallment) {
        await get().toggleInstallmentStatus(id, existingInstallment.id);
        return;
      }

      const { isPaid } = getEffectiveExpenseStatus(expense, comp);
      const nextStatus: StatusGasto = isPaid ? 'pendente' : 'pago';

      const newInstallment = {
        id: `lb-rec-${id}-${comp}`,
        gastoId: id,
        descricao: `${expense.descricao} (${getCompetenciaDisplay(comp)})`,
        valorParcela: expense.valor,
        numeroParcela: 1,
        dataVencimentoParcela: effectiveDue,
        dataPagamentoParcela: nextStatus === 'pago' ? now : undefined,
        status: nextStatus,
        competencia: `${comp}-01`,
      };

      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id
            ? {
                ...e,
                lancamentosBase: [...(e.lancamentosBase || []), newInstallment],
                updatedAt: new Date().toISOString(),
              }
            : e
        ),
      }));

      const token = localStorage.getItem('@NossoSaldo:token');
      if (token) {
        try {
          if (nextStatus === 'pago') {
            await api.payExpense(token, id, { dataPagamento: new Date().toISOString() });
          } else {
            await api.reopenExpense(token, id);
          }
          await get().loadApiData(token);
        } catch (err) {
          console.error('Erro ao atualizar status recorrente na API:', err);
        }
      }
      return;
    }

    if (expense.origemLancamento === 'parcelado' || (expense.lancamentosBase && expense.lancamentosBase.length > 0)) {
      const existingInstallment = expense.lancamentosBase?.find(
        (lb) =>
          (lb.competencia && lb.competencia.startsWith(comp)) ||
          (lb.dataVencimentoParcela && lb.dataVencimentoParcela.startsWith(comp)) ||
          (lb.faturaCartaoCompetencia && lb.faturaCartaoCompetencia.startsWith(comp))
      );

      if (existingInstallment) {
        await get().toggleInstallmentStatus(id, existingInstallment.id);
        return;
      }
    }

    const nextStatus: StatusGasto = expense.status === 'pago' ? 'pendente' : 'pago';
    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      if (nextStatus === 'pago') {
        await api.payExpense(token, id, { dataPagamento: new Date().toISOString() });
      } else {
        await api.reopenExpense(token, id);
      }
      await get().loadApiData(token);
    } else {
      const now = new Date().toISOString().split('T')[0];
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id
            ? {
                ...e,
                status: nextStatus,
                dataPagamento: nextStatus === 'pago' ? now : undefined,
                updatedAt: new Date().toISOString(),
              }
            : e
        ),
      }));
    }
  },

  toggleInstallmentStatus: async (gastoId: string, installmentId: string) => {
    const expense = get().expenses.find((e) => e.id === gastoId);
    const installment = expense?.lancamentosBase?.find((lb) => lb.id === installmentId);
    const nextStatus: StatusGasto = installment?.status === 'pago' ? 'pendente' : 'pago';
    const now = new Date().toISOString().split('T')[0];

    // Optimistically update local state
    set((state) => ({
      expenses: state.expenses.map((e) => {
        if (e.id !== gastoId) return e;
        const updatedLancamentos = (e.lancamentosBase || []).map((lb) => {
          if (lb.id !== installmentId) return lb;
          return {
            ...lb,
            status: nextStatus,
            dataPagamentoParcela: nextStatus === 'pago' ? now : undefined,
          };
        });
        const allPaid = updatedLancamentos.length > 0 && updatedLancamentos.every((lb) => lb.status === 'pago');
        return {
          ...e,
          status: allPaid ? 'pago' : 'pendente',
          dataPagamento: allPaid ? now : undefined,
          lancamentosBase: updatedLancamentos,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        if (nextStatus === 'pago') {
          await api.payInstallment(token, installmentId, { dataPagamento: new Date().toISOString() });
        } else {
          await api.reopenInstallment(token, installmentId);
        }
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao atualizar status da parcela na API:', err);
        await get().loadApiData(token);
      }
    }
  },

  batchToggleStatus: async (ids, targetStatus) => {
    const now = new Date().toISOString().split('T')[0];
    set((state) => ({
      expenses: state.expenses.map((e) =>
        ids.includes(e.id)
          ? {
              ...e,
              status: targetStatus,
              dataPagamento: targetStatus === 'pago' ? now : undefined,
              updatedAt: new Date().toISOString(),
            }
          : e
      ),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      for (const id of ids) {
        try {
          if (targetStatus === 'pago') {
            await api.payExpense(token, id, { dataPagamento: new Date().toISOString() });
          } else {
            await api.reopenExpense(token, id);
          }
        } catch {
          // Continue
        }
      }
      await get().loadApiData(token);
    }
  },

  batchDeleteExpenses: async (ids) => {
    set((state) => ({
      expenses: state.expenses.filter((e) => !ids.includes(e.id)),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      for (const id of ids) {
        try {
          await api.deleteExpense(token, id);
        } catch {
          // Continue
        }
      }
      await get().loadApiData(token);
    }
  },

  payInvoice: async (invoiceId) => {
    const now = new Date().toISOString().split('T')[0];
    set((state) => ({
      invoices: state.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: 'paga' as const, dataPagamento: now } : inv
      ),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.payCreditCardInvoice(token, invoiceId, { dataPagamento: new Date().toISOString() });
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao pagar fatura na API:', err);
        throw err;
      }
    }
  },

  reopenInvoice: async (invoiceId) => {
    set((state) => ({
      invoices: state.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: 'aberta' as const, dataPagamento: undefined } : inv
      ),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.reopenCreditCardInvoice(token, invoiceId);
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao reabrir fatura na API:', err);
        throw err;
      }
    }
  },

  addCard: async (cardData) => {
    const newCard: CartaoCredito = {
      ...cardData,
      id: `crd-${Date.now()}`,
    };
    set((state) => ({ cards: [...state.cards, newCard] }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.createCreditCard(token, cardData);
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao criar cartão na API:', err);
      }
    }
  },

  updateCard: async (id, updates) => {
    set((state) => ({
      cards: state.cards.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.updateCreditCard(token, id, updates);
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao atualizar cartão na API:', err);
      }
    }
  },

  deleteCard: async (id) => {
    set((state) => ({
      cards: state.cards.filter((c) => c.id !== id),
    }));
  },

  addCategory: async (categoryData) => {
    const corValue = categoryData.cor || categoryData.color || '#10b981';
    const tetoValue = categoryData.teto !== undefined ? categoryData.teto : categoryData.orcamentoMensal;
    const newCat: Categoria = {
      ...categoryData,
      id: `cat-${Date.now()}`,
      color: corValue,
      cor: corValue,
      teto: tetoValue,
      orcamentoMensal: tetoValue,
    };
    set((state) => ({ categories: [...state.categories, newCat] }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.createCategory(token, {
          descricao: categoryData.descricao,
          iconName: categoryData.iconName || '🏷️',
          cor: corValue,
          teto: tetoValue,
          orcamentoMensal: tetoValue,
        });
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao criar categoria na API:', err);
      }
    }
  },

  updateCategory: async (id, updates) => {
    const corValue = updates.cor || updates.color;
    const tetoValue = updates.teto !== undefined ? updates.teto : updates.orcamentoMensal;
    set((state) => ({
      categories: state.categories.map((c) =>
        c.id === id
          ? {
              ...c,
              ...updates,
              color: corValue || c.color || c.cor || '#10b981',
              cor: corValue || c.cor || c.color || '#10b981',
              teto: tetoValue !== undefined ? tetoValue : c.teto,
              orcamentoMensal: tetoValue !== undefined ? tetoValue : c.orcamentoMensal,
            }
          : c
      ),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.updateCategory(token, id, {
          descricao: updates.descricao,
          iconName: updates.iconName,
          cor: corValue,
          teto: tetoValue,
          orcamentoMensal: tetoValue,
        });
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao atualizar categoria na API:', err);
      }
    }
  },

  deleteCategory: async (id) => {
    set((state) => ({
      categories: state.categories.filter((c) => c.id !== id),
    }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.deleteCategory(token, id);
        await get().loadApiData(token);
      } catch (err) {
        console.error('Erro ao excluir categoria na API:', err);
      }
    }
  },

  addGroceryItem: (item) => {
    const newItem: SupermarketItem = {
      ...item,
      id: `groc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    set((state) => {
      const next = [newItem, ...state.groceryItems];
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(next));
      return { groceryItems: next };
    });
  },

  addMultipleGroceryItems: (items) => {
    const newItems: SupermarketItem[] = items.map((item, idx) => ({
      ...item,
      id: `groc-${Date.now()}-${idx}`,
    }));
    set((state) => {
      const next = [...newItems, ...state.groceryItems];
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(next));
      return { groceryItems: next };
    });
  },

  toggleGroceryItemCart: (id) => {
    set((state) => {
      const next = state.groceryItems.map((item) =>
        item.id === id ? { ...item, noCarrinho: !item.noCarrinho } : item
      );
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(next));
      return { groceryItems: next };
    });
  },

  updateGroceryItem: (id, updates) => {
    set((state) => {
      const next = state.groceryItems.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      );
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(next));
      return { groceryItems: next };
    });
  },

  deleteGroceryItem: (id) => {
    set((state) => {
      const next = state.groceryItems.filter((item) => item.id !== id);
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(next));
      return { groceryItems: next };
    });
  },

  clearPurchasedGroceries: () => {
    set((state) => {
      const next = state.groceryItems.filter((i) => !i.noCarrinho);
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(next));
      return { groceryItems: next };
    });
  },

  convertGroceryListToExpense: async (cardId) => {
    const { groceryItems, categories, addExpense } = get();
    const purchased = groceryItems.filter((i) => i.noCarrinho);
    if (purchased.length === 0) return;

    const total = purchased.reduce(
      (sum, item) => sum + (item.precoReal || item.precoEstimado) * item.quantidade,
      0
    );

    const supermarketCat = categories.find((c) =>
      c.descricao.toLowerCase().includes('supermercado')
    ) || categories[0];

    const todayStr = new Date().toISOString().split('T')[0];
    const compStr = `${todayStr.substring(0, 7)}-01`;

    await addExpense({
      descricao: `Supermercado (${purchased.length} itens)`,
      valor: total,
      tipo: 'despesa',
      status: cardId ? 'pendente' : 'pago',
      origemLancamento: 'unico',
      numeroParcelas: 1,
      competencia: compStr,
      dataVencimento: todayStr,
      dataPagamento: cardId ? undefined : todayStr,
      categoriaId: supermarketCat?.id || '',
      responsavelId: '',
      responsavelNome: 'Usuário',
      cartaoCreditoId: cardId,
      naoCompartilhar: false,
      observacao: `Itens: ${purchased.map((i) => `${i.nome} (${i.quantidade} ${i.unidade})`).join(', ')}`,
    });

    get().clearPurchasedGroceries();
  },

  sendAiUserMessage: async (content: string) => {
    const userMsg: AiMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    set((state) => ({ aiMessages: [...state.aiMessages, userMsg], isAiResponding: true }));

    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        const response = await api.askIa(token, content);
        const previas = Array.isArray(response?.previas) && response.previas.length > 0 ? response.previas : undefined;
        const botMsg: AiMessage = {
          id: `msg-${Date.now() + 1}`,
          role: 'assistant',
          content: response?.resposta || 'Análise financeira processada com sucesso.',
          timestamp: new Date().toISOString(),
          previas,
        };
        set((state) => ({ aiMessages: [...state.aiMessages, botMsg], isAiResponding: false }));

        if (response?.acaoRealizada) {
          get().loadApiData(token).catch(console.error);
        }
        return;
      } catch (err: any) {
        console.error('Erro ao consultar IA:', err);
        const errorMsg: AiMessage = {
          id: `msg-${Date.now() + 1}`,
          role: 'assistant',
          content: err.message || 'Desculpe, ocorreu uma falha ao comunicar com o provedor de IA. Verifique sua chave de API nas configurações.',
          timestamp: new Date().toISOString(),
        };
        set((state) => ({ aiMessages: [...state.aiMessages, errorMsg], isAiResponding: false }));
        return;
      }
    }

    // Dynamic response generator simulation
    setTimeout(() => {
      const lower = content.toLowerCase();
      let reply = 'Analisei seus dados financeiros e está tudo dentro do planejado!';

      if (
        lower.includes('categoria') ||
        lower.includes('limite') ||
        lower.includes('teto') ||
        lower.includes('100%') ||
        lower.includes('80%') ||
        lower.includes('60%') ||
        lower.includes('estour') ||
        lower.includes('ating') ||
        lower.includes('alerta')
      ) {
        const { categories, expenses, selectedCompetencia, customStartDate, customEndDate } = get();
        const alerts = getCategoryBudgetAlerts(categories, expenses, selectedCompetencia, customStartDate, customEndDate);
        const at100 = alerts.filter((a) => a.percentage >= 100);
        const at80 = alerts.filter((a) => a.percentage >= 80 && a.percentage < 100);
        const at60 = alerts.filter((a) => a.percentage >= 60 && a.percentage < 80);

        if (lower.includes('100%') || lower.includes('estour')) {
          if (at100.length > 0) {
            reply = `Identifiquei ${at100.length} categoria(s) que atingiram ou excederam 100% do limite configurado:\n\n` +
              at100.map((c) => `• **${c.descricao}**: Gasto de ${formatCurrency(c.spent)} de um teto de ${formatCurrency(c.budget)} (${c.percentage}% consumido${c.spent > c.budget ? ` - excedeu em ${formatCurrency(c.spent - c.budget)}` : ''})`).join('\n');
          } else {
            reply = 'No período selecionado, nenhuma categoria atingiu 100% do limite configurado. Todas continuam dentro do teto orçamentário!';
          }
        } else if (alerts.length > 0) {
          reply = `Diagnóstico de Tetos & Limites das Categorias no período:\n\n` +
            (at100.length > 0 ? `🔴 **100% do limite atingido (${at100.length}):**\n` + at100.map((c) => `• ${c.descricao}: ${formatCurrency(c.spent)} / ${formatCurrency(c.budget)} (${c.percentage}%)`).join('\n') + '\n\n' : '') +
            (at80.length > 0 ? `🟠 **80% do limite atingido (${at80.length}):**\n` + at80.map((c) => `• ${c.descricao}: ${formatCurrency(c.spent)} / ${formatCurrency(c.budget)} (${c.percentage}%)`).join('\n') + '\n\n' : '') +
            (at60.length > 0 ? `🟡 **60% do limite atingido (${at60.length}):**\n` + at60.map((c) => `• ${c.descricao}: ${formatCurrency(c.spent)} / ${formatCurrency(c.budget)} (${c.percentage}%)`).join('\n') : '');
        } else {
          reply = 'Todas as categorias com limites configurados estão operando abaixo de 60% do teto. Seu planejamento orçamentário está sob controle!';
        }
      } else if (lower.includes('supermercado') || lower.includes('mercado')) {
        reply = 'Neste mês de referência, os gastos com Supermercado & Feira somam R$ 684,30, representando 23% do orçamento familiar.';
      } else if (lower.includes('fatura') || lower.includes('cartão')) {
        reply = 'Seu cartão Nubank Ultravioleta tem o melhor ciclo de fechamento para hoje. Compras realizadas agora entram apenas na fatura de Setembro.';
      } else if (lower.includes('taxa') || lower.includes('poupança') || lower.includes('sobra')) {
        reply = 'A taxa de poupança atual do casal está em 44%, com um superávit projetado de R$ 4.706,40.';
      }

      const botMsg: AiMessage = {
        id: `msg-${Date.now() + 1}`,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
      };
      set((state) => ({ aiMessages: [...state.aiMessages, botMsg], isAiResponding: false }));
    }, 600);
  },

  confirmAiAction: async (previaId: string) => {
    const token = localStorage.getItem('@NossoSaldo:token');
    if (!token) return;
    if (get().pendingAiActionIds.includes(previaId)) return;

    set((state) => ({ pendingAiActionIds: [...state.pendingAiActionIds, previaId] }));

    const updatePreviewStatus = (status: 'confirmada' | 'cancelada' | 'invalidada' | 'falhou') => {
      set((state) => ({
        aiMessages: state.aiMessages.map((msg) =>
          msg.previas
            ? {
                ...msg,
                previas: msg.previas.map((p) => (p.id === previaId ? { ...p, status } : p)),
              }
            : msg
        ),
      }));
    };

    try {
      const response = await api.confirmIaAction(token, previaId);
      updatePreviewStatus('confirmada');
      const resultMsg: AiMessage = {
        id: `msg-confirm-${Date.now()}`,
        role: 'assistant',
        content: response?.mensagem || 'Ação confirmada e executada com sucesso.',
        timestamp: new Date().toISOString(),
      };
      set((state) => ({ aiMessages: [...state.aiMessages, resultMsg] }));
      get().loadApiData(token).catch(console.error);
    } catch (err: any) {
      const msg = err?.message || 'Não foi possível confirmar a ação.';
      const isInvalidada = /mudaram|nova previa|nao encontrada|ja foi processada/i.test(msg);
      updatePreviewStatus(isInvalidada ? 'invalidada' : 'falhou');
      const errorMsg: AiMessage = {
        id: `msg-confirm-err-${Date.now()}`,
        role: 'assistant',
        content: msg,
        timestamp: new Date().toISOString(),
      };
      set((state) => ({ aiMessages: [...state.aiMessages, errorMsg] }));
    } finally {
      set((state) => ({
        pendingAiActionIds: state.pendingAiActionIds.filter((id) => id !== previaId),
      }));
    }
  },

  cancelAiAction: async (previaId: string) => {
    const token = localStorage.getItem('@NossoSaldo:token');
    if (!token) return;
    if (get().pendingAiActionIds.includes(previaId)) return;

    set((state) => ({ pendingAiActionIds: [...state.pendingAiActionIds, previaId] }));

    try {
      const response = await api.cancelIaAction(token, previaId);
      set((state) => ({
        aiMessages: [
          ...state.aiMessages.map((msg) =>
            msg.previas
              ? {
                  ...msg,
                  previas: msg.previas.map((p) => (p.id === previaId ? { ...p, status: 'cancelada' as const } : p)),
                }
              : msg
          ),
          {
            id: `msg-cancel-${Date.now()}`,
            role: 'assistant',
            content: response?.mensagem || 'Ação cancelada. Nenhum dado foi alterado.',
            timestamp: new Date().toISOString(),
          },
        ],
      }));
    } catch (err: any) {
      const errorMsg: AiMessage = {
        id: `msg-cancel-err-${Date.now()}`,
        role: 'assistant',
        content: err?.message || 'Não foi possível cancelar a prévia.',
        timestamp: new Date().toISOString(),
      };
      set((state) => ({ aiMessages: [...state.aiMessages, errorMsg] }));
    } finally {
      set((state) => ({
        pendingAiActionIds: state.pendingAiActionIds.filter((id) => id !== previaId),
      }));
    }
  },

  clearAiConversation: async () => {
    set({ aiMessages: [], pendingAiActionIds: [] });
    const token = localStorage.getItem('@NossoSaldo:token');
    if (token) {
      try {
        await api.clearIaConversationHistory(token);
      } catch (err) {
        console.error('Erro ao limpar histórico de IA no backend:', err);
      }
    }
  },

  applyAiExpenseDraft: async (draft) => {
    const { categories, cards, addExpense } = get();
    const cat = categories.find((c) =>
      c.descricao.toLowerCase().includes(draft.categoriaNome?.toLowerCase() || '')
    ) || categories[0];

    const card = cards.find((c) =>
      c.descricao.toLowerCase().includes(draft.cartaoNome?.toLowerCase() || '')
    );

    const todayStr = draft.dataVencimento || new Date().toISOString().split('T')[0];
    const compStr = `${todayStr.substring(0, 7)}-01`;

    await addExpense({
      descricao: draft.descricao,
      valor: draft.valor,
      tipo: draft.tipo,
      status: 'pendente',
      origemLancamento: (draft.numeroParcelas && draft.numeroParcelas > 1) ? 'parcelado' : 'unico',
      numeroParcelas: draft.numeroParcelas || 1,
      competencia: compStr,
      dataVencimento: todayStr,
      categoriaId: cat?.id || '',
      responsavelId: '',
      responsavelNome: 'Usuário',
      cartaoCreditoId: card?.id,
      naoCompartilhar: false,
    });
  },

  updateIaConfig: (config) => {
    set((state) => ({ iaConfig: { ...state.iaConfig, ...config } }));
  },

  resetStore: () => {
    set({
      categories: [],
      cards: [],
      invoices: [],
      expenses: [],
      aiMessages: [],
      pendingAiActionIds: [],
      aiInsights: [],
      jointInfo: null,
      editingExpense: null,
      newExpenseDefaults: null,
      isExpenseDrawerOpen: false,
      groceryItems: [],
    });
  },
}));
