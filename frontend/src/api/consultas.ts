import api from './axios'
import type {
  Page,
  AgendaPeriodo,
  ConsultaAgendamento,
  ConsultaAusencia,
  ConsultaCancelamento,
  ConsultaDetalhamento,
  ConsultaListagem,
  ConsultaReagendamento,
  HistoricoStatusConsulta,
  HorariosDisponiveisDia,
  StatusConsulta,
} from '@/types/api'

export interface ConsultaListFilters {
  status?: StatusConsulta
  incluirEncerradas?: boolean
  q?: string
  medicoId?: number
  especialidadeId?: number
  pacienteId?: number
  dataInicio?: string
  dataFim?: string
}

export interface AgendaPeriodoFilters {
  dataInicio: string
  dataFim: string
  medicoId?: number
  especialidadeId?: number
  incluirEncerradas?: boolean
}

export const consultasApi = {
  getById: (id: number) =>
    api.get<ConsultaListagem>(`/consultas/${id}`).then(r => r.data),

  list: (page = 0, size = 10, filters?: ConsultaListFilters) =>
    api
      .get<Page<ConsultaListagem>>('/consultas', {
        params: {
          page,
          size,
          ...(filters?.status ? { status: filters.status } : {}),
          ...(filters?.incluirEncerradas ? { incluirEncerradas: true } : {}),
          ...(filters?.q && filters.q.trim() ? { q: filters.q.trim() } : {}),
          ...(filters?.medicoId != null ? { medicoId: filters.medicoId } : {}),
          ...(filters?.especialidadeId != null ? { especialidadeId: filters.especialidadeId } : {}),
          ...(filters?.pacienteId != null ? { pacienteId: filters.pacienteId } : {}),
          ...(filters?.dataInicio ? { dataInicio: filters.dataInicio } : {}),
          ...(filters?.dataFim ? { dataFim: filters.dataFim } : {}),
        },
      })
      .then(r => r.data),

  horariosDisponiveis: (
    medicoId: number,
    data: string,
    duracaoMinutos?: number,
    consultaIgnoradaId?: number,
  ) =>
    api
      .get<HorariosDisponiveisDia>('/consultas/horarios-disponiveis', {
        params: {
          medicoId,
          data,
          ...(duracaoMinutos != null ? { duracaoMinutos } : {}),
          ...(consultaIgnoradaId != null ? { consultaIgnoradaId } : {}),
        },
      })
      .then(r => r.data),

  agenda: (filters: AgendaPeriodoFilters) =>
    api
      .get<AgendaPeriodo>('/consultas/agenda', {
        params: {
          dataInicio: filters.dataInicio,
          dataFim: filters.dataFim,
          ...(filters.medicoId != null ? { medicoId: filters.medicoId } : {}),
          ...(filters.especialidadeId != null ? { especialidadeId: filters.especialidadeId } : {}),
          ...(filters.incluirEncerradas ? { incluirEncerradas: true } : {}),
        },
      })
      .then(r => r.data),

  schedule: (data: ConsultaAgendamento) =>
    api.post<ConsultaDetalhamento>('/consultas', data).then(r => r.data),

  cancel: (data: ConsultaCancelamento) =>
    api.delete('/consultas', { data }).then(r => r.data),

  confirmar: (id: number) =>
    api.patch<ConsultaDetalhamento>(`/consultas/${id}/confirmar`).then(r => r.data),

  checkIn: (id: number) =>
    api.patch<ConsultaDetalhamento>(`/consultas/${id}/check-in`).then(r => r.data),

  iniciar: (id: number) =>
    api.patch<ConsultaDetalhamento>(`/consultas/${id}/iniciar`).then(r => r.data),

  concluir: (id: number) =>
    api.patch<ConsultaDetalhamento>(`/consultas/${id}/concluir`).then(r => r.data),

  registrarAusencia: (id: number, data?: ConsultaAusencia) =>
    api.patch<ConsultaDetalhamento>(`/consultas/${id}/ausencia`, data ?? {}).then(r => r.data),

  reagendar: (id: number, data: ConsultaReagendamento) =>
    api.post<ConsultaDetalhamento>(`/consultas/${id}/reagendar`, data).then(r => r.data),

  historico: (id: number) =>
    api.get<HistoricoStatusConsulta[]>(`/consultas/${id}/historico`).then(r => r.data),
}
