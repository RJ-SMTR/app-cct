import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { api } from 'app/configs/api/api';
import OrdemPagamentoPermissionarioApp from './OrdemPagamentoPermissionarioApp';

// Os caminhos 'app/...' são um alias do webpack, que o Jest não conhece.
jest.mock('app/configs/api/api', () => ({ api: { get: jest.fn() } }), { virtual: true });
jest.mock('app/store/fuse/messageSlice', () => ({ showMessage: () => ({}) }), { virtual: true });
jest.mock('src/app/auth/services/jwtService/jwtServiceConfig', () => ({ odpPermissionarioLista: 'lista' }));
// O dispatch precisa ser sempre o mesmo, como no Redux real: a busca da tela depende dele.
jest.mock('react-redux', () => {
  const dispatch = () => {};
  return { useDispatch: () => dispatch };
});
jest.mock('rsuite', () => ({ DateRangePicker: () => null }));
jest.mock('@mui/x-data-grid', () => ({
  ptBR: { components: { MuiDataGrid: { defaultProps: { localeText: {} } } } },
  DataGrid: ({ rows, columns }) =>
    rows.map((row) =>
      columns.map((column) => (
        <span key={`${row.id}-${column.field}`}>
          {column.valueFormatter ? column.valueFormatter({ value: row[column.field] }) : row[column.field]}
        </span>
      ))
    ),
}));


test('mostra a gratuidade de cada ordem e o total de gratuidade no final', async () => {
  api.get.mockResolvedValue({
    data: {
      data: [{ id: 1, dataOrdem: '2026-12-30', valor: 960, valorGratuidade: 125 }],
      count: 1,
      valorTotal: 960,
      valorTotalGratuidade: 1035015,
    },
  });

  global.IS_REACT_ACT_ENVIRONMENT = true;
  const tela = document.createElement('div');
  const raiz = createRoot(tela);
  await act(async () => raiz.render(<OrdemPagamentoPermissionarioApp />));
  const texto = tela.textContent.replace(/\s/g, ' ');

  expect(texto).toContain('R$ 125,00');
  expect(texto).toContain('Total Gratuidade:R$ 1.035.015,00');
  await act(async () => raiz.unmount());
});
