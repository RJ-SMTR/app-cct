import authRoles from 'src/app/auth/authRoles';
import masterConfig from 'src/app/configs/masterConfig';
import navAdminConfig from 'src/app/configs/navAdminConfig';
import OrdemPagamentoConfig from './OrdemPagamentoConfig';

// Os menus só registram traduções no i18next ao serem importados.
jest.mock('i18next', () => ({ addResourceBundle: () => {} }));

const ADMINS = ['Admin', 'Admin Master', 'Admin Master TI'];
const OUTROS = ['User', 'Agente', 'Agentes', 'Lançador financeiro', 'Aprovador financeiro', 'Admin Finan'];
const permite = (auth, role) => !auth || auth.includes(role);
const menu = (config) => {
  const financeiro = config.find((item) => item.id === 'Financeiro');
  const ordens = financeiro?.children.find((item) => item.id === 'ordem-pagamento-component');
  return { financeiro, ordens };
};

describe('Financeiro > Ordens de Pagamento', () => {
  it.each(ADMINS)('libera a rota para %s', (role) => {
    expect(permite(OrdemPagamentoConfig.auth, role)).toBe(true);
  });

  it.each(OUTROS)('não libera a rota para %s', (role) => {
    expect(permite(OrdemPagamentoConfig.auth, role)).toBe(false);
  });

  // Admin usa o menu navAdminConfig; Admin Master e Admin Master TI usam o masterConfig.
  it.each([
    ['Admin', navAdminConfig],
    ['Admin Master', masterConfig],
    ['Admin Master TI', masterConfig],
  ])('mostra o menu para %s', (role, config) => {
    const { financeiro, ordens } = menu(config);
    expect(permite(financeiro.auth, role)).toBe(true);
    expect(permite(ordens.auth, role)).toBe(true);
    expect(ordens.children.map((item) => item.url)).toEqual(['ordem-pagamento/permissionario', 'ordem-pagamento/guardador']);
  });

  it('mantém Pagamentos restrito à TI', () => {
    expect(masterConfig.find((item) => item.id === 'pagamentos-component').auth).toEqual(authRoles.masterTi);
  });
});
