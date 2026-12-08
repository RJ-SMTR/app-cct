import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import ListagemAuditoria from '../auditoria/ListagemAuditoria';
import { CampoSelecao, CampoTexto } from '../auditoria/campos';
import { mensagemDeErro } from '../auditoria/auditoriaUtils';
import AcessosPorTela from './AcessosPorTela';
import EditarCadastroDialog from './EditarCadastroDialog';
import { ehOProprioUsuario, formatCpfCnpj, identificarUsuario, PERFIL_ADMIN_MASTER_TI } from './permissaoUtils';

const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });

export default function PermissaoUsuariosApp() {
  const dispatch = useDispatch();
  const logado = useSelector(({ user }) => user);
  const roleName = logado?.role?.name;
  const [filtros, setFiltros] = useState({});
  const [perfis, setPerfis] = useState([]);
  const [alteracao, setAlteracao] = useState(null); // { usuario, perfil }
  const [salvando, setSalvando] = useState(false);
  const [edicao, setEdicao] = useState(null); // usuário da linha clicada
  const [aba, setAba] = useState('usuarios');

  useEffect(() => {
    let cancelado = false;
    api
      .get('permissao-usuarios/perfis', { headers: authHeaders() })
      .then((res) => !cancelado && setPerfis(res.data))
      .catch((error) => !cancelado && dispatch(showMessage({ message: mensagemDeErro(error, 'Não foi possível carregar as permissões.'), variant: 'error' })));
    return () => {
      cancelado = true;
    };
  }, [dispatch]);

  if (roleName && roleName !== 'Admin Master TI') {
    return <Navigate to="/" replace />;
  }

  const confirmar = async () => {
    const { usuario, perfil } = alteracao;
    setSalvando(true);
    try {
      await api.patch(`permissao-usuarios/${usuario.id}`, { roleId: perfil.id }, { headers: authHeaders() });
      dispatch(showMessage({ message: 'Permissão alterada.', variant: 'success' }));
      setAlteracao(null);
      setFiltros((atual) => ({ ...atual })); // nova identidade -> recarrega a lista
    } catch (error) {
      dispatch(showMessage({ message: mensagemDeErro(error, 'Não foi possível alterar a permissão.'), variant: 'error' }));
    } finally {
      setSalvando(false);
    }
  };

  const seletorDePermissao = (usuario) => {
    if (perfis.length === 0) return usuario.role?.name || '—';
    const proprio = ehOProprioUsuario(usuario, logado);
    return (
      <Tooltip title={proprio ? 'Você não pode alterar a própria permissão' : ''}>
        <span onClick={(e) => e.stopPropagation()}>
          <TextField
            select
            size="small"
            value={usuario.role?.id ?? ''}
            disabled={proprio}
            onChange={(e) => setAlteracao({ usuario, perfil: perfis.find((p) => p.id === Number(e.target.value)) })}
            SelectProps={{ SelectDisplayProps: { 'aria-label': `Permissão de ${identificarUsuario(usuario)}` } }}
            sx={{ minWidth: 210 }}
          >
            {perfis.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </TextField>
        </span>
      </Tooltip>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
        <Typography variant="h5" fontWeight={600}>
          Permissão de Usuários
        </Typography>
        <Chip size="small" label="Acesso restrito" color="warning" variant="outlined" />
      </Box>
      <Tabs value={aba} onChange={(e, valor) => setAba(valor)} sx={{ mb: 2 }}>
        <Tab value="usuarios" label="Usuários" />
        <Tab value="telas" label="Acessos por tela" />
      </Tabs>

      {aba === 'telas' && <AcessosPorTela />}

      {/* A lista fica montada para não perder o filtro ao trocar de aba. */}
      <Box sx={{ display: aba === 'usuarios' ? 'block' : 'none' }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Todos os usuários do sistema. Clique em um usuário para editar o cadastro. Para trocar a permissão, escolha outra na linha e confirme.
        </Typography>

        <ListagemAuditoria
          endpoint="permissao-usuarios"
          filtrosAplicados={filtros}
          onFiltrar={setFiltros}
          vazio="Nenhum usuário encontrado."
          aoClicarLinha={setEdicao}
          campos={(f, set, filtrar) => (
            <>
              <CampoTexto rotulo="Nome, CPF/CNPJ, código ou e-mail" valor={f.busca} onChange={(busca) => set({ busca })} onEnter={filtrar} largura={320} />
              <CampoSelecao
                rotulo="Permissão"
                valor={f.roleId}
                onChange={(roleId) => set({ roleId })}
                opcoes={perfis.map((p) => ({ valor: p.id, rotulo: p.name }))}
                largura={220}
              />
            </>
          )}
          colunas={[
            { titulo: 'Nome', render: (l) => l.nome || '—', nowrap: false },
            { titulo: 'CPF/CNPJ', render: (l) => formatCpfCnpj(l.cpfCnpj) },
            { titulo: 'Código', render: (l) => l.permitCode || '—' },
            { titulo: 'E-mail', render: (l) => l.email || '—' },
            { titulo: 'Permissão', render: seletorDePermissao },
          ]}
        />
      </Box>

      <EditarCadastroDialog
        usuario={edicao}
        logado={logado}
        onClose={() => setEdicao(null)}
        onSalvo={() => {
          setEdicao(null);
          setFiltros((atual) => ({ ...atual }));
        }}
      />

      <Dialog open={Boolean(alteracao)} onClose={salvando ? undefined : () => setAlteracao(null)} fullWidth maxWidth="sm">
        <DialogTitle>Alterar permissão</DialogTitle>
        <DialogContent>
          {alteracao && (
            <>
              <Typography sx={{ mb: 1 }}>
                Alterar a permissão de <strong>{identificarUsuario(alteracao.usuario)}</strong> de{' '}
                <strong>{alteracao.usuario.role?.name || 'nenhuma'}</strong> para <strong>{alteracao.perfil.name}</strong>?
              </Typography>
              <Typography variant="body2" color="text.secondary">
                A mudança altera o que o usuário pode acessar. Peça para ele sair e entrar de novo no sistema.
              </Typography>
              {alteracao.perfil.id === PERFIL_ADMIN_MASTER_TI && (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  O Admin Master TI tem acesso total ao sistema, inclusive para alterar permissões.
                </Alert>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
          <Button onClick={() => setAlteracao(null)} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="contained" color="secondary" onClick={confirmar} disabled={salvando} startIcon={salvando ? <CircularProgress size={18} /> : null}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
