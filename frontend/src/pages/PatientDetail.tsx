import { useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CreditCard,
  FileText,
  Pill,
  Stethoscope,
  Trash2,
  UserRound,
} from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Badge } from '@/components/Badge';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { AlergiasBanner } from '@/components/clinical/AlergiasBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { pacientesApi } from '@/api/pacientes';
import { alergiasApi } from '@/api/alergias';
import { consultasApi } from '@/api/consultas';
import { prontuariosApi } from '@/api/prontuarios';
import { prescricoesApi } from '@/api/prescricoes';
import { atestadosApi } from '@/api/atestados';
import { convenioPacienteApi } from '@/api/convenioPaciente';
import { conveniosApi } from '@/api/convenios';
import { useAuth } from '@/hooks/useAuth';
import {
  canManageAllergies,
  canReadClinicalHistory,
  canReadPatientConvenios,
  canWrite,
} from '@/lib/rbac';
import { formatAgeFromBirthDate, formatCpf } from '@/lib/cpf';
import { statusConsultaBadge, statusConsultaLabel } from '@/lib/consultaStatus';
import { extractApiError } from '@/lib/utils';
import type {
  AlergiaPaciente,
  AtestadoDetalhamento,
  AtestadoListagem,
  ConsultaListagem,
  ConvenioListagem,
  ConvenioPacienteListagem,
  PacienteDetalhamento,
  PrescricaoDetalhamento,
  PrescricaoListagem,
  ProntuarioDetalhamento,
  ProntuarioListagem,
} from '@/types/api';

