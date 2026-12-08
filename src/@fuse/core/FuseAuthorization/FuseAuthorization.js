import FuseUtils from '@fuse/utils';
import AppContext from 'app/AppContext';
import { Component } from 'react';
import { matchPath, matchRoutes } from 'react-router-dom';
import withRouter from '@fuse/core/withRouter';
import { authDaRota } from 'src/app/auth/telas/permissoesTelas';
import history from '@history';
import {
  getSessionRedirectUrl,
  setSessionRedirectUrl,
  resetSessionRedirectUrl,
} from '@fuse/core/FuseAuthorization/sessionRedirectUrl';

class FuseAuthorization extends Component {
  constructor(props, context) {
    super(props);
    const { routes } = context;
    this.state = {
      accessGranted: true,
      routes,
      lastUserRole: null,
    };
  }

  componentDidMount() {
    if (!this.state.accessGranted) {
      this.redirectRoute();
    }
  }

  shouldComponentUpdate(nextProps, nextState) {
    return nextState.accessGranted !== this.state.accessGranted;
  }

  componentDidUpdate() {
    if (!this.state.accessGranted) {
      this.redirectRoute();
    }
  }

  static getDerivedStateFromProps(props, state) {
    const { location, userRole, permissoesTelas } = props;
    const { pathname } = location;

    const matchedRoutes = matchRoutes(state.routes, pathname);
    const matchedPath = matchPath({ path: '/conclude-registration/:hash' }, pathname);
    const matchedResetPasswordPath = matchPath({ path: '/reset-password/:hash' }, pathname);

    const matched = matchedRoutes ? matchedRoutes[0] : false;

    const userHasPermission = FuseUtils.hasPermission(authDaRota(matched.route?.path, matched.route?.auth, permissoesTelas), userRole);

    const ignoredPaths = [
      '/',
      '/callback',
      '/sign-in',
      '/sign-out',
      '/logout',
      '/404',
      matchedPath?.pathname,
      matchedResetPasswordPath?.pathname,
      '/forgot-password',
    ];

    if (
      pathname === '/financeiro/sign-in' ||
      pathname === '/admin/sign-in' ||
      pathname === '/sign-in ' ||
      pathname === '/agentes/sign-in'
    ) {
      localStorage.setItem('loginUrl', pathname);
    }

    if (matched && !userHasPermission && !ignoredPaths.includes(pathname)) {
      switch (pathname) {
        case '/financeiro/sign-in':
          setSessionRedirectUrl('/lancamentos');
          break;
        case '/admin/sign-in':
          setSessionRedirectUrl('/admin');
          break;
        case '/agentes/sign-in':
          setSessionRedirectUrl('/agentes');
          break;
        default:
          setSessionRedirectUrl('/profile');
      }
    }

    return {
      accessGranted: matched ? userHasPermission : true,
    };
  }

  redirectRoute() {
    const { userRole } = this.props;
    let redirectUrl = getSessionRedirectUrl() || this.props.loginRedirectUrl;
    // Admin Master abre o sistema no Dashboard de Pagamentos, inclusive ao entrar por /admin/sign-in
    // (essa tela define /admin como destino). Links diretos para outras telas são mantidos.
    if (userRole === 'Admin Master TI' && redirectUrl === '/admin') {
      redirectUrl = '/dashboard-pagamentos';
    }
    const { lastUserRole } = this.state;

    const savedLoginUrl = localStorage.getItem('loginUrl');

    if (!userRole || userRole.length === 0) {
      switch (lastUserRole) {
        case 'Admin Master':
        case 'Admin Master TI':
        case 'LanÃ§ador financeiro':
        case 'Aprovador financeiro':
        case 'Admin Finan':
          setTimeout(() => history.push(savedLoginUrl || '/financeiro/sign-in'), 0);
          break;
        case 'Admin':
          setTimeout(() => history.push(savedLoginUrl || '/admin/sign-in'), 0);
          break;
        case 'Agente':
          setTimeout(() => history.push(savedLoginUrl || '/agentes/sign-in'), 0);
          break;
        default:
          setTimeout(() => history.push(savedLoginUrl || '/sign-in'), 0);
      }
    } else {
      setTimeout(() => history.push(redirectUrl), 0);
      this.setState({ lastUserRole: userRole });

      resetSessionRedirectUrl();
    }
  }

  render() {
    return this.state.accessGranted ? this.props.children : null;
  }
}

FuseAuthorization.contextType = AppContext;

export default withRouter(FuseAuthorization);
