import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProfilePhotoSection } from './ProfilePhotoSection';
import { useAuthStore } from '../../stores/useAuthStore';
import { useProfilePhotoStore } from '../../stores/useProfilePhotoStore';
import * as api from '../../services/api';
import * as photoLib from '../../lib/profilePhoto';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('ProfilePhotoSection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useProfilePhotoStore.getState().clearAllPhotos();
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

  it('mostra Adicionar foto e oculta Excluir foto quando usuario nao tem foto (CA-01, BDD-01)', () => {
    render(<ProfilePhotoSection resetTrigger="open-account" />);

    expect(screen.getByRole('button', { name: /Adicionar foto/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir foto/i })).not.toBeInTheDocument();
    expect(screen.getByText(/JPEG\/JPG, PNG ou WebP/i)).toBeInTheDocument();
    expect(screen.getByText(/5 MB/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/Selecionar foto de perfil/i) as HTMLInputElement;
    expect(input.multiple).toBe(false); // CA-02, BDD-02

    const img = screen.getByAltText(/Foto de perfil de Ana Silva/i);
    expect(img).toBeInTheDocument();
  });

  it('exibe Trocar foto e Excluir foto quando usuario ja tem foto e permite cancelar/confirmar exclusao (CA-01, CA-08, BDD-13, BDD-14)', async () => {
    useAuthStore.setState({
      token: 'jwt-token',
      isAuthenticated: true,
      user: {
        id: 'ana-1',
        nome: 'Ana Silva',
        email: 'ana@example.com',
        perfil: 'USUARIO',
        possuiFotoPerfil: true,
        fotoPerfilAtualizadaEm: '2026-12-29T12:00:00.000Z',
      },
    });

    const deleteSpy = vi.spyOn(api, 'deleteProfilePhoto').mockResolvedValue({
      possuiFotoPerfil: false,
      fotoPerfilAtualizadaEm: null,
    });
    vi.spyOn(api, 'fetchProfilePhotoBlob').mockResolvedValue(null);

    render(<ProfilePhotoSection resetTrigger="open-account" />);

    expect(screen.getByRole('button', { name: /Trocar foto/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Excluir foto/i }));
    expect(screen.getByText(/imagem padrão voltará a ser exibida/i)).toBeInTheDocument();

    // Cancelar mantem foto (BDD-14)
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user?.possuiFotoPerfil).toBe(true);

    // Confirmar exclui foto (BDD-13)
    fireEvent.click(screen.getByRole('button', { name: /Excluir foto/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar exclusão/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('jwt-token');
      expect(useAuthStore.getState().user?.possuiFotoPerfil).toBe(false);
    });
  });

  it('recusa arquivo invalido sem chamar API (CA-03, BDD-05)', async () => {
    const uploadSpy = vi.spyOn(api, 'uploadProfilePhoto');
    render(<ProfilePhotoSection resetTrigger="open-account" />);

    const input = screen.getByLabelText(/Selecionar foto de perfil/i);
    const badFile = new File(['GIF89a'], 'animacao.gif', { type: 'image/gif' });
    fireEvent.change(input, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Formato de arquivo não aceito/i);
    });
    expect(uploadSpy).not.toHaveBeenCalled();
  });

  it('exibe erro quando a API falha ao excluir e mantem foto anterior (CA-15, BDD-24)', async () => {
    useAuthStore.setState({
      token: 'jwt-token',
      isAuthenticated: true,
      user: {
        id: 'ana-1',
        nome: 'Ana Silva',
        email: 'ana@example.com',
        perfil: 'USUARIO',
        possuiFotoPerfil: true,
        fotoPerfilAtualizadaEm: '2026-12-29T12:00:00.000Z',
      },
    });
    vi.spyOn(api, 'fetchProfilePhotoBlob').mockResolvedValue(null);
    vi.spyOn(api, 'deleteProfilePhoto').mockRejectedValue(new Error('Falha de conexão'));

    render(<ProfilePhotoSection resetTrigger="open-account" />);
    fireEvent.click(screen.getByRole('button', { name: /Excluir foto/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar exclusão/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Falha de conexão/i);
    });
    expect(useAuthStore.getState().user?.possuiFotoPerfil).toBe(true);
  });

  it('descarta selecao ao trocar de aba (resetTrigger) (CA-04, BDD-08)', async () => {
    vi.spyOn(photoLib, 'validateProfilePhotoFile').mockResolvedValue({ valid: true, detectedMime: 'image/png' });
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    URL.revokeObjectURL = vi.fn();

    const OrigImage = globalThis.Image;
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        setTimeout(() => this.onload?.(), 0);
      }
    }
    (globalThis as any).Image = MockImage;

    try {
      const { rerender } = render(<ProfilePhotoSection resetTrigger="true-account" />);
      const input = screen.getByLabelText(/Selecionar foto de perfil/i);
      const validFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'ana.png', { type: 'image/png' });
      fireEvent.change(input, { target: { files: [validFile] } });

      await waitFor(() => {
        expect(screen.getByText(/Pré-visualização e recorte quadrado/i)).toBeInTheDocument();
      });

      // Troca de aba -> descarta preview
      rerender(<ProfilePhotoSection resetTrigger="true-security" />);
      await waitFor(() => {
        expect(screen.queryByText(/Pré-visualização e recorte quadrado/i)).not.toBeInTheDocument();
      });
    } finally {
      globalThis.Image = OrigImage;
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });
});
