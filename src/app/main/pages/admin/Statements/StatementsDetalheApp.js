import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Alert, Box, Button, Card, Chip, CircularProgress, Grid, IconButton, InputAdornment, MenuItem, TablePagination, TextField, Tooltip, Typography } from '@mui/material';
import { DataGrid, ptBR as pt } from '@mui/x-data-grid';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SearchIcon from '@mui/icons-material/Search';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import dayjs from 'dayjs';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import PeriodDatePicker, { periodRequiredRules } from 'app/shared-components/PeriodDatePicker';
import {
  COR_TIPO,
  ROTA_EXTRATO,
  ROTULO_CONTA,
  ROTULO_TIPO,
  baixarPlanilha,
  formatBRL,
  formatData,
  formatQtd,
  lerFiltrosDetalhe,
  nomeArquivoExportacao,
  toIsoDate,
} from './extratoUtils';
import { tipoConciliacaoDaLinha } from './conciliacaoUtils';
import ConciliacaoDialog from './ConciliacaoDialog';

const BUSCA_MINIMA = 2;

function authHeaders() {
  const token = window.localStorage.getItem('jwt_access_token');
  return { Authorization: `Bearer ${token}` };
}

/** Colunas do grid; a primeira abre a conciliação das saídas de pagamento e devoluções de TED. */
const colunas = (abrirConciliacao) => [
  {
    field: 'conciliacao',
    headerName: '',
    width: 56,
    sortable: false,
    filterable: false,
    disableColumnMenu: true,
    renderCell: ({ row }) =>
      tipoConciliacaoDaLinha(row) ? (
        <Tooltip title={row.tipo === 'C' ? 'Ver o pagamento devolvido' : 'Ver os pagamentos desta saída'}>
          <IconButton
            size="small"
            color="primary"
            onClick={(event) => {
              event.stopPropagation();
              abrirConciliacao(row);
            }}
          >
            <ReceiptLongIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null,
  },
  { field: 'data', headerName: 'Data', width: 110, valueFormatter: ({ value }) => formatData(value) },
  {
    field: 'tipo',
    headerName: 'Tipo',
    width: 110,
    renderCell: ({ value }) => <Chip size="small" label={ROTULO_TIPO[value] ?? value} sx={{ bgcolor: COR_TIPO[value], color: '#fff', fontWeight: 500 }} />,
  },
  {
    field: 'valor',
    headerName: 'Valor',
    width: 160,
    align: 'right',
    headerAlign: 'right',
    valueFormatter: ({ value }) => formatBRL(value),
  },
  { field: 'descricao', headerName: 'Histórico', flex: 1, minWidth: 220 },
  { field: 'numeroDocumento', headerName: 'Documento', width: 170 },
  { field: 'numeroInscricao', headerName: 'CNPJ/CPF', width: 150 },
  { field: 'nomeFavorecido', headerName: 'Nome Favorecido', width: 240 },
  { field: 'numeroConta', headerName: 'Conta', width: 140 },
  { field: 'nsr', headerName: 'NSR', width: 80 },
];

const tiposDaUrl = (tipo) => (tipo === 'C' || tipo === 'D' ? [tipo] : []);

const VAZIO = { total: 0, entradas: 0, saidas: 0, itens: [] };

export default function StatementsDetalheApp() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const filtros = useMemo(() => lerFiltrosDetalhe(searchParams), [searchParams]);

  const paraData = (iso) => (iso ? dayjs(iso).toDate() : null);
  const [busca, setBusca] = useState(filtros.busca ?? '');
  const [nome, setNome] = useState(filtros.nome ?? '');
  const [tipos, setTipos] = useState(tiposDaUrl(filtros.tipo));
  const [periodo, setPeriodo] = useState([paraData(filtros.dataInicio), paraData(filtros.dataFim)]);
  const [erroPeriodo, setErroPeriodo] = useState(null);
  const [erroBusca, setErroBusca] = useState(null);

  // Mantém os campos iguais à URL (voltar/avançar do navegador ou clique em outro ponto do dashboard).
  useEffect(() => {
    setBusca(filtros.busca ?? '');
    setNome(filtros.nome ?? '');
    setTipos(tiposDaUrl(filtros.tipo));
    setPeriodo([paraData(filtros.dataInicio), paraData(filtros.dataFim)]);
    setErroPeriodo(null);
    setErroBusca(null);
  }, [filtros]);

  const aplicarFiltros = (event, { limparBusca = false } = {}) => {
    event?.preventDefault();
    const validacao = periodRequiredRules.validate(periodo);
    if (validacao !== true) {
      setErroPeriodo(validacao);
      return;
    }
    const termo = limparBusca ? '' : busca.trim();
    const termoNome = limparBusca ? '' : nome.trim();
    if ((termo && termo.length < BUSCA_MINIMA) || (termoNome && termoNome.length < BUSCA_MINIMA)) {
      setErroBusca(`Digite ao menos ${BUSCA_MINIMA} caracteres.`);
      return;
    }
    setErroPeriodo(null);
    setErroBusca(null);
    // Mudar o período invalida o "dia" escolhido num gráfico.
    const proximo = { ...filtros, busca: termo || undefined, nome: termoNome || undefined, tipo: tipos.length === 1 ? tipos[0] : undefined, dataInicio: toIsoDate(periodo[0]), dataFim: toIsoDate(periodo[1]) };
    if (proximo.dia && (proximo.dia < proximo.dataInicio || proximo.dia > proximo.dataFim)) delete proximo.dia;
    setSearchParams(Object.fromEntries(Object.entries(proximo).filter(([, valor]) => valor)));
  };

  const [paginacao, setPaginacao] = useState({ page: 0, pageSize: 100 });
  const [carregando, setCarregando] = useState(false);
  const [resultado, setResultado] = useState(VAZIO);
  const [conciliando, setConciliando] = useState(null);
  const COLUNAS = useMemo(() => colunas(setConciliando), []);
  const filtrosValidos = Boolean(filtros.conta && filtros.dataInicio && filtros.dataFim);

  useEffect(() => {
    setPaginacao((atual) => ({ ...atual, page: 0 }));
  }, [filtros]);

  useEffect(() => {
    if (!filtrosValidos) return undefined;
    let cancelado = false;
    setCarregando(true);
    api
      .get('extrato/dashboard/detalhe', { headers: authHeaders(), params: { ...filtros, page: paginacao.page + 1, pageSize: paginacao.pageSize } })
      .then((response) => !cancelado && setResultado(response.data))
      .catch((error) => {
        if (cancelado) return;
        setResultado(VAZIO);
        dispatch(showMessage({ message: error?.response?.data?.error || 'Não foi possível carregar o detalhe do extrato.', variant: 'error' }));
      })
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [dispatch, filtros, filtrosValidos, paginacao.page, paginacao.pageSize]);

  const [exportando, setExportando] = useState(false);
  const exportarExcel = async () => {
    setExportando(true);
    try {
      const { data } = await api.get('extrato/dashboard/exportar', { headers: authHeaders(), params: filtros });
      baixarPlanilha(data.itens, nomeArquivoExportacao(filtros));
      dispatch(showMessage({ message: `${formatQtd(data.itens.length)} lançamento(s) exportado(s).`, variant: 'success' }));
    } catch (error) {
      dispatch(showMessage({ message: error?.response?.data?.error || 'Não foi possível exportar o extrato para o Excel.', variant: 'error' }));
    } finally {
      setExportando(false);
    }
  };

  const voltar = () => navigate(`${ROTA_EXTRATO}?dataInicio=${filtros.dataInicio ?? ''}&dataFim=${filtros.dataFim ?? ''}`);

  const chips = [
    ['Conta', ROTULO_CONTA[filtros.conta] ?? filtros.conta],
    ['Tipo', ROTULO_TIPO[filtros.tipo]],
    ['Histórico', filtros.descricao],
    ['Dia', filtros.dia && formatData(filtros.dia)],
    ['Favorecido', filtros.nome],
    ['Busca', filtros.busca],
    ['Período', filtros.dataInicio && `${formatData(filtros.dataInicio)} a ${formatData(filtros.dataFim)}`],
  ].filter(([, valor]) => valor);

  return (
    <Box className="p-24 pt-10">
      <Card sx={{ p: 3, mt: 4, mb: 3 }}>
        <Box className="flex flex-wrap items-center justify-between" sx={{ mb: 2 }}>
          <Typography variant="h5" className="font-semibold">
            Detalhamento do extrato
          </Typography>
          <Button startIcon={<ArrowBackIcon />} onClick={voltar}>
            Voltar ao extrato
          </Button>
        </Box>
        <Box className="flex flex-wrap items-center gap-8" sx={{ mb: 1 }}>
          {chips.map(([rotulo, valor]) => (
            <Chip key={rotulo} variant="outlined" label={`${rotulo}: ${valor}`} />
          ))}
        </Box>
        {filtros.conta && (
          <Box component="form" noValidate onSubmit={aplicarFiltros} className="flex flex-wrap items-start gap-16" sx={{ mt: 2 }}>
            <PeriodDatePicker required value={periodo} onChange={setPeriodo} error={Boolean(erroPeriodo)} helperText={erroPeriodo} />
            <TextField
              label="Histórico, documento ou CNPJ/CPF"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setErroBusca(null);
              }}
              error={Boolean(erroBusca)}
              helperText={erroBusca}
              sx={{ minWidth: 320 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              label="Nome favorecido"
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                setErroBusca(null);
              }}
              sx={{ minWidth: 260 }}
            />
            <TextField
              select
              label="Tipo"
              InputLabelProps={{ shrink: true }}
              value={tipos}
              onChange={(e) => setTipos(e.target.value)}
              SelectProps={{ multiple: true, renderValue: (v) => (v.length ? v.map((t) => ROTULO_TIPO[t]).join(' e ') : 'Entrada e Saída') }}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="C">Entrada</MenuItem>
              <MenuItem value="D">Saída</MenuItem>
            </TextField>
            <Button type="submit" variant="contained" color="secondary" sx={{ height: 56 }}>
              Buscar
            </Button>
            {(filtros.busca || filtros.nome) && (
              <Button sx={{ height: 56 }} onClick={(event) => aplicarFiltros(event, { limparBusca: true })}>
                Limpar busca
              </Button>
            )}
            <Button
              variant="outlined"
              sx={{ height: 56 }}
              startIcon={exportando ? <CircularProgress size={18} /> : <FileDownloadIcon />}
              disabled={exportando || carregando || !filtrosValidos || !resultado.total}
              onClick={exportarExcel}
            >
              {exportando ? 'Exportando...' : 'Exportar Excel'}
            </Button>
          </Box>
        )}
        {filtrosValidos && (
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm="auto">
              <Typography variant="body1">
                <strong>{formatQtd(resultado.total)}</strong> lançamento(s)
              </Typography>
            </Grid>
            <Grid item xs={12} sm="auto">
              <Typography variant="body1" sx={{ color: COR_TIPO.C }}>
                Entradas: <strong>{formatBRL(resultado.entradas)}</strong>
              </Typography>
            </Grid>
            <Grid item xs={12} sm="auto">
              <Typography variant="body1" sx={{ color: COR_TIPO.D }}>
                Saídas: <strong>{formatBRL(resultado.saidas)}</strong>
              </Typography>
            </Grid>
          </Grid>
        )}
      </Card>

      {!filtrosValidos ? (
        <Alert severity="warning">Abra esta tela a partir do dashboard do extrato (faltam conta e período).</Alert>
      ) : (
        <Card sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Clique numa saída de pagamentos (PAGAMENTO A FORNECEDOR) ou numa devolução de TED para ver os pagamentos que a compõem.
          </Typography>
          <Box sx={{ height: 'calc(100vh - 570px)', minHeight: 360 }}>
            <DataGrid
              rows={resultado.itens}
              columns={COLUNAS}
              getRowId={(row) => row.id}
              loading={carregando}
              rowCount={resultado.total}
              paginationMode="server"
              paginationModel={paginacao}
              hideFooter
              disableRowSelectionOnClick
              onRowClick={({ row }) => tipoConciliacaoDaLinha(row) && setConciliando(row)}
              getRowClassName={({ row }) => (tipoConciliacaoDaLinha(row) ? 'linha-conciliavel' : '')}
              sx={{ '& .linha-conciliavel': { cursor: 'pointer' } }}
              localeText={pt.components.MuiDataGrid.defaultProps.localeText}
            />
          </Box>
          {/* O CSS global esconde a paginação interna do DataGrid; por isso ela fica fora dele. */}
          <TablePagination
            component="div"
            count={resultado.total}
            page={paginacao.page}
            rowsPerPage={paginacao.pageSize}
            rowsPerPageOptions={[100, 300, 500, 1000, 1500, 2000]}
            onPageChange={(_event, page) => setPaginacao((atual) => ({ ...atual, page }))}
            onRowsPerPageChange={(event) => setPaginacao({ page: 0, pageSize: Number(event.target.value) })}
            labelRowsPerPage="Linhas por página:"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            showFirstButton
            showLastButton
          />
        </Card>
      )}
      <ConciliacaoDialog lancamento={conciliando} onClose={() => setConciliando(null)} />
    </Box>
  );
}
