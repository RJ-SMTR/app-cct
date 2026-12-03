import { observacao, resumirSelecao, rotuloSituacao } from './pagamentoUnicoUtils';

const itens = [
  { id: 1, situacao: 'naoAgrupado', valor: 0.1, entraNoPreparo: true, podeRepagar: false },
  { id: 2, situacao: 'rejeitado', motivo: '02', valor: 0.2, entraNoPreparo: false, podeRepagar: true },
  { id: 3, situacao: 'naoAgrupado', valor: 5, entraNoPreparo: false, podeRepagar: false, impedimento: 'Usuário bloqueado' },
];

describe('pagamentoUnicoUtils', () => {
  it('só paga a rejeitada quando ela é marcada', () => {
    expect(resumirSelecao(itens, [])).toMatchObject({ quantidade: 1, valor: 0.1, rejeitadas: [] });
    expect(resumirSelecao(itens, [2])).toMatchObject({ quantidade: 2, valor: 0.3, rejeitadas: [2], valorEmAberto: 5.3 });
  });

  it('ignora marcação de linha que não pode ser paga', () => {
    expect(resumirSelecao(itens, [3]).quantidade).toBe(1);
  });

  it('descreve a situação e a observação', () => {
    expect(rotuloSituacao(itens[1])).toBe('Rejeitado (02)');
    expect(observacao(itens[0])).toBe('Entra no preparo');
    expect(observacao(itens[1])).toBe('Marque para pagar de novo');
    expect(observacao(itens[2])).toBe('Usuário bloqueado');
  });
});
