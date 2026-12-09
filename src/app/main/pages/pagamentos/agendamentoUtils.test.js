import { descreverAgendamento, ehTercaOuSexta, rotuloTipo } from './agendamentoUtils';

describe('agendamentoUtils', () => {
  it('só aceita terça e sexta', () => {
    expect(ehTercaOuSexta('2026-12-15')).toBe(true);
    expect(ehTercaOuSexta('2026-12-18')).toBe(true);
    ['2026-12-14', '2026-12-16', '2026-12-19', '', undefined, '15/12/2026'].forEach((d) => expect(ehTercaOuSexta(d)).toBe(false));
  });

  it('descreve o agendamento recorrente e o único', () => {
    expect(descreverAgendamento({ recorrente: true, diasSemana: [2, 5], hora: '08:00' })).toBe('Toda terça e sexta, às 08:00');
    expect(descreverAgendamento({ recorrente: true, diasSemana: [5], hora: '07:30' })).toBe('Toda sexta, às 07:30');
    expect(descreverAgendamento({ recorrente: false, data: '2026-12-15', hora: '08:00' })).toBe('Em 15/12/2026, às 08:00');
  });

  it('mostra o nome do tipo de pagamento', () => {
    expect(rotuloTipo('gratuidade')).toBe('Gratuidade (Modais)');
    expect(rotuloTipo('outro')).toBe('outro');
  });
});
