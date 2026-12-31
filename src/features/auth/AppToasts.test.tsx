import '@testing-library/jest-dom/vitest';
import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, render, screen, fireEvent } from '@testing-library/react';
import { toast } from 'sonner';
import { App } from '../../App';
import { useAuthStore } from '../../stores/useAuthStore';
import { useAppStore } from '../../stores/useAppStore';
import { useReleaseStore } from '../../stores/useReleaseStore';

// Telas pesadas não são necessárias para verificar as notificações.
vi.mock('../../features/dashboard/DashboardOverview', () => ({ DashboardOverview: () => <div>Dashboard de teste</div> }));
vi.mock('../../components/layout/Sidebar', () => ({ Sidebar: () => null }));
vi.mock('../../components/layout/Header', () => ({ Header: () => null }));
vi.mock('../../components/layout/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('../../components/layout/CommandMenu', () => ({ CommandMenu: () => null }));
vi.mock('../../features/ai-copilot/AiCopilotDrawer', () => ({ AiCopilotDrawer: () => null }));
vi.mock('../../features/expenses/ExpenseDrawerForm', () => ({ ExpenseDrawerForm: () => null }));
vi.mock('../../components/common/ReleaseNotesModal', () => ({ ReleaseNotesModal: () => null }));

const toasters = () => Array.from(document.querySelectorAll('section[aria-label^="Notifications"]'));

describe('CA-11 / BDD-16 - notificações na tela de login e após autenticar', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({
      token: null,
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isCheckingSession: false,
      error: null,
      loadSession: vi.fn().mockResolvedValue(undefined),
      login: vi.fn().mockRejectedValue(new Error('Credenciais inválidas')),
    });
    useAppStore.setState({
      activeTab: 'dashboard',
      loadApiData: vi.fn().mockResolvedValue(undefined) as any,
    });
    useReleaseStore.setState({ checkReleaseStatus: vi.fn().mockResolvedValue(undefined) });
  });

  afterEach(() => {
    act(() => {
      toast.dismiss();
    });
    cleanup();
  });

  it('exibe a mensagem de erro na tela de login quando a senha está incorreta', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/E-mail/i), { target: { value: 'usuario@exemplo.com' } });
    fireEvent.change(screen.getByLabelText(/Senha de Acesso/i), { target: { value: 'senha-incorreta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Acessar Plataforma' }));

    const erros = await screen.findAllByText('Credenciais inválidas');
    expect(erros).toHaveLength(1);
    expect(erros[0]).toBeVisible();
    expect(toasters()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Acessar Plataforma' })).toBeInTheDocument();
  });

  it('mantém um único Toaster quando o usuário está autenticado, sem duplicar a notificação', async () => {
    render(<App />);
    act(() => {
      useAuthStore.setState({ isAuthenticated: true });
    });
    expect(await screen.findByText('Dashboard de teste')).toBeInTheDocument();
    expect(toasters()).toHaveLength(1);
    act(() => {
      toast.success('Notificação única');
    });
    expect(await screen.findAllByText('Notificação única')).toHaveLength(1);
    const listas = document.querySelectorAll('[data-sonner-toaster]');
    expect(listas).toHaveLength(1);
    const toaster = listas[0];
    expect(toaster.getAttribute('data-x-position')).toBe('right');
    expect(toaster.getAttribute('data-y-position')).toBe('top');
    expect(toaster.getAttribute('data-sonner-theme')).toBe('dark');

    act(() => {
      useAuthStore.setState({ isAuthenticated: false });
    });
    expect(await screen.findByRole('button', { name: 'Acessar Plataforma' })).toBeInTheDocument();
    expect(toasters()).toHaveLength(1);
  });
});
