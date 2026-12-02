export const PERFIL_ADMIN_MASTER_TI = 7;

/** CPF (11 dígitos) ou CNPJ (14) com pontuação; outros formatos aparecem como estão. */
export const formatCpfCnpj = (valor) => {
  if (!valor) return '—';
  const digitos = String(valor).replace(/\D/g, '');
  if (digitos.length === 11) return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (digitos.length === 14) return digitos.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return String(valor);
};

/** Como identificar o usuário na confirmação, mesmo sem nome cadastrado. */
export const identificarUsuario = (usuario) => usuario?.nome || usuario?.email || `usuário ${usuario?.id}`;

export const CAMPOS_CADASTRO = [
  'nome',
  'email',
  'phone',
  'cpfCnpj',
  'permitCode',
  'ativo',
  'bloqueado',
  'bankCode',
  'bankAgency',
  'bankAccount',
  'bankAccountDigit',
  'bankAccountType',
];

const normalizar = (valor) => (valor === undefined || valor === null ? '' : String(valor).trim());

/** Só os campos que o usuário mudou na tela; texto vazio limpa o campo no servidor. */
export const camposAlterados = (original, form) => {
  const dif = {};
  CAMPOS_CADASTRO.forEach((campo) => {
    if (typeof form[campo] === 'boolean') {
      if (form[campo] !== Boolean(original[campo])) dif[campo] = form[campo];
    } else if (normalizar(form[campo]) !== normalizar(original[campo])) {
      dif[campo] = normalizar(form[campo]);
    }
  });
  return dif;
};

/** Ninguém altera a própria permissão. */
export const ehOProprioUsuario = (usuario, logado) => Number(usuario?.id) === Number(logado?.id);
