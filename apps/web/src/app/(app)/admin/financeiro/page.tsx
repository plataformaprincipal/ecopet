import { T } from "@/components/shared/i18n/t";
﻿import Link from "next/link";
import { AdminModulePage } from "@/components/features/admin/admin-module-page";

export default function AdminPage() {
  return (
    <div className="space-y-4">
      <div className="px-6 pt-4 text-sm">
        <Link href="/admin/financeiro/ledger" className="underline">
          <T k="adm.page.ledgerSaldosRepassesChargebacksE" />
        </Link>
        {" · "}
        <Link href="/admin/financeiro/conciliacao" className="underline">
          <T k="adm.page.conciliacao" />
        </Link>
        {" · "}
        <Link href="/admin/financeiro/contas" className="underline">
          <T k="adm.page.contasPagarReceber" />
        </Link>
        {" · "}
        <Link href="/admin/financeiro/pix-direto" className="underline">
          <T k="adminPixDirect.title" />
        </Link>
        {" · "}
        <Link href="/api/admin/financeiro/alerts" className="underline">
          Alertas financeiros
        </Link>
        {" · "}
        <Link href="/api/admin/financeiro/export?type=ledger" className="underline">
          Exportar CSV
        </Link>
      </div>
      <AdminModulePage moduleId="financeiro" />
    </div>
  );
}
