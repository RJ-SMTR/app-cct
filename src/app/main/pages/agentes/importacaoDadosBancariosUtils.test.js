import { ehPlanilha, guardadores, ORDEM_SITUACOES, rotuloSituacao, textoDoBotaoImportar } from './importacaoDadosBancariosUtils';

describe('importacaoDadosBancariosUtils', () => {
  it('muda o rótulo conforme a importação já foi feita ou é só análise', () => {
    expect(rotuloSituacao('inserido', false)).toBe('Será preenchido');
    expect(rotuloSituacao('inserido', true)).toBe('Preenchido');
    expect(rotuloSituacao('ja_tem_conta', true)).toBe('Já tem conta (não alterado)');
    expect(rotuloSituacao('outra', true)).toBe('outra');
  });

  it('lista todas as situações que a API devolve', () => {
    expect(ORDEM_SITUACOES).toEqual(['inserido', 'ja_tem_conta', 'sem_guardador', 'dados_invalidos', 'cpf_repetido', 'cpf_duplicado_no_sistema']);
  });

  it('texto do botão em singular e plural', () => {
    expect(textoDoBotaoImportar(1)).toBe('Importar 1 guardador');
    expect(textoDoBotaoImportar(498)).toBe('Importar 498 guardadores');
    expect(guardadores(0)).toBe('0 guardadores');
  });

  it('só aceita .xlsx', () => {
    expect(ehPlanilha({ name: 'Cadastro CCT.xlsx' })).toBe(true);
    expect(ehPlanilha({ name: 'cadastro.XLSX' })).toBe(true);
    expect(ehPlanilha({ name: 'cadastro.csv' })).toBe(false);
    expect(ehPlanilha(null)).toBe(false);
  });
});
