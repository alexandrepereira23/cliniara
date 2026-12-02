import type { Role } from '@/types/auth'

export const ROLE_LABELS: Record<Role, string> = {
  ROLE_ADMIN: 'Administrador',
  ROLE_FUNCIONARIO: 'Recepção / Funcionário',
  ROLE_MEDICO: 'Médico',
  ROLE_AUDITOR: 'Auditor',
  ROLE_GESTOR: 'Gestor',
}

export const getDefaultRouteForRole = (role?: Role): string => {
  if (role === 'ROLE_ADMIN') return '/users'
  if (role === 'ROLE_AUDITOR') return '/audit'
  return '/'
}

export const canWrite = (role?: Role): boolean =>
  role === 'ROLE_FUNCIONARIO'

export const isAuditorOrGestor = (role?: Role): boolean =>
  role === 'ROLE_AUDITOR' || role === 'ROLE_GESTOR'

export const canInactivateProntuario = (role?: Role): boolean =>
  isAuditorOrGestor(role)

export const canReadPatientConvenios = (role?: Role): boolean =>
  role === 'ROLE_FUNCIONARIO' || isAuditorOrGestor(role)

export const canReadClinicalHistory = (role?: Role): boolean =>
  role === 'ROLE_MEDICO' || isAuditorOrGestor(role)

export const canManageAllergies = (role?: Role): boolean =>
  role === 'ROLE_MEDICO'

export const canReadPatients = (role?: Role): boolean =>
  role !== 'ROLE_ADMIN'

export const canReadConsultas = (role?: Role): boolean =>
  role !== 'ROLE_ADMIN'

export const canReadEspecialidades = (role?: Role): boolean =>
  role !== 'ROLE_ADMIN'

export const canReadConvenios = (role?: Role): boolean =>
  role !== 'ROLE_ADMIN'
