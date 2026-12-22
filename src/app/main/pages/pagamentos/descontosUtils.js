import { formatBRL, formatData } from '../auditoria/auditoriaUtils';

/** Consórcios pagos pela conta Bilhetagem, mais JAE e Metrô; modais e gratuidade não têm desconto. */
export const CONSORCIOS_DESCONTO = [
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
];
/** O banco debita à parte só uma parte do pagamento da Intersul. */
export const CONSORCIO_COM_DEBITO_A_PARTE = 'Intersul';

export const EFEITOS_DESCONTO = [
  {
    valor: 'retido',
    rotulo: 'Retido',
    ajuda: 'O consórcio não recebe este valor e ele fica na conta.',
  },
  {
    valor: 'debito_a_parte',
    rotulo: 'Débito à parte',
    ajuda: 'Sai da remessa, mas o banco debita da conta separadamente. Só para a Intersul.',
  },
];

export const FORMAS_DESCONTO = [
  { valor: 'percentual', rotulo: 'Percentual' },
  { valor: 'valor', rotulo: 'Valor em R$' },
];

export const SITUACOES_DESCONTO = {
  vigente: { rotulo: 'Vigente', cor: 'success' },
  programado: { rotulo: 'Programado', cor: 'info' },
  encerrado: { rotulo: 'Encerrado', cor: 'default' },
};

export const TAMANHO_DESCRITIVO = 200;
const LIMITE_VALOR = 1e12;

export const rotuloEfeito = (efeito) =>
  EFEITOS_DESCONTO.find((e) => e.valor === efeito)?.rotulo || efeito;

const somarDias = (iso, dias) => {
  const data = new Date(`${iso}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
};

const dataValida = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const data = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === iso;
};

/** Ciclo de pagamento do dia: sexta a segunda ou terça a quinta. Null sem data válida. */
export const cicloDoDia = (iso) => {
  if (!dataValida(iso)) return null;
  const dia = new Date(`${iso}T12:00:00Z`).getUTCDay();
  const tercaAQuinta = dia >= 2 && dia <= 4;
  const inicio = somarDias(iso, tercaAQuinta ? 2 - dia : -((dia + 2) % 7));
  return { inicio, fim: somarDias(inicio, tercaAQuinta ? 2 : 3) };
};

export const rotuloCicloDoDia = (iso) => {
  const ciclo = cicloDoDia(iso);
  return ciclo ? `Ciclo de ${formatData(ciclo.inicio)} a ${formatData(ciclo.fim)}` : '';
};

const erroDaQuantia = (forma, quantia) => {
  const numero = typeof quantia === 'number' && Number.isFinite(quantia) ? quantia : NaN;
  if (Number.isNaN(numero)) return 'Informe a quantia.';
  if (Number(numero.toFixed(2)) !== numero) return 'Use até 2 casas decimais.';
  if (forma === 'percentual')
    return numero > 0 && numero < 100 ? '' : 'O percentual deve ser maior que 0 e menor que 100.';
  return numero >= 0.01 && numero < LIMITE_VALOR ? '' : 'O valor deve ser de pelo menos R$ 0,01.';
};

/** Mesmas regras da API, com uma mensagem por campo; objeto vazio quando pode salvar. */
export const errosDoDesconto = (form) => {
  const descritivo = (form.descritivo || '').trim();
  const inicio = cicloDoDia(form.cicloInicio);
  const fim = form.cicloFim ? cicloDoDia(form.cicloFim) : null;
  let erroFim = '';
  if (form.cicloFim && !fim) erroFim = 'Informe uma data válida.';
  else if (fim && inicio && fim.inicio < inicio.inicio)
    erroFim = 'O último ciclo não pode ser anterior ao primeiro.';

  const erros = {
    consorcio: CONSORCIOS_DESCONTO.includes(form.consorcio) ? '' : 'Escolha o consórcio.',
    efeito:
      form.efeito === 'debito_a_parte' && form.consorcio !== CONSORCIO_COM_DEBITO_A_PARTE
        ? `"Débito à parte" só vale para a ${CONSORCIO_COM_DEBITO_A_PARTE}.`
        : '',
    quantia: erroDaQuantia(form.forma, form.quantia),
    descritivo:
      descritivo && descritivo.length <= TAMANHO_DESCRITIVO
        ? ''
        : `Informe um descritivo de até ${TAMANHO_DESCRITIVO} caracteres.`,
    cicloInicio: inicio ? '' : 'Informe um dia do primeiro ciclo.',
    cicloFim: erroFim,
  };
  return Object.fromEntries(Object.entries(erros).filter(([, mensagem]) => mensagem));
};

export const erroDoEncerramento = (aPartirDe) =>
  dataValida(aPartirDe) ? '' : 'Informe um dia do primeiro ciclo sem o desconto.';

/** Corpo comum ao cadastro e à alteração; o consórcio só vai no cadastro. */
export const corpoDoDesconto = ({ efeito, forma, quantia, descritivo, cicloInicio, cicloFim }) => ({
  efeito,
  forma,
  quantia,
  descritivo: descritivo.trim(),
  cicloInicio,
  cicloFim: cicloFim || null,
});

export const descreverQuantia = ({ forma, quantia }) =>
  forma === 'percentual'
    ? `${Number(quantia).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
    : formatBRL(quantia);

/** A API guarda o primeiro dia de cada ciclo; o desconto vale até o último dia do último ciclo. */
export const rotuloVigencia = ({ cicloInicio, cicloFim, encerrado }) => {
  if (encerrado) return `Encerrado a partir de ${formatData(cicloInicio)}`;
  return cicloFim
    ? `${formatData(cicloInicio)} a ${formatData(cicloDoDia(cicloFim)?.fim)}`
    : `Desde ${formatData(cicloInicio)}`;
};

/** Mudança que já foi salva para um ciclo seguinte de um desconto que hoje ainda vale como antes. */
export const proximaMudanca = (desconto) => {
  if (!desconto.vigente || desconto.vigente.id === desconto.id) return '';
  const aPartir = `a partir de ${formatData(desconto.cicloInicio)}`;
  return desconto.encerrado
    ? `Encerra ${aPartir}`
    : `Muda para ${descreverQuantia(desconto)} ${aPartir}`;
};

/** Avisos que o preparo devolve nos pagamentos (descontos limitados ao valor de um ciclo), um por consórcio e aviso. */
export const avisosDoPreparo = (linhas) => [
  ...new Set(
    (linhas || []).flatMap((l) => (l.avisos || []).map((a) => `${l.nomeConsorcio}: ${a}`))
  ),
];

/** "Débito autorizado (débito à parte): R$ 5.000,00 · Desconto judicial: R$ 1.000,00". */
export const resumoDescontos = (descontos) =>
  (descontos || [])
    .map(
      (d) =>
        `${d.descritivo}${d.efeito === 'debito_a_parte' ? ' (débito à parte)' : ''}: ${formatBRL(
          d.valor
        )}`
    )
    .join(' · ');
