import fs from "fs";

/**
 * O OTP de teste só sai quando AUTH_TEST_EXPOSE_OTP=1 e o processo NÃO está
 * em um deploy do Vercel. Em `next start` o Next força NODE_ENV=production,
 * então suites de CI (CI=true, fora do Vercel) também são aceitas.
 * Produção real nunca expõe: VERCEL/VERCEL_ENV sempre bloqueiam, e
 * validate-production-env recusa AUTH_TEST_EXPOSE_OTP em produção.
 */
export function isTestOtpExposureAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.AUTH_TEST_EXPOSE_OTP !== "1") return false;
  if (env.VERCEL || env.VERCEL_ENV) return false;
  if (env.NODE_ENV !== "production") return true;
  return env.CI === "true" || env.CI === "1";
}

/** Expõe OTP em testes automatizados — nunca em produção. */
export function exposeDevOtp(otp: string): string | undefined {
  return isTestOtpExposureAllowed() ? otp : undefined;
}

export function writeDevOtpFile(otp: string): void {
  if (!isTestOtpExposureAllowed()) return;
  const file = process.env.PASSWORD_RESET_TEST_OTP_FILE?.trim();
  if (!file) return;
  try {
    fs.writeFileSync(file, otp, "utf8");
  } catch {
    /* ignore */
  }
}
