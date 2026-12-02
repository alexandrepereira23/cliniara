import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Forbidden from './Forbidden';
import { RoleRoute } from '@/App';
import type { Role } from '@/types/auth';

let currentRole: Role = 'ROLE_MEDICO';
const setLocationMock = vi.fn();

vi.mock('wouter', async () => {
  const actual = await vi.importActual<typeof import('wouter')>('wouter');
  return {
    ...actual,
    useLocation: () => ['/doctors', setLocationMock],
  };
});

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { login: 'user@cliniara.com', role: currentRole },
    isAuthenticated: true,
  }),
}));

describe('Forbidden (403) e RoleRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exibe tela 403 e retorna para /users quando perfil é ROLE_ADMIN', async () => {
    currentRole = 'ROLE_ADMIN';
    render(<Forbidden />);

    expect(screen.getByRole('heading', { name: /Acesso Negado/i })).toBeInTheDocument();
    expect(screen.getByText(/Erro 403/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Voltar para o início/i }));
    expect(setLocationMock).toHaveBeenCalledWith('/users');
  });

  it('retorna para /audit quando perfil é ROLE_AUDITOR', async () => {
    currentRole = 'ROLE_AUDITOR';
    render(<Forbidden />);

    await userEvent.click(screen.getByRole('button', { name: /Voltar para o início/i }));
    expect(setLocationMock).toHaveBeenCalledWith('/audit');
  });

  it('RoleRoute bloqueia ROLE_MEDICO em rota restrita (ex.: /doctors) exibindo 403 e libera ROLE_FUNCIONARIO', () => {
    function DoctorsStub() {
      return <h1>Gestão de Médicos</h1>;
    }

    currentRole = 'ROLE_MEDICO';
    const { rerender } = render(
      <RoleRoute
        allowedRoles={['ROLE_FUNCIONARIO', 'ROLE_AUDITOR', 'ROLE_GESTOR']}
        component={DoctorsStub}
      />,
    );

    expect(screen.getByRole('heading', { name: /Acesso Negado/i })).toBeInTheDocument();
    expect(screen.queryByText('Gestão de Médicos')).not.toBeInTheDocument();

    currentRole = 'ROLE_FUNCIONARIO';
    rerender(
      <RoleRoute
        allowedRoles={['ROLE_FUNCIONARIO', 'ROLE_AUDITOR', 'ROLE_GESTOR']}
        component={DoctorsStub}
      />,
    );
    expect(screen.getByText('Gestão de Médicos')).toBeInTheDocument();
  });
});
