import FusePageSimple from "@fuse/core/FusePageSimple";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import useThemeMediaQuery from "@fuse/hooks/useThemeMediaQuery";
import { styled } from "@mui/material/styles";
import {
  Alert,
  Autocomplete,
  Box,
  Badge,
  Button,
  Card,
  Paper,
  Snackbar,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { MobileDatePicker } from "@mui/x-date-pickers";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { format, isValid, parseISO } from "date-fns";
import ptBR from "date-fns/locale/pt-BR";
import useAgentesDashboard from "./useAgentesDashboard";
import PagamentoIndevidoCard from "./PagamentoIndevidoCard";
import ExtratoGuardadorButton from "./ExtratoGuardadorButton";
import EvolucaoPagamentos from "../admin/UserAnalysis/EvolucaoPagamentos";
import useAgentePagamentoIndevido from "./useAgentePagamentoIndevido";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useParams } from "react-router-dom";
import { api } from "app/configs/api/api";
import { selectUser } from "app/store/userSlice";
import { invalidateAgentsList } from "app/store/adminSlice";
import { showMessage } from "app/store/fuse/messageSlice";
import JwtService from "src/app/auth/services/jwtService";
import { isAdminUser } from "src/app/auth/utils/accessUtils";
import { BankInfo, getUserCpf, PersonalInfo } from "../profile/formCards/formCards";
import { getBankDataDateInfo } from "../profile/formCards/bankDataDateInfo";
import {
  buildMonthlyPaymentRowKey,
  getAgentesDashboard,
  markDuplicateOffsetPayments,
  shouldShowIndevidoColumns,
  withPaidAndOffsetAmounts,
} from "./services/agentesService";
import {
  MIN_AGENTES_SELECTABLE_MONTH_DATE,
  buildMonthDate,
  clampAgentesMonthDate,
  getInitialAgentesMonthDate,
} from "./agentesMonthSelection";

const Root = styled(FusePageSimple)(({ theme }) => ({
  "& .FusePageSimple-header": {
    backgroundColor: theme.palette.background.paper,
    borderBottomWidth: 1,
    borderStyle: "solid",
    borderColor: theme.palette.divider,
    "& > .container": {
      maxWidth: "100%",
    },
  },
}));

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

function SummaryCard({ title, value, icon, loading }) {
  return (
    <Paper className="relative flex flex-col flex-auto p-16 rounded-2xl shadow overflow-hidden min-h-[140px]">
      <Typography className="text-lg font-medium tracking-tight leading-6 truncate">
        {title}
      </Typography>
      <div className="flex flex-row flex-wrap mt-12">
        {loading ? (
          <Skeleton variant="text" width={140} height={42} />
        ) : (
          <Typography className="mt-8 font-medium text-3xl leading-none">
            {value}
          </Typography>
        )}
      </div>
      <div className="absolute bottom-0 ltr:right-0 rtl:left-0 w-96 h-96 -m-24">
        <FuseSvgIcon size={88} className="opacity-20 text-[#004A80]">
          {icon}
        </FuseSvgIcon>
      </div>
    </Paper>
  );
}

function EmptyState({ message, colSpan = 5 }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan}>
        <Typography color="text.secondary">{message}</Typography>
      </TableCell>
    </TableRow>
  );
}

function normalizePaymentStatus(status) {
  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase();

  if (normalizedStatus === "pago") {
    return "Pago";
  }

  if (normalizedStatus === "rejeitado") {
    return "Rejeitado";
  }

  return "";
}

function formatDateLabel(date) {
  const parsedDate = parseDateValue(date);

  if (!parsedDate) {
    return "-";
  }

  return format(parsedDate, "dd/MM/yyyy");
}

function areSameCalendarDay(firstDate, secondDate) {
  const firstDateLabel = normalizeDateValue(firstDate).slice(0, 10);
  const secondDateLabel = normalizeDateValue(secondDate).slice(0, 10);

  return Boolean(firstDateLabel && secondDateLabel && firstDateLabel === secondDateLabel);
}

function normalizeDateValue(dateValue) {
  if (typeof dateValue !== "string") {
    return "";
  }

  const normalizedDateValue = dateValue.trim();

  if (!normalizedDateValue) {
    return "";
  }

  const lowerCaseDateValue = normalizedDateValue.toLowerCase();

  if (lowerCaseDateValue === "null" || lowerCaseDateValue === "undefined") {
    return "";
  }

  return normalizedDateValue;
}

function parseDateValue(dateValue) {
  const normalizedDateValue = normalizeDateValue(dateValue);

  if (!normalizedDateValue) {
    return null;
  }

  const isoDateValue = normalizedDateValue.includes("T")
    ? normalizedDateValue
    : `${normalizedDateValue}T12:00:00`;
  const parsedDateValue = parseISO(isoDateValue);

  return isValid(parsedDateValue) ? parsedDateValue : null;
}

function formatDateTimeLabel(dateTime, dateFormat = "dd/MM/yyyy HH:mm") {
  const parsedDateTime = parseDateValue(dateTime);

  if (!parsedDateTime) {
    return "-";
  }

  return format(parsedDateTime, dateFormat);
}

function getInviteSentAt(user) {
  return user?.inviteAt || "";
}

