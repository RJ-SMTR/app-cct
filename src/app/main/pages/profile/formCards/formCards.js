import { Card, Modal, Box, Typography, Button } from "@mui/material"
import _ from '@lodash';
import { useState, useEffect, useRef } from "react";
import { Controller, useForm } from 'react-hook-form';
import { FormControl, Autocomplete, MenuItem } from "@mui/material";
import TextField from '@mui/material/TextField';
import FuseSvgIcon from '@fuse/core/FuseSvgIcon';
import { useContext } from "react";
import { AuthContext } from "src/app/auth/AuthContext";
import { api } from 'app/configs/api/api';
import { showMessage } from 'app/store/fuse/messageSlice';
import { selectUser } from 'app/store/userSlice';
import { yupResolver } from '@hookform/resolvers/yup';
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from 'react-redux';
import { isAdminUser } from 'src/app/auth/utils/accessUtils';
import { format, isValid, parseISO } from 'date-fns';
import { createPersonalInfoSchema } from "./personalInfoValidation";
import { getEmailErrorMessage } from "./personalInfoEmailError";
import { getChangedFields, getPermitCodeErrorMessage } from "./personalInfoChanges";
import { getBankDataDateInfo } from "./bankDataDateInfo";
import { ExtratoBancarioButton } from "src/app/main/components/ExtratoBancario";

const style = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: 400,
  bgcolor: 'background.paper',
  boxShadow: 24,
  p: 4,
};

export function getUserCpf(user) {
  return user?.cpf || user?.cpfCnpj || '-';
}

function normalizeDateValue(dateValue) {
  if (typeof dateValue !== 'string') {
    return '';
  }

  const normalizedDateValue = dateValue.trim();

  if (!normalizedDateValue) {
    return '';
  }

  const lowerCaseDateValue = normalizedDateValue.toLowerCase();

  if (lowerCaseDateValue === 'null' || lowerCaseDateValue === 'undefined') {
    return '';
  }

  return normalizedDateValue;
}

function parseDateValue(dateValue) {
  const normalizedDateValue = normalizeDateValue(dateValue);

  if (!normalizedDateValue) {
    return null;
  }

  const isoDateValue = normalizedDateValue.includes('T')
    ? normalizedDateValue
    : `${normalizedDateValue}T12:00:00`;
  const parsedDateValue = parseISO(isoDateValue);

  return isValid(parsedDateValue) ? parsedDateValue : null;
}

function formatDateTimeLabel(dateTime, dateFormat = 'dd/MM/yyyy HH:mm:ss') {
  const parsedDateTime = parseDateValue(dateTime);

  if (!parsedDateTime) {
    return '-';
  }

  return format(parsedDateTime, dateFormat);
}

