import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadClinicalDraft,
  removeClinicalDraft,
  saveClinicalDraft,
} from '@/lib/clinicalDraft';

interface UseClinicalDraftGuardOptions<T> {
  scope: string | null;
  value: T;
  savedSnapshot: T;
  enabled: boolean;
  onRestore?: (draft: T) => void;
  debounceMs?: number;
}

export function useClinicalDraftGuard<T>({
  scope,
  value,
  savedSnapshot,
  enabled,
  onRestore,
  debounceMs = 400,
}: UseClinicalDraftGuardOptions<T>) {
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const restoredForScopeRef = useRef<string | null>(null);
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;

  const serializedValue = useMemo(() => JSON.stringify(value), [value]);
  const serializedSaved = useMemo(() => JSON.stringify(savedSnapshot), [savedSnapshot]);
  const isDirty = enabled && serializedValue !== serializedSaved;

  // Restaura rascunho local uma unica vez quando o contexto fica pronto
  useEffect(() => {
    if (!enabled || !scope) return;
    if (restoredForScopeRef.current === scope) return;
    restoredForScopeRef.current = scope;

    const stored = loadClinicalDraft<T>(scope);
    if (stored && JSON.stringify(stored) !== serializedSaved) {
      setHasRestoredDraft(true);
      onRestoreRef.current?.(stored);
    }
  }, [enabled, scope, serializedSaved]);

  // Persiste automaticamente com debounce enquanto houver alteracoes nao salvas
  useEffect(() => {
    if (!enabled || !scope) return;
    if (!isDirty) {
      removeClinicalDraft(scope);
      return;
    }

    const timer = window.setTimeout(() => {
      saveClinicalDraft(scope, value);
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [enabled, scope, isDirty, value, debounceMs]);

  // Protege contra fechamento ou recarregamento acidental da aba
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const clearDraft = useCallback(() => {
    if (scope) {
      removeClinicalDraft(scope);
    }
    setHasRestoredDraft(false);
  }, [scope]);

  return {
    isDirty,
    hasRestoredDraft,
    clearDraft,
  };
}
