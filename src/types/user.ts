export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil?: 'ADMIN' | 'USUARIO';
  avatarUrl?: string;
  possuiFotoPerfil?: boolean;
  fotoPerfilAtualizadaEm?: string | null;
  emailVerifiedAt?: string | null;
  contaConjuntaAtiva?: boolean;
  parceiroNome?: string;
  parceiroEmail?: string;
}

export interface ContaConjuntaMembro {
  id: string;
  nome: string;
  email?: string;
  possuiFotoPerfil?: boolean;
  fotoPerfilAtualizadaEm?: string | null;
}

export interface ContaConjuntaInfo {
  id: string;
  nomeConta: string;
  usuario1: ContaConjuntaMembro;
  usuario2: ContaConjuntaMembro;
  proporcaoDivisao: number;
  totalCompartilhadoMes: number;
  totalPagoUsuario1: number;
  totalPagoUsuario2: number;
  saldoAjuste: {
    devedorId: string;
    credorId: string;
    valor: number;
  };
}
