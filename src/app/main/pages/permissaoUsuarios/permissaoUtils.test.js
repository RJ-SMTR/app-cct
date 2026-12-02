import { camposAlterados, ehOProprioUsuario, formatCpfCnpj, identificarUsuario, PERFIL_ADMIN_MASTER_TI } from './permissaoUtils';

describe('permissaoUtils', () => {
  it('formata CPF e CNPJ e mantém o que estiver fora do padrão', () => {
    expect(formatCpfCnpj('12345678900')).toBe('123.456.789-00');
    expect(formatCpfCnpj('123.456.789-00')).toBe('123.456.789-00');
    expect(formatCpfCnpj('12345678000190')).toBe('12.345.678/0001-90');
    expect(formatCpfCnpj('abc123')).toBe('abc123');
    expect(formatCpfCnpj(null)).toBe('—');
  });

  it('identifica o usuário mesmo sem nome', () => {
    expect(identificarUsuario({ id: 5, nome: 'Maria', email: 'm@x.com' })).toBe('Maria');
    expect(identificarUsuario({ id: 5, email: 'm@x.com' })).toBe('m@x.com');
    expect(identificarUsuario({ id: 5 })).toBe('usuário 5');
  });

  it('reconhece o próprio usuário logado', () => {
    expect(ehOProprioUsuario({ id: 45 }, { id: '45' })).toBe(true);
    expect(ehOProprioUsuario({ id: 46 }, { id: 45 })).toBe(false);
  });

  it('envia só os campos alterados e trata vazio como limpar', () => {
    const original = { nome: 'Maria', email: 'm@x.com', phone: null, ativo: true, bloqueado: false, bankCode: 104 };
    const form = { nome: 'Maria', email: 'n@x.com', phone: '', ativo: false, bloqueado: false, bankCode: '104' };
    expect(camposAlterados(original, form)).toEqual({ email: 'n@x.com', ativo: false });
    expect(camposAlterados(original, { ...form, email: 'm@x.com', ativo: true, bankCode: '' })).toEqual({ bankCode: '' });
  });

  it('o perfil com acesso total é a role 7', () => {
    expect(PERFIL_ADMIN_MASTER_TI).toBe(7);
  });
});
