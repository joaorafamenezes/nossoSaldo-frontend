import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from './Header';
import { useAuthStore } from '../../stores/useAuthStore';

describe('Header mobile profile button (CA-11, CA-17, BDD-27)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      token: 'jwt-token',
      isAuthenticated: true,
      user: {
        id: 'ana-1',
        nome: 'Ana Silva',
        email: 'ana@example.com',
        perfil: 'USUARIO',
        possuiFotoPerfil: false,
        fotoPerfilAtualizadaEm: null,
      },
    });
  });

  it('exibe botao com a foto no Header para celular (md:hidden) que abre Minha Conta para usuario comum', () => {
    render(<Header />);

    const accountBtn = screen.getByRole('button', { name: /Abrir Minha Conta/i });
    expect(accountBtn).toBeInTheDocument();
    expect(accountBtn.className).toContain('md:hidden');

    fireEvent.click(accountBtn);
    expect(screen.getByText(/Dados e Perfil da Conta/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Adicionar foto/i })).toBeInTheDocument();
  });
});
