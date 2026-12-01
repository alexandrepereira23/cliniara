export function sanitizeCpf(value: string): string {
  return value.replace(/\D/g, '').slice(0, 11)
}

export function formatCpf(value: string): string {
  const digits = sanitizeCpf(value)
  if (digits.length !== 11) return value
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
}

export function isValidCpf(value: string): boolean {
  const digits = sanitizeCpf(value)
  if (digits.length !== 11) return false
  if (/^(\d)\1{10}$/.test(digits)) return false

  const calcDigit = (length: number, initialWeight: number) => {
    let sum = 0
    for (let i = 0; i < length; i++) {
      sum += Number(digits[i]) * (initialWeight - i)
    }
    const rem = (sum * 10) % 11
    return rem === 10 ? 0 : rem
  }

  return calcDigit(9, 10) === Number(digits[9]) && calcDigit(10, 11) === Number(digits[10])
}

export function formatAgeFromBirthDate(dataNascimento?: string | null, idadeBackend?: number | null): string | null {
  if (typeof idadeBackend === 'number' && idadeBackend >= 0) {
    return `${idadeBackend} ${idadeBackend === 1 ? 'ano' : 'anos'}`
  }
  if (!dataNascimento) return null
  const [y, m, d] = dataNascimento.split('-').map(Number)
  if (!y || !m || !d) return null
  const today = new Date()
  let age = today.getFullYear() - y
  const monthDiff = today.getMonth() + 1 - m
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age--
  }
  if (age < 0) return null
  return `${age} ${age === 1 ? 'ano' : 'anos'}`
}