function mapFollowingToAssociacoes(user) {
  if (!Array.isArray(user?.following)) {
    return [];
  }

  return user.following
    .map((relation) => relation?.relatedUser)
    .filter((relatedUser) => Number(relatedUser?.id) > 0)
    .map((relatedUser) => ({
      value: Number(relatedUser.id),
      label:
        String(relatedUser.fullName || "").trim() ||
        String(relatedUser.cpfCnpj || "").trim() ||
        `Associacao #${relatedUser.id}`,
      cpfCnpj: relatedUser.cpfCnpj ?? null,
    }));
}

function getUserRoleId(user) {
  return Number(user?.role?.id ?? user?.roleId);
}

function isAgentUser(user) {
  return getUserRoleId(user) === 6;
}

const AGENT_PRIVILEGED_EDITOR_EMAILS = new Set([
  "jessicasimas.smtr@gmail.com",
  "felipe.ribeiro@prefeitura.rio",
  'gabriel.guimaraes@prefeitura.rio',
  'matthew.araujo@prefeitura.rio',
  'williamfl2007@gmail.com',
  'bernardo.marcos64@gmail.com'
]);

function canEditAgentByException(currentUser) {
  const currentUserEmail = String(currentUser?.email || "")
    .trim()
    .toLowerCase();

  return (
    [0, 1, 7].includes(getUserRoleId(currentUser)) &&
    AGENT_PRIVILEGED_EDITOR_EMAILS.has(currentUserEmail)
  );
}

const statusBadgeSx = {
  "& .MuiBadge-badge": {
    position: "relative",
    transform: "none",
    padding: "3px",
  },
};

function StatusBadge({ status }) {
  const normalizedStatus = normalizePaymentStatus(status);
  const badgeStatus = normalizedStatus || status || "Rejeitado";
  let badgeColor = "success";

  if (normalizedStatus === "Rejeitado") {
    badgeColor = "error";
  } else if (
    String(badgeStatus || "").trim().toLowerCase() === "aguardando pagamento"
  ) {
    badgeColor = "wait";
  } else if (String(badgeStatus || "").toLowerCase().includes("estorno")) {
    badgeColor = "warning";
  }

  return (
    <Badge
      className="whitespace-nowrap"
      color={badgeColor}
      badgeContent={badgeStatus}
      sx={statusBadgeSx}
    />
  );
}

function getPermissionarioStatus(statusRemessa, paymentStatus) {
  if (statusRemessa === null || statusRemessa === undefined || statusRemessa === "") {
    if (paymentStatus === "Pendência de Pagamento") {
      return paymentStatus;
    }

    return "A pagar";
  }

  switch (Number(statusRemessa)) {
    case 2:
      return "Aguardando Pagamento";
    case 3:
      return "Pago";
    case 4:
      return paymentStatus === "Pendência de Pagamento"
        ? paymentStatus
        : "Pendente";
    case 5:
      return "Pendencia Paga";
    default:
      return "A pagar";
  }
}

function getPermissionarioBadgeColor(statusRemessa, paymentStatus) {
  if (statusRemessa === null || statusRemessa === undefined || statusRemessa === "") {
    if (paymentStatus === "Pendência de Pagamento") {
      return "error";
    }

    return "op";
  }

  switch (Number(statusRemessa)) {
    case 3:
      return "success";
    case 4:
      return "error";
    case 5:
      return "info";
    case 2:
      return "wait";
    case 1:
      return "warning";
    case 0:
      return "warning";
    default:
      return "op";
  }
}

function shouldShowEffectivePaymentDate(statusRemessa) {
  const normalizedStatusRemessa = Number(statusRemessa);

  return normalizedStatusRemessa === 3 || normalizedStatusRemessa === 5;
}

function isPendingPaymentStatus(status) {
  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase();

  return normalizedStatus === "rejeitado" || normalizedStatus === "estorno";
}

function stopStatusBoxPropagation(event) {
  event.stopPropagation();
}

function formatPhotoCount(count) {
  const parsedCount = Number(count);

  return Number.isFinite(parsedCount) ? parsedCount : 0;
}

/*
 * Preserved for future reactivation of the hidden monthly photo-count columns.
function getTotalPhotosCount(validPhotosCount, rejectedPhotosCount) {
  return (
    formatPhotoCount(validPhotosCount) + formatPhotoCount(rejectedPhotosCount)
  );
}
*/

const DUPLICATE_OFFSET_BADGE_COLOR = "#7b1fa2";

/**
 * Data efetiva do pagamento na visão mensal. Dia com abatimento do indevido mostra sempre, como referência, a data da
 * ordem (tentativa de pagamento) em cinza, mesmo que haja data efetiva real; os demais seguem como antes ("-" quando não há data efetiva diferente da tentativa).
 */
function renderEffectivePaymentDate(payment) {
  if (payment.duplicateOffset) {
    return (
      <Typography component="span" variant="body2" color="text.secondary" title="Data da ordem (tentativa de pagamento)">
        {formatDateLabel(payment.dataRemanejada || payment.dataTentativaPagamento || payment.paymentDate)}
      </Typography>
    );
  }

  // Ordem exibida em outro dia (ex.: após feriado) e ainda aguardando retorno do banco: já mostra o dia em que saiu.
  if (payment.dataRemanejada && [1, 2].includes(Number(payment.statusRemessa))) {
    return formatDateLabel(payment.dataRemanejada);
  }

  const effectiveDate =
    shouldShowEffectivePaymentDate(payment.statusRemessa) &&
    payment.dataEfetivaPagamento &&
    // Pendência Paga (5) mantém sempre a data efetiva, mesmo igual à tentativa
    (Number(payment.statusRemessa) === 5 ||
      !areSameCalendarDay(payment.dataTentativaPagamento, payment.dataEfetivaPagamento))
      ?formatDateLabel(payment.dataEfetivaPagamento)
      : null;

  return effectiveDate || "-";
}

