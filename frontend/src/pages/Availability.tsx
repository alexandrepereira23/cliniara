import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { AsyncCombobox } from '@/components/AsyncCombobox';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar, CalendarOff, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { disponibilidadeApi } from '@/api/disponibilidade';
import { bloqueiosAgendaApi } from '@/api/bloqueiosAgenda';
import { medicosApi } from '@/api/medicos';
import { useAuth } from '@/hooks/useAuth';
import { canWrite } from '@/lib/rbac';
import { extractApiError } from '@/lib/utils';
import type {
  BloqueioAgendaListagem,
  DiaSemana,
  DisponibilidadeListagem,
  MedicoListagem,
  TipoBloqueioAgenda,
} from '@/types/api';

const DIA_LABELS: Record<DiaSemana, string> = {
  MONDAY: 'Segunda-feira',
  TUESDAY: 'Terça-feira',
  WEDNESDAY: 'Quarta-feira',
  THURSDAY: 'Quinta-feira',
  FRIDAY: 'Sexta-feira',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
};

const DIAS_SEMANA: DiaSemana[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const DIA_ORDER: Record<DiaSemana, number> = {
  MONDAY: 0, TUESDAY: 1, WEDNESDAY: 2, THURSDAY: 3, FRIDAY: 4, SATURDAY: 5, SUNDAY: 6,
};

const TIPO_BLOQUEIO_LABELS: Record<TipoBloqueioAgenda, string> = {
  FERIAS: 'Férias',
  FERIADO: 'Feriado',
  CONGRESSO: 'Congresso',
  AUSENCIA: 'Ausência médica',
  BLOQUEIO_CLINICA: 'Bloqueio da clínica',
  OUTROS: 'Outros',
};

const TIPOS_BLOQUEIO_MEDICO: TipoBloqueioAgenda[] = ['FERIAS', 'CONGRESSO', 'AUSENCIA', 'OUTROS'];
const TIPOS_BLOQUEIO_TODOS: TipoBloqueioAgenda[] = [
  'FERIAS',
  'FERIADO',
  'CONGRESSO',
  'AUSENCIA',
  'BLOQUEIO_CLINICA',
  'OUTROS',
];

function formatDateTimeRange(inicioIso: string, fimIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  return `${fmt(inicioIso)} até ${fmt(fimIso)}`;
}

export default function Availability() {
  const { user } = useAuth();
  const allowWrite = canWrite(user?.role);
  const isMedico = user?.role === 'ROLE_MEDICO';
  const canManageBlocks = allowWrite || isMedico;

  const [activeTab, setActiveTab] = useState<'grade' | 'bloqueios'>('grade');

  // --- Aba 1: Grade semanal ---
  const [selectedMedico, setSelectedMedico] = useState<MedicoListagem | null>(null);
  const [selectedMedicoId, setSelectedMedicoId] = useState<number | null>(null);
  const [slots, setSlots] = useState<DisponibilidadeListagem[]>([]);
  const [loading, setLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [diaSemana, setDiaSemana] = useState<DiaSemana>('MONDAY');
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaFim, setHoraFim] = useState('18:00');
  const [saving, setSaving] = useState(false);

  // --- Aba 2: Bloqueios pontuais ---
  const [bloqueios, setBloqueios] = useState<BloqueioAgendaListagem[]>([]);
  const [loadingBloqueios, setLoadingBloqueios] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [bloqueiosError, setBloqueiosError] = useState<string | null>(null);
  const [bloqueiosPage, setBloqueiosPage] = useState(0);
  const [bloqueiosTotalPages, setBloqueiosTotalPages] = useState(0);
  const [filterBloqueioMedicoId, setFilterBloqueioMedicoId] = useState('');
  const [filterBloqueioMedicoLabel, setFilterBloqueioMedicoLabel] = useState('');
  const [filterApenasGlobais, setFilterApenasGlobais] = useState(false);

  const [isBloqueioModalOpen, setIsBloqueioModalOpen] = useState(false);
  const [bloqueioGlobal, setBloqueioGlobal] = useState(false);
  const [bloqueioMedicoId, setBloqueioMedicoId] = useState('');
  const [bloqueioMedicoLabel, setBloqueioMedicoLabel] = useState('');
  const [bloqueioDataInicio, setBloqueioDataInicio] = useState('');
  const [bloqueioHoraInicio, setBloqueioHoraInicio] = useState('07:00');
  const [bloqueioDataFim, setBloqueioDataFim] = useState('');
  const [bloqueioHoraFim, setBloqueioHoraFim] = useState('19:00');
  const [bloqueioTipo, setBloqueioTipo] = useState<TipoBloqueioAgenda>('AUSENCIA');
  const [bloqueioMotivo, setBloqueioMotivo] = useState('');
  const [savingBloqueio, setSavingBloqueio] = useState(false);

  const fetchSlots = useCallback((medicoId: number) => {
    setLoading(true);
    setSlotsError(null);
    disponibilidadeApi.list(medicoId)
      .then(data =>
        setSlots([...data].sort((a, b) => DIA_ORDER[a.diaSemana] - DIA_ORDER[b.diaSemana]))
      )
      .catch(err => {
        const msg = extractApiError(err, 'Erro ao carregar disponibilidade');
        setSlotsError(msg);
        toast.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  // Para ROLE_MEDICO, carrega automaticamente o próprio perfil de médico para exibir sua grade
  useEffect(() => {
    if (!isMedico) return;
    medicosApi.list(0, 1)
      .then(res => {
        const proprio = res.content[0];
        if (proprio) {
          setSelectedMedico(proprio);
          setSelectedMedicoId(proprio.id);
          fetchSlots(proprio.id);
        }
      })
      .catch(() => {});
  }, [isMedico, fetchSlots]);

  const fetchBloqueios = useCallback(async (p = bloqueiosPage) => {
    setLoadingBloqueios(true);
    setBloqueiosError(null);
    try {
      const result = await bloqueiosAgendaApi.list(p, 20, {
        ...(!isMedico && filterBloqueioMedicoId ? { medicoId: Number(filterBloqueioMedicoId) } : {}),
        ...(!isMedico && filterApenasGlobais ? { apenasGlobais: true } : {}),
      });
      setBloqueios(result.content);
      setBloqueiosTotalPages(result.totalPages);
    } catch (err) {
      const msg = extractApiError(err, 'Erro ao carregar bloqueios de agenda');
      setBloqueiosError(msg);
      toast.error(msg);
    } finally {
      setLoadingBloqueios(false);
    }
  }, [bloqueiosPage, isMedico, filterBloqueioMedicoId, filterApenasGlobais]);

  useEffect(() => {
    if (activeTab === 'bloqueios') {
      void fetchBloqueios(bloqueiosPage);
    }
  }, [activeTab, bloqueiosPage, fetchBloqueios]);

  const handleOpenModal = () => {
    setDiaSemana('MONDAY');
    setHoraInicio('08:00');
    setHoraFim('18:00');
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!selectedMedicoId) return;
    if (horaInicio >= horaFim) {
      toast.error('Hora de início deve ser anterior à hora de fim');
      return;
    }
    setSaving(true);
    try {
      await disponibilidadeApi.create(selectedMedicoId, {
        diaSemana,
        horaInicio: horaInicio + ':00',
        horaFim: horaFim + ':00',
      });
      toast.success('Horário cadastrado');
      setIsModalOpen(false);
      fetchSlots(selectedMedicoId);
    } catch (err: any) {
      toast.error(extractApiError(err, 'Erro ao cadastrar horário'));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (slotId: number) => {
    if (!selectedMedicoId) return;
    try {
      await disponibilidadeApi.remove(selectedMedicoId, slotId);
      toast.success('Horário removido');
      setSlots(prev => prev.filter(s => s.id !== slotId));
    } catch {
      toast.error('Erro ao remover horário');
    }
  };

  const handleOpenBloqueioModal = () => {
    setBloqueioGlobal(false);
    setBloqueioMedicoId(selectedMedicoId ? String(selectedMedicoId) : '');
    setBloqueioMedicoLabel(selectedMedico ? `${selectedMedico.nome} — ${selectedMedico.especialidade}` : '');
    setBloqueioDataInicio('');
    setBloqueioHoraInicio('07:00');
    setBloqueioDataFim('');
    setBloqueioHoraFim('19:00');
    setBloqueioTipo(isMedico ? 'AUSENCIA' : 'FERIAS');
    setBloqueioMotivo('');
    setIsBloqueioModalOpen(true);
  };

  const handleSaveBloqueio = async () => {
    if (!bloqueioDataInicio || !bloqueioDataFim || !bloqueioHoraInicio || !bloqueioHoraFim || !bloqueioMotivo.trim()) {
      toast.error('Preencha datas, horários e motivo do bloqueio');
      return;
    }
    if (!isMedico && !bloqueioGlobal && !bloqueioMedicoId) {
      toast.error('Selecione o médico ou marque como bloqueio global da clínica');
      return;
    }
    const inicio = `${bloqueioDataInicio}T${bloqueioHoraInicio}:00`;
    const fim = `${bloqueioDataFim}T${bloqueioHoraFim}:00`;
    if (new Date(inicio) >= new Date(fim)) {
      toast.error('A data/hora de início deve ser anterior à data/hora de fim');
      return;
    }

    setSavingBloqueio(true);
    try {
      await bloqueiosAgendaApi.create({
        medicoId: isMedico ? (selectedMedicoId ?? undefined) : (bloqueioGlobal ? null : Number(bloqueioMedicoId)),
        inicio,
        fim,
        tipo: bloqueioTipo,
        motivo: bloqueioMotivo.trim(),
      });
      toast.success('Bloqueio de agenda cadastrado com sucesso');
      setIsBloqueioModalOpen(false);
      setBloqueiosPage(0);
      void fetchBloqueios(0);
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao cadastrar bloqueio de agenda'));
    } finally {
      setSavingBloqueio(false);
    }
  };

  const handleRemoveBloqueio = async (id: number) => {
    try {
      await bloqueiosAgendaApi.remove(id);
      toast.success('Bloqueio removido');
      setBloqueios(prev => prev.filter(b => b.id !== id));
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao remover bloqueio'));
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          icon={Calendar}
          title="Disponibilidade e Bloqueios"
          description="Gerencie a grade semanal de atendimento dos médicos, férias, ausências e feriados"
          actionLabel={
            activeTab === 'grade'
              ? (allowWrite && selectedMedicoId ? 'Novo horário' : undefined)
              : (canManageBlocks ? 'Novo bloqueio' : undefined)
          }
          onAction={
            activeTab === 'grade'
              ? (allowWrite && selectedMedicoId ? handleOpenModal : undefined)
              : (canManageBlocks ? handleOpenBloqueioModal : undefined)
          }
        />

        <Tabs value={activeTab} onValueChange={v => setActiveTab(v as 'grade' | 'bloqueios')}>
          <TabsList>
            <TabsTrigger value="grade">Grade semanal</TabsTrigger>
            <TabsTrigger value="bloqueios">Bloqueios pontuais e feriados</TabsTrigger>
          </TabsList>

          {/* ABA 1: GRADE SEMANAL */}
          <TabsContent value="grade" className="space-y-6 mt-4">
            {!isMedico && (
              <Card className="border-border p-6">
                <div className="max-w-md">
                  <Label className="mb-1.5 block" htmlFor="availabilityMedico">Selecionar médico</Label>
                  <AsyncCombobox<MedicoListagem>
                    id="availabilityMedico"
                    ariaLabel="Selecionar médico"
                    value={selectedMedicoId ? String(selectedMedicoId) : ''}
                    selectedLabel={selectedMedico ? `${selectedMedico.nome} — ${selectedMedico.especialidade}` : ''}
                    placeholder="Selecione um médico..."
                    searchPlaceholder="Buscar médico por nome, CRM ou especialidade..."
                    emptyMessage="Nenhum médico encontrado."
                    fetcher={(q, p) => medicosApi.list(p, 20, q ? { q } : undefined)}
                    getOptionValue={m => String(m.id)}
                    getOptionLabel={m => `${m.nome} — ${m.especialidade}`}
                    getOptionDescription={m => `CRM ${m.crm} · Duração padrão: ${m.duracaoConsultaMinutos ?? 30} min`}
                    onChange={(val, med) => {
                      const id = Number(val);
                      setSelectedMedico(med ?? null);
                      setSelectedMedicoId(id || null);
                      if (id) fetchSlots(id);
                    }}
                  />
                </div>
              </Card>
            )}

            {!selectedMedicoId ? (
              <EmptyState
                icon={Calendar}
                title="Selecione um médico"
                description="Escolha um médico acima para visualizar ou gerenciar os horários."
              />
            ) : loading ? (
              <LoadingState message="Carregando horários..." />
            ) : slotsError ? (
              <ErrorState
                title="Não foi possível carregar os horários"
                description={slotsError}
                onRetry={() => selectedMedicoId && fetchSlots(selectedMedicoId)}
              />
            ) : slots.length > 0 ? (
              <Card className="border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Dia da semana</TableHead>
                        <TableHead>Início</TableHead>
                        <TableHead>Fim</TableHead>
                        {allowWrite && <TableHead>Ações</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {slots.map(slot => (
                        <TableRow key={slot.id}>
                          <TableCell className="font-medium">{DIA_LABELS[slot.diaSemana]}</TableCell>
                          <TableCell>{slot.horaInicio.slice(0, 5)}</TableCell>
                          <TableCell>{slot.horaFim.slice(0, 5)}</TableCell>
                          {allowWrite && (
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Remover horário"
                                onClick={() => handleRemove(slot.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            ) : (
              <EmptyState
                icon={Calendar}
                title="Nenhum horário cadastrado"
                description={`${selectedMedico?.nome ?? 'Este médico'} não possui horários de disponibilidade cadastrados.`}
                actionLabel={allowWrite ? 'Novo horário' : undefined}
                onAction={allowWrite ? handleOpenModal : undefined}
              />
            )}
          </TabsContent>

          {/* ABA 2: BLOQUEIOS PONTUAIS */}
          <TabsContent value="bloqueios" className="space-y-6 mt-4">
            {!isMedico && (
              <Card className="border-border p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                  <div className="w-full sm:max-w-sm">
                    <Label className="mb-1.5 block" htmlFor="filterBloqueioMedico">Filtrar por médico</Label>
                    <AsyncCombobox<MedicoListagem>
                      id="filterBloqueioMedico"
                      ariaLabel="Filtrar bloqueios por médico"
                      value={filterBloqueioMedicoId}
                      selectedLabel={filterBloqueioMedicoLabel}
                      allowClear
                      clearValue=""
                      clearLabel="Todos os médicos e feriados"
                      placeholder="Todos os médicos e feriados"
                      searchPlaceholder="Buscar médico..."
                      fetcher={(q, p) => medicosApi.list(p, 20, q ? { q } : undefined)}
                      getOptionValue={m => String(m.id)}
                      getOptionLabel={m => `${m.nome} — ${m.especialidade}`}
                      onChange={(val, med) => {
                        setFilterBloqueioMedicoId(val);
                        setFilterBloqueioMedicoLabel(med ? `${med.nome} — ${med.especialidade}` : '');
                        setBloqueiosPage(0);
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-2 pb-2">
                    <Checkbox
                      id="filterApenasGlobais"
                      checked={filterApenasGlobais}
                      onCheckedChange={checked => {
                        setFilterApenasGlobais(Boolean(checked));
                        setBloqueiosPage(0);
                      }}
                    />
                    <Label htmlFor="filterApenasGlobais" className="cursor-pointer text-sm">
                      Apenas feriados / bloqueios globais
                    </Label>
                  </div>
                </div>
              </Card>
            )}

            {loadingBloqueios ? (
              <LoadingState message="Carregando bloqueios..." />
            ) : bloqueiosError ? (
              <ErrorState
                title="Não foi possível carregar os bloqueios de agenda"
                description={bloqueiosError}
                onRetry={() => void fetchBloqueios(bloqueiosPage)}
              />
            ) : bloqueios.length > 0 ? (
              <Card className="border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Escopo</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Período</TableHead>
                        <TableHead>Motivo</TableHead>
                        {canManageBlocks && <TableHead>Ações</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bloqueios.map(bloq => {
                        const podeRemover = allowWrite || (isMedico && !bloq.global);
                        return (
                          <TableRow key={bloq.id}>
                            <TableCell className="font-medium">
                              {bloq.global ? 'Clínica (todos os médicos)' : bloq.nomeMedico}
                            </TableCell>
                            <TableCell>
                              <Badge variant={bloq.global ? 'warning' : 'info'}>
                                {TIPO_BLOQUEIO_LABELS[bloq.tipo] ?? bloq.tipo}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{formatDateTimeRange(bloq.inicio, bloq.fim)}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{bloq.motivo}</TableCell>
                            {canManageBlocks && (
                              <TableCell>
                                {podeRemover && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label="Remover bloqueio"
                                    onClick={() => handleRemoveBloqueio(bloq.id)}
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                )}
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {bloqueiosTotalPages > 1 && (
                  <div className="flex items-center justify-between border-t px-6 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={bloqueiosPage === 0}
                      onClick={() => setBloqueiosPage(p => p - 1)}
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" />Anterior
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Página {bloqueiosPage + 1} de {bloqueiosTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={bloqueiosPage >= bloqueiosTotalPages - 1}
                      onClick={() => setBloqueiosPage(p => p + 1)}
                    >
                      Próxima<ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                )}
              </Card>
            ) : (
              <EmptyState
                icon={CalendarOff}
                title="Nenhum bloqueio cadastrado"
                description="Cadastre férias, ausências médicas ou feriados para impedir agendamentos nesses períodos."
                actionLabel={canManageBlocks ? 'Novo bloqueio' : undefined}
                onAction={canManageBlocks ? handleOpenBloqueioModal : undefined}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Modal Novo Horário Semanal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo Horário</DialogTitle>
            <DialogDescription>
              Cadastre um horário de disponibilidade para {selectedMedico?.nome}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="mb-1.5 block">Dia da semana *</Label>
              <Select value={diaSemana} onValueChange={v => setDiaSemana(v as DiaSemana)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIAS_SEMANA.map(d => (
                    <SelectItem key={d} value={d}>{DIA_LABELS[d]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="horaInicio">Hora início *</Label>
                <Input
                  id="horaInicio"
                  type="time"
                  value={horaInicio}
                  onChange={e => setHoraInicio(e.target.value)}
                />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="horaFim">Hora fim *</Label>
                <Input
                  id="horaFim"
                  type="time"
                  value={horaFim}
                  onChange={e => setHoraFim(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t">
              <Button variant="outline" onClick={() => setIsModalOpen(false)} disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'Salvando...' : 'Cadastrar'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Novo Bloqueio Pontual */}
      <Dialog open={isBloqueioModalOpen} onOpenChange={setIsBloqueioModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Novo Bloqueio de Agenda</DialogTitle>
            <DialogDescription>
              Bloqueia novos agendamentos no intervalo informado. Se houver consultas ativas no período, será necessário reagendá-las antes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {allowWrite && (
              <>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="bloqueioGlobal"
                    checked={bloqueioGlobal}
                    onCheckedChange={checked => {
                      const isGlobal = Boolean(checked);
                      setBloqueioGlobal(isGlobal);
                      if (isGlobal) {
                        setBloqueioTipo('FERIADO');
                      }
                    }}
                  />
                  <Label htmlFor="bloqueioGlobal" className="cursor-pointer text-sm">
                    Feriado ou bloqueio global (toda a clínica)
                  </Label>
                </div>

                {!bloqueioGlobal && (
                  <div>
                    <Label className="mb-1.5 block" htmlFor="bloqueioMedico">Médico *</Label>
                    <AsyncCombobox<MedicoListagem>
                      id="bloqueioMedico"
                      ariaLabel="Médico do bloqueio"
                      value={bloqueioMedicoId}
                      selectedLabel={bloqueioMedicoLabel}
                      placeholder="Selecione um médico..."
                      searchPlaceholder="Buscar médico por nome ou CRM..."
                      fetcher={(q, p) => medicosApi.list(p, 20, q ? { q } : undefined)}
                      getOptionValue={m => String(m.id)}
                      getOptionLabel={m => `${m.nome} — ${m.especialidade}`}
                      onChange={(val, med) => {
                        setBloqueioMedicoId(val);
                        setBloqueioMedicoLabel(med ? `${med.nome} — ${med.especialidade}` : '');
                      }}
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <Label className="mb-1.5 block" htmlFor="bloqueioTipo">Tipo *</Label>
              <Select value={bloqueioTipo} onValueChange={v => setBloqueioTipo(v as TipoBloqueioAgenda)}>
                <SelectTrigger id="bloqueioTipo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(isMedico ? TIPOS_BLOQUEIO_MEDICO : TIPOS_BLOQUEIO_TODOS).map(t => (
                    <SelectItem key={t} value={t}>
                      {TIPO_BLOQUEIO_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="bloqueioDataInicio">Data início *</Label>
                <Input
                  id="bloqueioDataInicio"
                  type="date"
                  value={bloqueioDataInicio}
                  onChange={e => {
                    setBloqueioDataInicio(e.target.value);
                    if (!bloqueioDataFim) setBloqueioDataFim(e.target.value);
                  }}
                />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="bloqueioHoraInicio">Hora início *</Label>
                <Input
                  id="bloqueioHoraInicio"
                  type="time"
                  value={bloqueioHoraInicio}
                  onChange={e => setBloqueioHoraInicio(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="bloqueioDataFim">Data fim *</Label>
                <Input
                  id="bloqueioDataFim"
                  type="date"
                  value={bloqueioDataFim}
                  onChange={e => setBloqueioDataFim(e.target.value)}
                />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="bloqueioHoraFim">Hora fim *</Label>
                <Input
                  id="bloqueioHoraFim"
                  type="time"
                  value={bloqueioHoraFim}
                  onChange={e => setBloqueioHoraFim(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label className="mb-1.5 block" htmlFor="bloqueioMotivo">Motivo *</Label>
              <Input
                id="bloqueioMotivo"
                value={bloqueioMotivo}
                onChange={e => setBloqueioMotivo(e.target.value)}
                placeholder="Ex: Congresso anual, férias ou feriado nacional"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t">
              <Button variant="outline" onClick={() => setIsBloqueioModalOpen(false)} disabled={savingBloqueio}>
                Cancelar
              </Button>
              <Button onClick={handleSaveBloqueio} disabled={savingBloqueio}>
                <Plus className="mr-1.5 h-4 w-4" />
                {savingBloqueio ? 'Salvando...' : 'Cadastrar Bloqueio'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
