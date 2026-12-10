import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Grid,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { DataGrid, ptBR as pt } from '@mui/x-data-grid';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SearchIcon from '@mui/icons-material/Search';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import {
  COR_TIPO,
  ROTULO_CONTA,
  ROTULO_TIPO,
  formatBRL,
  formatData,
  formatQtd,
} from './extratoUtils';
import {
  COR_SITUACAO_CONCILIACAO,
  COR_SITUACAO_PAGAMENTO,
  ROTULO_GRUPO,
  ROTULO_SITUACAO_CONCILIACAO,
  ROTULO_SITUACAO_PAGAMENTO,
  baixarPlanilhaConciliacao,
  descreverMotivo,
  descreverRepagamento,
  filtrarPagamentosConciliacao,
  rotaVoltarDaConciliacao,
} from './conciliacaoUtils';

function authHeaders() {
  const token = window.localStorage.getItem('jwt_access_token');
  return { Authorization: `Bearer ${token}` };
}

const SEVERIDADE = {
  conciliado: 'success',
  aproximado: 'warning',
  ambiguo: 'warning',
  sem_correspondencia: 'info',
};

const COLUNAS = [
  {
    field: 'favorecido',
    headerName: 'Favorecido',
    flex: 1,
    minWidth: 220,
    valueGetter: ({ value }) => value ?? '—',
  },
  { field: 'cpfCnpj', headerName: 'CPF/CNPJ', width: 150 },
  {
    field: 'valor',
    headerName: 'Valor',
    width: 140,
    align: 'right',
    headerAlign: 'right',
    valueFormatter: ({ value }) => formatBRL(value),
  },
  {
    field: 'situacao',
    headerName: 'Situação',
    width: 200,
    renderCell: ({ value }) => (
      <Chip
        size="small"
        label={ROTULO_SITUACAO_PAGAMENTO[value] ?? value}
        sx={{
          bgcolor: COR_SITUACAO_PAGAMENTO[value],
          color: '#fff',
          fontWeight: 500,
        }}
      />
    ),
  },
  {
    field: 'motivo',
    headerName: 'Motivo',
    width: 200,
    valueGetter: ({ row }) => descreverMotivo(row),
  },
  {
    field: 'repagamento',
    headerName: 'Pago de novo em',
    width: 170,
    valueGetter: ({ row }) => descreverRepagamento(row),
  },
  {
    field: 'contaBancaria',
    headerName: 'Banco / Ag. / Conta',
    width: 190,
    valueGetter: ({ row }) => [row.banco, row.agencia, row.conta].filter(Boolean).join(' / '),
  },
  { field: 'nsa', headerName: 'Remessa (NSA)', width: 120 },
  {
    field: 'grupo',
    headerName: 'Forma',
    width: 140,
    valueGetter: ({ value }) => ROTULO_GRUPO[value] ?? value,
  },
  {
    field: 'data',
    headerName: 'Vencimento',
    width: 110,
    valueFormatter: ({ value }) => formatData(value),
  },
];

const SITUACOES = ['pago', 'devolvido', 'devolvido_repago', 'rejeitado', 'em_aberto'];

/**
 * Tela com os pagamentos que compõem um lançamento do extrato (saída de pagamentos ou devolução de TED), calculados
 * pela API a partir da conta, do dia e do valor (ADR 0024 do api-cct). Rota: /extrato-contas/conciliacao/:id.
 */
