import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateMarketplaceSplit,
  manualSettlementCheckoutEnabled,
  partnerSettlementAvailable,
  partnerSettlementMode,
  evaluateSplitCapability,
  marketplaceParamsForOrdersApi,
  proportionalApplicationFee,
} from "./split-capability";

describe("split capability", () => {
  it("never reports splitReady even with oauth env and flag", () => {
    const cap = evaluateSplitCapability({
      MERCADO_PAGO_CLIENT_ID: "app",
      MERCADO_PAGO_CLIENT_SECRET: "secret",
      MP_MARKETPLACE_SPLIT_ENABLED: "1",
    });
    assert.equal(cap.splitReady, false);
    assert.equal(cap.decision, "SPLIT_REQUIRES_MP_ENABLEMENT");
    assert.equal(cap.topology, "ONE_ORDER_ONE_PARTNER");
    assert.equal(cap.marketplaceFeeCompatibleWithCurrentCheckout, false);
    assert.deepEqual(marketplaceParamsForOrdersApi(cap), {});
  });

  it("records missing oauth credentials", () => {
    const cap = evaluateSplitCapability({});
    assert.equal(cap.sellerOAuthConfigured, false);
    assert.ok(cap.reasons.some((r) => r.includes("CLIENT_ID")));
  });

  it("marks order split ready only with connected collector and fee", () => {
    const cap = evaluateMarketplaceSplit({
      source: {
        MERCADO_PAGO_CLIENT_ID: "app",
        MERCADO_PAGO_CLIENT_SECRET: "secret",
        PARTNER_SETTLEMENT_MODE: "MP_SPLIT",
        MP_MARKETPLACE_SPLIT_ENABLED: "1",
      },
      partnerConnection: { status: "CONNECTED", mpUserId: "123456" },
      applicationFeeAmount: 12.5,
      transactionAmount: 100,
    });
    assert.equal(cap.splitReady, true);
    assert.equal(cap.decision, "SPLIT_READY");
    assert.equal(cap.mpProduct, "payments_api_marketplace");
    assert.equal(cap.collectorId, "123456");
  });

  it("keeps splitReady false without partner connection", () => {
    const cap = evaluateMarketplaceSplit({
      source: {
        MERCADO_PAGO_CLIENT_ID: "app",
        MERCADO_PAGO_CLIENT_SECRET: "secret",
        PARTNER_SETTLEMENT_MODE: "MP_SPLIT",
        MP_MARKETPLACE_SPLIT_ENABLED: "1",
      },
      partnerConnection: { status: "NOT_CONNECTED", mpUserId: null },
      applicationFeeAmount: 12.5,
      transactionAmount: 100,
    });
    assert.equal(cap.splitReady, false);
    assert.equal(cap.mpProduct, "orders_api_platform_collector");
  });

  it("blocks multi-partner carts", () => {
    const cap = evaluateMarketplaceSplit({
      source: {
        MERCADO_PAGO_CLIENT_ID: "app",
        MERCADO_PAGO_CLIENT_SECRET: "secret",
        PARTNER_SETTLEMENT_MODE: "MP_SPLIT",
        MP_MARKETPLACE_SPLIT_ENABLED: "1",
      },
      partnerConnection: { status: "CONNECTED", mpUserId: "123456" },
      multiPartnerCart: true,
      applicationFeeAmount: 12.5,
      transactionAmount: 100,
    });
    assert.equal(cap.splitReady, false);
    assert.equal(cap.decision, "ARCHITECTURE_BLOCKED");
  });

  it("activates order split from partner connection even if platform flag unset", () => {
    const cap = evaluateMarketplaceSplit({
      source: {
        MERCADO_PAGO_CLIENT_ID: "app",
        MERCADO_PAGO_CLIENT_SECRET: "secret",
        PARTNER_SETTLEMENT_MODE: "MP_SPLIT",
      },
      partnerConnection: { status: "CONNECTED", mpUserId: "123456" },
      applicationFeeAmount: 12.5,
      transactionAmount: 100,
    });
    assert.equal(cap.splitReady, true);
  });

  it("honors explicit platform kill-switch", () => {
    const cap = evaluateMarketplaceSplit({
      source: {
        MERCADO_PAGO_CLIENT_ID: "app",
        MERCADO_PAGO_CLIENT_SECRET: "secret",
        PARTNER_SETTLEMENT_MODE: "MP_SPLIT",
        MP_MARKETPLACE_SPLIT_ENABLED: "0",
      },
      partnerConnection: { status: "CONNECTED", mpUserId: "123456" },
      applicationFeeAmount: 12.5,
      transactionAmount: 100,
    });
    assert.equal(cap.splitReady, false);
  });

  it("computes proportional application_fee on refund", () => {
    assert.equal(
      proportionalApplicationFee({ originalAmount: 100, refundAmount: 50, applicationFee: 10 }),
      5
    );
  });

  it("política do dono: sem PARTNER_SETTLEMENT_MODE o modo é repasse manual e nunca há split", () => {
    const source = {
      MERCADO_PAGO_CLIENT_ID: "app",
      MERCADO_PAGO_CLIENT_SECRET: "secret",
      MP_MARKETPLACE_SPLIT_ENABLED: "1",
    };
    assert.equal(partnerSettlementMode(source), "MANUAL_PAYOUT");
    const cap = evaluateMarketplaceSplit({
      source,
      partnerConnection: { status: "CONNECTED", mpUserId: "123456" },
      applicationFeeAmount: 12,
      transactionAmount: 100,
    });
    assert.equal(cap.splitReady, false);
    assert.equal(cap.mpProduct, "orders_api_platform_collector");
    assert.ok(cap.reasons.some((r) => r.includes("MANUAL_PAYOUT")));
  });

  it("repasse manual: checkout de parceiro fica fechado até liberação explícita", () => {
    const cap = { splitReady: false, topology: "ONE_ORDER_ONE_PARTNER" as const };
    assert.equal(manualSettlementCheckoutEnabled({}), false);
    assert.equal(partnerSettlementAvailable(cap, {}), false);
    assert.equal(partnerSettlementAvailable(cap, { PARTNER_MANUAL_SETTLEMENT_ENABLED: "true" }), true);
    assert.equal(
      partnerSettlementAvailable({ splitReady: false, topology: "ONE_ORDER_MULTI_PARTNER" }, { PARTNER_MANUAL_SETTLEMENT_ENABLED: "true" }),
      false
    );
    assert.equal(partnerSettlementAvailable(cap, { PARTNER_SETTLEMENT_MODE: "MP_SPLIT", PARTNER_MANUAL_SETTLEMENT_ENABLED: "true" }), false);
    assert.equal(partnerSettlementAvailable({ ...cap, splitReady: true }, { PARTNER_SETTLEMENT_MODE: "MP_SPLIT" }), true);
  });
});
