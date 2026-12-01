import {
  CalendarClock,
  CalendarOff,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  LogIn,
  Play,
  Plus,
  UserX,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { statusConsultaBadge, statusConsultaLabel } from '@/lib/consultaStatus'
import type { AgendaPeriodo, BloqueioAgendaListagem, ConsultaListagem, StatusConsulta } from '@/types/api'

export type AgendaViewMode = 'DIA' | 'SEMANA'

interface AgendaCalendarViewProps {
  mode: AgendaViewMode
  anchorDate: string // YYYY-MM-DD
  onNavigate: (direction: 'prev' | 'today' | 'next') => void
  agenda: AgendaPeriodo | null
  loading: boolean
  allowWrite: boolean
  isMedico: boolean
  actionLoadingId: number | null
  onScheduleOnDate: (dateIso: string) => void
  onConfirmar: (apt: ConsultaListagem) => void
  onCheckIn: (apt: ConsultaListagem) => void
  onIniciar: (apt: ConsultaListagem) => void
  onConcluir: (apt: ConsultaListagem) => void
  onReschedule: (apt: ConsultaListagem) => void
  onAbsence: (apt: ConsultaListagem) => void
  onCancel: (apt: ConsultaListagem) => void
  onHistory: (apt: ConsultaListagem) => void
}

function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getWeekBounds(isoDate: string): { start: string; end: string; days: string[] } {
  const base = parseLocalDate(isoDate)
  const dayOfWeek = base.getDay() // 0 = Sun, 1 = Mon ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const monday = new Date(base)
  monday.setDate(base.getDate() + diffToMonday)

  const days: string[] = []
  for (let i = 0; i < 6; i++) {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    days.push(formatIsoDate(d))
  }
  return { start: days[0], end: days[days.length - 1], days }
}

function formatTimeRange(apt: ConsultaListagem): string {
  const start = new Date(apt.dataHora)
  const startStr = start.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (apt.dataHoraFim) {
    const end = new Date(apt.dataHoraFim)
    const endStr = end.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    return `${startStr}–${endStr}`
  }
  return startStr
}

function isTodayOrPast(iso: string): boolean {
  const apptDate = new Date(iso)
  const now = new Date()
  const apptDay = new Date(apptDate.getFullYear(), apptDate.getMonth(), apptDate.getDate())
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return apptDay.getTime() <= today.getTime()
}

function bloqueioIntersectsDay(bloqueio: BloqueioAgendaListagem, dayIso: string): boolean {
  const dayStart = new Date(`${dayIso}T00:00:00`).getTime()
  const dayEnd = new Date(`${dayIso}T23:59:59`).getTime()
  const bStart = new Date(bloqueio.inicio).getTime()
  const bEnd = new Date(bloqueio.fim).getTime()
  return bStart <= dayEnd && bEnd >= dayStart
}

function formatDayHeading(isoDate: string, compact = false): string {
  const d = parseLocalDate(isoDate)
  return d.toLocaleDateString('pt-BR', compact
    ? { weekday: 'short', day: '2-digit', month: '2-digit' }
    : { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
}

export function AgendaCalendarView({
  mode,
  anchorDate,
  onNavigate,
  agenda,
  loading,
  allowWrite,
  isMedico,
  actionLoadingId,
  onScheduleOnDate,
  onConfirmar,
  onCheckIn,
  onIniciar,
  onConcluir,
  onReschedule,
  onAbsence,
  onCancel,
  onHistory,
}: AgendaCalendarViewProps) {
  const todayIso = formatIsoDate(new Date())
  const week = getWeekBounds(anchorDate)
  const days = mode === 'DIA' ? [anchorDate] : week.days
  const consultas = agenda?.consultas ?? []
  const bloqueios = agenda?.bloqueios ?? []

  const headerTitle =
    mode === 'DIA'
      ? formatDayHeading(anchorDate)
      : `${formatDayHeading(week.start, true)} — ${formatDayHeading(week.end, true)}`

  const renderAppointmentCard = (apt: ConsultaListagem, compact = false) => {
    const status: StatusConsulta = apt.status ?? 'AGENDADA'
    const busy = actionLoadingId === apt.id
    const canConfirm = allowWrite && status === 'AGENDADA'
    const canCheckIn = allowWrite && (status === 'AGENDADA' || status === 'CONFIRMADA')
    const canRescheduleOrCancel =
      allowWrite && (status === 'AGENDADA' || status === 'CONFIRMADA' || status === 'CHECK_IN')
    const canMarkAbsence =
      allowWrite && (status === 'AGENDADA' || status === 'CONFIRMADA') && isTodayOrPast(apt.dataHora)
    const canStart = isMedico && status === 'CHECK_IN'
    const canFinish = isMedico && status === 'EM_ATENDIMENTO'

    return (
      <div
        key={apt.id}
        className="rounded-lg border border-border bg-card p-3 shadow-xs transition-colors hover:border-primary/40"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
            <Clock className="h-3.5 w-3.5" />
            {formatTimeRange(apt)}
            {apt.duracaoMinutos ? ` (${apt.duracaoMinutos} min)` : ''}
          </span>
          <Badge variant={statusConsultaBadge[status]}>
            {statusConsultaLabel[status]}
          </Badge>
        </div>

        <p className="mt-1.5 text-sm font-medium text-foreground truncate">{apt.nomePaciente}</p>
        <p className="text-xs text-muted-foreground truncate">
          {apt.nomeMedico}
          {apt.tipo === 'RETORNO' ? ' · Retorno' : ''}
        </p>

        <div className={compact ? 'mt-2 flex flex-wrap items-center gap-0.5' : 'mt-2.5 flex flex-wrap items-center gap-1 border-t border-border/60 pt-2'}>
          {canConfirm && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Confirmar" aria-label="Confirmar consulta" onClick={() => onConfirmar(apt)}>
              <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
            </Button>
          )}
          {canCheckIn && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Check-in" aria-label="Registrar check-in" onClick={() => onCheckIn(apt)}>
              <LogIn className="h-3.5 w-3.5 text-amber-600" />
            </Button>
          )}
          {canStart && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Iniciar" aria-label="Iniciar atendimento" onClick={() => onIniciar(apt)}>
              <Play className="h-3.5 w-3.5 text-blue-600" />
            </Button>
          )}
          {canFinish && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Concluir" aria-label="Concluir atendimento" onClick={() => onConcluir(apt)}>
              <CheckCheck className="h-3.5 w-3.5 text-green-600" />
            </Button>
          )}
          {canRescheduleOrCancel && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Reagendar" aria-label="Reagendar consulta" onClick={() => onReschedule(apt)}>
              <CalendarClock className="h-3.5 w-3.5 text-primary" />
            </Button>
          )}
          {canMarkAbsence && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Ausência" aria-label="Registrar ausência" onClick={() => onAbsence(apt)}>
              <UserX className="h-3.5 w-3.5 text-orange-600" />
            </Button>
          )}
          {canRescheduleOrCancel && (
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={busy} title="Cancelar" aria-label="Cancelar consulta" onClick={() => onCancel(apt)}>
              <XCircle className="h-3.5 w-3.5 text-destructive" />
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-7 px-2" title="Histórico" aria-label="Ver histórico" onClick={() => onHistory(apt)}>
            <History className="h-3.5 w-3.5 text-muted-foreground" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <Card className="border-border overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-6 py-4">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" aria-label="Período anterior" onClick={() => onNavigate('prev')}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onNavigate('today')}>
            Hoje
          </Button>
          <Button type="button" variant="outline" size="sm" aria-label="Próximo período" onClick={() => onNavigate('next')}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <h3 className="text-sm font-semibold capitalize text-foreground">{headerTitle}</h3>
        <span className="text-xs text-muted-foreground">
          {consultas.length} consulta{consultas.length !== 1 ? 's' : ''}
          {bloqueios.length > 0 ? ` · ${bloqueios.length} bloqueio${bloqueios.length !== 1 ? 's' : ''}` : ''}
        </span>
      </div>

      {loading ? (
        <div className="p-12 text-center text-muted-foreground">Carregando agenda...</div>
      ) : mode === 'DIA' ? (
        <div className="p-6 space-y-4">
          {(() => {
            const dayBloqueios = bloqueios.filter(b => bloqueioIntersectsDay(b, anchorDate))
            const dayConsultas = consultas.filter(c => c.dataHora.startsWith(anchorDate))

            return (
              <>
                {dayBloqueios.length > 0 && (
                  <div className="space-y-2">
                    {dayBloqueios.map(b => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/70 bg-amber-50/70 px-4 py-2.5 text-sm text-amber-950"
                      >
                        <div className="flex items-center gap-2">
                          <CalendarOff className="h-4 w-4 text-amber-700 shrink-0" />
                          <span className="font-medium">
                            {b.global ? 'Bloqueio global da clínica' : b.nomeMedico} — {b.motivo}
                          </span>
                        </div>
                        <span className="text-xs text-amber-800">
                          {new Date(b.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          {' – '}
                          {new Date(b.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {dayConsultas.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-10 text-center space-y-3">
                    <p className="text-sm text-muted-foreground">Nenhuma consulta agendada para este dia.</p>
                    {allowWrite && (
                      <Button type="button" variant="outline" size="sm" onClick={() => onScheduleOnDate(anchorDate)}>
                        <Plus className="mr-1.5 h-4 w-4" />
                        Agendar neste dia
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dayConsultas.map(apt => renderAppointmentCard(apt, false))}
                  </div>
                )}
              </>
            )
          })()}
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-y-0 md:divide-x xl:grid-cols-6">
          {days.map(dayIso => {
            const dayBloqueios = bloqueios.filter(b => bloqueioIntersectsDay(b, dayIso))
            const dayConsultas = consultas.filter(c => c.dataHora.startsWith(dayIso))
            const isToday = dayIso === todayIso

            return (
              <div key={dayIso} className="flex min-h-[280px] flex-col">
                <div
                  className={`flex items-center justify-between border-b border-border px-3 py-2.5 ${
                    isToday ? 'bg-primary/10' : 'bg-muted/10'
                  }`}
                >
                  <span className={`text-xs font-semibold capitalize ${isToday ? 'text-primary' : 'text-foreground'}`}>
                    {formatDayHeading(dayIso, true)}
                  </span>
                  {allowWrite && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      title={`Agendar em ${dayIso}`}
                      aria-label={`Agendar em ${dayIso}`}
                      onClick={() => onScheduleOnDate(dayIso)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                <div className="flex-1 space-y-2 p-2.5">
                  {dayBloqueios.map(b => (
                    <div
                      key={b.id}
                      className="rounded-md border border-amber-300/70 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-950"
                    >
                      <div className="flex items-center gap-1 font-medium">
                        <CalendarOff className="h-3 w-3 shrink-0 text-amber-700" />
                        <span className="truncate">{b.global ? 'Feriado / Clínica' : b.nomeMedico}</span>
                      </div>
                      <p className="truncate text-[11px] text-amber-800">{b.motivo}</p>
                    </div>
                  ))}

                  {dayConsultas.length === 0 && dayBloqueios.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">Livre</p>
                  ) : (
                    dayConsultas.map(apt => renderAppointmentCard(apt, true))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
