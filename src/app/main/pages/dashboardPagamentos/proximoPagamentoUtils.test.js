import {
  MODO_PROXIMO,
  contaBancaria,
  dataDaUrl,
  descricaoDesconto,
  gruposVisiveis,
  modoDaUrl,
  paramsProximoPagamento,
  percentualAgrupado,
  rotuloCiclo,
  rotuloPagamento,
  resumoDescontoConta,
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

  describe('descricaoDesconto', () => {
    const desconto = {
      descontoId: 1,
      descritivo: 'Desconto judicial',
      efeito: 'retido',
      forma: 'percentual',
      quantia: 5,
      valor: 5000,
    };
    const texto = (parcial) => descricaoDesconto({ ...desconto, ...parcial }).replace(/\s/g, ' ');

    it('mostra descritivo, quantia e valor descontado', () => {
      expect(texto()).toBe('Desconto judicial: −5% (R$ 5.000,00)');
      expect(texto({ forma: 'valor', quantia: 1000, valor: 1000 })).toBe(
        'Desconto judicial: −R$ 1.000,00'
      );
    });

    it('débito à parte aparece como informação, sem sinal de desconto', () => {
      expect(texto({ efeito: 'debito_a_parte' })).toBe(
        'Desconto judicial: 5% (R$ 5.000,00), débito à parte'
      );
    });

    it('sem valor descontado no ciclo, diz que não foi aplicado', () => {
      expect(texto({ valor: null })).toBe('Desconto judicial: −5% (não aplicado)');
      expect(texto({ forma: 'valor', quantia: 1000, valor: null })).toBe(
        'Desconto judicial: não aplicado'
      );
    });
  });

  it('totalComDesconto: usa o total com desconto e cai no total quando a API não o envia', () => {
    expect(totalComDesconto({ total: 100, totalComDesconto: 95 })).toBe(95);
    expect(totalComDesconto({ total: 100 })).toBe(100);
  });

  it('resumoDescontoConta: explica a diferença entre o total e o que a conta precisa ter', () => {
    const texto = (conta) => resumoDescontoConta(conta).replace(/\s/g, ' ');
    expect(texto({ total: 100, desconto: 0, grupos: [{ total: 100 }] })).toBe('');
    expect(texto({ total: 100, desconto: 5, grupos: [{ total: 100 }] })).toBe(
      'R$ 100,00 sem desconto − R$ 5,00 de desconto'
    );
    expect(
      texto({
        total: 600,
        desconto: 5,
        grupos: [{ total: 100 }, { total: 500, foraDaRemessa: true }],
      })
    ).toBe('R$ 600,00 sem desconto − R$ 5,00 de desconto − R$ 500,00 fora da remessa');
    expect(texto({ total: 500, desconto: 0, grupos: [{ total: 500, foraDaRemessa: true }] })).toBe(
      'R$ 500,00 sem desconto − R$ 500,00 fora da remessa'
    );
  });
});
