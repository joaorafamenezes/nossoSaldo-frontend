# NossoSaldo Frontend

Aplicacao web do NossoSaldo, construida com React e Vite. Ela consome a API NossoSaldo para login, cadastro, validacao de email, gastos, cartoes, faturas, contas conjuntas e relatorios financeiros.

## Stack

- React 19
- Vite
- CSS modularizado em `src/App.css` e `src/index.css`
- Cliente HTTP em `src/services/api.js`

## Scripts

```bash
npm run dev      # inicia o servidor Vite local
npm run build    # gera build de producao
npm run lint     # executa ESLint
npm test         # executa os testes unitarios com Vitest
npm run preview  # serve o build localmente
```

## CI

O workflow `.github/workflows/ci.yml` executa automaticamente em pushes para `main`, `master` e `developer`, e em pull requests. Ele instala as dependencias com `npm ci`, executa lint, testes unitarios e gera o build de producao.

Os testes usam Vitest e Testing Library. A suíte cobre os contratos principais do cliente HTTP e interações críticas do assistente financeiro, incluindo envio por Enter, quebra de linha com Shift+Enter e estado de carregamento.

## Variaveis de ambiente

Configure a URL da API quando necessario:

```env
VITE_API_URL="http://localhost:10000"
```

Quando `VITE_API_URL` nao e informado, o frontend usa a configuracao padrao definida em `src/services/api.js`.

## Regras de UX e negocio no frontend

- Novo gasto exige data de vencimento.
- Ao selecionar um cartao de credito em um novo lancamento, o vencimento sugerido considera a data atual e o dia de fechamento do cartao: antes ou no fechamento, sugere a fatura em aberto; depois do fechamento, sugere a proxima fatura. A sugestao permanece editavel.
- Ao alterar `Vencimento`, o campo `Competencia` acompanha automaticamente o mes/ano do vencimento.
- Exemplo: vencimento `2026-08-17` define competencia `2026-08` na tela e envia `2026-08-01` para a API.
- O botao de redefinicao de senha fica disponivel no fluxo publico de recuperacao, nao no menu autenticado do dashboard.
- Em lancamentos parcelados com parcela pendente no mes vigente, clicar em `Pagar` no card PAI abre diretamente a confirmacao e efetua o pagamento da parcela correspondente ao mes vigente, sem exigir a expansao da listagem de parcelas filhas.
- Campo de Observações: No cadastro (`CT001`) e na edição (`CT002`) de lançamentos, é disponibilizado um campo `textarea` para detalhar especificidades do registro. O valor informado é persistido na base existente (`Gasto.observacao`) e exibido durante as consultas nas visualizações de acordeão por categoria, grade e tabela.
- Confirmação de Exclusão de Lançamentos (`CT001`): Ao clicar no botão de exclusão de gastos e receitas, é exibido modal customizado de confirmação com mensagem explícita, detalhamento do registro e opções para confirmar a exclusão ou voltar atrás sem remover nada. Ao confirmar, o modal gerencia feedback de carregamento assíncrono (`Excluindo...`), desabilita cliques concorrentes e remove o registro de forma otimista da interface. Há suporte completo para exclusão de lançamentos únicos, parcelados e também recorrentes projetados virtualmente (`virtual-{recorrenciaId}-{mesKey}`). A funcionalidade de ações/seleção em massa (`ENABLE_BATCH_ACTIONS`) encontra-se temporariamente desabilitada/oculta da interface a pedido do usuário, com suporte preservado na arquitetura.
- **Otimização de UI/UX na Listagem Principal**: O label redundante de `Competência: MM/AAAA` foi removido dos cards de lançamentos da tela principal (`ExpenseCategoryAccordion`, `ExpenseGrid` e `ExpenseTable`), reduzindo o ruído visual e a carga cognitiva, uma vez que o período/mês já está ativamente selecionado no filtro global do topo da aplicação. O detalhamento completo da competência permanece acessível ao abrir o formulário/drawer de detalhes e edição do lançamento.
- **Conciliação e Conformidade de Faturas de Cartão (`CT001` e `CT002`)**:
  - A fatura emitida pela instituição bancária é uma unidade indivisível que consolida todos os lançamentos cobrados no cartão durante aquele ciclo de faturamento (incluindo compras de ambos os titulares em contas conjuntas e parcelas já quitadas antecipadamente).
  - Na tela de **Gastos & Receitas**, ao filtrar por um cartão específico, o sistema exibe o `CardInvoiceReconciliationBanner` (`data-testid="card-reconciliation-banner"`). Se houver filtros restritivos ativos (como responsável específico ou status `pendente`) que ocultem itens da fatura, o banner indica com clareza o subtotal filtrado (ex: R$ 482,43) em relação à fatura total do cartão (ex: R$ 672,43), e disponibiliza o botão "Ver Fatura Completa" para redefinir os filtros e alinhar a visualização com a fatura oficial.
