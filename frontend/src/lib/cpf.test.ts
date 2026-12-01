import { describe, expect, it } from 'vitest';
import { formatAgeFromBirthDate, formatCpf, isValidCpf, sanitizeCpf } from './cpf';

describe('cpf utils', () => {
  it('valida dígitos verificadores reais e rejeita sequências inválidas', () => {
    expect(isValidCpf('52998224725')).toBe(true);
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('12345678901')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('12345')).toBe(false);
  });

  it('sanitiza, formata CPF e calcula/formata idade', () => {
    expect(sanitizeCpf('529.982.247-25')).toBe('52998224725');
    expect(formatCpf('52998224725')).toBe('529.982.247-25');
    expect(formatAgeFromBirthDate(null, 34)).toBe('34 anos');
    expect(formatAgeFromBirthDate(null, 1)).toBe('1 ano');
    expect(formatAgeFromBirthDate(null, null)).toBeNull();
  });
});
