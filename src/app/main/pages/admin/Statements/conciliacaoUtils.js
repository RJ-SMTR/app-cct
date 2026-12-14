import { utils, writeFile } from 'xlsx-js-style';
import { ROTA_EXTRATO, ROTA_EXTRATO_DETALHE, formatData } from './extratoUtils';

/**
 * Conciliação de um lançamento do extrato com os pagamentos (api-cct `GET extrato/dashboard/conciliacao/:id`, ADR 0024):
 * saída de pagamentos (PAGAMENTO A FORNECEDOR / PAG FORNEC) e devolução (DEVOLUCAO DE TED / EST PG FOR).
 */

/** Mesma regra da API: 'saida', 'devolucao' ou null (lançamento que não se concilia). */
export function tipoConciliacaoDaLinha(linha) {
  const descricao = String(linha?.descricao ?? '')
    .trim()
    .toUpperCase();
  if (linha?.tipo === 'D' && /FORNEC/.test(descricao)) return 'saida';
  if (linha?.tipo === 'C' && (/^DEVOLUCAO DE TED/.test(descricao) || descricao === 'EST PG FOR'))
    return 'devolucao';
  return null;
}

export const ROTULO_SITUACAO_CONCILIACAO = {
  conciliado: 'Conciliado',
  aproximado: 'Correspondência aproximada',
  ambiguo: 'Mais de um candidato',
  sem_correspondencia: 'Sem correspondência',
};

export const COR_SITUACAO_CONCILIACAO = {
  conciliado: 'success',
  aproximado: 'warning',
  ambiguo: 'warning',
  sem_correspondencia: 'default',
};

export const ROTULO_SITUACAO_PAGAMENTO = {
  pago: 'Pago',
  devolvido: 'Devolvido',
  devolvido_repago: 'Devolvido e pago de novo',
  rejeitado: 'Rejeitado (não debitado)',
  em_aberto: 'Em aberto',
};

export const COR_SITUACAO_PAGAMENTO = {
  pago: '#2e7d32',
  devolvido: '#d32f2f',
  devolvido_repago: '#ed6c02',
  rejeitado: '#616161',
  em_aberto: '#0288d1',
};

export const ROTULO_GRUPO = { TED: 'TED', CREDITO_CONTA: 'Crédito em conta' };

const normalizar = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const digitos = (s) => String(s ?? '').replace(/\D/g, '');

/** Filtra os pagamentos do diálogo por situação e por parte do nome ou do CPF/CNPJ. */
export function filtrarPagamentosConciliacao(pagamentos, { situacao, busca } = {}) {
  const termo = normalizar(busca).trim();
  const termoDigitos = digitos(busca);
  return (pagamentos ?? []).filter((p) => {
    if (situacao && p.situacao !== situacao) return false;
    if (!termo) return true;
    return (
      normalizar(p.favorecido).includes(termo) ||
      (termoDigitos.length >= 3 && digitos(p.cpfCnpj).includes(termoDigitos))
    );
  });
}

export const descreverMotivo = (p) =>
  p?.motivo ? [p.motivo, p.motivoDescricao].filter(Boolean).join(' - ') : '';
export const descreverRepagamento = (p) =>
  p?.repagamento ? `${formatData(p.repagamento.data)} (NSA ${p.repagamento.nsa})` : '';

export const CABECALHO_PLANILHA_CONCILIACAO = [
  'Favorecido',
  'CPF/CNPJ',
  'Banco',
  'Agência',
  'Conta',
  'Valor',
  'Situação',
  'Motivo',
  'Pago de novo em',
  'Remessa (NSA)',
  'Forma',
  'Vencimento',
];

