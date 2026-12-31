import { CheckCircle2, XCircle, AlertTriangle, Loader2, Users, Lock, CreditCard } from 'lucide-react';
import { IaPreviaAcao } from '../../types/ai';
import { formatCurrency } from '../../lib/utils';

interface AiActionPreviewCardProps {
  previa: IaPreviaAcao;
  isProcessing: boolean;
  onConfirm: (previaId: string) => void;
  onCancel: (previaId: string) => void;
}

export function AiActionPreviewCard({
  previa,
  isProcessing,
  onConfirm,
  onCancel,
}: AiActionPreviewCardProps) {
  const isPendente = previa.status === 'pendente';

  const statusBadge = () => {
    if (previa.status === 'confirmada') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Confirmada
        </span>
      );
    }
    if (previa.status === 'cancelada') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-700/60 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-300 border border-zinc-600/60">
          <XCircle className="h-3.5 w-3.5" />
          Cancelada
        </span>
      );
    }
    if (previa.status === 'invalidada' || previa.status === 'falhou') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 border border-amber-500/30">
          <AlertTriangle className="h-3.5 w-3.5" />
          {previa.status === 'invalidada' ? 'Invalidada' : 'Falhou'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300 border border-indigo-500/30">
        Aguardando confirmação
      </span>
    );
  };

  return (
    <div
      data-testid={`ai-preview-card-${previa.id}`}
      className="mt-3 min-w-0 max-w-full break-words rounded-xl border border-indigo-500/30 bg-zinc-950/90 p-3.5 text-xs text-zinc-200 shadow-sm space-y-2.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
            {previa.acaoLabel}
          </p>
          <p className="text-xs font-semibold text-zinc-100 mt-0.5">{previa.descricao}</p>
        </div>
        {statusBadge()}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-zinc-900/80 rounded-lg p-2.5 border border-zinc-800/80">
        {previa.valor !== undefined && previa.valor !== null && (
          <div>
            <span className="text-zinc-500 block">Valor</span>
            {previa.valorAnterior !== undefined && previa.valorAnterior !== null && previa.valorAnterior !== previa.valor ? (
              <span className="font-semibold text-zinc-100">
                <span className="line-through text-zinc-500 mr-1.5">{formatCurrency(previa.valorAnterior)}</span>
                <span className="text-emerald-400">{formatCurrency(previa.valor)}</span>
              </span>
            ) : (
              <span className="font-semibold text-zinc-100">{formatCurrency(previa.valor)}</span>
            )}
          </div>
        )}

        {(previa.data || previa.competencia) && (
          <div>
            <span className="text-zinc-500 block">{previa.data ? 'Data' : 'Competência'}</span>
            <span className="font-medium text-zinc-200">{previa.data || previa.competencia}</span>
          </div>
        )}

        {previa.escopoLabel && (
          <div>
            <span className="text-zinc-500 block">Escopo</span>
            <span className="font-medium text-zinc-200">{previa.escopoLabel}</span>
          </div>
        )}

        {previa.cartao && (
          <div>
            <span className="text-zinc-500 block">Cartão</span>
            <span className="inline-flex max-w-full items-center gap-1 font-medium text-zinc-200">
              <CreditCard className="h-3 w-3 text-indigo-400" />
              {previa.cartao}
              {previa.titularCartao ? ` (${previa.titularCartao})` : ''}
            </span>
          </div>
        )}

        {typeof previa.compartilhado === 'boolean' && (
          <div className="col-span-2 pt-1 border-t border-zinc-800/80 flex items-center gap-1.5">
            {previa.compartilhado ? (
              <>
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300 font-medium">Compartilhado na conta conjunta</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-zinc-400" />
                <span className="text-zinc-400 font-medium">Privado (não compartilhado)</span>
              </>
            )}
          </div>
        )}
      </div>

      {isPendente && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onCancel(previa.id)}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onConfirm(previa.id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Confirmando...
              </>
            ) : (
              'Confirmar'
            )}
          </button>
        </div>
      )}
    </div>
  );
}
