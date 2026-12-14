import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Grid,
  IconButton,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RefreshIcon from '@mui/icons-material/Refresh';
import EditIcon from '@mui/icons-material/Edit';
import dayjs from 'dayjs';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { formatBRL, formatQtd } from './dashboardPagamentosUtils';
import DialogDescontoGrupo from './DialogDescontoGrupo';
import {
  MODO_PROXIMO,
  contaBancaria,
  dataDaUrl,
  formatPercentual,
  gruposVisiveis,
  paramsProximoPagamento,
  percentualAgrupado,
  rotuloCiclo,
  rotuloPagamento,
  totalComDesconto,
} from './proximoPagamentoUtils';

function authHeaders() {
  const token = window.localStorage.getItem('jwt_access_token');
  return { Authorization: `Bearer ${token}` };
}

const AVISO_CETT =
  'A gratuidade só é agrupada no dia da remessa: o valor é a soma da gratuidade das ordens do ciclo e costuma sair ' +
  'até 0,1% acima do remetido.';

/** "Vigente desde 04/12 · alterado por Fulana em 07/12/2026 10:15". */
function detalheDesconto(desconto) {
  const partes = [`Vigente desde ${dayjs(desconto.vigenteDesde).format('DD/MM/YYYY')}`];
  if (desconto.alteradoPor || desconto.alteradoEm) {
    partes.push(
      `alterado${desconto.alteradoPor ? ` por ${desconto.alteradoPor}` : ''}${
        desconto.alteradoEm ? ` em ${dayjs(desconto.alteradoEm).format('DD/MM/YYYY HH:mm')}` : ''
      }`
    );
  }
  return partes.join(' · ');
}

