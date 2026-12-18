import test from "node:test";
import assert from "node:assert/strict";
import { isTestOtpExposureAllowed } from "./recovery-otp-dev";

test("OTP de teste: só com AUTH_TEST_EXPOSE_OTP=1", () => {
  assert.equal(isTestOtpExposureAllowed({ NODE_ENV: "test" }), false);
  assert.equal(isTestOtpExposureAllowed({ NODE_ENV: "test", AUTH_TEST_EXPOSE_OTP: "1" }), true);
});

test("OTP de teste: next start no CI é aceito", () => {
  assert.equal(isTestOtpExposureAllowed({ NODE_ENV: "production", AUTH_TEST_EXPOSE_OTP: "1", CI: "true" }), true);
  assert.equal(isTestOtpExposureAllowed({ NODE_ENV: "production", AUTH_TEST_EXPOSE_OTP: "1" }), false);
});

test("OTP de teste: nunca em deploy do Vercel", () => {
  assert.equal(isTestOtpExposureAllowed({ NODE_ENV: "production", AUTH_TEST_EXPOSE_OTP: "1", CI: "1", VERCEL: "1" }), false);
  assert.equal(isTestOtpExposureAllowed({ NODE_ENV: "development", AUTH_TEST_EXPOSE_OTP: "1", VERCEL_ENV: "preview" }), false);
});
