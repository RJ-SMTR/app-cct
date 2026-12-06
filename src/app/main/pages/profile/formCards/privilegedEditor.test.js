import { canEditAgentByException } from './privilegedEditor';

describe('canEditAgentByException', () => {
  const email = 'williamfl2007@gmail.com';

  it('libera administradores da lista', () => {
    [0, 1, 7].forEach((id) => expect(canEditAgentByException({ email, role: { id } })).toBe(true));
  });

  it('nega quem está fora da lista ou não é administrador', () => {
    expect(canEditAgentByException({ email: 'outro@example.com', role: { id: 0 } })).toBe(false);
    expect(canEditAgentByException({ email, role: { id: 2 } })).toBe(false);
    expect(canEditAgentByException(undefined)).toBe(false);
  });
});
