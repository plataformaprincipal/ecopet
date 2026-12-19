import Link from "next/link";
import { T } from "@/components/shared/i18n/t";
import { AdminModulePage } from "@/components/features/admin/admin-module-page";

export default function AdminPage() {
  return (
    <div className="space-y-4">
      <div className="px-6 pt-4 text-sm">
        <Link href="/admin/contabil/dre" className="underline">
          <T k="adm.page.dreGerencial" />
        </Link>
        {" · "}
        <Link href="/admin/financeiro/contas" className="underline">
          <T k="adm.page.contasPagarReceber" />
        </Link>
      </div>
      <AdminModulePage moduleId="contabil" />
    </div>
  );
}
