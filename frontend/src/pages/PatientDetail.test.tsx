import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PatientDetail from './PatientDetail';
import { pacientesApi } from '@/api/pacientes';
import { alergiasApi } from '@/api/alergias';
import { consultasApi } from '@/api/consultas';
import { prontuariosApi } from '@/api/prontuarios';
import { prescricoesApi } from '@/api/prescricoes';
import { atestadosApi } from '@/api/atestados';
import { convenioPacienteApi } from '@/api/convenioPaciente';
import { conveniosApi } from '@/api/convenios';
import type { Role } from '@/types/auth';

let currentRole: Role = 'ROLE_FUNCIONARIO';

vi.mock('wouter', () => ({
  useRoute: () => [true, { id: '42' }],
  Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { login: 'user@cliniara.com', role: currentRole },
    isAuthenticated: true,
  }),
}));

vi.mock('@/api/pacientes', () => ({ pacientesApi: { get: vi.fn() } }));
vi.mock('@/api/alergias', () => ({ alergiasApi: { listByPaciente: vi.fn(), create: vi.fn(), remove: vi.fn() } }));
vi.mock('@/api/consultas', () => ({ consultasApi: { list: vi.fn() } }));
vi.mock('@/api/prontuarios', () => ({ prontuariosApi: { listByPaciente: vi.fn(), get: vi.fn() } }));
vi.mock('@/api/prescricoes', () => ({ prescricoesApi: { listByPaciente: vi.fn(), get: vi.fn() } }));
vi.mock('@/api/atestados', () => ({ atestadosApi: { listByPaciente: vi.fn(), get: vi.fn() } }));
vi.mock('@/api/convenioPaciente', () => ({ convenioPacienteApi: { list: vi.fn(), associar: vi.fn(), remover: vi.fn() } }));
vi.mock('@/api/convenios', () => ({ conveniosApi: { listAll: vi.fn() } }));

const emptyPage = { content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 };

describe('PatientDetail - Ficha Longitudinal e RBAC/LGPD', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(pacientesApi.get).mockResolvedValue({
      id: 42,
      nome: 'Marina Silva',
      email: 'marina@email.com',
      telefone: '62999990000',
      cpf: '52998224725',
      dataNascimento: '1990-05-15',
      idade: 36,
      ativo: true,
      endereco: { logradouro: 'Rua 1', bairro: 'Centro', cep: '74000000', cidade: 'Goiânia', uf: 'GO' },
    });
    vi.mocked(consultasApi.list).mockResolvedValue(emptyPage);
    vi.mocked(prescricoesApi.listByPaciente).mockResolvedValue(emptyPage);
    vi.mocked(atestadosApi.listByPaciente).mockResolvedValue(emptyPage);
    vi.mocked(alergiasApi.listByPaciente).mockResolvedValue([
      {
        id: 1,
        pacienteId: 42,
        medicoId: 2,
        nomeMedico: 'Dr. Carlos',
        tipo: 'MEDICAMENTO',
        substancia: 'Dipirona',
        gravidade: 'GRAVE',
        observacoes: 'Anafilaxia',
      },
    ]);
    vi.mocked(prontuariosApi.listByPaciente).mockResolvedValue(emptyPage);
    vi.mocked(convenioPacienteApi.list).mockResolvedValue(emptyPage);
    vi.mocked(conveniosApi.listAll).mockResolvedValue([]);
  });

  it('ROLE_FUNCIONARIO vê cadastro com idade e aba Convênios, sem ver Histórico Clínico nem disparar /alergias', async () => {
    currentRole = 'ROLE_FUNCIONARIO';
    render(<PatientDetail />);

    expect(await screen.findByRole('heading', { name: 'Marina Silva' })).toBeInTheDocument();
    expect(screen.getAllByText(/36 anos/).length).toBeGreaterThan(0);
    expect(screen.getByRole('tab', { name: /Convênios/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Histórico Clínico/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Dipirona')).not.toBeInTheDocument();
    expect(alergiasApi.listByPaciente).not.toHaveBeenCalled();
    expect(prontuariosApi.listByPaciente).not.toHaveBeenCalled();
  });

  it('ROLE_MEDICO vê banner de alergias, aba Histórico Clínico e botão Registrar alergia', async () => {
    currentRole = 'ROLE_MEDICO';
    render(<PatientDetail />);

    expect(await screen.findByText('Dipirona')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Registrar alergia/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Histórico Clínico/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Convênios/i })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(alergiasApi.listByPaciente).toHaveBeenCalledWith(42);
      expect(prontuariosApi.listByPaciente).toHaveBeenCalledWith(42, 0, 20);
    });
  });
});
