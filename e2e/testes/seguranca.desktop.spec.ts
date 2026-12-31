import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, expect } from '../suporte/fixtures';
import { validarPerfil, urlLocalValida, exigirContaPermitida } from '../suporte/ambiente.mjs';
import { executarPlaywrightProvocacao, executarSuite } from '../suporte/processos';

const local = () => ({ E2E_BASE_URL: process.env.E2E_BASE_URL, E2E_API_URL: process.env.E2E_API_URL });

const casosInvalidos: { campo: 'E2E_BASE_URL' | 'E2E_API_URL'; valor: string | undefined; nome: string }[] = [
  { campo: 'E2E_BASE_URL', valor: 'https://nossosaldo-preview.vercel.app', nome: 'frontend em preview da Vercel' },
  { campo: 'E2E_API_URL', valor: 'https://nossosaldo-api.onrender.com', nome: 'API no Render' },
  { campo: 'E2E_API_URL', valor: 'http://localhost.example.com:10000', nome: 'host parecido com localhost' },
  { campo: 'E2E_API_URL', valor: 'http://192.168.0.10:10000', nome: 'IP de rede local' },
  { campo: 'E2E_BASE_URL', valor: 'http://localhost@example.com', nome: 'localhost como usuário da URL' },
  { campo: 'E2E_BASE_URL', valor: undefined, nome: 'frontend ausente' },
  { campo: 'E2E_API_URL', valor: 'endereco-invalido', nome: 'API com endereço inválido' },
];

for (const caso of casosInvalidos) {
  test(`configuração recusada antes de qualquer requisição: ${caso.nome}`, () => {
    const r = executarSuite({ ...local(), [caso.campo]: caso.valor });
    expect(r.status).not.toBe(0);
    expect(r.saida).toContain(caso.campo);
    expect(r.saida).toContain('antes de qualquer requisição');
    expect(r.saida).not.toContain('Pré-condições OK');
  });
}

test('destinos locais permitidos: localhost, 127.0.0.1 e [::1]', () => {
  for (const url of ['http://localhost:5196', 'http://127.0.0.1:5196', 'http://[::1]:5196', 'https://localhost']) {
    expect(urlLocalValida(url), url).toBe(true);
  }
  const r = executarSuite(local());
  expect(r.status, r.saida).toBe(0);
});

test('ambiente indisponível falha em até 30 segundos indicando ./ns-local up', () => {
  const r = executarSuite({ E2E_BASE_URL: 'http://127.0.0.1:9', E2E_API_URL: 'http://127.0.0.1:9' });
  expect(r.status).not.toBe(0);
  expect(r.duracaoMs).toBeLessThan(30_000);
  expect(r.saida).toContain('não responde');
  expect(r.saida).toContain('./ns-local up');
});

test('credenciais ausentes abortam indicando a origem esperada, sem exibir conteúdo', () => {
  const r = executarSuite({ ...local(), E2E_CREDENCIAIS_ARQUIVO: path.join(os.tmpdir(), 'e2e-credenciais-inexistentes.txt'), E2E_SENHA_CASAL_1: undefined, E2E_SENHA_CASAL_2: undefined, E2E_SENHA_SOLO: undefined });
  expect(r.status).not.toBe(0);
  expect(r.saida).toContain('Credenciais de teste ausentes');
  expect(r.saida).toContain('credenciais-teste-equipe.txt');
});

test('conta de administrador ou fora das três permitidas é recusada antes do login', () => {
  expect(() => exigirContaPermitida('admin.joao@example.com')).toThrow(/Somente as três contas/);
  expect(() => exigirContaPermitida('outra.pessoa@example.com')).toThrow(/Somente as três contas/);
  const arquivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-cred-')), 'credenciais.txt');
  fs.writeFileSync(arquivo, 'email: casal.equipe1@example.com\n  senha: x\nemail: admin.joao@example.com\n  senha: y\n', { mode: 0o600 });
  const r = executarSuite({ ...local(), E2E_CREDENCIAIS_ARQUIVO: arquivo, E2E_SENHA_CASAL_1: undefined, E2E_SENHA_CASAL_2: undefined, E2E_SENHA_SOLO: undefined });
  fs.rmSync(path.dirname(arquivo), { recursive: true, force: true });
  expect(r.status).not.toBe(0);
  expect(r.saida).toContain('conta não permitida');
  expect(r.saida).not.toContain('senha: y');
});

test('perfil ADMIN, ausente ou de conta não permitida é recusado', () => {
  expect(validarPerfil({ perfil: 'ADMIN', email: 'solo.equipe@example.com' })).toMatch(/Perfil recusado/);
  expect(validarPerfil({ email: 'solo.equipe@example.com' })).toMatch(/ausente/);
  expect(validarPerfil(null)).toMatch(/não retornado/);
  expect(validarPerfil({ perfil: 'USUARIO', email: 'admin.joao@example.com' })).toMatch(/não está entre/);
  expect(validarPerfil({ perfil: 'USUARIO', email: 'solo.equipe@example.com' }, 'solo.equipe@example.com')).toBeNull();
});

test('guardas do navegador bloqueiam destino externo, redirecionamento externo, escrita inesperada e perfil ADMIN', () => {
  const r = executarPlaywrightProvocacao(['--project=provocacoes']);
  expect(r.status, r.saida).not.toBe(0);
  for (const trecho of [
    'requisição externa bloqueada para o host: nossosaldo-api.onrender.com',
    'escrita bloqueada: POST /api/v2/gastos',
    'Perfil recusado',
    'escrita bloqueada: POST /api/v2/login (conta não permitida)',
  ]) {
    expect(r.saida, trecho).toContain(trecho);
  }
  // O redirecionamento para example.com é bloqueado antes de sair; o registro informa o host bloqueado.
  expect(r.saida).toMatch(/(redirecionamento externo|requisição externa) bloquead[oa] para o host: example\.com/);
  expect(r.saida).toMatch(/fonte visual.*bloqueada|fonts\.googleapis\.com/);
});