- **Monitoramento de Próximos Vencimentos na Tela Principal (Dashboard - CT001 e CT002)**:
  - No widget "Próximos Vencimentos" (`UpcomingBillsTimeline`), em caso de faturas de cartão de crédito ou compras parceladas, o monitoramento prioriza a data de vencimento da fatura/parcela (`resolveFaturaDueDate`) e o valor individual da parcela, eliminando o comportamento que travava na data e no valor total do registro pai ("resultado do todo").
  - **CT001 (Fatura Vencida)**: Se houver parcelas vencidas em algum registro, elas são priorizadas cronologicamente (as mais distantes da data atual no passado aparecem no topo) para chamar a atenção imediata do usuário sobre pendências atrasadas.
  - **CT002 (Fatura Não Vencida, mas Próxima de Vencer)**: Parcelas e faturas programadas para os próximos dias compõem o top 5 ordenadas cronologicamente pela proximidade de vencimento.
  - Ao interagir com o botão de pagamento no widget, se for uma parcela, a quitação é direcionada especificamente para aquela parcela (`toggleInstallmentStatus`), sem liquidar indevidamente o parcelamento inteiro.
- **Fluxo de Acesso e Login Deliberado (`CT001`)**:
  - Na tela principal de acesso/login (`AuthPage`), os campos de e-mail e senha são renderizados habilitados e editáveis, e o botão de submissão "Acessar Plataforma" é apresentado em estado ocioso e desbloqueado (sem "Carregando..." ou spinner).
  - O botão gerencia seu estado de submissão de forma local (`isSubmitting`) e desacoplada do store global, enquanto o `useAuthStore` separa a verificação de sessão em segundo plano (`isCheckingSession`) do carregamento de login.
  - Elimina qualquer acionamento automático ou visual de carregamento na inicialização da página no navegador, permitindo que o usuário informe o e-mail e senha e clique deliberadamente no botão de acesso à plataforma.
- **Fluxo de Caixa & Evolução do Mês (`CashflowChart`)**:
  - O gráfico de fluxo de caixa consolida receitas e despesas acumuladas ao longo da competência utilizando `getExpensesForCompetence`, garantindo que salários e receitas recorrentes contínuas (mesmo criadas em meses anteriores) e parcelamentos a receber sejam plenamente contabilizados.
  - A data de ocorrência efetiva (`getEffectiveExpenseDueDate` e `resolveFaturaDueDate`) e os valores individuais de parcelas e recorrências (`getEffectiveExpenseValue`) regem o momento exato em que o recurso entra ou sai do fluxo.
  - O horizonte de marcos cobre desde o início até o último dia do mês (dias 5, 10, 15, 20, 25 e o último dia do mês vigente: 28, 29, 30 ou 31), eliminando truncamentos que ocultavam receitas nos dias 29 a 31, com suporte responsivo a quinzenas e períodos personalizados.
- **Novo Lançamento Global em Qualquer Tela (`CT001`)**:
  - O modal/drawer de criação e edição de lançamentos (`ExpenseDrawerForm`) foi desacoplado e elevado para o nível raiz da aplicação (`App.tsx`), tornando-o globalmente disponível independentemente da tela ativa em que o usuário esteja navegando.
  - O usuário pode realizar novos lançamentos diretamente a partir do **Dashboard 360°**, **Categorias**, **Cartões & Faturas**, **Copilot com IA**, **Conta Conjunta** ou **Mercado**, sem a necessidade de interromper sua atividade para navegar até a aba de Gastos.
  - Pontos de acesso universais foram disponibilizados no cabeçalho global (`Header`), na barra lateral desktop (`Sidebar`), na paleta de comandos (`⌘K` / `CommandMenu`), no topo do Dashboard, na gestão de Categorias (com pré-seleção inteligente) e em Cartões (com pré-seleção e cálculo automático do vencimento da fatura).
  - Ao salvar o lançamento, a mutação persiste no banco de dados através da API, atualiza o cache e a store global em tempo real e mantém o usuário na tela atual com todos os indicadores e métricas atualizados instantaneamente.

