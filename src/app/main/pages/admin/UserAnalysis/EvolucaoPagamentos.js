import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, CircularProgress, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Chart from 'react-apexcharts';
import { api } from 'app/configs/api/api';
import { resumirEvolucao, rotuloMes } from './evolucaoPagamentosUtils';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const COR_PAGO = '#16a34a';
const COR_A_PAGAR = '#f59e0b';
const COR_PAGO_GRATUIDADE = '#86efac';
const COR_A_PAGAR_GRATUIDADE = '#fde68a';

function Indicador({ rotulo, valor, dica, cor }) {
  return (
    <Box className="flex-1 min-w-160 px-12 py-8">
      <Typography variant="caption" color="text.secondary">
        {rotulo}
      </Typography>
      <Typography variant="h6" className="font-semibold leading-tight" sx={cor ? { color: cor } : undefined}>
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

/** Dashboard individual do favorecido: evolução mês a mês do que já foi pago e do que está a pagar. */
export default function EvolucaoPagamentos({ userId, endpoint = "ordem-pagamento/evolucao-mensal" }) {
  const [meses, setMeses] = useState(12);
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelado = false;
    setCarregando(true);
    setErro(null);
    const token = window.localStorage.getItem('jwt_access_token');
    api
      .get(endpoint, { params: { userId, meses }, headers: { Authorization: `Bearer ${token}` } })
      .then((res) => !cancelado && setDados(res.data))
      .catch(() => {
        if (cancelado) return;
        setDados(null);
        setErro('Não foi possível carregar a evolução de pagamentos.');
      })
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [userId, meses, endpoint]);

  const serie = dados?.serie;
  const resumo = useMemo(() => resumirEvolucao(serie), [serie]);
  const categorias = useMemo(() => (serie || []).map((m) => rotuloMes(m.mes)), [serie]);

  const temGratuidade = resumo.totalGratuidade > 0;
  const opcoes = {
    chart: { type: 'bar', stacked: true, toolbar: { show: false }, fontFamily: 'inherit' },
    colors: temGratuidade ? [COR_PAGO, COR_PAGO_GRATUIDADE, COR_A_PAGAR, COR_A_PAGAR_GRATUIDADE] : [COR_PAGO, COR_A_PAGAR],
    plotOptions: { bar: { columnWidth: '60%', borderRadius: 3 } },
    xaxis: { categories: categorias },
    yaxis: { min: 0, labels: { formatter: (v) => brl.format(v).replace(/ /g, ' ') } },
    dataLabels: { enabled: false },
    tooltip: { shared: true, intersect: false, y: { formatter: (v) => brl.format(v) } },
    legend: { position: 'top', horizontalAlign: 'left' },
    grid: { strokeDashArray: 4 },
  };
  const dif = (a, b) => Math.round((Number(a || 0) - Number(b || 0)) * 100) / 100;
  const lista = serie || [];
  const series = temGratuidade
    ? [
        { name: 'Pago', data: lista.map((m) => dif(m.pago, m.gratuidadePago)) },
        { name: 'Pago (gratuidade)', data: lista.map((m) => Number(m.gratuidadePago || 0)) },
        { name: 'A pagar', data: lista.map((m) => dif(m.aPagar, m.gratuidadeAPagar)) },
        { name: 'A pagar (gratuidade)', data: lista.map((m) => Number(m.gratuidadeAPagar || 0)) },
      ]
    : [
        { name: 'Pago', data: lista.map((m) => m.pago) },
        { name: 'A pagar', data: lista.map((m) => m.aPagar) },
      ];

  const variacao = resumo.variacao;
  const semDados = serie && serie.every((m) => m.ordens === 0);

  return (
    <Paper square elevation={0} className="w-full px-24 pt-16 pb-8" sx={{ bgcolor: 'background.default' }}>
      <Box className="max-w-[95%] mx-auto">
        <Box className="flex flex-wrap items-center justify-between gap-8 mb-8">
          <Box>
            <Typography className="text-lg font-semibold">Evolução de pagamentos</Typography>
            <Typography variant="caption" color="text.secondary">
              Mês a mês, pelo mês da ordem: o que já foi pago e o que está a pagar.
            </Typography>
          </Box>
          <ToggleButtonGroup size="small" exclusive value={meses} onChange={(_, v) => v && setMeses(v)} aria-label="Período do gráfico">
            <ToggleButton value={6}>6 meses</ToggleButton>
            <ToggleButton value={12}>12 meses</ToggleButton>
            <ToggleButton value={24}>24 meses</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {erro ? <Alert severity="error">{erro}</Alert> : null}
        {carregando && !dados ? (
          <Box className="flex justify-center py-48">
            <CircularProgress size={28} />
          </Box>
        ) : null}

        {dados ? (
          <>
            <Box className="flex flex-wrap rounded-8 border mb-8" sx={{ opacity: carregando ? 0.6 : 1 }}>
              <Indicador rotulo="Total pago" valor={brl.format(resumo.totalPago)} cor={COR_PAGO} />
              <Indicador rotulo="A pagar" valor={brl.format(resumo.totalAPagar)} cor={resumo.totalAPagar > 0 ? COR_A_PAGAR : undefined} dica="Ordens ainda não pagas" />
              {temGratuidade ? (
                <Indicador
                  rotulo="Gratuidade"
                  valor={brl.format(resumo.totalGratuidade)}
                  dica={`${brl.format(resumo.gratuidadePago)} pago · ${brl.format(resumo.gratuidadeAPagar)} a pagar`}
                />
              ) : null}
              <Indicador rotulo="Média mensal" valor={brl.format(resumo.media)} dica="Meses com ordem" />
              <Indicador
                rotulo="Melhor mês (pago)"
                valor={resumo.melhorMes ? brl.format(resumo.melhorMes.pago) : '-'}
                dica={resumo.melhorMes ? rotuloMes(resumo.melhorMes.mes) : undefined}
              />
              <Indicador
                rotulo="Variação"
                valor={variacao === null ? '-' : `${variacao > 0 ? '+' : ''}${variacao.toFixed(1).replace('.', ',')}%`}
                dica={variacao === null ? undefined : `${rotuloMes(resumo.mesVariacao)} sobre o mês anterior`}
              />
            </Box>
            {semDados ? (
              <Typography variant="body2" color="text.secondary" className="py-32 text-center">
                Nenhuma ordem de pagamento nos últimos {meses} meses.
              </Typography>
            ) : (
              <Box sx={{ opacity: carregando ? 0.6 : 1 }}>
                <Chart key={`${meses}-${temGratuidade}`} options={opcoes} series={series} type="bar" height={260} />
                {temGratuidade ? (
                  <Typography variant="caption" color="text.secondary" className="block mt-4">
                    Gratuidade: valor das gratuidades (CETT) do favorecido, pago em um agrupamento à parte do pagamento normal. Aparece em
                    tom mais claro e já está somado em &quot;Pago&quot; e &quot;A pagar&quot; acima. A lista &quot;Valores recebidos&quot; desta
                    página não exibe a gratuidade.
                  </Typography>
                ) : null}
              </Box>
            )}
          </>
        ) : null}
      </Box>
    </Paper>
  );
}
