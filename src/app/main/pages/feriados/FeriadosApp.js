import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Box, Button, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { formatData, mensagemDeErro } from '../auditoria/auditoriaUtils';

const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });
const URL_FERIADOS = 'administracao/feriados';

export default function FeriadosApp() {
  const dispatch = useDispatch();
  const [feriados, setFeriados] = useState([]);
  const [data, setData] = useState('');
  const [descricao, setDescricao] = useState('');
  const [salvando, setSalvando] = useState(false);

  const chamar = async (requisicao, padrao) => {
    setSalvando(true);
    try {
      const res = await requisicao();
      setFeriados(res.data);
      return true;
    } catch (error) {
      dispatch(showMessage({ message: mensagemDeErro(error, padrao), variant: 'error' }));
      return false;
    } finally {
      setSalvando(false);
    }
  };

  useEffect(() => {
    chamar(() => api.get(URL_FERIADOS, { headers: authHeaders() }), 'Não foi possível carregar os feriados.');
  }, []);

  const incluir = async () => {
    const salvo = await chamar(() => api.post(URL_FERIADOS, { data, descricao }, { headers: authHeaders() }), 'Não foi possível incluir o feriado.');
    if (salvo) {
      setData('');
      setDescricao('');
    }
  };

  const excluir = (dia) => chamar(() => api.delete(`${URL_FERIADOS}/${dia}`, { headers: authHeaders() }), 'Não foi possível excluir o feriado.');

  return (
    <div className="p-24 pt-10">
      <Typography className="font-medium text-3xl mb-8">Feriados</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Feriados do sistema, válidos para todos os pagamentos: nestas datas nenhum agendamento roda, e o dia útil seguinte faz o pagamento.
      </Typography>
      <Paper className="p-24 rounded-2xl">
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <TextField size="small" type="date" label="Data do feriado" value={data} onChange={(e) => setData(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 200 }} />
        <TextField size="small" label="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} inputProps={{ maxLength: 100 }} />
        <Button variant="contained" color="secondary" onClick={incluir} disabled={salvando || !data}>
          Incluir feriado
        </Button>
      </Box>
      <TableContainer>
        <Table size="small" stickyHeader aria-label="Feriados">
          <TableHead>
            <TableRow>
              <TableCell>Data</TableCell>
              <TableCell>Descrição</TableCell>
              <TableCell align="right" />
            </TableRow>
          </TableHead>
          <TableBody>
            {feriados.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} align="center">
                  Nenhum feriado cadastrado.
                </TableCell>
              </TableRow>
            )}
            {feriados.map((f) => (
              <TableRow key={f.data} hover>
                <TableCell>{formatData(f.data)}</TableCell>
                <TableCell>{f.descricao}</TableCell>
                <TableCell align="right">
                  <Tooltip title="Excluir">
                    <IconButton onClick={() => excluir(f.data)} disabled={salvando} aria-label={`Excluir feriado ${formatData(f.data)}`}>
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
    </div>
  );
}
