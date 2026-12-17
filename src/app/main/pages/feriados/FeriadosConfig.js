import { lazy } from 'react';
import { authRoles } from 'src/app/auth';

const FeriadosLazy = lazy(() => import('./FeriadosApp'));

const FeriadosConfig = {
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
      path: 'feriados',
      element: <FeriadosLazy />,
    },
  ],
};

export default FeriadosConfig;