function renderOffsetAmount(payment) {
  if (!(payment.offsetAmount > 0)) {
    return "-";
  }

  return (
    <Typography component="span" variant="body2" sx={{ color: DUPLICATE_OFFSET_BADGE_COLOR, whiteSpace: "nowrap" }}>
      - {formatCurrency(payment.offsetAmount)}
    </Typography>
  );
}

function renderPaidAmount(payment) {
  if (payment.paidAmount === null || payment.paidAmount === undefined) {
    return "-";
  }

  return (
    <>
      <Typography component="span" variant="body2" sx={{ whiteSpace: "nowrap" }}>
        {formatCurrency(payment.paidAmount)}
      </Typography>
      {payment.awaitingBank ? (
        <Typography variant="caption" display="block" color="text.secondary">
          aguardando banco
        </Typography>
      ) : null}
    </>
  );
}

function ValidPhotosStatusBadge({ status, paymentStatus, duplicateOffset }) {
  if (duplicateOffset) {
    return (
      <Badge
        className="whitespace-nowrap"
        badgeContent={duplicateOffset.status}
        sx={{
          ...statusBadgeSx,
          "& .MuiBadge-badge": {
            ...statusBadgeSx["& .MuiBadge-badge"],
            backgroundColor: DUPLICATE_OFFSET_BADGE_COLOR,
            color: "#fff",
          },
        }}
      />
    );
  }

  return (
    <Badge
      className="whitespace-nowrap"
      color={getPermissionarioBadgeColor(status, paymentStatus)}
      badgeContent={getPermissionarioStatus(status, paymentStatus)}
      sx={statusBadgeSx}
    />
  );
}

function PendingReasonBadge({ status, pendingReason, duplicateOffset }) {
  if (duplicateOffset) {
    return (
      <Typography variant="caption" color="text.secondary">
        {duplicateOffset.reason}
      </Typography>
    );
  }

  if (Number(status) !== 4) {
    return null;
  }

  return (
    <Tooltip
      title={pendingReason || ""}
      arrow
      enterTouchDelay={10}
      leaveTouchDelay={10000}
    >
      <Badge
        className="whitespace-nowrap"
        color="error"
        badgeContent={
          <span className="inline-flex items-center gap-4 underline">
            Erro <InfoOutlinedIcon fontSize="small" />
          </span>
        }
        sx={statusBadgeSx}
      />
    </Tooltip>
  );
}

function AgentBankInfo({ user, headerExtra = null }) {
  const [bankCode, setBankCode] = useState();
  const [previousBank, setPreviousBank] = useState();
  const [bankRm, setBankRm] = useState(false);

  useEffect(() => {
    const bankCodes = [184, 29, 479, 386, 249];

    if (!user) {
      return;
    }

    if (user.aux_bank != null) {
      setBankCode(`${user.bankCode} - ${user.aux_bank.name}`);
    } else {
      setBankCode(user.bankCode);
    }

    async function fetchBanks() {
      try {
        const response = await api.get("/banks");
        const bankList = response.data;

        if (user.previousBankCode) {
          const matchedPreviousBank = bankList?.find(
            (bank) => bank.code === user.previousBankCode
          );

          if (matchedPreviousBank) {
            setPreviousBank(
              `${user.previousBankCode} - ${matchedPreviousBank.name}`
            );
          } else {
            setPreviousBank(user.previousBankCode);
          }
        } else {
          setPreviousBank(undefined);
        }

        setBankRm(bankCodes.includes(user.bankCode));
      } catch (requestError) {
        console.error("Erro ao buscar bancos:", requestError);
      }
    }

    fetchBanks();
  }, [user]);

  const bankDataDateInfo = getBankDataDateInfo(user);

  return (
    <Card className=" w-full md:mx-9 p-24 relative mt-24 md:mt-0">
      <header className="flex justify-between items-center">
        <h1 className="font-semibold">Dados Bancários</h1>
        {headerExtra}
      </header>
      <form
        name="Bank"
        noValidate
        className="flex flex-col justify-center w-full mt-32"
      >
        <TextField
          value={bankCode ?? user.bankCode ?? ""}
          disabled
          label="Banco"
          className=""
          id="bank-autocomplete"
          variant="outlined"
        />
        {bankRm ? (
          <span className="my-10 text-red-600">
            Erro: Código do banco {user.bankCode} não é permitido. Por favor,
            contacte o suporte!
          </span>
        ) : null}

        <TextField
          value={user.bankAgency ?? ""}
          disabled
          className="my-24"
          label="Agência"
          type="string"
          variant="outlined"
          fullWidth
        />
        <Box className="flex justify-between">
          <TextField
            value={user.bankAccount ?? ""}
            disabled
            className="mb-24 w-[68%]"
            label="Conta"
            type="string"
            variant="outlined"
            fullWidth
          />

          <TextField
            value={user.bankAccountDigit ?? ""}
            disabled
            className="mb-24 w-[30%]"
            label="Dígito"
            type="string"
            variant="outlined"
            fullWidth
          />
        </Box>
        {Number(user.bankCode) === 104 && (
          <TextField
            value={user.bankAccountType === "poupanca" ? "Conta Poupança" : "Conta Corrente"}
            disabled
            className="mb-24"
            label="Tipo de Conta"
            variant="outlined"
            fullWidth
          />
        )}
      </form>
      {user?.previousBankCode != null && previousBank ? (
        <p>Banco anterior: {previousBank}</p>
      ) : null}
      {bankDataDateInfo ? (
        <p className="text-red">
          {bankDataDateInfo.label}:{" "}
          {formatDateTimeLabel(bankDataDateInfo.date, "dd/MM/yyyy HH:mm:ss")}
        </p>
      ) : null}
    </Card>
  );
}

