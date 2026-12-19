/** Busca de plantão veterinário 24 h no Google Maps (sem chave de API). */
export function emergencyMapsUrl(coords?: { lat: number; lng: number }): string {
  const query = encodeURIComponent("veterinário 24 horas");
  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    const lat = coords.lat.toFixed(5);
    const lng = coords.lng.toFixed(5);
    return `https://www.google.com/maps/search/${query}/@${lat},${lng},14z`;
  }
  return `https://www.google.com/maps/search/${query}`;
}
