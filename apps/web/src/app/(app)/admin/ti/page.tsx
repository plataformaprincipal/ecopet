import Link from "next/link";
import { T } from "@/components/shared/i18n/t";
import { AdminModulePage } from "@/components/features/admin/admin-module-page";

export default function AdminPage() {
  return (
    <div className="space-y-4">
      <div className="px-6 pt-4 text-sm">
        <Link href="/admin/ti/centro" className="underline">
          <T k="adm.page.centroTi" />
        </Link>
      </div>
      <AdminModulePage moduleId="ti" />
    </div>
  );
}