/** Quanto uma conta pagadora precisa ter no pagamento, por consórcio/modal. */
function CartaoConta({ conta, onEditar }) {
  const grupos = gruposVisiveis(conta);
  const descontoConta = Number(conta.desconto) || 0;
  const percentual = percentualAgrupado(conta);
  const bancaria = contaBancaria(conta);

  return (
    <Card sx={{ p: 3, height: '100%' }}>
      <Box className="flex flex-wrap items-center gap-8" sx={{ mb: 0.5 }}>
        <Typography variant="h6" className="font-semibold">
          {conta.nome}
        </Typography>
        {conta.previsao && (
          <Tooltip title={AVISO_CETT}>
            <Chip size="small" color="warning" variant="outlined" label="previsão" />
          </Tooltip>
        )}
      </Box>
      {bancaria && (
        <Typography variant="body2" color="text.secondary">
          {bancaria}
        </Typography>
      )}

      <Box sx={{ my: 2, p: 2, borderRadius: 1, bgcolor: 'action.hover' }}>
        <Typography variant="caption" color="text.secondary">
          Precisa ter
        </Typography>
        <Typography variant="h4" className="font-semibold" sx={{ lineHeight: 1.2 }}>
          {formatBRL(totalComDesconto(conta))}
        </Typography>
        {descontoConta > 0 && (
          <Typography variant="body2" color="text.secondary">
            {formatBRL(conta.total)} sem desconto − {formatBRL(descontoConta)} de desconto
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {formatBRL(conta.agrupado)} já agrupados ({percentual}%) · {formatQtd(conta.ordens)}{' '}
          ordem(ns)
        </Typography>
        <LinearProgress
          variant="determinate"
          value={percentual}
          sx={{ mt: 0.5, height: 6, borderRadius: 3 }}
          aria-label="Parte já agrupada"
        />
      </Box>

      {grupos.length === 0 ? (
        <Alert severity="info">Nenhuma ordem neste ciclo.</Alert>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table
            size="small"
            sx={{
              '& th, & td': { px: 1 },
              '& td:not(:first-of-type)': { whiteSpace: 'nowrap' },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Consórcio / modal</TableCell>
                <TableCell align="right">Valor</TableCell>
                <TableCell align="right">Valor c/ desconto</TableCell>
                <TableCell align="right">Já agrupado</TableCell>
                <TableCell padding="checkbox" />
              </TableRow>
            </TableHead>
            <TableBody>
              {grupos.map((g) => (
                <TableRow key={g.grupo}>
                  <TableCell>{g.grupo}</TableCell>
                  <TableCell align="right">{formatBRL(g.total)}</TableCell>
                  <TableCell align="right">
                    {formatBRL(totalComDesconto(g))}
                    {g.desconto && (
                      <Tooltip title={detalheDesconto(g.desconto)}>
                        <Typography
                          variant="caption"
                          color="success.main"
                          component="div"
                          sx={{ whiteSpace: 'nowrap' }}
                        >
                          −{formatPercentual(g.desconto.percentual)} ({formatBRL(g.desconto.valor)})
                        </Typography>
                      </Tooltip>
                    )}
                  </TableCell>
                  <TableCell align="right">{formatBRL(g.agrupado)}</TableCell>
                  <TableCell padding="checkbox">
                    <Tooltip title="Editar desconto">
                      <IconButton
                        size="small"
                        aria-label={`Editar desconto de ${g.grupo}`}
                        onClick={() => onEditar(conta, g)}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      {conta.conta === 'bilhetagem' && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
          O valor remetido pode sair menor que o previsto por abatimentos (ex.: pagamento indevido).
        </Typography>
      )}
    </Card>
  );
}

/** Modo "Próximo pagamento": quanto cada conta pagadora precisa ter no próximo pagamento pendente. */
export default function ProximoPagamento() {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const [carregando, setCarregando] = useState(false);
  const [dados, setDados] = useState(null);
  const [edicao, setEdicao] = useState(null);

  const consultar = useCallback(
    (data) => {
      // O dia escolhido fica na URL; sem ele, a API escolhe o próximo pagamento pendente.
      setSearchParams(data ? { modo: MODO_PROXIMO, data } : { modo: MODO_PROXIMO }, {
        replace: true,
      });
      setCarregando(true);
      api
        .get('dashboard/pagamentos/proximo-pagamento', {
          headers: authHeaders(),
          params: paramsProximoPagamento({ data }),
        })
        .then((response) => setDados(response.data))
        .catch((error) => {
          setDados(null);
          dispatch(
            showMessage({
              message:
                error?.response?.data?.error || 'Não foi possível carregar o próximo pagamento.',
            })
          );
        })
        .finally(() => setCarregando(false));
    },
    [dispatch, setSearchParams]
  );

  useEffect(() => {
    consultar(dataDaUrl(searchParams));
    // Só a carga inicial; as próximas consultas vêm dos botões.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Card sx={{ p: 3, mb: 3 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Quanto cada conta pagadora precisa ter no pagamento, pela soma das ordens do ciclo. A
          conta Rotativo não segue ciclo e não aparece aqui.
        </Typography>
        <Box className="flex flex-wrap items-center justify-between gap-16">
          <Box>
            {dados && (
              <>
                <Typography variant="h6" className="font-semibold">
                  {rotuloPagamento(dados)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {rotuloCiclo(dados)}
                  {dados.remetido ? ' · remessa já enviada' : ''}
                </Typography>
              </>
            )}
          </Box>
          <Box className="flex flex-wrap gap-8">
            <Button
              size="small"
              startIcon={<ChevronLeftIcon />}
              disabled={carregando || !dados}
              onClick={() => consultar(dados.cicloAnterior)}
            >
              Ciclo anterior
            </Button>
            <Button
              size="small"
              endIcon={<ChevronRightIcon />}
              disabled={carregando || !dados}
              onClick={() => consultar(dados.cicloSeguinte)}
            >
              Ciclo seguinte
            </Button>
            <Button
              variant="contained"
              color="secondary"
              startIcon={<RefreshIcon />}
              disabled={carregando}
              onClick={() => consultar(dataDaUrl(searchParams))}
            >
              Atualizar
            </Button>
          </Box>
        </Box>
      </Card>

      {carregando && (
        <Box className="flex items-center justify-center" sx={{ py: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {!carregando && !dados && (
        <Alert severity="warning">Sem dados para exibir. Clique em Atualizar.</Alert>
      )}

      {!carregando && dados && (
        <Grid container spacing={3}>
          {dados.contas.map((conta) => (
            <Grid item xs={12} md={6} key={conta.conta}>
              <CartaoConta
                conta={conta}
                onEditar={(contaEditada, grupo) => setEdicao({ conta: contaEditada, grupo })}
              />
            </Grid>
          ))}
        </Grid>
      )}

      {dados && (
        <DialogDescontoGrupo
          edicao={edicao}
          ciclo={dados.ciclo}
          onClose={() => setEdicao(null)}
          onSalvo={(resposta) => {
            setDados(resposta);
            setEdicao(null);
          }}
        />
      )}
    </>
  );
}
