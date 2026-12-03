import React, { useEffect, useState } from 'react';
import {
  Backdrop,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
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
import SearchIcon from '@mui/icons-material/Search';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import DescriptionIcon from '@mui/icons-material/Description';
import SendIcon from '@mui/icons-material/Send';
import { DateRangePicker } from 'rsuite';
import dayjs from 'dayjs';
import { useDispatch } from 'react-redux';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import formatDateOnly from '../../ordemPagamento/shared/formatDateOnly';
import { observacao, resumirSelecao, rotuloSituacao } from './pagamentoUnicoUtils';

const BASE = '/pagamentos/unico';
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });
const mensagemDe = (error, padrao) => error?.response?.data?.error || padrao;

/** Pendências e Regularizações > Pendência pagamento único: conferir, preparar, gerar a remessa e enviar ao banco. */
export default function PagamentoUnicoApp() {
  const dispatch = useDispatch();
  const [periodo, setPeriodo] = useState([]);
  // Período da lista na tela: é ele que vai para o preparo, mesmo que o seletor mude depois da consulta.
  const [consultado, setConsultado] = useState(null);
  const [itens, setItens] = useState([]);
  const [selecionadas, setSelecionadas] = useState([]);
  const [preparados, setPreparados] = useState([]);
  const [arquivos, setArquivos] = useState([]);
  const [ocupado, setOcupado] = useState(null); // texto da ação em andamento
  const [dialogo, setDialogo] = useState(null); // 'preparar' | 'limpar' | 'enviar'
  const [senha, setSenha] = useState('');

  const avisar = (message) => dispatch(showMessage({ message }));

  const executar = async (texto, erroPadrao, acao) => {
    setOcupado(texto);
    try {
      await acao();
    } catch (error) {
      avisar(mensagemDe(error, erroPadrao));
    } finally {
      setOcupado(null);
    }
  };

  const buscarPreparados = async () => {
    const { data } = await api.get(`${BASE}/preparados`, { headers: authHeaders() });
    setPreparados(Array.isArray(data) ? data : []);
  };

  const buscarPrevia = async (datas) => {
    const { data } = await api.get(`${BASE}/previa`, { headers: authHeaders(), params: datas });
    setItens(Array.isArray(data) ? data : []);
    setConsultado(datas);
    setSelecionadas([]);
    return data;
  };

  useEffect(() => {
    executar('Carregando...', 'Erro ao carregar os pagamentos preparados.', buscarPreparados);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const consultar = () => {
    if (!periodo?.[0] || !periodo?.[1]) {
      avisar('Selecione a data início e a data fim.');
      return;
    }
    const datas = { dataInicio: dayjs(periodo[0]).format('YYYY-MM-DD'), dataFim: dayjs(periodo[1]).format('YYYY-MM-DD') };
    executar('Consultando...', 'Erro ao consultar o período.', async () => {
      const data = await buscarPrevia(datas);
      if (!data?.length) avisar('Nada em aberto de pagamento único neste período.');
    });
  };

  const preparar = () => {
    setDialogo(null);
    executar('Preparando pagamentos, aguarde...', 'Erro ao preparar os pagamentos.', async () => {
      setArquivos([]);
      try {
        const { data } = await api.post(`${BASE}/preparar`, { ...consultado, rejeitados: resumo.rejeitadas }, { headers: authHeaders() });
        setPreparados(Array.isArray(data) ? data : []);
        avisar(data?.length ? 'Preparação concluída.' : 'Nenhum pagamento foi preparado.');
      } finally {
        // Mesmo com erro, o agrupamento pode já ter sido gravado: a tela mostra o estado real.
        await buscarPrevia(consultado);
        await buscarPreparados();
      }
    });
  };

  const limpar = () => {
    setDialogo(null);
    executar('Limpando o preparo...', 'Erro ao limpar o preparo.', async () => {
      const { data } = await api.delete(`${BASE}/preparo`, { headers: authHeaders() });
      setArquivos([]);
      avisar(data?.gruposRemovidos ? `Preparo desfeito: ${data.gruposRemovidos} grupo(s) removido(s).` : 'Nenhum preparo encontrado para desfazer.');
      await buscarPreparados();
      if (consultado) await buscarPrevia(consultado);
    });
  };

  const gerar = () =>
    executar('Gerando a remessa...', 'Erro ao gerar a remessa.', async () => {
      const { data } = await api.post(`${BASE}/gerar-remessa`, {}, { headers: authHeaders() });
      setArquivos(data ?? []);
      if (!data?.length) avisar('Nenhum arquivo de remessa foi gerado.');
    });

  const enviar = () => {
    if (!senha) {
      avisar('Informe sua senha para confirmar o envio.');
      return;
    }
    const confirmacao = senha;
    setDialogo(null);
    setSenha('');
    executar('Enviando ao banco...', 'Erro ao enviar a remessa para o banco.', async () => {
      const { data } = await api.post(`${BASE}/enviar-banco`, { senha: confirmacao }, { headers: authHeaders() });
      setArquivos([]);
      avisar(`${data?.enviados ?? 0} arquivo(s) enviado(s) para o SFTP do banco.`);
      await buscarPreparados();
      if (consultado) await buscarPrevia(consultado);
    });
  };

  const resumo = resumirSelecao(itens, selecionadas);
  const totalPreparado = preparados.reduce((total, p) => total + Number(p.valorRemessa || 0), 0);
  const alternar = (id) => setSelecionadas((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));
  const podePreparar = resumo.quantidade > 0 && resumo.bloqueadas.length === 0 && preparados.length === 0;

  return (
    <div className="p-24 pt-10">
      <Typography className="font-medium text-3xl mb-24">Pendência pagamento único</Typography>

      <Paper className="p-24 rounded-2xl mb-24">
        <Typography className="font-semibold text-lg mb-16">Preparar Pagamentos</Typography>
        <Box className="flex items-center gap-16 flex-wrap">
          <DateRangePicker placeholder="Data Início - Data Fim" format="dd/MM/yy" character=" - " value={periodo} onChange={(v) => setPeriodo(v || [])} />
          <Button variant="outlined" startIcon={<SearchIcon />} disabled={Boolean(ocupado)} onClick={consultar}>
            Consultar
          </Button>
          <Button variant="contained" color="secondary" disabled={Boolean(ocupado) || !podePreparar} onClick={() => setDialogo('preparar')}>
            Preparar Pagamentos
          </Button>
          <Button variant="outlined" color="error" startIcon={<DeleteSweepIcon />} disabled={Boolean(ocupado)} onClick={() => setDialogo('limpar')}>
            Limpar Preparo
          </Button>
          <Button variant="contained" startIcon={<DescriptionIcon />} disabled={Boolean(ocupado) || preparados.length === 0} onClick={gerar}>
            Gerar Remessa
          </Button>
          <a href="https://www.accesstage.com.br/infotrack/login.do" target="_blank" rel="noopener noreferrer" style={{ color: 'blue', textDecoration: 'underline' }}>
            Acompanhe o envio do remessa na Accesstage
          </a>
        </Box>
      </Paper>

      {consultado ? (
        <Paper className="p-12 rounded-2xl mb-24">
          <Typography className="font-semibold text-lg mb-8">
            Em aberto de {formatDateOnly(consultado.dataInicio)} a {formatDateOnly(consultado.dataFim)}
          </Typography>
          <TableContainer sx={{ maxHeight: 420 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox" />
                  <TableCell>Data</TableCell>
                  <TableCell>Nome</TableCell>
                  <TableCell>Modal</TableCell>
                  <TableCell>Situação</TableCell>
                  <TableCell>Observação</TableCell>
                  <TableCell align="right">Valor</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {itens.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={item.entraNoPreparo || selecionadas.includes(item.id)}
                        disabled={!item.podeRepagar}
                        onChange={() => alternar(item.id)}
                        inputProps={{ 'aria-label': `Incluir ${item.operadora}` }}
                      />
                    </TableCell>
                    <TableCell>{formatDateOnly(item.dataOrdem)}</TableCell>
                    <TableCell>{item.operadora}</TableCell>
                    <TableCell>{item.consorcio}</TableCell>
                    <TableCell>{rotuloSituacao(item)}</TableCell>
                    <TableCell sx={item.bloqueio ? { color: 'error.main' } : undefined}>{observacao(item)}</TableCell>
                    <TableCell align="right">{brl.format(item.valor)}</TableCell>
                  </TableRow>
                ))}
                {itens.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      Nada em aberto no período.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </TableContainer>
          <Box className="flex justify-end gap-24 mt-16 flex-wrap">
            <span>Em aberto: {brl.format(resumo.valorEmAberto)}</span>
            <span className="font-bold">
              Selecionado para pagar: {resumo.quantidade} linha(s), {brl.format(resumo.valor)}
            </span>
          </Box>
          {preparados.length > 0 ? (
            <Typography className="text-13 mt-8" color="error">
              Já existe um preparo pendente abaixo. Envie ou limpe antes de preparar outro.
            </Typography>
          ) : null}
        </Paper>
      ) : null}

      <Paper className="p-12 rounded-2xl">
        <Typography className="font-semibold text-lg mb-8">Preparados, ainda não enviados</Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>NSA</TableCell>
                <TableCell>Nome</TableCell>
                <TableCell>Modal</TableCell>
                <TableCell>Data</TableCell>
                <TableCell>Banco / Agência / Conta</TableCell>
                <TableCell align="right">Valor da ordem</TableCell>
                <TableCell align="right">Valor na remessa</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {preparados.map((p) => (
                <TableRow key={p.detalheAId}>
                  <TableCell>{p.nsa}</TableCell>
                  <TableCell>{p.nomeUsuario}</TableCell>
                  <TableCell>{p.nomeConsorcio}</TableCell>
                  <TableCell>{formatDateOnly(p.dataOrdem)}</TableCell>
                  <TableCell>
                    {p.banco} / {p.agencia} / {p.conta}
                  </TableCell>
                  <TableCell align="right">{brl.format(p.valorOrdem)}</TableCell>
                  <TableCell align="right">{brl.format(p.valorRemessa)}</TableCell>
                </TableRow>
              ))}
              {preparados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    Nenhum pagamento preparado.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </TableContainer>
        {preparados.length > 0 ? (
          <Box className="flex justify-end mt-16">
            <span className="font-bold">
              Valor total: {brl.format(totalPreparado)} ({preparados.length} pagamento(s))
            </span>
          </Box>
        ) : null}
      </Paper>

      {arquivos.length > 0 ? (
        <Paper className="p-24 rounded-2xl mt-24">
          <Typography className="font-semibold text-lg mb-16">Arquivo CNAB 240 Gerado</Typography>
          {arquivos.map((arquivo, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <Box key={index} component="pre" className="p-12 rounded mb-16" sx={{ backgroundColor: 'action.hover', overflow: 'auto', maxHeight: 300, fontSize: 11 }}>
              {arquivo.content}
            </Box>
          ))}
          <Box className="flex justify-end">
            <Button variant="contained" color="error" startIcon={<SendIcon />} disabled={Boolean(ocupado)} onClick={() => setDialogo('enviar')}>
              Enviar para o Banco
            </Button>
          </Box>
        </Paper>
      ) : null}

      <Dialog open={dialogo === 'preparar'} onClose={() => setDialogo(null)} fullWidth maxWidth="sm">
        <DialogTitle>Preparar pagamento único</DialogTitle>
        <DialogContent>
          <Typography className="mb-8">
            Serão preparadas <strong>{resumo.quantidade} linha(s)</strong>, no total de <strong>{brl.format(resumo.valor)}</strong>.
          </Typography>
          {resumo.rejeitadas.length > 0 ? (
            <Typography color="error">
              {resumo.rejeitadas.length} linha(s) rejeitada(s) terão uma nova tentativa. Confirme antes o motivo da rejeição.
            </Typography>
          ) : null}
        </DialogContent>
        <Box className="flex justify-end gap-8 p-16">
          <Button onClick={() => setDialogo(null)}>Cancelar</Button>
          <Button variant="contained" color="secondary" onClick={preparar}>
            Preparar
          </Button>
        </Box>
      </Dialog>

      <Dialog open={dialogo === 'limpar'} onClose={() => setDialogo(null)} fullWidth maxWidth="xs">
        <DialogTitle>Limpar Preparo</DialogTitle>
        <DialogContent>
          <Typography>
            Desfaz o pagamento único preparado e ainda não enviado: apaga o agrupamento e os registros de remessa e devolve as linhas para não
            agrupadas.
          </Typography>
        </DialogContent>
        <Box className="flex justify-end gap-8 p-16">
          <Button onClick={() => setDialogo(null)}>Cancelar</Button>
          <Button variant="contained" color="error" onClick={limpar}>
            Limpar Preparo
          </Button>
        </Box>
      </Dialog>

      <Dialog open={dialogo === 'enviar'} onClose={() => setDialogo(null)} fullWidth maxWidth="xs">
        <DialogTitle>Enviar Remessa para o Banco</DialogTitle>
        <DialogContent>
          <Typography className="mb-16" color="error">
            Atenção: {preparados.length} pagamento(s), {brl.format(totalPreparado)}. O envio ao SFTP do banco não pode ser desfeito. Confirme sua
            senha para prosseguir.
          </Typography>
          <TextField fullWidth type="password" label="Confirme sua senha" margin="dense" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </DialogContent>
        <Box className="flex justify-end gap-8 p-16">
          <Button onClick={() => setDialogo(null)}>Cancelar</Button>
          <Button variant="contained" color="error" onClick={enviar}>
            Enviar para o Banco
          </Button>
        </Box>
      </Dialog>

      <Backdrop open={Boolean(ocupado)} sx={{ color: '#fff', zIndex: (theme) => theme.zIndex.drawer + 1, flexDirection: 'column', gap: 2 }}>
        <CircularProgress color="inherit" />
        <Typography>{ocupado}</Typography>
      </Backdrop>
    </div>
  );
}
