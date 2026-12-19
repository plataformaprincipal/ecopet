import test from "node:test";
import assert from "node:assert/strict";
import { canAccessRoute } from "@/lib/edge/permissions";
import { canAccessRoute as canAccessRouteApp } from "@/lib/permissions";
import { isPublicPath } from "@/lib/edge/routes";

test("quem compra consegue abrir a própria compra, em qualquer perfil", () => {
  for (const role of ["CLIENT", "PARTNER", "ONG", "ADMIN"] as const) {
    for (const path of ["/minhas-ofertas", "/minhas-ofertas/abc", "/ofertas", "/familia", "/equipe"]) {
      assert.ok(canAccessRoute(role, path), `${role} ${path}`);
      assert.ok(canAccessRouteApp(role, path), `app ${role} ${path}`);
    }
  }
});

test("seguros, loja e páginas compartilhadas abrem sem login; compras não", () => {
  for (const path of ["/marketplace/seguro", "/marketplace/saude/planos", "/ofertas", "/pagina/abc"]) assert.ok(isPublicPath(path), path);
  assert.equal(isPublicPath("/minhas-ofertas"), false);
});
