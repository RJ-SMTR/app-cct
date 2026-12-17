import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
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
  FormControlLabel,
  FormGroup,
  IconButton,
  MenuItem,
  Paper,
  Switch,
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
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { formatData, mensagemDeErro } from '../auditoria/auditoriaUtils';
import FeriadosMetro from './FeriadosMetro';
import { DIAS_AGENDAMENTO, descreverAgendamento, ehTercaOuSexta, formularioDe, HORA_METRO, lerValor, linkDoPagamento, rotuloTipo, STATUS_EXECUCAO, TIPOS_AGENDAMENTO } from './agendamentoUtils';

const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });
const BASE = 'pagamentos/configuracoes';
const INTERVALO_ACOMPANHAMENTO_MS = 10000;

const FORM_INICIAL = { tipo: 'consorcios', hora: '08:00', recorrente: true, diasSemana: [2, 5], data: '', descontarIndevido: false, valorDesconto: '100' };

export default function PagamentoConfiguracoesApp() {
  const dispatch = useDispatch();
  const [agendamentos, setAgendamentos] = useState([]);
  const [execucoes, setExecucoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(FORM_INICIAL);
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState(null); // id do agendamento no formulário
  const formulario = useRef(null);
  const [exclusao, setExclusao] = useState(null);

  const falhou = useCallback((error, padrao) => dispatch(showMessage({ message: mensagemDeErro(error, padrao), variant: 'error' })), [dispatch]);

  const carregarExecucoes = useCallback(
    () =>
      api
        .get(`${BASE}/execucoes`, { headers: authHeaders() })
        .then((res) => setExecucoes(res.data))
        .catch((error) => falhou(error, 'Não foi possível carregar os preparos.')),
    [falhou],
  );

  useEffect(() => {
    Promise.all([
      api.get(`${BASE}/agendamentos`, { headers: authHeaders() }).then((res) => setAgendamentos(res.data)),
      carregarExecucoes(),
    ])
      .catch((error) => falhou(error, 'Não foi possível carregar os agendamentos.'))
      .finally(() => setCarregando(false));
  }, [carregarExecucoes, falhou]);

  // Enquanto algum preparo está rodando, a tabela se atualiza sozinha.
  const preparando = execucoes.some((e) => e.status === 'preparando');
  useEffect(() => {
    if (!preparando) return undefined;
    const timer = setInterval(carregarExecucoes, INTERVALO_ACOMPANHAMENTO_MS);
    return () => clearInterval(timer);
  }, [preparando, carregarExecucoes]);

  const ehGuardadores = form.tipo === 'guardadores';
  const ehMetro = form.tipo === 'metro';
  const descontando = ehGuardadores && form.descontarIndevido;

  const erroDoFormulario = useMemo(() => {
    if (form.tipo === 'guardadores' && form.descontarIndevido && !(lerValor(form.valorDesconto) >= 0.01)) return 'Informe o valor máximo do desconto (ex.: 100,00).';
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.hora)) return 'Informe o horário.';
    if (form.tipo === 'metro') return '';
    if (form.recorrente) return form.diasSemana.length === 0 ? 'Escolha ao menos um dia.' : '';
    if (!form.data) return 'Informe a data.';
    return ehTercaOuSexta(form.data) ? '' : 'A data precisa ser uma terça ou uma sexta-feira.';
  }, [form]);

  const alternarDia = (dia) =>
    setForm((atual) => ({ ...atual, diasSemana: atual.diasSemana.includes(dia) ? atual.diasSemana.filter((d) => d !== dia) : [...atual.diasSemana, dia] }));

  const editar = (agendamento) => {
    setEditando(agendamento.id);
    setForm(formularioDe(agendamento, FORM_INICIAL));
    formulario.current?.scrollIntoView?.({ behavior: 'smooth' });
  };

  const cancelarEdicao = () => {
    setEditando(null);
    setForm(FORM_INICIAL);
  };

  const agendar = async () => {
    setSalvando(true);
    try {
      const corpo = {
        tipo: form.tipo,
        ...(ehMetro
          ? { hora: form.hora, recorrente: true, diasSemana: [1, 2, 3, 4, 5] }
          : { hora: form.hora, recorrente: form.recorrente, ...(form.recorrente ? { diasSemana: form.diasSemana } : { data: form.data }) }),
        ...(descontando ? { descontarIndevido: true, valorDescontoIndevido: lerValor(form.valorDesconto) } : {}),
      };
      const { data } = editando
        ? await api.put(`${BASE}/agendamentos/${editando}`, corpo, { headers: authHeaders() })
        : await api.post(`${BASE}/agendamentos`, corpo, { headers: authHeaders() });
      setAgendamentos(data);
      cancelarEdicao();
      dispatch(showMessage({ message: 'Agendamento salvo.', variant: 'success' }));
    } catch (error) {
      falhou(error, 'Não foi possível salvar o agendamento.');
    } finally {
      setSalvando(false);
    }
  };

  const ativar = async (agendamento, ativo) => {
    try {
      const { data } = await api.patch(`${BASE}/agendamentos/${agendamento.id}`, { ativo }, { headers: authHeaders() });
      setAgendamentos(data);
    } catch (error) {
      falhou(error, 'Não foi possível alterar o agendamento.');
    }
  };

  const excluir = async () => {
    setSalvando(true);
    try {
      const { data } = await api.delete(`${BASE}/agendamentos/${exclusao.id}`, { headers: authHeaders() });
      setAgendamentos(data);
      if (exclusao.id === editando) cancelarEdicao();
      setExclusao(null);
    } catch (error) {
      falhou(error, 'Não foi possível excluir o agendamento.');
    } finally {
      setSalvando(false);
    }
  };

  if (carregando) return <CircularProgress aria-label="Carregando" sx={{ m: 4 }} />;

  return (
    <div className="p-24 pt-10">
      <Typography className="font-medium text-3xl mb-8">Pagamentos - Configurações</Typography>
      <Typography color="text.secondary" className="mb-24">
        Programe o preparo de cada pagamento para rodar sozinho. O sistema prepara os pagamentos e gera o arquivo; conferir e enviar ao banco continuam manuais.
      </Typography>

      <Paper ref={formulario} className="p-24 rounded-2xl mb-24">
        <Typography className="font-medium text-xl mb-16">{editando ? 'Editar agendamento' : 'Novo agendamento'}</Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField select size="small" label="Pagamento" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value, hora: e.target.value === 'metro' ? HORA_METRO : form.hora })} sx={{ minWidth: 220 }}>
            {TIPOS_AGENDAMENTO.map((t) => (
              <MenuItem key={t.valor} value={t.valor}>
                {t.rotulo}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            size="small"
            type="time"
            label="Horário (Brasília)"
            value={form.hora}
            onChange={(e) => setForm({ ...form, hora: e.target.value })}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 170 }}
          />

          {ehMetro && <Typography sx={{ alignSelf: 'center' }}>Todo dia útil (segunda a sexta)</Typography>}

          {!ehMetro && (
          <FormControlLabel
            control={<Switch checked={form.recorrente} onChange={(e) => setForm({ ...form, recorrente: e.target.checked })} />}
            label="Recorrente"
          />
          )}

          {ehMetro ? null : form.recorrente ? (
            <FormGroup row aria-label="Dias da semana">
              {DIAS_AGENDAMENTO.map((dia) => (
                <FormControlLabel key={dia.valor} control={<Checkbox checked={form.diasSemana.includes(dia.valor)} onChange={() => alternarDia(dia.valor)} />} label={dia.rotulo} />
              ))}
            </FormGroup>
          ) : (
            <TextField
              size="small"
              type="date"
              label="Data (terça ou sexta)"
              value={form.data}
              onChange={(e) => setForm({ ...form, data: e.target.value })}
              InputLabelProps={{ shrink: true }}
              sx={{ width: 200 }}
            />
          )}

          {ehGuardadores && (
            <>
              <FormControlLabel
                control={<Checkbox checked={form.descontarIndevido} onChange={(e) => setForm({ ...form, descontarIndevido: e.target.checked })} />}
                label="Descontar pagamentos indevidos"
              />
              <TextField
                size="small"
                label="Máximo por indevido (R$)"
                value={form.valorDesconto}
                onChange={(e) => setForm({ ...form, valorDesconto: e.target.value })}
                disabled={!form.descontarIndevido}
                inputProps={{ inputMode: 'decimal' }}
                sx={{ width: 200 }}
              />
            </>
          )}

          <Button variant="contained" color="secondary" onClick={agendar} disabled={salvando || Boolean(erroDoFormulario)}>
            {editando ? 'Salvar alterações' : 'Agendar'}
          </Button>
          {editando && (
            <Button onClick={cancelarEdicao} disabled={salvando}>
              Cancelar
            </Button>
          )}
        </Box>
        {erroDoFormulario && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            {erroDoFormulario}
          </Typography>
        )}
        <Alert severity="info" sx={{ mt: 2 }}>
          {ehMetro
            ? 'Metrô: na segunda, paga as ordens de sábado, domingo e segunda; de terça a sexta, as do próprio dia. Em feriado não roda, e o dia útil seguinte paga o período. Conta pagadora: Bilhetagem.'
            : 'Na terça, o período é de sexta a segunda anteriores. Na sexta, de terça a quinta anteriores. É o mesmo dos botões "Terça-feira" e "Sexta-feira" das telas de pagamento.'}
        </Alert>
      </Paper>

      <Paper className="p-24 rounded-2xl mb-24">
        <Typography className="font-medium text-xl mb-16">Agendamentos</Typography>
        <TableContainer>
          <Table size="small" aria-label="Agendamentos">
            <TableHead>
              <TableRow>
                <TableCell>Pagamento</TableCell>
                <TableCell>Quando</TableCell>
                <TableCell align="center">Ativo</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {agendamentos.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    Nenhum agendamento.
                  </TableCell>
                </TableRow>
              )}
              {agendamentos.map((a) => (
                <TableRow key={a.id} hover>
                  <TableCell>{rotuloTipo(a.tipo)}</TableCell>
                  <TableCell>{descreverAgendamento(a)}</TableCell>
                  <TableCell align="center">
                    <Switch checked={a.ativo} onChange={(e) => ativar(a, e.target.checked)} inputProps={{ 'aria-label': `Ativar ${rotuloTipo(a.tipo)}` }} />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Editar">
                      <IconButton onClick={() => editar(a)} aria-label={`Editar ${rotuloTipo(a.tipo)}`}>
                        <EditIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Excluir">
                      <IconButton onClick={() => setExclusao(a)} aria-label={`Excluir ${rotuloTipo(a.tipo)}`}>
                        <DeleteOutlineIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <FeriadosMetro />

      <Paper className="p-24 rounded-2xl">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography className="font-medium text-xl">Pagamentos preparados</Typography>
          <Button size="small" startIcon={<RefreshIcon />} onClick={carregarExecucoes}>
            Atualizar
          </Button>
        </Box>
        <TableContainer>
          <Table size="small" aria-label="Pagamentos preparados">
            <TableHead>
              <TableRow>
                <TableCell>Data pagamento</TableCell>
                <TableCell>Tipo pagamento</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {execucoes.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    Nenhum preparo feito pelo agendador ainda.
                  </TableCell>
                </TableRow>
              )}
              {execucoes.map((e) => {
                const status = STATUS_EXECUCAO[e.status] || { rotulo: e.status, cor: 'default' };
                const link = linkDoPagamento(e);
                return (
                  <TableRow key={e.id} hover>
                    <TableCell>{formatData(e.dataPagamento)}</TableCell>
                    <TableCell>{rotuloTipo(e.tipo)}</TableCell>
                    <TableCell>
                      <Tooltip title={e.mensagem || (e.periodoInicio ? `Período: ${formatData(e.periodoInicio)} a ${formatData(e.periodoFim)}` : '')}>
                        <Chip size="small" label={status.rotulo} color={status.cor} variant="outlined" />
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right">
                      {link && (
                        <Button size="small" component={Link} to={link}>
                          {e.status === 'gerado' ? 'Conferir e enviar' : 'Abrir pagamento'}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={Boolean(exclusao)} onClose={salvando ? undefined : () => setExclusao(null)} fullWidth maxWidth="xs">
        <DialogTitle>Excluir agendamento</DialogTitle>
        <DialogContent>
          {exclusao && (
            <Typography>
              Excluir o agendamento de <strong>{rotuloTipo(exclusao.tipo)}</strong> ({descreverAgendamento(exclusao)})? Os preparos já feitos continuam na lista.
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
          <Button onClick={() => setExclusao(null)} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="contained" color="secondary" onClick={excluir} disabled={salvando}>
            Excluir
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
