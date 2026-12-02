import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { PageHeader } from '@/components/PageHeader';
import { SearchInput } from '@/components/SearchInput';
import { AsyncCombobox } from '@/components/AsyncCombobox';
import { Badge } from '@/components/Badge';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import {
  AgendaCalendarView,
  formatIsoDate,
  getWeekBounds,
} from '@/components/agenda/AgendaCalendarView';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  List,
  Loader2,
  LogIn,
  Play,
  Stethoscope,
  UserX,
  XCircle,
} from 'lucide-react';
import { Link } from 'wouter';
import { toast } from 'sonner';
import { consultasApi, type ConsultaListFilters } from '@/api/consultas';
import { medicosApi } from '@/api/medicos';
import { pacientesApi } from '@/api/pacientes';
import { conveniosApi } from '@/api/convenios';
import { especialidadesApi } from '@/api/especialidades';
import { useAuth } from '@/hooks/useAuth';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { canWrite } from '@/lib/rbac';
import { extractApiError } from '@/lib/utils';
import {
  allStatusConsultas,
  statusConsultaBadge,
  statusConsultaLabel,
} from '@/lib/consultaStatus';
import type {
  AgendaPeriodo,
  ConsultaListagem,
  ConsultaAgendamento,
  ConsultaCancelamento,
  ConsultaReagendamento,
  CanceladoPor,
  EspecialidadeListagem,
  HistoricoStatusConsulta,
  HorariosDisponiveisDia,
  MotivoCancelamento,
  Prioridade,
  StatusConsulta,
  TipoConsulta,
  MedicoListagem,
  PacienteListagem,
  ConvenioListagem,
} from '@/types/api';

const prioridadeLabel: Record<Prioridade, string> = {
  ROTINA: 'Rotina',
  PRIORITARIO: 'Prioritário',
  URGENCIA: 'Urgência',
};

const prioridadeBadge: Record<Prioridade, 'success' | 'warning' | 'error'> = {
  ROTINA: 'success',
  PRIORITARIO: 'warning',
  URGENCIA: 'error',
};

const tipoLabel: Record<TipoConsulta, string> = {
  NORMAL: 'Normal',
  RETORNO: 'Retorno',
};

const motivoLabel: Record<MotivoCancelamento, string> = {
  PACIENTE_DESISTIU: 'Paciente desistiu',
  MEDICO_CANCELOU: 'Médico cancelou',
  OUTROS: 'Outros',
};

const canceladoPorLabel: Record<CanceladoPor, string> = {
  PACIENTE: 'Paciente',
  CLINICA: 'Clínica',
};

type StatusFilterOption = 'ATIVAS' | 'TODAS' | StatusConsulta;
type ViewMode = 'LISTA' | 'DIA' | 'SEMANA';

interface ScheduleForm {
  idPaciente: string
  pacienteLabel: string
  idMedico: string
  medicoLabel: string
  dateInput: string
  timeInput: string
  duracaoMinutos: string
  prioridade: Prioridade | ''
  convenioId: string
  consultaOrigemId: string
}

interface RescheduleForm {
  dateInput: string
  timeInput: string
  idMedico: string
  medicoLabel: string
  duracaoMinutos: string
  solicitadoPor: CanceladoPor
  motivo: string
}

const emptyScheduleForm = (dateInput = ''): ScheduleForm => ({
  idPaciente: '',
  pacienteLabel: '',
  idMedico: '',
  medicoLabel: '',
  dateInput,
  timeInput: '',
  duracaoMinutos: '',
  prioridade: '',
  convenioId: '',
  consultaOrigemId: '',
});

const emptyRescheduleForm = (): RescheduleForm => ({
  dateInput: '',
  timeInput: '',
  idMedico: '',
  medicoLabel: '',
  duracaoMinutos: '',
  solicitadoPor: 'CLINICA',
  motivo: '',
});

function isTodayOrPast(iso: string): boolean {
  const apptDate = new Date(iso);
  const now = new Date();
  const apptDay = new Date(apptDate.getFullYear(), apptDate.getMonth(), apptDate.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return apptDay.getTime() <= today.getTime();
}

function buildListFilters(
  filter: StatusFilterOption,
  q: string,
  medicoFilter: string,
  especialidadeFilter: string,
  dataInicio: string,
  dataFim: string,
): ConsultaListFilters | undefined {
  const filters: ConsultaListFilters = {};
  if (filter === 'TODAS') {
    filters.incluirEncerradas = true;
  } else if (filter !== 'ATIVAS') {
    filters.status = filter;
  }
  if (q.trim()) {
    filters.q = q.trim();
  }
  if (medicoFilter && medicoFilter !== 'ALL') {
    filters.medicoId = Number(medicoFilter);
  }
  if (especialidadeFilter && especialidadeFilter !== 'ALL') {
    filters.especialidadeId = Number(especialidadeFilter);
  }
  if (dataInicio) {
    filters.dataInicio = dataInicio;
  }
  if (dataFim) {
    filters.dataFim = dataFim;
  }
  return Object.keys(filters).length > 0 ? filters : undefined;
}

function shiftIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return formatIsoDate(dt);
}

