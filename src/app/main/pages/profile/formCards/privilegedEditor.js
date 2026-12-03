// Quem pode editar o cadastro (inclusive os dados bancários) de guardadores e permissionários.
const AGENT_PRIVILEGED_EDITOR_EMAILS = new Set([
  "jessicasimas.smtr@gmail.com",
  "felipe.ribeiro@prefeitura.rio",
  'gabriel.guimaraes@prefeitura.rio',
  'matthew.araujo@prefeitura.rio',
  'williamfl2007@gmail.com',
  'bernardo.marcos64@gmail.com'
]);

export function canEditAgentByException(currentUser) {
  const currentUserEmail = String(currentUser?.email || "")
    .trim()
    .toLowerCase();
  const roleId = Number(currentUser?.role?.id ?? currentUser?.roleId);

  return [0, 1, 7].includes(roleId) && AGENT_PRIVILEGED_EDITOR_EMAILS.has(currentUserEmail);
}
