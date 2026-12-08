import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { definirPermissoesTelas, selectPermissoesTelas } from 'app/store/permissoesTelasSlice';
import { ID_PERFIL_TI, TELAS } from 'src/app/auth/telas/catalogo';
import { perfisDaTela, perfisEditaveis } from 'src/app/auth/telas/permissoesTelas';
import { mensagemDeErro } from '../auditoria/auditoriaUtils';

const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });

const grupos = [...new Set(TELAS.map((t) => t.grupo))];

export default function AcessosPorTela() {
  const dispatch = useDispatch();
  const permissoes = useSelector(selectPermissoesTelas);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [alteracao, setAlteracao] = useState(null); // { tela, perfil, incluir } ou { tela, restaurar }
  const [salvando, setSalvando] = useState(false);
  // Separado de `alteracao` para o texto não mudar enquanto a janela fecha.
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    let cancelado = false;
    api
      .get('permissao-telas', { headers: authHeaders() })
      .then((res) => !cancelado && dispatch(definirPermissoesTelas(res.data)))
      .catch((error) => !cancelado && setErro(mensagemDeErro(error, 'Não foi possível carregar os acessos por tela.')))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [dispatch]);

  if (carregando) return <CircularProgress aria-label="Carregando acessos" />;
  if (erro) return <Alert severity="error">{erro}</Alert>;

  const editaveis = perfisEditaveis(permissoes.perfis);
  const ti = permissoes.perfis.find((p) => p.id === ID_PERFIL_TI) || { id: ID_PERFIL_TI, name: 'Admin Master TI' };
  const colunas = [ti, ...editaveis];

  const idsAtuais = (tela) => {
    const nomes = perfisDaTela(tela, permissoes);
    return editaveis.filter((p) => nomes.includes(p.name)).map((p) => p.id);
  };

  const pedirConfirmacao = (pedido) => {
    setAlteracao(pedido);
    setAberto(true);
  };
  const fechar = () => setAberto(false);

  const confirmar = async () => {
    const { tela, perfil, incluir, restaurar } = alteracao;
    setSalvando(true);
    try {
      const url = `permissao-telas/${tela.chave}`;
      const perfis = restaurar ? null : incluir ? [...idsAtuais(tela), perfil.id] : idsAtuais(tela).filter((id) => id !== perfil.id);
      const { data } = restaurar
        ? await api.delete(url, { headers: authHeaders() })
        : await api.put(url, { perfis }, { headers: authHeaders() });
      dispatch(definirPermissoesTelas(data));
      dispatch(showMessage({ message: 'Acesso atualizado.', variant: 'success' }));
      fechar();
    } catch (error) {
      dispatch(showMessage({ message: mensagemDeErro(error, 'Não foi possível alterar o acesso.'), variant: 'error' }));
    } finally {
      setSalvando(false);
    }
  };

  const linha = (tela) => {
    const nomes = perfisDaTela(tela, permissoes);
    const alterada = Boolean(permissoes.personalizadas[tela.chave]);
    return (
      <TableRow key={tela.chave} hover>
        <TableCell component="th" scope="row">
          {tela.titulo}
          {tela.chave === 'guardadores' && (
            <Typography variant="caption" color="text.secondary" display="block">
              O guardador sempre acessa o próprio painel.
            </Typography>
          )}
        </TableCell>
        {colunas.map((perfil) => (
          <TableCell key={perfil.id} align="center">
            <Checkbox
              checked={perfil.id === ID_PERFIL_TI || nomes.includes(perfil.name)}
              disabled={!tela.editavel || perfil.id === ID_PERFIL_TI}
              onChange={(e) => pedirConfirmacao({ tela, perfil, incluir: e.target.checked })}
              inputProps={{ 'aria-label': `${perfil.name} acessa ${tela.titulo}` }}
            />
          </TableCell>
        ))}
        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          {!tela.editavel && <Chip size="small" label="Fixa" variant="outlined" />}
          {alterada && (
            <>
              <Chip size="small" label="Alterada" color="warning" variant="outlined" sx={{ mr: 1 }} />
              <Button size="small" onClick={() => pedirConfirmacao({ tela, restaurar: true })} aria-label={`Restaurar padrão de ${tela.titulo}`}>
                Restaurar padrão
              </Button>
            </>
          )}
        </TableCell>
      </TableRow>
    );
  };

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Marque ou desmarque um perfil para incluí-lo ou excluí-lo da tela. O Admin Master TI acessa tudo. Permissionário (User) e
        guardador (Agente) não entram nas telas administrativas. Quem estiver logado vê o menu novo ao recarregar a página.
      </Typography>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small" stickyHeader aria-label="Acessos por tela">
          <TableHead>
            <TableRow>
              <TableCell>Tela</TableCell>
              {colunas.map((perfil) => (
                <TableCell key={perfil.id} align="center">
                  {perfil.name}
                </TableCell>
              ))}
              <TableCell align="right">Situação</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {grupos.map((grupo) => (
              <React.Fragment key={grupo}>
                <TableRow>
                  <TableCell colSpan={colunas.length + 2} sx={{ fontWeight: 600, backgroundColor: 'action.hover' }}>
                    {grupo}
                  </TableCell>
                </TableRow>
                {TELAS.filter((t) => t.grupo === grupo).map(linha)}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={aberto} onClose={salvando ? undefined : fechar} fullWidth maxWidth="sm">
        <DialogTitle>{alteracao?.restaurar ? 'Restaurar padrão' : alteracao?.incluir ? 'Incluir perfil' : 'Excluir perfil'}</DialogTitle>
        <DialogContent>
          {alteracao && (
            <>
              <Typography>
                {alteracao.restaurar ? (
                  <>
                    Voltar o acesso de <strong>{alteracao.tela.titulo}</strong> ao padrão do sistema?
                  </>
                ) : (
                  <>
                    {alteracao.incluir ? 'Liberar a' : 'Retirar o acesso à'} tela <strong>{alteracao.tela.titulo}</strong>{' '}
                    {alteracao.incluir ? 'para' : 'de'} <strong>{alteracao.perfil.name}</strong>?
                  </>
                )}
              </Typography>
              {alteracao.incluir && ['Pagamentos', 'Pendências e Regularizações'].includes(alteracao.tela.grupo) && (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  Esta tela trata pagamentos. Quem tiver o perfil poderá usar as ações dela.
                </Alert>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
          <Button onClick={fechar} disabled={salvando}>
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
