import React from 'react';
import PagamentoRemessaPage from './shared/PagamentoRemessaPage';

// Mesma lista da API (pagamento-consorcio.service).
const CONSORCIOS = ['VLT', 'Intersul', 'Transcarioca', 'Internorte', 'MobiRio', 'Santa Cruz', 'MOBI-Rio BUM', 'TUSE', 'GTU'];

export default function PagamentoConsorciosApp() {
  return (
    <PagamentoRemessaPage
      title="Pagamentos - Consórcios"
      apiBasePath="/pagamentos/consorcios"
      nomeColuna="Nome do Consórcio"
      permitirEdicaoValorBi
      carregarPreparadosAoAbrir
      opcoesConsorcio={CONSORCIOS}
    />
  );
}
