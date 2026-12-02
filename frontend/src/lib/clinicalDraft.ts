const DRAFT_PREFIX = 'cliniara:draft:';

function getSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function buildClinicalDraftKey(scope: string): string {
  return `${DRAFT_PREFIX}${scope}`;
}

export function saveClinicalDraft<T>(scope: string, data: T): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(buildClinicalDraftKey(scope), JSON.stringify(data));
  } catch {
    // Ignora quota/erros de storage privado sem interromper o atendimento
  }
}

export function loadClinicalDraft<T>(scope: string): T | null {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(buildClinicalDraftKey(scope));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function removeClinicalDraft(scope: string): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(buildClinicalDraftKey(scope));
  } catch {
    // noop
  }
}

/**
 * Remove todos os rascunhos clinicos armazenados na sessao atual.
 * Chamado obrigatoriamente no logout e na expiracao de token (401) por conformidade LGPD.
 */
export function clearAllClinicalDrafts(): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(DRAFT_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => storage.removeItem(k));
  } catch {
    // noop
  }
}
