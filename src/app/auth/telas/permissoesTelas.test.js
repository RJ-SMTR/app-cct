import authRoles from '../authRoles';
import masterConfig from '../../configs/masterConfig';
import navAdminConfig from '../../configs/navAdminConfig';
import navFinanConfig from '../../configs/navFinanConfig';
import { TELAS } from './catalogo';
import { authDaRota, menuDoPerfil, perfisDaTela, telaDoCaminho } from './permissoesTelas';

// Os menus só registram traduções no i18next ao serem importados.
jest.mock('i18next', () => ({ addResourceBundle: () => {} }));

const perfis = [
  { id: 0, name: 'Admin Master' },
  { id: 1, name: 'Admin' },
  { id: 2, name: 'User' },
  { id: 3, name: 'Lançador financeiro' },
  { id: 4, name: 'Aprovador financeiro' },
  { id: 5, name: 'Admin Finan' },
  { id: 6, name: 'Agente' },
  { id: 7, name: 'Admin Master TI' },
];
const com = (personalizadas) => ({ personalizadas, perfis });
const tela = (chave) => TELAS.find((t) => t.chave === chave);
const urls = (itens) => itens.flatMap((item) => (item.children ? urls(item.children) : [item.url]));

describe('acessos por tela', () => {
  it('acha a tela pela rota e pelo link do menu', () => {
    expect(telaDoCaminho('/admin/user/:id').chave).toBe('permissionarios');
    expect(telaDoCaminho('relatorio/guardador').chave).toBe('relatorios');
    expect(telaDoCaminho('relatorio-lançamento').chave).toBe('relatorio-lancamento');
    expect(telaDoCaminho('change-password')).toBeUndefined();
  });

  it('sem alteração mantém o auth e o menu originais', () => {
    expect(authDaRota('pagamentos/consorcios', authRoles.masterTi, com({}))).toBe(authRoles.masterTi);
    expect(menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({}))).toBe(navAdminConfig);
  });

  it('inclui e exclui perfis, mantendo a TI', () => {
    const permissoes = com({ 'pagamentos-consorcios': [1], upload: [] });
    expect(perfisDaTela(tela('pagamentos-consorcios'), permissoes)).toEqual(['Admin', 'Admin Master TI']);
    const upload = perfisDaTela(tela('upload'), permissoes);
    expect(upload).toContain('Admin Master TI');
    expect(upload).not.toContain('Admin');
    expect(upload).not.toContain('Admin Master');
  });

  it('o guardador continua no próprio painel', () => {
    expect(perfisDaTela(tela('guardadores'), com({ guardadores: [] }))).toContain('Agente');
  });

  it('tela fixa e perfil externo não mudam', () => {
    expect(authDaRota('auditoria', authRoles.masterTi, com({ auditoria: [1] }))).toBe(authRoles.masterTi);
    const menu = [{ id: 'x', url: 'upload' }];
    expect(menuDoPerfil(menu, masterConfig, 'User', com({ upload: [] }))).toBe(menu);
  });

  it('acrescenta no menu a tela concedida, no grupo certo, sem abrir as vizinhas', () => {
    const menu = menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({ 'pagamentos-modais': [1], 'dashboard-pagamentos': [1] }));
    expect(urls(menu)).toEqual(expect.arrayContaining(['dashboard-pagamentos', 'pagamentos/modais']));
    expect(menu.find((i) => i.id === 'pagamentos-component').children.map((i) => i.url)).toEqual(['pagamentos/modais']);
    expect(urls(menu)).not.toContain('pagamentos/consorcios');
  });

  it('junta a tela concedida ao grupo que o menu já tem', () => {
    const menu = menuDoPerfil(navFinanConfig, masterConfig, 'Aprovador financeiro', com({ relatorios: [4] }));
    const financeiro = menu.filter((i) => i.id === 'Financeiro');
    expect(financeiro).toHaveLength(1);
    expect(urls(financeiro)).toEqual(expect.arrayContaining(['lancamentos', 'relatorio']));
  });

  it('retira do menu a tela excluída e o grupo que ficar vazio', () => {
    const permissoes = com({ relatorios: [0], 'extrato-contas': [0] });
    const menu = menuDoPerfil(navFinanConfig, masterConfig, 'Admin Finan', permissoes);
    expect(urls(menu)).not.toContain('relatorio');
    const administrativo = menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({ permissionarios: [], upload: [] }));
    expect(urls(administrativo)).not.toContain('admin');
    expect(urls(administrativo)).not.toContain('upload');
    const soUpload = [{ id: 'g', type: 'collapse', children: [{ id: 'u', url: 'upload' }] }];
    expect(menuDoPerfil(soUpload, masterConfig, 'Admin', com({ upload: [] }))).toEqual([]);
  });

  it('não libera a Pagamentos para o Admin Master ao alterar só outra tela', () => {
    const menu = menuDoPerfil(masterConfig, masterConfig, 'Admin Master', com({ upload: [1] }));
    expect(urls(menu)).not.toContain('upload');
    expect(urls(menu)).not.toContain('pagamentos/consorcios');
    expect(urls(menu)).not.toContain('auditoria');
    expect(urls(menu)).toEqual(expect.arrayContaining(['dashboard-pagamentos', 'pagamentos/indevidos']));
  });
});
