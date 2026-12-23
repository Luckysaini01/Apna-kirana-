export function normalizeIndianPhone(value: string): string {
  return value.replace(/\D/g, '').slice(-10);
}

export function isValidIndianPhone(value: string): boolean {
  const phone = normalizeIndianPhone(value);
  return /^\d{10}$/.test(phone) && /^[6-9]/.test(phone);
}

export function isValidPin(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export function isValidPositiveQuantity(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function isValidNonNegativeAmount(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

export function calculateLineTotal(qty: number, rate: number): number {
  if (!isValidPositiveQuantity(qty) || !isValidNonNegativeAmount(rate)) return 0;
  return Math.round(qty * rate * 100) / 100;
}
