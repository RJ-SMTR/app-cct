import { useEffect, useState } from 'react';
import { Autocomplete, TextField } from '@mui/material';
import { api } from 'app/configs/api/api';

const MINIMO_BUSCA = 3;

function rotulo(favorecido) {
  return [favorecido.nome, favorecido.cpfCnpj, favorecido.permitCode].filter(Boolean).join(' — ');
}

// Escolha de uma pessoa, permissionário ou guardador (por nome, CPF/CNPJ ou código) para preparar a remessa somente dele. Vazio = todos.
export default function FavorecidoSelect({ url, headers, value, onChange, disabled, pessoa = 'permissionário' }) {
  const [texto, setTexto] = useState('');
  const [opcoes, setOpcoes] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const busca = texto.trim();
    // Com alguém já escolhido, o texto do campo é o rótulo dele: não há o que buscar.
    if (busca.length < MINIMO_BUSCA || (value && texto === rotulo(value))) {
      setOpcoes([]);
      setCarregando(false);
      setFalhou(false);
      return undefined;
    }
    // Resposta atrasada de um texto que já mudou é descartada.
    let atual = true;
    setCarregando(true);
    setFalhou(false);
    const timeout = setTimeout(() => {
      api
        .get(url, { headers: headers(), params: { busca } })
        .then((response) => {
          if (atual) setOpcoes(Array.isArray(response.data) ? response.data : []);
        })
        .catch(() => {
          if (!atual) return;
          setOpcoes([]);
          setFalhou(true);
        })
        .finally(() => {
          if (atual) setCarregando(false);
        });
    }, 400);
    return () => {
      atual = false;
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, url, value]);

  let semOpcoes = `Nenhum ${pessoa} encontrado`;
  if (texto.trim().length < MINIMO_BUSCA) semOpcoes = `Digite ao menos ${MINIMO_BUSCA} caracteres`;
  if (falhou) semOpcoes = 'Erro ao buscar. Tente novamente.';

  return (
    <Autocomplete
      size="small"
      sx={{ minWidth: 340, flexGrow: 1, maxWidth: 560 }}
      options={opcoes}
      value={value}
      disabled={disabled}
      loading={carregando}
      loadingText="Buscando..."
      noOptionsText={semOpcoes}
      // O servidor já filtra (também por CPF e código).
      filterOptions={(options) => options}
      getOptionLabel={rotulo}
      isOptionEqualToValue={(option, selecionado) => option.id === selecionado.id}
      onChange={(event, novo) => onChange(novo)}
      onInputChange={(event, novo) => setTexto(novo)}
      renderOption={(props, option) => (
        <li {...props} key={option.id}>
          {rotulo(option)}
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={`${pessoa.charAt(0).toUpperCase()}${pessoa.slice(1)} (opcional)`}
          placeholder="Nome, CPF/CNPJ ou código"
        />
      )}
    />
  );
}
