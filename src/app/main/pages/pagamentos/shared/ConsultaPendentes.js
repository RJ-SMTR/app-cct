import { Alert, Paper, Typography } from '@mui/material';
import { DataGrid, ptBR as pt } from '@mui/x-data-grid';
import formatDateOnly from '../../ordemPagamento/shared/formatDateOnly';

const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const SITUACOES = {
  nunca_agrupado: 'Nunca agrupado',
  rejeitado: 'Rejeitado pelo banco',
  agrupado_nao_enviado: 'Agrupado e não enviado',
  fora: 'Não entra no preparo',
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
  // Código do banco (rejeitado) ou o texto de por que não entra no preparo.
  { field: 'motivo', headerName: 'Motivo', flex: 2, minWidth: 360 },
  { field: 'quantidade', headerName: 'Qtd.', width: 90, type: 'number' },
  {
    field: 'valor',
    headerName: 'Valor',
    width: 150,
    type: 'number',
    valueFormatter: (params) => formatter.format(params.value ?? 0),
  },
];

const colunasGuardador = COLUNAS.filter((coluna) => coluna.field !== 'nomeConsorcio');

const somar = (linhas) => linhas.reduce((soma, linha) => soma + linha.valor, 0);

// O que o preparo agruparia, para conferir antes. A consulta não grava nada.
export default function ConsultaPendentes({ linhas, aviso, gratuidade, pessoa = 'permissionário' }) {
  const guardador = pessoa === 'guardador';
  const entram = linhas.filter((linha) => linha.situacao !== 'fora');
  const fora = linhas.filter((linha) => linha.situacao === 'fora');
  const favorecidos = new Set(entram.map((linha) => linha.userId)).size;

  return (
    <Paper className="p-12 rounded-2xl mb-24">
      <Typography className="font-semibold text-lg mb-8">
        Pendentes encontrados{gratuidade ? ' (Gratuidade)' : ''}
      </Typography>
      <Typography className="text-13 text-grey-600 mb-8">
        Somente consulta: nada foi preparado.
        {!gratuidade &&
          !guardador &&
          ' Ordens nunca agrupadas com mais de 10 dias aparecem mesmo fora do período.'}
        {!guardador &&
          ' "Não entra no preparo" mostra o que está em aberto no período (data de captura) e o motivo. Sem um permissionário escolhido, essas linhas vêm somadas por motivo, com a data mais antiga.'}
        {guardador &&
          ' Rejeitados e agrupados não enviados entram mesmo fora do período. "Não entra no preparo" mostra as ordens em aberto do período e o motivo. Pode haver desconto de pagamento indevido no preparo.'}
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
            columns={guardador ? colunasGuardador : COLUNAS}
            initialState={{ pagination: { paginationModel: { page: 0, pageSize: 100 } } }}
            pageSizeOptions={[25, 50, 100]}
            disableRowSelectionOnClick
          />
          <Typography className="font-bold text-right mt-16">
            {favorecidos} {guardador ? 'guardador(es)' : 'permissionário(s)'} — Total pendente:{' '}
            {formatter.format(somar(entram))}
          </Typography>
          {fora.length > 0 && (
            <Typography className="text-right text-grey-600">
              Em aberto no período e fora do preparo: {formatter.format(somar(fora))}
            </Typography>
          )}
        </>
      )}
    </Paper>
  );
}
