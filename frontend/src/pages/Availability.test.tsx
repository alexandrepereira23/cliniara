import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Availability from './Availability'
import { bloqueiosAgendaApi } from '@/api/bloqueiosAgenda'
import { disponibilidadeApi } from '@/api/disponibilidade'
import { medicosApi } from '@/api/medicos'
import { AuthContext } from '@/contexts/AuthContext'
import { toast } from 'sonner'

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/api/bloqueiosAgenda', () => ({
  bloqueiosAgendaApi: {
    list: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
  },
}))

vi.mock('@/api/disponibilidade', () => ({
  disponibilidadeApi: {
    list: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
  },
}))

vi.mock('@/api/medicos', () => ({
  medicosApi: {
    list: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const bloqueiosMock = vi.mocked(bloqueiosAgendaApi)
const medicosMock = vi.mocked(medicosApi)
const dispMock = vi.mocked(disponibilidadeApi)
const toastMock = vi.mocked(toast)

function page<T>(content: T[]) {
  return { content, totalElements: content.length, totalPages: content.length ? 1 : 0, size: 20, number: 0 }
}

function renderAvailability() {
  return render(
    <AuthContext.Provider
      value={{
        token: 'tok',
        user: { login: 'func@cliniara.com', role: 'ROLE_FUNCIONARIO' },
        isAuthenticated: true,
        login: async () => undefined,
        logout: () => undefined,
      }}
    >
      <Availability />
    </AuthContext.Provider>,
  )
}

describe('Availability — Grade e Bloqueios Pontuais', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    dispMock.list.mockResolvedValue([])
    medicosMock.list.mockResolvedValue(page([
      { id: 2, nome: 'Dra. Ana Paula', email: 'ana@cliniara.com', crm: '12345', especialidade: 'Cardiologia', duracaoConsultaMinutos: 30 },
    ]))
    bloqueiosMock.list.mockResolvedValue(page([
      {
        id: 1,
        medicoId: null,
        nomeMedico: null,
        global: true,
        inicio: '2026-12-25T07:00:00',
        fim: '2026-12-25T19:00:00',
        tipo: 'FERIADO',
        motivo: 'Natal',
      },
    ]))
    bloqueiosMock.create.mockResolvedValue({
      id: 2,
      medicoId: null,
      nomeMedico: null,
      global: true,
      inicio: '2026-12-31T07:00:00',
      fim: '2026-12-31T19:00:00',
      tipo: 'FERIADO',
      motivo: 'Ano Novo',
    })
  })

  it('lista bloqueios pontuais na segunda aba e exibe erro 409 ao tentar bloquear período com consultas ativas', async () => {
    const user = userEvent.setup()
    bloqueiosMock.create.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { campo: 'conflito', mensagem: 'Não é possível criar o bloqueio pois existem 2 consulta(s) ativa(s).' },
      },
    })

    renderAvailability()

    await user.click(screen.getByRole('tab', { name: /bloqueios pontuais/i }))
    expect(await screen.findByText('Natal')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /novo bloqueio/i }))
    const dialog = await screen.findByRole('dialog')

    await user.click(within(dialog).getByLabelText(/feriado ou bloqueio global/i))
    fireEvent.change(within(dialog).getByLabelText(/data início/i), { target: { value: '2026-12-31' } })
    fireEvent.change(within(dialog).getByLabelText(/data fim/i), { target: { value: '2026-12-31' } })
    fireEvent.change(within(dialog).getByLabelText(/motivo/i), { target: { value: 'Recesso' } })

    await user.click(within(dialog).getByRole('button', { name: /cadastrar bloqueio/i }))

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith(
        'Não é possível criar o bloqueio pois existem 2 consulta(s) ativa(s).',
      )
    })
  })
})
