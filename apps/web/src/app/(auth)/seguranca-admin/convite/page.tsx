import { Suspense } from "react";
import { AdminInviteAccept } from "@/components/features/admin-security/admin-invite-accept";

export const dynamic = "force-dynamic";

export default function AdminInvitePage() {
  return (
    <Suspense>
      <AdminInviteAccept />
    </Suspense>
  );
}
