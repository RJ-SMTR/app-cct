import {
  MODO_PROXIMO,
  contaBancaria,
  dataDaUrl,
  gruposVisiveis,
  modoDaUrl,
  paramsProximoPagamento,
  formatPercentual,
  percentualAgrupado,
  previaDesconto,
  rotuloCiclo,
  rotuloPagamento,
  totalComDesconto,
} from './proximoPagamentoUtils';

const resposta = {
  ciclo: { dataInicio: '2026-12-04', dataFim: '2026-12-07' },
  dataPagamento: '2026-12-08',
  origemDataPagamento: 'opa',
};

describe('proximoPagamentoUtils', () => {
  it('modoDaUrl: só "proximo" abre o modo novo; qualquer outro valor é o histórico', () => {
    expect(modoDaUrl(new URLSearchParams('modo=proximo'))).toBe(MODO_PROXIMO);
    expect(modoDaUrl(new URLSearchParams(''))).toBe('historico');
    expect(modoDaUrl(new URLSearchParams('modo=xyz'))).toBe('historico');
  });

  it('dataDaUrl: aceita só data real YYYY-MM-DD', () => {
    expect(dataDaUrl(new URLSearchParams('data=2026-11-19'))).toBe('2026-11-19');
    expect(dataDaUrl(new URLSearchParams('data=19/11/2026'))).toBeNull();
    expect(dataDaUrl(new URLSearchParams('data=2026-02-30'))).toBeNull();
    expect(dataDaUrl(new URLSearchParams(''))).toBeNull();
  });

  it('paramsProximoPagamento: carga inicial manda o hoje local; navegação manda a data do ciclo', () => {
    expect(paramsProximoPagamento({ hoje: new Date(2026, 11, 7, 21, 30) })).toEqual({
      hoje: '2026-12-07',
    });
    expect(
      paramsProximoPagamento({
        data: '2026-11-19',
        hoje: new Date(2026, 11, 7),
      })
    ).toEqual({ data: '2026-11-19' });
  });

  it('rotuloPagamento: dia da semana e data; "(prevista)" quando a data não veio das OPAs', () => {
    expect(rotuloPagamento(resposta)).toBe('Pagamento: Terça 08/12');
    expect(
      rotuloPagamento({
        ...resposta,
        dataPagamento: '2026-11-23',
        origemDataPagamento: 'prevista',
      })
    ).toBe('Pagamento: Segunda 23/11 (prevista)');
  });

  it('rotuloCiclo: período do ciclo', () => {
    expect(rotuloCiclo(resposta)).toBe('ciclo 04/12 → 07/12');
  });

  it('gruposVisiveis: só grupos com valor, do maior para o menor', () => {
    const conta = {
      grupos: [
        { grupo: 'VLT', total: 10 },
        { grupo: 'GTU', total: 0 },
        { grupo: 'Internorte', total: 500 },
      ],
    };
    expect(gruposVisiveis(conta).map((g) => g.grupo)).toEqual(['Internorte', 'VLT']);
    expect(gruposVisiveis({})).toEqual([]);
  });

  it('percentualAgrupado: parte já agrupada do total, sem dividir por zero', () => {
    expect(percentualAgrupado({ total: 20026931.14, agrupado: 3499543.96 })).toBe(17);
    expect(percentualAgrupado({ total: 0, agrupado: 0 })).toBe(0);
    expect(percentualAgrupado({ total: 100, agrupado: 100 })).toBe(100);
  });

  it('contaBancaria: agência e conta, ou null sem dados', () => {
    expect(contaBancaria({ agencia: '4064-9', numeroConta: '000600071084-8' })).toBe(
      'Ag 4064-9 · CC 000600071084-8'
    );
    expect(contaBancaria({ agencia: null, numeroConta: null })).toBeNull();
  });

  it('previaDesconto: Intersul de 100.000,00 com valor final 95.000,00 é 5% (R$ 5.000,00)', () => {
    expect(previaDesconto(100000, 95000)).toEqual({ desconto: 5000, percentual: 5, erro: null });
  });

  it('previaDesconto: calcula em centavos, sem erro de ponto flutuante', () => {
    expect(previaDesconto(4290023.18, 4075522.02).desconto).toBe(214501.16);
    expect(previaDesconto(0.3, 0.1).desconto).toBe(0.2);
  });

  it('previaDesconto: valor igual ao do ciclo é desconto zero (remove o desconto)', () => {
    expect(previaDesconto(1000.01, 1000.01)).toEqual({ desconto: 0, percentual: 0, erro: null });
  });

  it('previaDesconto: recusa valor vazio, acima do ciclo, negativo ou grupo sem valor', () => {
    expect(previaDesconto(100, undefined).erro).toBeTruthy();
    expect(previaDesconto(100, 100.01).erro).toBeTruthy();
    expect(previaDesconto(100, -1).erro).toBeTruthy();
    expect(previaDesconto(0, 0).erro).toBeTruthy();
  });

  it('formatPercentual: até 4 casas no formato brasileiro', () => {
    expect(formatPercentual(5)).toBe('5%');
    expect(formatPercentual(4.987654321)).toBe('4,9877%');
  });

  it('totalComDesconto: usa o total com desconto e cai no total quando a API não o envia', () => {
    expect(totalComDesconto({ total: 100, totalComDesconto: 95 })).toBe(95);
    expect(totalComDesconto({ total: 100 })).toBe(100);
  });
});
