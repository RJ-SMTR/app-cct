import { intervaloPadrao, linhasParaPlanilha, periodoValido } from './extratoGuardadorUtils';

describe('extratoGuardadorUtils', () => {
  const hoje = new Date(2026, 11, 1); // 01/12/2026

  it('calcula os atalhos de período', () => {
    expect(intervaloPadrao('mesAtual', hoje)).toEqual(['2026-12-01', '2026-12-01']);
    expect(intervaloPadrao('mesAnterior', hoje)).toEqual(['2026-11-01', '2026-11-30']);
    expect(intervaloPadrao('ultimos90', hoje)).toEqual(['2026-09-03', '2026-12-01']);
  });

  it('valida o período', () => {
    expect(periodoValido('2026-01-01', '2026-01-31')).toBe(true);
    expect(periodoValido('2026-02-01', '2026-01-31')).toBe(false);
    expect(periodoValido('', '2026-01-31')).toBe(false);
  });

  it('monta a planilha com o débito negativo e os totais', () => {
    const extrato = {
      userId: 5,
      dataInicio: '2026-11-01',
      dataFim: '2026-11-30',
      totais: { totalCreditado: 100, totalDebitado: 60, totalLiquido: 40 },
      movimentos: [
        { tipo: 'credito', data: '2026-11-17', descricao: 'Pagamento devido', pagador: 'Conta', remessaNsa: 9, valor: 100, saldoAcumulado: 100 },
        { tipo: 'debito', data: '2026-11-17', descricao: 'Desconto por pagamento indevido', pagador: 'Conta', remessaNsa: 9, valor: 60, saldoAcumulado: 40 },
      ],
    };
    const linhas = linhasParaPlanilha(extrato, 'Maria');
    expect(linhas[1]).toEqual(['Maria']);
    expect(linhas[2]).toEqual(['Período: 01/11/2026 a 30/11/2026']);
    expect(linhas[5]).toEqual(['17/11/2026', 'Crédito', 'Pagamento devido', 'Conta', 9, 100, 100]);
    expect(linhas[6]).toEqual(['17/11/2026', 'Débito', 'Desconto por pagamento indevido', 'Conta', 9, -60, 40]);
    expect(linhas[linhas.length - 1]).toEqual(['Total pago (líquido)', '', '', '', '', 40]);
  });
});
