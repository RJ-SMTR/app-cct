import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from 'app/configs/api/api';

const vazio = { personalizadas: {}, perfis: [] };

/** Acessos por tela. Se a leitura falhar, o app segue o padrão (a API continua aplicando as regras). */
export const carregarPermissoesTelas = createAsyncThunk('permissoesTelas/carregar', async () => {
  try {
    const { data } = await api.get('permissao-telas', {
      headers: { Authorization: `Bearer ${window.localStorage.getItem('jwt_access_token')}` },
      timeout: 8000,
    });
    return { personalizadas: data?.personalizadas || {}, perfis: data?.perfis || [] };
  } catch (error) {
    return vazio;
  }
});

const permissoesTelasSlice = createSlice({
  name: 'permissoesTelas',
  initialState: vazio,
  reducers: {
    definirPermissoesTelas: (state, { payload }) => ({ personalizadas: payload?.personalizadas || {}, perfis: payload?.perfis || [] }),
  },
  extraReducers: {
    [carregarPermissoesTelas.fulfilled]: (state, { payload }) => payload,
  },
});

export const { definirPermissoesTelas } = permissoesTelasSlice.actions;
export const selectPermissoesTelas = (state) => state.permissoesTelas;

export default permissoesTelasSlice.reducer;
