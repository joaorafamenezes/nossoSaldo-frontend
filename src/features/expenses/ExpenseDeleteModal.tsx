import * as React from 'react';
import {
  AcaoMesesFuturosPagos,
  ContextoExclusaoRecorrencia,
  DeleteExpenseOptions,
  EscopoExclusaoRecorrencia,
  Gasto,
  MesFuturoPagoInfo,
} from '../../types/financial';
import * as api from '../../services/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import {
  Trash2,
  AlertTriangle,
  X,
  Calendar,
  CalendarRange,
  Layers,
  Lock,
  Loader2,
} from 'lucide-react';

interface ExpenseDeleteModalProps {
  expense?: Gasto | null;
  selectedExpenses?: Gasto[];
  selectedCount?: number;
  targetCompetencia?: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (expense?: Gasto, options?: DeleteExpenseOptions) => void | Promise<void>;
}

function formatMonthYear(competencia?: string): string {
  if (!competencia) return '';
  const match = /^(\d{4})-(\d{2})/.exec(competencia);
  if (!match) return competencia;
  return `${match[2]}/${match[1]}`;
}

function resolveTargetCompetencia(expense?: Gasto | null, fallback?: string): string {
  const raw =
    expense?.targetCompetencia ||
    fallback ||
    expense?.competencia ||
    expense?.dataVencimento ||
    '';
  return raw.substring(0, 7);
}

function buildBlockedMessage(isCartaoCredito: boolean): string {
  return isCartaoCredito
    ? 'Este mês já está pago. Reabra o pagamento pela tela de faturas para poder excluí-lo.'
    : 'Este mês já está pago. Reabra o pagamento deste mês para poder excluí-lo.';
}

