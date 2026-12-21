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
 * Um cartão por conta: o cálculo do ciclo e, se houver preparo vigente, o valor e a situação da transferência dessa
 * conta. Um preparo cancelado (limpo ou substituído) não aparece no cartão; ele fica só no histórico.
 * Uma conta sem resposta da API aparece zerada.
 */
export const cartoesDasContas = (consulta) =>
  CONTAS_TRANSFERENCIA.map(({ conta, rotulo }) => {
    const calculo = consulta?.contas?.[conta] || {};
    const preparo = consulta?.preparo?.situacao === 'cancelado' ? null : consulta?.preparo;
    const transferencia = preparo?.transferencias?.find((t) => t.conta === conta) || null;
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

/** "Limpar preparo" só vale para o preparo que ainda espera aprovação (a API recusa os outros com 409). */
export const podeLimparPreparo = (preparo) => preparo?.situacao === 'aguardandoAprovacao';

/** O campo de data devolve '' enquanto a data está incompleta; só uma data inteira troca o ciclo. */
export const dataCompleta = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor || '');

const ROTULO_TIPO_GRUPO = {
  consorcio: 'Consórcio',
  modal: 'Modal',
  outro: 'Outro',
};

/**
 * Linhas do detalhamento do "Necessário no ciclo" de uma conta, em centavos, e se elas somam o total do cartão.
 * Bilhetagem: um consórcio ou modal por linha, com os descontos aplicados; Rotativo: um dia por linha.
 */
export const linhasDoDetalhamento = (detalhamento, conta) => {
  const daConta = detalhamento?.[conta];
  if (!daConta) return { linhas: [], total: 0, confere: true };
  const linhas =
    conta === 'bilhetagem'
      ? (daConta.grupos || []).map((g) => ({
          chave: g.grupo,
          nome: g.grupo,
          tipo: ROTULO_TIPO_GRUPO[g.tipo] || g.tipo,
          bruto: g.total,
          desconto: g.retido,
          descontos: (g.descontos || []).filter((d) => d.valor !== null && d.valor !== 0),
          foraDaRemessa: Boolean(g.foraDaRemessa),
          valor: g.necessario,
        }))
      : (daConta.dias || []).map((d) => ({
          chave: d.data,
          data: d.data,
          guardadores: d.guardadores,
          valor: d.centavos,
        }));
  const soma = linhas.reduce((s, l) => s + Number(l.valor || 0), 0);
  return {
    linhas,
    total: daConta.necessario ?? 0,
    confere: soma === (daConta.necessario ?? 0),
  };
};
