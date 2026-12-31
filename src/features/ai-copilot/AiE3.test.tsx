import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AiCopilotDrawer } from './AiCopilotDrawer';
import { AiPage } from './AiPage';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';
import * as api from '../../services/api';
import { toast } from 'sonner';

vi.mock('../../services/api', () => ({
  askIa: vi.fn(),
  confirmIaAction: vi.fn(),
  cancelIaAction: vi.fn(),
  clearIaConversationHistory: vi.fn(),
  getIaConversationHistory: vi.fn().mockResolvedValue([]),
  getIaConfiguration: vi.fn(),
  saveIaConfiguration: vi.fn(),
  deleteIaConfiguration: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const previaPadrao = {
  id: 'previa-e3-1',
  tipoAcao: 'criar_gasto' as const,
  titulo: 'Criar despesa',
  acaoLabel: 'Criar lancamento',
  descricao: 'Lanche',
  valor: 35,
  data: '2026-12-15',
  competencia: '2026-12',
  escopo: 'unico',
  escopoLabel: 'Lancamento unico',
  compartilhado: true,
  categoria: 'Geral',
  categoriaPadraoGeral: true,
  avisoCategoriaPadrao: 'Nenhuma categoria foi informada. Este lancamento sera gravado na categoria padrao "Geral".',
  status: 'pendente' as const,
  criadaEm: '2026-12-30T23:00:00.000Z',
};

describe('Entrega E3 - Persona, UX, Limites e Observacoes do QA (Frontend)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('@NossoSaldo:token', 'token-valido-e3');
    useAuthStore.setState({
      user: { id: 'ana-id', nome: 'Ana Silva', email: 'ana@example.com', perfil: 'USUARIO' } as any,
      isAuthenticated: true,
    });
    useAppStore.setState({
      isAiDrawerOpen: true,
      isAiResponding: false,
      pendingAiActionIds: [],
      aiInsights: [],
      aiMessages: [
        {
          id: 'msg-1',
          role: 'assistant',
          content: 'Revise a previa abaixo antes de confirmar.',
          timestamp: '2026-12-30T23:00:00.000Z',
          previas: [previaPadrao as any],
        },
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it.each([
    ['gaveta', () => render(<AiCopilotDrawer />)],
    ['pagina', () => render(<AiPage />)],
  ])('E3-BDD-06 (E3-CA-06): limita o campo de mensagem a 2000 caracteres e avisa na %s', (_onde, renderizar) => {
    renderizar();
    const textarea = screen.getByPlaceholderText(/Pergunte ao Copilot/i) as HTMLTextAreaElement;
    expect(textarea.maxLength).toBe(2000);

    fireEvent.change(textarea, { target: { value: 'a'.repeat(2001) } });
    expect(textarea.value.length).toBe(2000);
    expect(screen.getByText(/Limite máximo de 2\.000 caracteres atingido/i)).toBeTruthy();
  });

  it('E3-BDD-07 e E3-BDD-22 (E3-CA-07): sem token nao mostra resposta ficticia e pede novo login em perguntar, confirmar e cancelar', async () => {
    localStorage.removeItem('@NossoSaldo:token');

    await useAppStore.getState().sendAiUserMessage('Quanto gastei no supermercado?');
    const msgsAposPergunta = useAppStore.getState().aiMessages;
    const respostaSemToken = msgsAposPergunta[msgsAposPergunta.length - 1];
    expect(respostaSemToken.role).toBe('assistant');
    expect(respostaSemToken.content).toMatch(/login/i);
    expect(respostaSemToken.content).not.toMatch(/684,30|4.706,40|tudo dentro do planejado/i);
    expect(api.askIa).not.toHaveBeenCalled();

    await useAppStore.getState().confirmAiAction('previa-e3-1');
    expect(api.confirmIaAction).not.toHaveBeenCalled();
    expect(useAppStore.getState().aiMessages.at(-1)?.content).toMatch(/login/i);

    await useAppStore.getState().cancelAiAction('previa-e3-1');
    expect(api.cancelIaAction).not.toHaveBeenCalled();
    expect(useAppStore.getState().aiMessages.at(-1)?.content).toMatch(/login/i);
  });

  it('E3-BDD-22 (E3-CA-07): erro 401 da API pede novo login em enviar pergunta e confirmar previa', async () => {
    const err401 = Object.assign(new Error('Token expirado'), { status: 401 });
    (api.askIa as any).mockRejectedValueOnce(err401);
    (api.confirmIaAction as any).mockRejectedValueOnce(err401);

    await useAppStore.getState().sendAiUserMessage('Qual meu saldo?');
    expect(useAppStore.getState().aiMessages.at(-1)?.content).toMatch(/login/i);

    await useAppStore.getState().confirmAiAction('previa-e3-1');
    expect(useAppStore.getState().aiMessages.at(-1)?.content).toMatch(/login/i);
  });

  it('E3-BDD-08 (E3-CA-08): remove compositor simulado, leitor de comprovante e microfone da gaveta e da pagina', () => {
    const { unmount } = render(<AiCopilotDrawer />);
    expect(screen.queryByText(/Escanear Cupom/i)).toBeNull();
    expect(screen.queryByText(/Falar/i)).toBeNull();
    expect(screen.queryByPlaceholderText(/Gastei 120/i)).toBeNull();
    unmount();

    render(<AiPage />);
    expect(screen.queryByText(/Escanear Cupom/i)).toBeNull();
    expect(screen.queryByText(/transcrição por voz/i)).toBeNull();
    expect(screen.queryByPlaceholderText(/Gastei 120/i)).toBeNull();
  });

  it('E3-BDD-09 e E3-BDD-10 (E3-CA-09): cancelar confirmacao mantem historico; erro na API mantem historico e previas pendentes', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');

    // E3-BDD-10: usuario cancela confirmacao na gaveta
    confirmSpy.mockReturnValueOnce(false);
    const { unmount } = render(<AiCopilotDrawer />);
    fireEvent.click(screen.getByTitle(/Reiniciar diálogo/i));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(api.clearIaConversationHistory).not.toHaveBeenCalled();
    expect(useAppStore.getState().aiMessages).toHaveLength(1);
    unmount();

    // E3-BDD-09: usuario confirma na pagina, mas API falha -> erro e historico/previas mantidos
    confirmSpy.mockReturnValueOnce(true);
    (api.clearIaConversationHistory as any).mockRejectedValueOnce(new Error('Falha de rede'));
    render(<AiPage />);
    fireEvent.click(screen.getByRole('button', { name: /Nova Conversa/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(useAppStore.getState().aiMessages).toHaveLength(1);
    expect(useAppStore.getState().aiMessages[0].previas).toHaveLength(1);

    confirmSpy.mockRestore();
  });

  it.each([
    ['gaveta', true, 'Compartilhado na conta conjunta', () => render(<AiCopilotDrawer />)],
    ['gaveta', false, 'Privado (não compartilhado)', () => render(<AiCopilotDrawer />)],
    ['pagina', true, 'Compartilhado na conta conjunta', () => render(<AiPage />)],
    ['pagina', false, 'Privado (não compartilhado)', () => render(<AiPage />)],
  ])('E3-BDD-15 e E3-BDD-16 (E3-CA-13 / OBS-05): linha de compartilhamento usa col-span-1 sm:col-span-2 (%s, compartilhado=%s)', (_onde, compartilhado, texto, renderizar) => {
    useAppStore.setState({
      aiMessages: [
        {
          id: 'msg-comp',
          role: 'assistant',
          content: 'Previa.',
          timestamp: '2026-12-30T23:00:00.000Z',
          previas: [{ ...previaPadrao, compartilhado } as any],
        },
      ],
    });
    renderizar();
    const linhaTexto = screen.getByText(texto);
    const linhaContainer = linhaTexto.parentElement as HTMLElement;
    const classes = linhaContainer.className.split(' ');
    expect(classes).toContain('col-span-1');
    expect(classes).toContain('sm:col-span-2');
    expect(classes).not.toContain('col-span-2');
  });

  it('E3-BDD-11, E3-BDD-17 e E3-BDD-18 (E3-CA-10 e E3-CA-14 / OBS-06): acessibilidade, categoria Geral com aviso e categoria informada sem aviso', () => {
    const { unmount } = render(<AiCopilotDrawer />);
    const region = screen.getByRole('region', { name: /Prévia de ação/i });
    expect(region).toBeTruthy();
    expect(screen.getByText('Geral')).toBeTruthy();
    expect(screen.getByText(/Nenhuma categoria foi informada/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    unmount();

    useAppStore.setState({
      aiMessages: [
        {
          id: 'msg-cat',
          role: 'assistant',
          content: 'Previa.',
          timestamp: '2026-12-30T23:00:00.000Z',
          previas: [
            {
              ...previaPadrao,
              id: 'previa-mercado',
              categoria: 'Mercado',
              categoriaPadraoGeral: false,
              avisoCategoriaPadrao: null,
            } as any,
          ],
        },
      ],
    });
    render(<AiPage />);
    expect(screen.getByText('Mercado')).toBeTruthy();
    expect(screen.queryByText(/Nenhuma categoria foi informada/i)).toBeNull();
  });

  it('E3-BDD-20 (E3-CA-15): previa expirada ou perdida (404) ao confirmar ou cancelar informa mensagem educada e desabilita/remove botoes', async () => {
    const err404 = Object.assign(
      new Error('Previa de acao nao encontrada: ela expirou ou nao esta mais disponivel. Por favor, solicite uma nova previa no chat.'),
      { status: 404 },
    );
    (api.cancelIaAction as any).mockRejectedValueOnce(err404);

    render(<AiCopilotDrawer />);
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
    });
    expect(useAppStore.getState().aiMessages.at(-1)?.content).toMatch(/expirou|nao esta mais disponivel/i);
  });
});
