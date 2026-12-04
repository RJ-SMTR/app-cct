import { Card, Modal, Box, Typography } from "@mui/material"
import _ from '@lodash';
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import FuseSvgIcon from '@fuse/core/FuseSvgIcon';
import { useContext } from "react";
import { AuthContext } from "src/app/auth/AuthContext";
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { api } from "app/configs/api/api";
import JwtService from "src/app/auth/services/jwtService";
import { format, isValid, parseISO } from "date-fns";
import { useSelector } from "react-redux";
import { selectUser } from "app/store/userSlice";
import { getBankDataDateInfo } from "../../../profile/formCards/bankDataDateInfo";
import { getChangedFields, getPermitCodeErrorMessage } from "../../../profile/formCards/personalInfoChanges";
import { isAdminUser } from "src/app/auth/utils/accessUtils";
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


export function PersonalInfo({ user }) {
    const loggedUser = useSelector(selectUser);
    // Dados cadastrais de terceiros: qualquer administrador altera todos.
    const canEdit = isAdminUser(loggedUser);
    const [isEditable, setIsEditable] = useState(false)
    const [saved, setSaved] = useState(false)
    const [open, setOpen] = useState(false);
    const handleOpen = () => setOpen(true);
    const handleClose = () => setOpen(false);


    const defaultValues = {
        permitCode: user.permitCode ?? '',
        fullName: user.fullName ?? '',
        email: user.email ?? '',
        phone: user.phone ?? '',
    };
    // O que está gravado: parte do cadastro recebido e é atualizado a cada salvamento.
    const savedValues = useRef(defaultValues);
    const { handleSubmit, control, formState, setError, clearErrors, reset } = useForm({ defaultValues });
    const { isValid, errors } = formState;
    const [permitCodeHistory, setPermitCodeHistory] = useState([]);

    function loadPermitCodeHistory() {
        const token = window.localStorage.getItem('jwt_access_token');
        api.get(`users/${user.id}/permit-code-history`, { headers: { "Authorization": `Bearer ${token}` } })
            .then((response) => setPermitCodeHistory(Array.isArray(response.data) ? response.data : []))
            .catch(() => setPermitCodeHistory([]));
    }

    useEffect(() => { loadPermitCodeHistory(); }, [user.id]);
    
    function onSubmit(formData) {
        const changes = getChangedFields(formData, savedValues.current);
        if (Object.keys(changes).length === 0) {
            setIsEditable(false)
            return undefined;
        }
        if ('fullName' in changes && !String(changes.fullName).trim()) {
            setError('fullName', { message: 'Informe o nome' });
            return undefined;
        }
        const token = window.localStorage.getItem('jwt_access_token');
        if(JwtService.isAuthTokenValid(token)){
            return new Promise((resolve, reject) => {
                api.patch(`users/${user.id}`,
                    changes, {
                    headers: { "Authorization": `Bearer ${token}` },
                }
                )
                    .then((response) => {
                        resolve(response.data)
                        savedValues.current = { ...savedValues.current, ...changes }
                        setIsEditable(false)
                        loadPermitCodeHistory()
                    })
                    .catch((error) => {
                        const errors = error?.response?.data?.errors ?? {}
                        reject(errors)
                        if (errors.permitCode) {
                            setError('permitCode', {
                                message: getPermitCodeErrorMessage(errors.permitCode),
                            });
                        }
                        if (errors.email) {
                            const errorMessage =
                                errors.email === "email must be an email"
                                    ? "E-mail incorreto, verifique e tente novamente."
                                    : "E-mail já está sendo usado.";
                            setError('email', {
                                message: errorMessage,
                            });
                        }
                    })

            })
        } else {
            JwtService.logout
        }

    }
    function clear() {
        reset(savedValues.current)
        setIsEditable(false)
        handleOpen()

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
                    <button type="button" className='flex items-center rounded p-3 uppercase text-white bg-[#707070] hover:bg-[#4a4a4a ]  mr-2 h-[27px] min-h-[27px]' onClick={() => clear()}>
                        <FuseSvgIcon className="text-48 text-white" size={24} color="action">heroicons-outline:x</FuseSvgIcon>
                    </button>
                    <button type='submit' className='rounded p-3 uppercase text-white bg-[#0DB1E3] h-[27px] min-h-[27px] font-medium px-10' onClick={() => { setIsEditable(true), clearErrors() }}>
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
                        {saved ?
                            <>

                                <Box className="bg-green rounded-[100%]">
                                    <FuseSvgIcon className="text-48 text-white " size={48} color="action">heroicons-solid:check</FuseSvgIcon>

                                </Box>
                                <Typography id="modal-modal-title" variant="h6" component="h2">
                                    Seus dados foram salvos!
                                </Typography>
                            </> :
                            <>
                                <Box className="bg-red rounded-[100%]">
                                    <FuseSvgIcon className="text-48 text-white " size={48} color="action">heroicons-outline:x</FuseSvgIcon>

                                </Box>
                                <Typography id="modal-modal-title" variant="h6" component="h2">
                                    Seus dados não foram salvos!
                                </Typography>
                            </>
                        }


                    </Box>
                </Box>
            </Modal>
            <Card className="w-full md:mx-9 p-24 relative">
                <header className="flex justify-between items-center">
                    <h1 className="font-semibold">
                        Dados Cadastrais
                    </h1>
                </header>
                <form
                    name="Personal"
                    noValidate
                    onSubmit={handleSubmit(onSubmit)}
                    className="flex flex-col justify-center w-full mt-32"
                >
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
                                label="Código de Permissão"
                                type="string"
                                variant="outlined"
                                disabled={!isEditable || !canEdit}
                                fullWidth
                                error={!!errors.permitCode}
                                helperText={errors?.permitCode?.message || (isEditable && canEdit ?'Ao alterar, o código atual é guardado no histórico e continua vinculado a este usuário.' : undefined)}
                            />
                        )}
                    />
                    {permitCodeHistory.length > 0 && (
                        <Typography variant="caption" className="mb-24" color="text.secondary">
                            Códigos anteriores: {permitCodeHistory.map((h) => `${h.permitCode} (até ${format(parseISO(String(h.createdAt)), 'dd/MM/yyyy')})`).join(', ')}
                        </Typography>
                    )}
                    <Controller
                        name="fullName"
                        control={control}
                        render={({ field }) => (
                            <TextField
                                {...field}
                                className="mb-24"
                                label="Nome"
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
                                className="mb-24"
                                label="Celular"
                                variant="outlined"
                                disabled={!isEditable}
                                fullWidth
                                error={!!errors.phone}
                                helperText={errors?.phone?.message}
                            />
                        )}
                    />
                </form>
            </Card>
        </>
    );

}





