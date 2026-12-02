import { useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import {
  ArrowLeft,
  BookOpen,
  CheckCheck,
  CheckCircle2,
  FileText,
  Lock,
  Pill,
  Play,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Badge } from '@/components/Badge';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { AlergiasBanner } from '@/components/clinical/AlergiasBanner';
import { useClinicalDraftGuard } from '@/hooks/useClinicalDraftGuard';
import { getStoredAuthSession } from '@/lib/authSession';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { toast } from 'sonner';
import { consultasApi } from '@/api/consultas';
import { pacientesApi } from '@/api/pacientes';
import { alergiasApi } from '@/api/alergias';
import { prontuariosApi } from '@/api/prontuarios';
import { prescricoesApi } from '@/api/prescricoes';
import { atestadosApi } from '@/api/atestados';
import { formatAgeFromBirthDate, formatCpf } from '@/lib/cpf';
import { statusConsultaBadge, statusConsultaLabel } from '@/lib/consultaStatus';
import { extractApiError } from '@/lib/utils';
import type {
  AlergiaPaciente,
  AtestadoListagem,
  ConsultaListagem,
  ItemPrescricaoCadastro,
  PacienteDetalhamento,
  PrescricaoListagem,
  ProntuarioDetalhamento,
  ProntuarioListagem,
  TipoPrescricao,
} from '@/types/api';

const emptyItem = (): ItemPrescricaoCadastro => ({
  medicamento: '',
  dosagem: '',
  posologia: '',
  duracao: '',
});

export default function AttendanceWorkspace() {
  const [, params] = useRoute('/appointments/:id/attend');
  const consultaId = Number(params?.id);

  const [consulta, setConsulta] = useState<ConsultaListagem | null>(null);
  const [paciente, setPaciente] = useState<PacienteDetalhamento | null>(null);
  const [alergias, setAlergias] = useState<AlergiaPaciente[]>([]);
  const [prontuario, setProntuario] = useState<ProntuarioDetalhamento | null>(null);
  const [historico, setHistorico] = useState<ProntuarioListagem[]>([]);
  const [prescricoes, setPrescricoes] = useState<PrescricaoListagem[]>([]);
  const [atestados, setAtestados] = useState<AtestadoListagem[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  // Formulário de evolução
  const [form, setForm] = useState({
    anamnese: '',
    diagnostico: '',
    cid10: '',
    observacoes: '',
  });
  const [savedFormSnapshot, setSavedFormSnapshot] = useState({
    anamnese: '',
    diagnostico: '',
    cid10: '',
    observacoes: '',
  });
  const [savingRecord, setSavingRecord] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  // Adendos
  const [adendoTexto, setAdendoTexto] = useState('');
  const [savingAdendo, setSavingAdendo] = useState(false);

  // Histórico modal
  const [historicoDetalhe, setHistoricoDetalhe] = useState<ProntuarioDetalhamento | null>(null);

  // Nova prescrição inline
  const [isPrescricaoOpen, setIsPrescricaoOpen] = useState(false);
  const [prescTipo, setPrescTipo] = useState<TipoPrescricao>('SIMPLES');
  const [prescItens, setPrescItens] = useState<ItemPrescricaoCadastro[]>([emptyItem()]);
  const [savingPresc, setSavingPresc] = useState(false);

  // Novo atestado inline
  const [isAtestadoOpen, setIsAtestadoOpen] = useState(false);
  const [atestadoForm, setAtestadoForm] = useState({ diasAfastamento: '1', cid10: '', observacoes: '' });
  const [savingAtestado, setSavingAtestado] = useState(false);

  const syncFormFromRecord = (p: ProntuarioDetalhamento) => {
    setProntuario(p);
    const snapshot = {
      anamnese: p.anamnese ?? '',
      diagnostico: p.diagnostico ?? '',
      cid10: p.cid10 ?? '',
      observacoes: p.observacoes ?? '',
    };
    setForm(snapshot);
    setSavedFormSnapshot(snapshot);
  };

  const draftUserKey = getStoredAuthSession().user?.login ?? 'medico';
  const permiteProntuario = consulta?.status === 'EM_ATENDIMENTO' || consulta?.status === 'CONCLUIDA';
  const isDraft = prontuario?.status === 'RASCUNHO';
  const isFinalized = prontuario != null && !isDraft;
  const canEditFields = !prontuario || isDraft || prontuario.podeEditar !== false;

  const { isDirty, hasRestoredDraft, clearDraft } = useClinicalDraftGuard({
    scope: consulta ? `attendance:${draftUserKey}:${consulta.id}` : null,
    value: form,
    savedSnapshot: savedFormSnapshot,
    enabled: !loading && Boolean(consulta) && permiteProntuario && canEditFields,
    onRestore: draft => setForm(draft),
  });

  useEffect(() => {
    if (!consultaId || Number.isNaN(consultaId)) {
      setErrorMessage('Consulta inválida.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setErrorMessage(null);

    const load = async () => {
      try {
        const cons = await consultasApi.getById(consultaId);
        if (!active) return;
        setConsulta(cons);

        const pacId = cons.idPaciente;
        const [pac, alerg, hist, pront] = await Promise.all([
          pacId ? pacientesApi.get(pacId).catch(() => null) : Promise.resolve(null),
          pacId ? alergiasApi.listByPaciente(pacId).catch(() => []) : Promise.resolve([]),
          pacId ? prontuariosApi.listByPaciente(pacId, 0, 15).catch(() => ({ content: [] })) : Promise.resolve({ content: [] }),
          prontuariosApi.getByConsulta(consultaId).catch(() => null),
        ]);
        if (!active) return;

        setPaciente(pac);
        setAlergias(alerg);
        setHistorico(hist.content.filter(h => h.consultaId !== consultaId));

        if (pront) {
          syncFormFromRecord(pront);
          const [prescRes, atestRes] = await Promise.all([
            prescricoesApi.listByProntuario(pront.id, 0, 20).catch(() => ({ content: [] })),
            atestadosApi.listByProntuario(pront.id, 0, 20).catch(() => ({ content: [] })),
          ]);
          if (!active) return;
          setPrescricoes(prescRes.content);
          setAtestados(atestRes.content);
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(extractApiError(err, 'Não foi possível carregar o atendimento.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [consultaId, reloadTick]);

  const handleStartAttendance = async () => {
    if (!consulta) return;
    setTransitioning(true);
    try {
      await consultasApi.iniciar(consulta.id);
      setConsulta(prev => (prev ? { ...prev, status: 'EM_ATENDIMENTO' } : prev));
      toast.success('Atendimento iniciado');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao iniciar atendimento'));
    } finally {
      setTransitioning(false);
    }
  };

  const handleFinishConsultation = async () => {
    if (!consulta) return;
    setTransitioning(true);
    try {
      await consultasApi.concluir(consulta.id);
      setConsulta(prev => (prev ? { ...prev, status: 'CONCLUIDA' } : prev));
      toast.success('Consulta concluída com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao concluir consulta'));
    } finally {
      setTransitioning(false);
    }
  };

  const handleSaveRecord = async (asDraft: boolean) => {
    if (!consulta) return;
    if (!asDraft && (!form.anamnese.trim() || !form.diagnostico.trim())) {
      toast.error('Preencha anamnese e diagnóstico para finalizar o prontuário');
      return;
    }

    setSavingRecord(true);
    try {
      let saved: ProntuarioDetalhamento;
      if (!prontuario) {
        saved = await prontuariosApi.create({
          consultaId: consulta.id,
          anamnese: form.anamnese,
          diagnostico: form.diagnostico,
          cid10: form.cid10.trim() || undefined,
          observacoes: form.observacoes.trim() || undefined,
          rascunho: asDraft,
        });
      } else {
        saved = await prontuariosApi.update({
          id: prontuario.id,
          anamnese: form.anamnese,
          diagnostico: form.diagnostico,
          cid10: form.cid10.trim() || undefined,
          observacoes: form.observacoes.trim() || undefined,
        });
      }
      syncFormFromRecord(saved);
      clearDraft();
      toast.success(asDraft ? 'Rascunho salvo com sucesso' : 'Prontuário salvo com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao salvar prontuário'));
    } finally {
      setSavingRecord(false);
    }
  };

  const handleFinalizeRecord = async () => {
    if (!prontuario) {
      await handleSaveRecord(false);
      return;
    }
    if (!form.anamnese.trim() || !form.diagnostico.trim()) {
      toast.error('Preencha anamnese e diagnóstico para finalizar o prontuário');
      return;
    }
    setFinalizing(true);
    try {
      await prontuariosApi.update({
        id: prontuario.id,
        anamnese: form.anamnese,
        diagnostico: form.diagnostico,
        cid10: form.cid10.trim() || undefined,
        observacoes: form.observacoes.trim() || undefined,
      });
      const finalized = await prontuariosApi.finalizar(prontuario.id);
      syncFormFromRecord(finalized);
      clearDraft();
      toast.success('Prontuário finalizado com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao finalizar prontuário'));
    } finally {
      setFinalizing(false);
    }
  };

  const handleAddAdendo = async () => {
    if (!prontuario || !adendoTexto.trim()) {
      toast.error('Digite o texto do adendo');
      return;
    }
    setSavingAdendo(true);
    try {
      const updated = await prontuariosApi.adicionarAdendo(prontuario.id, adendoTexto.trim());
      syncFormFromRecord(updated);
      setAdendoTexto('');
      toast.success('Adendo registrado com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao adicionar adendo'));
    } finally {
      setSavingAdendo(false);
    }
  };

  const handleCreatePrescricao = async () => {
    if (!prontuario) return;
    const validItens = prescItens.filter(
      i => i.medicamento.trim() && i.dosagem.trim() && i.posologia.trim() && i.duracao.trim(),
    );
    if (validItens.length === 0) {
      toast.error('Preencha ao menos um medicamento completo');
      return;
    }
    setSavingPresc(true);
    try {
      const criada = await prescricoesApi.create({
        prontuarioId: prontuario.id,
        tipo: prescTipo,
        itens: validItens,
      });
      setPrescricoes(prev => [
        {
          id: criada.id,
          prontuarioId: criada.prontuarioId,
          tipo: criada.tipo,
          dataEmissao: criada.dataEmissao,
          dataValidade: criada.dataValidade,
        },
        ...prev,
      ]);
      setPrescTipo('SIMPLES');
      setPrescItens([emptyItem()]);
      setIsPrescricaoOpen(false);
      toast.success('Prescrição emitida com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao emitir prescrição'));
    } finally {
      setSavingPresc(false);
    }
  };

  const handleCreateAtestado = async () => {
    if (!prontuario) return;
    const dias = Number(atestadoForm.diasAfastamento);
    if (!dias || dias < 1) {
      toast.error('Informe uma quantidade válida de dias de afastamento');
      return;
    }
    setSavingAtestado(true);
    try {
      const criado = await atestadosApi.create({
        prontuarioId: prontuario.id,
        diasAfastamento: dias,
        cid10: atestadoForm.cid10.trim() || undefined,
        observacoes: atestadoForm.observacoes.trim() || undefined,
      });
      setAtestados(prev => [
        {
          id: criado.id,
          prontuarioId: criado.prontuarioId,
          diasAfastamento: criado.diasAfastamento,
          dataEmissao: criado.dataEmissao,
        },
        ...prev,
      ]);
      setAtestadoForm({ diasAfastamento: '1', cid10: form.cid10, observacoes: '' });
      setIsAtestadoOpen(false);
      toast.success('Atestado emitido com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao emitir atestado'));
    } finally {
      setSavingAtestado(false);
    }
  };

  const formatDateTime = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

  const idadeLabel = paciente ? formatAgeFromBirthDate(paciente.dataNascimento, paciente.idade) : null;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Cabeçalho do atendimento */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div className="flex items-center gap-3">
            <Link href="/appointments">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Agenda
              </Button>
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-foreground">
                  Atendimento — {consulta?.nomePaciente ?? `Consulta #${consultaId}`}
                </h1>
                {consulta && (
                  <Badge variant={statusConsultaBadge[consulta.status]}>
                    {statusConsultaLabel[consulta.status]}
                  </Badge>
                )}
              </div>
              {consulta && (
                <p className="text-sm text-muted-foreground">
                  Consulta #{consulta.id} · {formatDateTime(consulta.dataHora)}
                  {consulta.duracaoMinutos ? ` (${consulta.duracaoMinutos} min)` : ''}
                  {paciente ? ` · CPF ${formatCpf(paciente.cpf)}` : ''}
                  {idadeLabel ? ` · ${idadeLabel}` : ''}
                </p>
              )}
            </div>
          </div>

          {consulta && (
            <div className="flex flex-wrap items-center gap-2">
              {consulta.idPaciente && (
                <Link href={`/patients/${consulta.idPaciente}`}>
                  <Button variant="outline" size="sm">
                    <UserRound className="h-4 w-4 mr-1" />
                    Ficha do Paciente
                  </Button>
                </Link>
              )}
              {consulta.status === 'CHECK_IN' && (
                <Button size="sm" onClick={handleStartAttendance} disabled={transitioning}>
                  <Play className="h-4 w-4 mr-1" />
                  Iniciar atendimento
                </Button>
              )}
              {consulta.status === 'EM_ATENDIMENTO' && (
                <Button size="sm" variant="default" onClick={handleFinishConsultation} disabled={transitioning}>
                  <CheckCheck className="h-4 w-4 mr-1" />
                  Concluir consulta
                </Button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <LoadingState message="Carregando workspace de atendimento..." />
        ) : errorMessage || !consulta ? (
          <ErrorState
            title="Não foi possível carregar o atendimento"
            description={errorMessage ?? 'Consulta não encontrada.'}
            onRetry={() => setReloadTick(t => t + 1)}
          />
        ) : (
          <>
            {consulta.idPaciente && (
              <AlergiasBanner
                pacienteId={consulta.idPaciente}
                alergias={alergias}
                canManage
                onChange={setAlergias}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Coluna principal: Evolução + Adendos + Documentos */}
              <div className="lg:col-span-2 space-y-6">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
                        Evolução Clínica / Prontuário
                      </CardTitle>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isDirty && <Badge variant="warning">Alterações não salvas</Badge>}
                      {!prontuario && <Badge variant="default">Não salvo</Badge>}
                      {isDraft && <Badge variant="warning">Rascunho</Badge>}
                      {isFinalized && (
                        <>
                          <Badge variant="success">Finalizado</Badge>
                          {!canEditFields && (
                            <Badge variant="default">
                              <Lock className="h-3 w-3 mr-1 inline" aria-hidden="true" />
                              Janela 24h encerrada
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {hasRestoredDraft && (
                      <div
                        role="status"
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                      >
                        <span>Rascunho local restaurado desta sessão. Salve no servidor para persistir definitivamente.</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-amber-900 hover:bg-amber-100"
                          onClick={() => {
                            setForm(savedFormSnapshot);
                            clearDraft();
                          }}
                        >
                          Descartar rascunho local
                        </Button>
                      </div>
                    )}
                    {!permiteProntuario ? (
                      <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                        Inicie o atendimento acima (status <strong>Em Atendimento</strong>) para registrar a evolução clínica, prescrições e atestados.
                      </div>
                    ) : (
                      <>
                        <div>
                          <Label className="mb-1.5 block" htmlFor="ws-anamnese">
                            Anamnese / Queixa Principal {!isDraft ? '*' : ''}
                          </Label>
                          <Textarea
                            id="ws-anamnese"
                            rows={4}
                            disabled={!canEditFields}
                            value={form.anamnese}
                            onChange={e => setForm(p => ({ ...p, anamnese: e.target.value }))}
                            placeholder="Relato do paciente, histórico da doença atual, exame físico..."
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="sm:col-span-2">
                            <Label className="mb-1.5 block" htmlFor="ws-diagnostico">
                              Diagnóstico {!isDraft ? '*' : '(pode preencher depois no rascunho)'}
                            </Label>
                            <Input
                              id="ws-diagnostico"
                              disabled={!canEditFields}
                              value={form.diagnostico}
                              onChange={e => setForm(p => ({ ...p, diagnostico: e.target.value }))}
                              placeholder="Ex.: Sinusite aguda"
                            />
                          </div>
                          <div>
                            <Label className="mb-1.5 block" htmlFor="ws-cid10">CID-10</Label>
                            <Input
                              id="ws-cid10"
                              disabled={!canEditFields}
                              value={form.cid10}
                              onChange={e => setForm(p => ({ ...p, cid10: e.target.value }))}
                              placeholder="Ex.: J01.9"
                            />
                          </div>
                        </div>

                        <div>
                          <Label className="mb-1.5 block" htmlFor="ws-observacoes">Conduta / Observações</Label>
                          <Textarea
                            id="ws-observacoes"
                            rows={3}
                            disabled={!canEditFields}
                            value={form.observacoes}
                            onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))}
                            placeholder="Plano terapêutico, exames solicitados, orientações de retorno..."
                          />
                        </div>

                        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t">
                          {(!prontuario || isDraft) && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={savingRecord || finalizing}
                              onClick={() => handleSaveRecord(true)}
                            >
                              <Save className="h-4 w-4 mr-1.5" />
                              {savingRecord ? 'Salvando...' : 'Salvar rascunho'}
                            </Button>
                          )}

                          {(!prontuario || isDraft) && (
                            <Button
                              type="button"
                              disabled={savingRecord || finalizing}
                              onClick={handleFinalizeRecord}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1.5" />
                              {finalizing ? 'Finalizando...' : 'Finalizar prontuário'}
                            </Button>
                          )}

                          {isFinalized && canEditFields && (
                            <Button
                              type="button"
                              disabled={savingRecord}
                              onClick={() => handleSaveRecord(false)}
                            >
                              <Save className="h-4 w-4 mr-1.5" />
                              {savingRecord ? 'Salvando...' : 'Salvar alterações (24h)'}
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Adendos Imutáveis (após finalizado) */}
                {isFinalized && prontuario && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Adendos do Prontuário ({prontuario.adendos?.length ?? 0})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {prontuario.adendos && prontuario.adendos.length > 0 ? (
                        <div className="space-y-2">
                          {prontuario.adendos.map(ad => (
                            <div key={ad.id} className="rounded-md border bg-muted/30 p-3 text-sm">
                              <p className="text-xs text-muted-foreground mb-1">
                                {ad.nomeMedico} · {formatDateTime(ad.criadoEm)}
                              </p>
                              <p className="whitespace-pre-wrap">{ad.conteudo}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Nenhum adendo registrado. Adendos são complementos imutáveis e auditados.
                        </p>
                      )}

                      <div className="space-y-2 pt-2 border-t">
                        <Label htmlFor="ws-adendo">Novo adendo imutável</Label>
                        <Textarea
                          id="ws-adendo"
                          rows={2}
                          value={adendoTexto}
                          onChange={e => setAdendoTexto(e.target.value)}
                          placeholder="Complemento clínico, resultado de exame posterior, evolução adicional..."
                        />
                        <div className="flex justify-end">
                          <Button size="sm" variant="secondary" onClick={handleAddAdendo} disabled={savingAdendo}>
                            <Plus className="h-4 w-4 mr-1" />
                            {savingAdendo ? 'Registrando...' : 'Adicionar adendo'}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Documentos emitidos neste atendimento */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Documentos deste Atendimento</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!prontuario ? (
                      <p className="text-sm text-muted-foreground">
                        Salve o prontuário (mesmo como rascunho) para emitir prescrições e atestados diretamente nesta tela.
                      </p>
                    ) : (
                      <Tabs defaultValue="prescricoes">
                        <TabsList className="mb-4">
                          <TabsTrigger value="prescricoes" className="gap-1.5">
                            <Pill className="h-4 w-4" />
                            Prescrições ({prescricoes.length})
                          </TabsTrigger>
                          <TabsTrigger value="atestados" className="gap-1.5">
                            <FileText className="h-4 w-4" />
                            Atestados ({atestados.length})
                          </TabsTrigger>
                        </TabsList>

                        <TabsContent value="prescricoes" className="space-y-3">
                          <div className="flex justify-end">
                            <Button size="sm" variant="outline" onClick={() => setIsPrescricaoOpen(true)}>
                              <Plus className="h-4 w-4 mr-1" />
                              Nova prescrição
                            </Button>
                          </div>
                          {prescricoes.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Nenhuma prescrição emitida nesta consulta.</p>
                          ) : (
                            <div className="space-y-2">
                              {prescricoes.map(pr => (
                                <div key={pr.id} className="rounded-md border p-3 text-sm flex items-center justify-between">
                                  <div>
                                    <p className="font-medium">Prescrição #{pr.id} · {pr.tipo}</p>
                                    <p className="text-xs text-muted-foreground">Emissão: {pr.dataEmissao}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </TabsContent>

                        <TabsContent value="atestados" className="space-y-3">
                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setAtestadoForm({ diasAfastamento: '1', cid10: form.cid10, observacoes: '' });
                                setIsAtestadoOpen(true);
                              }}
                            >
                              <Plus className="h-4 w-4 mr-1" />
                              Novo atestado
                            </Button>
                          </div>
                          {atestados.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Nenhum atestado emitido nesta consulta.</p>
                          ) : (
                            <div className="space-y-2">
                              {atestados.map(at => (
                                <div key={at.id} className="rounded-md border p-3 text-sm flex items-center justify-between">
                                  <div>
                                    <p className="font-medium">
                                      Atestado #{at.id} · {at.diasAfastamento} {at.diasAfastamento === 1 ? 'dia' : 'dias'}
                                    </p>
                                    <p className="text-xs text-muted-foreground">Emissão: {at.dataEmissao}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </TabsContent>
                      </Tabs>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Coluna lateral: Histórico Clínico Autorizado */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Histórico Clínico Anterior ({historico.length})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {historico.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Nenhum prontuário anterior deste paciente registrado com você.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {historico.map(item => (
                          <div key={item.id} className="rounded-md border p-3 text-sm space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs text-muted-foreground">{formatDateTime(item.dataRegistro)}</span>
                              <Badge variant={item.status === 'RASCUNHO' ? 'warning' : 'success'}>
                                {item.status === 'RASCUNHO' ? 'Rascunho' : 'Finalizado'}
                              </Badge>
                            </div>
                            <p className="font-medium">{item.diagnostico || 'Sem diagnóstico fechado'}</p>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="px-0 h-auto text-primary"
                              onClick={async () => {
                                try {
                                  setHistoricoDetalhe(await prontuariosApi.get(item.id));
                                } catch {
                                  toast.error('Erro ao abrir histórico');
                                }
                              }}
                            >
                              Ver detalhes
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Nova Prescrição */}
      <Dialog open={isPrescricaoOpen} onOpenChange={setIsPrescricaoOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Emitir Prescrição</DialogTitle>
            <DialogDescription>Vinculada automaticamente ao prontuário #{prontuario?.id}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="mb-1.5 block">Tipo de Receita</Label>
              <Select value={prescTipo} onValueChange={v => setPrescTipo(v as TipoPrescricao)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="SIMPLES">Simples</SelectItem>
                  <SelectItem value="ESPECIAL">Controle Especial</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              {prescItens.map((item, idx) => (
                <div key={idx} className="rounded-md border p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Item {idx + 1}</span>
                    {prescItens.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPrescItens(prev => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      placeholder="Medicamento *"
                      value={item.medicamento}
                      onChange={e => setPrescItens(prev => prev.map((it, i) => i === idx ? { ...it, medicamento: e.target.value } : it))}
                    />
                    <Input
                      placeholder="Dosagem * (ex: 500mg)"
                      value={item.dosagem}
                      onChange={e => setPrescItens(prev => prev.map((it, i) => i === idx ? { ...it, dosagem: e.target.value } : it))}
                    />
                    <Input
                      placeholder="Posologia * (ex: 1 comp 8/8h)"
                      value={item.posologia}
                      onChange={e => setPrescItens(prev => prev.map((it, i) => i === idx ? { ...it, posologia: e.target.value } : it))}
                    />
                    <Input
                      placeholder="Duração * (ex: 7 dias)"
                      value={item.duracao}
                      onChange={e => setPrescItens(prev => prev.map((it, i) => i === idx ? { ...it, duracao: e.target.value } : it))}
                    />
                  </div>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => setPrescItens(prev => [...prev, emptyItem()])}>
                <Plus className="h-4 w-4 mr-1" /> Adicionar medicamento
              </Button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setIsPrescricaoOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreatePrescricao} disabled={savingPresc}>
                {savingPresc ? 'Emitindo...' : 'Emitir prescrição'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Novo Atestado */}
      <Dialog open={isAtestadoOpen} onOpenChange={setIsAtestadoOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Emitir Atestado Médico</DialogTitle>
            <DialogDescription>Vinculado automaticamente ao prontuário #{prontuario?.id}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="ws-atestado-dias">Dias de afastamento *</Label>
                <Input
                  id="ws-atestado-dias"
                  type="number"
                  min={1}
                  value={atestadoForm.diasAfastamento}
                  onChange={e => setAtestadoForm(p => ({ ...p, diasAfastamento: e.target.value }))}
                />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="ws-atestado-cid">CID-10 (opcional)</Label>
                <Input
                  id="ws-atestado-cid"
                  value={atestadoForm.cid10}
                  onChange={e => setAtestadoForm(p => ({ ...p, cid10: e.target.value }))}
                  placeholder="Ex.: J01.9"
                />
              </div>
            </div>
            <div>
              <Label className="mb-1.5 block" htmlFor="ws-atestado-obs">Observações</Label>
              <Textarea
                id="ws-atestado-obs"
                rows={3}
                value={atestadoForm.observacoes}
                onChange={e => setAtestadoForm(p => ({ ...p, observacoes: e.target.value }))}
                placeholder="Recomendações de repouso ou afastamento..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setIsAtestadoOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreateAtestado} disabled={savingAtestado}>
                {savingAtestado ? 'Emitindo...' : 'Emitir atestado'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Detalhe Histórico Anterior */}
      <Dialog open={!!historicoDetalhe} onOpenChange={() => setHistoricoDetalhe(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prontuário Anterior #{historicoDetalhe?.id}</DialogTitle>
            <DialogDescription>
              Registrado em {formatDateTime(historicoDetalhe?.dataRegistro)}
            </DialogDescription>
          </DialogHeader>
          {historicoDetalhe && (
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-semibold text-muted-foreground">Anamnese</p>
                <p className="whitespace-pre-wrap mt-1">{historicoDetalhe.anamnese || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Diagnóstico</p>
                <p className="mt-1">
                  {historicoDetalhe.diagnostico || '—'}
                  {historicoDetalhe.cid10 ? ` (CID-10: ${historicoDetalhe.cid10})` : ''}
                </p>
              </div>
              {historicoDetalhe.observacoes && (
                <div>
                  <p className="font-semibold text-muted-foreground">Observações</p>
                  <p className="whitespace-pre-wrap mt-1">{historicoDetalhe.observacoes}</p>
                </div>
              )}
              {historicoDetalhe.adendos && historicoDetalhe.adendos.length > 0 && (
                <div className="border-t pt-3 space-y-2">
                  <p className="font-semibold">Adendos ({historicoDetalhe.adendos.length})</p>
                  {historicoDetalhe.adendos.map(ad => (
                    <div key={ad.id} className="rounded-md border bg-muted/40 p-2.5">
                      <p className="text-xs text-muted-foreground">{ad.nomeMedico} · {formatDateTime(ad.criadoEm)}</p>
                      <p className="whitespace-pre-wrap mt-1">{ad.conteudo}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
