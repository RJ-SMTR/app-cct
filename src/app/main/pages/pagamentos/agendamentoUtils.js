import { formatData } from '../auditoria/auditoriaUtils';

export const TIPOS_AGENDAMENTO = [
  { valor: 'consorcios', rotulo: 'Consórcios' },
  { valor: 'modais', rotulo: 'Modais' },
  { valor: 'gratuidade', rotulo: 'Gratuidade (Modais)' },
  { valor: 'guardadores', rotulo: 'Guardadores' },
];

// Terça e sexta são os dias com período de pagamento definido.
export const DIAS_AGENDAMENTO = [
  { valor: 2, rotulo: 'Terça-feira', periodo: 'sexta a segunda anteriores' },
  { valor: 5, rotulo: 'Sexta-feira', periodo: 'terça a quinta anteriores' },
];

export const STATUS_EXECUCAO = {
  preparando: { rotulo: 'Preparando', cor: 'warning' },
  preparado: { rotulo: 'Preparado', cor: 'success' },
  erro: { rotulo: 'Erro', cor: 'error' },
};

export const rotuloTipo = (tipo) => TIPOS_AGENDAMENTO.find((t) => t.valor === tipo)?.rotulo || tipo;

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
  const quando = agendamento.recorrente
    ? `Toda ${(agendamento.diasSemana || [])
        .map((d) => DIAS_AGENDAMENTO.find((x) => x.valor === d)?.rotulo.replace('-feira', '').toLowerCase())
        .filter(Boolean)
        .join(' e ')}`
    : `Em ${formatData(agendamento.data)}`;
  const desconto = agendamento.descontarIndevido ? ` · desconta indevidos (até ${formatReais(agendamento.valorDescontoIndevido)} cada)` : '';
  return `${quando}, às ${agendamento.hora}${desconto}`;
}
