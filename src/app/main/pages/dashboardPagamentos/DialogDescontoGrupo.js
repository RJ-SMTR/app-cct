import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { NumericFormat } from 'react-number-format';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { formatBRL } from './dashboardPagamentosUtils';
import { formatPercentual, previaDesconto, totalComDesconto } from './proximoPagamentoUtils';

function authHeaders() {
  const token = window.localStorage.getItem('jwt_access_token');
  return { Authorization: `Bearer ${token}` };
}

/**
 * Edita o desconto de um consórcio/modal: a pessoa informa o valor final do ciclo e a API grava o percentual
 * equivalente, que vale deste ciclo em diante (ex.: Intersul 5%).
 * `edicao`: { conta, grupo } da linha; `ciclo`: { dataInicio, dataFim }; `onSalvo(resposta)` recebe o ciclo recalculado.
 */
export default function DialogDescontoGrupo({ edicao, ciclo, onClose, onSalvo }) {
  const dispatch = useDispatch();
  const [valorFinal, setValorFinal] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const grupo = edicao?.grupo;

  useEffect(() => {
    setValorFinal(grupo ? totalComDesconto(grupo) : null);
  }, [grupo]);

  if (!edicao) return null;

  const previa = previaDesconto(grupo.total, valorFinal);
  const inicioCiclo = dayjs(ciclo.dataInicio).format('DD/MM/YYYY');

  const salvar = (valor) => {
    setSalvando(true);
    api
      .put(
        'dashboard/pagamentos/proximo-pagamento/desconto',
        {
          data: ciclo.dataInicio,
          conta: edicao.conta.conta,
          grupo: grupo.grupo,
          valorFinal: valor,
        },
        { headers: authHeaders() }
      )
      .then((response) => {
        dispatch(showMessage({ message: `Desconto de ${grupo.grupo} salvo.` }));
        onSalvo(response.data);
      })
      .catch((error) => {
        dispatch(
          showMessage({
            message: error?.response?.data?.error || 'Não foi possível salvar o desconto.',
          })
        );
      })
      .finally(() => setSalvando(false));
  };

  return (
    <Dialog open onClose={salvando ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        Desconto · {grupo.grupo}
        <Typography variant="body2" color="text.secondary">
          {edicao.conta.nome}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Box className="flex justify-between" sx={{ mb: 2 }}>
          <Typography color="text.secondary">Valor no ciclo</Typography>
          <Typography className="font-semibold">{formatBRL(grupo.total)}</Typography>
        </Box>

        <NumericFormat
          customInput={TextField}
          label="Valor final com desconto"
          fullWidth
          autoFocus
          thousandSeparator="."
          decimalSeparator=","
          decimalScale={2}
          fixedDecimalScale
          allowNegative={false}
          value={valorFinal ?? ''}
          onValueChange={(values) => setValorFinal(values.floatValue ?? null)}
          InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
          error={Boolean(previa.erro)}
          helperText={previa.erro || ' '}
          disabled={salvando}
        />

        {!previa.erro && (
          <Box sx={{ mt: 1, p: 1.5, borderRadius: 1, bgcolor: 'action.hover' }}>
            <Box className="flex justify-between">
              <Typography variant="body2">Desconto</Typography>
              <Typography variant="body2" className="font-semibold">
                {formatBRL(previa.desconto)} ({formatPercentual(previa.percentual)})
              </Typography>
            </Box>
          </Box>
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          O percentual vale a partir deste ciclo ({inicioCiclo}) e nos seguintes, até nova edição.
          Altera só a previsão do dashboard, não os valores da remessa.
        </Alert>
      </DialogContent>
      {/* o tema global esconde DialogActions (por causa dos seletores de data); aqui os botões precisam aparecer */}
      <DialogActions sx={{ display: 'flex' }}>
        {grupo.desconto && (
          <Button
            color="error"
            disabled={salvando}
            onClick={() => salvar(grupo.total)}
            sx={{ mr: 'auto' }}
          >
            Remover desconto
          </Button>
        )}
        <Button onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color="secondary"
          disabled={salvando || Boolean(previa.erro)}
          onClick={() => salvar(valorFinal)}
          startIcon={salvando ? <CircularProgress size={16} /> : null}
        >
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
