import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  Box,
  Button,
  Card,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { formatBRL, formatData, formatQtd } from './extratoUtils';

const NOME_CONTA = { bilhetagem: 'Conta Bilhetagem', cett: 'Conta CETT' };
const COLUNAS = ['Data Ordem', 'Data Captura', 'Consórcio', 'Operadora', 'CPF/CNPJ', 'Nome no cadastro', 'Motivo', 'Falta preencher'];

/** Ordens não enviadas ao banco por pendência de cadastro. Rota: /extrato-contas/pendencia-cadastro. */
export default function StatementsPendenciaCadastroApp() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const conta = searchParams.get('conta');
  const dataInicio = searchParams.get('dataInicio');
  const dataFim = searchParams.get('dataFim');

  const [pagina, setPagina] = useState(0);
  const [porPagina, setPorPagina] = useState(100);
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const token = window.localStorage.getItem('jwt_access_token');
    setCarregando(true);
    api
      .get('extrato/dashboard/pendencia-cadastro', {
        headers: { Authorization: `Bearer ${token}` },
        params: { conta, dataInicio, dataFim, page: pagina + 1, pageSize: porPagina },
      })
      .then((response) => setDados(response.data))
      .catch((error) => {
        setDados(null);
        dispatch(showMessage({ message: error?.response?.data?.error || 'Não foi possível carregar as pendências de cadastro.', variant: 'error' }));
      })
      .finally(() => setCarregando(false));
  }, [dispatch, conta, dataInicio, dataFim, pagina, porPagina]);

  return (
    <Box className="p-24 pt-10">
      <Card sx={{ p: 3, mt: 4 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(`/extrato-contas?${new URLSearchParams({ dataInicio, dataFim })}`)}>
          Voltar
        </Button>
        <Typography variant="h5" className="font-semibold" sx={{ mt: 1 }}>
          Não Enviado: PENDÊNCIA DE CADASTRO
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {NOME_CONTA[conta] || conta}
          {dados?.cicloInicio && ` · ordens capturadas de ${formatData(dados.cicloInicio)} a ${formatData(dados.cicloFim)}`}
          {dados && !dados.cicloInicio && ' · o período não tem terça nem sexta de pagamento'}
          {dados && ` · ${formatQtd(dados.total)} ordem(ns) · ${formatBRL(dados.valorTotal)}`}
        </Typography>

        {carregando ? (
          <Box className="flex justify-center" sx={{ py: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {COLUNAS.map((coluna) => (
                    <TableCell key={coluna}>{coluna}</TableCell>
                  ))}
                  <TableCell align="right">Valor</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(dados?.itens ?? []).map((item) => (
                  <TableRow hover key={item.id}>
                    <TableCell>{formatData(item.dataOrdem)}</TableCell>
                    <TableCell>{formatData(item.dataCaptura)}</TableCell>
                    <TableCell>{item.consorcio}</TableCell>
                    <TableCell>{item.operadora}</TableCell>
                    <TableCell>{item.cpfCnpj}</TableCell>
                    <TableCell>{item.nomeCadastro || '-'}</TableCell>
                    <TableCell>{item.motivo}</TableCell>
                    <TableCell>{item.faltando || '-'}</TableCell>
                    <TableCell align="right">{formatBRL(item.valor)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
        <TablePagination
          component="div"
          count={dados?.total ?? 0}
          page={pagina}
          rowsPerPage={porPagina}
          rowsPerPageOptions={[50, 100, 500]}
          labelRowsPerPage="Linhas por página"
          onPageChange={(_e, nova) => setPagina(nova)}
          onRowsPerPageChange={(e) => {
            setPorPagina(Number(e.target.value));
            setPagina(0);
          }}
        />
      </Card>
    </Box>
  );
}