export default function PatientDetail() {
  const [, params] = useRoute('/patients/:id');
  const pacienteId = Number(params?.id);
  const { user } = useAuth();

  const allowClinical = canReadClinicalHistory(user?.role);
  const allowManageAllergies = canManageAllergies(user?.role);
  const allowConvenios = canReadPatientConvenios(user?.role);
  const allowWrite = canWrite(user?.role);
  const isMedico = user?.role === 'ROLE_MEDICO';

  const [paciente, setPaciente] = useState<PacienteDetalhamento | null>(null);
  const [alergias, setAlergias] = useState<AlergiaPaciente[]>([]);
  const [consultas, setConsultas] = useState<ConsultaListagem[]>([]);
  const [prontuarios, setProntuarios] = useState<ProntuarioListagem[]>([]);
  const [prescricoes, setPrescricoes] = useState<PrescricaoListagem[]>([]);
  const [atestados, setAtestados] = useState<AtestadoListagem[]>([]);
  const [conveniosPaciente, setConveniosPaciente] = useState<ConvenioPacienteListagem[]>([]);
  const [conveniosCatalogo, setConveniosCatalogo] = useState<ConvenioListagem[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Detalhes em modal
  const [prontuarioDetalhe, setProntuarioDetalhe] = useState<ProntuarioDetalhamento | null>(null);
  const [prescricaoDetalhe, setPrescricaoDetalhe] = useState<PrescricaoDetalhamento | null>(null);
  const [atestadoDetalhe, setAtestadoDetalhe] = useState<AtestadoDetalhamento | null>(null);

  // Vínculo de convênio (ROLE_FUNCIONARIO)
  const [convenioForm, setConvenioForm] = useState({ convenioId: '', numeroCarteirinha: '', validade: '' });
  const [savingConvenio, setSavingConvenio] = useState(false);

  useEffect(() => {
    if (!pacienteId || Number.isNaN(pacienteId)) {
      setErrorMessage('Paciente inválido.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setErrorMessage(null);

    Promise.all([
      pacientesApi.get(pacienteId),
      consultasApi.list(0, 20, { pacienteId, incluirEncerradas: true }).catch(() => ({ content: [] })),
      prescricoesApi.listByPaciente(pacienteId, 0, 20).catch(() => ({ content: [] })),
      atestadosApi.listByPaciente(pacienteId, 0, 20).catch(() => ({ content: [] })),
      allowClinical ? alergiasApi.listByPaciente(pacienteId).catch(() => []) : Promise.resolve([]),
      allowClinical ? prontuariosApi.listByPaciente(pacienteId, 0, 20).catch(() => ({ content: [] })) : Promise.resolve({ content: [] }),
      allowConvenios ? convenioPacienteApi.list(pacienteId).catch(() => ({ content: [] })) : Promise.resolve({ content: [] }),
      allowWrite ? conveniosApi.listAll().catch(() => []) : Promise.resolve([]),
    ])
      .then(([pac, cons, presc, atest, alerg, pront, convPac, convCat]) => {
        if (!active) return;
        setPaciente(pac);
        setConsultas(cons.content);
        setPrescricoes(presc.content);
        setAtestados(atest.content);
        setAlergias(alerg);
        setProntuarios(pront.content);
        setConveniosPaciente(convPac.content);
        setConveniosCatalogo(convCat);
      })
      .catch(err => {
        if (!active) return;
        setErrorMessage(extractApiError(err, 'Não foi possível carregar a ficha do paciente.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pacienteId, allowClinical, allowConvenios, allowWrite, reloadTick]);

  const formatDateTime = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const [y, m, d] = dateStr.split('-');
    return y && m && d ? `${d}/${m}/${y}` : dateStr;
  };

  const handleOpenProntuario = async (id: number) => {
    try {
      setProntuarioDetalhe(await prontuariosApi.get(id));
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao carregar prontuário'));
    }
  };

  const handleOpenPrescricao = async (id: number) => {
    try {
      setPrescricaoDetalhe(await prescricoesApi.get(id));
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao carregar prescrição'));
    }
  };

  const handleOpenAtestado = async (id: number) => {
    try {
      setAtestadoDetalhe(await atestadosApi.get(id));
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao carregar atestado'));
    }
  };

  const handleAssociarConvenio = async () => {
    if (!convenioForm.convenioId || !convenioForm.numeroCarteirinha.trim()) {
      toast.error('Selecione o convênio e informe a carteirinha');
      return;
    }
    setSavingConvenio(true);
    try {
      const novo = await convenioPacienteApi.associar(pacienteId, {
        convenioId: Number(convenioForm.convenioId),
        numeroCarteirinha: convenioForm.numeroCarteirinha.trim(),
        validade: convenioForm.validade || undefined,
      });
      setConveniosPaciente(prev => [...prev, novo]);
      setConvenioForm({ convenioId: '', numeroCarteirinha: '', validade: '' });
      toast.success('Convênio vinculado com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao vincular convênio'));
    } finally {
      setSavingConvenio(false);
    }
  };

  const handleRemoverConvenio = async (id: number) => {
    try {
      await convenioPacienteApi.remover(pacienteId, id);
      setConveniosPaciente(prev => prev.filter(c => c.id !== id));
      toast.success('Convênio removido');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao remover convênio'));
    }
  };

  const idadeLabel = paciente ? formatAgeFromBirthDate(paciente.dataNascimento, paciente.idade) : null;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/patients">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Voltar
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {paciente ? paciente.nome : 'Ficha do Paciente'}
              </h1>
              {paciente && (
                <p className="text-sm text-muted-foreground">
                  CPF {formatCpf(paciente.cpf)}
                  {idadeLabel ? ` · ${idadeLabel}` : ''}
                  {paciente.dataNascimento ? ` (nasc. ${formatDate(paciente.dataNascimento)})` : ''}
                </p>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Carregando ficha do paciente..." />
        ) : errorMessage || !paciente ? (
          <ErrorState
            title="Não foi possível carregar a ficha do paciente"
            description={errorMessage ?? 'Paciente não encontrado.'}
            onRetry={() => setReloadTick(t => t + 1)}
          />
        ) : (
          <>
            {allowClinical && (
              <AlergiasBanner
                pacienteId={paciente.id}
                alergias={alergias}
                canManage={allowManageAllergies}
                onChange={setAlergias}
              />
            )}

            <Tabs defaultValue="cadastro" className="space-y-4">
              <TabsList className="flex flex-wrap h-auto gap-1">
                <TabsTrigger value="cadastro" className="gap-1.5">
                  <UserRound className="h-4 w-4" />
                  Cadastro
                </TabsTrigger>
                <TabsTrigger value="consultas" className="gap-1.5">
                  <Calendar className="h-4 w-4" />
                  Consultas ({consultas.length})
                </TabsTrigger>
                {allowClinical && (
                  <TabsTrigger value="historico" className="gap-1.5">
                    <BookOpen className="h-4 w-4" />
                    Histórico Clínico ({prontuarios.length})
                  </TabsTrigger>
                )}
                <TabsTrigger value="documentos" className="gap-1.5">
                  <FileText className="h-4 w-4" />
                  Documentos ({prescricoes.length + atestados.length})
                </TabsTrigger>
                {allowConvenios && (
                  <TabsTrigger value="convenios" className="gap-1.5">
                    <CreditCard className="h-4 w-4" />
                    Convênios ({conveniosPaciente.length})
                  </TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="cadastro">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Dados Pessoais</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <p><span className="font-medium text-muted-foreground">Nome:</span> {paciente.nome}</p>
                      <p><span className="font-medium text-muted-foreground">CPF:</span> {formatCpf(paciente.cpf)}</p>
                      <p>
                        <span className="font-medium text-muted-foreground">Data de nascimento:</span>{' '}
                        {formatDate(paciente.dataNascimento)} {idadeLabel ? `(${idadeLabel})` : ''}
                      </p>
                      <p><span className="font-medium text-muted-foreground">E-mail:</span> {paciente.email}</p>
                      <p><span className="font-medium text-muted-foreground">Telefone:</span> {paciente.telefone}</p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Endereço</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <p>
                        <span className="font-medium text-muted-foreground">Logradouro:</span>{' '}
                        {paciente.endereco?.logradouro}
                        {paciente.endereco?.numero ? `, ${paciente.endereco.numero}` : ''}
                      </p>
                      {paciente.endereco?.complemento && (
                        <p><span className="font-medium text-muted-foreground">Complemento:</span> {paciente.endereco.complemento}</p>
                      )}
                      <p><span className="font-medium text-muted-foreground">Bairro:</span> {paciente.endereco?.bairro}</p>
                      <p>
                        <span className="font-medium text-muted-foreground">Cidade / UF:</span>{' '}
                        {paciente.endereco?.cidade} - {paciente.endereco?.uf}
                      </p>
                      <p><span className="font-medium text-muted-foreground">CEP:</span> {paciente.endereco?.cep}</p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="consultas">
                <Card>
                  <CardContent className="p-0">
                    {consultas.length === 0 ? (
                      <p className="p-8 text-center text-sm text-muted-foreground">
                        Nenhuma consulta registrada para este paciente.
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Data / Hora</TableHead>
                            <TableHead>Médico</TableHead>
                            <TableHead>Tipo</TableHead>
                            <TableHead>Status</TableHead>
                            {isMedico && <TableHead>Atendimento</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {consultas.map(c => (
                            <TableRow key={c.id}>
                              <TableCell>{formatDateTime(c.dataHora)}</TableCell>
                              <TableCell>{c.nomeMedico}</TableCell>
                              <TableCell>{c.tipo === 'RETORNO' ? 'Retorno' : 'Normal'}</TableCell>
                              <TableCell>
                                <Badge variant={statusConsultaBadge[c.status]}>
                                  {statusConsultaLabel[c.status]}
                                </Badge>
                              </TableCell>
                              {isMedico && (
                                <TableCell>
                                  {(['CHECK_IN', 'EM_ATENDIMENTO', 'CONCLUIDA'] as const).includes(c.status as never) && (
                                    <Link href={`/appointments/${c.id}/attend`}>
                                      <Button size="sm" variant="outline">
                                        <Stethoscope className="h-4 w-4 mr-1" />
                                        Abrir atendimento
                                      </Button>
                                    </Link>
                                  )}
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {allowClinical && (
                <TabsContent value="historico">
                  <Card>
                    <CardContent className="p-0">
                      {prontuarios.length === 0 ? (
                        <p className="p-8 text-center text-sm text-muted-foreground">
                          Nenhum prontuário autorizado encontrado para este paciente.
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Data</TableHead>
                              <TableHead>Consulta</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Diagnóstico</TableHead>
                              <TableHead>Ações</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {prontuarios.map(p => (
                              <TableRow key={p.id}>
                                <TableCell>{formatDateTime(p.dataRegistro)}</TableCell>
                                <TableCell>#{p.consultaId}</TableCell>
                                <TableCell>
                                  <Badge variant={p.status === 'RASCUNHO' ? 'warning' : 'success'}>
                                    {p.status === 'RASCUNHO' ? 'Rascunho' : 'Finalizado'}
                                  </Badge>
                                </TableCell>
                                <TableCell>{p.diagnostico || <span className="italic text-muted-foreground">Em preenchimento</span>}</TableCell>
                                <TableCell>
                                  <Button size="sm" variant="outline" onClick={() => handleOpenProntuario(p.id)}>
                                    Ver evolução
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              )}

              <TabsContent value="documentos">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Pill className="h-4 w-4 text-primary" />
                        Prescrições ({prescricoes.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {prescricoes.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nenhuma prescrição emitida.</p>
                      ) : (
                        <div className="space-y-2">
                          {prescricoes.map(pr => (
                            <div key={pr.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                              <div>
                                <p className="font-medium">Prescrição #{pr.id} · {pr.tipo}</p>
                                <p className="text-xs text-muted-foreground">Emitida em {formatDate(pr.dataEmissao)}</p>
                              </div>
                              <Button size="sm" variant="ghost" onClick={() => handleOpenPrescricao(pr.id)}>
                                Detalhar
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary" />
                        Atestados ({atestados.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {atestados.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nenhum atestado emitido.</p>
                      ) : (
                        <div className="space-y-2">
                          {atestados.map(at => (
                            <div key={at.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                              <div>
                                <p className="font-medium">
                                  Atestado #{at.id} · {at.diasAfastamento} {at.diasAfastamento === 1 ? 'dia' : 'dias'}
                                </p>
                                <p className="text-xs text-muted-foreground">Emitido em {formatDate(at.dataEmissao)}</p>
                              </div>
                              <Button size="sm" variant="ghost" onClick={() => handleOpenAtestado(at.id)}>
                                Detalhar
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {allowConvenios && (
                <TabsContent value="convenios">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Convênios Vinculados</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {allowWrite && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-md border p-4 bg-muted/20">
                          <div>
                            <Label className="mb-1 block text-xs">Convênio</Label>
                            <Select
                              value={convenioForm.convenioId}
                              onValueChange={v => setConvenioForm(p => ({ ...p, convenioId: v }))}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Selecione..." />
                              </SelectTrigger>
                              <SelectContent>
                                {conveniosCatalogo.map(c => (
                                  <SelectItem key={c.id} value={String(c.id)}>{c.nome}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="mb-1 block text-xs">Número da carteirinha</Label>
                            <Input
                              value={convenioForm.numeroCarteirinha}
                              onChange={e => setConvenioForm(p => ({ ...p, numeroCarteirinha: e.target.value }))}
                              placeholder="000123456"
                            />
                          </div>
                          <div>
                            <Label className="mb-1 block text-xs">Validade</Label>
                            <Input
                              type="date"
                              value={convenioForm.validade}
                              onChange={e => setConvenioForm(p => ({ ...p, validade: e.target.value }))}
                            />
                          </div>
                          <div className="flex items-end">
                            <Button onClick={handleAssociarConvenio} disabled={savingConvenio} className="w-full">
                              {savingConvenio ? 'Vinculando...' : 'Vincular convênio'}
                            </Button>
                          </div>
                        </div>
                      )}

                      {conveniosPaciente.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nenhum convênio vinculado.</p>
                      ) : (
                        <div className="space-y-2">
                          {conveniosPaciente.map(cp => (
                            <div key={cp.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                              <div>
                                <p className="font-medium">{cp.nomeConvenio} ({cp.tipoConvenio})</p>
                                <p className="text-xs text-muted-foreground">
                                  Carteirinha: {cp.numeroCarteirinha}
                                  {cp.validade ? ` · Validade: ${formatDate(cp.validade)}` : ''}
                                </p>
                              </div>
                              {allowWrite && (
                                <Button variant="ghost" size="sm" onClick={() => handleRemoverConvenio(cp.id)}>
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              )}
            </Tabs>
          </>
        )}
      </div>

      {/* Modal de Prontuário */}
      <Dialog open={!!prontuarioDetalhe} onOpenChange={() => setProntuarioDetalhe(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prontuário #{prontuarioDetalhe?.id}</DialogTitle>
            <DialogDescription>
              Médico: {prontuarioDetalhe?.nomeMedico} · Registrado em {formatDateTime(prontuarioDetalhe?.dataRegistro)}
            </DialogDescription>
          </DialogHeader>
          {prontuarioDetalhe && (
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-semibold text-muted-foreground">Anamnese</p>
                <p className="whitespace-pre-wrap mt-1">{prontuarioDetalhe.anamnese || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Diagnóstico</p>
                <p className="mt-1">
                  {prontuarioDetalhe.diagnostico || '—'}
                  {prontuarioDetalhe.cid10 ? ` (CID-10: ${prontuarioDetalhe.cid10})` : ''}
                </p>
              </div>
              {prontuarioDetalhe.observacoes && (
                <div>
                  <p className="font-semibold text-muted-foreground">Observações / Conduta</p>
                  <p className="whitespace-pre-wrap mt-1">{prontuarioDetalhe.observacoes}</p>
                </div>
              )}
              {prontuarioDetalhe.adendos && prontuarioDetalhe.adendos.length > 0 && (
                <div className="border-t pt-3 space-y-2">
                  <p className="font-semibold text-foreground">Adendos Imutáveis ({prontuarioDetalhe.adendos.length})</p>
                  {prontuarioDetalhe.adendos.map(ad => (
                    <div key={ad.id} className="rounded-md bg-muted/40 p-3 border">
                      <p className="text-xs text-muted-foreground mb-1">
                        {ad.nomeMedico} · {formatDateTime(ad.criadoEm)}
                      </p>
                      <p className="whitespace-pre-wrap">{ad.conteudo}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal de Prescrição */}
      <Dialog open={!!prescricaoDetalhe} onOpenChange={() => setPrescricaoDetalhe(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Prescrição #{prescricaoDetalhe?.id}</DialogTitle>
            <DialogDescription>
              Tipo: {prescricaoDetalhe?.tipo} · Emissão: {formatDate(prescricaoDetalhe?.dataEmissao)}
            </DialogDescription>
          </DialogHeader>
          {prescricaoDetalhe && (
            <div className="space-y-2 text-sm">
              {prescricaoDetalhe.itens.map(item => (
                <div key={item.id} className="rounded-md border p-3">
                  <p className="font-medium">{item.medicamento} — {item.dosagem}</p>
                  <p className="text-xs text-muted-foreground">{item.posologia} · {item.duracao}</p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal de Atestado */}
      <Dialog open={!!atestadoDetalhe} onOpenChange={() => setAtestadoDetalhe(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Atestado #{atestadoDetalhe?.id}</DialogTitle>
            <DialogDescription>Emitido em {formatDate(atestadoDetalhe?.dataEmissao)}</DialogDescription>
          </DialogHeader>
          {atestadoDetalhe && (
            <div className="space-y-2 text-sm">
              <p><span className="font-medium">Dias de afastamento:</span> {atestadoDetalhe.diasAfastamento}</p>
              {atestadoDetalhe.cid10 && <p><span className="font-medium">CID-10:</span> {atestadoDetalhe.cid10}</p>}
              {atestadoDetalhe.observacoes && <p><span className="font-medium">Observações:</span> {atestadoDetalhe.observacoes}</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
