import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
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
  IconButton,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import HistoryIcon from '@mui/icons-material/History';
import { NumericFormat } from 'react-number-format';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { formatDataHora, mensagemDeErro } from '../auditoria/auditoriaUtils';
import {
  CONSORCIOS_DESCONTO,
  CONSORCIO_COM_DEBITO_A_PARTE,
  EFEITOS_DESCONTO,
  FORMAS_DESCONTO,
  SITUACOES_DESCONTO,
  TAMANHO_DESCRITIVO,
  corpoDoDesconto,
  descreverQuantia,
  erroDoEncerramento,
  errosDoDesconto,
  proximaMudanca,
  rotuloCicloDoDia,
  rotuloEfeito,
  rotuloVigencia,
} from './descontosUtils';

const authHeaders = () => ({
  Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}`,
});
const BASE = 'pagamentos/descontos';

const FORM_INICIAL = {
  consorcio: '',
  efeito: 'retido',
  forma: 'percentual',
  quantia: null,
  descritivo: '',
  cicloInicio: '',
  cicloFim: '',
};

/** Cadastro e alteração usam o mesmo formulário; na alteração o consórcio não muda. */
function DialogDesconto({ desconto, onClose, onSalvo, falhou }) {
  const alterando = Boolean(desconto.descontoId);
  const [form, setForm] = useState(
    alterando
      ? {
          ...FORM_INICIAL,
          consorcio: desconto.consorcio,
          efeito: desconto.efeito,
          forma: desconto.forma,
          quantia: desconto.quantia,
          descritivo: desconto.descritivo,
          cicloFim: desconto.cicloFim || '',
        }
      : FORM_INICIAL
  );
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const erros = errosDoDesconto(form);
  const campo = (nome, ajuda = ' ') => ({
    error: tentou && Boolean(erros[nome]),
    helperText: (tentou && erros[nome]) || ajuda || ' ',
    disabled: salvando,
  });
  const mudar = (parcial) => setForm((atual) => ({ ...atual, ...parcial }));

  const salvar = async () => {
    setTentou(true);
    if (Object.keys(erros).length) return;
    setSalvando(true);
    try {
      const corpo = corpoDoDesconto(form);
      if (alterando)
        await api.put(`${BASE}/${desconto.descontoId}`, corpo, { headers: authHeaders() });
      else
        await api.post(BASE, { consorcio: form.consorcio, ...corpo }, { headers: authHeaders() });
      onSalvo(alterando ? 'Desconto alterado.' : 'Desconto cadastrado.');
    } catch (error) {
      falhou(error, 'Não foi possível salvar o desconto.');
      setSalvando(false);
    }
  };

  return (
    <Dialog open onClose={salvando ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {alterando ? `Alterar desconto · ${desconto.consorcio}` : 'Novo desconto'}
      </DialogTitle>
      <DialogContent>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            columnGap: 2,
            rowGap: 1,
            pt: 1,
          }}
        >
          {!alterando && (
            <TextField
              select
              label="Consórcio"
              value={form.consorcio}
              onChange={(e) =>
                mudar({
                  consorcio: e.target.value,
                  ...(e.target.value === CONSORCIO_COM_DEBITO_A_PARTE ? {} : { efeito: 'retido' }),
                })
              }
              {...campo('consorcio')}
            >
              {CONSORCIOS_DESCONTO.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            select
            label="Efeito"
            value={form.efeito}
            onChange={(e) => mudar({ efeito: e.target.value })}
            {...campo('efeito', EFEITOS_DESCONTO.find((e) => e.valor === form.efeito)?.ajuda)}
            sx={alterando ? { gridColumn: '1 / -1' } : undefined}
          >
            {EFEITOS_DESCONTO.map((e) => (
              <MenuItem
                key={e.valor}
                value={e.valor}
                disabled={
                  e.valor === 'debito_a_parte' && form.consorcio !== CONSORCIO_COM_DEBITO_A_PARTE
                }
              >
                {e.rotulo}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Forma"
            value={form.forma}
            onChange={(e) => mudar({ forma: e.target.value, quantia: null })}
            helperText=" "
            disabled={salvando}
          >
            {FORMAS_DESCONTO.map((f) => (
              <MenuItem key={f.valor} value={f.valor}>
                {f.rotulo}
              </MenuItem>
            ))}
          </TextField>
          <NumericFormat
            key={form.forma}
            customInput={TextField}
            label={form.forma === 'percentual' ? 'Percentual (%)' : 'Valor por ciclo (R$)'}
            thousandSeparator="."
            decimalSeparator=","
            decimalScale={2}
            allowNegative={false}
            value={form.quantia ?? ''}
            onValueChange={(valores) => mudar({ quantia: valores.floatValue ?? null })}
            {...campo('quantia')}
          />
          <TextField
            label="Descritivo"
            value={form.descritivo}
            onChange={(e) => mudar({ descritivo: e.target.value })}
            inputProps={{ maxLength: TAMANHO_DESCRITIVO }}
            {...campo('descritivo', 'Ex.: Desconto judicial')}
            sx={{ gridColumn: '1 / -1' }}
          />
          <TextField
            type="date"
            label={alterando ? 'A mudança vale a partir de' : 'Vale a partir de'}
            value={form.cicloInicio}
            onChange={(e) => mudar({ cicloInicio: e.target.value })}
            InputLabelProps={{ shrink: true }}
            {...campo(
              'cicloInicio',
              rotuloCicloDoDia(form.cicloInicio) || 'Um dia do primeiro ciclo'
            )}
          />
          <TextField
            type="date"
            label="Último ciclo (opcional)"
            value={form.cicloFim}
            onChange={(e) => mudar({ cicloFim: e.target.value })}
            InputLabelProps={{ shrink: true }}
            {...campo('cicloFim', rotuloCicloDoDia(form.cicloFim) || 'Vazio: sem data para acabar')}
          />
        </Box>
        <Alert severity="info" sx={{ mt: 1 }}>
          O desconto entra nos próximos preparos da remessa. Um pagamento já preparado só muda se o
          preparo for limpo e refeito.
        </Alert>
      </DialogContent>
      {/* o tema global esconde DialogActions; aqui os botões precisam aparecer */}
      <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="contained" color="secondary" onClick={salvar} disabled={salvando}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function DialogEncerrar({ desconto, onClose, onSalvo, falhou }) {
  const [aPartirDe, setAPartirDe] = useState('');
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const erro = erroDoEncerramento(aPartirDe);
  const atual = desconto.vigente || desconto;

  const encerrar = async () => {
    setTentou(true);
    if (erro) return;
    setSalvando(true);
    try {
      await api.post(
        `${BASE}/${desconto.descontoId}/encerrar`,
        { aPartirDe },
        { headers: authHeaders() }
      );
      onSalvo('Desconto encerrado.');
    } catch (error) {
      falhou(error, 'Não foi possível encerrar o desconto.');
      setSalvando(false);
    }
  };

  return (
    <Dialog open onClose={salvando ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Encerrar desconto · {desconto.consorcio}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>
          {atual.descritivo} ({descreverQuantia(atual)}). O histórico continua disponível. Para
          voltar a descontar, será preciso cadastrar outro.
        </Typography>
        <TextField
          type="date"
          fullWidth
          label="Sem desconto a partir de"
          value={aPartirDe}
          onChange={(e) => setAPartirDe(e.target.value)}
          InputLabelProps={{ shrink: true }}
          error={tentou && Boolean(erro)}
          helperText={
            (tentou && erro) ||
            rotuloCicloDoDia(aPartirDe) ||
            'Um dia do primeiro ciclo sem o desconto'
          }
          disabled={salvando}
        />
      </DialogContent>
      <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="contained" color="secondary" onClick={encerrar} disabled={salvando}>
          Encerrar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function DialogHistorico({ desconto, onClose, falhou }) {
  const [versoes, setVersoes] = useState(null);

  useEffect(() => {
    let ativo = true;
    api
      .get(`${BASE}/${desconto.descontoId}/historico`, { headers: authHeaders() })
      .then((res) => ativo && setVersoes(res.data))
      .catch((error) => {
        if (!ativo) return;
        falhou(error, 'Não foi possível carregar o histórico.');
        onClose();
      });
    return () => {
      ativo = false;
    };
    // Carrega uma vez por abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desconto.descontoId]);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Histórico do desconto · {desconto.consorcio}</DialogTitle>
      <DialogContent>
        {!versoes ? (
          <CircularProgress aria-label="Carregando histórico" />
        ) : (
          <TableContainer>
            <Table size="small" aria-label="Histórico do desconto">
              <TableHead>
                <TableRow>
                  <TableCell>Vigência</TableCell>
                  <TableCell align="right">Quantia</TableCell>
                  <TableCell>Efeito</TableCell>
                  <TableCell>Descritivo</TableCell>
                  <TableCell>Salvo por</TableCell>
                  <TableCell>Salvo em</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {versoes.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{rotuloVigencia(v)}</TableCell>
                    <TableCell align="right">{v.encerrado ? '—' : descreverQuantia(v)}</TableCell>
                    <TableCell>{rotuloEfeito(v.efeito)}</TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{v.descritivo}</TableCell>
                    <TableCell>{v.criadoPor || '—'}</TableCell>
                    <TableCell>{formatDataHora(v.criadoEm)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Pagamentos > Descontos: descontos por consórcio aplicados no preparo da remessa e no "Próximo pagamento". */
export default function PagamentoDescontosApp() {
  const dispatch = useDispatch();
  const [descontos, setDescontos] = useState(null);
  const [falhaAoCarregar, setFalhaAoCarregar] = useState(false);
  const [dialogo, setDialogo] = useState(null); // { tipo: 'desconto' | 'encerrar' | 'historico', desconto }

  const falhou = useCallback(
    (error, padrao) =>
      dispatch(showMessage({ message: mensagemDeErro(error, padrao), variant: 'error' })),
    [dispatch]
  );

  const carregar = useCallback(() => {
    setFalhaAoCarregar(false);
    return api
      .get(BASE, { headers: authHeaders() })
      .then((res) => setDescontos(res.data))
      .catch((error) => {
        // Uma lista antiga na tela esconderia o que acabou de ser salvo.
        setDescontos(null);
        setFalhaAoCarregar(true);
        falhou(error, 'Não foi possível carregar os descontos.');
      });
  }, [falhou]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const fechar = () => setDialogo(null);
  const salvo = (message) => {
    fechar();
    dispatch(showMessage({ message, variant: 'success' }));
    carregar();
  };

  if (!descontos && !falhaAoCarregar)
    return <CircularProgress aria-label="Carregando" sx={{ m: 4 }} />;

  return (
    <div className="p-24 pt-10">
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
          mb: 3,
        }}
      >
        <div>
          <Typography className="font-medium text-3xl mb-8">Pagamentos - Descontos</Typography>
          <Typography color="text.secondary">
            Descontos por consórcio, aplicados quando a remessa é preparada. Modais e gratuidade não
            têm desconto.
          </Typography>
        </div>
        <Button
          variant="contained"
          color="secondary"
          onClick={() => setDialogo({ tipo: 'desconto', desconto: {} })}
        >
          Novo desconto
        </Button>
      </Box>

      {falhaAoCarregar ? (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={carregar}>
              Tentar de novo
            </Button>
          }
        >
          Não foi possível carregar os descontos.
        </Alert>
      ) : (
        <Paper className="p-24 rounded-2xl">
          <TableContainer>
            <Table size="small" aria-label="Descontos">
              <TableHead>
                <TableRow>
                  <TableCell>Consórcio</TableCell>
                  <TableCell>Descritivo</TableCell>
                  <TableCell align="right">Quantia</TableCell>
                  <TableCell>Efeito</TableCell>
                  <TableCell>Vigência</TableCell>
                  <TableCell>Situação</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {descontos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      Nenhum desconto cadastrado.
                    </TableCell>
                  </TableRow>
                )}
                {descontos.map((d) => {
                  const atual = d.vigente || d;
                  const situacao = SITUACOES_DESCONTO[d.situacao] || {
                    rotulo: d.situacao,
                    cor: 'default',
                  };
                  const mudanca = proximaMudanca(d);
                  const nome = `${d.descritivo} de ${d.consorcio}`;
                  return (
                    <TableRow key={d.descontoId} hover>
                      <TableCell>{d.consorcio}</TableCell>
                      <TableCell sx={{ overflowWrap: 'anywhere' }}>{atual.descritivo}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {descreverQuantia(atual)}
                      </TableCell>
                      <TableCell>{rotuloEfeito(atual.efeito)}</TableCell>
                      <TableCell>
                        {rotuloVigencia(atual)}
                        {mudanca && (
                          <Typography variant="caption" color="text.secondary" component="div">
                            {mudanca}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={situacao.rotulo}
                          color={situacao.cor}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {!d.encerrado && (
                          <>
                            <Tooltip title="Alterar">
                              <IconButton
                                size="small"
                                aria-label={`Alterar ${nome}`}
                                onClick={() => setDialogo({ tipo: 'desconto', desconto: d })}
                              >
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            {d.situacao !== 'encerrado' && (
                              <Tooltip title="Encerrar">
                                <IconButton
                                  size="small"
                                  aria-label={`Encerrar ${nome}`}
                                  onClick={() => setDialogo({ tipo: 'encerrar', desconto: d })}
                                >
                                  <EventBusyIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                          </>
                        )}
                        <Tooltip title="Histórico">
                          <IconButton
                            size="small"
                            aria-label={`Histórico de ${nome}`}
                            onClick={() => setDialogo({ tipo: 'historico', desconto: d })}
                          >
                            <HistoryIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {dialogo?.tipo === 'desconto' && (
        <DialogDesconto
          desconto={dialogo.desconto}
          onClose={fechar}
          onSalvo={salvo}
          falhou={falhou}
        />
      )}
      {dialogo?.tipo === 'encerrar' && (
        <DialogEncerrar
          desconto={dialogo.desconto}
          onClose={fechar}
          onSalvo={salvo}
          falhou={falhou}
        />
      )}
      {dialogo?.tipo === 'historico' && (
        <DialogHistorico desconto={dialogo.desconto} onClose={fechar} falhou={falhou} />
      )}
    </div>
  );
}