export default function Appointments() {
  const { user } = useAuth();
  const allowWrite = canWrite(user?.role);
  const isMedico = user?.role === 'ROLE_MEDICO';

  const [viewMode, setViewMode] = useState<ViewMode>('LISTA');
  const [calendarAnchorDate, setCalendarAnchorDate] = useState<string>(() => formatIsoDate(new Date()));
  const [agendaPeriodo, setAgendaPeriodo] = useState<AgendaPeriodo | null>(null);
  const [loadingAgenda, setLoadingAgenda] = useState(false);
  const [agendaError, setAgendaError] = useState<string | null>(null);
  const [calendarIncluirEncerradas, setCalendarIncluirEncerradas] = useState(false);

  const [appointments, setAppointments] = useState<ConsultaListagem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [eligibleOriginConsultas, setEligibleOriginConsultas] = useState<ConsultaListagem[]>([]);
  const [convenios, setConvenios] = useState<ConvenioListagem[]>([]);
  const [especialidades, setEspecialidades] = useState<EspecialidadeListagem[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('ATIVAS');
  const [medicoFilter, setMedicoFilter] = useState('ALL');
  const [medicoFilterLabel, setMedicoFilterLabel] = useState('');
  const [especialidadeFilter, setEspecialidadeFilter] = useState('ALL');
  const [dataInicioFilter, setDataInicioFilter] = useState('');
  const [dataFimFilter, setDataFimFilter] = useState('');

  // Schedule modal + slots
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(emptyScheduleForm());
  const [scheduling, setScheduling] = useState(false);
  const [scheduleSlots, setScheduleSlots] = useState<HorariosDisponiveisDia | null>(null);
  const [loadingScheduleSlots, setLoadingScheduleSlots] = useState(false);

  // Cancel modal
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<ConsultaListagem | null>(null);
  const [cancelMotivo, setCancelMotivo] = useState<MotivoCancelamento | ''>('');
  const [canceladoPor, setCanceladoPor] = useState<CanceladoPor | 'none'>('none');
  const [cancelling, setCancelling] = useState(false);

  // Reschedule modal + slots
  const [rescheduleTarget, setRescheduleTarget] = useState<ConsultaListagem | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState<RescheduleForm>(emptyRescheduleForm());
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleSlots, setRescheduleSlots] = useState<HorariosDisponiveisDia | null>(null);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);

  // Absence modal
  const [absenceTarget, setAbsenceTarget] = useState<ConsultaListagem | null>(null);
  const [absenceObs, setAbsenceObs] = useState('');
  const [markingAbsence, setMarkingAbsence] = useState(false);

  // History modal
  const [historyTarget, setHistoryTarget] = useState<ConsultaListagem | null>(null);
  const [historyItems, setHistoryItems] = useState<HistoricoStatusConsulta[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!allowWrite) return;
    Promise.all([
      conveniosApi.listAll().catch(() => []),
      especialidadesApi.listAll().catch(() => []),
    ]).then(([convs, esps]) => {
      setConvenios(convs);
      setEspecialidades(esps);
    });
  }, [allowWrite]);

  const fetchAppointments = useCallback(async (
    p = page,
    filter = statusFilter,
    q = debouncedSearch,
    medico = medicoFilter,
    esp = especialidadeFilter,
    dataInicio = dataInicioFilter,
    dataFim = dataFimFilter,
  ) => {
    if (dataInicio && dataFim && dataInicio > dataFim) {
      toast.error('A data inicial não pode ser posterior à data final.');
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const filters = buildListFilters(
        filter,
        q,
        allowWrite ? medico : 'ALL',
        allowWrite ? esp : 'ALL',
        dataInicio,
        dataFim,
      );
      const appts = filters
        ? await consultasApi.list(p, 10, filters)
        : await consultasApi.list(p);
      setAppointments(appts.content);
      setTotalPages(appts.totalPages);
    } catch (err: any) {
      const msg = extractApiError(err, 'Erro ao carregar consultas');
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch, medicoFilter, especialidadeFilter, dataInicioFilter, dataFimFilter, allowWrite]);

  const fetchAgendaPeriodo = useCallback(async () => {
    const bounds = viewMode === 'DIA'
      ? { start: calendarAnchorDate, end: calendarAnchorDate }
      : getWeekBounds(calendarAnchorDate);

    setLoadingAgenda(true);
    setAgendaError(null);
    try {
      const res = await consultasApi.agenda({
        dataInicio: bounds.start,
        dataFim: bounds.end,
        ...(allowWrite && medicoFilter !== 'ALL' ? { medicoId: Number(medicoFilter) } : {}),
        ...(allowWrite && especialidadeFilter !== 'ALL' ? { especialidadeId: Number(especialidadeFilter) } : {}),
        ...(calendarIncluirEncerradas ? { incluirEncerradas: true } : {}),
      });
      setAgendaPeriodo(res);
    } catch (err) {
      const msg = extractApiError(err, 'Erro ao carregar agenda do período');
      setAgendaError(msg);
      toast.error(msg);
    } finally {
      setLoadingAgenda(false);
    }
  }, [viewMode, calendarAnchorDate, allowWrite, medicoFilter, especialidadeFilter, calendarIncluirEncerradas]);

  useEffect(() => {
    if (viewMode === 'LISTA') {
      void fetchAppointments(page, statusFilter, debouncedSearch, medicoFilter, especialidadeFilter, dataInicioFilter, dataFimFilter);
    } else {
      void fetchAgendaPeriodo();
    }
  }, [
    viewMode,
    page,
    statusFilter,
    debouncedSearch,
    medicoFilter,
    especialidadeFilter,
    dataInicioFilter,
    dataFimFilter,
    calendarAnchorDate,
    calendarIncluirEncerradas,
    fetchAppointments,
    fetchAgendaPeriodo,
  ]);

  // Busca retornos elegíveis sob demanda para o paciente selecionado
  useEffect(() => {
    if (!isScheduleOpen || !scheduleForm.idPaciente || !allowWrite) {
      setEligibleOriginConsultas([]);
      return;
    }
    const pacienteId = Number(scheduleForm.idPaciente);
    if (!pacienteId) return;

    consultasApi
      .list(0, 50, { status: 'CONCLUIDA', pacienteId })
      .then(res => {
        const eligible = res.content.filter(c => {
          if (c.tipo !== 'NORMAL' || c.status !== 'CONCLUIDA') return false;
          if (c.idPaciente != null && c.idPaciente !== pacienteId) return false;
          const diffDays = (Date.now() - new Date(c.dataHora).getTime()) / (24 * 60 * 60 * 1000);
          return diffDays <= 30;
        });
        setEligibleOriginConsultas(eligible);
      })
      .catch(() => setEligibleOriginConsultas([]));
  }, [isScheduleOpen, scheduleForm.idPaciente, allowWrite]);

  // Calcula slots livres no modal de Nova Consulta
  useEffect(() => {
    if (!isScheduleOpen || !scheduleForm.idMedico || scheduleForm.idMedico === 'none' || !scheduleForm.dateInput) {
      setScheduleSlots(null);
      return;
    }
    const medicoId = Number(scheduleForm.idMedico);
    if (!medicoId) return;

    setLoadingScheduleSlots(true);
    const duracao = scheduleForm.duracaoMinutos ? Number(scheduleForm.duracaoMinutos) : undefined;
    consultasApi
      .horariosDisponiveis(medicoId, scheduleForm.dateInput, duracao)
      .then(setScheduleSlots)
      .catch(() => setScheduleSlots(null))
      .finally(() => setLoadingScheduleSlots(false));
  }, [isScheduleOpen, scheduleForm.idMedico, scheduleForm.dateInput, scheduleForm.duracaoMinutos]);

  // Calcula slots livres no modal de Reagendamento
  useEffect(() => {
    if (!rescheduleTarget || !rescheduleForm.idMedico || !rescheduleForm.dateInput) {
      setRescheduleSlots(null);
      return;
    }
    const medicoId = Number(rescheduleForm.idMedico);
    if (!medicoId) return;

    setLoadingRescheduleSlots(true);
    const duracao = rescheduleForm.duracaoMinutos ? Number(rescheduleForm.duracaoMinutos) : undefined;
    consultasApi
      .horariosDisponiveis(medicoId, rescheduleForm.dateInput, duracao, rescheduleTarget.id)
      .then(setRescheduleSlots)
      .catch(() => setRescheduleSlots(null))
      .finally(() => setLoadingRescheduleSlots(false));
  }, [rescheduleTarget, rescheduleForm.idMedico, rescheduleForm.dateInput, rescheduleForm.duracaoMinutos]);

  const refreshAfterMutation = async (p = page) => {
    if (viewMode === 'LISTA') {
      await fetchAppointments(p, statusFilter, debouncedSearch, medicoFilter, especialidadeFilter, dataInicioFilter, dataFimFilter);
    } else {
      await fetchAgendaPeriodo();
    }
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value as StatusFilterOption);
    setPage(0);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(0);
  };

  const handleCalendarNavigate = (direction: 'prev' | 'today' | 'next') => {
    if (direction === 'today') {
      setCalendarAnchorDate(formatIsoDate(new Date()));
      return;
    }
    const step = viewMode === 'DIA' ? 1 : 7;
    setCalendarAnchorDate(prev => shiftIsoDate(prev, direction === 'next' ? step : -step));
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'ATIVAS' ||
    medicoFilter !== 'ALL' ||
    especialidadeFilter !== 'ALL' ||
    Boolean(dataInicioFilter) ||
    Boolean(dataFimFilter);

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('ATIVAS');
    setMedicoFilter('ALL');
    setMedicoFilterLabel('');
    setEspecialidadeFilter('ALL');
    setDataInicioFilter('');
    setDataFimFilter('');
    setPage(0);
  };

  const isReturnSelected =
    Boolean(scheduleForm.consultaOrigemId) && scheduleForm.consultaOrigemId !== 'none';

  const handlePacienteChange = (patientId: string, pat?: PacienteListagem) => {
    setScheduleForm(prev => ({
      ...prev,
      idPaciente: patientId,
      pacienteLabel: pat ? `${pat.nome} — CPF: ${pat.cpf}` : '',
      consultaOrigemId: '',
      ...(prev.consultaOrigemId && prev.consultaOrigemId !== 'none' ? { idMedico: '', medicoLabel: '' } : {}),
    }));
  };

  const handleConsultaOrigemChange = (value: string) => {
    if (!value || value === 'none') {
      setScheduleForm(prev => ({ ...prev, consultaOrigemId: '' }));
      return;
    }
    const origem = eligibleOriginConsultas.find(c => String(c.id) === value);
    setScheduleForm(prev => ({
      ...prev,
      consultaOrigemId: value,
      ...(origem?.idMedico != null
        ? { idMedico: String(origem.idMedico), medicoLabel: origem.nomeMedico }
        : {}),
    }));
  };

  const handleSchedule = async () => {
    if (!scheduleForm.idPaciente || !scheduleForm.dateInput || !scheduleForm.timeInput) {
      toast.error('Preencha paciente, data e hora');
      return;
    }
    const isoData = `${scheduleForm.dateInput}T${scheduleForm.timeInput}:00`;
    if (new Date(isoData) <= new Date()) {
      toast.error('A data deve ser futura');
      return;
    }
    setScheduling(true);
    try {
      const payload: ConsultaAgendamento = {
        idPaciente: Number(scheduleForm.idPaciente),
        data: isoData,
        ...(scheduleForm.idMedico && scheduleForm.idMedico !== 'none' && { idMedico: Number(scheduleForm.idMedico) }),
        ...(scheduleForm.duracaoMinutos && { duracaoMinutos: Number(scheduleForm.duracaoMinutos) }),
        ...(scheduleForm.prioridade && { prioridade: scheduleForm.prioridade }),
        ...(isReturnSelected && { consultaOrigemId: Number(scheduleForm.consultaOrigemId) }),
        ...(scheduleForm.convenioId && scheduleForm.convenioId !== 'none' && { convenioId: Number(scheduleForm.convenioId) }),
      };
      await consultasApi.schedule(payload);
      toast.success(isReturnSelected ? 'Retorno agendado com sucesso' : 'Consulta agendada com sucesso');
      setIsScheduleOpen(false);
      setScheduleForm(emptyScheduleForm());
      setPage(0);
      void refreshAfterMutation(0);
    } catch (err: any) {
      toast.error(extractApiError(err, 'Erro ao agendar consulta'));
    } finally {
      setScheduling(false);
    }
  };

  const runDirectTransition = async (
    apt: ConsultaListagem,
    action: () => Promise<unknown>,
    successMsg: string,
    fallbackErr: string,
  ) => {
    setActionLoadingId(apt.id);
    try {
      await action();
      toast.success(successMsg);
      void refreshAfterMutation(page);
    } catch (err: any) {
      toast.error(extractApiError(err, fallbackErr));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenCancel = (apt: ConsultaListagem) => {
    setCancelTarget(apt);
    setCancelMotivo('');
    setCanceladoPor('none');
    setIsCancelOpen(true);
  };

  const handleCancel = async () => {
    if (!cancelTarget || !cancelMotivo) {
      toast.error('Selecione o motivo do cancelamento');
      return;
    }
    setCancelling(true);
    try {
      const payload: ConsultaCancelamento = {
        idConsulta: cancelTarget.id,
        motivo: cancelMotivo,
        ...(canceladoPor !== 'none' && { canceladoPor }),
      };
      await consultasApi.cancel(payload);
      toast.success('Consulta cancelada com sucesso');
      setIsCancelOpen(false);
      setCancelTarget(null);
      void refreshAfterMutation(page);
    } catch (err: any) {
      toast.error(extractApiError(err, 'Erro ao cancelar consulta'));
    } finally {
      setCancelling(false);
    }
  };

  const handleOpenReschedule = (apt: ConsultaListagem) => {
    setRescheduleTarget(apt);
    setRescheduleForm({
      dateInput: '',
      timeInput: '',
      idMedico: apt.idMedico != null ? String(apt.idMedico) : '',
      medicoLabel: apt.nomeMedico,
      duracaoMinutos: apt.duracaoMinutos ? String(apt.duracaoMinutos) : '',
      solicitadoPor: 'CLINICA',
      motivo: '',
    });
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget || !rescheduleForm.dateInput || !rescheduleForm.timeInput) {
      toast.error('Informe a nova data e horário');
      return;
    }
    const isoData = `${rescheduleForm.dateInput}T${rescheduleForm.timeInput}:00`;
    if (new Date(isoData) <= new Date()) {
      toast.error('A nova data deve ser futura');
      return;
    }
    setRescheduling(true);
    try {
      const payload: ConsultaReagendamento = {
        novaData: isoData,
        solicitadoPor: rescheduleForm.solicitadoPor,
        ...(rescheduleForm.idMedico && { idMedico: Number(rescheduleForm.idMedico) }),
        ...(rescheduleForm.duracaoMinutos && { duracaoMinutos: Number(rescheduleForm.duracaoMinutos) }),
        ...(rescheduleForm.motivo.trim() && { motivo: rescheduleForm.motivo.trim() }),
      };
      await consultasApi.reagendar(rescheduleTarget.id, payload);
      toast.success('Consulta reagendada com sucesso');
      setRescheduleTarget(null);
      void refreshAfterMutation(page);
    } catch (err: any) {
      toast.error(extractApiError(err, 'Erro ao reagendar consulta'));
    } finally {
      setRescheduling(false);
    }
  };

  const handleOpenAbsence = (apt: ConsultaListagem) => {
    setAbsenceTarget(apt);
    setAbsenceObs('');
  };

  const handleMarkAbsence = async () => {
    if (!absenceTarget) return;
    setMarkingAbsence(true);
    try {
      await consultasApi.registrarAusencia(
        absenceTarget.id,
        absenceObs.trim() ? { observacao: absenceObs.trim() } : undefined,
      );
      toast.success('Ausência registrada com sucesso');
      setAbsenceTarget(null);
      void refreshAfterMutation(page);
    } catch (err: any) {
      toast.error(extractApiError(err, 'Erro ao registrar ausência'));
    } finally {
      setMarkingAbsence(false);
    }
  };

  const handleOpenHistory = async (apt: ConsultaListagem) => {
    setHistoryTarget(apt);
    setHistoryItems([]);
    setLoadingHistory(true);
    try {
      const items = await consultasApi.historico(apt.id);
      setHistoryItems(items);
    } catch (err: any) {
      toast.error(extractApiError(err, 'Erro ao carregar histórico da consulta'));
      setHistoryTarget(null);
    } finally {
      setLoadingHistory(false);
    }
  };

  const formatDateTime = (iso: string, endIso?: string) => {
    const d = new Date(iso);
    const startTime = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const timeRange = endIso
      ? `${startTime}–${new Date(endIso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
      : startTime;
    return {
      date: d.toLocaleDateString('pt-BR'),
      time: timeRange,
    };
  };

  const formatFullDateTime = (iso: string) =>
    new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

  const renderSlotPicker = (
    slotsData: HorariosDisponiveisDia | null,
    isLoading: boolean,
    selectedTime: string,
    onSelectTime: (hhmm: string) => void,
  ) => {
    if (isLoading) {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Calculando horários livres do médico...
        </div>
      );
    }
    if (!slotsData) return null;

    if (slotsData.bloqueado && slotsData.horarios.length === 0) {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{slotsData.motivoBloqueio || 'Médico sem horários disponíveis nesta data.'}</span>
        </div>
      );
    }

    const livresCount = slotsData.horarios.filter(s => s.disponivel).length;
    return (
      <div className="rounded-lg border border-border bg-muted/15 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-foreground flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-primary" />
            Horários disponíveis ({livresCount} livre{livresCount !== 1 ? 's' : ''} · {slotsData.duracaoMinutos} min)
          </span>
          {slotsData.motivoBloqueio && (
            <span className="text-amber-700">{slotsData.motivoBloqueio}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
          {slotsData.horarios.map(slot => {
            const hhmm = slot.inicio.slice(0, 5);
            const isSelected = selectedTime === hhmm;
            const title = slot.disponivel
              ? `Selecionar ${hhmm}–${slot.fim.slice(0, 5)}`
              : slot.motivoIndisponibilidade === 'BLOQUEADO'
                ? 'Bloqueado (ausência/feriado)'
                : slot.motivoIndisponibilidade === 'OCUPADO'
                  ? 'Horário já ocupado'
                  : 'Horário passado';
            return (
              <Button
                key={slot.inicio}
                type="button"
                size="sm"
                variant={isSelected ? 'default' : 'outline'}
                disabled={!slot.disponivel}
                title={title}
                onClick={() => onSelectTime(hhmm)}
                className="h-7 px-2.5 text-xs"
              >
                {hhmm}
              </Button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          icon={Calendar}
          title="Consultas"
          description="Agende, acompanhe a grade diária/semanal e gerencie o ciclo de atendimento"
          actionLabel="Nova consulta"
          onAction={allowWrite ? () => { setScheduleForm(emptyScheduleForm()); setIsScheduleOpen(true); } : undefined}
        />

        <Card className="border-border">
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-border bg-muted/30 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === 'LISTA' ? 'default' : 'ghost'}
                  onClick={() => setViewMode('LISTA')}
                  className="h-8 px-3"
                >
                  <List className="mr-1.5 h-4 w-4" />
                  Lista
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === 'DIA' ? 'default' : 'ghost'}
                  onClick={() => setViewMode('DIA')}
                  className="h-8 px-3"
                >
                  <CalendarDays className="mr-1.5 h-4 w-4" />
                  Dia
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === 'SEMANA' ? 'default' : 'ghost'}
                  onClick={() => setViewMode('SEMANA')}
                  className="h-8 px-3"
                >
                  <CalendarRange className="mr-1.5 h-4 w-4" />
                  Semana
                </Button>
              </div>

              {viewMode !== 'LISTA' && (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="calendarIncluirEncerradas"
                    checked={calendarIncluirEncerradas}
                    onCheckedChange={v => setCalendarIncluirEncerradas(Boolean(v))}
                  />
                  <Label htmlFor="calendarIncluirEncerradas" className="cursor-pointer text-xs text-muted-foreground">
                    Incluir canceladas / ausentes / reagendadas
                  </Label>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              {viewMode === 'LISTA' && (
                <>
                  <div className="flex-1">
                    <SearchInput
                      placeholder="Buscar por paciente ou médico..."
                      value={search}
                      onChange={handleSearchChange}
                    />
                  </div>
                  <div className="w-full lg:w-52">
                    <Label className="sr-only" htmlFor="statusFilter">Filtrar por status</Label>
                    <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                      <SelectTrigger id="statusFilter" aria-label="Filtrar por status">
                        <SelectValue placeholder="Filtrar por status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ATIVAS">Ativas na agenda (padrão)</SelectItem>
                        <SelectItem value="TODAS">Todas (inclui encerradas)</SelectItem>
                        {allStatusConsultas.map(status => (
                          <SelectItem key={status} value={status}>
                            {statusConsultaLabel[status]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {allowWrite && (
                <>
                  <div className="w-full lg:w-52">
                    <Label className="sr-only" htmlFor="especialidadeFilter">Filtrar por especialidade</Label>
                    <Select
                      value={especialidadeFilter}
                      onValueChange={v => { setEspecialidadeFilter(v); setPage(0); }}
                    >
                      <SelectTrigger id="especialidadeFilter" aria-label="Filtrar por especialidade">
                        <SelectValue placeholder="Todas especialidades" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todas especialidades</SelectItem>
                        {especialidades.map(esp => (
                          <SelectItem key={esp.id} value={String(esp.id)}>
                            {esp.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-full lg:w-60">
                    <Label className="sr-only" htmlFor="medicoFilter">Filtrar por médico</Label>
                    <AsyncCombobox<MedicoListagem>
                      id="medicoFilter"
                      ariaLabel="Filtrar por médico"
                      value={medicoFilter}
                      selectedLabel={medicoFilterLabel}
                      allowClear
                      clearValue="ALL"
                      clearLabel="Todos os médicos"
                      placeholder="Todos os médicos"
                      searchPlaceholder="Buscar médico..."
                      fetcher={(q, p) => medicosApi.list(p, 20, q ? { q } : undefined)}
                      getOptionValue={d => String(d.id)}
                      getOptionLabel={d => d.nome}
                      getOptionDescription={d => `${d.especialidade} · CRM ${d.crm}`}
                      onChange={(val, med) => {
                        setMedicoFilter(val);
                        setMedicoFilterLabel(med ? med.nome : '');
                        setPage(0);
                      }}
                    />
                  </div>
                </>
              )}
            </div>

            {viewMode === 'LISTA' && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="w-full sm:w-44">
                  <Label className="mb-1 block text-xs text-muted-foreground" htmlFor="dataInicioFilter">
                    Data inicial
                  </Label>
                  <Input
                    id="dataInicioFilter"
                    type="date"
                    value={dataInicioFilter}
                    onChange={e => { setDataInicioFilter(e.target.value); setPage(0); }}
                  />
                </div>
                <div className="w-full sm:w-44">
                  <Label className="mb-1 block text-xs text-muted-foreground" htmlFor="dataFimFilter">
                    Data final
                  </Label>
                  <Input
                    id="dataFimFilter"
                    type="date"
                    value={dataFimFilter}
                    onChange={e => { setDataFimFilter(e.target.value); setPage(0); }}
                  />
                </div>
                {hasActiveFilters && (
                  <Button type="button" variant="outline" size="sm" onClick={handleClearFilters}>
                    Limpar filtros
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>

        {viewMode !== 'LISTA' ? (
          agendaError ? (
            <ErrorState
              title="Não foi possível carregar a agenda do período"
              description={agendaError}
              onRetry={() => void fetchAgendaPeriodo()}
            />
          ) : (
            <AgendaCalendarView
            mode={viewMode}
            anchorDate={calendarAnchorDate}
            onNavigate={handleCalendarNavigate}
            agenda={agendaPeriodo}
            loading={loadingAgenda}
            allowWrite={allowWrite}
            isMedico={isMedico}
            actionLoadingId={actionLoadingId}
            onScheduleOnDate={dateIso => {
              setScheduleForm(emptyScheduleForm(dateIso));
              setIsScheduleOpen(true);
            }}
            onConfirmar={apt =>
              void runDirectTransition(apt, () => consultasApi.confirmar(apt.id), 'Consulta confirmada com sucesso', 'Erro ao confirmar consulta')
            }
            onCheckIn={apt =>
              void runDirectTransition(apt, () => consultasApi.checkIn(apt.id), 'Check-in registrado com sucesso', 'Erro ao registrar check-in')
            }
            onIniciar={apt =>
              void runDirectTransition(apt, () => consultasApi.iniciar(apt.id), 'Atendimento iniciado', 'Erro ao iniciar atendimento')
            }
            onConcluir={apt =>
              void runDirectTransition(apt, () => consultasApi.concluir(apt.id), 'Atendimento concluído', 'Erro ao concluir atendimento')
            }
            onReschedule={handleOpenReschedule}
            onAbsence={handleOpenAbsence}
            onCancel={handleOpenCancel}
            onHistory={handleOpenHistory}
          />
          )
        ) : loading ? (
          <LoadingState message="Carregando consultas..." />
        ) : loadError ? (
          <ErrorState
            title="Não foi possível carregar as consultas"
            description={loadError}
            onRetry={() => void fetchAppointments(page, statusFilter, debouncedSearch, medicoFilter, especialidadeFilter, dataInicioFilter, dataFimFilter)}
          />
        ) : appointments.length > 0 ? (
          <Card className="border-border overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Paciente</TableHead>
                    <TableHead>Médico</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Horário</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Prioridade</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appointments.map((apt) => {
                    const { date, time } = formatDateTime(apt.dataHora, apt.dataHoraFim);
                    const status: StatusConsulta = apt.status ?? 'AGENDADA';
                    const busy = actionLoadingId === apt.id;
                    const canConfirm = allowWrite && status === 'AGENDADA';
                    const canCheckIn = allowWrite && (status === 'AGENDADA' || status === 'CONFIRMADA');
                    const canRescheduleOrCancel =
                      allowWrite && (status === 'AGENDADA' || status === 'CONFIRMADA' || status === 'CHECK_IN');
                    const canMarkAbsence =
                      allowWrite && (status === 'AGENDADA' || status === 'CONFIRMADA') && isTodayOrPast(apt.dataHora);
                    const canStart = isMedico && status === 'CHECK_IN';
                    const canFinish = isMedico && status === 'EM_ATENDIMENTO';

                    return (
                      <TableRow key={apt.id}>
                        <TableCell className="font-medium">{apt.nomePaciente}</TableCell>
                        <TableCell>{apt.nomeMedico}</TableCell>
                        <TableCell>{date}</TableCell>
                        <TableCell className="whitespace-nowrap">{time}</TableCell>
                        <TableCell>
                          <Badge variant={statusConsultaBadge[status]}>
                            {statusConsultaLabel[status]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={prioridadeBadge[apt.prioridade]}>
                            {prioridadeLabel[apt.prioridade]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div>
                            {apt.tipo === 'RETORNO' && apt.consultaOrigemId
                              ? `Retorno (#${apt.consultaOrigemId})`
                              : tipoLabel[apt.tipo] ?? apt.tipo}
                          </div>
                          {apt.consultaReagendadaDeId && (
                            <p className="text-xs text-muted-foreground">
                              Reagendada de #{apt.consultaReagendadaDeId}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {canConfirm && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Confirmar consulta"
                                title="Confirmar consulta"
                                onClick={() =>
                                  runDirectTransition(
                                    apt,
                                    () => consultasApi.confirmar(apt.id),
                                    'Consulta confirmada com sucesso',
                                    'Erro ao confirmar consulta',
                                  )
                                }
                              >
                                <CheckCircle2 className="h-4 w-4 text-green-600" />
                              </Button>
                            )}
                            {canCheckIn && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Registrar check-in"
                                title="Registrar check-in"
                                onClick={() =>
                                  runDirectTransition(
                                    apt,
                                    () => consultasApi.checkIn(apt.id),
                                    'Check-in registrado com sucesso',
                                    'Erro ao registrar check-in',
                                  )
                                }
                              >
                                <LogIn className="h-4 w-4 text-amber-600" />
                              </Button>
                            )}
                            {isMedico && (apt.status === 'CHECK_IN' || apt.status === 'EM_ATENDIMENTO' || apt.status === 'CONCLUIDA') && (
                              <Link href={`/appointments/${apt.id}/attend`}>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Abrir atendimento"
                                  title="Abrir workspace de atendimento"
                                >
                                  <Stethoscope className="h-4 w-4 text-primary" />
                                </Button>
                              </Link>
                            )}
                            {canStart && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Iniciar atendimento"
                                title="Iniciar atendimento"
                                onClick={() =>
                                  runDirectTransition(
                                    apt,
                                    () => consultasApi.iniciar(apt.id),
                                    'Atendimento iniciado',
                                    'Erro ao iniciar atendimento',
                                  )
                                }
                              >
                                <Play className="h-4 w-4 text-blue-600" />
                              </Button>
                            )}
                            {canFinish && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Concluir atendimento"
                                title="Concluir atendimento"
                                onClick={() =>
                                  runDirectTransition(
                                    apt,
                                    () => consultasApi.concluir(apt.id),
                                    'Atendimento concluído',
                                    'Erro ao concluir atendimento',
                                  )
                                }
                              >
                                <CheckCheck className="h-4 w-4 text-green-600" />
                              </Button>
                            )}
                            {canRescheduleOrCancel && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Reagendar consulta"
                                title="Reagendar consulta"
                                onClick={() => handleOpenReschedule(apt)}
                              >
                                <CalendarClock className="h-4 w-4 text-primary" />
                              </Button>
                            )}
                            {canMarkAbsence && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Registrar ausência"
                                title="Registrar ausência"
                                onClick={() => handleOpenAbsence(apt)}
                              >
                                <UserX className="h-4 w-4 text-orange-600" />
                              </Button>
                            )}
                            {canRescheduleOrCancel && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label="Cancelar consulta"
                                onClick={() => handleOpenCancel(apt)}
                                title="Cancelar consulta"
                              >
                                <XCircle className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label="Ver histórico"
                              title="Ver histórico de status"
                              onClick={() => handleOpenHistory(apt)}
                            >
                              <History className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-6 py-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage(p => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Anterior
                </Button>
                <span className="text-sm text-muted-foreground">
                  Página {page + 1} de {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage(p => p + 1)}
                >
                  Próxima
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <EmptyState
            icon={Calendar}
            title="Nenhuma consulta encontrada"
            description={search || statusFilter !== 'ATIVAS' ? 'Nenhum resultado para os filtros aplicados.' : 'Agende a primeira consulta para começar.'}
            actionLabel={allowWrite ? 'Nova consulta' : undefined}
            onAction={allowWrite ? () => { setScheduleForm(emptyScheduleForm()); setIsScheduleOpen(true); } : undefined}
          />
        )}
      </div>

      {/* Schedule Modal */}
      <Dialog open={isScheduleOpen} onOpenChange={setIsScheduleOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova Consulta</DialogTitle>
            <DialogDescription>Preencha os dados para agendar uma consulta ou retorno</DialogDescription>
          </DialogHeader>

          <div className="space-y-8">
            <div>
              <h3 className="text-sm font-semibold mb-5 text-foreground">Dados da Consulta</h3>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label className="mb-1.5 block" htmlFor="idPaciente">Paciente *</Label>
                  <AsyncCombobox<PacienteListagem>
                    id="idPaciente"
                    ariaLabel="Paciente"
                    value={scheduleForm.idPaciente}
                    selectedLabel={scheduleForm.pacienteLabel}
                    placeholder="Selecione um paciente"
                    searchPlaceholder="Buscar paciente por nome ou CPF..."
                    emptyMessage="Nenhum paciente encontrado."
                    fetcher={(q, p) => pacientesApi.list(p, 20, q)}
                    getOptionValue={pat => String(pat.id)}
                    getOptionLabel={pat => `${pat.nome} — CPF: ${pat.cpf}`}
                    onChange={handlePacienteChange}
                  />
                </div>

                <div className="sm:col-span-2">
                  <Label className="mb-1.5 block" htmlFor="consultaOrigemId">
                    Retorno de consulta concluída (opcional — em até 30 dias)
                  </Label>
                  <Select
                    value={scheduleForm.consultaOrigemId || 'none'}
                    onValueChange={handleConsultaOrigemChange}
                    disabled={!scheduleForm.idPaciente}
                  >
                    <SelectTrigger id="consultaOrigemId">
                      <SelectValue
                        placeholder={
                          !scheduleForm.idPaciente
                            ? 'Selecione o paciente primeiro'
                            : 'Consulta normal (sem vínculo de retorno)'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Consulta normal (sem vínculo de retorno)</SelectItem>
                      {eligibleOriginConsultas.map(origem => {
                        const { date, time } = formatDateTime(origem.dataHora);
                        return (
                          <SelectItem key={origem.id} value={String(origem.id)}>
                            Consulta #{origem.id} — {origem.nomeMedico} ({date} às {time})
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <Label className="mb-1.5 block" htmlFor="idMedico">
                    Médico {isReturnSelected ? '(vinculado à consulta original)' : '(opcional — se não informado, o sistema escolhe)'}
                  </Label>
                  <AsyncCombobox<MedicoListagem>
                    id="idMedico"
                    ariaLabel="Médico"
                    value={scheduleForm.idMedico}
                    selectedLabel={scheduleForm.medicoLabel}
                    disabled={isReturnSelected}
                    allowClear
                    clearValue="none"
                    clearLabel="Qualquer médico disponível"
                    placeholder="Qualquer médico disponível"
                    searchPlaceholder="Buscar médico por nome, CRM ou especialidade..."
                    emptyMessage="Nenhum médico encontrado."
                    fetcher={(q, p) => medicosApi.list(p, 20, q ? { q } : undefined)}
                    getOptionValue={doc => String(doc.id)}
                    getOptionLabel={doc => `${doc.nome} — ${doc.especialidade} (CRM ${doc.crm})`}
                    getOptionDescription={doc => `Duração padrão: ${doc.duracaoConsultaMinutos ?? 30} min`}
                    onChange={(v, doc) =>
                      setScheduleForm(p => ({
                        ...p,
                        idMedico: v,
                        medicoLabel: doc ? `${doc.nome} — ${doc.especialidade} (CRM ${doc.crm})` : '',
                        duracaoMinutos: doc?.duracaoConsultaMinutos ? String(doc.duracaoConsultaMinutos) : '',
                      }))
                    }
                  />
                  {isReturnSelected && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Retorno vinculado automaticamente ao médico da consulta original.
                    </p>
                  )}
                </div>

                <div>
                  <Label className="mb-1.5 block" htmlFor="dateInput">Data *</Label>
                  <Input
                    id="dateInput"
                    type="date"
                    value={scheduleForm.dateInput}
                    onChange={e => setScheduleForm(p => ({ ...p, dateInput: e.target.value }))}
                  />
                </div>
                <div>
                  <Label className="mb-1.5 block" htmlFor="timeInput">Hora * (07:00 – 18:45)</Label>
                  <Input
                    id="timeInput"
                    type="time"
                    value={scheduleForm.timeInput}
                    onChange={e => setScheduleForm(p => ({ ...p, timeInput: e.target.value }))}
                    min="07:00"
                    max="18:45"
                  />
                </div>

                {(loadingScheduleSlots || scheduleSlots) && (
                  <div className="sm:col-span-2">
                    {renderSlotPicker(
                      scheduleSlots,
                      loadingScheduleSlots,
                      scheduleForm.timeInput,
                      hhmm => setScheduleForm(p => ({ ...p, timeInput: hhmm })),
                    )}
                  </div>
                )}

                <div>
                  <Label className="mb-1.5 block" htmlFor="duracaoMinutos">Duração (opcional)</Label>
                  <Select
                    value={scheduleForm.duracaoMinutos || 'default'}
                    onValueChange={v => setScheduleForm(p => ({ ...p, duracaoMinutos: v === 'default' ? '' : v }))}
                  >
                    <SelectTrigger id="duracaoMinutos">
                      <SelectValue placeholder="Padrão do médico (30 min)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Padrão do médico</SelectItem>
                      {[15, 20, 30, 40, 45, 60, 90, 120].map(min => (
                        <SelectItem key={min} value={String(min)}>
                          {min} minutos
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="mb-1.5 block" htmlFor="prioridade">Prioridade</Label>
                  <Select
                    value={scheduleForm.prioridade}
                    onValueChange={v => setScheduleForm(p => ({ ...p, prioridade: v as Prioridade }))}
                  >
                    <SelectTrigger id="prioridade">
                      <SelectValue placeholder="Rotina (padrão)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ROTINA">Rotina</SelectItem>
                      <SelectItem value="PRIORITARIO">Prioritário</SelectItem>
                      <SelectItem value="URGENCIA">Urgência</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <Label className="mb-1.5 block" htmlFor="convenioId">Convênio</Label>
                  <Select
                    value={scheduleForm.convenioId}
                    onValueChange={v => setScheduleForm(p => ({ ...p, convenioId: v }))}
                  >
                    <SelectTrigger id="convenioId">
                      <SelectValue placeholder="Particular (sem convênio)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Particular</SelectItem>
                      {convenios.map(c => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setIsScheduleOpen(false)} disabled={scheduling}>
                Cancelar
              </Button>
              <Button onClick={handleSchedule} disabled={scheduling}>
                {scheduling ? 'Agendando...' : 'Agendar Consulta'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Modal */}
      <Dialog open={isCancelOpen} onOpenChange={setIsCancelOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Cancelar Consulta</DialogTitle>
            <DialogDescription>
              {cancelTarget && (
                <>Consulta de <strong>{cancelTarget.nomePaciente}</strong> com <strong>{cancelTarget.nomeMedico}</strong></>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="mb-1.5 block" htmlFor="motivo">Motivo do cancelamento *</Label>
              <Select
                value={cancelMotivo}
                onValueChange={v => setCancelMotivo(v as MotivoCancelamento)}
              >
                <SelectTrigger id="motivo">
                  <SelectValue placeholder="Selecione o motivo" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(motivoLabel) as MotivoCancelamento[]).map(m => (
                    <SelectItem key={m} value={m}>
                      {motivoLabel[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-1.5 block" htmlFor="canceladoPor">Solicitado por (opcional)</Label>
              <Select
                value={canceladoPor}
                onValueChange={v => setCanceladoPor(v as CanceladoPor | 'none')}
              >
                <SelectTrigger id="canceladoPor">
                  <SelectValue placeholder="Não informado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não informado</SelectItem>
                  {(Object.keys(canceladoPorLabel) as CanceladoPor[]).map(origem => (
                    <SelectItem key={origem} value={origem}>
                      {canceladoPorLabel[origem]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Cancelamentos solicitados pelo paciente exigem antecedência mínima de 24h; cancelamentos pela clínica ou médico não possuem restrição de prazo.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t">
              <Button variant="outline" onClick={() => setIsCancelOpen(false)} disabled={cancelling}>
                Voltar
              </Button>
              <Button variant="destructive" onClick={handleCancel} disabled={cancelling}>
                {cancelling ? 'Cancelando...' : 'Confirmar Cancelamento'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reschedule Modal */}
      <Dialog open={!!rescheduleTarget} onOpenChange={open => { if (!open && !rescheduling) setRescheduleTarget(null); }}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reagendar Consulta #{rescheduleTarget?.id}</DialogTitle>
            <DialogDescription>
              {rescheduleTarget && (
                <>Remarcar consulta de <strong>{rescheduleTarget.nomePaciente}</strong> com vínculo histórico</>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block" htmlFor="rescheduleDate">Nova data *</Label>
                <Input
                  id="rescheduleDate"
                  type="date"
                  value={rescheduleForm.dateInput}
                  onChange={e => setRescheduleForm(p => ({ ...p, dateInput: e.target.value }))}
                />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="rescheduleTime">Novo horário * (07:00 – 18:45)</Label>
                <Input
                  id="rescheduleTime"
                  type="time"
                  value={rescheduleForm.timeInput}
                  onChange={e => setRescheduleForm(p => ({ ...p, timeInput: e.target.value }))}
                  min="07:00"
                  max="18:45"
                />
              </div>
            </div>

            {(loadingRescheduleSlots || rescheduleSlots) &&
              renderSlotPicker(
                rescheduleSlots,
                loadingRescheduleSlots,
                rescheduleForm.timeInput,
                hhmm => setRescheduleForm(p => ({ ...p, timeInput: hhmm })),
              )}

            <div>
              <Label className="mb-1.5 block" htmlFor="rescheduleMedico">
                Médico {rescheduleTarget?.tipo === 'RETORNO' ? '(fixo para retorno)' : ''}
              </Label>
              <AsyncCombobox<MedicoListagem>
                id="rescheduleMedico"
                ariaLabel="Médico do reagendamento"
                value={rescheduleForm.idMedico}
                selectedLabel={rescheduleForm.medicoLabel}
                disabled={rescheduleTarget?.tipo === 'RETORNO'}
                placeholder="Manter médico atual"
                searchPlaceholder="Buscar médico..."
                fetcher={(q, p) => medicosApi.list(p, 20, q ? { q } : undefined)}
                getOptionValue={doc => String(doc.id)}
                getOptionLabel={doc => `${doc.nome} — ${doc.especialidade}`}
                onChange={(v, doc) =>
                  setRescheduleForm(p => ({
                    ...p,
                    idMedico: v,
                    medicoLabel: doc ? `${doc.nome} — ${doc.especialidade}` : '',
                  }))
                }
              />
            </div>

            <div>
              <Label className="mb-1.5 block" htmlFor="rescheduleSolicitadoPor">Solicitado por *</Label>
              <Select
                value={rescheduleForm.solicitadoPor}
                onValueChange={v => setRescheduleForm(p => ({ ...p, solicitadoPor: v as CanceladoPor }))}
              >
                <SelectTrigger id="rescheduleSolicitadoPor">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLINICA">Clínica (sem restrição de 24h)</SelectItem>
                  <SelectItem value="PACIENTE">Paciente (exige 24h de antecedência)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-1.5 block" htmlFor="rescheduleMotivo">Motivo (opcional)</Label>
              <Input
                id="rescheduleMotivo"
                value={rescheduleForm.motivo}
                onChange={e => setRescheduleForm(p => ({ ...p, motivo: e.target.value }))}
                placeholder="Ex: Ajuste de agenda médica"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t">
              <Button variant="outline" onClick={() => setRescheduleTarget(null)} disabled={rescheduling}>
                Voltar
              </Button>
              <Button onClick={handleReschedule} disabled={rescheduling}>
                {rescheduling ? 'Reagendando...' : 'Confirmar Reagendamento'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Absence Modal */}
      <Dialog open={!!absenceTarget} onOpenChange={open => { if (!open && !markingAbsence) setAbsenceTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar Ausência</DialogTitle>
            <DialogDescription>
              {absenceTarget && (
                <>Marcar falta para <strong>{absenceTarget.nomePaciente}</strong> na consulta #{absenceTarget.id}</>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="mb-1.5 block" htmlFor="absenceObs">Observação (opcional)</Label>
              <Input
                id="absenceObs"
                value={absenceObs}
                onChange={e => setAbsenceObs(e.target.value)}
                placeholder="Ex: Não compareceu após 20 minutos"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t">
              <Button variant="outline" onClick={() => setAbsenceTarget(null)} disabled={markingAbsence}>
                Voltar
              </Button>
              <Button variant="destructive" onClick={handleMarkAbsence} disabled={markingAbsence}>
                {markingAbsence ? 'Registrando...' : 'Confirmar Ausência'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* History Modal */}
      <Dialog open={!!historyTarget} onOpenChange={open => { if (!open) setHistoryTarget(null); }}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Histórico da Consulta #{historyTarget?.id}</DialogTitle>
            <DialogDescription>
              {historyTarget && (
                <>Trilha de status de <strong>{historyTarget.nomePaciente}</strong> com <strong>{historyTarget.nomeMedico}</strong></>
              )}
            </DialogDescription>
          </DialogHeader>

          {loadingHistory ? (
            <div className="py-8 text-center text-muted-foreground">Carregando histórico...</div>
          ) : historyItems.length > 0 ? (
            <ol className="space-y-3">
              {historyItems.map(item => (
                <li key={item.id} className="rounded-lg border border-border bg-muted/20 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {item.statusAnterior && (
                        <>
                          <Badge variant={statusConsultaBadge[item.statusAnterior]}>
                            {statusConsultaLabel[item.statusAnterior]}
                          </Badge>
                          <span className="text-muted-foreground">→</span>
                        </>
                      )}
                      <Badge variant={statusConsultaBadge[item.statusNovo]}>
                        {statusConsultaLabel[item.statusNovo]}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatFullDateTime(item.alteradoEm)}
                    </span>
                  </div>
                  {item.motivo && (
                    <p className="mt-2 text-foreground">{item.motivo}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    Responsável: {item.usuarioLogin || 'Sistema'}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Nenhum registro de transição encontrado para esta consulta.
            </div>
          )}

          <div className="flex justify-end pt-2 border-t">
            <Button variant="outline" onClick={() => setHistoryTarget(null)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
