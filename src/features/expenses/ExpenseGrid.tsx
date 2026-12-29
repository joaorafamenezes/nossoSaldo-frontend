import * as React from 'react';
import { Gasto , DeleteExpenseOptions } from '../../types/financial';
import { useAppStore } from '../../stores/useAppStore';
import { CategoryBadge } from '../../components/common/CategoryBadge';
import { ExpenseStatusModal } from './ExpenseStatusModal';
import { ExpenseDeleteModal } from './ExpenseDeleteModal';
import { MoneyDisplay } from '../../components/common/MoneyDisplay';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { formatDate, formatCurrency, getDaysDifference, getEffectiveExpenseValue, getEffectiveExpenseStatus } from '../../lib/utils';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  Trash2,
  Repeat,
  Lock,
  ChevronDown,
  RotateCcw,
  FileText,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';

interface ExpenseGridProps {
  expenses: Gasto[];
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
}

export function ExpenseGrid({
  expenses,
  selectedIds = [],
  onToggleSelect,
}: ExpenseGridProps) {
  const { categories, selectedCompetencia, toggleExpenseStatus, toggleInstallmentStatus, openEditExpense, deleteExpense } = useAppStore();
  const [statusExpenseToConfirm, setStatusExpenseToConfirm] = React.useState<Gasto | null>(null);
  const [statusInstallmentToConfirm, setStatusInstallmentToConfirm] = React.useState<any | null>(null);
  const [expenseToDelete, setExpenseToDelete] = React.useState<Gasto | null>(null);
  const [expandedParcelas, setExpandedParcelas] = React.useState<Record<string, boolean>>({});

  const handleConfirmDelete = async (expense?: Gasto, options?: DeleteExpenseOptions) => {
    const target = expense || expenseToDelete;
    if (!target) return;
    try {
      await (options ? deleteExpense(target.id, options) : deleteExpense(target.id));
      toast.success(`Lançamento "${target.descricao}" excluído com sucesso!`);
    } catch (err: any) {
      const handledInModal =
        err?.code === 'MES_SELECIONADO_PAGO' ||
        err?.code === 'FUTUROS_PAGOS_REQUER_ESCOLHA' ||
        err?.code === 'FUTUROS_PAGOS_DESATUALIZADOS';
      if (!handledInModal) {
        toast.error(err?.message || 'Erro ao excluir lançamento.');
      }
      throw err;
    }
  };

  const toggleParcelas = (id: string) => {
    setExpandedParcelas((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleConfirmStatus = (expense: Gasto) => {
    const { isPaid } = getEffectiveExpenseStatus(expense, selectedCompetencia);
    if (!isPaid) {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
      });
      toast.success(`Lançamento "${expense.descricao}" marcado como PAGO!`);
    } else {
      toast.info(`Lançamento "${expense.descricao}" reaberto como PENDENTE.`);
    }
    toggleExpenseStatus(expense.id, selectedCompetencia);
  };

  const handleToggleInstallment = (gastoId: string, installment: any) => {
    const isPaid = installment.status === 'pago';
    if (!isPaid) {
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.8 },
      });
      toast.success(`Parcela ${installment.numeroParcela} marcada como PAGA!`);
    } else {
      toast.info(`Parcela ${installment.numeroParcela} reaberta como PENDENTE.`);
    }
    toggleInstallmentStatus(gastoId, installment.id);
  };

  if (expenses.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-12 text-center text-xs text-zinc-400">
        Nenhum lançamento encontrado para os filtros selecionados.
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {expenses.map((expense) => {
          const category = categories.find((c) => c.id === expense.categoriaId);
          const isSelected = selectedIds.includes(expense.id);
          const isParcelado = expense.origemLancamento === 'parcelado' || (expense.lancamentosBase && expense.lancamentosBase.length > 0);
          const isExpanded = expandedParcelas[expense.id];
          const { effectiveStatus, effectiveDueDate, isPaid, isOverdue, daysDiff } = getEffectiveExpenseStatus(expense, selectedCompetencia);

          return (
            <div
              key={expense.id}
              className={`group rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between space-y-3 ${
                isSelected
                  ? 'border-emerald-500/50 bg-emerald-950/15 shadow-glow-emerald'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700/80'
              }`}
            >
              {/* Top header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                  {onToggleSelect && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(expense.id)}
                      className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500 shrink-0"
                    />
                  )}
                  <CategoryBadge categoria={category} size="sm" />

                  {isParcelado && (
                    <button
                      type="button"
                      onClick={() => toggleParcelas(expense.id)}
                      className="rounded bg-purple-950/60 border border-purple-800/60 px-2 py-0.5 text-[10px] font-mono text-purple-300 font-bold hover:bg-purple-900/60 transition-colors flex items-center gap-1"
                      title="Minimizar / Maximizar parcelas"
                    >
                      <Repeat className="h-3 w-3 text-purple-400" />
                      <span>{expense.numeroParcelas || expense.lancamentosBase?.length}x</span>
                      <ChevronDown className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  )}

                  {expense.origemLancamento === 'recorrente' && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400"
                      title="Lançamento fixo projetado automaticamente todo mês"
                    >
                      <Repeat className="h-3 w-3 text-amber-400" />
                      <span>🔁 Fixo / Recorrente</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const currentMonthInst = isParcelado && expense.lancamentosBase
                      ? expense.lancamentosBase.find((lb: any) => {
                          const comp = selectedCompetencia || new Date().toISOString().substring(0, 7);
                          return (
                            (lb.competencia && lb.competencia.startsWith(comp)) ||
                            (lb.dataVencimentoParcela && lb.dataVencimentoParcela.startsWith(comp)) ||
                            (lb.faturaCartaoCompetencia && lb.faturaCartaoCompetencia.startsWith(comp))
                          );
                        })
                      : null;
                    if (isParcelado && currentMonthInst) {
                      setStatusExpenseToConfirm(expense);
                      setStatusInstallmentToConfirm(currentMonthInst);
                    } else {
                      setStatusInstallmentToConfirm(null);
                      setStatusExpenseToConfirm(expense);
                    }
                  }}
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                  title="Clique para alternar o status"
                >
                  {isPaid ? (
                    <Badge variant="success">Pago</Badge>
                  ) : isOverdue ? (
                    <Badge variant="danger">Atrasado</Badge>
                  ) : (
                    <Badge variant="warning">Pendente</Badge>
                  )}
                </button>
              </div>

              {/* Description & Value */}
              <div>
                <div className="flex items-center gap-2">
                  <h4
                    className={`text-sm font-semibold truncate text-zinc-100 ${
                      isPaid && 'line-through text-zinc-400'
                    }`}
                  >
                    {expense.descricao}
                  </h4>
                  {expense.naoCompartilhar && (
                    <Lock className="h-3 w-3 text-amber-400 shrink-0" />
                  )}
                </div>

                <div className="mt-2 flex items-baseline justify-between">
                  <div>
                    <MoneyDisplay
                      value={getEffectiveExpenseValue(expense, selectedCompetencia)}
                      type={expense.tipo === 'receita' ? 'positive' : 'negative'}
                      size="xl"
                    />
                    {isParcelado && (
                      <span
                        className="text-[10px] font-mono text-zinc-500 block"
                        title={`Valor total do parcelamento: ${formatCurrency(expense.valor)}`}
                      >
                        Total: {formatCurrency(expense.valor)} ({expense.numeroParcelas || expense.lancamentosBase?.length || 1}x)
                      </span>
                    )}
                  </div>
                  {expense.cartaoNome && (
                    <span className="text-[11px] text-purple-400 font-mono truncate max-w-[120px]">
                      💳 {expense.cartaoNome}
                    </span>
                  )}
                </div>

                {/* Observação */}
                {expense.observacao && (
                  <div className="text-xs text-zinc-400 bg-zinc-950/60 rounded-xl p-2.5 border border-zinc-800/80 flex items-start gap-2 mt-2">
                    <FileText className="h-3.5 w-3.5 mt-0.5 text-zinc-500 shrink-0" />
                    <p className="line-clamp-2 leading-relaxed text-[11px]">
                      <strong className="font-semibold text-zinc-300 mr-1">Obs:</strong>
                      {expense.observacao}
                    </p>
                  </div>
                )}
              </div>

              {/* Expandable Child Installments List */}
              {isParcelado && isExpanded && (
                <div className="pt-3 border-t border-zinc-800 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-indigo-400">Parcelas:</span>
                    <button
                      type="button"
                      onClick={() => toggleParcelas(expense.id)}
                      className="text-zinc-400 hover:underline"
                    >
                      Minimizar ▴
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {(expense.lancamentosBase && expense.lancamentosBase.length > 0
                      ? expense.lancamentosBase
                      : Array.from({ length: expense.numeroParcelas || 1 }, (_, idx) => {
                          const num = idx + 1;
                          const baseDate = new Date(expense.dataVencimento || new Date());
                          baseDate.setMonth(baseDate.getMonth() + idx);
                          return {
                            id: `temp-${expense.id}-${num}`,
                            gastoId: expense.id,
                            numeroParcela: num,
                            valorParcela: expense.valor / (expense.numeroParcelas || 1),
                            dataVencimentoParcela: baseDate.toISOString().split('T')[0],
                            status: num <= (expense.parcelaAtual || 1) && expense.status === 'pago' ? 'pago' : 'pendente',
                          };
                        })
                    ).map((inst: any) => {
                      const isInstPaid = inst.status === 'pago';
                      return (
                        <div
                          key={inst.id}
                          className={`flex items-center justify-between p-2 rounded-lg border text-xs ${
                            isInstPaid ? 'bg-emerald-950/20 border-emerald-500/20' : 'bg-zinc-950 border-zinc-800'
                          }`}
                        >
                          <div className="min-w-0 pr-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold font-mono text-[11px] text-zinc-200">
                                {inst.numeroParcela}/{expense.numeroParcelas} - {formatCurrency(inst.valorParcela)}
                              </span>
                              {inst.faturaCartaoId || (inst.faturaCartaoId === undefined && expense.cartaoCreditoId) ? (
                                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                  💳 Cartão
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                  🏦 C. Corrente
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-zinc-400 block font-mono">
                              {formatDate(inst.dataVencimentoParcela)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditExpense(expense, inst);
                              }}
                              title={`Editar forma de pagamento / parcela ${inst.numeroParcela}`}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <Button
                              size="sm"
                              variant={isInstPaid ? 'secondary' : 'primary'}
                              onClick={(e) => {
                                e.stopPropagation();
                                setStatusExpenseToConfirm(expense);
                                setStatusInstallmentToConfirm(inst);
                              }}
                              className={`text-[10px] px-2 py-0.5 h-6 rounded ${
                                isInstPaid ? 'bg-zinc-800 text-zinc-300' : 'bg-emerald-600 text-white'
                              }`}
                            >
                              {isInstPaid ? 'Reabrir' : 'Pagar'}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Bottom info & actions */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 text-[11px] text-zinc-400">
                <div className="flex items-center gap-1.5 font-mono">
                  {isParcelado ? (
                    <span title="Data de criação (vencimentos nas parcelas)">Criado: {formatDate(expense.createdAt || expense.dataVencimento)}</span>
                  ) : (
                    <span>Vence: {formatDate(effectiveDueDate)}</span>
                  )}
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEditExpense(expense)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    title="Editar"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setExpenseToDelete(expense)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-rose-950/40 hover:text-rose-400"
                    title="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ExpenseStatusModal
        expense={statusExpenseToConfirm}
        installment={statusInstallmentToConfirm}
        isOpen={!!statusExpenseToConfirm}
        onClose={() => {
          setStatusExpenseToConfirm(null);
          setStatusInstallmentToConfirm(null);
        }}
        onConfirm={(exp, inst) => {
          if (inst) {
            handleToggleInstallment(exp.id, inst);
          } else {
            handleConfirmStatus(exp);
          }
        }}
      />

      <ExpenseDeleteModal
        expense={expenseToDelete}
        targetCompetencia={expenseToDelete?.targetCompetencia || selectedCompetencia}
        isOpen={!!expenseToDelete}
        onClose={() => setExpenseToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
