import { lazy } from 'react';
import { authRoles } from 'src/app/auth';

const PermissaoUsuariosApp = lazy(() => import('./PermissaoUsuariosApp'));

const PermissaoUsuariosConfig = {
  settings: {
    layout: {
      config: {
        footer: {
          display: false,
        },
      },
    },
  },
  // Só a role 7 (Admin Master TI); a API faz a mesma exigência.
  auth: authRoles.masterTi,
  routes: [
    {
      path: 'permissao-usuarios',
      element: <PermissaoUsuariosApp />,
    },
  ],
};

export default PermissaoUsuariosConfig;