## Testes E2E com Playwright

A suíte E2E fica em `e2e/` e é separada dos testes unitários: `npm test` (Vitest) não coleta os arquivos de `e2e/`, e `npm run test:e2e` não executa o Vitest. Ela roda em Chromium headless, nos projetos `desktop-1280` (1280×800) e `mobile-360` (360×800), contra um ambiente ns-local **já iniciado**. A suíte não inicia, não encerra, não reseta e não popula o ambiente, e é somente leitura.

### Instalação

```bash
npm ci
npx playwright install chromium
```

### Ambiente local isolado

Use o ns-local da demanda, com os worktrees da API e do frontend na branch `test/e2e-playwright-fluxos-principais`. Não use o ambiente principal, que é compartilhado e pode estar em outra branch.

```bash
cd /workspace/projetos/nosso-saldo/local-env
./ns-local up test/e2e-playwright-fluxos-principais
./ns-local seed test/e2e-playwright-fluxos-principais   # somente se os dados de teste ainda não existirem
./ns-local status                                       # mostra a URL do proxy da demanda
```

### URLs e credenciais

- `E2E_BASE_URL`: URL do frontend, normalmente a URL do proxy mostrada pelo `./ns-local status`.
- `E2E_API_URL`: URL da API. Pelo proxy, é a mesma URL do frontend.
- As duas são obrigatórias e precisam ser HTTP/HTTPS em `localhost`, `127.0.0.1` ou `[::1]`. Qualquer outro destino, URL ausente ou inválida aborta a execução antes de qualquer requisição.
- As credenciais são lidas em tempo de execução do arquivo externo `/workspace/projetos/nosso-saldo/local-env/credenciais-teste-equipe.txt` (caminho configurável por `E2E_CREDENCIAIS_ARQUIVO`, absoluto e fora do repositório) ou das variáveis `E2E_SENHA_CASAL_1`, `E2E_SENHA_CASAL_2` e `E2E_SENHA_SOLO`. Nunca versione senhas.
- Somente as três contas comuns de teste são aceitas: `casal.equipe1@example.com`, `casal.equipe2@example.com` e `solo.equipe@example.com`. A conta de administrador é exclusiva do João e é recusada antes do login. Depois de cada login, o perfil retornado precisa ser `USUARIO`.

### Execução

```bash
export E2E_BASE_URL=http://localhost:5196   # use a URL do proxy da demanda
export E2E_API_URL=http://localhost:5196
npm run test:e2e                                   # suíte completa, nas duas larguras
npm run test:e2e -- --project=desktop-1280          # somente 1280×800
npm run test:e2e -- --project=mobile-360            # somente 360×800
npm run test:e2e -- --somente-preflight             # só a verificação inicial
```

Antes dos testes, a suíte confere as URLs, as credenciais, o `/health`, o frontend, o perfil das três contas e os dados do seed de dezembro/2026. Se o ambiente não responder, a mensagem indica `./ns-local up`; se o seed estiver ausente, indica `./ns-local seed`.

Durante os testes, requisições do navegador para destinos externos são bloqueadas e reprovam o teste, assim como redirecionamentos para fora do ambiente local. As fontes de `fonts.googleapis.com` e `fonts.gstatic.com` são bloqueadas sem reprovar, por serem apenas visuais. Escritas na API além do login são bloqueadas e reprovam o teste, exceto as respondidas por simulação no navegador (chat da IA e leitura das novidades). Nenhuma consulta de IA chega à API local nem à OpenAI. Ao final, a suíte compara lançamentos, cartões, contas conjuntas e históricos de IA com o estado inicial.

Execute uma suíte por vez, porque as contas de teste são compartilhadas. Não há novas tentativas automáticas.

### Relatório, traces e limpeza

- O relatório HTML fica em `e2e-artefatos/relatorio/` e abre com `npm run test:e2e:report`.
- Trace e captura de tela são guardados somente quando um teste falha, em `e2e-artefatos/resultados/`.
- A pasta `e2e-artefatos/` está no `.gitignore` e deve permanecer apenas na máquina local, porque traces podem conter credenciais de teste e tokens.
- Limpeza: `rm -rf e2e-artefatos`.

Os testes E2E não fazem parte do CI.

## Desenvolvimento local

```bash
npm install
npm run dev
```

Acesse o endereco exibido pelo Vite, normalmente `http://localhost:5173`.

## Build

```bash
npm run build
```

O build final fica em `dist/`.
