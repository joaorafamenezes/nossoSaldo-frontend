import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UserSettingsModal } from './UserSettingsModal';
import { useAuthStore } from '../../stores/useAuthStore';
import { useAppStore } from '../../stores/useAppStore';
import * as api from '../../services/api';

vi.mock('../../services/api', async () => {
  const actual = await vi.importActual<typeof import('../../services/api')>('../../services/api');
  return {
    ...actual,
    getIaConfiguration: vi.fn().mockResolvedValue({ configurada: true, provedor: 'openai', modelo: 'gpt-4.1-mini' }),
    saveIaConfiguration: vi.fn().mockResolvedValue({ configurada: true, provedor: 'openai', modelo: 'gpt-4o' }),
    removeIaConfiguration: vi.fn().mockResolvedValue({ configurada: false }),
    askIa: vi.fn(),
  };
});

describe('Assistente IA E1 — Configuracao e Erros no Chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('E1-CA-08 / E1-BDD-09: ADMIN visualiza apenas OpenAI com os 3 modelos permitidos e salva gpt-4o', async () => {
    useAuthStore.setState({
      token: 'fake-token',
      user: { id: 'admin-1', nome: 'Admin', email: 'admin@test.com', perfil: 'ADMIN' } as any,
    });
    useAppStore.setState({
      iaConfig: { provedor: 'openai', modelo: 'gpt-4.1-mini', apiKeyCadastrada: true },
    });

    render(<UserSettingsModal isOpen={true} onClose={vi.fn()} defaultTab="ai" />);

    expect(screen.getByText('OpenAI')).toBeTruthy();
    expect(screen.queryByText('Google Gemini')).toBeNull();
    expect(screen.queryByText('Claude (Anthropic)')).toBeNull();
    expect(screen.queryByText('Groq LPU')).toBeNull();
    expect(screen.queryByText('Ollama (Local)')).toBeNull();

    expect(screen.getByText('GPT-4.1 Mini')).toBeTruthy();
    expect(screen.getByText('GPT-4o (Omni)')).toBeTruthy();
    expect(screen.getByText('GPT-4o Mini')).toBeTruthy();

    fireEvent.click(screen.getByText('GPT-4o (Omni)'));
    const saveBtn = screen.getByRole('button', { name: /Salvar/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.saveIaConfiguration).toHaveBeenCalledWith(
        'fake-token',
        expect.objectContaining({ provedor: 'openai', modelo: 'gpt-4o' }),
      );
    });
  });

  it('E1-CA-07: usuario comum ve apenas o status sem formulario de configuracao/remocao', async () => {
    useAuthStore.setState({
      token: 'fake-token',
      user: { id: 'user-1', nome: 'Ana', email: 'ana@test.com', perfil: 'USUARIO' } as any,
    });
    useAppStore.setState({
      iaConfig: { provedor: 'openai', modelo: 'gpt-4.1-mini', apiKeyCadastrada: true },
    });

    render(<UserSettingsModal isOpen={true} onClose={vi.fn()} defaultTab="ai" />);

    expect(screen.queryByRole('button', { name: /Salvar/i })).toBeNull();
    expect(screen.queryByText('Google Gemini')).toBeNull();
  });

  it('E1-CA-21 / E1-BDD-29: erro do provedor exibe mensagem clara no chat sem alterar dados', async () => {
    localStorage.setItem('@NossoSaldo:token', 'fake-token');
    vi.mocked(api.askIa).mockRejectedValueOnce(new Error('A consulta excedeu o tempo maximo permitido.'));
    const initialExpenses = [{ id: 'g-1', descricao: 'Luz', valor: 100 }] as any;
    useAppStore.setState({ aiMessages: [], expenses: initialExpenses, isAiResponding: false });

    await useAppStore.getState().sendAiUserMessage('Quanto gastei este mes?');

    const state = useAppStore.getState();
    expect(state.isAiResponding).toBe(false);
    expect(state.expenses).toEqual(initialExpenses);
    expect(state.aiMessages[state.aiMessages.length - 1]?.content).toContain('tempo maximo permitido');
  });
});
