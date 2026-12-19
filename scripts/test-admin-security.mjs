/**
 * Admin só para autorizados + verificação em duas etapas, contra o servidor real.
 * Roda num servidor SEM ADMIN_SECURITY_RELAXED (regras de produção) e com
 * ECOPET_STABLE_TEST_SERVER=1 + AUTH_TEST_EXPOSE_OTP=1 (o código volta na resposta só aqui).
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const WEB = process.env.WEB_URL || "http://localhost:3100";
const prisma = new PrismaClient();
const PASSWORD = "Adm!nTest-2026-x";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

class Jar {
  constructor() { this.c = new Map(); }
  header() { return [...this.c].map(([k, v]) => `${k}=${v}`).join("; "); }
  store(res) {
    const all = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
    for (const line of all) {
      const [pair] = line.split(";");
      const i = pair.indexOf("=");
      if (i > 0) this.c.set(pair.slice(0, i).trim(), pair.slice(i + 1));
    }
  }
}

async function req(jar, path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (jar.c.size) headers.Cookie = jar.header();
  const res = await fetch(`${WEB}${path}`, { redirect: "manual", ...opts, headers });
  jar.store(res);
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, data, location: res.headers.get("location") };
}

const ids = [];
async function makeAdmin(tag) {
  const email = `adm.sec.${tag}.${Date.now()}@test.ecopet.local`;
  const u = await prisma.user.create({
    data: { email, name: `Admin ${tag}`, role: "ADMIN", accountStatus: "ACTIVE", passwordHash: await bcrypt.hash(PASSWORD, 10) },
  });
  ids.push(u.id);
  const jar = new Jar();
  const login = await req(jar, "/api/auth/login", { method: "POST", body: JSON.stringify({ email, password: PASSWORD }) });
  assert(login.status === 200, `login ${tag} → ${login.status}`);
  return { u, jar };
}

async function main() {
  const a = await makeAdmin("a");
  let r = await req(a.jar, "/api/admin/dashboard");
  assert(r.status === 403 && r.data?.error?.code === "ADMIN_NOT_AUTHORIZED", `ADMIN sem autorização → ${r.status} ${JSON.stringify(r.data).slice(0, 120)}`);
  r = await req(a.jar, "/api/auth/admin-mfa/send", { method: "POST", body: "{}" });
  assert(r.status === 403, `código para não autorizado → ${r.status}`);
  r = await req(a.jar, "/admin");
  assert(r.status >= 300 && r.status < 400 && String(r.location).includes("/seguranca-admin/verificar"), `página /admin sem código → ${r.status} ${r.location}`);
  console.log("✓ ADMIN sem convite/autorização não entra (API e página)");

  await prisma.adminStaffAccess.create({ data: { userId: a.u.id, profile: "SUPER_ADMIN", overrides: {}, active: true, updatedById: a.u.id } });
  r = await req(a.jar, "/api/admin/dashboard");
  assert(r.status === 401 && r.data?.error?.code === "ADMIN_MFA_REQUIRED", `autorizado sem código → ${r.status}`);
  r = await req(a.jar, "/admin/financeiro");
  assert(r.status >= 300 && r.status < 400 && String(r.location).includes("/seguranca-admin/verificar"), `página sem código → ${r.status} ${r.location}`);
  console.log("✓ autorizado precisa do código (API 401, página vai para a verificação)");

  r = await req(a.jar, "/api/auth/admin-mfa/send", { method: "POST", body: "{}" });
  assert(r.status === 200 && r.data?.data?.status === "SENT" && /^\d{6}$/.test(r.data?.data?.devCode ?? ""), `envio automático → ${r.status} ${JSON.stringify(r.data).slice(0, 160)}`);
  const code = r.data.data.devCode;
  r = await req(a.jar, "/api/auth/admin-mfa/send", { method: "POST", body: "{}" });
  assert(r.data?.data?.status === "RECENT", "recarregar a tela não reenvia em menos de 1 minuto");
  const wrong = code === "000000" ? "111111" : "000000";
  r = await req(a.jar, "/api/auth/admin-mfa/verify", { method: "POST", body: JSON.stringify({ code: wrong }) });
  assert(r.status === 400 && r.data?.error?.code === "INVALID", `código errado → ${r.status}`);
  r = await req(a.jar, "/api/auth/admin-mfa/verify", { method: "POST", body: JSON.stringify({ code }) });
  assert(r.status === 200, `código certo → ${r.status}`);
  assert(a.jar.c.has("ecopet-admin-mfa"), "cookie da verificação gravado");
  r = await req(a.jar, "/api/admin/dashboard");
  assert(r.status === 200, `Admin depois do código → ${r.status}`);
  r = await req(a.jar, "/admin");
  assert(r.status === 200, `página /admin depois do código → ${r.status}`);
  r = await req(a.jar, "/api/auth/admin-mfa/verify", { method: "POST", body: JSON.stringify({ code }) });
  assert(r.status === 400, `código reutilizado → ${r.status}`);
  console.log("✓ código por e-mail, errado recusado, certo libera, não reutiliza");

  const b = await makeAdmin("b");
  await prisma.adminStaffAccess.create({ data: { userId: b.u.id, profile: "LEITURA", overrides: {}, active: true, updatedById: a.u.id } });
  b.jar.c.set("ecopet-admin-mfa", a.jar.c.get("ecopet-admin-mfa"));
  r = await req(b.jar, "/api/admin/dashboard");
  assert(r.status === 401, `cookie de outra pessoa não vale → ${r.status}`);
  console.log("✓ verificação é por pessoa");

  r = await req(a.jar, "/api/admin/rh/convites", { method: "POST", body: JSON.stringify({ email: "x@y.com", profile: "DONO" }) });
  assert(r.status === 400, `perfil inválido no convite → ${r.status}`);
  await prisma.adminStaffAccess.update({ where: { userId: a.u.id }, data: { active: false } });
  r = await req(a.jar, "/api/admin/dashboard");
  assert(r.status === 403, `acesso desativado bloqueia na hora → ${r.status}`);
  console.log("✓ desativar o acesso bloqueia mesmo com código válido");
}

main()
  .then(() => console.log("admin-security: OK"))
  .catch((e) => {
    console.error("admin-security: FALHOU", e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.verificationCode.deleteMany({ where: { userId: { in: ids } } }).catch(() => undefined);
    await prisma.adminStaffAccess.deleteMany({ where: { userId: { in: ids } } }).catch(() => undefined);
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: ids } } }).catch(() => undefined);
    await prisma.$disconnect();
  });
