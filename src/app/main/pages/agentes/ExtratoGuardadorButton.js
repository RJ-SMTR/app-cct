import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import FuseSvgIcon from '@fuse/core/FuseSvgIcon';
import { api } from 'app/configs/api/api';
import { brl, fmtDate } from 'src/app/main/components/ExtratoBancario/extratoExport';
import { intervaloPadrao, linhasParaPlanilha, periodoValido } from './extratoGuardadorUtils';

function Resumo({ rotulo, valor, dica, cor }) {
  return (
    <Box className="rounded-8 border p-12 flex-1 min-w-160">
      <Typography variant="caption" color="text.secondary">
        {rotulo}
      </Typography>
      <Typography variant="h6" className="font-semibold" sx={cor ? { color: cor } : undefined}>
        {valor}
      </Typography>
      {dica ? (
        <Typography variant="caption" color="text.secondary">
          {dica}
        </Typography>
      ) : null}
    </Box>
  );
}

async function baixarExcel(extrato, nome) {
  const ExcelJS = (await import('exceljs/dist/exceljs.min.js')).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Extrato');
  sheet.addRows(linhasParaPlanilha(extrato, nome));
  sheet.columns.forEach((coluna) => {
    // eslint-disable-next-line no-param-reassign
    coluna.width = 28;
  });
  const buffer = await workbook.xlsx.writeBuffer();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  link.download = `extrato-guardador-${extrato.userId}-${extrato.dataInicio}-a-${extrato.dataFim}.xlsx`;
  link.click();
  URL.revokeObjectURL(link.href);
}

/**
 * Botão "Extrato do guardador": tudo que foi pago ao guardador no período e o que foi debitado por pagamento indevido,
 * com o saldo acumulado (o saldo termina no valor que realmente foi pago).
 */
