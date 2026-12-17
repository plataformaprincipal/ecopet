import assert from "node:assert/strict";
import { test } from "node:test";

import { resolveSiteUrl } from "./site-url";

test("SEO usa o domínio oficial em vez de *.vercel.app", () => {
  assert.equal(resolveSiteUrl({}), "https://www.eccopet.com");
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_APP_URL: "https://ecopet-web.vercel.app" }), "https://www.eccopet.com");
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_APP_URL: "https://eccopet.com/" }), "https://eccopet.com");
  assert.equal(
    resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://www.eccopet.com", NEXT_PUBLIC_APP_URL: "https://x.vercel.app" }),
    "https://www.eccopet.com",
  );
});
