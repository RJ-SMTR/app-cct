import React, { useEffect, useState } from 'react';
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
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { mensagemDeErro } from '../auditoria/auditoriaUtils';
import { camposAlterados, ehOProprioUsuario, identificarUsuario } from './permissaoUtils';

const authHeaders = () => ({ Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` });

const paraFormulario = (c) => ({
  nome: c.nome ?? '',
  email: c.email ?? '',
  phone: c.phone ?? '',
  cpfCnpj: c.cpfCnpj ?? '',
  permitCode: c.permitCode ?? '',
  ativo: Boolean(c.ativo),
  bloqueado: Boolean(c.bloqueado),
  bankCode: c.bankCode ?? '',
  bankAgency: c.bankAgency ?? '',
  bankAccount: c.bankAccount ?? '',
  bankAccountDigit: c.bankAccountDigit ?? '',
  bankAccountType: c.bankAccountType ?? 'corrente',
});

/** Edição do cadastro completo de um usuário (só Admin Master TI). */
export default function EditarCadastroDialog({ usuario, logado, onClose, onSalvo }) {
  const dispatch = useDispatch();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const proprio = usuario ? ehOProprioUsuario(usuario, logado) : false;

  useEffect(() => {
    if (!usuario) return undefined;
    let cancelado = false;
    setOriginal(null);
    setForm(null);
    setErro('');
    api
      .get(`permissao-usuarios/${usuario.id}`, { headers: authHeaders() })
      .then((res) => {
        if (cancelado) return;
        setOriginal(res.data);
        setForm(paraFormulario(res.data));
      })
      .catch((error) => !cancelado && setErro(mensagemDeErro(error, 'Não foi possível carregar o cadastro.')));
    return () => {
      cancelado = true;
    };
  }, [usuario]);

  const alterados = original && form ? camposAlterados(original, form) : {};
  const campo = (nome) => ({
    value: form?.[nome] ?? '',
    onChange: (e) => setForm((atual) => ({ ...atual, [nome]: e.target.value })),
    size: 'small',
    fullWidth: true,
  });

  const salvar = async () => {
    setSalvando(true);
    setErro('');
    try {
      await api.patch(`permissao-usuarios/${usuario.id}/cadastro`, alterados, { headers: authHeaders() });
      dispatch(showMessage({ message: 'Cadastro atualizado.', variant: 'success' }));
      onSalvo();
    } catch (error) {
      setErro(mensagemDeErro(error, 'Não foi possível salvar o cadastro.'));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={Boolean(usuario)} onClose={salvando ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>Editar usuário{usuario ? `: ${identificarUsuario(usuario)}` : ''}</DialogTitle>
      <DialogContent dividers>
        {erro && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {erro}
          </Alert>
        )}
        {!form && !erro && (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        )}
        {form && (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            <Typography variant="subtitle2" sx={{ gridColumn: '1 / -1' }}>
              Dados cadastrais
            </Typography>
            <TextField label="Nome" {...campo('nome')} sx={{ gridColumn: { md: '1 / -1' } }} />
            <TextField label="E-mail" type="email" {...campo('email')} />
            <TextField label="Telefone" {...campo('phone')} />
            <TextField label="CPF/CNPJ (só números)" {...campo('cpfCnpj')} />
            <TextField label="Código (permitCode)" {...campo('permitCode')} />
            <Box sx={{ display: 'flex', gap: 3, gridColumn: '1 / -1', flexWrap: 'wrap' }}>
              <FormControlLabel
                control={<Switch checked={form.ativo} disabled={proprio} onChange={(e) => setForm((a) => ({ ...a, ativo: e.target.checked }))} />}
                label="Ativo"
              />
              <FormControlLabel
                control={<Switch checked={form.bloqueado} disabled={proprio} onChange={(e) => setForm((a) => ({ ...a, bloqueado: e.target.checked }))} />}
                label="Bloqueado"
              />
              {proprio && (
                <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
                  Você não pode desativar nem bloquear o próprio usuário.
                </Typography>
              )}
            </Box>

            <Typography variant="subtitle2" sx={{ gridColumn: '1 / -1', mt: 1 }}>
              Dados da conta
            </Typography>
            <TextField label="Banco (código)" type="number" {...campo('bankCode')} />
            <TextField label="Agência" inputProps={{ maxLength: 5 }} {...campo('bankAgency')} />
            <TextField label="Conta" inputProps={{ maxLength: 20 }} {...campo('bankAccount')} />
            <TextField label="Dígito" inputProps={{ maxLength: 2 }} {...campo('bankAccountDigit')} />
            <TextField select label="Tipo de conta" {...campo('bankAccountType')}>
              <MenuItem value="corrente">Corrente</MenuItem>
              <MenuItem value="poupanca">Poupança</MenuItem>
            </TextField>
            <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>
              A permissão (perfil) continua sendo alterada na lista. Alterar CPF/CNPJ, e-mail ou dados bancários muda o que o usuário usa para entrar e receber.
            </Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ display: 'flex', px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color="secondary"
          onClick={salvar}
          disabled={salvando || !form || Object.keys(alterados).length === 0}
          startIcon={salvando ? <CircularProgress size={18} /> : null}
        >
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
