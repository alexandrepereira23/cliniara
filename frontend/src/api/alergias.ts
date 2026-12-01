import api from './axios'
import type { AlergiaPaciente, AlergiaPacienteCadastro } from '@/types/api'

export const alergiasApi = {
  listByPaciente: (pacienteId: number) =>
    api.get<AlergiaPaciente[]>(`/pacientes/${pacienteId}/alergias`).then(r => r.data),

  create: (pacienteId: number, data: AlergiaPacienteCadastro) =>
    api.post<AlergiaPaciente>(`/pacientes/${pacienteId}/alergias`, data).then(r => r.data),

  remove: (pacienteId: number, alergiaId: number) =>
    api.delete(`/pacientes/${pacienteId}/alergias/${alergiaId}`).then(r => r.data),
}
