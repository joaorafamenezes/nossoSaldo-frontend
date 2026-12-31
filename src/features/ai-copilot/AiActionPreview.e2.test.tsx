import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AiCopilotDrawer } from './AiCopilotDrawer';
import { AiPage } from './AiPage';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';
import * as api from '../../services/api';

vi.mock('../../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/api')>();
  return {
    ...actual,
    askIa: vi.fn(),
    confirmIaAction: vi.fn(),
    cancelIaAction: vi.fn(),
    getExpenses: vi.fn().mockResolvedValue([]),
    getCategories: vi.fn().mockResolvedValue([]),
    getCards: vi.fn().mockResolvedValue([]),
    getInvoices: vi.fn().mockResolvedValue([]),
    getJointAccount: vi.fn().mockResolvedValue(null),
    getIaConfiguration: vi.fn().mockResolvedValue({ configurada: true, provedor: 'openai', modelo: 'gpt-4.1-mini' }),
    getIaConversationHistory: vi.fn().mockResolvedValue([]),
  };
});

const samplePrevia = {
  id: 'previa-1',
  tipoAcao: 'pagar_fatura_cartao' as const,
  titulo: 'Pagar fatura de cartao',
  acaoLabel: 'Pagar fatura',
  descricao: 'Fatura 2026-12 - Nubank (Bruno)',
  valor: 500,
  data: '2026-12-20',
  competencia: '2026-12',
  escopo: 'fatura_total',
  escopoLabel: 'Pagamento total da fatura',
  cartao: 'Nubank',
  titularCartao: 'Bruno',
  ehCartaoParceiro: true,
  status: 'pendente' as const,
  criadaEm: '2026-12-30T15:00:00.000Z',
};

describe('Entrega E2 - Previa e confirmacao de acoes da IA (Drawer, AiPage e Store)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('@NossoSaldo:token', 'token-ana');
    useAuthStore.setState({
      user: { id: 'ana', nome: 'Ana', email: 'ana@test.com', perfil: 'USUARIO' } as any,
      isAuthenticated: true,
    });
    useAppStore.getState().resetStore();
    useAppStore.setState({
      isAiDrawerOpen: true,
      aiMessages: [
        {
          id: 'msg-bot-1',
          role: 'assistant',
          content: 'Preparei a previa para pagar a fatura de dezembro do Nubank de Bruno.',
          timestamp: '2026-12-30T15:00:00.000Z',
          previas: [samplePrevia],
        },
      ],
    });
  });

  it('E2-BDD-27 (Drawer): exibe Confirmar e Cancelar na gaveta do assistente e desabilita ambos durante o envio', async () => {
    let resolveConfirm!: (value: any) => void;
    (api.confirmIaAction as any).mockImplementation(
      () => new Promise((resolve) => { resolveConfirm = resolve; }),
    );

    render(<AiCopilotDrawer />);

    const confirmarBtn = screen.getByRole('button', { name: /Confirmar/i }) as HTMLButtonElement;
    const cancelarBtn = screen.getByRole('button', { name: /Cancelar/i }) as HTMLButtonElement;
    expect(confirmarBtn.disabled).toBe(false);
    expect(cancelarBtn.disabled).toBe(false);
    expect(screen.getAllByText(/Nubank/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bruno/).length).toBeGreaterThan(0);

    fireEvent.click(confirmarBtn);

    await waitFor(() => {
      const btnConf = screen.getByRole('button', { name: /Confirmando/i }) as HTMLButtonElement;
      const btnCanc = screen.getByRole('button', { name: /Cancelar/i }) as HTMLButtonElement;
      expect(btnConf.disabled).toBe(true);
      expect(btnCanc.disabled).toBe(true);
    });

    resolveConfirm({
      previa: { ...samplePrevia, status: 'confirmada' },
      acaoRealizada: { tipo: 'fatura_paga' },
      mensagem: 'Fatura 2026-12 do cartao Nubank paga com sucesso.',
    });

    await waitFor(() => {
      expect(screen.getByText(/Confirmada/i)).toBeTruthy();
      expect(screen.getByText(/paga com sucesso/i)).toBeTruthy();
    });
  });

  it('E2-BDD-27 (AiPage): exibe Confirmar e Cancelar na pagina da IA e desabilita ambos durante o envio', async () => {
    let resolveCancel!: (value: any) => void;
    (api.cancelIaAction as any).mockImplementation(
      () => new Promise((resolve) => { resolveCancel = resolve; }),
    );

    render(<AiPage />);

    const confirmarBtn = screen.getByRole('button', { name: /Confirmar/i }) as HTMLButtonElement;
    const cancelarBtn = screen.getByRole('button', { name: /Cancelar/i }) as HTMLButtonElement;
    expect(confirmarBtn.disabled).toBe(false);
    expect(cancelarBtn.disabled).toBe(false);

    fireEvent.click(cancelarBtn);

    await waitFor(() => {
      expect(confirmarBtn.disabled).toBe(true);
      expect(cancelarBtn.disabled).toBe(true);
    });

    resolveCancel({
      previa: { ...samplePrevia, status: 'cancelada' },
      mensagem: 'Acao cancelada. Nenhum dado foi alterado.',
    });

    await waitFor(() => {
      expect(screen.getAllByText(/Cancelada/i).length).toBeGreaterThan(0);
    });
  });

  it('E2-BDD-28: logout limpa previas pendentes e historico para que outro usuario nao veja a previa de Ana', () => {
    expect(useAppStore.getState().aiMessages).toHaveLength(1);
    expect(useAppStore.getState().aiMessages[0].previas).toHaveLength(1);

    useAppStore.getState().resetStore();
    localStorage.setItem('@NossoSaldo:token', 'token-diego');
    useAuthStore.setState({
      user: { id: 'diego', nome: 'Diego', email: 'diego@test.com', perfil: 'USUARIO' } as any,
      isAuthenticated: true,
    });

    expect(useAppStore.getState().aiMessages).toHaveLength(0);
    expect(useAppStore.getState().pendingAiActionIds).toHaveLength(0);
  });

  it.each([
    ['gaveta', <AiCopilotDrawer />],
    ['página', <AiPage />],
  ])('OBS-03: ajusta a prévia e o chat para telas pequenas na %s', (_local, elemento) => {
    render(elemento);
    const card = screen.getByTestId('ai-preview-card-previa-1');
    const badge = screen.getByText('Aguardando confirmação');
    const linha = badge.parentElement as HTMLElement;

    expect(linha.className.split(' ')).toEqual(expect.arrayContaining(['flex-wrap', 'gap-2']));
    expect(card.className.split(' ')).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full']));
    expect((card.querySelector('div') as HTMLElement).className).toContain('flex-wrap');

    const bolha = card.parentElement?.parentElement as HTMLElement;
    expect(bolha.className.split(' ')).toEqual(expect.arrayContaining(['min-w-0', 'max-md:max-w-full']));
  });
});
