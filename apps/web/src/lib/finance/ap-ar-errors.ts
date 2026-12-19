/** Erro de regra do ERP financeiro (código estável + status HTTP). */
export class ApArError extends Error {
  constructor(
    public code: string,
    public status = 400
  ) {
    super(code);
  }
}
