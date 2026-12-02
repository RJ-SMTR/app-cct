import { resumirEvolucao, rotuloMes } from './evolucaoPagamentosUtils';

describe('evolucaoPagamentosUtils', () => {
  it('abrevia o mês', () => {
    expect(rotuloMes('2026-11')).toBe('nov/26');
    expect(rotuloMes('2026-01')).toBe('jan/26');
    expect(rotuloMes('')).toBe('-');
  });

  it('resume totais, média, melhor mês e variação do último mês fechado', () => {
    const serie = [
      { mes: '2026-09', pago: 100, aPagar: 0, total: 100, ordens: 5 },
      { mes: '2026-10', pago: 150, aPagar: 0, total: 150, ordens: 6 },
      { mes: '2026-11', pago: 0.1, aPagar: 0.2, total: 0.3, ordens: 1 },
    ];
    const r = resumirEvolucao(serie);
    expect(r.totalPago).toBe(250.1);
    expect(r.totalAPagar).toBe(0.2);
    expect(r.media).toBe(83.43);
    expect(r.melhorMes.mes).toBe('2026-10');
    expect(r.variacao).toBe(50);
    expect(r.mesVariacao).toBe('2026-10');
  });

  it('separa a gratuidade (já incluída em pago e a pagar)', () => {
    const r = resumirEvolucao([
      { mes: '2026-10', pago: 100, aPagar: 50, gratuidadePago: 30, gratuidadeAPagar: 10, total: 150, ordens: 2 },
      { mes: '2026-11', pago: 20, aPagar: 5, gratuidadePago: 0.1, gratuidadeAPagar: 0.2, total: 25, ordens: 1 },
    ]);
    expect(r.gratuidadePago).toBe(30.1);
    expect(r.gratuidadeAPagar).toBe(10.2);
    expect(r.totalGratuidade).toBe(40.3);
  });

  it('não quebra sem dados', () => {
    expect(resumirEvolucao(undefined)).toEqual({ totalPago: 0, totalAPagar: 0, gratuidadePago: 0, gratuidadeAPagar: 0, totalGratuidade: 0, media: 0, melhorMes: null, variacao: null, mesVariacao: null });
    expect(resumirEvolucao([{ mes: '2026-12', pago: 0, aPagar: 650, total: 650, ordens: 1 }]).variacao).toBeNull();
  });
});
