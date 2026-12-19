/** Pix direto: o cliente paga para a chave Pix da EccoPet e o Admin confirma o recebimento. */

export const MANUAL_PIX_PROVIDER = "pix_manual";

export type ManualPixConfig = {
  enabled: boolean;
  key: string;
  keyType: string;
  holder: string;
  bank: string;
  city: string;
};

export function manualPixConfig(source: Record<string, string | undefined> = process.env): ManualPixConfig {
  const key = (source.PIX_MANUAL_KEY ?? source.PIX_RECEIVER_KEY ?? "").trim();
  const holder = (source.PIX_MANUAL_HOLDER ?? "").trim();
  const flag = (source.PIX_MANUAL_ENABLED ?? "").trim().toLowerCase();
  const off = flag === "0" || flag === "false" || flag === "off" || flag === "no";
  return {
    enabled: Boolean(key && holder) && !off,
    key,
    keyType: (source.PIX_MANUAL_KEY_TYPE ?? "").trim() || guessKeyType(key),
    holder,
    bank: (source.PIX_MANUAL_BANK ?? "").trim(),
    city: (source.PIX_MANUAL_CITY ?? "").trim() || "Joao Pessoa",
  };
}

export function guessKeyType(key: string): string {
  const digits = key.replace(/\D/g, "");
  if (key.includes("@")) return "E-mail";
  if (/^\d{14}$/.test(digits) && !key.startsWith("+")) return "CNPJ";
  if (/^\d{11}$/.test(digits) && !key.startsWith("+")) return "CPF";
  if (key.startsWith("+")) return "Telefone";
  return "Chave aleatória";
}

/** Identificador curto do pedido usado no Pix (txid, até 25 caracteres alfanuméricos). */
export function manualPixTxid(orderNumber: number | string, paymentId: string): string {
  return `ECP${orderNumber}${paymentId.slice(-8)}`.replace(/[^A-Za-z0-9]/g, "").slice(0, 25);
}
