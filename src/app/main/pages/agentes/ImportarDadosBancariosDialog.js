import { useMemo, useState } from 'react';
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
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { utils, writeFile as writeFileXLSX } from 'xlsx';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { mensagemDeErro } from '../auditoria/auditoriaUtils';
import { ehPlanilha, guardadores, ORDEM_SITUACOES, rotuloSituacao, SITUACOES, textoDoBotaoImportar } from './importacaoDadosBancariosUtils';

const URL_IMPORTAR = 'agentes/dados-bancarios/importar';
const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });

function ImportarDadosBancariosDialog({ open, onClose }) {
  const dispatch = useDispatch();
  const [arquivo, setArquivo] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [processando, setProcessando] = useState(false);
  const [filtro, setFiltro] = useState('');

  const aoSair = () => {
    if (processando) return;
    setArquivo(null);
    setResultado(null);
    setFiltro('');
    onClose();
  };

  const enviar = async (aplicar) => {
    const formData = new FormData();
    formData.append('file', arquivo);
    setProcessando(true);
    try {
      const { data } = await api.post(URL_IMPORTAR, formData, {
        params: aplicar ? { aplicar: true } : undefined,
        headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
      });
      setResultado(data);
      if (aplicar) {
        dispatch(showMessage({ message: `${guardadores(data.resumo.inserido)} atualizado${data.resumo.inserido === 1 ? '' : 's'}.`, variant: 'success' }));
      }
    } catch (error) {
      dispatch(showMessage({ message: mensagemDeErro(error, 'Não foi possível processar a planilha.'), variant: 'error' }));
    } finally {
      setProcessando(false);
    }
  };

  const escolherArquivo = (evento) => {
    const escolhido = evento.target.files?.[0];
    evento.target.value = '';
    if (!escolhido) return;
    if (!ehPlanilha(escolhido)) {
      dispatch(showMessage({ message: 'Escolha uma planilha .xlsx.', variant: 'warning' }));
      return;
    }
    setArquivo(escolhido);
    setResultado(null);
    setFiltro('');
  };

  const linhasVisiveis = useMemo(
    () => (resultado ? resultado.linhas.filter((l) => !filtro || l.categoria === filtro) : []),
    [resultado, filtro],
  );

  const baixarRelatorio = () => {
    const linhas = resultado.linhas.map((l) => ({
      'Linha da planilha': l.linha,
      CPF: l.cpf,
      Nome: l.nome,
      Situação: rotuloSituacao(l.categoria, resultado.aplicado),
      Detalhe: l.motivo || '',
      'Dados bancários': l.dados || '',
    }));
    const planilha = utils.json_to_sheet(linhas);
    const livro = utils.book_new();
    utils.book_append_sheet(livro, planilha, 'Importação');
    writeFileXLSX(livro, `importacao-dados-bancarios-${resultado.aplicado ? 'aplicada' : 'analise'}.xlsx`);
  };

  const aplicado = Boolean(resultado?.aplicado);
  const aPreencher = resultado?.resumo.inserido ?? 0;

  return (
    <Dialog open={open} onClose={aoSair} fullWidth maxWidth="lg">
      <DialogTitle>Importar dados bancários dos guardadores</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Envie a planilha de cadastro. Os guardadores são encontrados pelo CPF e só recebem dados bancários os que ainda não têm conta:
          quem já tem conta nunca é alterado. A planilha é analisada primeiro e nada é gravado até você confirmar.
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} disabled={processando}>
            {arquivo ? 'Trocar planilha' : 'Selecionar planilha (.xlsx)'}
            <input hidden type="file" accept=".xlsx" onChange={escolherArquivo} aria-label="Planilha de dados bancários" />
          </Button>
          {arquivo && <Typography variant="body2">{arquivo.name}</Typography>}
          {arquivo && !resultado && (
            <Button variant="contained" color="secondary" onClick={() => enviar(false)} disabled={processando}>
              Analisar planilha
            </Button>
          )}
          {processando && <CircularProgress size={24} aria-label="Processando" />}
        </Box>

        {resultado && (
          <>
            <Alert severity={aplicado ? 'success' : 'info'} sx={{ mb: 2 }}>
              {aplicado
                ? `Importação concluída: ${guardadores(aPreencher)} ${aPreencher === 1 ? 'recebeu' : 'receberam'} os dados bancários.`
                : `Análise concluída: ${guardadores(aPreencher)} ${aPreencher === 1 ? 'será preenchido' : 'serão preenchidos'}. Nada foi gravado ainda.`}
            </Alert>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {ORDEM_SITUACOES.filter((categoria) => resultado.resumo[categoria] > 0).map((categoria) => (
                <Chip
                  key={categoria}
                  label={`${rotuloSituacao(categoria, aplicado)}: ${resultado.resumo[categoria]}`}
                  color={SITUACOES[categoria].cor}
                  variant={filtro === categoria ? 'filled' : 'outlined'}
                  onClick={() => setFiltro(filtro === categoria ? '' : categoria)}
                />
              ))}
            </Box>

            <TextField select size="small" label="Situação" value={filtro} onChange={(e) => setFiltro(e.target.value)} sx={{ minWidth: 260, mb: 1 }}>
              <MenuItem value="">Todas ({resultado.total})</MenuItem>
              {ORDEM_SITUACOES.filter((categoria) => resultado.resumo[categoria] > 0).map((categoria) => (
                <MenuItem key={categoria} value={categoria}>
                  {rotuloSituacao(categoria, aplicado)} ({resultado.resumo[categoria]})
                </MenuItem>
              ))}
            </TextField>

            <TableContainer sx={{ maxHeight: 360 }}>
              <Table size="small" stickyHeader aria-label="Linhas da planilha">
                <TableHead>
                  <TableRow>
                    <TableCell>Linha</TableCell>
                    <TableCell>CPF</TableCell>
                    <TableCell>Nome</TableCell>
                    <TableCell>Situação</TableCell>
                    <TableCell>Detalhe</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {linhasVisiveis.map((l) => (
                    <TableRow key={`${l.linha}-${l.cpf}`} hover>
                      <TableCell>{l.linha}</TableCell>
                      <TableCell>{l.cpf}</TableCell>
                      <TableCell>{l.nome}</TableCell>
                      <TableCell>
                        <Chip size="small" variant="outlined" color={SITUACOES[l.categoria]?.cor} label={rotuloSituacao(l.categoria, aplicado)} />
                      </TableCell>
                      <TableCell>{l.dados || l.motivo || ''}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
        {resultado && (
          <Button onClick={baixarRelatorio} disabled={processando} sx={{ mr: 'auto' }}>
            Baixar relatório
          </Button>
        )}
        <Button onClick={aoSair} disabled={processando}>
          {aplicado ? 'Fechar' : 'Cancelar'}
        </Button>
        {resultado && !aplicado && (
          <Button variant="contained" color="secondary" onClick={() => enviar(true)} disabled={processando || aPreencher === 0}>
            {textoDoBotaoImportar(aPreencher)}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default ImportarDadosBancariosDialog;
