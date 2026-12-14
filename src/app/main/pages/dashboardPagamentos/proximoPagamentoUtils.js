import dayjs from 'dayjs';
import { toIsoDate } from './dashboardPagamentosUtils';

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

const emCentavos = (valor) => Math.round((Number(valor) || 0) * 100);

/**
 * Prévia da edição de desconto: a partir do valor do consórcio/modal no ciclo e do valor final digitado, o desconto
 * em R$ e o percentual que a API vai gravar (e aplicar nos ciclos seguintes). `erro` quando o valor não pode ser salvo.
 */
export const previaDesconto = (total, valorFinal) => {
  const totalCentavos = emCentavos(total);
  if (valorFinal === null || valorFinal === undefined || valorFinal === '') {
    return { desconto: 0, percentual: 0, erro: 'Informe o valor final.' };
  }
  const finalCentavos = emCentavos(valorFinal);
  if (totalCentavos <= 0) {
    return { desconto: 0, percentual: 0, erro: 'Sem valor neste ciclo.' };
  }
  if (finalCentavos < 0 || finalCentavos > totalCentavos) {
    return {
      desconto: 0,
      percentual: 0,
      erro: 'O valor final deve ficar entre zero e o valor do ciclo.',
    };
  }
  const descontoCentavos = totalCentavos - finalCentavos;
  return {
    desconto: descontoCentavos / 100,
    percentual: (descontoCentavos * 100) / totalCentavos,
    erro: null,
  };
};

const percentualFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 });

/** "5%", "4,9876%": até 4 casas, sem zeros à direita. */
export const formatPercentual = (percentual) => `${percentualFmt.format(Number(percentual) || 0)}%`;

/** Quanto precisa ter, já com os descontos (respostas antigas da API não trazem `totalComDesconto`). */
export const totalComDesconto = (item) => Number(item?.totalComDesconto ?? item?.total) || 0;
