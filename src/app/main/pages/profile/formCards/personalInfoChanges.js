/** Só os campos alterados vão para a API: reenviar um campo vazio ou igual pode ser recusado. */
export function getChangedFields(values, saved) {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => String(value ?? '').trim() !== String(saved[key] ?? '').trim()),
  );
}

const PERMIT_CODE_MESSAGES = {
  permitCodeHasPaymentOrders: 'Este código já tem ordens de pagamento de outro cadastro. Procure um administrador para alterá-lo.',
  permitCodeRequired: 'Informe o código de permissão.',
  licenseeAlreadyExists: 'Código de permissão já está sendo usado por outro permissionário.',
  permitCodeAlreadyUsedByOtherUser: 'Código de permissão já está sendo usado por outro permissionário.',
};

export function getPermitCodeErrorMessage(error) {
  return PERMIT_CODE_MESSAGES[error] ?? 'Não foi possível alterar o código de permissão.';
}
