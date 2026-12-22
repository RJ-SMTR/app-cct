import {
  CONSORCIOS_DESCONTO,
  cicloDoDia,
  corpoDoDesconto,
  descreverQuantia,
  erroDoEncerramento,
  errosDoDesconto,
  proximaMudanca,
  resumoDescontos,
  rotuloVigencia,
  avisosDoPreparo,
} from './descontosUtils';

const VALIDO = {
  consorcio: 'Intersul',
  efeito: 'retido',
  forma: 'percentual',
  quantia: 5,
  descritivo: 'Desconto judicial',
  cicloInicio: '2026-12-18',
  cicloFim: '',
};
const semNbsp = (texto) => texto.replace(/\s/g, ' ');

describe('errosDoDesconto', () => {
  const campos = (parcial) => Object.keys(errosDoDesconto({ ...VALIDO, ...parcial }));

  it('aceita um desconto válido', () => {
    expect(errosDoDesconto(VALIDO)).toEqual({});
    expect(campos({ forma: 'valor', quantia: 0.01 })).toEqual([]);
    expect(campos({ quantia: 99.99 })).toEqual([]);
    expect(campos({ descritivo: 'a'.repeat(200) })).toEqual([]);
    expect(campos({ efeito: 'debito_a_parte' })).toEqual([]);
  });

  it.each([0, -1, 100, 5.555, null, undefined, NaN])('recusa o percentual %p', (quantia) => {
    expect(campos({ quantia })).toEqual(['quantia']);
  });

  it.each([0, 0.001, 10.005, 1e12, null])('recusa o valor em R$ %p', (quantia) => {
    expect(campos({ forma: 'valor', quantia })).toEqual(['quantia']);
  });

  it.each(['', '   ', 'a'.repeat(201)])(
    'recusa descritivo vazio ou com mais de 200 caracteres',
    (descritivo) => {
      expect(campos({ descritivo })).toEqual(['descritivo']);
    }
  );

  it('exige consórcio e ciclo inicial', () => {
    expect(campos({ consorcio: '', cicloInicio: '' })).toEqual(['consorcio', 'cicloInicio']);
    expect(campos({ cicloInicio: '2026-02-30' })).toEqual(['cicloInicio']);
  });

  it('compara os ciclos, não os dias: o fim no mesmo ciclo do início é aceito', () => {
    expect(campos({ cicloInicio: '2026-12-17', cicloFim: '2026-12-15' })).toEqual([]);
    expect(campos({ cicloInicio: '2026-12-18', cicloFim: '2026-12-17' })).toEqual(['cicloFim']);
  });

  it('só a Intersul tem débito à parte', () => {
    expect(campos({ consorcio: 'VLT', efeito: 'debito_a_parte' })).toEqual(['efeito']);
  });
});

describe('ciclo de pagamento', () => {
  it.each([
    ['2026-12-18', '2026-12-18', '2026-12-21'],
    ['2026-12-20', '2026-12-18', '2026-12-21'],
    ['2026-12-21', '2026-12-18', '2026-12-21'],
    ['2026-12-15', '2026-12-15', '2026-12-17'],
    ['2026-12-17', '2026-12-15', '2026-12-17'],
    ['2027-01-01', '2027-01-01', '2027-01-04'],
  ])('%s fica no ciclo de %s a %s', (dia, inicio, fim) => {
    expect(cicloDoDia(dia)).toEqual({ inicio, fim });
  });

  it('sem data válida não há ciclo', () => {
    expect(cicloDoDia('')).toBeNull();
    expect(cicloDoDia('18/12/2026')).toBeNull();
  });
});

describe('textos da lista', () => {
  it('a lista tem os consórcios da conta Bilhetagem, o JAE e o Metrô', () => {
    expect(CONSORCIOS_DESCONTO).toEqual([
      'GTU',
      'Intersul',
      'Internorte',
      'JAE',
      'MobiRio',
      'Santa Cruz',
      'Transcarioca',
      'TUSE',
      'VLT',
      'Metrô',
    ]);
  });

  it('descreve a quantia', () => {
    expect(descreverQuantia({ forma: 'percentual', quantia: 5 })).toBe('5%');
    expect(descreverQuantia({ forma: 'percentual', quantia: 3.25 })).toBe('3,25%');
    expect(semNbsp(descreverQuantia({ forma: 'valor', quantia: 1000.5 }))).toBe('R$ 1.000,50');
  });

  it('a vigência vai até o último dia do último ciclo', () => {
    expect(rotuloVigencia({ cicloInicio: '2026-12-15', cicloFim: null })).toBe('Desde 15/12/2026');
    expect(rotuloVigencia({ cicloInicio: '2026-12-15', cicloFim: '2026-12-18' })).toBe(
      '15/12/2026 a 21/12/2026'
    );
    expect(rotuloVigencia({ cicloInicio: '2026-12-18', cicloFim: null, encerrado: true })).toBe(
      'Encerrado a partir de 18/12/2026'
    );
  });

  it('avisa a mudança já programada para um desconto vigente', () => {
    const vigente = {
      id: 1,
      forma: 'percentual',
      quantia: 5,
      cicloInicio: '2026-12-01',
      encerrado: false,
    };
    expect(proximaMudanca({ ...vigente, vigente })).toBe('');
    expect(
      proximaMudanca({ ...vigente, id: 2, quantia: 6, cicloInicio: '2026-12-18', vigente })
    ).toBe('Muda para 6% a partir de 18/12/2026');
    expect(
      proximaMudanca({ ...vigente, id: 2, cicloInicio: '2026-12-18', encerrado: true, vigente })
    ).toBe('Encerra a partir de 18/12/2026');
    expect(proximaMudanca({ ...vigente, vigente: null })).toBe('');
  });

  it('resume os descontos aplicados a um pagamento', () => {
    const descontos = [
      { descritivo: 'Débito autorizado', efeito: 'debito_a_parte', valor: 5000 },
      { descritivo: 'Desconto judicial', efeito: 'retido', valor: 1000 },
    ];
    expect(semNbsp(resumoDescontos(descontos))).toBe(
      'Débito autorizado (débito à parte): R$ 5.000,00 · Desconto judicial: R$ 1.000,00'
    );
    expect(resumoDescontos(undefined)).toBe('');
  });
});

describe('avisos do preparo', () => {
  it('junta os avisos dos pagamentos com o nome do consórcio, sem repetir', () => {
    const aviso =
      'Os descontos do ciclo de 2026-12-11 (R$ 1000.00) foram limitados ao valor das ordens desse ciclo (R$ 10.00)';
    const linhas = [
      { nomeConsorcio: 'Intersul', avisos: [aviso] },
      { nomeConsorcio: 'Intersul', avisos: [aviso] },
      { nomeConsorcio: 'VLT' },
    ];

    expect(avisosDoPreparo(linhas)).toEqual([`Intersul: ${aviso}`]);
    expect(avisosDoPreparo(undefined)).toEqual([]);
  });
});

describe('envio', () => {
  it('monta o corpo da API: descritivo sem espaços sobrando e fim nulo quando vazio', () => {
    expect(corpoDoDesconto({ ...VALIDO, descritivo: ' Desconto judicial ' })).toEqual({
      efeito: 'retido',
      forma: 'percentual',
      quantia: 5,
      descritivo: 'Desconto judicial',
      cicloInicio: '2026-12-18',
      cicloFim: null,
    });
  });

  it('o encerramento exige uma data válida', () => {
    expect(erroDoEncerramento('')).toBeTruthy();
    expect(erroDoEncerramento('2026-12-18')).toBe('');
  });
});
