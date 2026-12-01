import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AttendanceWorkspace from './AttendanceWorkspace';
import { consultasApi } from '@/api/consultas';
import { pacientesApi } from '@/api/pacientes';
import { alergiasApi } from '@/api/alergias';
import { prontuariosApi } from '@/api/prontuarios';
import { prescricoesApi } from '@/api/prescricoes';
import { atestadosApi } from '@/api/atestados';

vi.mock('wouter', () => ({
  useRoute: () => [true, { id: '77' }],
  Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/api/consultas', () => ({
  consultasApi: { getById: vi.fn(), iniciar: vi.fn(), concluir: vi.fn() },
}));
vi.mock('@/api/pacientes', () => ({ pacientesApi: { get: vi.fn() } }));
vi.mock('@/api/alergias', () => ({
  alergiasApi: { listByPaciente: vi.fn(), create: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/api/prontuarios', () => ({
  prontuariosApi: {
    getByConsulta: vi.fn(),
    listByPaciente: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    finalizar: vi.fn(),
    adicionarAdendo: vi.fn(),
  },
}));
vi.mock('@/api/prescricoes', () => ({
  prescricoesApi: { listByProntuario: vi.fn(), create: vi.fn() },
}));
vi.mock('@/api/atestados', () => ({
  atestadosApi: { listByProntuario: vi.fn(), create: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const emptyPage = { content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 };

describe('AttendanceWorkspace - Fluxo Integrado de Atendimento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(consultasApi.getById).mockResolvedValue({
      id: 77,
      idMedico: 2,
      nomeMedico: 'Dr. Carlos',
      idPaciente: 42,
      nomePaciente: 'Marina Silva',
      dataHora: '2026-12-10T10:00:00',
      duracaoMinutos: 30,
      prioridade: 'ROTINA',
      tipo: 'NORMAL',
      status: 'EM_ATENDIMENTO',
    });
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
    vi.mocked(alergiasApi.listByPaciente).mockResolvedValue([
      {
        id: 1,
        pacienteId: 42,
        medicoId: 2,
        nomeMedico: 'Dr. Carlos',
        tipo: 'MEDICAMENTO',
        substancia: 'Penicilina',
        gravidade: 'GRAVE',
      },
    ]);
    vi.mocked(prontuariosApi.getByConsulta).mockRejectedValue({ response: { status: 404 } });
    vi.mocked(prontuariosApi.listByPaciente).mockResolvedValue(emptyPage);
    vi.mocked(prescricoesApi.listByProntuario).mockResolvedValue(emptyPage);
    vi.mocked(atestadosApi.listByProntuario).mockResolvedValue(emptyPage);
  });

  it('salva rascunho parcial, finaliza prontuário, adiciona adendo imutável e conclui a consulta', async () => {
    vi.mocked(prontuariosApi.create).mockResolvedValueOnce({
      id: 500,
      consultaId: 77,
      nomeMedico: 'Dr. Carlos',
      nomePaciente: 'Marina Silva',
      anamnese: 'Cefaleia há 2 dias',
      diagnostico: '',
      dataRegistro: '2026-12-10T10:05:00',
      status: 'RASCUNHO',
      finalizadoEm: null,
      podeEditar: true,
      adendos: [],
    });

    vi.mocked(prontuariosApi.update).mockResolvedValueOnce({
      id: 500,
      consultaId: 77,
      nomeMedico: 'Dr. Carlos',
      nomePaciente: 'Marina Silva',
      anamnese: 'Cefaleia há 2 dias',
      diagnostico: 'Enxaqueca',
      dataRegistro: '2026-12-10T10:05:00',
      status: 'RASCUNHO',
      finalizadoEm: null,
      podeEditar: true,
      adendos: [],
    });

    vi.mocked(prontuariosApi.finalizar).mockResolvedValueOnce({
      id: 500,
      consultaId: 77,
      nomeMedico: 'Dr. Carlos',
      nomePaciente: 'Marina Silva',
      anamnese: 'Cefaleia há 2 dias',
      diagnostico: 'Enxaqueca',
      dataRegistro: '2026-12-10T10:05:00',
      status: 'FINALIZADO',
      finalizadoEm: '2026-12-10T10:15:00',
      podeEditar: true,
      adendos: [],
    });

    vi.mocked(prontuariosApi.adicionarAdendo).mockResolvedValueOnce({
      id: 500,
      consultaId: 77,
      nomeMedico: 'Dr. Carlos',
      nomePaciente: 'Marina Silva',
      anamnese: 'Cefaleia há 2 dias',
      diagnostico: 'Enxaqueca',
      dataRegistro: '2026-12-10T10:05:00',
      status: 'FINALIZADO',
      finalizadoEm: '2026-12-10T10:15:00',
      podeEditar: true,
      adendos: [
        {
          id: 1,
          medicoId: 2,
          nomeMedico: 'Dr. Carlos',
          conteudo: 'Retorno orientado em 7 dias',
          criadoEm: '2026-12-10T10:20:00',
        },
      ],
    });

    vi.mocked(consultasApi.concluir).mockResolvedValueOnce({} as never);

    const user = userEvent.setup({ delay: null });
    render(<AttendanceWorkspace />);

    expect(await screen.findByText('Penicilina')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Anamnese/i), 'Cefaleia há 2 dias');
    await user.click(screen.getByRole('button', { name: /Salvar rascunho/i }));

    await waitFor(() => {
      expect(prontuariosApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ consultaId: 77, anamnese: 'Cefaleia há 2 dias', rascunho: true }),
      );
    });

    // Documentos liberados mesmo em RASCUNHO
    expect(await screen.findByRole('button', { name: /Nova prescrição/i })).toBeInTheDocument();

    // Preencher diagnóstico e finalizar
    await user.type(screen.getByLabelText(/Diagnóstico/i), 'Enxaqueca');
    await user.click(screen.getByRole('button', { name: /Finalizar prontuário/i }));

    await waitFor(() => {
      expect(prontuariosApi.finalizar).toHaveBeenCalledWith(500);
    });

    // Adicionar adendo imutável
    const adendoInput = await screen.findByLabelText(/Novo adendo imutável/i);
    await user.type(adendoInput, 'Retorno orientado em 7 dias');
    await user.click(screen.getByRole('button', { name: /Adicionar adendo/i }));

    expect(await screen.findByText('Retorno orientado em 7 dias')).toBeInTheDocument();

    // Concluir consulta
    await user.click(screen.getByRole('button', { name: /Concluir consulta/i }));
    await waitFor(() => {
      expect(consultasApi.concluir).toHaveBeenCalledWith(77);
    });
  });
});
