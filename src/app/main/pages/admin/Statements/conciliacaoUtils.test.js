import { utils } from 'xlsx-js-style';
import {
  ROTULO_SITUACAO_CONCILIACAO,
  ROTULO_SITUACAO_PAGAMENTO,
  filtrarPagamentosConciliacao,
  montarPlanilhaConciliacao,
  nomeArquivoConciliacao,
  rotaConciliacao,
  rotaVoltarDaConciliacao,
  tipoConciliacaoDaLinha,
} from './conciliacaoUtils';

const pagamentos = [
  {
    detalheAId: 1,
    favorecido: 'GTU - Guaratiba',
    cpfCnpj: '65495167000116',
    valor: 320667.12,
    situacao: 'pago',
    nsa: 1301,
    grupo: 'TED',
    data: '2026-11-10',
  },
  {
    detalheAId: 2,
    favorecido: 'Wésley Mendes',
    cpfCnpj: '077.275.907-38',
    valor: 2200,
    situacao: 'devolvido',
    motivo: '02',
    motivoDescricao: 'Crédito cancelado',
    nsa: 1302,
    grupo: 'TED',
    data: '2026-11-10',
  },
  {
    detalheAId: 3,
    favorecido: null,
    cpfCnpj: null,
    valor: 50,
    situacao: 'devolvido_repago',
    nsa: 1302,
    grupo: 'CREDITO_CONTA',
    data: '2026-11-10',
    repagamento: { data: '2026-11-13', nsa: 1307, valor: 50, pago: true },
  },
];

describe('conciliacaoUtils', () => {
  it('só saída de pagamentos e devolução de TED são conciliáveis', () => {
    expect(tipoConciliacaoDaLinha({ tipo: 'D', descricao: 'PAGAMENTO A FORNECEDOR' })).toBe(
      'saida'
    );
    expect(tipoConciliacaoDaLinha({ tipo: 'D', descricao: 'PAG FORNEC   ' })).toBe('saida');
    expect(tipoConciliacaoDaLinha({ tipo: 'C', descricao: 'DEVOLUCAO DE TED' })).toBe('devolucao');
    expect(tipoConciliacaoDaLinha({ tipo: 'C', descricao: 'EST PG FOR' })).toBe('devolucao');
    expect(tipoConciliacaoDaLinha({ tipo: 'D', descricao: 'DEBITO AUTORIZADO' })).toBeNull();
    expect(tipoConciliacaoDaLinha({ tipo: 'C', descricao: 'PIX RECEBIDO' })).toBeNull();
    expect(tipoConciliacaoDaLinha({ tipo: 'D', descricao: 'ENVIO DE TED' })).toBeNull();
  });

  it('tem rótulo para toda situação', () => {
    ['conciliado', 'aproximado', 'ambiguo', 'sem_correspondencia'].forEach((s) =>
      expect(ROTULO_SITUACAO_CONCILIACAO[s]).toBeTruthy()
    );
    ['pago', 'devolvido', 'devolvido_repago', 'rejeitado', 'em_aberto'].forEach((s) =>
      expect(ROTULO_SITUACAO_PAGAMENTO[s]).toBeTruthy()
    );
  });

  it('filtra por situação e por nome ou CPF/CNPJ (ignorando pontuação e acento)', () => {
    expect(
      filtrarPagamentosConciliacao(pagamentos, { situacao: 'devolvido' }).map((p) => p.detalheAId)
    ).toEqual([2]);
    expect(
      filtrarPagamentosConciliacao(pagamentos, { busca: 'guaratiba' }).map((p) => p.detalheAId)
    ).toEqual([1]);
    expect(
      filtrarPagamentosConciliacao(pagamentos, { busca: 'wesley' }).map((p) => p.detalheAId)
    ).toEqual([2]);
    expect(
      filtrarPagamentosConciliacao(pagamentos, { busca: '07727590738' }).map((p) => p.detalheAId)
    ).toEqual([2]);
    expect(filtrarPagamentosConciliacao(pagamentos, { busca: '' }).length).toBe(3);
  });

  it('planilha: uma linha por pagamento, com situação, repagamento e total', () => {
    const livro = montarPlanilhaConciliacao({
      lancamento: {
        data: '2026-11-10',
        descricao: 'PAGAMENTO A FORNECEDOR',
        valor: 322917.12,
      },
      pagamentos,
    });
    const linhas = utils.sheet_to_json(livro.Sheets.Pagamentos, {
      header: 1,
      raw: true,
    });
    expect(linhas[0]).toContain('Favorecido');
    expect(linhas[1]).toEqual(expect.arrayContaining(['GTU - Guaratiba', 320667.12, 'Pago']));
    expect(linhas[2]).toEqual(expect.arrayContaining(['Devolvido', '02 - Crédito cancelado']));
    expect(linhas[3]).toEqual(
      expect.arrayContaining(['Devolvido e pago de novo', '13/11/2026 (NSA 1307)'])
    );
    expect(linhas[4]).toEqual(expect.arrayContaining(['TOTAL', 322917.12]));
  });

  it('nome do arquivo da conciliação', () => {
    expect(
      nomeArquivoConciliacao({
        lancamento: { id: 5220, data: '2026-11-10', conta: 'bilhetagem' },
      })
    ).toBe('conciliacao_bilhetagem_2026-11-10_5220.xlsx');
  });
});

describe('rotas da tela de conciliação', () => {
  it('abre a conciliação levando os filtros do detalhamento', () => {
    const filtros = new URLSearchParams(
      'conta=bilhetagem&dataInicio=2026-11-10&dataFim=2026-11-13&tipo=D'
    );
    expect(rotaConciliacao(42, filtros)).toBe(
      '/extrato-contas/conciliacao/42?conta=bilhetagem&dataInicio=2026-11-10&dataFim=2026-11-13&tipo=D'
    );
    expect(rotaConciliacao(42, new URLSearchParams())).toBe('/extrato-contas/conciliacao/42');
  });

  it('volta ao detalhamento com os mesmos filtros', () => {
    const filtros = new URLSearchParams('conta=cett&dataInicio=2026-11-01&dataFim=2026-11-30');
    expect(rotaVoltarDaConciliacao(filtros, { conta: 'bilhetagem', data: '2026-11-13' })).toBe(
      '/extrato-contas/detalhe?conta=cett&dataInicio=2026-11-01&dataFim=2026-11-30'
    );
  });

  it('aberta por link direto, volta ao dia e à conta do lançamento', () => {
    expect(
      rotaVoltarDaConciliacao(new URLSearchParams(), { conta: 'bilhetagem', data: '2026-11-13' })
    ).toBe('/extrato-contas/detalhe?conta=bilhetagem&dataInicio=2026-11-13&dataFim=2026-11-13');
    expect(rotaVoltarDaConciliacao(new URLSearchParams(), undefined)).toBe('/extrato-contas');
  });
});
