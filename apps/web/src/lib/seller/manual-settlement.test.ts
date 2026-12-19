import assert from "node:assert/strict";
import { test } from "node:test";
import { manualSettlementActive } from "./eligibility";

test("repasse manual só vale com MANUAL_PAYOUT e a liberação do dono", () => {
  assert.equal(manualSettlementActive({}), false);
  assert.equal(manualSettlementActive({ PARTNER_MANUAL_SETTLEMENT_ENABLED: "true" }), true);
  assert.equal(
    manualSettlementActive({ PARTNER_MANUAL_SETTLEMENT_ENABLED: "true", PARTNER_SETTLEMENT_MODE: "MP_SPLIT" }),
    false
  );
  assert.equal(manualSettlementActive({ PARTNER_MANUAL_SETTLEMENT_ENABLED: "0" }), false);
});
