import '@testing-library/jest-dom/vitest';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Header } from './Header';
import { useAuthStore } from '../../stores/useAuthStore';
import { useAppStore } from '../../stores/useAppStore';
import * as api from '../../services/api';

describe('Header responsivo (BUG-01 / CA-11, CA-17, CA-18)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      token: 'jwt-token',
      isAuthenticated: true,
      user: { id: 'ana-1', nome: 'Ana Silva', email: 'ana@example.com', perfil: 'USUARIO', possuiFotoPerfil: false, fotoPerfilAtualizadaEm: null },
    });
    useAppStore.setState({
      selectedCompetencia: '2026-12',
      dateFilterMode: 'month',
      customStartDate: null,
      customEndDate: null,
      isExpenseDrawerOpen: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('usa layout compacto no celular e preserva o espaçamento do desktop', () => {
    render(<Header />);
    const header = screen.getByRole('banner');
    expect(header).toHaveClass('max-md:gap-1.5', 'max-md:px-2.5', 'px-4', 'md:px-6');

    const account = screen.getByRole('button', { name: 'Abrir Minha Conta' });
    expect(account).toHaveClass('shrink-0', 'h-9', 'w-9', 'md:hidden');

    const actions = account.parentElement!;
    expect(actions).toHaveClass('max-md:shrink-0', 'max-md:gap-1.5', 'gap-2');

    const filter = screen.getByLabelText('Mês anterior').parentElement!.parentElement!.parentElement!;
    expect(filter).toHaveClass('max-md:min-w-0', 'max-md:flex-1');

    const short = screen.getByText('Dez/2026');
    const full = screen.getByTitle(/Selecionar mês ou personalizar/i).querySelector('[data-periodo="completo"]');
    expect(short).toHaveClass('md:hidden', 'whitespace-nowrap');
    expect(full).toHaveClass('hidden', 'md:inline');
    expect(full).toHaveTextContent('Dezembro de 2026');
    expect(screen.getByRole('button', { name: /Dezembro de 2026/ })).toBeInTheDocument();

    for (const name of ['Mês anterior', 'Próximo mês', 'Abrir Minha Conta', 'Novo Lançamento']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getByTitle(/Privacidade|Revelar Valores/)).toBeInTheDocument();
    expect(screen.getByTitle('Alternar Tema')).toBeInTheDocument();
  });

  it('mantém o novo lançamento acessível por nome e abre o formulário', () => {
    const openNewExpense = vi.fn();
    useAppStore.setState({ openNewExpense });
    render(<Header />);

    const button = screen.getByRole('button', { name: 'Novo Lançamento' });
    expect(button).toHaveAttribute('title', 'Novo Lançamento');
    expect(button).toHaveClass('max-sm:h-9', 'max-sm:w-9', 'max-sm:p-0');
    fireEvent.click(button);
    expect(openNewExpense).toHaveBeenCalledTimes(1);
  });

  it('compacta o intervalo personalizado no celular e mantém o período completo para leitores de tela', () => {
    useAppStore.setState({
      dateFilterMode: 'custom',
      customStartDate: '2026-12-01',
      customEndDate: '2026-12-31',
    });
    render(<Header />);

    expect(screen.getByText('01/12 – 31/12')).toHaveClass('md:hidden');
    expect(screen.getByRole('button', { name: '01/12/2026 até 31/12/2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para visualização por mês' }));
    expect(screen.getByText('Dez/2026')).toBeInTheDocument();
  });

  it('fecha Minha Conta com Esc, devolve o foco ao botão e descarta a foto não salva (OBS-01)', async () => {
    const upload = vi.spyOn(api, 'uploadProfilePhoto');
    const createUrl = URL.createObjectURL;
    const revokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:preview-esc');
    URL.revokeObjectURL = vi.fn();

    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        setTimeout(() => this.onload?.(), 0);
      }
    }
    vi.stubGlobal('Image', MockImage);

    try {
      fireEvent.keyDown(document, { key: 'Escape' });
      render(<Header />);
      const account = screen.getByRole('button', { name: 'Abrir Minha Conta' });
      account.focus();
      fireEvent.click(account);
      expect(screen.getByText('Dados e Perfil da Conta')).toBeInTheDocument();

      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const file = new File([bytes], 'foto.png', { type: 'image/png' });
      fireEvent.change(screen.getByLabelText('Selecionar foto de perfil'), { target: { files: [file] } });
      await screen.findByText('Pré-visualização e recorte quadrado');

      fireEvent.keyDown(screen.getByLabelText(/Zoom/), { key: 'Enter' });
      expect(screen.getByText('Dados e Perfil da Conta')).toBeInTheDocument();

      fireEvent.keyDown(screen.getByLabelText(/Zoom/), { key: 'Escape' });
      await waitFor(() => expect(screen.queryByText('Dados e Perfil da Conta')).not.toBeInTheDocument());
      expect(account).toHaveFocus();
      expect(upload).not.toHaveBeenCalled();

      fireEvent.click(account);
      expect(screen.getByText('Dados e Perfil da Conta')).toBeInTheDocument();
      expect(screen.queryByText('Pré-visualização e recorte quadrado')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Adicionar foto' })).toBeInTheDocument();
      await act(async () => {});
    } finally {
      vi.unstubAllGlobals();
      URL.createObjectURL = createUrl;
      URL.revokeObjectURL = revokeUrl;
    }
  });
});
