/** Janela do mês no fuso de Brasília (UTC-3, sem horário de verão desde 2019). Lógica pura. */
export function monthStartSaoPaulo(now: Date): Date {
  const local = new Date(now.getTime() - 3 * 3_600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 3, 0, 0));
}

export function nextMonthStartSaoPaulo(now: Date): Date {
  const start = monthStartSaoPaulo(now);
  const local = new Date(start.getTime() - 3 * 3_600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1, 3, 0, 0));
}

export function freeUsesRemaining(usedThisMonth: number, monthlyAllowance: number): number {
  return Math.max(0, monthlyAllowance - usedThisMonth);
}
