import dayjs from 'dayjs';
import { descreverQuantia } from '../pagamentos/descontosUtils';
import { formatBRL, toIsoDate } from './dashboardPagamentosUtils';

/** Modo "Próximo pagamento" do Dashboard de Pagamentos (na URL: `?modo=proximo`). */
export const MODO_PROXIMO = 'proximo';
export const MODO_HISTORICO = 'historico';

export const modoDaUrl = (searchParams) =>
  searchParams.get('modo') === MODO_PROXIMO ? MODO_PROXIMO : MODO_HISTORICO;

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const dataValida = (s) => DATA_ISO.test(s || '') && dayjs(s).format('YYYY-MM-DD') === s;

/** Dia do ciclo escolhido na navegação (`?data=YYYY-MM-DD`); null quando ausente ou inválido. */
export const dataDaUrl = (searchParams) => {
  const data = searchParams.get('data');
  return dataValida(data) ? data : null;
};

/**
 * Parâmetros da API: com `data`, o ciclo daquele dia; sem ela, o próximo pagamento pendente a partir do hoje local
 * (a API usa a data de Brasília quando `hoje` não vem).
 */
export const paramsProximoPagamento = ({ data, hoje = new Date() }) =>
  data ? { data } : { hoje: toIsoDate(hoje) };

const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const diaMes = (iso) => dayjs(iso).format('DD/MM');

/** "Pagamento: Terça 08/12", com "(prevista)" quando a data foi calculada porque o ciclo ainda não tem OPA. */
export const rotuloPagamento = ({ dataPagamento, origemDataPagamento }) =>
  `Pagamento: ${DIAS_SEMANA[dayjs(dataPagamento).day()]} ${diaMes(dataPagamento)}${
    origemDataPagamento === 'prevista' ? ' (prevista)' : ''
  }`;

export const rotuloCiclo = ({ ciclo }) =>
  `ciclo ${diaMes(ciclo.dataInicio)} → ${diaMes(ciclo.dataFim)}`;

/** Consórcios/modais com valor no ciclo, do maior para o menor. */
export const gruposVisiveis = (conta) =>
  (conta?.grupos ?? [])
    .filter((g) => Number(g.total) > 0)
    .sort((a, b) => Number(b.total) - Number(a.total));

/** Percentual (inteiro, arredondado para baixo) do valor que já está em OPA. */
export const percentualAgrupado = ({ total, agrupado }) => {
  const t = Number(total) || 0;
  if (t <= 0) return 0;
  return Math.min(100, Math.floor(((Number(agrupado) || 0) / t) * 100));
};

export const contaBancaria = ({ agencia, numeroConta }) =>
  agencia && numeroConta ? `Ag ${agencia} · CC ${numeroConta}` : null;

/**
 * "Desconto judicial: −5% (R$ 5.000,00)". O débito à parte não leva sinal: sai da remessa, mas a conta ainda precisa
 * ter o valor. `valor` nulo: o desconto está cadastrado, mas nada foi descontado neste ciclo.
 */
export const descricaoDesconto = ({ descritivo, efeito, forma, quantia, valor }) => {
  const semValor = valor === null || valor === undefined;
  const reais = semValor ? 'não aplicado' : formatBRL(valor);
  if (efeito === 'debito_a_parte') {
    return `${descritivo}: ${
      forma === 'percentual' ? `${descreverQuantia({ forma, quantia })} (${reais})` : reais
    }, débito à parte`;
  }
  if (forma === 'percentual')
    return `${descritivo}: −${descreverQuantia({ forma, quantia })} (${reais})`;
  return `${descritivo}: ${semValor ? reais : `−${reais}`}`;
};

/** Quanto precisa ter, já com os descontos (respostas antigas da API não trazem `totalComDesconto`). */
export const totalComDesconto = (item) => Number(item?.totalComDesconto ?? item?.total) || 0;

/** Parcelas que separam o total das ordens do valor necessário na conta; vazio quando não há diferença. */
export const resumoDescontoConta = ({ total, desconto, grupos }) => {
  const foraDaRemessa = (grupos ?? [])
    .filter((g) => g.foraDaRemessa)
    .reduce((soma, g) => soma + Number(g.total), 0);
  const parcelas = [
    [Number(desconto) || 0, 'de desconto'],
    [foraDaRemessa, 'fora da remessa'],
  ]
    .filter(([valor]) => valor > 0)
    .map(([valor, rotulo]) => ` − ${formatBRL(valor)} ${rotulo}`);
  return parcelas.length ? `${formatBRL(total)} sem desconto${parcelas.join('')}` : '';
};
