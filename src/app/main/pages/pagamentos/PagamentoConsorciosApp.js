import React from 'react';
import PagamentoRemessaPage from './shared/PagamentoRemessaPage';

// Mesma lista da API (pagamento-consorcio.service). O Metrô só é pago sozinho, não entra em "Todos".
const CONSORCIOS = ['VLT', 'Intersul', 'Transcarioca', 'Internorte', 'MobiRio', 'Santa Cruz', 'MOBI-Rio BUM', 'TUSE', 'GTU', 'JAE', 'Metrô'];

export default function PagamentoConsorciosApp() {
  return (
    <PagamentoRemessaPage
      title="Pagamentos - Consórcios"
      apiBasePath="/pagamentos/consorcios"
      nomeColuna="Nome do Consórcio"
      permitirEdicaoValorBi
      carregarPreparadosAoAbrir
      opcoesConsorcio={CONSORCIOS}
      rotuloTodosConsorcios="Todos (exceto Metrô)"
      consorciosComArquivoProprio={['Metrô']}
      mostrarDescontos
    />
  );
}