const FORMATO_MOEDA = '"R$"\\ #,##0.00';
const ESTILO_CABECALHO = {
  font: { bold: true, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '1F4E79' } },
  alignment: { horizontal: 'center', vertical: 'center' },
};
const ESTILO_TOTAL = {
  font: { bold: true },
  fill: { patternType: 'solid', fgColor: { rgb: 'D9E2F3' } },
};
const numero = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function montarPlanilhaConciliacao(conciliacao) {
  const pagamentos = conciliacao?.pagamentos ?? [];
  const folha = utils.aoa_to_sheet([CABECALHO_PLANILHA_CONCILIACAO]);
  CABECALHO_PLANILHA_CONCILIACAO.forEach((_t, c) => {
    folha[utils.encode_cell({ r: 0, c })].s = ESTILO_CABECALHO;
  });
  pagamentos.forEach((p, idx) => {
    const r = idx + 1;
    const texto = (c, v) => {
      folha[utils.encode_cell({ r, c })] = { t: 's', v: v ?? '', z: '@' };
    };
    texto(0, p.favorecido);
    texto(1, p.cpfCnpj);
    texto(2, p.banco);
    texto(3, p.agencia);
    texto(4, p.conta);
    folha[utils.encode_cell({ r, c: 5 })] = {
      t: 'n',
      v: numero(p.valor),
      z: FORMATO_MOEDA,
    };
    texto(6, ROTULO_SITUACAO_PAGAMENTO[p.situacao] ?? p.situacao);
    texto(7, descreverMotivo(p));
    texto(8, descreverRepagamento(p));
    folha[utils.encode_cell({ r, c: 9 })] = { t: 'n', v: Number(p.nsa) || 0 };
    texto(10, ROTULO_GRUPO[p.grupo] ?? p.grupo);
    texto(11, formatData(p.data));
  });
  const r = pagamentos.length + 1;
  const total = numero(pagamentos.reduce((s, p) => s + numero(p.valor), 0));
  folha[utils.encode_cell({ r, c: 0 })] = {
    t: 's',
    v: 'TOTAL',
    s: ESTILO_TOTAL,
  };
  folha[utils.encode_cell({ r, c: 5 })] = {
    t: 'n',
    v: total,
    z: FORMATO_MOEDA,
    s: ESTILO_TOTAL,
  };
  folha['!ref'] = utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r, c: CABECALHO_PLANILHA_CONCILIACAO.length - 1 },
  });
  folha['!cols'] = [
    { wch: 40 },
    { wch: 18 },
    { wch: 8 },
    { wch: 10 },
    { wch: 16 },
    { wch: 16 },
    { wch: 24 },
    { wch: 30 },
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
  ];
  folha['!autofilter'] = {
    ref: utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: pagamentos.length, c: CABECALHO_PLANILHA_CONCILIACAO.length - 1 },
    }),
  };
  const livro = utils.book_new();
  utils.book_append_sheet(livro, folha, 'Pagamentos');
  return livro;
}

/** Ex.: conciliacao_bilhetagem_2026-11-10_5220.xlsx */
export const nomeArquivoConciliacao = ({ lancamento }) =>
  `conciliacao_${lancamento.conta}_${lancamento.data}_${lancamento.id}.xlsx`;

export const baixarPlanilhaConciliacao = (conciliacao) =>
  writeFile(montarPlanilhaConciliacao(conciliacao), nomeArquivoConciliacao(conciliacao));

export const ROTA_CONCILIACAO = '/extrato-contas/conciliacao';

/** Tela da conciliação de um lançamento, levando os filtros do detalhamento para a volta. */
export function rotaConciliacao(id, filtrosDetalhe) {
  const query = String(filtrosDetalhe ?? '');
  return `${ROTA_CONCILIACAO}/${id}${query ? `?${query}` : ''}`;
}

/** Volta ao detalhamento com os mesmos filtros; aberta por link direto, ao dia e à conta do lançamento. */
export function rotaVoltarDaConciliacao(filtrosDetalhe, lancamento) {
  const query = String(filtrosDetalhe ?? '');
  if (query) return `${ROTA_EXTRATO_DETALHE}?${query}`;
  if (!lancamento?.conta || !lancamento?.data) return ROTA_EXTRATO;
  const { conta, data } = lancamento;
  return `${ROTA_EXTRATO_DETALHE}?conta=${conta}&dataInicio=${data}&dataFim=${data}`;
}
