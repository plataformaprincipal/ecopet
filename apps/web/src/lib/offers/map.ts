import "server-only";
import { geocodeAddressQuery } from "@/lib/google-maps/geocoding";
import { getGoogleMapsServerApiKey } from "@/lib/google-maps/server-config";
import type { OfferDoc } from "./doc";
import { OfferError } from "./errors";

const MAX_MARKERS = 15;
const LABELS = "123456789ABCDEF";

/** Primeira tabela com coluna "Endereço": é dela que saem os marcadores. */
export function addressRows(doc: OfferDoc): { table: number; column: number; rows: string[] } | null {
  for (const [table, t] of doc.tables.entries()) {
    const column = t.columns.findIndex((c) => /endere[cç]o/i.test(c));
    if (column >= 0) return { table, column, rows: t.rows.map((r) => r[column] ?? "") };
  }
  return null;
}

/**
 * Geocodifica os endereços encontrados e devolve o mapa com marcadores numerados,
 * que correspondem à coluna "Mapa" da tabela. Endereço não localizado fica sem número.
 */
export async function addMap(doc: OfferDoc, city: string): Promise<{ doc: OfferDoc; image: { bytes: Buffer; mimeType: string } }> {
  const found = addressRows(doc);
  const key = getGoogleMapsServerApiKey();
  if (!key) throw new OfferError("MAPS_UNAVAILABLE", "O serviço de mapas não está configurado.", 503);
  if (!found) throw new OfferError("INVALID_RESULT", "A pesquisa não trouxe endereços para o mapa.", 503);
  const points = await Promise.all(
    found.rows.slice(0, MAX_MARKERS).map(async (a) => {
      if (a.length < 8 || /n[aã]o informado/i.test(a)) return null;
      const g = await geocodeAddressQuery(`${a}, ${city}`).catch(() => null);
      // Só o centro da cidade não é a localização do estabelecimento.
      return g && g.latitude != null && g.longitude != null && g.locationAccuracy !== "APPROXIMATE" ? { lat: g.latitude, lng: g.longitude } : null;
    })
  );
  const url = new URL("https://maps.googleapis.com/maps/api/staticmap");
  url.searchParams.set("size", "640x480");
  url.searchParams.set("scale", "2");
  url.searchParams.set("format", "png");
  url.searchParams.set("language", "pt-BR");
  let n = 0;
  const labels = points.map((p) => {
    if (!p) return "";
    const label = LABELS[n++]!;
    url.searchParams.append("markers", `color:0x116638|label:${label}|${p.lat},${p.lng}`);
    return label;
  });
  if (!n) throw new OfferError("INVALID_RESULT", "Nenhum endereço pôde ser localizado no mapa.", 503);
  url.searchParams.set("key", key);
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) throw new OfferError("MAPS_UNAVAILABLE", "O mapa não pôde ser gerado.", 503);
  const tables = doc.tables.map((t, i) => (i !== found.table ? t : { ...t, columns: ["Mapa", ...t.columns], rows: t.rows.map((r, k) => [labels[k] ?? "", ...r]) }));
  const missing = found.rows.length - n;
  return {
    doc: { ...doc, tables, missingData: missing ? [...doc.missingData, `${missing} endereço(s) sem localização exata no mapa.`] : doc.missingData },
    image: { bytes: Buffer.from(await res.arrayBuffer()), mimeType: "image/png" },
  };
}
