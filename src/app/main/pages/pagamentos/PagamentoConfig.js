import { lazy } from 'react';
import { authRoles } from 'src/app/auth';

const PagamentoConsorciosLazy = lazy(() => import('./PagamentoConsorciosApp'));
const PagamentoModaisLazy = lazy(() => import('./PagamentoModaisApp'));
const PagamentoGuardadoresLazy = lazy(() => import('./PagamentoGuardadoresApp'));
const PagamentosIndevidosLazy = lazy(() => import('./indevidos/PagamentosIndevidosApp'));
const PagamentoPermissionariosPendentesLazy = lazy(() => import('./PagamentoPermissionariosPendentesApp'));
const PagamentoGuardadoresPendentesLazy = lazy(() => import('./PagamentoGuardadoresPendentesApp'));
const PagamentoUnicoLazy = lazy(() => import('./unico/PagamentoUnicoApp'));
const PagamentoDescontosLazy = lazy(() => import('./PagamentoDescontosApp'));
const PagamentoTransferenciaArrecadacaoLazy = lazy(() => import('./PagamentoTransferenciaArrecadacaoApp'));
const PagamentoConfiguracoesLazy = lazy(() => import('./PagamentoConfiguracoesApp'));
const PagamentoConsorciosPendenteLazy = lazy(() => import('./PagamentoConsorciosPendenteApp'));
const PagamentoModaisPendenteLazy = lazy(() => import('./PagamentoModaisPendenteApp'));
const PagamentoGuardadoresPendenteLazy = lazy(() => import('./PagamentoGuardadoresPendenteApp'));

const PagamentoConfig = {
  settings: {
    layout: {
      config: {
        footer: {
          display: false,
        },
      },
    },
  },
  auth: authRoles.masterTi,
  routes: [
    {
      path: 'pagamentos/consorcios',
      element: <PagamentoConsorciosLazy />,
    },
    {
      path: 'pagamentos/modais',
      element: <PagamentoModaisLazy />,
    },
    {
      path: 'pagamentos/guardadores',
      element: <PagamentoGuardadoresLazy />,
    },
    {
      path: 'pagamentos/descontos',
      element: <PagamentoDescontosLazy />,
    },
    {
      path: 'pagamentos/transferencia-arrecadacao',
      element: <PagamentoTransferenciaArrecadacaoLazy />,
    },
    {
      path: 'pagamentos/configuracoes',
      element: <PagamentoConfiguracoesLazy />,
    },
    {
      path: 'pagamentos/indevidos',
      auth: authRoles.master,
      element: <PagamentosIndevidosLazy />,
    },
    {
      path: 'pagamentos/pendentes/permissionarios',
      element: <PagamentoPermissionariosPendentesLazy />,
    },
    {
      path: 'pagamentos/pendentes/guardadores',
      element: <PagamentoGuardadoresPendentesLazy />,
    },
    {
      path: 'pagamentos/pendentes/unico',
      element: <PagamentoUnicoLazy />,
    },
    {
      path: 'pagamentos/pendente/consorcios',
      element: <PagamentoConsorciosPendenteLazy />,
    },
    {
      path: 'pagamentos/pendente/modais',
      element: <PagamentoModaisPendenteLazy />,
    },
    {
      path: 'pagamentos/pendente/guardadores',
      element: <PagamentoGuardadoresPendenteLazy />,
    },
  ],
};

export default PagamentoConfig;