export function PersonalInfo({
  user,
  primaryInfoLabel = 'Código de Permissão',
  primaryInfoValue,
  onUserUpdated,
}) {
  const { patchInfo, success } = useContext(AuthContext)
  const dispatch = useDispatch()
  const currentUser = useSelector(selectUser)
  const isPrimaryInfoCpf = String(primaryInfoLabel || '').trim().toLowerCase() === 'cpf'
  // Dados cadastrais: o próprio usuário e os administradores alteram todos (o CPF não é alterável).
  const canEdit = String(currentUser?.id) === String(user?.id) || isAdminUser(currentUser)
  const canEditPermitCode = canEdit && !isPrimaryInfoCpf
  const [isEditable, setIsEditable] = useState(false)
  const [saved, setSaved] = useState(false)
  const [open, setOpen] = useState(false)
  const handleOpen = () => setOpen(true)
  const handleClose = () => setOpen(false)
  const resolvedPrimaryInfoValue = primaryInfoValue ?? user?.permitCode ?? '';
  const personalInfoSchema = createPersonalInfoSchema();
  const defaultFormValues = {
    permitCode: resolvedPrimaryInfoValue,
    email: user.email ?? '',
    fullName: user.fullName ?? '',
    phone: user.phone ?? '',
    bankAccount: '',
    bankCode: '',
    bankAccountDigit: '',
    bankAgency: ''
  };

  // O que está gravado: parte do cadastro recebido e é atualizado a cada salvamento.
  const savedValues = useRef(defaultFormValues);

  const { handleSubmit, control, setError, formState, reset } = useForm({
    defaultValues: defaultFormValues,
    resolver: yupResolver(personalInfoSchema),
  });
  const { isValid, errors } = formState;

  function clear() {
    reset(savedValues.current)
    setIsEditable(false)
    setSaved(false)
    handleOpen()
  }


  function onSubmit({ permitCode, phone, email, fullName }) {
    const values = {
      ...(canEditPermitCode ? { permitCode } : {}),
      fullName,
      phone,
      email,
    };
    const changes = getChangedFields(values, savedValues.current);
    if (Object.keys(changes).length === 0) {
      setIsEditable(false)
      return;
    }
    if ('fullName' in changes && !String(changes.fullName).trim()) {
      setError('fullName', { message: 'Informe o nome' });
      return;
    }
    patchInfo(changes, user.id)
      .then((response) => {
        savedValues.current = { ...savedValues.current, ...changes }
        setIsEditable(false)
        setSaved(true)
        onUserUpdated?.(response)

        if (String(currentUser?.id) === String(user?.id)) {
          success(response, "Seus dados foram salvos!")
          return;
        }

        dispatch(showMessage({ message: "Seus dados foram salvos!" }))

      })
      .catch((_errors) => {
        const normalizedErrors = _errors && typeof _errors === 'object' ? _errors : {};

        if (normalizedErrors.email) {
          setError('email', {
            message: getEmailErrorMessage(normalizedErrors.email)
          });
        }

        if (normalizedErrors.phone) {
          setError('phone', {
            message: 'Telefone inválido'
          });
        }

        if (normalizedErrors.permitCode) {
          setError('permitCode', {
            message: getPermitCodeErrorMessage(normalizedErrors.permitCode)
          });
        }

        if (!normalizedErrors.email && !normalizedErrors.phone && !normalizedErrors.permitCode) {
          dispatch(showMessage({ message: 'Nao foi possivel salvar os dados.' }));
        }
      });

  }

  const renderButton = () => {
    if (!canEdit) {
      return null;
    }

    if (!isEditable) {
      return (
        <button type="button" className='rounded p-3 uppercase text-white bg-[#0DB1E3] h-[27px] min-h-[27px] font-medium px-12' onClick={() => { setIsEditable(true), setSaved(false) }}>
          Editar
        </button>
      );
    } else {
      return (
        <div className='flex'>
          <button type="button" className='flex items-center rounded p-3 uppercase text-white bg-[#707070] hover:bg-[#4a4a4a] mr-2 h-[27px] min-h-[27px]' onClick={() => clear()}>
            <FuseSvgIcon className="text-48 text-white" size={24} color="action">heroicons-outline:x</FuseSvgIcon>
          </button>
          <button type='submit' className='rounded p-3 uppercase text-white bg-[#0DB1E3] h-[27px] min-h-[27px] font-medium px-10' onClick={() => setIsEditable(true)}>
            Salvar
          </button>
        </div>
      );
    }
  }
  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        aria-labelledby="modal-modal-title"
        aria-describedby="modal-modal-description"
      >
        <Box sx={style}>
          <Box className="text-center flex flex-col content-center items-center">
            {saved ? (
              <>
                <Box className="bg-green rounded-[100%]">
                  <FuseSvgIcon className="text-48 text-white " size={48} color="action">heroicons-solid:check</FuseSvgIcon>
                </Box>
                <Typography id="modal-modal-title" variant="h6" component="h2">
                  Seus dados foram salvos!
                </Typography>
              </>
            ) : (
              <>
                <Box className="bg-red rounded-[100%]">
                  <FuseSvgIcon className="text-48 text-white " size={48} color="action">heroicons-outline:x</FuseSvgIcon>
                </Box>
                <Typography id="modal-modal-title" variant="h6" component="h2">
                  Seus dados não foram salvos!
                </Typography>
              </>
            )}
          </Box>
        </Box>
      </Modal>

      <Card className=" w-full md:mx-9 p-24 relative">
        <header className="flex justify-between items-center">
          <h1 className="font-semibold">
            Dados Cadastrais
          </h1>

        </header>
        <form name="Personal"
          noValidate
          className="flex flex-col justify-center w-full mt-32"
          onSubmit={handleSubmit(onSubmit)}>
          <div className='absolute right-24 top-24'>
            {renderButton()}
          </div>
          <Controller
            name="permitCode"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                className="mb-24"
                label={primaryInfoLabel}
                type="string"
                variant="outlined"
                disabled={!isEditable || !canEditPermitCode}
                fullWidth
                error={!!errors.permitCode}
                helperText={errors?.permitCode?.message}
              />
            )}
          />
          <Controller
            name="fullName"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                className="mb-24"
                label="Nome"
                type="string"
                variant="outlined"
                disabled={!isEditable}
                fullWidth
                error={!!errors.fullName}
                helperText={errors?.fullName?.message}
              />
            )}
          />
          <Controller
            name="email"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                className="mb-24"
                label="E-mail"
                type="string"
                variant="outlined"
                disabled={!isEditable}
                fullWidth
                error={!!errors.email}
                helperText={errors?.email?.message}
              />
            )}
          />
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                disabled={!isEditable}
                className="mb-24"
                label="Celular"
                variant="outlined"
                fullWidth
                error={!!errors.phone}
                helperText={errors?.phone?.message}
              />
            )}
          />

        </form>
      </Card>
    </>
  )
}





