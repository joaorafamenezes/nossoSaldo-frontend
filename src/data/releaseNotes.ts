export interface ReleaseItem {
  type: 'feat' | 'fix' | 'improvement';
  badge: string;
  title: string;
  description: string;
}

export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  isLatest?: boolean;
  items: ReleaseItem[];
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '2.9.1',
    date: '31 de Dezembro de 2026',
    title: 'Aviso de erro na tela de login',
    isLatest: true,
    items: [
      {
        type: 'fix',
        badge: '✨ Experiência',
        title: 'Mensagem de erro ao entrar com dados incorretos',
        description:
          'Quando o e-mail ou a senha informados estiverem incorretos, a tela de login agora mostra uma mensagem explicando o problema, para que você possa conferir os dados e tentar novamente.',
      },
    ],
  },
  {
    version: '2.9.0',
    date: '30 de Dezembro de 2026',
    title: 'Assistente de IA mais cordial, transparente e estável',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '✨ Experiência',
        title: 'Atendimento pelo seu primeiro nome e respostas sem simulações',
        description:
          'O assistente agora trata você pelo primeiro nome de forma cordial e objetiva, sem respostas simuladas quando a sessão expira. Os recursos simulados de voz e leitura de cupom foram removidos para deixar o chat mais limpo e confiável.',
      },
      {
        type: 'improvement',
        badge: '⚡ Melhoria',
        title: 'Mais clareza nas prévias e proteção no histórico do chat',
        description:
          'As prévias de criação agora mostram a categoria do lançamento e avisam quando a categoria padrão "Geral" for usada, com layout aprimorado no celular. O campo do chat limita a 2.000 caracteres com aviso, e reiniciar a conversa pede confirmação antes de apagar o histórico.',
      },
    ],
  },
  {
    version: '2.8.0',
    date: '30 de Dezembro de 2026',
    title: 'Ações financeiras pelo chat com prévia e confirmação',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Prévia interativa com Confirmar e Cancelar antes de gravar',
        description:
          'Agora o assistente pode cadastrar, editar, pagar, reabrir ou excluir seus lançamentos, parcelas individuais, recorrências e faturas mostrando antes uma prévia clara com valor, data, escopo e compartilhamento. Nada é alterado até você clicar em Confirmar.',
      },
      {
        type: 'feat',
        badge: '⚡ Melhoria',
        title: 'Recorrências com escopos, parcelas individuais e fatura da conta conjunta',
        description:
          'Você pode editar ou excluir recorrências escolhendo somente este mês, deste mês em diante ou toda a série/vigências não pagas, pagar ou reabrir uma parcela específica e quitar ou reabrir a fatura do cartão do seu parceiro na conta conjunta ativa, sempre com confirmação.',
      },
    ],
  },
  {
    version: '2.7.0',
    date: '30 de Dezembro de 2026',
    title: 'Assistente financeiro de IA mais seguro e com novas consultas',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Novas consultas financeiras direto pelo chat',
        description:
          'Agora você pode perguntar ao assistente sobre evolução mensal, comparativo entre meses, quem gastou mais na conta conjunta, projeção anual, insights de gargalos, detalhes de um lançamento, recorrências (incluindo meses previstos) e dados da conta conjunta.',
      },
      {
        type: 'improvement',
        badge: '🛡️ Segurança',
        title: 'Mais proteção e privacidade nos seus dados financeiros',
        description:
          'O assistente consulta apenas os dados da sua conta e os lançamentos compartilhados na conta conjunta ativa, ocultando itens privados do parceiro na fatura e restringindo a configuração do provedor de IA (OpenAI) apenas a administradores.',
      },
    ],
  },
  {
    version: '2.6.0',
    date: '29 de Dezembro de 2026',
    title: 'Personalize sua conta com foto de perfil',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Adicione, ajuste e troque sua foto de perfil',
        description:
          'Em Minha Conta, agora você pode escolher uma foto (JPEG, PNG ou WebP até 5 MB), ajustar o enquadramento quadrado e o zoom na pré-visualização antes de salvar e trocar ou excluir quando quiser. Quem ainda não escolheu uma foto usa automaticamente a imagem padrão do NossoSaldo.',
      },
      {
        type: 'improvement',
        badge: '✨ Experiência',
        title: 'Identificação visual na Sidebar, Conta Conjunta e no celular',
        description:
          'Sua foto aparece imediatamente em Minha Conta, na barra lateral, nos cartões da Conta Conjunta (junto com a foto do seu parceiro ou parceira) e em um novo atalho no topo da tela no celular para abrir Minha Conta com um toque.',
      },
    ],
  },
  {
    version: '2.5.0',
    date: '28 de Dezembro de 2026',
    title: 'Escolha exatamente quais meses excluir em lançamentos recorrentes',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Exclusão de recorrências com escolha de escopo',
        description:
          'Ao excluir uma despesa ou receita recorrente em Categorias, Tabela, Grade ou no modal da categoria, agora você escolhe se deseja remover apenas este mês, deste mês em diante ou todas as vigências não pagas — sem correr o risco de apagar a série inteira sem querer.',
      },
      {
        type: 'improvement',
        badge: '🛡️ Proteção de pagamentos',
        title: 'Meses já pagos ficam protegidos',
        description:
          'Se o mês selecionado já estiver pago, o sistema avisa e bloqueia a exclusão até você reabrir o pagamento. Ao excluir deste mês em diante quando houver meses futuros já pagos, você escolhe na mesma janela se deseja preservá-los ou excluí-los.',
      },
    ],
  },
  {
    version: '2.4.0',
    date: '26 de Dezembro de 2026',
    title: 'Saiba quando a parcela do mês foi paga sem abrir o parcelamento',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Data de pagamento da parcela no lançamento principal',
        description:
          'Em Gastos e Receitas, na visualização por Categorias, o lançamento parcelado agora mostra, logo ao lado de "Criado em", a data em que a parcela do mês selecionado foi paga. Assim você confere o pagamento de relance, sem precisar abrir o detalhamento das parcelas.',
      },
      {
        type: 'improvement',
        badge: '📅 Filtro por período',
        title: 'Uma data para cada parcela paga do período',
        description:
          'Ao filtrar por quinzena ou por um período personalizado, o lançamento principal mostra a data de pagamento de cada parcela paga com vencimento dentro desse período. Ao trocar o mês, pagar ou reabrir uma parcela, as datas se atualizam na hora.',
      },
    ],
  },
  {
    version: '2.3.0',
    date: '08 de Dezembro de 2026',
    title: 'Duas leituras do ano: o que já aconteceu e o que ainda vem',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Visão Realizada e Visão Projetada',
        description:
          'Em Relatórios, a Projeção Anual agora deixa você escolher a pergunta. A Projetada mostra se o ano vai dar lucro, inclusive os meses que ainda não chegaram. A Realizada mostra se o período que já começou deu lucro, sem contar mês futuro.',
      },
      {
        type: 'fix',
        badge: '📅 Recorrência no ano',
        title: 'Gasto recorrente entra na previsão',
        description:
          'Um gasto fixo criado na lista, como aluguel ou uma compra recorrente, passa a aparecer na visão Projetada do mês em que começa até o fim da série. O mês que você já lançou não é contado duas vezes. O valor fica na categoria desse gasto.',
      },
    ],
  },
  {
    version: '2.2.0',
    date: '04 de Outubro de 2026',
    title: 'Tema Claro com Alto Contraste & Elegância Visual',
    isLatest: false,
    items: [
      {
        type: 'improvement',
        badge: '☀️ Tema Claro Renovado',
        title: 'Contraste Aprimorado & Leitura Confortável',
        description:
          'Todos os textos, valores monetários, datas e rótulos no tema claro agora contam com conformidade de contraste WCAG AA/AAA, eliminando textos apagados e facilitando a leitura em qualquer tela.',
      },
      {
        type: 'fix',
        badge: '🎨 Fim dos Fundos Escuros',
        title: 'Subpainéis e Cards Integrados',
        description:
          'Cards de alerta de orçamento, caixas de filtros e subpainéis que antes apresentavam fundo escuro no tema claro agora utilizam superfície suave e bordas refinadas.',
      },
      {
        type: 'improvement',
        badge: '📊 Destaque Semântico',
        title: 'Cores Vivas para Receitas e Despesas',
        description:
          'Valores positivos (verde esmeralda), despesas (rosa rubi) e avisos de limite (âmbar) agora possuem tonalidades calibradas para o fundo branco, garantindo visibilidade imediata.',
      },
      {
        type: 'feat',
        badge: '🌙 Identidade Dark Intacta',
        title: 'Preservação Completa do Modo Escuro',
        description:
          'O tema escuro original (Dark Pro) continua idêntico, com todas as cores, efeitos de brilho e estética moderna intactos ao alternar de tema.',
      },
    ],
  },
  {
    version: '2.1.0',
    date: '04 de Outubro de 2026',
    title: 'Visualização em Lista & Ordenação Alfabética de Categorias',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '🚀 Novidade',
        title: 'Categorias em Ordem Alfabética (A-Z)',
        description:
          'Agora suas categorias são listadas automaticamente em ordem alfabética de A a Z, permitindo também inverter a ordem ou ordenar por maior gasto e teto orçamentário.',
      },
      {
        type: 'feat',
        badge: '📋 Modo de Visualização',
        title: 'Visualização em Formato de Lista',
        description:
          'Alterne entre o formato tradicional em Grade (Cards) e a nova Lista estruturada, com leitura rápida de saldo, teto e barra de consumo.',
      },
      {
        type: 'improvement',
        badge: '🔍 Busca Rápida',
        title: 'Filtro Dinâmico de Categorias',
        description:
          'Encontre qualquer categoria instantaneamente digitando seu nome no campo de busca com botão de limpeza rápida.',
      },
      {
        type: 'feat',
        badge: '✨ Experiência',
        title: 'Central de Novidades & Release Notes',
        description:
          'Fique por dentro de todas as novas funcionalidades a cada atualização do sistema diretamente no aplicativo.',
      },
    ],
  },
  {
    version: '2.0.0',
    date: 'Setembro de 2026',
    title: 'Lançamento Oficial do NossoSaldo 2.0',
    isLatest: false,
    items: [
      {
        type: 'feat',
        badge: '✨ Design',
        title: 'Nova Interface 360° com Modo Escuro',
        description:
          'Visual remodelado, intuitivo e moderno para gestão financeira do casal com alternância de temas.',
      },
      {
        type: 'feat',
        badge: '🤖 Inteligência Artificial',
        title: 'Copilot Financeiro Integrado',
        description:
          'Assistente financeiro em linguagem natural para responder dúvidas sobre faturas, limites e distribuição de orçamento.',
      },
      {
        type: 'feat',
        badge: '🛒 Modo Mercado',
        title: 'Lista de Compras em Tempo Real',
        description:
          'Controle de compras com itens essenciais, cálculo dinâmico de carrinho e conversão automática em despesa.',
      },
      {
        type: 'improvement',
        badge: '💳 Cartões & Faturas',
        title: 'Reconciliação Automática de Faturas',
        description:
          'Visualização unificada de faturas, limites utilizados e projeções de parcelas futuras.',
      },
    ],
  },
];
