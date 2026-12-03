const ROTULOS = {
  naoAgrupado: 'Não agrupado',
  agrupado: 'Agrupado, falta preparar',
  rejeitado: 'Rejeitado',
  emAndamento: 'Em andamento',
};

export function rotuloSituacao(item) {
  const rotulo = ROTULOS[item?.situacao] || item?.situacao || '-';
  return item?.situacao === 'rejeitado' && item.motivo ? `${rotulo} (${item.motivo})` : rotulo;
}

export function observacao(item) {
  if (item.bloqueio) return `Corrigir cadastro: ${item.bloqueio}`;
  if (item.impedimento) return item.impedimento;
  if (item.podeRepagar) return 'Marque para pagar de novo';
  return 'Entra no preparo';
}

const somar = (itens) => itens.reduce((total, i) => total + Math.round(Number(i.valor || 0) * 100), 0) / 100;

/** O que o preparo vai pagar: as linhas que entram sozinhas mais as rejeitadas marcadas. */
export function resumirSelecao(itens, selecionadas) {
  const marcadas = new Set(selecionadas);
  const incluidas = (itens || []).filter((i) => i.entraNoPreparo || (i.podeRepagar && marcadas.has(i.id)));
  return {
    incluidas,
    quantidade: incluidas.length,
    valor: somar(incluidas),
    rejeitadas: incluidas.filter((i) => i.podeRepagar).map((i) => i.id),
    bloqueadas: incluidas.filter((i) => i.bloqueio),
    valorEmAberto: somar(itens || []),
  };
}
