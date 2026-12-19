import { Suspense } from "react";
import { AdminMfaForm } from "@/components/features/admin-security/admin-mfa-form";

export const dynamic = "force-dynamic";

export default function AdminMfaPage() {
  return (
    <Suspense>
      <AdminMfaForm />
    </Suspense>
  );
}
