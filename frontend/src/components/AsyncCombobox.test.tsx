import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AsyncCombobox } from './AsyncCombobox'
import type { Page } from '@/types/api'

interface Item {
  id: number
  nome: string
}

function makePage(content: Item[], number = 0, totalPages = 1): Page<Item> {
  return {
    content,
    number,
    totalPages,
    totalElements: content.length * totalPages,
    size: 20,
  }
}

describe('AsyncCombobox', () => {
  it('busca remotamente com debounce, pagina com Carregar mais e seleciona opção', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const fetcher = vi.fn(async (q: string, p: number) => {
      if (q === 'Ana') {
        return makePage([{ id: 3, nome: 'Dra. Ana Paula' }], 0, 1)
      }
      if (p === 0) {
        return makePage([{ id: 1, nome: 'Dr. Bruno' }], 0, 2)
      }
      return makePage([{ id: 2, nome: 'Dr. Carlos' }], 1, 2)
    })

    render(
      <AsyncCombobox<Item>
        ariaLabel="Médico"
        value=""
        onChange={onChange}
        fetcher={fetcher}
        getOptionValue={i => String(i.id)}
        getOptionLabel={i => i.nome}
        placeholder="Selecione..."
        searchPlaceholder="Buscar médico..."
      />,
    )

    await user.click(screen.getByRole('combobox', { name: 'Médico' }))
    expect(await screen.findByRole('option', { name: /Dr\. Bruno/i })).toBeInTheDocument()

    // Paginação incremental
    await user.click(screen.getByRole('button', { name: /carregar mais/i }))
    expect(await screen.findByRole('option', { name: /Dr\. Carlos/i })).toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledWith('', 1)

    // Busca remota com debounce
    await user.type(screen.getByPlaceholderText('Buscar médico...'), 'Ana')
    await waitFor(() => {
      expect(fetcher).toHaveBeenCalledWith('Ana', 0)
    })

    await user.click(await screen.findByRole('option', { name: /Dra\. Ana Paula/i }))
    expect(onChange).toHaveBeenCalledWith('3', { id: 3, nome: 'Dra. Ana Paula' })
  })

  it('exibe estado de erro e permite tentar novamente', async () => {
    const user = userEvent.setup()
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new Error('erro'))
      .mockResolvedValueOnce(makePage([{ id: 10, nome: 'Maria Silva' }]))

    render(
      <AsyncCombobox<Item>
        ariaLabel="Paciente"
        value=""
        onChange={vi.fn()}
        fetcher={fetcher}
        getOptionValue={i => String(i.id)}
        getOptionLabel={i => i.nome}
        errorMessage="Falha ao buscar pacientes."
      />,
    )

    await user.click(screen.getByRole('combobox', { name: 'Paciente' }))
    expect(await screen.findByText('Falha ao buscar pacientes.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /tentar novamente/i }))
    expect(await screen.findByRole('option', { name: /Maria Silva/i })).toBeInTheDocument()
  })
})
