import { aprovarEmLotes } from './aprovacaoLote';

describe('aprovarEmLotes', () => {
  it('chama lote a lote, avançando o cursor, até não restar nenhum', async () => {
    const enviar = jest
      .fn()
      .mockResolvedValueOnce({ aprovadas: 50, falhas: [], ultimoId: 50, restantes: 10 })
      .mockResolvedValueOnce({ aprovadas: 9, falhas: [{ id: 55, erro: 'x' }], ultimoId: 60, restantes: 0 });
    const progresso = jest.fn();

    const r = await aprovarEmLotes(enviar, { ateId: 60, bqId: undefined, observacao: 'ok' }, progresso);

    expect(r).toEqual({ aprovadas: 59, falhas: [{ id: 55, erro: 'x' }] });
    expect(enviar.mock.calls.map(([c]) => c.aposId)).toEqual([0, 50]);
    expect(enviar.mock.calls.every(([c]) => c.ateId === 60 && c.observacao === 'ok')).toBe(true);
    expect(progresso).toHaveBeenCalledTimes(2);
  });

  it('para se o cursor não avançar', async () => {
    const enviar = jest.fn().mockResolvedValue({ aprovadas: 0, falhas: [], ultimoId: 0, restantes: 5 });

    await aprovarEmLotes(enviar, { ateId: 60 });

    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('se um lote falhar, informa o que já foi aprovado', async () => {
    const enviar = jest
      .fn()
      .mockResolvedValueOnce({ aprovadas: 50, falhas: [], ultimoId: 50, restantes: 10 })
      .mockRejectedValueOnce(new Error('rede'));

    await expect(aprovarEmLotes(enviar, { ateId: 60 })).rejects.toMatchObject({ message: 'rede', parcial: { aprovadas: 50, falhas: [] } });
  });
});