export default function ExtratoGuardadorButton({ userId, nome }) {
  const [aberto, setAberto] = useState(false);
  const [periodo, setPeriodo] = useState(() => intervaloPadrao());
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [extrato, setExtrato] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [dataInicio, dataFim] = periodo;
  const invalido = !periodoValido(dataInicio, dataFim);

  async function consultar(intervalo = periodo) {
    if (!periodoValido(intervalo[0], intervalo[1])) return;
    setCarregando(true);
    setErro(null);
    try {
      const token = window.localStorage.getItem('jwt_access_token');
      const resposta = await api.get('agentes/extrato', {
        params: { userId, dataInicio: intervalo[0], dataFim: intervalo[1] },
        headers: { Authorization: `Bearer ${token}` },
      });
      setExtrato(resposta.data);
    } catch (e) {
      setExtrato(null);
      setErro(e?.response?.data?.message || 'Não foi possível carregar o extrato. Tente novamente.');
    } finally {
      setCarregando(false);
    }
  }

  function atalho(tipo) {
    const intervalo = intervaloPadrao(tipo);
    setPeriodo(intervalo);
    consultar(intervalo);
  }

  async function exportar() {
    setExportando(true);
    try {
      await baixarExcel(extrato, nome);
    } catch (e) {
      setErro('Não foi possível gerar o Excel do extrato.');
    } finally {
      setExportando(false);
    }
  }

  const indevido = extrato?.indevido;
  const deve = Number(indevido?.saldoDevedor) > 0;

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        startIcon={<FuseSvgIcon size={18}>heroicons-outline:document-text</FuseSvgIcon>}
        onClick={() => setAberto(true)}
      >
        Extrato do guardador
      </Button>

      <Dialog open={aberto} onClose={() => setAberto(false)} fullWidth maxWidth="lg" scroll="paper">
        <DialogTitle className="flex justify-between items-center">
          <span className="font-semibold">Extrato do guardador{nome ? `: ${nome}` : ''}</span>
          <IconButton onClick={() => setAberto(false)} aria-label="fechar">
            <FuseSvgIcon>heroicons-outline:x</FuseSvgIcon>
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" className="mb-16">
            Tudo que foi pago ao guardador no período e o que foi debitado por pagamentos indevidos. Quando um pagamento saiu menor
            que o devido, o extrato mostra o valor devido como crédito e o desconto como débito.
          </Typography>

          <Box className="flex flex-wrap items-center gap-12 mb-16">
            <TextField
              label="Data inicial"
              type="date"
              size="small"
              value={dataInicio}
              onChange={(e) => setPeriodo([e.target.value, dataFim])}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Data final"
              type="date"
              size="small"
              value={dataFim}
              onChange={(e) => setPeriodo([dataInicio, e.target.value])}
              InputLabelProps={{ shrink: true }}
            />
            <Button variant="contained" color="secondary" disabled={invalido || carregando} onClick={() => consultar()}>
              Consultar
            </Button>
            <Button size="small" onClick={() => atalho('mesAtual')}>
              Mês atual
            </Button>
            <Button size="small" onClick={() => atalho('mesAnterior')}>
              Mês anterior
            </Button>
            <Button size="small" onClick={() => atalho('ultimos90')}>
              Últimos 90 dias
            </Button>
            {extrato ? (
              <Button
                size="small"
                variant="outlined"
                className="ml-auto"
                disabled={exportando}
                startIcon={exportando ? <CircularProgress size={16} /> : <FuseSvgIcon size={18}>heroicons-outline:table</FuseSvgIcon>}
                onClick={exportar}
              >
                Exportar para Excel
              </Button>
            ) : null}
          </Box>
          {dataInicio && dataFim && dataInicio > dataFim ? (
            <Typography variant="caption" color="error" className="block mb-12">
              A data inicial não pode ser maior que a data final.
            </Typography>
          ) : null}

          {carregando ? (
            <Box className="flex justify-center m-40">
              <CircularProgress />
            </Box>
          ) : null}
          {erro ? <Typography color="error">{erro}</Typography> : null}
          {!carregando && !erro && !extrato ? (
            <Typography variant="body2" color="text.secondary">
              Escolha o período e clique em &quot;Consultar&quot;.
            </Typography>
          ) : null}

          {!carregando && extrato ? (
            <>
              <Box className="flex flex-wrap gap-12 mb-16">
                <Resumo rotulo="Período" valor={`${fmtDate(extrato.dataInicio)} a ${fmtDate(extrato.dataFim)}`} />
                <Resumo rotulo="Total creditado" valor={brl.format(extrato.totais.totalCreditado)} dica={`${extrato.totais.quantidadeCreditos} crédito(s)`} />
                <Resumo
                  rotulo="Total debitado"
                  valor={brl.format(extrato.totais.totalDebitado)}
                  dica={`${extrato.totais.quantidadeDebitos} débito(s) por pagamento indevido`}
                  cor={extrato.totais.totalDebitado > 0 ? 'error.main' : undefined}
                />
                <Resumo rotulo="Total pago (líquido)" valor={brl.format(extrato.totais.totalLiquido)} dica="Créditos menos débitos" />
              </Box>

              {deve ? (
                <Alert severity="warning" className="mb-16">
                  Este guardador ainda deve {brl.format(Number(indevido.saldoDevedor))} de pagamentos indevidos (indevido de{' '}
                  {brl.format(Number(indevido.valorIndevido))}, já debitado {brl.format(Number(indevido.valorDebitado))}).
                </Alert>
              ) : null}

              {extrato.movimentos.length === 0 ? (
                <Typography variant="body2" className="my-24">
                  Nenhum pagamento ou débito neste período.
                </Typography>
              ) : (
                <TableContainer sx={{ maxHeight: 520 }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Data</TableCell>
                        <TableCell>Descrição</TableCell>
                        <TableCell>Origem</TableCell>
                        <TableCell align="right">Valor</TableCell>
                        <TableCell align="right">Saldo acumulado</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {extrato.movimentos.map((m) => {
                        const debito = m.tipo === 'debito';
                        return (
                          <TableRow key={`${m.detalheAId}-${m.tipo}`} hover>
                            <TableCell className="whitespace-nowrap">
                              {fmtDate(m.data)}
                              {m.dataPrevista ? (
                                <Tooltip title="O banco não informou a data de efetivação; exibindo a data de vencimento do pagamento.">
                                  <Typography component="span" variant="caption" color="text.secondary" className="ml-4">
                                    (venc.)
                                  </Typography>
                                </Tooltip>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Chip size="small" color={debito ? 'error' : 'success'} variant="outlined" label={debito ? 'Débito' : 'Crédito'} className="mr-8" />
                              {m.descricao}
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{m.pagador || '-'}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {m.remessaNsa ? `Remessa NSA ${m.remessaNsa}` : 'Remessa não identificada'}
                              </Typography>
                            </TableCell>
                            <TableCell align="right" className="whitespace-nowrap font-semibold" sx={{ color: debito ? 'error.main' : 'success.main' }}>
                              {debito ? '− ' : '+ '}
                              {brl.format(m.valor)}
                            </TableCell>
                            <TableCell align="right" className="whitespace-nowrap">
                              {brl.format(m.saldoAcumulado)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
              <Typography variant="caption" color="text.secondary" className="block mt-12">
                Considera os pagamentos com status Pago ou Pendência paga e os pagamentos quitados pelo desconto. O saldo acumulado soma
                apenas os movimentos do período (não é o saldo da conta bancária).
              </Typography>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
