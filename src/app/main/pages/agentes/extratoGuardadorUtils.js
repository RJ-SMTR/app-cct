const pad = (n) => String(n).padStart(2, '0');
const paraIso = (data) => `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}`;

/** [início, fim] em yyyy-MM-dd para os atalhos do extrato. Sem argumento: o mês atual. */
export function intervaloPadrao(tipo = 'mesAtual', hoje = new Date()) {
  if (tipo === 'mesAnterior') {
    return [paraIso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), paraIso(new Date(hoje.getFullYear(), hoje.getMonth(), 0))];
  }
  if (tipo === 'ultimos90') {
    const inicio = new Date(hoje);
    inicio.setDate(inicio.getDate() - 89);
    return [paraIso(inicio), paraIso(hoje)];
  }
  return [paraIso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), paraIso(hoje)];
}

export const periodoValido = (inicio, fim) => Boolean(inicio) && Boolean(fim) && inicio <= fim;

const dataBr = (iso) => {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : '';
};

/** Linhas da planilha: cabeçalho, uma linha por movimento (débito com valor negativo) e os totais. */
export function linhasParaPlanilha(extrato, nome) {
  const linhas = [
    ['Extrato do guardador'],
    [nome || `Usuário ${extrato.userId}`],
    [`Período: ${dataBr(extrato.dataInicio)} a ${dataBr(extrato.dataFim)}`],
    [],
    ['Data', 'Tipo', 'Descrição', 'Origem', 'Remessa NSA', 'Valor', 'Saldo acumulado'],
  ];
  extrato.movimentos.forEach((m) => {
    linhas.push([
      dataBr(m.data),
      m.tipo === 'debito' ? 'Débito' : 'Crédito',
      m.descricao,
      m.pagador || '',
      m.remessaNsa || '',
      m.tipo === 'debito' ? -m.valor : m.valor,
      m.saldoAcumulado,
    ]);
  });
  linhas.push([]);
  linhas.push(['Total creditado', '', '', '', '', extrato.totais.totalCreditado]);
  linhas.push(['Total debitado', '', '', '', '', -extrato.totais.totalDebitado]);
  linhas.push(['Total pago (líquido)', '', '', '', '', extrato.totais.totalLiquido]);
  return linhas;
}
