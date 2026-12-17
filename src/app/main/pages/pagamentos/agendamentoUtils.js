import { formatData } from '../auditoria/auditoriaUtils';

export const TIPOS_AGENDAMENTO = [
  { valor: 'consorcios', rotulo: 'Consórcios' },
  { valor: 'modais', rotulo: 'Modais' },
  { valor: 'gratuidade', rotulo: 'Gratuidade (Modais)' },
  { valor: 'guardadores', rotulo: 'Guardadores' },
  { valor: 'metro', rotulo: 'Metrô' },
];

// Terça e sexta são os dias com período de pagamento definido.
export const DIAS_AGENDAMENTO = [
  { valor: 2, rotulo: 'Terça-feira', periodo: 'sexta a segunda anteriores' },
  { valor: 5, rotulo: 'Sexta-feira', periodo: 'terça a quinta anteriores' },
];

export const STATUS_EXECUCAO = {
  preparando: { rotulo: 'Preparando', cor: 'warning' },
  preparado: { rotulo: 'Preparado', cor: 'success' },
  gerado: { rotulo: 'Arquivo gerado', cor: 'info' },
  erro: { rotulo: 'Erro', cor: 'error' },
};

export const rotuloTipo = (tipo) => TIPOS_AGENDAMENTO.find((t) => t.valor === tipo)?.rotulo || tipo;

// O Metrô é diário (dias úteis); este é o horário inicial.
export const HORA_METRO = '11:00';

const TELAS_DO_PAGAMENTO = {
  metro: '/pagamentos/consorcios?conferir=1&consorcio=Metr%C3%B4',
  consorcios: '/pagamentos/consorcios?conferir=1',
  modais: '/pagamentos/modais?conferir=1&gratuidade=0',
  gratuidade: '/pagamentos/modais?conferir=1&gratuidade=1',
  guardadores: '/pagamentos/guardadores?conferir=1',
};

/** Tela onde o pagamento é conferido e enviado; só há o que abrir depois de preparado. */
export const linkDoPagamento = (execucao) => (['preparado', 'gerado'].includes(execucao.status) ? TELAS_DO_PAGAMENTO[execucao.tipo] || null : null);

/** Formulário preenchido com um agendamento existente, para editar. */
export const formularioDe = (agendamento, inicial) => ({
  tipo: agendamento.tipo,
  hora: agendamento.hora,
  recorrente: agendamento.recorrente,
  diasSemana: agendamento.recorrente ? agendamento.diasSemana || [] : inicial.diasSemana,
  data: agendamento.recorrente ? '' : agendamento.data || '',
  descontarIndevido: Boolean(agendamento.descontarIndevido),
  valorDesconto: agendamento.descontarIndevido ? String(agendamento.valorDescontoIndevido).replace('.', ',') : inicial.valorDesconto,
});

const formatReais = (valor) => Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** "50,5" -> 50.5; vazio ou inválido -> NaN. */
export const lerValor = (texto) => {
  const limpo = String(texto ?? '').trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(limpo) ? Number(limpo) : NaN;
};

const diaDaSemana = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();

export const ehTercaOuSexta = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && DIAS_AGENDAMENTO.some((d) => d.valor === diaDaSemana(iso));

/** "Toda terça e sexta, às 08:00" ou "Em 15/12/2026, às 08:00". */
export function descreverAgendamento(agendamento) {
  if (agendamento.tipo === 'metro') return `Todo dia útil (segunda a sexta), às ${agendamento.hora}`;
  const quando = agendamento.recorrente
    ? `Toda ${(agendamento.diasSemana || [])
        .map((d) => DIAS_AGENDAMENTO.find((x) => x.valor === d)?.rotulo.replace('-feira', '').toLowerCase())
        .filter(Boolean)
        .join(' e ')}`
    : `Em ${formatData(agendamento.data)}`;
  const desconto = agendamento.descontarIndevido ? ` · desconta indevidos (até ${formatReais(agendamento.valorDescontoIndevido)} cada)` : '';
  return `${quando}, às ${agendamento.hora}${desconto}`;
}
