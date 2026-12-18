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

  it('Descontos: só a TI por padrão, e aparece no menu de quem recebe acesso', () => {
    expect(perfisDaTela(tela('pagamentos-descontos'), com({}))).toEqual(['Admin Master TI']);
    expect(urls(menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({})))).not.toContain('pagamentos/descontos');
    expect(urls(menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({ 'pagamentos-descontos': [1] })))).toContain('pagamentos/descontos');
  });

  it('Transferência Arrecadação: só a TI por padrão, no menu do master e de quem recebe acesso', () => {
    const url = 'pagamentos/transferencia-arrecadacao';
    expect(perfisDaTela(tela('pagamentos-transferencia-arrecadacao'), com({}))).toEqual(['Admin Master TI']);
    expect(telaDoCaminho(url)?.chave).toBe('pagamentos-transferencia-arrecadacao');
    expect(urls(masterConfig)).toContain(url);
    expect(urls(menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({})))).not.toContain(url);
    expect(urls(menuDoPerfil(navAdminConfig, masterConfig, 'Admin', com({ 'pagamentos-transferencia-arrecadacao': [1] })))).toContain(url);
  });

  it('junta a tela concedida ao grupo que o menu já tem', () => {
    const menu = menuDoPerfil(navFinanConfig, masterConfig, 'Aprovador financeiro', com({ relatorios: [4] }));
    const financeiro = menu.filter((i) => i.id === 'Financeiro');
    expect(financeiro).toHaveLength(1);
    expect(urls(financeiro)).toEqual(expect.arrayContaining(['lancamentos', 'relatorio']));
  });

  it('retira do menu a tela excluída e o grupo que ficar vazio', () => {
    const permissoes = com({ 'ordem-pagamento-permissionario': [0], 'ordem-pagamento-guardador': [0] });
    const menu = menuDoPerfil(navAdminConfig, masterConfig, 'Admin', permissoes);
    expect(menu.find((i) => i.id === 'Financeiro')).toBeUndefined();
    expect(urls(menu)).toContain('admin');
  });

  it('não libera a Pagamentos para o Admin Master ao alterar só outra tela', () => {
    const menu = menuDoPerfil(masterConfig, masterConfig, 'Admin Master', com({ upload: [1] }));
    expect(urls(menu)).not.toContain('upload');
    expect(urls(menu)).not.toContain('pagamentos/consorcios');
    expect(urls(menu)).not.toContain('auditoria');
    expect(urls(menu)).toEqual(expect.arrayContaining(['dashboard-pagamentos', 'pagamentos/indevidos']));
  });
});