const DashboardDrilldownCard = memo(function DashboardDrilldownCard({
  agentId,
  selectedMonth,
  selectedMonthDate,
  associacoes,
  selectedAssociacao,
  onAssociacaoChange,
  monthlyPayments: rawMonthlyPayments,
  pagamentoIndevido,
  monthlyLoading,
  onMonthChange,
}) {
  const dispatch = useDispatch();
  const monthlyPayments = useMemo(
    () =>
      withPaidAndOffsetAmounts(
        markDuplicateOffsetPayments(rawMonthlyPayments, pagamentoIndevido),
        pagamentoIndevido
      ),
    [rawMonthlyPayments, pagamentoIndevido]
  );
  const [selectedPaymentDate, setSelectedPaymentDate] = useState("");
  const [selectedWorkDate, setSelectedWorkDate] = useState("");
  const [selectedPaymentWeek, setSelectedPaymentWeek] = useState(null);
  const [selectedWorkDayPhotos, setSelectedWorkDayPhotos] = useState(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [drilldownError, setDrilldownError] = useState("");

  useEffect(() => {
    setSelectedPaymentDate("");
    setSelectedWorkDate("");
    setSelectedPaymentWeek(null);
    setSelectedWorkDayPhotos(null);
    setDrilldownLoading(false);
    setDrilldownError("");
  }, [selectedMonth]);

  const handleDrilldownError = useCallback(
    (message) => {
      setDrilldownError(message);
      dispatch(
        showMessage({
          message,
        })
      );
    },
    [dispatch]
  );

  const loadWeeklyView = useCallback(
    async (paymentDate) => {
      setDrilldownLoading(true);
      setDrilldownError("");

      try {
        const response = await getAgentesDashboard(
          agentId,
          selectedMonth,
          paymentDate,
          undefined
        );

        setSelectedPaymentDate(paymentDate);
        setSelectedWorkDate("");
        setSelectedPaymentWeek(response.selectedPaymentWeek || null);
        setSelectedWorkDayPhotos(null);
      } catch (requestError) {
        handleDrilldownError(
          "Não foi possível carregar a visão semanal deste pagamento."
        );
      } finally {
        setDrilldownLoading(false);
      }
    },
    [agentId, handleDrilldownError, selectedMonth]
  );

  const loadDailyView = useCallback(
    async (paymentDate, workDate) => {
      setDrilldownLoading(true);
      setDrilldownError("");

      try {
        const response = await getAgentesDashboard(
          agentId,
          selectedMonth,
          paymentDate,
          workDate
        );

        setSelectedPaymentDate(paymentDate);
        setSelectedWorkDate(workDate);
        setSelectedPaymentWeek(response.selectedPaymentWeek || null);
        setSelectedWorkDayPhotos(response.selectedWorkDayPhotos || null);
      } catch (requestError) {
        handleDrilldownError(
          "Não foi possível carregar as fotos do dia selecionado."
        );
      } finally {
        setDrilldownLoading(false);
      }
    },
    [agentId, handleDrilldownError, selectedMonth]
  );

  const handleSelectMonthlyPayment = useCallback(
    (paymentDate) => {
      loadWeeklyView(paymentDate);
    },
    [loadWeeklyView]
  );

  const handleSelectWeeklyDay = useCallback(
    (workDate) => {
      if (!selectedPaymentDate) {
        return;
      }

      loadDailyView(selectedPaymentDate, workDate);
    },
    [loadDailyView, selectedPaymentDate]
  );

  const handleBackToMonthly = useCallback(() => {
    setSelectedPaymentDate("");
    setSelectedWorkDate("");
    setSelectedPaymentWeek(null);
    setSelectedWorkDayPhotos(null);
    setDrilldownLoading(false);
    setDrilldownError("");
  }, []);

  const handleBackToWeekly = useCallback(() => {
    setSelectedWorkDate("");
    setSelectedWorkDayPhotos(null);
    setDrilldownLoading(false);
    setDrilldownError("");
  }, []);

  const handleBack = useCallback(() => {
    if (selectedWorkDate) {
      handleBackToWeekly();
      return;
    }

    handleBackToMonthly();
  }, [handleBackToMonthly, handleBackToWeekly, selectedWorkDate]);

  const showIndevidoColumns = shouldShowIndevidoColumns(pagamentoIndevido);
  const monthlyColSpan = showIndevidoColumns ? 7 : 5;

  let monthlyPaymentsRows = (
    <EmptyState
      message="Não há pagamentos para o mês selecionado."
      colSpan={monthlyColSpan}
    />
  );

  if (monthlyLoading) {
    monthlyPaymentsRows = [...Array(4)].map((_, index) => (
      <TableRow key={`loading-payment-cycle-${index}`}>
        <TableCell colSpan={monthlyColSpan}>
          <Skeleton variant="text" height={28} />
        </TableCell>
      </TableRow>
    ));
  } else if (monthlyPayments?.length) {
    monthlyPaymentsRows = monthlyPayments.map((payment, index) => {
      const isSelected = selectedPaymentDate === payment.paymentDate;

      return (
        <TableRow
          key={buildMonthlyPaymentRowKey(payment, index)}
          hover
          selected={isSelected}
        // onClick={() => handleSelectMonthlyPayment(payment.paymentDate)}
        >
          <TableCell>{formatDateLabel(payment.paymentDate)}</TableCell>
          {/* <TableCell>{getTotalPhotosCount(payment.validPhotosCount, payment.rejectedPhotosCount)}</TableCell> */}
          {/* <TableCell>{payment.validPhotosCount}</TableCell> */}
          <TableCell>{formatCurrency(payment.totalPaymentValue)}</TableCell>
          {showIndevidoColumns ? <TableCell>{renderOffsetAmount(payment)}</TableCell> : null}
          {showIndevidoColumns ? <TableCell>{renderPaidAmount(payment)}</TableCell> : null}
          <TableCell>{renderEffectivePaymentDate(payment)}</TableCell>

          <TableCell
            align="center"
            sx={{ verticalAlign: "middle" }}
          >
            {payment.dadosBancariosFaltando && payment.paymentStatus === "Pendência de Pagamento" ? (
              <Tooltip title="Motivo não informado pelo banco: dados bancários do permissionário não cadastrados" arrow>
                <span>
                  <ValidPhotosStatusBadge
                    status={payment.statusRemessa}
                    paymentStatus={payment.paymentStatus}
                  />
                </span>
              </Tooltip>
            ) : (
              <ValidPhotosStatusBadge
                status={payment.statusRemessa}
                paymentStatus={payment.paymentStatus}
                duplicateOffset={payment.duplicateOffset}
              />
            )}
          </TableCell>
          <TableCell align="center" sx={{ verticalAlign: "middle" }}>
            <PendingReasonBadge
              status={payment.statusRemessa}
              duplicateOffset={payment.duplicateOffset}
              pendingReason={payment.descricaoMotivoStatusRemessa || payment.pendingReason}
            />
          </TableCell>
        </TableRow>
      );
    });
  }

  let weeklyDayRows = (
    <EmptyState
      message="Nenhum dia encontrado para este pagamento."
      colSpan={2}
    />
  );

  if (drilldownLoading) {
    weeklyDayRows = [...Array(4)].map((_, index) => (
      <TableRow key={`loading-week-day-${index}`}>
        <TableCell colSpan={2}>
          <Skeleton variant="text" height={28} />
        </TableCell>
      </TableRow>
    ));
  } else if (selectedPaymentWeek?.days?.length) {
    weeklyDayRows = selectedPaymentWeek.days.map((day) => {
      const isSelected = selectedWorkDate === day.date;

      return (
        <TableRow
          key={`${day.date}-${day.periodLabel}`}
          hover
          selected={isSelected}
          onClick={() => handleSelectWeeklyDay(day.date)}
          className="cursor-pointer"
        >
          <TableCell>{formatDateLabel(day.date)}</TableCell>
          {/* <TableCell>{day.validPhotosCount}</TableCell> */}
          <TableCell>{formatCurrency(day.totalPaymentValue)}</TableCell>
        </TableRow>
      );
    });
  }

  let selectedWorkDayPhotoRows = (
    <EmptyState
      message="Nenhuma foto encontrada para o dia selecionado."
      colSpan={3}
    />
  );

  if (drilldownLoading) {
    selectedWorkDayPhotoRows = [...Array(4)].map((_, index) => (
      <TableRow key={`loading-photo-row-${index}`}>
        <TableCell colSpan={3}>
          <Skeleton variant="text" height={28} />
        </TableCell>
      </TableRow>
    ));
  } else if (selectedWorkDayPhotos?.photos?.length) {
    selectedWorkDayPhotoRows = selectedWorkDayPhotos.photos.map(
      (photo, index) => (
        <TableRow
          key={photo.id || `${photo.description}-${photo.capturedAt}-${index}`}
        >
          <TableCell>{formatDateTimeLabel(photo.capturedAt)}</TableCell>
          <TableCell>{formatCurrency(photo.amount)}</TableCell>
          <TableCell align="center">
            {normalizePaymentStatus(photo.status) === "Pago" ? "-" : photo.status}
          </TableCell>
          {/* <TableCell>{photo.rejectionReason || "-"}</TableCell> */}
        </TableRow>
      )
    );
  }

  let drilldownTitle = "Visão mensal";
  let drilldownSubtitle =
    "Selecione um mês para ver os pagamentos diários consolidados.";
  let tableContent = (
    <Table className="w-full">
      <TableHead>
        <TableRow>
          <TableCell>Data Tentativa Pagamento</TableCell>
          {/* <TableCell>Total fotos</TableCell> */}
          {/* <TableCell>Fotos Válidas</TableCell> */}
          <TableCell>Valor Fotos Válidas</TableCell>
          {showIndevidoColumns ? <TableCell>Abatimento Indevido</TableCell> : null}
          {showIndevidoColumns ? <TableCell>Valor Pago</TableCell> : null}
          <TableCell>Data Efetiva Pagamento</TableCell>
          <TableCell align="center">Status Fotos Válidas</TableCell>
          <TableCell align="center">Motivo</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>{monthlyPaymentsRows}</TableBody>
    </Table>
  );

  if (selectedPaymentDate) {
    if (selectedWorkDate) {
      drilldownTitle = "Fotos do dia";
      drilldownSubtitle = `Detalhamento de ${formatDateLabel(selectedWorkDate)} (${selectedWorkDayPhotos?.periodLabel || "-"
        }).`;
      tableContent = (
        <>
          <TableHead>
            <TableRow>
              <TableCell>Capturada em</TableCell>
              <TableCell>Valor</TableCell>
              <TableCell align="center">Status </TableCell>
              {/* <TableCell>Motivo da rejeição</TableCell> */}
            </TableRow>
          </TableHead>
          <TableBody>{selectedWorkDayPhotoRows}</TableBody>
        </>
      );
    } else {
      drilldownTitle = "Visão semanal";
      drilldownSubtitle = `Pagamento de ${formatDateLabel(selectedPaymentDate)} (${selectedPaymentWeek?.paymentDayType || "-"
        }).`;
      tableContent = (
        <>
          <TableHead>
            <TableRow>
              <TableCell>Data Pagamento</TableCell>
              {/* <TableCell>Fotos Válidas</TableCell> */}
              <TableCell>Valor Fotos Válidas</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>{weeklyDayRows}</TableBody>
        </>
      );
    }
  }

  return (
    <Paper className="xl:col-span-2 flex flex-col flex-auto p-16 rounded-2xl shadow overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-16">
        <div>
          <Typography className="text-lg font-medium tracking-tight leading-6 truncate">
            {drilldownTitle}
          </Typography>
          <Typography color="text.secondary">{drilldownSubtitle}</Typography>
        </div>

        <div className="flex flex-col md:flex-row gap-12 md:items-center">
          <Autocomplete
            id="agente-associacao"
            options={associacoes}
            value={selectedAssociacao}
            onChange={(_, newValue) => onAssociacaoChange(newValue)}
            isOptionEqualToValue={(option, value) => option.value === value?.value}
            getOptionLabel={(option) => option?.label || ""}
            className="min-w-[240px]"
            renderInput={(params) => (
              <TextField
                {...params}
                label="Selecionar Associação"
                placeholder="Associação do dia"
              />
            )}
          />

          {!selectedPaymentDate ? (
            <LocalizationProvider
              dateAdapter={AdapterDateFns}
              adapterLocale={ptBR}
            >
              <MobileDatePicker
                label="Selecionar Mês"
                openTo="month"
                closeOnSelect
                views={["year", "month"]}
                value={selectedMonthDate}
                onChange={onMonthChange}
                minDate={MIN_AGENTES_SELECTABLE_MONTH_DATE}
              />
            </LocalizationProvider>
          ) : (
            <div className="flex flex-wrap gap-8">
              <Button
                onClick={handleBack}
                variant="outlined"
                sx={{
                  color: "common.black",
                  borderColor: "common.black",
                  backgroundColor: "transparent",
                  "&:hover": {
                    borderColor: "common.black",
                    backgroundColor: "transparent",
                  },
                }}
              >
                Voltar
              </Button>
            </div>
          )}
        </div>
      </div>

      {drilldownError ? (
        <Alert severity="error" className="mt-16">
          {drilldownError}
        </Alert>
      ) : null}

      <TableContainer
        sx={{ maxHeight: 440, overflowX: "auto" }}
        className="mt-24"
      >
        <Table stickyHeader sx={{ minWidth: selectedPaymentDate ? 560 : 1080 }}>
          {tableContent}
        </Table>
      </TableContainer>

      {selectedPaymentDate && !selectedWorkDate ? (
        <Typography className="font-medium text-base mt-16 self-end">
          Total do pagamento:{" "}
          {formatCurrency(selectedPaymentWeek?.totalPaymentValue)}
        </Typography>
      ) : null}
    </Paper>
  );
});

function AgentesApp() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const { id } = useParams();
  const isMobile = useThemeMediaQuery((theme) => theme.breakpoints.down("lg"));
  const [selectedMonthDate, setSelectedMonthDate] = useState(
    clampAgentesMonthDate(buildMonthDate())
  );
  const [agentDetails, setAgentDetails] = useState(null);
  const [selectedAssociacao, setSelectedAssociacao] = useState(null);
  const [inviteFeedbackStatus, setInviteFeedbackStatus] = useState(null);
  const selectedMonth = useMemo(
    () => format(selectedMonthDate, "yyyy-MM"),
    [selectedMonthDate]
  );
  const isOwnDashboard = String(user?.id) === String(id);
  const canAccessSelectedAgent = isAdminUser(user) || isOwnDashboard;
  const handleDashboardError = useCallback(
    (message) => dispatch(showMessage({ message })),
    [dispatch]
  );
  const { dashboard, loading, error, reload: loadDashboard } = useAgentesDashboard({
    id,
    month: selectedMonth,
    enabled: canAccessSelectedAgent,
    onError: handleDashboardError,
  });
  const pagamentoIndevido = useAgentePagamentoIndevido({
    agentId: id,
    enabled: canAccessSelectedAgent,
  });
  const canEditAgentByEmailException = canEditAgentByException(user);
  const canEditSelectedAgentFields =
    canEditAgentByEmailException &&
    !isOwnDashboard &&
    (agentDetails ? isAgentUser(agentDetails) : true);
  const dashboardOwnerName =
    agentDetails?.fullName ||
    (isOwnDashboard ? user.fullName : null) ||
    "Guardador";
  const agentCpf = getUserCpf(agentDetails);
  const inviteSentAt = getInviteSentAt(agentDetails);
  const isResendInviteLoading = inviteFeedbackStatus === "sending";
  const associacaoOptions = useMemo(() => {
    const followingAssociacoes = mapFollowingToAssociacoes(agentDetails);

    if (followingAssociacoes.length > 0) {
      return followingAssociacoes;
    }

    if (Array.isArray(agentDetails?.associacoes) && agentDetails.associacoes.length > 0) {
      return agentDetails.associacoes;
    }

    if (Array.isArray(dashboard?.associacoes) && dashboard.associacoes.length > 0) {
      return dashboard.associacoes;
    }

    return [];
  }, [agentDetails?.associacoes, dashboard?.associacoes]);

  useEffect(() => {
    if (associacaoOptions.length === 0) {
      setSelectedAssociacao(null);
      return;
    }

    setSelectedAssociacao((currentValue) => {
      if (
        currentValue &&
        associacaoOptions.some((associacao) => associacao.value === currentValue.value)
      ) {
        return currentValue;
      }

      return associacaoOptions[0];
    });
  }, [associacaoOptions]);

  const handleCloseInviteFeedback = useCallback((event, reason) => {
    if (reason === "clickaway") {
      return;
    }

    if (inviteFeedbackStatus === "sending") {
      return;
    }

    setInviteFeedbackStatus(null);
  }, [inviteFeedbackStatus]);

  const loadAgentDetails = useCallback(async () => {
    if (isOwnDashboard) {
      setAgentDetails(user);
    }

    const token = window.localStorage.getItem("jwt_access_token");

    if (!JwtService.isAuthTokenValid(token)) {
      return;
    }

    try {
      const response = await api.get(`/users/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setAgentDetails(response.data);
    } catch (requestError) {
      dispatch(
        showMessage({
          message: "Não foi possível carregar os dados do guardador.",
        })
      );
    }
  }, [dispatch, id, isOwnDashboard, user]);

  // PersonalInfo edits fullName/email/phone/permitCode, all shown in the AgentesHome list.
  const handlePersonalInfoUpdated = useCallback(
    (updatedUser) => {
      setAgentDetails(updatedUser);
      dispatch(invalidateAgentsList());
    },
    [dispatch]
  );

  const handleResendInvite = useCallback(async () => {
    const token = window.localStorage.getItem("jwt_access_token");
    const data = {
      id,
    };

    if (!JwtService.isAuthTokenValid(token)) {
      return;
    }

    try {
      setInviteFeedbackStatus("sending");

      await api.post("/auth/email/resend", data, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await loadAgentDetails();
      dispatch(invalidateAgentsList());
      setInviteFeedbackStatus("success");
    } catch (requestError) {
      setInviteFeedbackStatus(null);
      const errorMessage = requestError?.response?.data?.error || "";

      if (errorMessage.includes("mailStatus")) {
        dispatch(
          showMessage({
            message:
              "Usuário não está na fila de envio, não foi possível fazer o reenvio.",
          })
        );
        return;
      }

      if (errorMessage.includes("quota")) {
        dispatch(
          showMessage({
            message:
              "Número máximo de envios diário atingido, não foi possível fazer o reenvio.",
          })
        );
        return;
      }

      dispatch(
        showMessage({
          message: "Erro desconhecido, não foi possível fazer o reenvio.",
        })
      );
    }
  }, [dispatch, id, loadAgentDetails]);

  useEffect(() => {
    if (!canAccessSelectedAgent) {
      return;
    }

    loadAgentDetails();
  }, [canAccessSelectedAgent, loadAgentDetails]);

  const handleSelectedMonth = (newValue) => {
    if (!newValue) {
      return;
    }

    setSelectedMonthDate(clampAgentesMonthDate(newValue));
  };

  /*
   * Preserved for future reactivation of the hidden rejection-reasons dashboard block.
  let rejectionReasonRows = (
    <EmptyState
      message="Não há rejeições no período selecionado."
      colSpan={2}
    />
  );

  if (loading) {
    rejectionReasonRows = [...Array(4)].map((_, index) => (
      <TableRow key={`loading-reason-${index}`}>
        <TableCell colSpan={2}>
          <Skeleton variant="text" height={28} />
        </TableCell>
      </TableRow>
    ));
  } else if (dashboard?.rejectionReasons?.length) {
    rejectionReasonRows = dashboard.rejectionReasons.map((reason) => (
      <TableRow key={reason.reason}>
        <TableCell>{reason.reason}</TableCell>
        <TableCell>{reason.count}</TableCell>
      </TableRow>
    ));
  }
  */

  if (!canAccessSelectedAgent) {
    return <Navigate to={`/agentes/${user?.id}`} replace />;
  }

  // Fica no cabeçalho de "Dados Bancários", como o extrato do permissionário.
  const extratoGuardador = <ExtratoGuardadorButton userId={id} nome={dashboardOwnerName} />;

  return (
    <Root
      header={
        <div className="flex flex-col">
          <EvolucaoPagamentos userId={id} endpoint="agentes/evolucao-mensal" />
          <div className="flex flex-col justify-center max-w-[95%] w-full mx-auto px-32 pt-40 pb-32 lg:min-h-[120px]">
            <div className="flex flex-col gap-12 my-16 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col items-start">
                <Typography className="text-lg font-bold leading-none">
                  {dashboardOwnerName}
                </Typography>
                <Typography color="text.secondary">
                  Código de identificação:{agentDetails?.permitCode ?? "-"}
                </Typography>
              </div>

              {isAdminUser(user) ? (
                <div className="flex flex-col mt-16 md:mt-0 md:items-end">
                  <button
                    type="button"
                    onClick={handleResendInvite}
                    disabled={isResendInviteLoading}
                    className={`rounded p-3 uppercase text-white h-[27px] min-h-[27px] font-medium px-12 mb-12 ${isResendInviteLoading
                        ? "bg-[#7FCFE7] cursor-not-allowed"
                        : "bg-[#0DB1E3]"
                      }`}
                  >
                    Reenviar e-mail de cadastro
                  </button>
                  <Typography className="text-sm font-medium">
                    Convite enviado em
                  </Typography>
                  <Typography color="text.secondary">
                    {formatDateTimeLabel(inviteSentAt)}
                  </Typography>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      }
      content={
        <div className="flex flex-col max-w-[95%] w-full mx-auto my-32 gap-24">
          <div className="flex">
            <Link className="p-8 underline mb-4" to="/agentes">
              ←Voltar
            </Link>
          </div>

          {agentDetails ? (
            <div className="flex flex-col md:flex-row">
              <PersonalInfo
                user={agentDetails}
                primaryInfoLabel="CPF"
                primaryInfoValue={agentCpf}
                onUserUpdated={handlePersonalInfoUpdated}
                allowAgentFieldEdit={canEditSelectedAgentFields}
              />
              {isOwnDashboard || canEditSelectedAgentFields ? (
                <BankInfo user={agentDetails} headerExtra={extratoGuardador} />
              ) : (
                <AgentBankInfo user={agentDetails} headerExtra={extratoGuardador} />
              )}
            </div>
          ) : null}

          <Box className="">
            {/* <SummaryCard
              title="Fotos válidas"
              value={dashboard?.validPhotosCount ?? 0}
              icon="heroicons-outline:badge-check"
              loading={loading}
            /> */}
            {/* <SummaryCard
              title="Fotos rejeitadas"
              value={dashboard?.rejectedPhotosCount ?? 0}
              icon="heroicons-outline:x-circle"
              loading={loading}
            /> */}
            <SummaryCard
              title="Valor consolidado"
              value={formatCurrency(dashboard?.consolidatedPaymentValue)}
              icon="heroicons-outline:currency-dollar"
              loading={loading}
            />
          </Box>

          <Snackbar
            open={Boolean(inviteFeedbackStatus)}
            onClose={handleCloseInviteFeedback}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            autoHideDuration={isResendInviteLoading ? null : 3000}
            sx={{ mr: 1, mb: 1 }}
          >
            <Alert
              onClose={!isResendInviteLoading ? handleCloseInviteFeedback : undefined}
              severity={isResendInviteLoading ? "info" : "success"}
              variant="filled"
              sx={{ width: "100%", minWidth: 280, alignItems: "center" }}
            >
              <Typography className="font-medium">
                {isResendInviteLoading ? "Enviando email" : "Email enviado"}
              </Typography>
              <Typography className="mt-4" variant="body2">
                {isResendInviteLoading
                  ? "Aguarde enquanto o email está sendo enviado."
                  : "O email cadastral foi enviado com sucesso."}
              </Typography>
            </Alert>
          </Snackbar>

          {error ? (
            <Paper className="p-16 rounded-2xl shadow">
              <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={loadDashboard}>
                    Tentar novamente
                  </Button>
                }
              >
                {error}
              </Alert>
            </Paper>
          ) : null}

          <Box className="gap-24">
            <DashboardDrilldownCard
              agentId={id}
              selectedMonth={selectedMonth}
              selectedMonthDate={selectedMonthDate}
              associacoes={associacaoOptions}
              selectedAssociacao={selectedAssociacao}
              onAssociacaoChange={setSelectedAssociacao}
              monthlyPayments={dashboard?.monthlyPayments || []}
              pagamentoIndevido={pagamentoIndevido}
              monthlyLoading={loading}
              onMonthChange={handleSelectedMonth}
            />

            <PagamentoIndevidoCard indevido={pagamentoIndevido} selectedMonth={selectedMonth} />

            {/* <Paper className="flex flex-col flex-auto p-16 rounded-2xl shadow overflow-hidden">
              <Typography className="text-lg font-medium tracking-tight leading-6 truncate">
                Motivos de rejeição
              </Typography>
              <Typography color="text.secondary">
                Consolidação dos principais motivos no mês selecionado.
              </Typography>

              <TableContainer
                sx={{ maxHeight: 440, overflowX: "auto" }}
                className="mt-24"
              >
                <Table stickyHeader sx={{ minWidth: 420 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Motivo</TableCell>
                      <TableCell>Quantidade</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>{rejectionReasonRows}</TableBody>
                </Table>
              </TableContainer>
            </Paper> */}
          </Box>
        </div>
      }
      scroll={isMobile ? "normal" : "page"}
    />
  );
}

export default AgentesApp;
