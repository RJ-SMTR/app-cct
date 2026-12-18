import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { selectUser } from 'app/store/userSlice';
import { formatData, formatDataHora, mensagemDeErro } from '../auditoria/auditoriaUtils';
import { dataDaUrl } from '../dashboardPagamentos/proximoPagamentoUtils';
import {
  cartoesDasContas,
  formatCentavos,
  linhasDeDiferenca,
  podeAprovarPreparo,
  resumoDoPreparo,
  rotuloSituacao,
  temValorAPreparar,
} from './transferenciaArrecadacaoUtils';

const authHeaders = () => ({
  Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}`,
});
const BASE = 'pagamentos/transferencia-arrecadacao';

function ChipSituacao({ situacao }) {
  const { rotulo, cor } = rotuloSituacao(situacao);
  return <Chip size="small" variant="outlined" label={rotulo} color={cor} />;
}

function Linha({ rotulo, valor, destaque }) {
  return (
    <Box className="flex justify-between gap-16" sx={{ py: 0.5 }}>
      <Typography variant="body2" color={destaque ? 'text.primary' : 'text.secondary'}>
        {rotulo}
      </Typography>
      <Typography variant="body2" className={destaque ? 'font-semibold' : ''}>
        {valor}
      </Typography>
    </Box>
  );
}

function CartaoConta({ cartao }) {
  return (
    <Card sx={{ p: 3, height: '100%' }}>
      <Box className="flex items-center justify-between gap-8" sx={{ mb: 1 }}>
        <Typography variant="h6" className="font-semibold">
          {cartao.rotulo}
        </Typography>
        {cartao.transferencia && <ChipSituacao situacao={cartao.transferencia.situacao} />}
      </Box>
      <Linha rotulo="Necessário no ciclo" valor={formatCentavos(cartao.necessario)} />
      <Linha rotulo="Já transferido" valor={formatCentavos(cartao.jaTransferido)} />
      <Linha
        rotulo="Pendência de ciclos anteriores"
        valor={formatCentavos(cartao.pendenciaTotal)}
      />
      <Linha rotulo="A transferir" valor={formatCentavos(cartao.aTransferir)} destaque />
      {cartao.excedente > 0 && (
        <Linha rotulo="Excedente (não é devolvido)" valor={formatCentavos(cartao.excedente)} />
      )}
      {cartao.transferencia && (
        <Linha
          rotulo="No preparo atual"
          valor={formatCentavos(cartao.transferencia.valorCentavos)}
          destaque
        />
      )}
    </Card>
  );
}

function DialogAprovar({ preparo, onClose, onConfirmar, enviando }) {
  const resumo = resumoDoPreparo(preparo);
  return (
    <Dialog open onClose={enviando ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Aprovar e enviar a transferência?</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          O arquivo vai para o banco agora e não pode ser desfeito por aqui. Pagamento em{' '}
          {formatData(preparo.dataPagamento)}.
        </Typography>
        <Linha rotulo="Bilhetagem" valor={formatCentavos(resumo.bilhetagem ?? 0)} />
        <Linha rotulo="Rotativo" valor={formatCentavos(resumo.rotativo ?? 0)} />
        <Linha rotulo="Total" valor={formatCentavos(resumo.total)} destaque />
      </DialogContent>
      <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={enviando}>
          Cancelar
        </Button>
        <Button variant="contained" color="secondary" onClick={onConfirmar} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Aprovar e enviar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Historico({ preparos }) {
  return (
    <Paper className="p-24 rounded-2xl">
      <Typography variant="h6" className="font-semibold" sx={{ mb: 2 }}>
        Histórico
      </Typography>
      <TableContainer>
        <Table size="small" aria-label="Histórico de preparos">
          <TableHead>
            <TableRow>
              <TableCell>Ciclo</TableCell>
              <TableCell>Pagamento</TableCell>
              <TableCell>Situação</TableCell>
              <TableCell align="right">Bilhetagem</TableCell>
              <TableCell align="right">Rotativo</TableCell>
              <TableCell>Preparado</TableCell>
              <TableCell>Aprovado</TableCell>
              <TableCell align="right">NSA</TableCell>
              <TableCell>Retorno</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {preparos.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  Nenhum preparo ainda.
                </TableCell>
              </TableRow>
            )}
            {preparos.map((p) => {
              const resumo = resumoDoPreparo(p);
              return (
                <TableRow key={p.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {formatData(p.cicloInicio)} a {formatData(p.cicloFim)}
                  </TableCell>
                  <TableCell>{formatData(p.dataPagamento)}</TableCell>
                  <TableCell>
                    <ChipSituacao situacao={p.situacao} />
                    {p.motivoCancelamento && (
                      <Typography variant="caption" color="text.secondary" component="div">
                        {p.motivoCancelamento}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">{formatCentavos(resumo.bilhetagem)}</TableCell>
                  <TableCell align="right">{formatCentavos(resumo.rotativo)}</TableCell>
                  <TableCell>
                    {p.origem === 'job' ? 'Automático' : p.preparadoPor || '—'}
                    <Typography variant="caption" color="text.secondary" component="div">
                      {formatDataHora(p.preparadoEm)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {p.aprovadoPor || '—'}
                    {p.aprovadoEm && (
                      <Typography variant="caption" color="text.secondary" component="div">
                        {formatDataHora(p.aprovadoEm)}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">{p.nsa ?? '—'}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {resumo.ocorrencias || '—'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

/** Pagamentos > Transferência Arrecadação: o que a conta Arrecadação transfere para Bilhetagem e Rotativo no ciclo. */
export default function PagamentoTransferenciaArrecadacaoApp() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(() => dataDaUrl(searchParams) || '');
  const [consulta, setConsulta] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [falhaAoCarregar, setFalhaAoCarregar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aprovando, setAprovando] = useState(false);
  const [diferencas, setDiferencas] = useState([]);

  const falhou = useCallback(
    (error, padrao) =>
      dispatch(showMessage({ message: mensagemDeErro(error, padrao), variant: 'error' })),
    [dispatch]
  );

  const carregar = useCallback(
    (dia) => {
      setCarregando(true);
      setFalhaAoCarregar(false);
      return Promise.all([
        api.get(BASE, { headers: authHeaders(), params: dia ? { data: dia } : {} }),
        api.get(`${BASE}/historico`, { headers: authHeaders() }),
      ])
        .then(([atual, lista]) => {
          setConsulta(atual.data);
          setHistorico(lista.data);
        })
        .catch((error) => {
          // Os dados anteriores continuam na tela (ARR-43).
          setFalhaAoCarregar(true);
          falhou(error, 'Não foi possível carregar a transferência.');
        })
        .finally(() => setCarregando(false));
    },
    [falhou]
  );

  useEffect(() => {
    carregar(data);
  }, [carregar, data]);

  const escolherData = (dia) => {
    setData(dia);
    setSearchParams(dia ? { data: dia } : {});
  };

  const preparar = async () => {
    setOcupado(true);
    setDiferencas([]);
    try {
      await api.post(
        `${BASE}/preparos`,
        { data: data || consulta.ciclo.dataInicio },
        { headers: authHeaders() }
      );
      dispatch(showMessage({ message: 'Transferência preparada.', variant: 'success' }));
      await carregar(data);
    } catch (error) {
      falhou(error, 'Não foi possível preparar a transferência.');
    } finally {
      setOcupado(false);
    }
  };

  const aprovar = async () => {
    setOcupado(true);
    try {
      await api.post(`${BASE}/preparos/${consulta.preparo.id}/aprovar`, null, {
        headers: authHeaders(),
      });
      dispatch(showMessage({ message: 'Transferência enviada ao banco.', variant: 'success' }));
    } catch (error) {
      setDiferencas(linhasDeDiferenca(error));
      falhou(error, 'Não foi possível enviar a transferência.');
    } finally {
      setAprovando(false);
      setOcupado(false);
      carregar(data);
    }
  };

  const preparo = consulta?.preparo || null;
  const cartoes = cartoesDasContas(consulta);

  return (
    <div className="p-24 pt-10">
      <Box sx={{ mb: 3 }}>
        <Typography className="font-medium text-3xl mb-8">
          Pagamentos - Transferência Arrecadação
        </Typography>
        <Typography color="text.secondary">
          O que a conta Arrecadação transfere para as contas Bilhetagem e Rotativo em cada ciclo. O
          envio ao banco só acontece depois da aprovação de um Admin Master.
        </Typography>
      </Box>

      <Card sx={{ p: 3, mb: 3 }}>
        <Box className="flex flex-wrap items-center justify-between gap-16">
          <Box>
            {consulta && (
              <>
                <Typography variant="h6" className="font-semibold">
                  Pagamento de {formatData(consulta.ciclo.dataPagamento)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Ciclo de {formatData(consulta.ciclo.dataInicio)} a{' '}
                  {formatData(consulta.ciclo.dataFim)}
                </Typography>
              </>
            )}
          </Box>
          <Box className="flex flex-wrap items-center gap-8">
            <TextField
              type="date"
              size="small"
              label="Dia do ciclo"
              InputLabelProps={{ shrink: true }}
              value={data}
              onChange={(e) => escolherData(e.target.value)}
              disabled={carregando || ocupado}
            />
            <Button
              startIcon={<RefreshIcon />}
              disabled={carregando || ocupado}
              onClick={() => carregar(data)}
            >
              Atualizar
            </Button>
            <Button
              variant="contained"
              color="secondary"
              disabled={!consulta || carregando || ocupado || !temValorAPreparar(consulta)}
              onClick={preparar}
            >
              {preparo?.situacao === 'aguardandoAprovacao' ? 'Preparar de novo' : 'Preparar'}
            </Button>
            {podeAprovarPreparo(preparo, user?.role?.name) && (
              <Button
                variant="contained"
                color="primary"
                disabled={carregando || ocupado}
                onClick={() => setAprovando(true)}
              >
                Aprovar e enviar
              </Button>
            )}
          </Box>
        </Box>
        {preparo && (
          <Box className="flex flex-wrap items-center gap-8" sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Preparo atual:
            </Typography>
            <ChipSituacao situacao={preparo.situacao} />
            <Typography variant="body2" color="text.secondary">
              {preparo.origem === 'job' ? 'automático' : preparo.preparadoPor || ''} em{' '}
              {formatDataHora(preparo.preparadoEm)}
              {preparo.nsa ? ` · NSA ${preparo.nsa}` : ''}
            </Typography>
          </Box>
        )}
      </Card>

      {diferencas.length > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }} onClose={() => setDiferencas([])}>
          <AlertTitle>Os valores mudaram desde o preparo. Prepare de novo.</AlertTitle>
          {diferencas.map((d) => (
            <div key={d.conta}>
              {d.rotulo}: preparado {formatCentavos(d.preparado)}, agora{' '}
              {formatCentavos(d.recalculado)}
            </div>
          ))}
        </Alert>
      )}

      {falhaAoCarregar && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Não foi possível atualizar os dados
          {consulta ? '; os valores abaixo podem estar desatualizados' : ''}.
        </Alert>
      )}

      {carregando && !consulta && (
        <Box className="flex items-center justify-center" sx={{ py: 6 }}>
          <CircularProgress aria-label="Carregando" />
        </Box>
      )}

      {consulta && (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          {cartoes.map((cartao) => (
            <Grid item xs={12} md={6} key={cartao.conta}>
              <CartaoConta cartao={cartao} />
            </Grid>
          ))}
        </Grid>
      )}

      <Historico preparos={historico} />

      {aprovando && preparo && (
        <DialogAprovar
          preparo={preparo}
          onClose={() => setAprovando(false)}
          onConfirmar={aprovar}
          enviando={ocupado}
        />
      )}
    </div>
  );
}
