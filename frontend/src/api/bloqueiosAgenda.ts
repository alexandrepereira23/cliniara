import api from './axios'
import type { BloqueioAgendaCadastro, BloqueioAgendaListagem, Page } from '@/types/api'

export interface BloqueioAgendaFilters {
  medicoId?: number
  dataInicio?: string
  dataFim?: string
  apenasGlobais?: boolean
}

export const bloqueiosAgendaApi = {
  list: (page = 0, size = 20, filters?: BloqueioAgendaFilters) =>
    api
      .get<Page<BloqueioAgendaListagem>>('/bloqueios-agenda', {
        params: {
          page,
          size,
          ...(filters?.medicoId != null ? { medicoId: filters.medicoId } : {}),
          ...(filters?.dataInicio ? { dataInicio: filters.dataInicio } : {}),
          ...(filters?.dataFim ? { dataFim: filters.dataFim } : {}),
          ...(filters?.apenasGlobais ? { apenasGlobais: true } : {}),
        },
      })
      .then(r => r.data),

  create: (data: BloqueioAgendaCadastro) =>
    api.post<BloqueioAgendaListagem>('/bloqueios-agenda', data).then(r => r.data),

  remove: (id: number) =>
    api.delete(`/bloqueios-agenda/${id}`),
}
