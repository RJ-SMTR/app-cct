import React from 'react';
import PagamentoRemessaPage from './shared/PagamentoRemessaPage';

export default function PagamentoPermissionariosPendentesApp() {
  return (
    <PagamentoRemessaPage
      title="Pendentes - Permissionários"
      apiBasePath="/pagamentos/pendentes/permissionarios"
      apiBasePathGratuidade="/pagamentos/pendentes-gratuidade"
      permitirGratuidade
      permitirFavorecido
      permitirConsulta
      nomeColuna="Modal"
      comBuscaPorNome
      permitirEdicaoValorBi
      mostrarBotoesRapidosData={false}
    />
  );
}
