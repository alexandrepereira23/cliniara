import { useState } from 'react';
import { AlertTriangle, Plus, Trash2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { alergiasApi } from '@/api/alergias';
import { extractApiError } from '@/lib/utils';
import type { AlergiaPaciente, GravidadeAlergia, TipoAlergia } from '@/types/api';

const tipoLabel: Record<TipoAlergia, string> = {
  MEDICAMENTO: 'Medicamento',
  ALIMENTO: 'Alimento',
  AMBIENTAL: 'Ambiental',
  OUTRO: 'Outro',
};

const gravidadeLabel: Record<GravidadeAlergia, string> = {
  GRAVE: 'Grave',
  MODERADA: 'Moderada',
  LEVE: 'Leve',
};

const gravidadeChipClass: Record<GravidadeAlergia, string> = {
  GRAVE: 'border-red-300 bg-red-50 text-red-800',
  MODERADA: 'border-amber-300 bg-amber-50 text-amber-800',
  LEVE: 'border-slate-300 bg-slate-50 text-slate-700',
};

interface AlergiasBannerProps {
  pacienteId: number;
  alergias: AlergiaPaciente[];
  canManage: boolean;
  onChange: (next: AlergiaPaciente[]) => void;
}

export function AlergiasBanner({ pacienteId, alergias, canManage, onChange }: AlergiasBannerProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{
    tipo: TipoAlergia;
    substancia: string;
    gravidade: GravidadeAlergia;
    observacoes: string;
  }>({
    tipo: 'MEDICAMENTO',
    substancia: '',
    gravidade: 'MODERADA',
    observacoes: '',
  });

  const hasGrave = alergias.some(a => a.gravidade === 'GRAVE');

  const handleCreate = async () => {
    if (!form.substancia.trim()) {
      toast.error('Informe a substância ou agente causador');
      return;
    }
    setSaving(true);
    try {
      const criada = await alergiasApi.create(pacienteId, {
        tipo: form.tipo,
        substancia: form.substancia.trim(),
        gravidade: form.gravidade,
        observacoes: form.observacoes.trim() || undefined,
      });
      const ordem: Record<GravidadeAlergia, number> = { GRAVE: 0, MODERADA: 1, LEVE: 2 };
      const atualizada = [...alergias, criada].sort(
        (a, b) => ordem[a.gravidade] - ordem[b.gravidade] || a.substancia.localeCompare(b.substancia),
      );
      onChange(atualizada);
      setForm({ tipo: 'MEDICAMENTO', substancia: '', gravidade: 'MODERADA', observacoes: '' });
      setOpen(false);
      toast.success('Alergia registrada com sucesso');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao registrar alergia'));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (alergiaId: number) => {
    try {
      await alergiasApi.remove(pacienteId, alergiaId);
      onChange(alergias.filter(a => a.id !== alergiaId));
      toast.success('Alergia removida dos alertas ativos');
    } catch (err) {
      toast.error(extractApiError(err, 'Erro ao remover alergia'));
    }
  };

  return (
    <>
      <div
        className={`rounded-lg border p-4 ${
          hasGrave
            ? 'border-red-300 bg-red-50/70'
            : alergias.length > 0
            ? 'border-amber-300 bg-amber-50/60'
            : 'border-border bg-muted/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {hasGrave ? (
              <ShieldAlert className="h-5 w-5 text-red-700 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />
            )}
            <div>
              <p className="text-sm font-semibold text-foreground">
                Alergias e Alertas Clínicos ({alergias.length})
              </p>
              {alergias.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Nenhuma alergia registrada para este paciente até o momento.
                </p>
              )}
            </div>
          </div>

          {canManage && (
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Registrar alergia
            </Button>
          )}
        </div>

        {alergias.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {alergias.map(a => (
              <div
                key={a.id}
                className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${gravidadeChipClass[a.gravidade]}`}
              >
                <span className="font-semibold">{a.substancia}</span>
                <span className="opacity-80">
                  · {tipoLabel[a.tipo]} · {gravidadeLabel[a.gravidade]}
                </span>
                {a.observacoes && <span className="opacity-80">({a.observacoes})</span>}
                {canManage && (
                  <button
                    type="button"
                    aria-label={`Remover alergia ${a.substancia}`}
                    onClick={() => handleRemove(a.id)}
                    className="ml-1 rounded p-0.5 hover:bg-black/10"
                    title="Inativar alerta"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar Alergia / Alerta Clínico</DialogTitle>
            <DialogDescription>
              Alertas registrados ficam visíveis no topo de todos os atendimentos deste paciente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="alergia-tipo">Tipo *</Label>
                <Select value={form.tipo} onValueChange={v => setForm(p => ({ ...p, tipo: v as TipoAlergia }))}>
                  <SelectTrigger id="alergia-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MEDICAMENTO">Medicamento</SelectItem>
                    <SelectItem value="ALIMENTO">Alimento</SelectItem>
                    <SelectItem value="AMBIENTAL">Ambiental</SelectItem>
                    <SelectItem value="OUTRO">Outro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="alergia-gravidade">Gravidade *</Label>
                <Select
                  value={form.gravidade}
                  onValueChange={v => setForm(p => ({ ...p, gravidade: v as GravidadeAlergia }))}
                >
                  <SelectTrigger id="alergia-gravidade">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GRAVE">Grave</SelectItem>
                    <SelectItem value="MODERADA">Moderada</SelectItem>
                    <SelectItem value="LEVE">Leve</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="mb-1.5 block" htmlFor="alergia-substancia">Substância / Agente *</Label>
              <Input
                id="alergia-substancia"
                value={form.substancia}
                onChange={e => setForm(p => ({ ...p, substancia: e.target.value }))}
                placeholder="Ex.: Dipirona, Penicilina, Látex..."
                maxLength={150}
              />
            </div>

            <div>
              <Label className="mb-1.5 block" htmlFor="alergia-obs">Reação / Observações</Label>
              <Textarea
                id="alergia-obs"
                value={form.observacoes}
                onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))}
                placeholder="Ex.: Urticária generalizada, edema de glote..."
                rows={3}
                maxLength={500}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={saving}>
                {saving ? 'Salvando...' : 'Salvar alerta'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