/** Liga o botão Editar/Salvar (no cabeçalho do card) ao formulário dos dados bancários. */
const BANK_FORM_ID = 'bank-info-form';

export function BankInfo({
  user,
  hideEditButton = false,
  defaultEditable = false,
  submitButtonLabel = 'Salvar',
  useSecondaryButton = false,
  headerExtra = null,
}) {
  const [isEditable, setIsEditable] = useState(defaultEditable)
  const [selectedBankCode, setSelectedBankCode] = useState(user.bankCode ?? '');
  const { patchInfo, success } = useContext(AuthContext)
  const dispatch = useDispatch()
  const currentUser = useSelector(selectUser)
  const [bankOptions, setBankOptions] = useState([]);
  const [previousBank, setPreviousBank] = useState();
  const [saved, setSaved] = useState(false)
  const [userBank, setUserBank] = useState('')

  const { handleSubmit, register, setError, formState, watch, clearErrors, setValue } = useForm({
    defaultValues: {
      bankCode: user.bankCode ?? '',
      bankAgency: user.bankAgency ?? '',
      bankAccount: user.bankAccount ?? '',
      bankAccountDigit: user.bankAccountDigit ?? '',
      bankAccountType: user.bankAccountType ?? 'corrente'
    }
  });
  const { isValid, errors } = formState;

  const bankAccountValue = watch("bankAccount")
  const bankAgencyValue = watch("bankAgency")

  const normalizeBankCode = (bankCode) => {
    const parsedCode = Number(bankCode);

    return Number.isFinite(parsedCode) ? parsedCode : bankCode;
  };

  useEffect(() => {
    const bankCodes = [184, 29, 479, 386, 249]
    fetchBankOptions();
    if (bankCodes.includes(user.bankCode)) {
      setError('bankCode', { message: `Erro: Código do banco ${user.bankCode} não é permitido. Por favor, contacte o suporte!` });
    }
    setSaved(false)
    setSelectedBankCode(user.bankCode ?? '');
  }, [user]);

  const fetchBankOptions = async () => {
    try {
      const response = await api.get('/banks');
      const bankCodes = [184, 29, 479, 386, 249]
      response.data = response.data.sort((a, b) => a.name.localeCompare(b.name));

      const normalizedSelectedBankCode = normalizeBankCode(selectedBankCode);

      setUserBank(
        response.data.find((bank) => normalizeBankCode(bank.code) === normalizedSelectedBankCode) || null
      );

      if (user.previousBankCode) {
        const normalizedPreviousBankCode = normalizeBankCode(user.previousBankCode);
        const matchedPreviousBank = response.data.find(
          (bank) => normalizeBankCode(bank.code) === normalizedPreviousBankCode
        );

        if (matchedPreviousBank) {
          setPreviousBank(`${user.previousBankCode} - ${matchedPreviousBank.name}`);
        } else {
          setPreviousBank(user.previousBankCode);
        }
      } else {
        setPreviousBank(undefined);
      }

      const filteredData = response.data.filter(({ code }) => !bankCodes.includes(code));

      setBankOptions(filteredData);
    } catch (error) {
      console.error('Error fetching bank options:', error);
    }
  };

  const handleAutocompleteChange = (_, newValue) => {
    setValue('bankCode', newValue ? newValue.code : '');
    setSelectedBankCode(newValue ? newValue.code : '');
    setUserBank(newValue || null);
  };

  function onSubmit(info) {
    info.bankAccount = String(info.bankAccount);

    if (info.bankCode === 184 || info.bankCode === 29 || info.bankCode === 479) {
      setError('bankCode', {
        message: 'Você deve alterar seu banco antes de salvar'
      });
    } else {
      patchInfo(info, user.id)
        .then((response) => {
          if (isValid) {
            setIsEditable(hideEditButton ? defaultEditable : false);
            setSaved(true);
            // success() troca o usuário da sessão: só vale quando a pessoa edita o próprio cadastro.
            if (String(currentUser?.id) === String(user?.id)) {
              success(response, "Seus dados foram salvos!");
            } else {
              dispatch(showMessage({ message: "Seus dados foram salvos!" }));
            }
          }
        })
        .catch((_errors) => {
          if (_errors.bankAccountDigit) {
            setError('bankAccountDigit', {
              message: 'O dígito deve ser maior ou igual a 1 caractere',
            });
          }
          if (_errors.bankAgency) {
            setError('bankAgency', {
              message: 'A agência deve ser maior ou igual a 4 dígitos'
            });
          }
          if (_errors.bankAccount) {
            setError('bankAccount', {
              message: 'A conta bancária deve ser menor ou igual a 12 dígitos',
            });
          }
        });
    }
  }

  const renderActionButton = ({ label, onClick, type = 'button' }) => {
    const form = type === 'submit' ? BANK_FORM_ID : undefined;
    if (useSecondaryButton) {
      return (
        <Button
          variant="contained"
          color="secondary"
          type={type}
          form={form}
          onClick={onClick}
          size="small"
        >
          {label}
        </Button>
      );
    }

    return (
      <button
        type={type}
        form={form}
        className='rounded p-3 uppercase text-white bg-[#0DB1E3] h-[27px] min-h-[27px] font-medium px-12'
        onClick={onClick}
      >
        {label}
      </button>
    );
  };

  const renderButton = () => {
    if (hideEditButton) {
      return renderActionButton({
        label: submitButtonLabel,
        type: 'submit',
      });
    }

    if (!isEditable) {
      return renderActionButton({
        label: 'Editar',
        onClick: () => {
          setIsEditable(true);
          setSaved(false);
        },
      });
    } else {
      return (
        <div className='flex'>
          {renderActionButton({
            label: submitButtonLabel,
            type: 'submit',
            onClick: () => setIsEditable(true),
          })}
        </div>
      );
    }
  };

  const bankDataDateInfo = getBankDataDateInfo(user);

  return (
    <>
      <Card className="w-full md:mx-9 p-24 relative mt-24 md:mt-0">
        <header className="flex justify-between items-center">
          <h1 className="font-semibold">Dados Bancários</h1>
          <div className="flex items-center gap-8">
            {renderButton()}
            <ExtratoBancarioButton user={user} />
            {headerExtra}
          </div>
        </header>
        <form id={BANK_FORM_ID} name="Bank" noValidate className="flex flex-col justify-center w-full mt-32" onSubmit={handleSubmit(onSubmit)}>

          <FormControl fullWidth>
            <Autocomplete
              {...register('bankCode')}
              id='bank-code-autocomplete'
              options={bankOptions}
              getOptionLabel={(option) => `${option.code} - ${option.name}`}
              value={userBank}
              isOptionEqualToValue={(option, value) => option.code === value?.code}
              onChange={handleAutocompleteChange}
              disabled={!isEditable}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label='Banco'
                  className="mb-24"
                  id="bank-autocomplete"
                  variant='outlined'
                  error={!!errors.bankCode}
                  helperText={errors?.bankCode?.message}
                />
              )}
            />
          </FormControl>

          <TextField
            {...register("bankAgency", {
              required: "A agência é obrigatória",
              pattern: {
                value: /^[0-9]*$/,
                message: "A agência deve conter apenas números"
              }
            })}
            className="mb-24"
            label="Agência"
            type="text"
            variant="outlined"
            fullWidth
            inputProps={{ maxLength: 4 }}
            error={!!errors.bankAgency}
            helperText={errors?.bankAgency?.message || (bankAgencyValue && !/^[0-9]*$/.test(bankAgencyValue) ? "A agência deve conter apenas números" : "")}
            disabled={!isEditable}
          />

          <Box className="flex justify-between">
            <TextField
              {...register("bankAccount", {
                required: "A conta bancária é obrigatória",
                pattern: {
                  value: /^[0-9]*$/,
                  message: "A conta bancária deve conter apenas números"
                }
              })}
              className="mb-24 w-[68%]"
              label="Conta"
              type="text"
              variant="outlined"
              fullWidth
              inputProps={{ maxLength: 12 }}
              error={!!errors.bankAccount}
              helperText={errors?.bankAccount?.message || (bankAccountValue && !/^[0-9]*$/.test(bankAccountValue) ? "A conta bancária deve conter apenas números" : "")}
              disabled={!isEditable}
            />
            <TextField
              {...register("bankAccountDigit")}
              className="mb-24 w-[30%]"
              label="Dígito"
              type="string"
              variant="outlined"
              fullWidth
              inputProps={{ maxLength: 2 }}
              disabled={!isEditable}
              error={!!errors.bankAccountDigit}
              helperText={errors?.bankAccountDigit?.message}
            />
          </Box>

          {normalizeBankCode(selectedBankCode) === 104 && (
            <TextField
              {...register("bankAccountType")}
              select
              className="mb-24"
              label="Tipo de Conta"
              variant="outlined"
              fullWidth
              defaultValue={user.bankAccountType ?? 'corrente'}
              disabled={!isEditable}
            >
              <MenuItem value="corrente">Conta Corrente</MenuItem>
              <MenuItem value="poupanca">Conta Poupança</MenuItem>
            </TextField>
          )}
        </form>
        {user?.previousBankCode != null && previousBank ? (
          <p>Banco anterior: {previousBank}</p>
        ) : null}
        {bankDataDateInfo ? (
          <p className="text-red">
            {bankDataDateInfo.label}: {formatDateTimeLabel(bankDataDateInfo.date)}
          </p>
        ) : null}
      </Card>
    </>
  );
}
