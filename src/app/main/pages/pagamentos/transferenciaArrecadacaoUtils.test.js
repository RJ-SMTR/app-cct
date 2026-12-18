import {
  SITUACOES_TRANSFERENCIA,
  cartoesDasContas,
  formatCentavos,
  linhasDeDiferenca,
  podeAprovar,
  podeAprovarPreparo,
  resumoDoPreparo,
  rotuloSituacao,
  temValorAPreparar,
} from './transferenciaArrecadacaoUtils';

const semNbsp = (texto) => texto.replace(/\s/g, ' ');

const CONTA = {
  necessario: 150000,
  jaTransferido: 50000,
  pendencia: [],
  pendenciaTotal: 2500,
  aTransferir: 102500,
  excedente: 0,
  parcelas: [],
};
const CONSULTA = {
  ciclo: {
    dataInicio: '2026-12-18',
    dataFim: '2026-12-21',
    dataPagamento: '2026-12-22',
  },
  contas: {
    bilhetagem: CONTA,
    rotativo: {
      ...CONTA,
      necessario: 0,
      jaTransferido: 300,
      aTransferir: 0,
      pendenciaTotal: 0,
      excedente: 300,
    },
  },
  preparo: {
    id: 7,
    situacao: 'aguardandoAprovacao',
    transferencias: [
      {
        conta: 'bilhetagem',
        valorCentavos: 102500,
        situacao: 'aguardandoAprovacao',
        ocorrencias: null,
      },
    ],
  },
};

describe('podeAprovar (ARR-41)', () => {
  it.each(['Admin Master', 'Admin Master TI'])('%s aprova', (perfil) => {
    expect(podeAprovar(perfil)).toBe(true);
  });

  it.each(['Admin', 'Admin Finan', 'Aprovador financeiro', '', undefined])(
    '%p não aprova',
    (perfil) => {
      expect(podeAprovar(perfil)).toBe(false);
    }
  );

  it('só mostra o botão para um preparo aguardando aprovação', () => {
    expect(podeAprovarPreparo({ situacao: 'aguardandoAprovacao' }, 'Admin Master')).toBe(true);
    expect(podeAprovarPreparo({ situacao: 'enviado' }, 'Admin Master')).toBe(false);
    expect(podeAprovarPreparo({ situacao: 'aguardandoAprovacao' }, 'Admin')).toBe(false);
    expect(podeAprovarPreparo(null, 'Admin Master TI')).toBe(false);
  });
});

describe('linhasDeDiferenca (ARR-42)', () => {
  it('lê as diferenças do 409 com o nome da conta', () => {
    const erro = {
      response: {
        status: 409,
        data: {
          error: 'mudou',
          diferencas: [{ conta: 'rotativo', preparado: 100, recalculado: 250 }],
        },
      },
    };
    expect(linhasDeDiferenca(erro)).toEqual([
      {
        conta: 'rotativo',
        rotulo: 'Rotativo',
        preparado: 100,
        recalculado: 250,
      },
    ]);
  });

  it('dá lista vazia sem diferenças ou em outro erro', () => {
    expect(
      linhasDeDiferenca({
        response: { status: 409, data: { error: 'O preparo está enviado' } },
      })
    ).toEqual([]);
    expect(
      linhasDeDiferenca({
        response: {
          status: 422,
          data: { diferencas: [{ conta: 'rotativo' }] },
        },
      })
    ).toEqual([]);
    expect(linhasDeDiferenca(new Error('rede'))).toEqual([]);
  });
});

describe('rotuloSituacao (ARR-44)', () => {
  it('tem rótulo para todas as situações, inclusive enviando', () => {
    expect(Object.keys(SITUACOES_TRANSFERENCIA).sort()).toEqual(
      [
        'aguardandoAprovacao',
        'cancelado',
        'efetivado',
        'enviado',
        'enviando',
        'erroEnvio',
        'rejeitado',
      ].sort()
    );
    expect(rotuloSituacao('enviando').rotulo).toBe('Enviando');
    expect(rotuloSituacao('erroEnvio')).toEqual({
      rotulo: 'Erro no envio',
      cor: 'error',
    });
  });

  it('mostra a situação desconhecida como veio', () => {
    expect(rotuloSituacao('nova')).toEqual({ rotulo: 'nova', cor: 'default' });
  });
});

describe('cartoesDasContas (ARR-38)', () => {
  it('monta um cartão por conta com o cálculo e a transferência preparada', () => {
    const [bilhetagem, rotativo] = cartoesDasContas(CONSULTA);
    expect(bilhetagem).toMatchObject({
      conta: 'bilhetagem',
      rotulo: 'Bilhetagem',
      necessario: 150000,
      jaTransferido: 50000,
      pendenciaTotal: 2500,
      aTransferir: 102500,
      excedente: 0,
    });
    expect(bilhetagem.transferencia).toMatchObject({ valorCentavos: 102500 });
    expect(rotativo).toMatchObject({
      conta: 'rotativo',
      aTransferir: 0,
      excedente: 300,
      transferencia: null,
    });
  });

  it('mostra zerada uma conta que não veio', () => {
    expect(cartoesDasContas({ contas: {} })[1]).toMatchObject({
      necessario: 0,
      aTransferir: 0,
      transferencia: null,
    });
    expect(cartoesDasContas(null)).toHaveLength(2);
  });

  it('só deixa preparar com valor a transferir', () => {
    expect(temValorAPreparar(CONSULTA)).toBe(true);
    expect(temValorAPreparar({ contas: { rotativo: { aTransferir: 0 } } })).toBe(false);
  });
});

describe('formatação e histórico', () => {
  it('formata centavos em reais', () => {
    expect(semNbsp(formatCentavos(102550))).toBe('R$ 1.025,50');
    expect(semNbsp(formatCentavos(0))).toBe('R$ 0,00');
    expect(formatCentavos(null)).toBe('—');
  });

  it('resume valores e ocorrências de um preparo', () => {
    const preparo = {
      transferencias: [
        { conta: 'bilhetagem', valorCentavos: 1000, ocorrencias: '00' },
        { conta: 'rotativo', valorCentavos: 250, ocorrencias: 'AL' },
      ],
    };
    expect(resumoDoPreparo(preparo)).toEqual({
      bilhetagem: 1000,
      rotativo: 250,
      total: 1250,
      ocorrencias: 'Bilhetagem: 00 · Rotativo: AL',
    });
    expect(resumoDoPreparo({ transferencias: [] })).toEqual({
      bilhetagem: null,
      rotativo: null,
      total: 0,
      ocorrencias: '',
    });
  });
});
