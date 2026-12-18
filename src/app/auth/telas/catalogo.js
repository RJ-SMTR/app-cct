import authRoles from '../authRoles';

/**
 * Telas do sistema e quem acessa cada uma por padrão.
 * As telas `editavel` podem ter o acesso alterado em Permissão de Usuários; as chaves são as mesmas da API.
 */
const tela = (chave, grupo, titulo, rotas, padrao, editavel = true) => ({ chave, grupo, titulo, rotas, padrao, editavel });

export const TELAS = [
  tela('dashboard-pagamentos', 'Geral', 'Dashboard de Pagamentos', ['dashboard-pagamentos', 'dashboard-pagamentos/detalhe'], authRoles.master),
  tela('permissionarios', 'Administrativo', 'Permissionários', ['admin', 'admin/user/:id'], authRoles.admin),
  tela('upload', 'Administrativo', 'Upload de arquivos', ['upload'], authRoles.admin),
  tela('guardadores', 'Administrativo', 'Guardadores', ['agentes', 'agentes/:id'], authRoles.agentes),
  tela('ordem-pagamento-permissionario', 'Financeiro', 'Ordens de Pagamento: Permissionário', ['ordem-pagamento/permissionario'], authRoles.ordemPagamento),
  tela('ordem-pagamento-guardador', 'Financeiro', 'Ordens de Pagamento: Guardador', ['ordem-pagamento/guardador'], authRoles.ordemPagamento),
  tela('extrato-contas', 'Financeiro', 'Extrato', ['extrato-contas', 'extrato-contas/detalhe', 'extrato-contas/conciliacao/:id'], authRoles.commonFinan),
  tela('relatorios', 'Financeiro', 'Relatórios', ['relatorio', 'relatorio/:perfil'], authRoles.admin),
  tela('pagamentos-consorcios', 'Pagamentos', 'Consórcios', ['pagamentos/consorcios'], authRoles.masterTi),
  tela('pagamentos-modais', 'Pagamentos', 'Modais', ['pagamentos/modais'], authRoles.masterTi),
  tela('pagamentos-guardadores', 'Pagamentos', 'Guardadores', ['pagamentos/guardadores'], authRoles.masterTi),
  tela('pagamentos-descontos', 'Pagamentos', 'Descontos', ['pagamentos/descontos'], authRoles.masterTi),
  tela('pagamentos-transferencia-arrecadacao', 'Pagamentos', 'Transferência Arrecadação', ['pagamentos/transferencia-arrecadacao'], authRoles.masterTi),
  tela('pagamentos-configuracoes', 'Pagamentos', 'Configurações', ['pagamentos/configuracoes'], authRoles.masterTi),
  tela('pagamentos-indevidos', 'Pendências e Regularizações', 'Indevidos de Guardadores', ['pagamentos/indevidos'], authRoles.master),
  tela('pendentes-permissionarios', 'Pendências e Regularizações', 'Pendências de Permissionários', ['pagamentos/pendentes/permissionarios'], authRoles.masterTi),
  tela('pendentes-guardadores', 'Pendências e Regularizações', 'Pendências de Guardadores', ['pagamentos/pendentes/guardadores'], authRoles.masterTi),
  tela('pendente-unico', 'Pendências e Regularizações', 'Pendência pagamento único', ['pagamentos/pendentes/unico'], authRoles.masterTi),
  tela('feriados', 'Administração do Sistema', 'Feriados', ['feriados'], authRoles.masterTi),
  // Fixas: aparecem para consulta.
  tela('lancamentos', 'Telas fixas', 'Lançamentos Financeiros', ['lancamentos', 'lancamentos/editar/:id'], authRoles.commonFinan, false),
  tela('aprovacao', 'Telas fixas', 'Alçada de Aprovação', ['aprovação'], authRoles.commonFinan, false),
  tela('relatorio-lancamento', 'Telas fixas', 'Relatório Lançamentos', ['relatorio-lançamento'], authRoles.admin, false),
  tela('disparo', 'Telas fixas', 'Disparo de e-mail', ['disparo'], authRoles.admin, false),
  tela('auditoria', 'Telas fixas', 'Auditoria', ['auditoria'], authRoles.masterTi, false),
  tela('permissao-usuarios', 'Telas fixas', 'Permissão de Usuários', ['permissao-usuarios'], authRoles.masterTi, false),
];

/**
 * Perfis que podem ser incluídos ou excluídos de uma tela. Admin Master TI acessa tudo;
 * User (permissionário) e Agente (guardador) são usuários externos e seguem a regra fixa.
 */
export const IDS_PERFIS_EDITAVEIS = [0, 1, 3, 4, 5];
export const ID_PERFIL_TI = 7;
