import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useClinicalDraftGuard } from './useClinicalDraftGuard';
import { buildClinicalDraftKey, loadClinicalDraft, saveClinicalDraft } from '@/lib/clinicalDraft';
import { clearStoredAuthSession } from '@/lib/authSession';

describe('useClinicalDraftGuard e limpeza LGPD', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('salva rascunho em sessionStorage com debounce quando dirty e limpa ao chamar clearDraft', () => {
    const saved = { anamnese: '', diagnostico: '' };
    const { result, rerender } = renderHook(
      ({ value }) =>
        useClinicalDraftGuard({
          scope: 'attendance:med@cliniara.com:10',
          value,
          savedSnapshot: saved,
          enabled: true,
          debounceMs: 200,
        }),
      { initialProps: { value: saved } },
    );

    expect(result.current.isDirty).toBe(false);

    rerender({ value: { anamnese: 'Cefaleia intensa', diagnostico: '' } });
    expect(result.current.isDirty).toBe(true);

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(loadClinicalDraft('attendance:med@cliniara.com:10')).toEqual({
      anamnese: 'Cefaleia intensa',
      diagnostico: '',
    });

    act(() => {
      result.current.clearDraft();
    });

    expect(loadClinicalDraft('attendance:med@cliniara.com:10')).toBeNull();
  });

  it('restaura rascunho existente na sessão e sinaliza hasRestoredDraft', () => {
    saveClinicalDraft('attendance:med@cliniara.com:11', {
      anamnese: 'Texto recuperado',
      diagnostico: 'Enxaqueca',
    });

    const onRestore = vi.fn();
    const { result } = renderHook(() =>
      useClinicalDraftGuard({
        scope: 'attendance:med@cliniara.com:11',
        value: { anamnese: '', diagnostico: '' },
        savedSnapshot: { anamnese: '', diagnostico: '' },
        enabled: true,
        onRestore,
      }),
    );

    expect(result.current.hasRestoredDraft).toBe(true);
    expect(onRestore).toHaveBeenCalledWith({
      anamnese: 'Texto recuperado',
      diagnostico: 'Enxaqueca',
    });
  });

  it('clearStoredAuthSession remove todos os rascunhos clínicos do sessionStorage (LGPD)', () => {
    saveClinicalDraft('attendance:med@cliniara.com:12', { anamnese: 'Dado sensível' });
    sessionStorage.setItem('other-key', 'keep');

    expect(sessionStorage.getItem(buildClinicalDraftKey('attendance:med@cliniara.com:12'))).not.toBeNull();

    clearStoredAuthSession();

    expect(sessionStorage.getItem(buildClinicalDraftKey('attendance:med@cliniara.com:12'))).toBeNull();
    expect(sessionStorage.getItem('other-key')).toBe('keep');
  });
});
