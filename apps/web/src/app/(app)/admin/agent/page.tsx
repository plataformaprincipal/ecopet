import type { Metadata } from "next";
import { AdminAgentPanel } from "@/components/features/agent/admin-agent-panel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "EccoPet Agent corporativo",
  robots: { index: false, follow: false },
};

/** O layout de /admin já exige ADMIN (guardAdmin). */
export default function AdminAgentPage() {
  return <AdminAgentPanel />;
}