export default function StatementsConciliacaoApp() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [carregando, setCarregando] = useState(false);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [situacao, setSituacao] = useState(null);
  const [busca, setBusca] = useState('');
  const [paginacao, setPaginacao] = useState({ page: 0, pageSize: 100 });

  useEffect(() => {
    let cancelado = false;
    setDados(null);
    setErro(null);
    setSituacao(null);
    setBusca('');
    setPaginacao({ page: 0, pageSize: 100 });
    setCarregando(true);
    api
      .get(`extrato/dashboard/conciliacao/${id}`, {
        headers: authHeaders(),
      })
      .then((response) => !cancelado && setDados(response.data))
      .catch(
        (error) =>
          !cancelado &&
          setErro(error?.response?.data?.error || 'Não foi possível conciliar este lançamento.')
      )
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [id]);

  const filtrados = useMemo(
    () => filtrarPagamentosConciliacao(dados?.pagamentos, { situacao, busca }),
    [dados, situacao, busca]
  );
  const pagina = filtrados.slice(
    paginacao.page * paginacao.pageSize,
    (paginacao.page + 1) * paginacao.pageSize
  );
  const totalFiltrado = filtrados.reduce((s, p) => s + (Number(p.valor) || 0), 0);

  const exportar = () => {
    baixarPlanilhaConciliacao(dados);
    dispatch(
      showMessage({
        message: `${formatQtd(dados.pagamentos.length)} pagamento(s) exportado(s).`,
        variant: 'success',
      })
    );
  };

  const lancamento = dados?.lancamento;
  const voltar = () => navigate(rotaVoltarDaConciliacao(searchParams, lancamento));

  const escolherSituacao = (s) => {
    setSituacao((atual) => (atual === s ? null : s));
    setPaginacao((atual) => ({ ...atual, page: 0 }));
  };

  return (
    <Box className="p-24 pt-10">
      <Card sx={{ p: 3, mt: 4, mb: 3 }}>
        <Box className="flex flex-wrap items-center justify-between" sx={{ mb: 2 }}>
          <Typography variant="h5" className="font-semibold">
            {lancamento?.tipo === 'C' ? 'Pagamento devolvido' : 'Pagamentos desta saída'}
          </Typography>
          <Box className="flex flex-wrap items-center gap-8">
            <Button
              variant="outlined"
              startIcon={<FileDownloadIcon />}
              disabled={!dados?.pagamentos?.length}
              onClick={exportar}
            >
              Exportar Excel
            </Button>
            <Button startIcon={<ArrowBackIcon />} onClick={voltar}>
              Voltar ao detalhamento
            </Button>
          </Box>
        </Box>
        {lancamento && (
          <Box className="flex flex-wrap items-center gap-8" sx={{ mb: 2 }}>
            <Chip variant="outlined" label={ROTULO_CONTA[lancamento.conta] ?? lancamento.conta} />
            <Chip variant="outlined" label={formatData(lancamento.data)} />
            <Chip
              size="small"
              label={ROTULO_TIPO[lancamento.tipo]}
              sx={{ bgcolor: COR_TIPO[lancamento.tipo], color: '#fff' }}
            />
            <Typography variant="body1">{lancamento.descricao}</Typography>
            <Typography variant="h6" sx={{ ml: 1 }}>
              {formatBRL(lancamento.valor)}
            </Typography>
            {dados && (
              <Chip
                color={COR_SITUACAO_CONCILIACAO[dados.situacao]}
                label={ROTULO_SITUACAO_CONCILIACAO[dados.situacao]}
              />
            )}
          </Box>
        )}

        {carregando && (
          <Box className="flex items-center justify-center" sx={{ py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {erro && <Alert severity="error">{erro}</Alert>}

        {dados && (
          <>
            {dados.observacao && (
              <Alert severity={SEVERIDADE[dados.situacao] ?? 'info'} sx={{ mb: 2 }}>
                {dados.observacao}
              </Alert>
            )}

            <Grid container spacing={3} sx={{ mb: 2 }}>
              <Grid item xs={12} sm="auto">
                <Typography variant="body2" color="text.secondary">
                  Valor no extrato
                </Typography>
                <Typography variant="h6">{formatBRL(dados.lancamento.valor)}</Typography>
              </Grid>
              <Grid item xs={12} sm="auto">
                <Typography variant="body2" color="text.secondary">
                  {dados.tipoConciliacao === 'saida' ? 'Remessas consideradas' : 'Pagamento'}
                </Typography>
                <Typography variant="h6">{formatBRL(dados.valorPagamentos)}</Typography>
              </Grid>
              <Grid item xs={12} sm="auto">
                <Typography variant="body2" color="text.secondary">
                  Diferença
                </Typography>
                <Typography
                  variant="h6"
                  sx={{
                    color: Number(dados.diferenca) ? 'warning.main' : 'success.main',
                  }}
                >
                  {formatBRL(dados.diferenca)}
                </Typography>
              </Grid>
              {Number(dados.valorIntersulDebitoAutorizado) > 0 && (
                <Grid item xs={12} sm="auto">
                  <Typography variant="body2" color="text.secondary">
                    Intersul 5% (débito autorizado à parte)
                  </Typography>
                  <Typography variant="h6">
                    {formatBRL(dados.valorIntersulDebitoAutorizado)}
                  </Typography>
                </Grid>
              )}
            </Grid>

            {dados.remessas?.length > 0 && (
              <Table size="small" sx={{ mb: 3, maxWidth: 900 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Remessa (NSA)</TableCell>
                    <TableCell>Gerada em</TableCell>
                    <TableCell>Forma</TableCell>
                    <TableCell align="right">Pagamentos</TableCell>
                    <TableCell align="right">Valor da remessa</TableCell>
                    <TableCell align="right">Debitado nesta linha</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {dados.remessas.map((r) => (
                    <TableRow key={r.chave}>
                      <TableCell>{r.nsa}</TableCell>
                      <TableCell>{formatData(r.dataGeracao)}</TableCell>
                      <TableCell>{ROTULO_GRUPO[r.grupo] ?? r.grupo}</TableCell>
                      <TableCell align="right">{formatQtd(r.qtd)}</TableCell>
                      <TableCell align="right">{formatBRL(r.valor)}</TableCell>
                      <TableCell align="right">
                        {dados.situacao === 'sem_correspondencia'
                          ? '—'
                          : formatBRL(r.valorConsiderado)}
                        {r.semIntersul && ' (sem os 5% da Intersul)'}
                        {r.semRejeitados && ' (sem os rejeitados)'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {dados.pagamentos?.length > 0 && (
              <>
                <Box className="flex flex-wrap items-center gap-8" sx={{ mb: 2 }}>
                  {SITUACOES.filter((s) => dados.resumo?.[s]?.qtd).map((s) => (
                    <Chip
                      key={s}
                      clickable
                      onClick={() => escolherSituacao(s)}
                      variant={situacao === s ? 'filled' : 'outlined'}
                      sx={
                        situacao === s
                          ? {
                              bgcolor: COR_SITUACAO_PAGAMENTO[s],
                              color: '#fff',
                            }
                          : {
                              borderColor: COR_SITUACAO_PAGAMENTO[s],
                              color: COR_SITUACAO_PAGAMENTO[s],
                            }
                      }
                      label={`${ROTULO_SITUACAO_PAGAMENTO[s]}: ${formatQtd(
                        dados.resumo[s].qtd
                      )} · ${formatBRL(dados.resumo[s].valor)}`}
                    />
                  ))}
                  <TextField
                    size="small"
                    placeholder="Nome ou CPF/CNPJ"
                    value={busca}
                    onChange={(e) => {
                      setBusca(e.target.value);
                      setPaginacao((atual) => ({ ...atual, page: 0 }));
                    }}
                    sx={{ minWidth: 260, ml: 'auto' }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    }}
                  />
                </Box>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  <strong>{formatQtd(filtrados.length)}</strong> pagamento(s) ·{' '}
                  <strong>{formatBRL(totalFiltrado)}</strong>
                </Typography>
                <Box sx={{ height: 'calc(100vh - 360px)', minHeight: 420 }}>
                  <DataGrid
                    rows={pagina}
                    columns={COLUNAS}
                    getRowId={(row) => row.detalheAId}
                    hideFooter
                    disableRowSelectionOnClick
                    localeText={pt.components.MuiDataGrid.defaultProps.localeText}
                  />
                </Box>
                <TablePagination
                  component="div"
                  count={filtrados.length}
                  page={paginacao.page}
                  rowsPerPage={paginacao.pageSize}
                  rowsPerPageOptions={[50, 100, 500, 2000]}
                  onPageChange={(_event, page) => setPaginacao((atual) => ({ ...atual, page }))}
                  onRowsPerPageChange={(event) =>
                    setPaginacao({
                      page: 0,
                      pageSize: Number(event.target.value),
                    })
                  }
                  labelRowsPerPage="Linhas por página:"
                  labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
                />
              </>
            )}
          </>
        )}
      </Card>
    </Box>
  );
}