export function ExpenseDeleteModal({
  expense,
  selectedExpenses = [],
  selectedCount,
  targetCompetencia,
  isOpen,
  onClose,
  onConfirm,
}: ExpenseDeleteModalProps) {
  const [isDeleting, setIsDeleting] = React.useState(false);
  const submittingRef = React.useRef(false);

  const isBatch = !expense && ((selectedCount !== undefined && selectedCount > 0) || selectedExpenses.length > 0);
  const isRecurring = !isBatch && !!expense && expense.origemLancamento === 'recorrente';
  const effectiveCompetencia = resolveTargetCompetencia(expense, targetCompetencia);
  const mesAnoLabel = formatMonthYear(effectiveCompetencia);

  const [selectedScope, setSelectedScope] = React.useState<EscopoExclusaoRecorrencia | null>(null);
  const [paidFutureAction, setPaidFutureAction] = React.useState<AcaoMesesFuturosPagos | null>(null);
  const [loadingContext, setLoadingContext] = React.useState(false);
  const [context, setContext] = React.useState<ContextoExclusaoRecorrencia | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen || !isRecurring || !expense) {
      setSelectedScope(null);
      setPaidFutureAction(null);
      setContext(null);
      setErrorMessage(null);
      setLoadingContext(false);
      submittingRef.current = false;
      return;
    }

    let cancelled = false;
    setSelectedScope(null);
    setPaidFutureAction(null);
    setErrorMessage(null);
    submittingRef.current = false;

    const token = typeof window !== 'undefined' ? localStorage.getItem('@NossoSaldo:token') : null;

    if (!token) {
      const sameMonth = (expense.competencia || '').substring(0, 7) === effectiveCompetencia;
      setContext({
        isRecorrente: true,
        targetCompetencia: effectiveCompetencia,
        mesSelecionadoPago: sameMonth && expense.status === 'pago',
        isCartaoCredito: Boolean(expense.cartaoCreditoId),
        mesesFuturosPagos: [],
      });
      setLoadingContext(false);
      return;
    }

    setLoadingContext(true);
    api
      .getExpenseDeleteContext(token, expense.id, effectiveCompetencia)
      .then((res: ContextoExclusaoRecorrencia) => {
        if (!cancelled) {
          setContext(res);
          setLoadingContext(false);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMessage(err?.message || 'Não foi possível verificar o status da recorrência.');
          setLoadingContext(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isRecurring, expense?.id, effectiveCompetencia]);

  if (!isOpen) return null;

  const count = isBatch ? (selectedCount ?? selectedExpenses.length) : 1;
  if (!expense && !isBatch) return null;

  const isReceita = expense?.tipo === 'receita';
  const totalBatchValue = isBatch
    ? selectedExpenses.reduce((sum, item) => sum + (Number(item.valor) || 0), 0)
    : 0;

  const handleBackdropClick = () => {
    if (!isDeleting) {
      onClose();
    }
  };

  // --- Fluxo para lançamentos recorrentes (CA-01 a CA-13) ---
  if (isRecurring && expense) {
    const mesSelecionadoPago = Boolean(context?.mesSelecionadoPago);
    const isCartaoCredito = Boolean(context?.isCartaoCredito ?? expense.cartaoCreditoId);
    const mesesFuturosPagos: MesFuturoPagoInfo[] = context?.mesesFuturosPagos ?? [];
    const showPaidFutureQuestion =
      !mesSelecionadoPago &&
      selectedScope === 'THIS_AND_FUTURE' &&
      mesesFuturosPagos.length > 0;

    const optionsDisabled = loadingContext || isDeleting || mesSelecionadoPago;
    const canConfirm =
      !optionsDisabled &&
      selectedScope !== null &&
      (!showPaidFutureQuestion || paidFutureAction !== null);

    const confirmLabel = (() => {
      if (isDeleting) return 'Excluindo...';
      if (selectedScope === 'THIS_ONLY') return `Excluir apenas ${mesAnoLabel}`;
      if (selectedScope === 'THIS_AND_FUTURE') return `Excluir de ${mesAnoLabel} em diante`;
      if (selectedScope === 'ALL_UNPAID') return 'Excluir todas as não pagas';
      return 'Confirmar exclusão';
    })();

    const handleScopeSelect = (scope: EscopoExclusaoRecorrencia) => {
      if (optionsDisabled) return;
      setSelectedScope(scope);
      setErrorMessage(null);
      if (scope !== 'THIS_AND_FUTURE') {
        setPaidFutureAction(null);
      }
    };

    const handleRecurringConfirm = async () => {
      if (!canConfirm || !selectedScope || submittingRef.current) return;
      submittingRef.current = true;
      setIsDeleting(true);
      setErrorMessage(null);

      const options: DeleteExpenseOptions = {
        escopoExclusao: selectedScope,
        targetCompetencia: effectiveCompetencia,
        ...(selectedScope === 'THIS_AND_FUTURE' && mesesFuturosPagos.length > 0 && paidFutureAction
          ? {
              acaoMesesFuturosPagos: paidFutureAction,
              mesesFuturosPagosConfirmados: mesesFuturosPagos.map((m) => m.competencia),
            }
          : {}),
      };

      try {
        await onConfirm(expense, options);
        onClose();
      } catch (err: any) {
        const code = err?.code;
        if (code === 'MES_SELECIONADO_PAGO') {
          setContext((prev) => ({
            isRecorrente: true,
            targetCompetencia: effectiveCompetencia,
            mesSelecionadoPago: true,
            isCartaoCredito: Boolean(err?.details?.isCartaoCredito ?? prev?.isCartaoCredito ?? expense.cartaoCreditoId),
            mesesFuturosPagos: prev?.mesesFuturosPagos ?? [],
          }));
          setSelectedScope(null);
          setPaidFutureAction(null);
        } else if (
          code === 'FUTUROS_PAGOS_REQUER_ESCOLHA' ||
          code === 'FUTUROS_PAGOS_DESATUALIZADOS'
        ) {
          const atualizados: MesFuturoPagoInfo[] = Array.isArray(err?.details?.mesesFuturosPagos)
            ? err.details.mesesFuturosPagos
            : [];
          setContext((prev) => ({
            isRecorrente: true,
            targetCompetencia: effectiveCompetencia,
            mesSelecionadoPago: false,
            isCartaoCredito: Boolean(prev?.isCartaoCredito ?? expense.cartaoCreditoId),
            mesesFuturosPagos: atualizados,
          }));
          setPaidFutureAction(null);
          setErrorMessage(err?.message || 'Existem meses futuros pagos. Escolha como prosseguir.');
        } else {
          setErrorMessage(err?.message || 'Erro ao excluir lançamento recorrente.');
        }
      } finally {
        submittingRef.current = false;
        setIsDeleting(false);
      }
    };

    const scopeOptions: Array<{
      value: EscopoExclusaoRecorrencia;
      title: string;
      description: string;
      icon: React.ReactNode;
    }> = [
      {
        value: 'THIS_ONLY',
        title: `Apenas este mês (${mesAnoLabel})`,
        description: `Exclui somente a ocorrência de ${mesAnoLabel}. Os meses anteriores e posteriores continuam exibidos e a recorrência segue ativa.`,
        icon: <Calendar className="h-4 w-4 text-zinc-300" />,
      },
      {
        value: 'THIS_AND_FUTURE',
        title: `Deste mês em diante (${mesAnoLabel})`,
        description: `Exclui ${mesAnoLabel} e todas as ocorrências seguintes da série, encerrando novas projeções. Os meses anteriores permanecem inalterados.`,
        icon: <CalendarRange className="h-4 w-4 text-zinc-300" />,
      },
      {
        value: 'ALL_UNPAID',
        title: 'Todas as vigências não pagas',
        description: `Exclui todos os meses pendentes ou atrasados da série (antes, durante e depois de ${mesAnoLabel}), preserva todos os meses pagos e encerra a recorrência.`,
        icon: <Layers className="h-4 w-4 text-zinc-300" />,
      },
    ];

    return (
      <div
        data-testid="expense-delete-modal-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={handleBackdropClick}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recurring-delete-modal-title"
          className="w-full max-w-lg rounded-3xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border bg-rose-500/15 border-rose-500/30 text-rose-400">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 id="recurring-delete-modal-title" className="text-base font-bold text-zinc-100">
                  Excluir Lançamento Recorrente
                </h3>
                <p className="text-xs text-zinc-400">
                  Escolha o escopo da exclusão para esta recorrência
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              aria-label="Fechar"
              className="rounded-lg p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
              title="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Summary */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white truncate">{expense.descricao}</span>
              <span className="text-sm font-mono font-bold text-zinc-100 shrink-0">
                {formatCurrency(expense.valor)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Competência selecionada: <strong className="text-zinc-200">{mesAnoLabel}</strong></span>
              <span className={isReceita ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
                {isReceita ? 'Receita' : 'Despesa'}
              </span>
            </div>
          </div>

          {/* Loading state */}
          {loadingContext && (
            <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-xs text-zinc-300">
              <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
              <span>Verificando situação de pagamento da série...</span>
            </div>
          )}

          {/* Blocked paid month message (CA-08) */}
          {!loadingContext && mesSelecionadoPago && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200"
            >
              <Lock className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <span>{buildBlockedMessage(isCartaoCredito)}</span>
            </div>
          )}

          {/* Scope options (CA-01) */}
          <div className="space-y-2.5" role="radiogroup" aria-label="Escopo da exclusão">
            {scopeOptions.map((opt) => {
              const isSelected = selectedScope === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 transition-all ${
                    optionsDisabled
                      ? 'opacity-50 cursor-not-allowed border-zinc-800 bg-zinc-950/30'
                      : isSelected
                      ? 'cursor-pointer border-rose-500/70 bg-rose-500/10'
                      : 'cursor-pointer border-zinc-800 bg-zinc-950/50 hover:border-zinc-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="recurring-delete-scope"
                    value={opt.value}
                    checked={isSelected}
                    disabled={optionsDisabled}
                    onChange={() => handleScopeSelect(opt.value)}
                    className="mt-1 h-4 w-4 accent-rose-500"
                  />
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      {opt.icon}
                      <span className="text-sm font-semibold text-zinc-100">{opt.title}</span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{opt.description}</p>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Conditional question for future paid months on THIS_AND_FUTURE (CA-06) */}
          {showPaidFutureQuestion && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Há meses futuros já pagos nesta série:{' '}
                    {mesesFuturosPagos.map((m) => formatMonthYear(m.competencia)).join(', ')}.
                  </p>
                  <p className="text-amber-300/80 mt-0.5">
                    Escolha se deseja preservar ou excluir os meses futuros pagos:
                  </p>
                </div>
              </div>

              <div className="space-y-2" role="radiogroup" aria-label="Destino dos meses futuros pagos">
                <label
                  className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                    paidFutureAction === 'PRESERVE'
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="paid-future-action"
                    value="PRESERVE"
                    checked={paidFutureAction === 'PRESERVE'}
                    disabled={isDeleting}
                    onChange={() => {
                      setPaidFutureAction('PRESERVE');
                      setErrorMessage(null);
                    }}
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-zinc-100 block">Preservar meses futuros pagos</span>
                    <span className="text-zinc-400">
                      Mantém os meses já pagos visíveis com valor, status e data de pagamento inalterados.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                    paidFutureAction === 'DELETE'
                      ? 'border-rose-500/60 bg-rose-500/10'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="paid-future-action"
                    value="DELETE"
                    checked={paidFutureAction === 'DELETE'}
                    disabled={isDeleting}
                    onChange={() => {
                      setPaidFutureAction('DELETE');
                      setErrorMessage(null);
                    }}
                    className="mt-0.5 h-4 w-4 accent-rose-500"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-zinc-100 block">Excluir meses futuros pagos</span>
                    <span className="text-zinc-400">
                      Exclui também os meses futuros já pagos e recalcula eventuais faturas afetadas.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Error banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={isDeleting}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              className="flex-1 font-bold shadow-glow-rose"
              disabled={!canConfirm}
              onClick={handleRecurringConfirm}
            >
              <Trash2 className="h-4 w-4 mr-1.5" />
              <span>{confirmLabel}</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // --- Fluxo original para lançamentos únicos, parcelados e lote (CA-16) ---
  const handleConfirmClick = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      setIsDeleting(true);
      await onConfirm(expense || undefined);
      onClose();
    } catch {
      // Error handled by caller
    } finally {
      submittingRef.current = false;
      setIsDeleting(false);
    }
  };

  return (
    <div
      data-testid="expense-delete-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={handleBackdropClick}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border bg-rose-500/15 border-rose-500/30 text-rose-400">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-100">
                Confirmar Exclusão
              </h3>
              <p className="text-xs text-zinc-400">
                {isBatch
                  ? `Remover ${count} ${count === 1 ? 'lançamento selecionado' : 'lançamentos selecionados'}`
                  : isReceita
                  ? 'Remover registro de receita'
                  : 'Remover registro de despesa'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
            title="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Message and Expense Details */}
        <div className="space-y-4">
          <p className="text-sm text-zinc-200">
            {isBatch ? (
              <>
                Deseja realmente remover os <strong className="text-white">{count} lançamentos selecionados</strong>?
              </>
            ) : (
              <>
                Deseja realmente remover o lançamento <strong className="text-white">"{expense?.descricao}"</strong>?
              </>
            )}
          </p>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2.5">
            {isBatch ? (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Quantidade:</span>
                  <span className="text-zinc-200 font-semibold">
                    {count} {count === 1 ? 'item' : 'itens'}
                  </span>
                </div>

                {totalBatchValue > 0 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Valor Total:</span>
                    <span className="text-zinc-100 font-mono font-bold text-sm">
                      {formatCurrency(totalBatchValue)}
                    </span>
                  </div>
                )}

                {selectedExpenses.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800/80 space-y-1.5 max-h-36 overflow-y-auto">
                    <span className="text-[11px] text-zinc-400 block font-medium">Itens selecionados:</span>
                    {selectedExpenses.map((exp) => (
                      <div key={exp.id} className="flex items-center justify-between text-xs text-zinc-300">
                        <span className="truncate max-w-[240px]">• {exp.descricao}</span>
                        <span className="font-mono text-zinc-400 text-[11px]">{formatCurrency(exp.valor)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              expense && (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Tipo:</span>
                    <span
                      className={`font-semibold uppercase tracking-wider text-[11px] ${
                        isReceita ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isReceita ? 'Receita (+)' : 'Despesa (-)'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Valor:</span>
                    <span className="text-zinc-100 font-mono font-bold text-sm">
                      {formatCurrency(expense.valor)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Vencimento:</span>
                    <span className="text-zinc-200 font-mono">
                      {formatDate(expense.dataVencimento)}
                    </span>
                  </div>

                  {expense.observacao && (
                    <div className="pt-2 border-t border-zinc-800/80 text-xs">
                      <span className="text-zinc-400 block mb-0.5">Observação:</span>
                      <span className="text-zinc-300 italic">{expense.observacao}</span>
                    </div>
                  )}
                </>
              )
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {isBatch
                ? `Esta ação removerá todos os ${count} registros selecionados do seu histórico financeiro. Você pode cancelar caso deseje voltar atrás.`
                : 'Esta ação removerá este registro do seu histórico financeiro. Você pode cancelar caso deseje voltar atrás.'}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex gap-3">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={isDeleting}
            onClick={onClose}
          >
            Voltar atrás
          </Button>
          <Button
            type="button"
            variant="danger"
            className="flex-1 font-bold shadow-glow-rose"
            disabled={isDeleting}
            onClick={handleConfirmClick}
          >
            <Trash2 className="h-4 w-4 mr-1.5" />
            <span>{isDeleting ? 'Excluindo...' : isBatch ? `Sim, Excluir (${count})` : 'Sim, Excluir'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