function formatBankDataDate(value) {
    const date = value instanceof Date ? value : parseISO(String(value));
    return isValid(date) ? format(date, 'dd/MM/yyyy HH:mm:ss') : '-';
}

export function BankInfo({user}) {
    const [bankCode, setBankCode] = useState();
    const [previousBank, setPreviousBank] = useState();
    const [bankRm, setBankRm] = useState(false);
    const [banks, setBanks] = useState([]);

    const bankCodes = [184, 29, 479, 386, 249];

    useEffect(() => {
        if (user.aux_bank != null) {
            setBankCode(`${user.bankCode} - ${user.aux_bank.name}`);
        } else {
            setBankCode(user.bankCode);
        }
        async function fetchBanks() {
            try {
                const response = await api.get('/banks');
                const bankList = response.data;
                setBanks(bankList);

             

                if (user.previousBankCode) {
                    const previousBank = bankList?.find(b => b.code === user.previousBankCode);
                    if (previousBank) {
                        setPreviousBank(`${user.previousBankCode} - ${previousBank.name}`);
                    } else {
                        setPreviousBank(user.previousBankCode);
                    }
                }

                if (bankCodes.includes(user.bankCode)) {
                    setBankRm(true);
                }

            } catch (error) {
                console.error('Erro ao buscar bancos:', error);
            }
        }

        if (user) {
            fetchBanks();
        }
    }, [user]);

    const bankDataDateInfo = getBankDataDateInfo(user);

    return (
        <>

            <Card className=" w-full md:mx-9 p-24 relative mt-24 md:mt-0">
                <header className="flex justify-between items-center">
                    <h1 className="font-semibold">
                        Dados Bancários
                    </h1>
                    <ExtratoBancarioButton user={user} />
                </header>
                <form name="Bank"
                    noValidate
                    className="flex flex-col justify-center w-full mt-32"
                >


                    <TextField
                        value={bankCode ?? user.bankCode}
                        disabled
                        label='Banco'
                        className=""
                        id="bank-autocomplete"
                        variant='outlined'
                    />
                    {bankRm ? <span className="my-10 text-red-600">Erro: Código do banco {user.bankCode} não é permitido. Por favor, contacte o suporte!</span> : <></>}


                    <TextField
                        value={user.bankAgency}
                        disabled
                        className="my-24"
                        label="Agência"
                        type="string"
                        variant="outlined"
                        fullWidth

                    />
                    <Box className="flex justify-between">
                        <TextField
                            value={user.bankAccount}
                            disabled
                            className="mb-24 w-[68%]"
                            label="Conta"
                            type="string"
                            variant="outlined"
                            fullWidth
                        />

                        <TextField
                            value={user.bankAccountDigit}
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
                            value={user.bankAccountType === 'poupanca' ? 'Conta Poupança' : 'Conta Corrente'}
                            disabled
                            className="mb-24"
                            label="Tipo de Conta"
                            variant="outlined"
                            fullWidth
                        />
                    )}

                </form>
                {user?.previousBankCode != null && previousBank && (
                    <p>Banco anterior: {previousBank}</p>
                )}
                {bankDataDateInfo && (
                    <p className="text-red">{bankDataDateInfo.label}: {formatBankDataDate(bankDataDateInfo.date)}</p>
                )}
            </Card>
        </>
    )
}