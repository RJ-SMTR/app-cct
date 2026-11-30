import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  TextField,
  Typography,
} from '@mui/material';
import { api } from 'app/configs/api/api';
import { aprovarEmLotes } from '../aprovacaoLote';
import { mensagemDeErro } from '../auditoriaUtils';

const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const inteiro = new Intl.NumberFormat('pt-BR');
const comSinal = (valor) => `${Number(valor) > 0 ? '+' : ''}${brl.format(Number(valor) || 0)}`;

const MAX_FALHAS_EXIBIDAS = 10;

/**
 * Confirmação e execução da aprovação de todos os itens pendentes da quarentena (respeitando o filtro de bqId).
 * Montado só quando aberto. `onFechar(houveAprovacao)` avisa se a lista precisa ser recarregada.
 */
export default function AprovarTodosDialog({ bqId, onFechar }) {
  const [resumo, setResumo] = useState(null);
  const [observacao, setObservacao] = useState('');
  const [progresso, setProgresso] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;
    api
      .get('auditoria/quarentena-pendentes/resumo', { headers: authHeaders(), params: bqId ? { bqId } : {} })
      .then((res) => ativo && setResumo(res.data))
      .catch((error) => ativo && setErro(mensagemDeErro(error, 'Não foi possível calcular os itens pendentes.')));
    return () => {
      ativo = false;
    };
  }, [bqId]);

  const aprovar = async () => {
    setEnviando(true);
    setErro('');
    setProgresso({ aprovadas: 0, falhas: [] });
    try {
      const total = await aprovarEmLotes(
        (corpo) => api.post('auditoria/quarentena-pendentes/aprovar', corpo, { headers: authHeaders() }).then((res) => res.data),
        { ateId: resumo.ateId, bqId: bqId || undefined, observacao: observacao.trim() || undefined },
        setProgresso
      );
      setResultado(total);
    } catch (error) {
      setResultado(error.parcial ?? { aprovadas: 0, falhas: [] });
      setErro(`A aprovação foi interrompida: ${mensagemDeErro(error)} Os itens que faltam continuam pendentes.`);
    } finally {
      setEnviando(false);
    }
  };

  const fechar = () => onFechar(Boolean(progresso));
  const processadas = progresso ? progresso.aprovadas + progresso.falhas.length : 0;
  const nada = resumo && !resumo.quantidade;

  let conteudo;
  if (resultado) {
    conteudo = (
      <>
        <Alert severity={erro || resultado.falhas.length ? 'warning' : 'success'} sx={{ mb: 1 }}>
          {inteiro.format(resultado.aprovadas)} alteração(ões) aprovada(s) e aplicada(s).
          {resultado.falhas.length > 0 && ` ${inteiro.format(resultado.falhas.length)} não puderam ser aprovadas.`}
        </Alert>
        {resultado.falhas.slice(0, MAX_FALHAS_EXIBIDAS).map((f) => (
          <Typography key={f.id} variant="body2">
            Item {f.id}: {f.erro}
          </Typography>
        ))}
        {resultado.falhas.length > MAX_FALHAS_EXIBIDAS && (
          <Typography variant="body2" color="text.secondary">
            e mais {inteiro.format(resultado.falhas.length - MAX_FALHAS_EXIBIDAS)}.
          </Typography>
        )}
      </>
    );
  } else if (!resumo) {
    conteudo = !erro && (
      <Box className="flex items-center justify-center" sx={{ py: 3 }}>
        <CircularProgress />
      </Box>
    );
  } else if (nada) {
    conteudo = <Alert severity="info">Não há itens pendentes para aprovar{bqId ? ` com o bqId ${bqId}` : ''}.</Alert>;
  } else {
    conteudo = (
      <>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Os valores do BigQuery serão aplicados a todas as ordens abaixo, mesmo as que já estão em agrupamento/pagamento. A
          aprovação não pode ser desfeita por esta tela.
        </Alert>
        <Typography variant="body2">
          <strong>{inteiro.format(resumo.quantidade)}</strong> item(ns) pendente(s), de <strong>{inteiro.format(resumo.ordens)}</strong>{' '}
          ordem(ns){bqId ? ` (filtro: bqId ${bqId})` : ''}.
        </Typography>
        <Typography variant="body2">
          <strong>{inteiro.format(resumo.agrupadas)}</strong> ordem(ns) já em agrupamento/pagamento.
        </Typography>
        <Typography variant="body2">
          Diferença total no valor: <strong>{comSinal(resumo.diferencaValor)}</strong>
        </Typography>
        {Number(resumo.diferencaGratuidade) !== 0 && (
          <Typography variant="body2">
            Diferença total no valor de gratuidade: <strong>{comSinal(resumo.diferencaGratuidade)}</strong>
          </Typography>
        )}
        <TextField
          fullWidth
          multiline
          minRows={2}
          sx={{ mt: 2 }}
          label="Observação (opcional)"
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          disabled={enviando}
        />
        {enviando && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress variant="determinate" value={Math.min((processadas / resumo.quantidade) * 100, 100)} />
            <Typography variant="caption" color="text.secondary">
              {inteiro.format(processadas)} de {inteiro.format(resumo.quantidade)} processados. Não feche esta janela.
            </Typography>
          </Box>
        )}
      </>
    );
  }

  return (
    <Dialog open onClose={enviando ? undefined : fechar} fullWidth maxWidth="sm">
      <DialogTitle>Aprovar todas as alterações pendentes</DialogTitle>
      <DialogContent>
        {erro && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {erro}
          </Alert>
        )}
        {conteudo}
      </DialogContent>
      {/* o tema global esconde DialogActions (por causa dos seletores de data); aqui os botões precisam aparecer */}
      <DialogActions sx={{ display: 'flex' }}>
        <Button onClick={fechar} disabled={enviando}>
          {resultado || nada ? 'Fechar' : 'Cancelar'}
        </Button>
        {!resultado && resumo && !nada && (
          <Button variant="contained" color="success" onClick={aprovar} disabled={enviando}>
            Aprovar {inteiro.format(resumo.quantidade)} e aplicar
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
