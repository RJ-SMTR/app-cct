import authRoles from '../../../auth/authRoles';
import { formatBRL } from '../auditoria/auditoriaUtils';

/** Contas que recebem da Arrecadação, na ordem da tela. */
export const CONTAS_TRANSFERENCIA = [
  { conta: 'bilhetagem', rotulo: 'Bilhetagem' },
  { conta: 'rotativo', rotulo: 'Rotativo' },
];

export const SITUACOES_TRANSFERENCIA = {
  aguardandoAprovacao: { rotulo: 'Aguardando aprovação', cor: 'warning' },
  cancelado: { rotulo: 'Cancelado', cor: 'default' },
  enviando: { rotulo: 'Enviando', cor: 'info' },
  enviado: { rotulo: 'Enviado', cor: 'info' },
  erroEnvio: { rotulo: 'Erro no envio', cor: 'error' },
  efetivado: { rotulo: 'Efetivado', cor: 'success' },
  rejeitado: { rotulo: 'Rejeitado', cor: 'error' },
};

export const rotuloSituacao = (situacao) =>
  SITUACOES_TRANSFERENCIA[situacao] || {
    rotulo: situacao || '—',
    cor: 'default',
  };

const rotuloConta = (conta) => CONTAS_TRANSFERENCIA.find((c) => c.conta === conta)?.rotulo || conta;

/** A API manda centavos inteiros. */
export const formatCentavos = (centavos) =>
  centavos === null || centavos === undefined || Number.isNaN(Number(centavos))
    ? '—'
    : formatBRL(Number(centavos) / 100);

/** Só Admin Master e Admin Master TI aprovam, mesmo quando a tela foi liberada a outro perfil. */
export const podeAprovar = (roleName) => authRoles.master.includes(roleName);

export const podeAprovarPreparo = (preparo, roleName) =>
  podeAprovar(roleName) && preparo?.situacao === 'aguardandoAprovacao';

/**
 * Um cartão por conta: o cálculo do ciclo e, se houver preparo, o valor e a situação da transferência dessa conta.
 * Uma conta sem resposta da API aparece zerada.
 */
export const cartoesDasContas = (consulta) =>
  CONTAS_TRANSFERENCIA.map(({ conta, rotulo }) => {
    const calculo = consulta?.contas?.[conta] || {};
    const transferencia = consulta?.preparo?.transferencias?.find((t) => t.conta === conta) || null;
    return {
      conta,
      rotulo,
      necessario: calculo.necessario ?? 0,
      jaTransferido: calculo.jaTransferido ?? 0,
      pendenciaTotal: calculo.pendenciaTotal ?? 0,
      aTransferir: calculo.aTransferir ?? 0,
      excedente: calculo.excedente ?? 0,
      transferencia,
    };
  });

/** Preparar só faz sentido com valor a transferir em alguma conta (a API recusa com 422). */
export const temValorAPreparar = (consulta) =>
  cartoesDasContas(consulta).some((c) => c.aTransferir > 0);

/** Diferenças por conta do 409 da aprovação; qualquer outro erro dá lista vazia. */
export const linhasDeDiferenca = (error) => {
  const diferencas = error?.response?.status === 409 ? error.response.data?.diferencas : null;
  return Array.isArray(diferencas)
    ? diferencas.map((d) => ({ ...d, rotulo: rotuloConta(d.conta) }))
    : [];
};

/** Valor de cada conta e ocorrências do retorno de um preparo do histórico. */
export const resumoDoPreparo = (preparo) => {
  const transferencias = preparo?.transferencias || [];
  const valor = (conta) => transferencias.find((t) => t.conta === conta)?.valorCentavos ?? null;
  return {
    bilhetagem: valor('bilhetagem'),
    rotativo: valor('rotativo'),
    total: transferencias.reduce((soma, t) => soma + Number(t.valorCentavos || 0), 0),
    ocorrencias: transferencias
      .filter((t) => t.ocorrencias)
      .map((t) => `${rotuloConta(t.conta)}: ${t.ocorrencias}`)
      .join(' · '),
  };
};
