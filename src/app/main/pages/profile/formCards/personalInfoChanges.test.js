import { getChangedFields, getPermitCodeErrorMessage } from './personalInfoChanges';

describe('getChangedFields', () => {
  const saved = { permitCode: '', fullName: 'Maria', email: 'a@b.com', phone: '21999999999' };

  it('devolve só o que mudou', () => {
    expect(getChangedFields({ ...saved, phone: '21888888888' }, saved)).toEqual({ phone: '21888888888' });
  });

  it('ignora campo vazio que continua vazio e espaços nas pontas', () => {
    expect(getChangedFields({ ...saved, fullName: ' Maria ' }, saved)).toEqual({});
  });
});

describe('getPermitCodeErrorMessage', () => {
  it('explica quando o código já tem ordens de outro cadastro', () => {
    expect(getPermitCodeErrorMessage('permitCodeHasPaymentOrders')).toMatch(/administrador/);
  });
});
