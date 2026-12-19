import { test } from "node:test";
import assert from "node:assert/strict";
import { canAccessRoute } from "./permissions";
import { canAccessRoute as serverCanAccess } from "../permissions";

test("Admin abre a verificação em duas etapas (sem laço de redirecionamento)", () => {
  assert.equal(canAccessRoute("ADMIN", "/seguranca-admin/verificar"), true);
  assert.equal(serverCanAccess("ADMIN", "/seguranca-admin/verificar"), true);
  assert.equal(canAccessRoute("CLIENT", "/seguranca-admin/verificar"), false);
});
