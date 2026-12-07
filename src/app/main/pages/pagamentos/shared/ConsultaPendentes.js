import { Alert, Paper, Typography } from '@mui/material';
import { DataGrid, ptBR as pt } from '@mui/x-data-grid';
import formatDateOnly from '../../ordemPagamento/shared/formatDateOnly';

const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const SITUACOES = {
  nunca_agrupado: 'Nunca agrupado',
  rejeitado: 'Rejeitado pelo banco',
  agrupado_nao_enviado: 'Agrupado e não enviado',
};

const COLUNAS = [
  { field: 'nomeUsuario', headerName: 'Nome', flex: 1.5, minWidth: 220 },
  { field: 'nomeConsorcio', headerName: 'Modal', width: 100 },
  {
    field: 'situacao',
    headerName: 'Situação',
    width: 200,
    valueFormatter: (params) => SITUACOES[params.value] ?? params.value,
  },
  {
    field: 'data',
    headerName: 'Data',
    width: 130,
    valueFormatter: (params) => formatDateOnly(params.value),
  },
  { field: 'motivo', headerName: 'Motivo', width: 100 },
  { field: 'quantidade', headerName: 'Qtd.', width: 90, type: 'number' },
  {
    field: 'valor',
    headerName: 'Valor',
    width: 150,
    type: 'number',
    valueFormatter: (params) => formatter.format(params.value ?? 0),
  },
];

// O que o preparo agruparia, para conferir antes. A consulta não grava nada.
export default function ConsultaPendentes({ linhas, aviso, gratuidade }) {
  const total = linhas.reduce((soma, linha) => soma + linha.valor, 0);
  const favorecidos = new Set(linhas.map((linha) => linha.userId)).size;

  return (
    <Paper className="p-12 rounded-2xl mb-24">
      <Typography className="font-semibold text-lg mb-8">
        Pendentes encontrados{gratuidade ? ' (Gratuidade)' : ''}
      </Typography>
      <Typography className="text-13 text-grey-600 mb-8">
        Somente consulta: nada foi preparado.
        {!gratuidade &&
          ' Ordens nunca agrupadas com mais de 10 dias aparecem mesmo fora do período.'}
      </Typography>
      {aviso && (
        <Alert severity="warning" className="mb-16">
          {aviso} Não será possível preparar.
        </Alert>
      )}
      {linhas.length === 0 ? (
        <Typography className="mb-8">Nenhum pagamento pendente encontrado.</Typography>
      ) : (
        <>
          <DataGrid
            autoHeight
            localeText={pt.components.MuiDataGrid.defaultProps.localeText}
            rows={linhas}
            columns={COLUNAS}
            initialState={{ pagination: { paginationModel: { page: 0, pageSize: 100 } } }}
            pageSizeOptions={[25, 50, 100]}
            disableRowSelectionOnClick
          />
          <Typography className="font-bold text-right mt-16">
            {favorecidos} permissionário(s) — Total pendente: {formatter.format(total)}
          </Typography>
        </>
      )}
    </Paper>
  );
}
