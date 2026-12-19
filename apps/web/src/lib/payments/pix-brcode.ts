/**
 * BR Code (Pix "copia e cola") estático com valor, no padrão EMV do Banco Central.
 * Usado no Pix direto: o cliente paga para a chave da EccoPet e o Admin confirma.
 */

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** Remove acentos e caracteres fora do conjunto aceito pelo BR Code. */
export function sanitizePixText(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .\-]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, max);
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), exigido no campo 63. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export type PixBrCodeInput = {
  key: string;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txid: string;
  description?: string;
};

export function buildPixBrCode(input: PixBrCodeInput): string {
  if (!input.key.trim()) throw new Error("PIX_KEY_REQUIRED");
  if (!(input.amount > 0)) throw new Error("PIX_AMOUNT_INVALID");
  const txid = input.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const account =
    field("00", "br.gov.bcb.pix") +
    field("01", input.key.trim()) +
    (input.description ? field("02", sanitizePixText(input.description, 40)) : "");
  const payload =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    field("54", input.amount.toFixed(2)) +
    field("58", "BR") +
    field("59", sanitizePixText(input.merchantName, 25) || "ECCOPET") +
    field("60", sanitizePixText(input.merchantCity, 15) || "JOAO PESSOA") +
    field("62", field("05", txid)) +
    "6304";
  return payload + crc16(payload);
}
