/**
 * Payloads válidos de cadastro para as suítes de fundação (HTTP).
 * Mantidos alinhados aos schemas atuais (partner-register.ts, ong-register.ts, auth.ts).
 */
import { generateValidCnpj, generateValidCpf } from "./cnpj-test-utils.mjs";

export const TEST_PASSWORD = "Ecopet@Forte2026";

export function clientPayload(ts, overrides = {}) {
  const suffix = String(ts).slice(-8);
  return {
    role: "CLIENT",
    name: "Cliente Teste Silva",
    email: `client.${ts}@test.ecopet.local`,
    phone: `+55119${suffix}`,
    username: `cli${suffix}`,
    birthDate: "1990-05-20",
    gender: "MASCULINO",
    password: TEST_PASSWORD,
    confirmPassword: TEST_PASSWORD,
    acceptTerms: true,
    acceptPrivacy: true,
    ...overrides,
  };
}

export function autonomousPartnerPayload(ts, overrides = {}) {
  const suffix = String(ts).slice(-8);
  return {
    role: "PARTNER",
    partnerType: "AUTONOMOUS",
    name: "Parceiro Teste Silva",
    email: `auto.${ts}@test.ecopet.local`,
    phone: `+55119${suffix}`,
    username: `aut${suffix}`,
    activityStartDate: "2018-03-15",
    activityAreas: ["SAUDE_ANIMAL"],
    businessDescription:
      "Atuo há anos com cuidados veterinários e estética pet, oferecendo banho, tosa e consultas preventivas com foco no bem-estar animal e atendimento humanizado.",
    addressDetails: {
      zipCode: "01310-100",
      streetType: "Avenida",
      street: "Paulista",
      number: "1000",
      district: "Bela Vista",
      city: "São Paulo",
      state: "SP",
    },
    operationDetails: { modes: ["BY_APPOINTMENT"], serviceRadius: "KM_10", deliveryOptions: [] },
    financialDetails: { paymentMethods: ["Pix"], pixKeyType: "E-mail", pixKey: `auto.${ts}@test.ecopet.local` },
    cpf: generateValidCpf(ts),
    professionalName: "Pet Care Autônomo",
    password: TEST_PASSWORD,
    confirmPassword: TEST_PASSWORD,
    acceptTerms: true,
    acceptPrivacy: true,
    providedDocumentTypes: ["LEGAL_REP_ID", "RESIDENCE_PROOF"],
    ...overrides,
  };
}

export function individualOngPayload(ts, overrides = {}) {
  const suffix = String(ts).slice(-8);
  return {
    role: "ONG",
    ongType: "INDIVIDUAL",
    name: "Protetor Teste Silva",
    cpf: generateValidCpf(ts),
    email: `prot.${ts}@test.ecopet.local`,
    phone: `+55119${suffix}`,
    username: `prt${suffix}`,
    activityStartDate: "2019-06-01",
    actionTypes: ["RESCUE", "ADOPTION"],
    description:
      "Atuo há anos resgatando animais abandonados e promovendo adoções responsáveis na minha região com foco em bem-estar animal.",
    city: "São Paulo",
    state: "SP",
    password: TEST_PASSWORD,
    confirmPassword: TEST_PASSWORD,
    acceptTerms: true,
    acceptPrivacy: true,
    providedDocumentTypes: ["LEGAL_REP_ID", "CPF_DOC", "RESIDENCE_PROOF"],
    ...overrides,
  };
}

export { generateValidCnpj, generateValidCpf };
