/**
 * Aprova em sequência os lotes de pendentes da quarentena até não restar nenhum do retrato confirmado (`ateId`).
 * `enviar(corpo)` faz a chamada de um lote; `onProgresso` recebe o acumulado a cada lote. Se uma chamada falhar,
 * o erro sai com `parcial` (o que já tinha sido feito).
 */
export async function aprovarEmLotes(enviar, { ateId, bqId, observacao }, onProgresso) {
  const total = { aprovadas: 0, falhas: [] };
  let aposId = 0;
  let restantes = 1;

  while (restantes > 0) {
    let lote;
    try {
      // Um lote só começa depois do anterior terminar.
      // eslint-disable-next-line no-await-in-loop
      lote = await enviar({ ateId, aposId, bqId, observacao });
    } catch (error) {
      error.parcial = { ...total };
      throw error;
    }
    total.aprovadas += lote.aprovadas;
    total.falhas = [...total.falhas, ...lote.falhas];
    onProgresso?.({ ...total });
    // Sem avanço do cursor não há o que continuar (evita repetir o mesmo lote).
    restantes = lote.ultimoId > aposId ? lote.restantes : 0;
    aposId = lote.ultimoId;
  }

  return total;
}
