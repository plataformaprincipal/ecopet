import { test } from "node:test";
import assert from "node:assert/strict";
import { emergencyMapsUrl } from "./emergency-maps";

test("emergencyMapsUrl centraliza na localização quando há coordenadas", () => {
  const url = emergencyMapsUrl({ lat: -7.11532, lng: -34.86105 });
  assert.ok(url.startsWith("https://www.google.com/maps/search/"));
  assert.ok(url.includes("@-7.11532,-34.86105,14z"));
});

test("emergencyMapsUrl funciona sem localização", () => {
  assert.equal(emergencyMapsUrl(), "https://www.google.com/maps/search/veterin%C3%A1rio%2024%20horas");
  assert.equal(emergencyMapsUrl({ lat: Number.NaN, lng: 1 }), "https://www.google.com/maps/search/veterin%C3%A1rio%2024%20horas");
});
