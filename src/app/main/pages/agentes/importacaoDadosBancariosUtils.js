// Situações devolvidas pela API em /agentes/dados-bancarios/importar.
export const SITUACOES = {
  inserido: { rotulo: 'Será preenchido', rotuloFeito: 'Preenchido', cor: 'success' },
  ja_tem_conta: { rotulo: 'Já tem conta (não altera)', rotuloFeito: 'Já tem conta (não alterado)', cor: 'default' },
  sem_guardador: { rotulo: 'CPF sem guardador', rotuloFeito: 'CPF sem guardador', cor: 'warning' },
  dados_invalidos: { rotulo: 'Dados inválidos', rotuloFeito: 'Dados inválidos', cor: 'error' },
  cpf_repetido: { rotulo: 'CPF repetido na planilha', rotuloFeito: 'CPF repetido na planilha', cor: 'warning' },
  cpf_duplicado_no_sistema: { rotulo: 'CPF duplicado no sistema', rotuloFeito: 'CPF duplicado no sistema', cor: 'error' },
};

export const ORDEM_SITUACOES = Object.keys(SITUACOES);

export const rotuloSituacao = (categoria, aplicado) => {
  const situacao = SITUACOES[categoria];
  if (!situacao) return categoria;
  return aplicado ? situacao.rotuloFeito : situacao.rotulo;
};

export const guardadores = (quantidade) => (quantidade === 1 ? '1 guardador' : `${quantidade} guardadores`);

/** Texto do botão que confirma a importação. */
export const textoDoBotaoImportar = (quantidade) => `Importar ${guardadores(quantidade)}`;

export const ehPlanilha = (arquivo) => Boolean(arquivo) && /\.xlsx$/i.test(arquivo.name || '');
