/** Janelas de tempo das automações diárias (lógica pura, testável). */

const DAY = 86_400_000;

/** Próxima dose entre agora e daqui a 7 dias. */
export function vaccineDueWindow(now: Date): { from: Date; to: Date } {
  return { from: now, to: new Date(now.getTime() + 7 * DAY) };
}

/** Carrinho parado há mais de 24 h e menos de 7 dias. */
export function cartAbandonWindow(now: Date): { from: Date; to: Date } {
  return { from: new Date(now.getTime() - 7 * DAY), to: new Date(now.getTime() - DAY) };
}
