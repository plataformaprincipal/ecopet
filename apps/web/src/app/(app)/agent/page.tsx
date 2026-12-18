import type { Metadata } from "next";
import { guardAuth } from "@/lib/auth/guards";
import { AgentWorkspace } from "@/components/features/agent/agent-workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "EccoPet Agent",
  robots: { index: false, follow: false },
};

export default async function AgentPage() {
  await guardAuth("/agent");
  return <AgentWorkspace scope="USER" />;
}
