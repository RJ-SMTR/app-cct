export const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** 'yyyy-MM' -> 'nov/26'. */
export function rotuloMes(mes) {
  const [ano, numero] = String(mes || '').split('-');
  const nome = MESES_ABREV[Number(numero) - 1];
  return nome && ano ? `${nome}/${ano.slice(2)}` : '-';
}

const centavos = (v) => Math.round(Number(v || 0) * 100);

/**
 * Resume a série mensal: totais, média mensal (só dos meses com ordem), melhor mês (maior valor pago) e variação do último mês
 * fechado em relação ao anterior. O mês atual (último da série) entra nos totais, mas não na variação, por estar incompleto.
 */
export function resumirEvolucao(serie) {
  const meses = Array.isArray(serie) ? serie : [];
  const totalPago = meses.reduce((t, m) => t + centavos(m.pago), 0) / 100;
  const totalAPagar = meses.reduce((t, m) => t + centavos(m.aPagar), 0) / 100;
  const gratuidadePago = meses.reduce((t, m) => t + centavos(m.gratuidadePago), 0) / 100;
  const gratuidadeAPagar = meses.reduce((t, m) => t + centavos(m.gratuidadeAPagar), 0) / 100;
  const comOrdem =meses.filter((m) => Number(m.ordens) > 0);
  const media = comOrdem.length ? Math.round(comOrdem.reduce((t, m) => t + centavos(m.total), 0) / comOrdem.length) / 100 : 0;
  const melhor = meses.reduce((acc, m) => (!acc || centavos(m.pago) > centavos(acc.pago) ? m : acc), null);

  const fechados = meses.slice(0, -1);
  const ultimo = fechados[fechados.length - 1];
  const anterior = fechados[fechados.length - 2];
  const variacao = ultimo && anterior && centavos(anterior.total) > 0 ? ((centavos(ultimo.total) - centavos(anterior.total)) / centavos(anterior.total)) * 100 : null;

  return { totalPago, totalAPagar, gratuidadePago, gratuidadeAPagar, totalGratuidade: (centavos(gratuidadePago) + centavos(gratuidadeAPagar)) / 100, media, melhorMes: melhor && centavos(melhor.pago) > 0 ? melhor : null, variacao, mesVariacao: ultimo?.mes ?? null };
}
